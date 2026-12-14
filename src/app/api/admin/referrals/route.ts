import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  getPlatformSettings,
  getPlatformSettingsFromTx,
} from "@/lib/platform-settings";
import { validateSession } from "@/lib/session";

const reviewSchema = z.object({
  referralId: z.string().trim().min(1).max(191),
  decision: z.enum(["APPROVED", "REJECTED"]),
  rewardAmount: z.string().trim()
    .regex(/^(?:0|[1-9]\d{0,15})(?:\.\d{1,2})?$/).optional(),
});

function hasValidOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  try { return new URL(origin).host.toLowerCase() === host.toLowerCase(); }
  catch { return false; }
}

async function getAdmin() {
  const auth = await validateSession();
  if (!auth) return { error: NextResponse.json({ error: "Authentication required." }, { status: 401 }) };
  if (auth.user.role !== "ADMIN" || auth.user.status !== "ACTIVE") {
    return { error: NextResponse.json({ error: "Administrator access required." }, { status: 403 }) };
  }
  return { auth };
}

export async function GET() {
  try {
    const access = await getAdmin();
    if ("error" in access) return access.error;

    const [referrals, settings] = await Promise.all([
      prisma.referral.findMany({
        orderBy: { createdAt: "desc" },
        select: {
          id: true, status: true, rewardAmount: true, createdAt: true,
          qualifyingSubmissionId: true,
          referrer: { select: { id: true, fullName: true, email: true, status: true } },
          referredUser: { select: { id: true, fullName: true, email: true, createdAt: true } },
          reviewedBy: { select: { fullName: true, email: true } },
        },
      }),
      getPlatformSettings(),
    ]);

    return NextResponse.json({
      success: true,
      referralsEnabled: settings.referralsEnabled,
      referrals: referrals.map(r => ({
        ...r, rewardAmount: r.rewardAmount?.toString() ?? null,
      })),
    });
  } catch (error) {
    console.error("[ADMIN REFERRALS GET]", error);
    return NextResponse.json({ error: "Unable to load referrals." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    if (!hasValidOrigin(request)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }
    if (!request.headers.get("content-type")?.includes("application/json")) {
      return NextResponse.json({ error: "Content-Type must be application/json." }, { status: 415 });
    }

    const access = await getAdmin();
    if ("error" in access) return access.error;

    let body: unknown;
    try { body = await request.json(); }
    catch { return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 }); }

    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({
        error: "Invalid referral review information.",
        details: parsed.error.flatten().fieldErrors,
      }, { status: 400 });
    }

    const { referralId, decision, rewardAmount } = parsed.data;
    if (decision === "APPROVED" && !rewardAmount) {
      return NextResponse.json({ error: "Enter a positive reward amount in USD." }, { status: 400 });
    }
    const amount = decision === "APPROVED" && rewardAmount
      ? new Prisma.Decimal(rewardAmount) : null;
    if (amount && amount.lte(0)) {
      return NextResponse.json({ error: "The reward must be greater than zero." }, { status: 400 });
    }

    const settings = await getPlatformSettings();
    if (!settings.referralsEnabled) {
      return NextResponse.json(
        {
          error:
            "The referral system is currently disabled. Referral approval, rejection, and reward processing are blocked.",
        },
        { status: 409 }
      );
    }

    const result = await prisma.$transaction(async tx => {
      const txSettings = await getPlatformSettingsFromTx(tx);
      if (!txSettings.referralsEnabled) {
        return { kind: "REFERRALS_DISABLED" as const };
      }

      const referral = await tx.referral.findUnique({
        where: { id: referralId },
        select: {
          id: true, status: true,
          referrer: { select: {
            id: true, status: true,
            wallet: { select: { id: true, currency: true } },
          } },
          referredUser: { select: { fullName: true } },
        },
      });
      if (!referral) return { kind: "NOT_FOUND" as const };
      if (referral.status !== "ELIGIBLE") return { kind: "NOT_ELIGIBLE" as const };

      const wallet = referral.referrer.wallet;
      if (decision === "APPROVED") {
        if (referral.referrer.status !== "ACTIVE") return { kind: "REFERRER_INACTIVE" as const };
        if (!wallet) return { kind: "WALLET_NOT_FOUND" as const };
        if (wallet.currency !== "USD") return { kind: "CURRENCY_MISMATCH" as const };
        if (!amount) return { kind: "INVALID_AMOUNT" as const };
      }

      const changed = await tx.referral.updateMany({
        where: { id: referral.id, status: "ELIGIBLE" },
        data: {
          status: decision,
          reviewedById: access.auth.user.id,
          rewardAmount: decision === "APPROVED" ? amount : null,
        },
      });
      if (changed.count !== 1) return { kind: "NOT_ELIGIBLE" as const };

      if (decision === "APPROVED" && wallet && amount) {
        await tx.walletTransaction.create({
          data: {
            walletId: wallet.id, type: "CREDIT", status: "COMPLETED",
            amount,
            description: `Referral reward for inviting ${referral.referredUser.fullName}`,
            reference: `REFERRAL-${referral.id}`,
            idempotencyKey: `referral:${referral.id}`,
          },
        });
        await tx.wallet.update({
          where: { id: wallet.id },
          data: { balance: { increment: amount } },
        });
      }

      const creditedAmount =
        decision === "APPROVED" ? amount?.toString() ?? "0" : "0";

      if (decision === "APPROVED") {
        await tx.notification.create({
          data: {
            userId: referral.referrer.id,
            type: "REFERRAL_REWARD",
            title: "Referral reward approved",
            message: `${creditedAmount} USD referral reward approved for inviting ${referral.referredUser.fullName}. The amount has been credited to your wallet.`,
            link: "/dashboard/referrals",
            eventKey: `referral-review:${referral.id}`,
          },
        });
      }

      await tx.activityLog.create({
        data: {
          userId: referral.referrer.id,
          actorUserId: access.auth.user.id,
          eventType: `REFERRAL_${decision}`,
          description:
            decision === "APPROVED"
              ? `Your referral reward of ${creditedAmount} USD was approved.`
              : `Your referral for ${referral.referredUser.fullName} was rejected.`,
          metadata: {
            referralId: referral.id,
            referredUserName: referral.referredUser.fullName,
            rewardAmount: creditedAmount,
          },
        },
      });

      return {
        kind: "SUCCESS" as const,
        decision,
        amount: creditedAmount,
      };
    });

    if (result.kind === "REFERRALS_DISABLED") {
      return NextResponse.json(
        {
          error:
            "The referral system is currently disabled. Referral approval, rejection, and reward processing are blocked.",
        },
        { status: 409 }
      );
    }
    if (result.kind === "NOT_FOUND") return NextResponse.json({ error: "Referral not found." }, { status: 404 });
    if (result.kind === "NOT_ELIGIBLE") return NextResponse.json({ error: "Referral is not eligible or was already reviewed." }, { status: 409 });
    if (result.kind === "REFERRER_INACTIVE") return NextResponse.json({ error: "Referrer is not active; no reward was credited." }, { status: 409 });
    if (result.kind === "WALLET_NOT_FOUND") return NextResponse.json({ error: "Referrer wallet not found." }, { status: 409 });
    if (result.kind === "CURRENCY_MISMATCH") return NextResponse.json({ error: "Referrer wallet currency is not USD." }, { status: 409 });
    if (result.kind === "INVALID_AMOUNT") return NextResponse.json({ error: "Invalid reward amount." }, { status: 400 });

    return NextResponse.json({
      success: true,
      message: result.decision === "APPROVED"
        ? `${result.amount} USD credited to the referrer's wallet.`
        : "Referral rejected successfully.",
      decision: result.decision, creditedAmount: result.amount,
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "A duplicate referral credit was prevented." }, { status: 409 });
    }
    console.error("[ADMIN REFERRALS PATCH]", error);
    return NextResponse.json({ error: "Unable to review this referral." }, { status: 500 });
  }
}
