import { Suspense } from "react";
import UserStatusControl from "@/components/admin/user-status-control";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Wallet,
  TrendingUp,
  TrendingDown,
  CalendarDays,
  Mail,
  ShieldCheck,
  Clock,
  ReceiptText,
} from "lucide-react";
import { prisma } from "@/lib/prisma";

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(amount);
}

function statusClasses(status: string) {
  switch (status) {
    case "COMPLETED":
      return "bg-green-50 text-green-700";
    case "PENDING":
      return "bg-amber-50 text-amber-700";
    case "FAILED":
    case "REVERSED":
      return "bg-red-50 text-red-700";
    default:
      return "bg-slate-100 text-slate-700";
  }
}

async function UserDetails({
  userId,
}: {
  userId: string;
}) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      wallet: {
        select: {
          id: true,
          balance: true,
          currency: true,
          createdAt: true,
          transactions: {
            orderBy: { createdAt: "desc" },
            take: 50,
            select: {
              id: true,
              type: true,
              status: true,
              amount: true,
              description: true,
              reference: true,
              createdAt: true,
            },
          },
        },
      },
    },
  });

  if (!user) {
    notFound();
  }

  const wallet = user.wallet;
  const currency = wallet?.currency ?? "USD";

  let completedCredits = 0;
  let completedDebits = 0;

  if (wallet) {
    const [credits, debits] = await Promise.all([
      prisma.walletTransaction.aggregate({
        where: {
          walletId: wallet.id,
          type: "CREDIT",
          status: "COMPLETED",
        },
        _sum: { amount: true },
      }),
      prisma.walletTransaction.aggregate({
        where: {
          walletId: wallet.id,
          type: "DEBIT",
          status: "COMPLETED",
        },
        _sum: { amount: true },
      }),
    ]);

    completedCredits = credits._sum.amount?.toNumber() ?? 0;
    completedDebits = debits._sum.amount?.toNumber() ?? 0;
  }

  const balance = wallet?.balance.toNumber() ?? 0;

  return (
    <div>
      <div className="mb-6">
        <Link
          href="/admin/users"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-blue-700"
        >
          <ArrowLeft size={17} />
          Back to users
        </Link>
      </div>

      <div className="mb-8">
        <p className="mb-2 text-sm font-semibold text-blue-700">
          ADMINISTRATION / USER DETAILS
        </p>

        <h1 className="text-3xl font-bold text-slate-900">
          {user.fullName}
        </h1>

        <p className="mt-2 text-slate-600">
          Account information and wallet activity.
        </p>
      </div>

      <section className="mb-6 rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Account information
            </h2>

            <div className="mt-4 space-y-3">
              <p className="flex items-center gap-2 text-sm text-slate-600">
                <Mail size={17} className="text-slate-400" />
                {user.email}
              </p>

              <p className="flex items-center gap-2 text-sm text-slate-600">
                <CalendarDays size={17} className="text-slate-400" />
                Registered {dateFormatter.format(user.createdAt)}
              </p>

              <p className="flex items-center gap-2 text-sm text-slate-600">
                <Clock size={17} className="text-slate-400" />
                Last account update {dateFormatter.format(user.updatedAt)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
  <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
    <ShieldCheck size={14} />
    {user.role}
  </span>

  <span
    className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
      user.status === "ACTIVE"
        ? "bg-green-50 text-green-700"
        : "bg-red-50 text-red-700"
    }`}
  >
    {user.status}
  </span>

  <UserStatusControl
    userId={user.id}
    status={user.status}
    role={user.role}
  />
        </div>
        </div>
      </section>

      <section className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <SummaryCard
          label="Current Wallet Balance"
          value={formatMoney(balance, currency)}
          icon={<Wallet size={22} />}
          description={wallet ? "Available recorded balance" : "No wallet created"}
        />

        <SummaryCard
          label="Completed Credits"
          value={formatMoney(completedCredits, currency)}
          icon={<TrendingUp size={22} />}
          description="Total successfully credited"
        />

        <SummaryCard
          label="Completed Debits"
          value={formatMoney(completedDebits, currency)}
          icon={<TrendingDown size={22} />}
          description="Total successfully debited"
        />
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-5">
          <div className="flex items-center gap-2">
            <ReceiptText size={20} className="text-blue-600" />
            <h2 className="font-semibold text-slate-900">
              Wallet Transaction History
            </h2>
          </div>

          <p className="mt-1 text-sm text-slate-500">
            Latest {wallet?.transactions.length ?? 0} transactions for this account.
            Maximum 50 records shown.
          </p>
        </div>

        {!wallet ? (
          <div className="p-8 text-center">
            <Wallet className="mx-auto mb-3 text-slate-400" size={30} />
            <p className="font-medium text-slate-700">
              This account does not have a wallet.
            </p>
          </div>
        ) : wallet.transactions.length === 0 ? (
          <div className="p-8 text-center">
            <ReceiptText className="mx-auto mb-3 text-slate-400" size={30} />
            <p className="font-medium text-slate-700">
              No wallet transactions yet.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-4">Description</th>
                  <th className="px-6 py-4">Type</th>
                  <th className="px-6 py-4">Amount</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Reference</th>
                  <th className="px-6 py-4">Date</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {wallet.transactions.map((transaction) => (
                  <tr key={transaction.id} className="hover:bg-slate-50">
                    <td className="px-6 py-4 font-medium text-slate-900">
                      {transaction.description}
                    </td>

                    <td className="px-6 py-4">
                      <span
                        className={
                          transaction.type === "CREDIT"
                            ? "font-medium text-green-700"
                            : "font-medium text-red-700"
                        }
                      >
                        {transaction.type}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-6 py-4 font-semibold text-slate-900">
                      {transaction.type === "CREDIT" ? "+" : "-"}
                      {formatMoney(
                        transaction.amount.toNumber(),
                        currency,
                      )}
                    </td>

                    <td className="px-6 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-medium ${statusClasses(
                          transaction.status,
                        )}`}
                      >
                        {transaction.status}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-xs text-slate-500">
                      {transaction.reference ?? "—"}
                    </td>

                    <td className="whitespace-nowrap px-6 py-4 text-slate-500">
                      {dateFormatter.format(transaction.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="mt-6 rounded-xl border border-blue-100 bg-blue-50 p-4">
        <p className="text-sm font-medium text-blue-900">
          Read-only account view
        </p>
        <p className="mt-1 text-sm text-blue-800">
  This page displays account and wallet records. It does not change
  the user&apos;s balance, approve transactions, or modify account access.
</p>
      </div>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  icon,
  description,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-3 text-blue-600">{icon}</div>
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
      <p className="mt-2 text-xs text-slate-500">{description}</p>
    </div>
  );
}

export default function AdminUserDetailsPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border bg-white p-8 text-center text-slate-500">
          Loading user account details...
        </div>
      }
    >
      <UserDetailsLoader params={params} />
    </Suspense>
  );
}

async function UserDetailsLoader({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const { userId } = await params;

  return <UserDetails userId={userId} />;
}