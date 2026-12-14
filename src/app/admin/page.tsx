import Link from "next/link";
import { connection } from "next/server";
import {
  Users,
  UserCheck,
  UserX,
  ShieldCheck,
  Gift,
  ClipboardList,
  FileCheck,
  Clock,
  CircleCheck,
  CircleX,
  Wallet,
  ArrowDownToLine,
  ShoppingBag,
  UsersRound,
  ArrowUpRight,
  RefreshCw,
} from "lucide-react";

import { prisma } from "@/lib/prisma";

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-US").format(value);
}

function formatMoney(value: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency} ${new Intl.NumberFormat("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value)}`;
  }
}

function StatCard({
  label,
  value,
  description,
  icon,
  tone = "blue",
  href,
}: {
  label: string;
  value: string | number;
  description: string;
  icon: React.ReactNode;
  tone?: "blue" | "green" | "amber" | "red" | "purple";
  href?: string;
}) {
  const tones = {
    blue: "bg-blue-50 text-blue-700",
    green: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    red: "bg-red-50 text-red-700",
    purple: "bg-purple-50 text-purple-700",
  };

  const content = (
    <div className="group flex h-full flex-col justify-between rounded-lg border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all duration-150 hover:border-slate-300 hover:shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-xs font-medium text-slate-500">{label}</p>
        <div className="flex shrink-0 items-center gap-1.5">
          <span
            className={`inline-flex h-7 w-7 items-center justify-center rounded-md ${tones[tone]}`}
          >
            {icon}
          </span>
          {href && (
            <ArrowUpRight
              size={14}
              className="text-slate-300 transition-colors group-hover:text-slate-500"
            />
          )}
        </div>
      </div>

      <p className="mt-2 break-words text-xl font-semibold tracking-tight tabular-nums text-slate-900">
        {value}
      </p>

      <p className="mt-1 text-[11px] leading-4 text-slate-500">
        {description}
      </p>
    </div>
  );

  return href ? <Link href={href} className="block h-full">{content}</Link> : content;
}

function SectionHeading({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="mb-3">
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      <p className="mt-0.5 text-xs text-slate-500">{description}</p>
    </div>
  );
}

function ProgressRow({
  label,
  value,
  total,
  color,
}: {
  label: string;
  value: number;
  total: number;
  color: string;
}) {
  const percentage = total > 0 ? Math.round((value / total) * 100) : 0;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="font-medium text-slate-600">{label}</span>
        <span className="font-semibold tabular-nums text-slate-900">
          {formatNumber(value)}{" "}
          <span className="font-normal text-slate-400">({percentage}%)</span>
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full ${color}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

async function AdminAnalytics() {
  await connection();

  const [
    totalUsers,
    activeUsers,
    suspendedUsers,
    adminUsers,
    activeMemberships,
    suspendedMemberships,
    totalMemberships,
    totalTasks,
    publishedTasks,
    pendingSubmissions,
    approvedSubmissions,
    rejectedSubmissions,
    totalSubmissions,
    pendingReferrals,
    eligibleReferrals,
    approvedReferrals,
    rejectedReferrals,
    totalReferrals,
    publishedProducts,
    completedTransactions,
    pendingTransactions,
    failedTransactions,
    reversedTransactions,
    walletsByCurrency,
    walletTransactionsByGroup,
    walletCurrencies,
    approvedReferralRewards,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { status: "ACTIVE", role: "USER" } }),
    prisma.user.count({ where: { status: "SUSPENDED", role: "USER" } }),
    prisma.user.count({ where: { role: "ADMIN" } }),

    prisma.membership.count({ where: { status: "ACTIVE" } }),
    prisma.membership.count({ where: { status: "SUSPENDED" } }),
    prisma.membership.count(),

    prisma.rewardTask.count(),
    prisma.rewardTask.count({ where: { status: "PUBLISHED" } }),

    prisma.taskSubmission.count({ where: { status: "PENDING" } }),
    prisma.taskSubmission.count({ where: { status: "APPROVED" } }),
    prisma.taskSubmission.count({ where: { status: "REJECTED" } }),
    prisma.taskSubmission.count(),

    prisma.referral.count({ where: { status: "PENDING" } }),
    prisma.referral.count({ where: { status: "ELIGIBLE" } }),
    prisma.referral.count({ where: { status: "APPROVED" } }),
    prisma.referral.count({ where: { status: "REJECTED" } }),
    prisma.referral.count(),

    prisma.product.count({ where: { status: "PUBLISHED" } }),

    prisma.walletTransaction.count({ where: { status: "COMPLETED" } }),
    prisma.walletTransaction.count({ where: { status: "PENDING" } }),
    prisma.walletTransaction.count({ where: { status: "FAILED" } }),
    prisma.walletTransaction.count({ where: { status: "REVERSED" } }),

    prisma.wallet.groupBy({
      by: ["currency"],
      _sum: { balance: true },
      _count: { _all: true },
      orderBy: { currency: "asc" },
    }),

    prisma.walletTransaction.groupBy({
      by: ["walletId", "type", "status"],
      _sum: { amount: true },
    }),

    prisma.wallet.findMany({
      select: { id: true, currency: true },
    }),

    prisma.referral.aggregate({
      where: { status: "APPROVED" },
      _sum: { rewardAmount: true },
    }),
  ]);

  const submissionTotal = totalSubmissions;
  const reviewedSubmissions = approvedSubmissions + rejectedSubmissions;
  const approvalRate =
    reviewedSubmissions > 0
      ? Math.round((approvedSubmissions / reviewedSubmissions) * 100)
      : 0;

  const currencyByWalletId = new Map(
    walletCurrencies.map((wallet) => [wallet.id, wallet.currency])
  );

  const transactionTotals = new Map<
    string,
    { credits: number; debits: number; completed: number }
  >();

  for (const group of walletTransactionsByGroup) {
    const currency = currencyByWalletId.get(group.walletId) ?? "USD";
    const current = transactionTotals.get(currency) ?? {
      credits: 0,
      debits: 0,
      completed: 0,
    };

    const amount = group._sum.amount?.toNumber() ?? 0;

    if (group.status === "COMPLETED") {
      current.completed += amount;

      if (group.type === "CREDIT") {
        current.credits += amount;
      } else {
        current.debits += amount;
      }
    }

    transactionTotals.set(currency, current);
  }

  const referralRewardTotal =
    approvedReferralRewards._sum.rewardAmount?.toNumber() ?? 0;

  const referralStatusTotal =
    pendingReferrals + eligibleReferrals + approvedReferrals + rejectedReferrals;

  return (
    <div className="space-y-6">
      <section>
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-blue-700">
              Platform Performance
            </p>
            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
              Admin Dashboard
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-500">
              An overview of users, memberships, tasks, referrals, and wallet activity.
            </p>
          </div>

          <div className="inline-flex items-center gap-1.5 self-start rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-500 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:self-auto">
            <RefreshCw size={13} />
            Live database totals
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <StatCard
            label="Total Accounts"
            value={formatNumber(totalUsers)}
            description={`${formatNumber(adminUsers)} administrator account(s) included`}
            icon={<Users size={15} />}
            href="/admin/users"
          />
          <StatCard
            label="Active Users"
            value={formatNumber(activeUsers)}
            description="Active regular-user accounts"
            icon={<UserCheck size={15} />}
            tone="green"
            href="/admin/users?status=ACTIVE&role=USER"
          />
          <StatCard
            label="Suspended Users"
            value={formatNumber(suspendedUsers)}
            description="Suspended regular-user accounts"
            icon={<UserX size={15} />}
            tone="red"
            href="/admin/users?status=SUSPENDED&role=USER"
          />
          <StatCard
            label="Active Memberships"
            value={formatNumber(activeMemberships)}
            description={`${formatNumber(suspendedMemberships)} suspended membership(s)`}
            icon={<ShieldCheck size={15} />}
            tone="purple"
            href="/admin/membership"
          />
        </div>
      </section>

      <section>
        <SectionHeading
          title="Membership overview"
          description="Membership status is tracked separately from account status."
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard
            label="All Memberships"
            value={formatNumber(totalMemberships)}
            description="Registered membership records"
            icon={<Gift size={15} />}
            href="/admin/membership"
          />
          <StatCard
            label="Active Memberships"
            value={formatNumber(activeMemberships)}
            description="Members currently allowed to submit tasks"
            icon={<CircleCheck size={15} />}
            tone="green"
            href="/admin/membership"
          />
          <StatCard
            label="Suspended Memberships"
            value={formatNumber(suspendedMemberships)}
            description="Memberships currently restricted"
            icon={<CircleX size={15} />}
            tone="red"
            href="/admin/membership"
          />
        </div>
      </section>

      <section>
        <SectionHeading
          title="Tasks and submissions"
          description="Review workload and task approval performance."
        />

        <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <StatCard
            label="Published Tasks"
            value={formatNumber(publishedTasks)}
            description={`${formatNumber(totalTasks)} total task record(s)`}
            icon={<ClipboardList size={15} />}
            href="/admin/tasks"
          />
          <StatCard
            label="Pending Submissions"
            value={formatNumber(pendingSubmissions)}
            description="Waiting for administrator review"
            icon={<Clock size={15} />}
            tone="amber"
            href="/admin/submissions"
          />
          <StatCard
            label="Approved Submissions"
            value={formatNumber(approvedSubmissions)}
            description="Successfully approved submissions"
            icon={<CircleCheck size={15} />}
            tone="green"
            href="/admin/submissions"
          />
          <StatCard
            label="Rejected Submissions"
            value={formatNumber(rejectedSubmissions)}
            description="Submissions rejected after review"
            icon={<CircleX size={15} />}
            tone="red"
            href="/admin/submissions"
          />
        </div>

        <div className="rounded-lg border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Submission review breakdown
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Approval rate is calculated from reviewed submissions only.
              </p>
            </div>
            <span className="text-xl font-semibold tabular-nums text-slate-900">
              {approvalRate}%
            </span>
          </div>

          <div className="mb-3.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-emerald-500"
              style={{ width: `${approvalRate}%` }}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <p className="text-[11px] font-medium text-slate-500">Total submissions</p>
              <p className="mt-0.5 text-base font-semibold tabular-nums text-slate-900">
                {formatNumber(submissionTotal)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-500">Reviewed submissions</p>
              <p className="mt-0.5 text-base font-semibold tabular-nums text-slate-900">
                {formatNumber(reviewedSubmissions)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-500">Awaiting review</p>
              <p className="mt-0.5 text-base font-semibold tabular-nums text-amber-700">
                {formatNumber(pendingSubmissions)}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section>
        <SectionHeading
          title="Referral performance"
          description="One-level referral records by their current review status."
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <StatCard
            label="Total Referrals"
            value={formatNumber(totalReferrals)}
            description="All recorded referral relationships"
            icon={<UsersRound size={15} />}
            href="/admin/referrals"
          />
          <StatCard
            label="Pending Referrals"
            value={formatNumber(pendingReferrals)}
            description="Awaiting qualifying activity"
            icon={<Clock size={15} />}
            tone="amber"
            href="/admin/referrals"
          />
          <StatCard
            label="Eligible Referrals"
            value={formatNumber(eligibleReferrals)}
            description="Ready for administrator review"
            icon={<CircleCheck size={15} />}
            tone="blue"
            href="/admin/referrals"
          />
          <StatCard
            label="Approved Referrals"
            value={formatNumber(approvedReferrals)}
            description={`${formatNumber(rejectedReferrals)} rejected`}
            icon={<Gift size={15} />}
            tone="green"
            href="/admin/referrals"
          />
        </div>

        <div className="mt-3 rounded-lg border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              Referral status distribution
            </h3>
            <div className="text-right">
              <span className="text-[11px] text-slate-500">
                Approved referral rewards:{" "}
              </span>
              <span className="text-sm font-semibold tabular-nums text-slate-900">
                {formatMoney(referralRewardTotal, "USD")}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <ProgressRow label="Pending" value={pendingReferrals} total={referralStatusTotal} color="bg-amber-400" />
            <ProgressRow label="Eligible" value={eligibleReferrals} total={referralStatusTotal} color="bg-blue-500" />
            <ProgressRow label="Approved" value={approvedReferrals} total={referralStatusTotal} color="bg-emerald-500" />
            <ProgressRow label="Rejected" value={rejectedReferrals} total={referralStatusTotal} color="bg-red-400" />
          </div>
        </div>
      </section>

      <section>
        <SectionHeading
          title="Wallet and transaction overview"
          description="Balances and completed transaction activity are separated by wallet currency."
        />

        <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <StatCard
            label="Completed Transactions"
            value={formatNumber(completedTransactions)}
            description="Transactions with completed status"
            icon={<CircleCheck size={15} />}
            tone="green"
            href="/admin/transactions"
          />
          <StatCard
            label="Pending Transactions"
            value={formatNumber(pendingTransactions)}
            description="Transactions awaiting completion"
            icon={<Clock size={15} />}
            tone="amber"
            href="/admin/transactions"
          />
          <StatCard
            label="Failed Transactions"
            value={formatNumber(failedTransactions)}
            description="Transactions marked failed"
            icon={<CircleX size={15} />}
            tone="red"
            href="/admin/transactions"
          />
          <StatCard
            label="Reversed Transactions"
            value={formatNumber(reversedTransactions)}
            description="Transactions marked reversed"
            icon={<RefreshCw size={15} />}
            href="/admin/transactions"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
          <div className="rounded-lg border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="mb-3 flex items-center gap-2">
              <Wallet size={16} className="text-blue-700" />
              <h3 className="text-sm font-semibold text-slate-900">
                Wallet balances by currency
              </h3>
            </div>

            {walletsByCurrency.length === 0 ? (
              <p className="text-xs text-slate-500">No wallets have been created yet.</p>
            ) : (
              <div className="space-y-2.5">
                {walletsByCurrency.map((wallet) => (
                  <div
                    key={wallet.currency}
                    className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5 last:border-0 last:pb-0"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {wallet.currency}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatNumber(wallet._count._all)} wallet(s)
                      </p>
                    </div>
                    <p className="text-base font-semibold tabular-nums text-slate-900">
                      {formatMoney(wallet._sum.balance?.toNumber() ?? 0, wallet.currency)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-lg border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="mb-3 flex items-center gap-2">
              <ArrowDownToLine size={16} className="text-emerald-700" />
              <h3 className="text-sm font-semibold text-slate-900">
                Completed transaction amounts
              </h3>
            </div>

            {transactionTotals.size === 0 ? (
              <p className="text-xs text-slate-500">
                No completed transaction amounts are recorded yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {Array.from(transactionTotals.entries())
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([currency, totals]) => (
                    <div
                      key={currency}
                      className="border-b border-slate-100 pb-2.5 last:border-0 last:pb-0"
                    >
                      <p className="mb-2 text-sm font-semibold text-slate-900">
                        {currency}
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <p className="text-[11px] text-slate-500">Credits</p>
                          <p className="mt-0.5 text-sm font-semibold tabular-nums text-emerald-700">
                            {formatMoney(totals.credits, currency)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-500">Debits</p>
                          <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900">
                            {formatMoney(totals.debits, currency)}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            )}
            <p className="mt-3 border-t border-slate-100 pt-2.5 text-[11px] leading-4 text-slate-500">
              These figures represent completed wallet transactions, not verified company revenue or profit.
            </p>
          </div>
        </div>
      </section>

      <section>
        <SectionHeading
          title="Other platform activity"
          description="Additional published content available to users."
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <StatCard
            label="Published Products"
            value={formatNumber(publishedProducts)}
            description="Products currently published"
            icon={<ShoppingBag size={15} />}
            href="/admin/products"
          />
          <StatCard
            label="Total Task Submissions"
            value={formatNumber(totalSubmissions)}
            description="All pending, approved, and rejected submissions"
            icon={<FileCheck size={15} />}
            href="/admin/submissions"
          />
        </div>
      </section>
    </div>
  );
}

export default function AdminPage() {
  return <AdminAnalytics />;
}
