import { NextRequest, NextResponse } from "next/server";
import { Prisma, type WithdrawalStatus } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { validateSession } from "@/lib/session";
import { hasJsonContentType, hasValidOrigin } from "@/lib/security/request";
import {
  adminWithdrawalActionSchema,
  maskDestinationDetails,
  reviewWithdrawalInTx,
} from "@/lib/withdrawal";

const VALID_STATUSES: WithdrawalStatus[] = [
  "PENDING",
  "PROCESSING",
  "COMPLETED",
  "REJECTED",
  "FAILED",
  "CANCELLED",
];

async function getAdmin() {
  const auth = await validateSession();
  if (!auth) {
    return {
      error: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }
  if (auth.user.role !== "ADMIN" || auth.user.status !== "ACTIVE") {
    return {
      error: NextResponse.json(
        { error: "Active administrator access required." },
        { status: 403 }
      ),
    };
  }
  return { auth };
}

export async function GET(request: NextRequest) {
  try {
    const access = await getAdmin();
    if ("error" in access) return access.error;

    const searchParams = request.nextUrl.searchParams;
    const statusParam = searchParams.get("status")?.trim().toUpperCase() || "";
    const search = searchParams.get("search")?.trim().slice(0, 100) || "";
    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit")) || 10));

    const statusFilter = VALID_STATUSES.includes(statusParam as WithdrawalStatus)
      ? (statusParam as WithdrawalStatus)
      : undefined;

    const where: Prisma.WithdrawalRequestWhereInput = {
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(search
        ? {
            OR: [
              { id: { contains: search, mode: "insensitive" } },
              { paymentReference: { contains: search, mode: "insensitive" } },
              {
                user: {
                  is: {
                    OR: [
                      { fullName: { contains: search, mode: "insensitive" } },
                      { email: { contains: search, mode: "insensitive" } },
                    ],
                  },
                },
              },
            ],
          }
        : {}),
    };

    const [total, withdrawals, groupedCounts] = await Promise.all([
      prisma.withdrawalRequest.count({ where }),
      prisma.withdrawalRequest.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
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
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
            },
          },
          reviewedBy: {
            select: {
              id: true,
              fullName: true,
              email: true,
            },
          },
        },
      }),
      prisma.withdrawalRequest.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
    ]);

    const counts: Record<string, number> = {
      ALL: 0,
      PENDING: 0,
      PROCESSING: 0,
      COMPLETED: 0,
      REJECTED: 0,
      FAILED: 0,
      CANCELLED: 0,
    };

    for (const row of groupedCounts) {
      counts[row.status] = row._count._all;
      counts.ALL += row._count._all;
    }

    return NextResponse.json(
      {
        success: true,
        counts,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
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
          destinationDetails: w.destinationDetails,
          paymentReference: w.paymentReference,
          rejectionReason: w.rejectionReason,
          reviewedAt: w.reviewedAt,
          cancelledAt: w.cancelledAt,
          createdAt: w.createdAt,
          user: w.user,
          reviewedBy: w.reviewedBy,
        })),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[ADMIN WITHDRAWALS GET]", error);
    return NextResponse.json(
      { error: "Unable to load withdrawal requests." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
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

    const access = await getAdmin();
    if ("error" in access) return access.error;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const parsed = adminWithdrawalActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid withdrawal review action.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction((tx) =>
      reviewWithdrawalInTx(tx, {
        withdrawalId: parsed.data.withdrawalId,
        adminUserId: access.auth.user.id,
        action: parsed.data.action,
        paymentReference: parsed.data.paymentReference,
        rejectionReason: parsed.data.rejectionReason,
      })
    );

    if (result.kind === "NOT_FOUND") {
      return NextResponse.json(
        { error: "Withdrawal request not found." },
        { status: 404 }
      );
    }

    if (result.kind === "INVALID_STATE") {
      return NextResponse.json(
        { error: "This withdrawal request cannot transition to the requested status." },
        { status: 409 }
      );
    }

    if (result.kind === "WALLET_INVALID") {
      return NextResponse.json(
        { error: "User wallet not found or currency mismatch." },
        { status: 409 }
      );
    }

    if (result.kind === "MISSING_REFERENCE") {
      return NextResponse.json(
        { error: "Payment reference is required to complete payout." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      status: result.status,
      message: `Withdrawal request updated to ${result.status}.`,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Duplicate payment reference or payout transaction prevented." },
        { status: 409 }
      );
    }

    console.error("[ADMIN WITHDRAWALS PATCH]", error);
    return NextResponse.json(
      { error: "Unable to process withdrawal action." },
      { status: 500 }
    );
  }
}
