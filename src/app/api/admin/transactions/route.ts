
import { connection, NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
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

    if (auth.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Administrator access required." },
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
      ...(type ? { type: type as Prisma.EnumTransactionTypeFilter["equals"] } : {}),
      ...(status
        ? { status: status as Prisma.EnumTransactionStatusFilter["equals"] }
        : {}),
      ...(search
        ? {
            OR: [
              { description: { contains: search, mode: "insensitive" } },
              { reference: { contains: search, mode: "insensitive" } },
              {
                wallet: {
                  is: {
                    user: {
                      is: {
                        OR: [
                          { fullName: { contains: search, mode: "insensitive" } },
                          { email: { contains: search, mode: "insensitive" } },
                        ],
                      },
                    },
                  },
                },
              },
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
          wallet: {
            select: {
              user: {
                select: {
                  id: true,
                  fullName: true,
                  email: true,
                },
              },
            },
          },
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
        id: transaction.id,
        type: transaction.type,
        status: transaction.status,
        amount: transaction.amount.toString(),
        description: transaction.description,
        reference: transaction.reference,
        createdAt: transaction.createdAt.toISOString(),
        user: transaction.wallet.user,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("[ADMIN TRANSACTIONS GET]", error);

    return NextResponse.json(
      { error: "Unable to load transactions." },
      { status: 500 }
    );
  }
}
