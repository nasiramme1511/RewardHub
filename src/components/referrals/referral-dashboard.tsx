
"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Gift, Users } from "lucide-react";

type Referral = {
  id: string;
  status: "PENDING" | "ELIGIBLE" | "APPROVED" | "REJECTED";
  rewardAmount: string | null;
  createdAt: string;
  referredUser: {
    fullName: string;
    email: string;
    createdAt: string;
  };
};

const badges: Record<Referral["status"], string> = {
  PENDING: "bg-amber-50 text-amber-700",
  ELIGIBLE: "bg-blue-50 text-blue-700",
  APPROVED: "bg-emerald-50 text-emerald-700",
  REJECTED: "bg-red-50 text-red-700",
};

export default function ReferralDashboard({
  platformName = "RewardHub",
  referralsEnabled = true,
  referralCode,
  referrals,
}: {
  platformName?: string;
  referralsEnabled?: boolean;
  referralCode: string;
  referrals: Referral[];
}) {
  const [copied, setCopied] = useState(false);

  const relativeLink = `/register?ref=${encodeURIComponent(referralCode)}`;

  const stats = useMemo(
    () => ({
      total: referrals.length,
      pending: referrals.filter((r) => r.status === "PENDING").length,
      eligible: referrals.filter((r) => r.status === "ELIGIBLE").length,
      approved: referrals.filter((r) => r.status === "APPROVED").length,
    }),
    [referrals]
  );

  async function copyLink() {
    const absoluteLink = `${window.location.origin}${relativeLink}`;

    try {
      await navigator.clipboard.writeText(absoluteLink);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Copy your referral link:", absoluteLink);
    }
  }

  return (
    <div className="space-y-8">
      <header>
        <p className="text-sm font-semibold text-emerald-700">
          {platformName} referrals
        </p>

        <h1 className="mt-1 text-3xl font-bold text-slate-900">
          Invite and earn rewards
        </h1>

        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
          Share your link. A referral becomes eligible only after the invited
          member completes a task approved by an administrator. The
          administrator sets any referral reward manually.
        </p>
      </header>

      {!referralsEnabled ? (
        <section
          role="status"
          className="rounded-2xl border border-amber-200 bg-amber-50 p-6"
        >
          <p className="text-sm font-semibold text-amber-900">
            Referral system is currently disabled
          </p>
          <p className="mt-1 text-sm leading-6 text-amber-800">
            New referral invitations and referral reward processing are
            currently paused by the administrator. Your historical referral
            records remain preserved below.
          </p>
        </section>
      ) : (
        <section className="rounded-2xl border border-emerald-100 bg-emerald-50 p-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
            <Gift size={18} />
            Your referral link
          </div>

          <p className="mt-3 break-all rounded-lg border border-emerald-100 bg-white px-4 py-3 font-mono text-sm text-slate-700">
            {relativeLink}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              onClick={copyLink}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? "Copied" : "Copy referral link"}
            </button>

            <span className="text-sm text-emerald-800">
              Code: <strong className="font-mono">{referralCode}</strong>
            </span>
          </div>
        </section>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Total referrals", stats.total],
          ["Pending", stats.pending],
          ["Eligible", stats.eligible],
          ["Approved", stats.approved],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-xl border border-slate-200 bg-white p-5"
          >
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-3 text-3xl font-bold text-slate-900">
              {value}
            </p>
          </div>
        ))}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-6 py-5">
          <h2 className="text-lg font-bold text-slate-900">
            People you invited
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Status and approved referral reward.
          </p>
        </div>

        {referrals.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <Users className="mx-auto text-slate-300" size={32} />
            <p className="mt-3 font-semibold text-slate-800">
              No referrals yet
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Share your link to invite your first member.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3">Member</th>
                  <th className="px-6 py-3">Joined</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Reward</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {referrals.map((r) => (
                  <tr key={r.id}>
                    <td className="px-6 py-4">
                      <p className="font-semibold text-slate-800">
                        {r.referredUser.fullName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {r.referredUser.email}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-6 py-4 text-slate-500">
                      {new Date(
                        r.referredUser.createdAt
                      ).toLocaleDateString()}
                    </td>

                    <td className="px-6 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${badges[r.status]}`}
                      >
                        {r.status}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-6 py-4 text-right font-semibold text-slate-800">
                      {r.status === "APPROVED" && r.rewardAmount
                        ? `$${Number(r.rewardAmount).toFixed(2)}`
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
