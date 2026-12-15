import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { checkUserMaintenance } from "@/lib/platform-settings";
import { validateSession } from "@/lib/session";
import { hasJsonContentType, hasValidOrigin } from "@/lib/security/request";
import {
  MIN_WITHDRAWAL_USD,
  MAX_WITHDRAWAL_USD,
  WITHDRAWAL_METHODS,
  createWithdrawalInTx,
  createWithdrawalSchema,
  maskDestinationDetails,
} from "@/lib/withdrawal";

export async function GET() {
  try {
    const auth = await validateSession();
    if (!auth) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const maintenanceResponse = await checkUserMaintenance(auth.user.role);
    if (maintenanceResponse) return maintenanceResponse;

    if (auth.user.role !== "USER" || auth.user.status !== "ACTIVE") {
      return NextResponse.json(
        { error: "Active user account access required." },
        { status: 403 }
      );
    }

    const [wallet, withdrawals] = await Promise.all([
      prisma.wallet.findUnique({
        where: { userId: auth.user.id },
        select: { balance: true, currency: true },
      }),
      prisma.withdrawalRequest.findMany({
        where: { userId: auth.user.id },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          amount: true,
          feeAmount: true,
          netAmount: true,
          currency: true,
          status: true,
          paymentMethod: true,
          destinationDetails: true,
          paymentReference: true,
          rejectionReason: true,
          reviewedAt: true,
          cancelledAt: true,
          createdAt: true,
        },
      }),
    ]);

    return NextResponse.json(
      {
        success: true,
        wallet: wallet
          ? { balance: wallet.balance.toString(), currency: wallet.currency }
          : null,
        limits: {
          minAmount: MIN_WITHDRAWAL_USD,
          maxAmount: MAX_WITHDRAWAL_USD,
          methods: Object.values(WITHDRAWAL_METHODS),
        },
        withdrawals: withdrawals.map((w) => ({
          id: w.id,
          amount: w.amount.toString(),
          feeAmount: w.feeAmount.toString(),
          netAmount: w.netAmount.toString(),
          currency: w.currency,
          status: w.status,
          paymentMethod: w.paymentMethod,
          destinationMasked: maskDestinationDetails(
            w.paymentMethod,
            w.destinationDetails
          ),
          paymentReference: w.paymentReference,
          rejectionReason: w.rejectionReason,
          reviewedAt: w.reviewedAt,
          cancelledAt: w.cancelledAt,
          createdAt: w.createdAt,
        })),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[WITHDRAWALS GET]", error);
    return NextResponse.json(
      { error: "Unable to load withdrawal requests." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!hasValidOrigin(request)) {
      return NextResponse.json(
        { error: "Invalid request origin." },
        { status: 403 }
      );
    }

    if (!hasJsonContentType(request)) {
      return NextResponse.json(
        { error: "Content-Type must be application/json." },
        { status: 415 }
      );
    }

    const auth = await validateSession();
    if (!auth) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const maintenanceResponse = await checkUserMaintenance(auth.user.role);
    if (maintenanceResponse) return maintenanceResponse;

    if (auth.user.role !== "USER" || auth.user.status !== "ACTIVE") {
      return NextResponse.json(
        { error: "Your account is not permitted to request withdrawals." },
        { status: 403 }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const parsed = createWithdrawalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please check your withdrawal details.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const idempotencyKey = parsed.data.idempotencyKey || randomUUID();

    const result = await prisma.$transaction((tx) =>
      createWithdrawalInTx(tx, {
        userId: auth.user.id,
        amount: parsed.data.amount,
        paymentMethod: parsed.data.paymentMethod,
        destinationDetails: parsed.data.destinationDetails,
        idempotencyKey,
      })
    );

    if (result.kind === "INVALID_NET_AMOUNT") {
      return NextResponse.json(
        { error: "Net payout must be greater than zero after fees." },
        { status: 400 }
      );
    }

    if (result.kind === "DUPLICATE_REQUEST") {
      return NextResponse.json(
        { error: "Duplicate withdrawal request prevented." },
        { status: 409 }
      );
    }

    if (result.kind === "WALLET_NOT_FOUND") {
      return NextResponse.json(
        { error: "Wallet not found." },
        { status: 404 }
      );
    }

    if (result.kind === "CURRENCY_MISMATCH") {
      return NextResponse.json(
        { error: "Only USD wallets are supported for withdrawals." },
        { status: 409 }
      );
    }

    if (result.kind === "INSUFFICIENT_BALANCE") {
      return NextResponse.json(
        { error: "Insufficient available wallet balance." },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Withdrawal request submitted and funds reserved.",
        withdrawal: {
          id: result.withdrawal.id,
          amount: result.withdrawal.amount.toString(),
          feeAmount: result.withdrawal.feeAmount.toString(),
          netAmount: result.withdrawal.netAmount.toString(),
          currency: result.withdrawal.currency,
          status: result.withdrawal.status,
          paymentMethod: result.withdrawal.paymentMethod,
          destinationMasked: maskDestinationDetails(
            result.withdrawal.paymentMethod,
            result.withdrawal.destinationDetails
          ),
          createdAt: result.withdrawal.createdAt,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Duplicate withdrawal request prevented." },
        { status: 409 }
      );
    }

    console.error("[WITHDRAWALS POST]", error);
    return NextResponse.json(
      { error: "Unable to submit withdrawal request." },
      { status: 500 }
    );
  }
}
