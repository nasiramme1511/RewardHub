
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw, Users } from "lucide-react";

type Referral = {
  id: string;
  status: "PENDING" | "ELIGIBLE" | "APPROVED" | "REJECTED";
  rewardAmount: string | null;
  createdAt: string;
  referrer: {
    id: string;
    fullName: string;
    email: string;
    status: "ACTIVE" | "SUSPENDED";
  };
  referredUser: {
    id: string;
    fullName: string;
    email: string;
    createdAt: string;
  };
};

const badge: Record<Referral["status"], string> = {
  PENDING: "bg-amber-50 text-amber-700",
  ELIGIBLE: "bg-blue-50 text-blue-700",
  APPROVED: "bg-emerald-50 text-emerald-700",
  REJECTED: "bg-red-50 text-red-700",
};

export default function AdminReferralsPage() {
  const [items, setItems] = useState<Referral[]>([]);
  const [referralsEnabled, setReferralsEnabled] = useState(true);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/referrals", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load referrals.");
      }

      setItems(data.referrals);
      setReferralsEnabled(data.referralsEnabled !== false);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to load referrals."
      );
    } finally {
      setLoading(false);
    }
  }, []);

 useEffect(() => {
  let cancelled = false;

  async function fetchInitialReferrals() {
    try {
      const response = await fetch("/api/admin/referrals", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load referrals.");
      }

      if (!cancelled) {
        setItems(data.referrals);
        setReferralsEnabled(data.referralsEnabled !== false);
      }
    } catch (e) {
      if (!cancelled) {
        setError(
          e instanceof Error ? e.message : "Unable to load referrals."
        );
      }
    } finally {
      if (!cancelled) {
        setLoading(false);
      }
    }
  }

  void fetchInitialReferrals();

  return () => {
    cancelled = true;
  };
}, []);

  const counts = useMemo(
    () => ({
      total: items.length,
      pending: items.filter((r) => r.status === "PENDING").length,
      eligible: items.filter((r) => r.status === "ELIGIBLE").length,
      approved: items.filter((r) => r.status === "APPROVED").length,
    }),
    [items]
  );

  async function review(
    item: Referral,
    decision: "APPROVED" | "REJECTED"
  ) {
    const amount = amounts[item.id]?.trim();

    if (decision === "APPROVED") {
      if (
        !amount ||
        !/^(?:0|[1-9]\d{0,15})(?:\.\d{1,2})?$/.test(amount) ||
        Number(amount) <= 0
      ) {
        setError(
          "Enter a positive USD amount with no more than two decimal places."
        );
        return;
      }

      if (
        !window.confirm(
          `Approve and credit $${Number(amount).toFixed(2)} to ${item.referrer.fullName}?`
        )
      ) {
        return;
      }
    } else if (!window.confirm("Reject this eligible referral?")) {
      return;
    }

    setBusy(item.id);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/admin/referrals", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          referralId: item.id,
          decision,
          ...(decision === "APPROVED" ? { rewardAmount: amount } : {}),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Referral review failed.");
      }

      setNotice(data.message || "Referral reviewed.");
      await load();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Referral review failed."
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-blue-700">
            RewardHub administration
          </p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">
            Referral management
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Review qualified referrals and set each reward manually.
          </p>
        </div>

        <button
          onClick={() => {
            setLoading(true);
            setError("");
            void load();
          }}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </header>

      {!referralsEnabled && (
        <div
          role="status"
          className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
        >
          The referral system is currently disabled in Platform Settings.
          Historical referral records remain visible below, while new referral
          creation, qualification, and reward processing are paused.
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      {notice && (
        <p
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
        >
          {notice}
        </p>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {(
          [
            ["Total referrals", counts.total],
            ["Pending", counts.pending],
            ["Eligible", counts.eligible],
            ["Approved", counts.approved],
          ] as const
        ).map(([label, value]) => (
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
        <div className="flex items-center gap-2 border-b border-slate-100 px-6 py-5">
          <Users size={19} className="text-slate-500" />
          <h2 className="text-lg font-bold text-slate-900">
            All referrals
          </h2>
        </div>

        {loading ? (
          <p className="px-6 py-12 text-center text-sm text-slate-500">
            Loading referrals...
          </p>
        ) : items.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-slate-500">
            No referrals recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Referrer</th>
                  <th className="px-5 py-3">Referred member</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Reward</th>
                  <th className="px-5 py-3">Joined</th>
                  <th className="px-5 py-3">Review</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id} className="align-top">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-800">
                        {item.referrer.fullName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.referrer.email}
                      </p>
                      {item.referrer.status !== "ACTIVE" && (
                        <p className="mt-1 text-xs font-semibold text-red-600">
                          Suspended
                        </p>
                      )}
                    </td>

                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-800">
                        {item.referredUser.fullName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.referredUser.email}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${badge[item.status]}`}
                      >
                        {item.status}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 font-semibold text-slate-700">
                      {item.rewardAmount
                        ? `$${Number(item.rewardAmount).toFixed(2)}`
                        : "—"}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-slate-500">
                      {new Date(
                        item.referredUser.createdAt
                      ).toLocaleDateString()}
                    </td>

                    <td className="min-w-64 px-5 py-4">
                      {item.status === "ELIGIBLE" ? (
                        <div className="space-y-2">
                          <label className="block text-xs font-medium text-slate-600">
                            Reward amount (USD)
                          </label>

                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            inputMode="decimal"
                            placeholder="e.g. 2.50"
                            value={amounts[item.id] ?? ""}
                            onChange={(e) =>
                              setAmounts((current) => ({
                                ...current,
                                [item.id]: e.target.value,
                              }))
                            }
                            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
                          />

                          <div className="flex flex-wrap gap-2">
                            <button
                              disabled={!referralsEnabled || busy === item.id}
                              onClick={() => void review(item, "APPROVED")}
                              className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {busy === item.id
                                ? "Working..."
                                : "Approve & credit"}
                            </button>

                            <button
                              disabled={!referralsEnabled || busy === item.id}
                              onClick={() => void review(item, "REJECTED")}
                              className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">
                          {item.status === "PENDING"
                            ? "Waiting for approved task"
                            : item.status === "APPROVED"
                              ? "Reward credited"
                              : "No action available"}
                        </span>
                      )}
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
