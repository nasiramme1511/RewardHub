
import { connection, NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { checkUserMaintenance } from "@/lib/platform-settings";
import { validateSession } from "@/lib/session";

export async function GET(request: NextRequest) {
  await connection();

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

    if (auth.user.role !== "USER") {
      return NextResponse.json(
        { error: "Access denied." },
        { status: 403 }
      );
    }

    const searchParams = request.nextUrl.searchParams;

    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const limit = Math.min(
      50,
      Math.max(1, Number(searchParams.get("limit")) || 10)
    );

    const search = searchParams.get("search")?.trim() || "";
    const type = searchParams.get("type") || "";
    const status = searchParams.get("status") || "";

    if (type && !["CREDIT", "DEBIT"].includes(type)) {
      return NextResponse.json(
        { error: "Invalid transaction type." },
        { status: 400 }
      );
    }

    if (
      status &&
      !["PENDING", "COMPLETED", "FAILED", "REVERSED"].includes(status)
    ) {
      return NextResponse.json(
        { error: "Invalid transaction status." },
        { status: 400 }
      );
    }

    const where: Prisma.WalletTransactionWhereInput = {
      wallet: {
        is: {
          userId: auth.user.id,
        },
      },
      ...(type ? { type: type as Prisma.EnumTransactionTypeFilter["equals"] } : {}),
      ...(status
        ? { status: status as Prisma.EnumTransactionStatusFilter["equals"] }
        : {}),
      ...(search
        ? {
            OR: [
              { description: { contains: search, mode: "insensitive" } },
              { reference: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [transactions, total] = await Promise.all([
      prisma.walletTransaction.findMany({
        where,
        select: {
          id: true,
          type: true,
          status: true,
          amount: true,
          description: true,
          reference: true,
          createdAt: true,
        },
        orderBy: {
          createdAt: "desc",
        },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.walletTransaction.count({ where }),
    ]);

    return NextResponse.json({
      transactions: transactions.map((transaction) => ({
        ...transaction,
        amount: transaction.amount.toString(),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("[USER TRANSACTIONS GET]", error);

    return NextResponse.json(
      { error: "Unable to load transactions." },
      { status: 500 }
    );
  }
}
