
import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  ArrowLeftRight,
  Clock,
  ShieldCheck,
  ArrowUpRight,
} from "lucide-react";

import { prisma } from "@/lib/prisma";
import { validateSession } from "@/lib/session";
import WithdrawalManager from "@/components/withdrawals/withdrawal-manager";

function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(amount);
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

const statusStyles: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  COMPLETED: "bg-emerald-100 text-emerald-800",
  FAILED: "bg-red-100 text-red-800",
  REVERSED: "bg-slate-100 text-slate-700",
};

async function WalletContent() {
  const auth = await validateSession();

  if (!auth) {
    redirect("/login");
  }

  const userId = auth.user.id;

  const [wallet, creditTotals, debitTotals, transactions] =
    await Promise.all([
      prisma.wallet.findUnique({
        where: { userId },
        select: {
          id: true,
          balance: true,
          currency: true,
        },
      }),

      prisma.walletTransaction.aggregate({
        where: {
          wallet: { is: { userId } },
          type: "CREDIT",
          status: "COMPLETED",
        },
        _sum: { amount: true },
      }),

      prisma.walletTransaction.aggregate({
        where: {
          wallet: { is: { userId } },
          type: "DEBIT",
          status: "COMPLETED",
        },
        _sum: { amount: true },
      }),

      prisma.walletTransaction.findMany({
        where: {
          wallet: { is: { userId } },
        },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: {
          id: true,
          type: true,
          status: true,
          amount: true,
          description: true,
          reference: true,
          createdAt: true,
        },
      }),
    ]);

  const currency = wallet?.currency ?? "USD";
  const balance = wallet?.balance.toNumber() ?? 0;
  const totalCredits = creditTotals._sum.amount?.toNumber() ?? 0;
  const totalDebits = debitTotals._sum.amount?.toNumber() ?? 0;

  const summary = [
    {
      label: "Current Balance",
      value: wallet ? formatMoney(balance, currency) : "Unavailable",
      description: "Your current wallet balance",
      icon: Wallet,
      color: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Completed Rewards",
      value: formatMoney(totalCredits, currency),
      description: "Total completed wallet credits",
      icon: TrendingUp,
      color: "bg-blue-50 text-blue-600",
    },
    {
      label: "Completed Debits",
      value: formatMoney(totalDebits, currency),
      description: "Total completed wallet debits",
      icon: TrendingDown,
      color: "bg-orange-50 text-orange-600",
    },
  ];

  return (
    <div className="space-y-8">
      <section className="flex flex-col justify-between gap-5 rounded-2xl bg-slate-900 p-7 text-white sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-semibold text-emerald-400">
            YOUR FINANCIAL OVERVIEW
          </p>

          <h1 className="mt-3 text-3xl font-bold">
            My Wallet
          </h1>

          <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300">
            Monitor your balance and keep track of rewards
            earned through verified activities.
          </p>
        </div>

        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500 text-slate-950">
          <Wallet size={32} />
        </div>
      </section>

      <section className="grid gap-5 md:grid-cols-3">
        {summary.map((item) => {
          const Icon = item.icon;

          return (
            <article
              key={item.label}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">
                  {item.label}
                </p>

                <div className={`rounded-xl p-3 ${item.color}`}>
                  <Icon size={22} />
                </div>
              </div>

              <h2 className="mt-5 break-words text-2xl font-bold text-slate-900">
                {item.value}
              </h2>

              <p className="mt-2 text-xs text-slate-400">
                {item.description}
              </p>
            </article>
          );
        })}
      </section>

      {!wallet && (
        <section className="rounded-xl border border-amber-200 bg-amber-50 p-5">
          <p className="font-semibold text-amber-900">
            Wallet not available
          </p>
          <p className="mt-1 text-sm text-amber-800">
            Your account does not currently have a wallet.
            Please contact support for assistance.
          </p>
        </section>
      )}

      {wallet && <WithdrawalManager initialBalance={balance} />}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-6 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <ArrowLeftRight className="text-emerald-600" size={21} />
              <h2 className="text-lg font-bold text-slate-900">
                Recent Wallet Activity
              </h2>
            </div>

            <p className="mt-1 text-sm text-slate-500">
              Your latest 10 wallet transactions.
            </p>
          </div>

          <Link
            href="/dashboard/transactions"
            className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 hover:text-emerald-800"
          >
            View all transactions
            <ArrowUpRight size={16} />
          </Link>
        </div>

        {transactions.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <div className="rounded-full bg-slate-100 p-5 text-slate-400">
              <Clock size={30} />
            </div>

            <h3 className="mt-4 font-semibold text-slate-800">
              No wallet activity yet
            </h3>

            <p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">
              Completed rewards and other wallet transactions
              will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-4">Description</th>
                  <th className="px-6 py-4">Type</th>
                  <th className="px-6 py-4">Amount</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Date</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {transactions.map((transaction) => {
                  const isCredit = transaction.type === "CREDIT";

                  return (
                    <tr
                      key={transaction.id}
                      className="transition hover:bg-slate-50"
                    >
                      <td className="max-w-xs px-6 py-4">
                        <p className="font-medium text-slate-800">
                          {transaction.description}
                        </p>

                        <p className="mt-1 text-xs text-slate-400">
                          Reference: {transaction.reference ?? "N/A"}
                        </p>
                      </td>

                      <td className="px-6 py-4">
                        <span
                          className={
                            isCredit
                              ? "font-medium text-emerald-700"
                              : "font-medium text-red-700"
                          }
                        >
                          {transaction.type}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-6 py-4 font-semibold text-slate-800">
                        <span className={isCredit ? "text-emerald-700" : "text-red-700"}>
                          {isCredit ? "+" : "-"}
                          {formatMoney(
                            transaction.amount.toNumber(),
                            currency
                          )}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${
                            statusStyles[transaction.status] ??
                            "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {transaction.status}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-6 py-4 text-slate-500">
                        {formatDate(transaction.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50 p-5">
        <ShieldCheck
          className="mt-0.5 shrink-0 text-blue-600"
          size={22}
        />

        <div>
          <h3 className="font-semibold text-blue-900">
            Your wallet is protected
          </h3>

          <p className="mt-1 text-sm leading-6 text-blue-800">
            Wallet balances are updated through verified
            platform transactions. You cannot directly edit
            your balance from this page.
          </p>
        </div>
      </section>
    </div>
  );
}

export default function WalletPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-slate-500">
          Loading your wallet...
        </div>
      }
    >
      <WalletContent />
    </Suspense>
  );
}
