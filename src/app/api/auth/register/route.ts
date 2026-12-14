import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { createMembershipNumber } from "@/lib/membership";
import { createReferralCode } from "@/lib/referral";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import {
  getPlatformSettings,
  getPlatformSettingsFromTx,
  maintenanceApiResponse,
} from "@/lib/platform-settings";
import { registerSchema } from "@/lib/validations/auth";
import { hasJsonContentType, hasValidOrigin } from "@/lib/security/request";

export async function POST(request: NextRequest) {
  if (!hasValidOrigin(request)) {
    return NextResponse.json(
      { success: false, message: "Invalid request origin." },
      { status: 403 }
    );
  }

  if (!hasJsonContentType(request)) {
    return NextResponse.json(
      { success: false, message: "Content-Type must be application/json." },
      { status: 415 }
    );
  }

  try {
    const settings = await getPlatformSettings();

    if (settings.maintenanceMode) {
      return maintenanceApiResponse(settings);
    }

    if (!settings.registrationEnabled) {
      return NextResponse.json(
        {
          success: false,
          message: "New user registration is currently disabled.",
        },
        { status: 403 }
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const validation = registerSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Please check your registration details.",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { fullName, email, password } = validation.data;
    const normalizedEmail = email.trim().toLowerCase();
    const rawReferralCode =
      typeof body === "object" &&
      body !== null &&
      "referralCode" in body &&
      typeof body.referralCode === "string"
        ? body.referralCode.trim().toUpperCase()
        : "";

    // Ignore referral codes when referrals are disabled rather than rejecting valid registrations.
    const referralCode = settings.referralsEnabled ? rawReferralCode : "";

    if (referralCode && !/^RH-[A-Z0-9]{12,32}$/.test(referralCode)) {
      return NextResponse.json(
        { success: false, message: "That referral code is not valid." },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        {
          success: false,
          message: "Unable to create an account with these details.",
        },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const result = await prisma.$transaction(async (tx) => {
      const txSettings = await getPlatformSettingsFromTx(tx);

      if (txSettings.maintenanceMode) {
        return { kind: "MAINTENANCE" as const, settings: txSettings };
      }

      if (!txSettings.registrationEnabled) {
        return { kind: "REGISTRATION_DISABLED" as const };
      }

      let referrerId: string | null = null;
      const effectiveReferralCode = txSettings.referralsEnabled
        ? referralCode
        : "";

      if (effectiveReferralCode) {
        const referrer = await tx.user.findUnique({
          where: { referralCode: effectiveReferralCode },
          select: { id: true, email: true, status: true },
        });
        if (
          !referrer ||
          referrer.status !== "ACTIVE" ||
          referrer.email.toLowerCase() === normalizedEmail
        ) {
          return { kind: "INVALID_REFERRAL" as const };
        }
        referrerId = referrer.id;
      }

      const user = await tx.user.create({
        data: {
          fullName,
          email: normalizedEmail,
          passwordHash,
          referralCode: createReferralCode(),
          wallet: { create: { currency: txSettings.defaultCurrency } },
          ...(txSettings.membershipsEnabled
            ? {
                membership: {
                  create: {
                    membershipNumber: createMembershipNumber(),
                    status: "ACTIVE",
                    tier: "STANDARD",
                  },
                },
              }
            : {}),
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          referralCode: true,
          createdAt: true,
          membership: {
            select: {
              membershipNumber: true,
              status: true,
              tier: true,
            },
          },
        },
      });

      if (referrerId && txSettings.referralsEnabled) {
        await tx.referral.create({
          data: { referrerId, referredUserId: user.id, status: "PENDING" },
        });
      }

      return { kind: "SUCCESS" as const, user };
    });

    if (result.kind === "MAINTENANCE") {
      return maintenanceApiResponse(result.settings);
    }

    if (result.kind === "REGISTRATION_DISABLED") {
      return NextResponse.json(
        {
          success: false,
          message: "New user registration is currently disabled.",
        },
        { status: 403 }
      );
    }

    if (result.kind === "INVALID_REFERRAL") {
      return NextResponse.json(
        {
          success: false,
          message:
            "That referral code is invalid or its owner is not active.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Your account was created successfully.",
        user: result.user,
      },
      { status: 201 }
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Unable to create an account with these details.",
        },
        { status: 409 }
      );
    }
    console.error("[AUTH REGISTER]", error);
    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong. Please try again later.",
      },
      { status: 500 }
    );
  }
}
