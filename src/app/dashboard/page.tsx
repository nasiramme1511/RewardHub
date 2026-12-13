
import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  Wallet,
  TrendingUp,
  ClipboardList,
  Clock,
  ArrowUpRight,
  ShoppingBag,
  CircleCheck,
} from "lucide-react";

import { prisma } from "@/lib/prisma";
import { validateSession } from "@/lib/session";

function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(amount);
}

async function DashboardContent() {
  const auth = await validateSession();

  if (!auth) {
    redirect("/login");
  }

  const userId = auth.user.id;

  const [
    wallet,
    rewardTotals,
    activeTasks,
    pendingRequests,
    recentTransactions,
  ] = await Promise.all([
    prisma.wallet.findUnique({
      where: { userId },
      select: {
        balance: true,
        currency: true,
      },
    }),

    prisma.walletTransaction.aggregate({
      where: {
        wallet: {
          is: { userId },
        },
        type: "CREDIT",
        status: "COMPLETED",
      },
      _sum: {
        amount: true,
      },
    }),

    prisma.rewardTask.count({
      where: {
        status: "PUBLISHED",
      },
    }),

    prisma.taskSubmission.count({
      where: {
        userId,
        status: "PENDING",
      },
    }),

    prisma.walletTransaction.findMany({
      where: {
        wallet: {
          is: { userId },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 5,
      select: {
        id: true,
        type: true,
        status: true,
        amount: true,
        description: true,
        createdAt: true,
      },
    }),
  ]);

  const currency = wallet?.currency ?? "USD";

  const balance = wallet
    ? formatMoney(wallet.balance.toNumber(), currency)
    : "Unavailable";

  const verifiedRewards = formatMoney(
    rewardTotals._sum.amount?.toNumber() ?? 0,
    currency
  );

  const stats = [
    {
      title: "Available Balance",
      value: balance,
      description: "Your current wallet balance",
      icon: Wallet,
    },
    {
      title: "Verified Rewards",
      value: verifiedRewards,
      description: "Total completed wallet credits",
      icon: TrendingUp,
    },
    {
      title: "Active Tasks",
      value: activeTasks.toString(),
      description: "Currently published tasks",
      icon: ClipboardList,
    },
    {
      title: "Pending Requests",
      value: pendingRequests.toString(),
      description: "Submissions awaiting review",
      icon: Clock,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Welcome */}
      <section className="flex flex-col justify-between gap-5 rounded-2xl bg-slate-900 p-7 text-white md:flex-row md:items-center">
        <div>
          <p className="text-sm text-emerald-400">
            USER WORKSPACE
          </p>

          <h2 className="mt-3 text-3xl font-bold">
            Welcome, {auth.user.fullName}!
          </h2>

          <p className="mt-3 max-w-xl text-sm leading-6 text-slate-400">
            Your personal space to explore products, discover activities,
            and manage verified rewards.
          </p>
        </div>

        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500 text-slate-950">
          <Wallet size={28} />
        </div>
      </section>

      {/* Statistics */}
      <section>
        <div className="mb-5">
          <h2 className="text-xl font-bold text-slate-800">
            Account Overview
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Your account information at a glance.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((stat) => {
            const Icon = stat.icon;

            return (
              <article
                key={stat.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-500">
                    {stat.title}
                  </p>

                  <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
                    <Icon size={21} />
                  </div>
                </div>

                <h3 className="mt-5 text-3xl font-bold text-slate-900">
                  {stat.value}
                </h3>

                <p className="mt-2 text-xs text-slate-400">
                  {stat.description}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Main dashboard sections */}
      <div className="grid gap-6 xl:grid-cols-3">
        {/* Recent activity */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 xl:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-800">
                Recent Activity
              </h2>

              <p className="mt-1 text-sm text-slate-400">
                Your latest wallet transactions.
              </p>
            </div>

            <ArrowUpRight className="text-slate-400" />
          </div>

          {recentTransactions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <div className="rounded-full bg-slate-100 p-5 text-slate-400">
                <Clock size={30} />
              </div>

              <h3 className="mt-4 font-semibold text-slate-700">
                No activity yet
              </h3>

              <p className="mt-2 max-w-sm text-sm leading-6 text-slate-400">
                Your wallet transactions will appear here when available.
              </p>
            </div>
          ) : (
            <div className="mt-6 divide-y divide-slate-100">
              {recentTransactions.map((transaction) => {
                const isCredit = transaction.type === "CREDIT";

                return (
                  <div
                    key={transaction.id}
                    className="flex items-center justify-between gap-4 py-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800">
                        {transaction.description}
                      </p>

                      <p className="mt-1 text-xs text-slate-400">
                        {transaction.createdAt.toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                        {" · "}
                        {transaction.status}
                      </p>
                    </div>

                    <p
                      className={`shrink-0 text-sm font-semibold ${
                        isCredit
                          ? "text-emerald-600"
                          : "text-red-600"
                      }`}
                    >
                      {isCredit ? "+" : "-"}
                      {formatMoney(
                        transaction.amount.toNumber(),
                        currency
                      )}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Getting started */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-bold text-slate-800">
            Getting Started
          </h2>

          <p className="mt-1 text-sm text-slate-400">
            Your next steps on the platform.
          </p>

          <div className="mt-6 space-y-5">
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-emerald-50 p-2 text-emerald-600">
                <ClipboardList size={19} />
              </div>

              <div>
                <p className="text-sm font-semibold text-slate-700">
                  Complete your profile
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  Add your account information.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
                <ShoppingBag size={19} />
              </div>

              <div>
                <p className="text-sm font-semibold text-slate-700">
                  Explore products
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  Discover available products and services.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-purple-50 p-2 text-purple-600">
                <CircleCheck size={19} />
              </div>

              <div>
                <p className="text-sm font-semibold text-slate-700">
                  Explore activities
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  Learn about eligible activities and rewards.
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>

      <footer className="border-t border-slate-200 py-5 text-center text-xs text-slate-400">
        © 2026 RewardHub. All rights reserved.
      </footer>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-slate-500">
          Loading your account information...
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
