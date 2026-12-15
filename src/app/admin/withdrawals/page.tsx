"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowUpFromLine,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  RefreshCw,
  Search,
  XCircle,
} from "lucide-react";

type WithdrawalStatus =
  | "PENDING"
  | "PROCESSING"
  | "COMPLETED"
  | "REJECTED"
  | "FAILED"
  | "CANCELLED";

type AdminWithdrawal = {
  id: string;
  amount: string;
  feeAmount: string;
  netAmount: string;
  currency: string;
  status: WithdrawalStatus;
  paymentMethod: string;
  destinationMasked: string;
  destinationDetails: string;
  paymentReference: string | null;
  rejectionReason: string | null;
  reviewedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  user: {
    id: string;
    fullName: string;
    email: string;
  };
  reviewedBy: {
    id: string;
    fullName: string;
    email: string;
  } | null;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

const statusBadges: Record<WithdrawalStatus, string> = {
  PENDING: "bg-amber-50 text-amber-700",
  PROCESSING: "bg-blue-50 text-blue-700",
  COMPLETED: "bg-emerald-50 text-emerald-700",
  REJECTED: "bg-red-50 text-red-700",
  FAILED: "bg-red-50 text-red-700",
  CANCELLED: "bg-slate-100 text-slate-600",
};

const METHOD_LABELS: Record<string, string> = {
  bank_transfer: "Bank Transfer",
  paypal: "PayPal",
  usdt_trc20: "USDT (TRC-20)",
};

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function AdminWithdrawalsPage() {
  const [withdrawals, setWithdrawals] = useState<AdminWithdrawal[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({
    ALL: 0,
    PENDING: 0,
    PROCESSING: 0,
    COMPLETED: 0,
    REJECTED: 0,
    FAILED: 0,
    CANCELLED: 0,
  });
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });

  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [references, setReferences] = useState<Record<string, string>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadWithdrawals = useCallback(async () => {
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "10",
      });
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (search.trim()) params.set("search", search.trim());

      const response = await fetch(`/api/admin/withdrawals?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load withdrawals.");
      }

      setWithdrawals(data.withdrawals || []);
      if (data.counts) setCounts(data.counts);
      if (data.pagination) setPagination(data.pagination);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load withdrawals."
      );
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, search]);

  useEffect(() => {
    let cancelled = false;

    async function fetchInitial() {
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: "10",
        });
        if (statusFilter !== "ALL") params.set("status", statusFilter);
        if (search.trim()) params.set("search", search.trim());

        const response = await fetch(
          `/api/admin/withdrawals?${params.toString()}`,
          { cache: "no-store" }
        );
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to load withdrawals.");
        }

        if (!cancelled) {
          setWithdrawals(data.withdrawals || []);
          if (data.counts) setCounts(data.counts);
          if (data.pagination) setPagination(data.pagination);
          setError("");
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Unable to load withdrawals."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void fetchInitial();

    return () => {
      cancelled = true;
    };
  }, [page, statusFilter, search]);

  async function runAction(
    withdrawalId: string,
    action: "APPROVE" | "COMPLETE" | "REJECT" | "FAIL"
  ) {
    const paymentReference = (references[withdrawalId] ?? "").trim();
    const rejectionReason = (reasons[withdrawalId] ?? "").trim();

    if (action === "COMPLETE" && paymentReference.length < 3) {
      setError("Enter a valid payment reference (at least 3 characters) before completing payout.");
      return;
    }

    if ((action === "REJECT" || action === "FAIL") && rejectionReason.length < 3) {
      setError("Enter a clear reason (at least 3 characters) before rejecting or failing a withdrawal.");
      return;
    }

    const confirmText =
      action === "APPROVE"
        ? "Mark this withdrawal request as PROCESSING?"
        : action === "COMPLETE"
          ? `Confirm payout is completed with reference "${paymentReference}"?`
          : action === "REJECT"
            ? "Reject this withdrawal and return reserved funds to the user's wallet?"
            : "Mark this payout as FAILED and return reserved funds to the user's wallet?";

    if (!window.confirm(confirmText)) return;

    setBusyId(withdrawalId);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/admin/withdrawals", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          withdrawalId,
          action,
          ...(action === "COMPLETE" ? { paymentReference } : {}),
          ...(action === "REJECT" || action === "FAIL"
            ? { rejectionReason }
            : {}),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Unable to update withdrawal.");
      }

      setNotice(data.message || "Withdrawal updated.");
      await loadWithdrawals();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update withdrawal."
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-blue-700">
            PAYOUT OPERATIONS
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
            Withdrawal Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Review withdrawal requests, verify destination details, and confirm
            manual payouts with an auditable payment reference.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setLoading(true);
            void loadWithdrawals();
          }}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </header>

      <div className="flex flex-wrap gap-2">
        {(
          [
            "ALL",
            "PENDING",
            "PROCESSING",
            "COMPLETED",
            "REJECTED",
            "FAILED",
            "CANCELLED",
          ] as const
        ).map((tab) => {
          const active = statusFilter === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setStatusFilter(tab);
                setPage(1);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? "bg-blue-600 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {tab} ({counts[tab] ?? 0})
            </button>
          );
        })}
      </div>

      <div className="relative">
        <Search
          size={17}
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
        />
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search by user name, email, request ID, or payment reference..."
          className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-blue-500"
        />
      </div>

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

      <section className="space-y-4">
        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            Loading withdrawal requests...
          </div>
        ) : withdrawals.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
            <ArrowUpFromLine className="mx-auto text-slate-300" size={32} />
            <p className="mt-3 text-sm font-semibold text-slate-800">
              No withdrawal requests found
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Try changing the status filter or search query.
            </p>
          </div>
        ) : (
          withdrawals.map((item) => {
            const isBusy = busyId === item.id;
            const canReview =
              item.status === "PENDING" || item.status === "PROCESSING";

            return (
              <article
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <p className="text-base font-bold text-slate-900">
                      {item.user.fullName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {item.user.email} • Request ID:{" "}
                      <span className="font-mono">{item.id}</span>
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Requested: {formatDate(item.createdAt)}
                      {item.reviewedAt &&
                        ` • Reviewed: ${formatDate(item.reviewedAt)}`}
                      {item.reviewedBy &&
                        ` by ${item.reviewedBy.fullName}`}
                    </p>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${statusBadges[item.status]}`}
                  >
                    {item.status === "COMPLETED" ? (
                      <CheckCircle2 size={13} />
                    ) : item.status === "REJECTED" ||
                      item.status === "FAILED" ? (
                      <XCircle size={13} />
                    ) : (
                      <Clock size={13} />
                    )}
                    {item.status}
                  </span>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-4">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-xs text-slate-500">Requested Amount</p>
                    <p className="mt-1 text-base font-bold text-slate-900">
                      {currencyFormatter.format(Number(item.amount))}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-xs text-slate-500">Fee</p>
                    <p className="mt-1 text-base font-semibold text-slate-700">
                      {currencyFormatter.format(Number(item.feeAmount))}
                    </p>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-3">
                    <p className="text-xs text-emerald-700">Net Payout</p>
                    <p className="mt-1 text-base font-bold text-emerald-800">
                      {currencyFormatter.format(Number(item.netAmount))}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-xs text-slate-500">Method</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {METHOD_LABELS[item.paymentMethod] ?? item.paymentMethod}
                    </p>
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                  <p className="font-semibold text-slate-600">
                    Payout Destination Details
                  </p>
                  <p className="mt-1 break-all font-mono text-slate-800">
                    {item.destinationDetails}
                  </p>
                </div>

                {item.paymentReference && (
                  <p className="mt-3 text-xs text-emerald-700">
                    Confirmed Payment Reference:{" "}
                    <span className="font-mono font-semibold">
                      {item.paymentReference}
                    </span>
                  </p>
                )}

                {item.rejectionReason && (
                  <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                    <span className="font-semibold">Reason: </span>
                    {item.rejectionReason}
                  </p>
                )}

                {canReview && (
                  <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor={`ref-${item.id}`}
                          className="mb-1 block text-xs font-medium text-slate-600"
                        >
                          Payment reference (required to complete payout)
                        </label>
                        <input
                          id={`ref-${item.id}`}
                          type="text"
                          maxLength={120}
                          placeholder="e.g. TXN-984312 or Bank Ref"
                          value={references[item.id] ?? ""}
                          onChange={(e) =>
                            setReferences((curr) => ({
                              ...curr,
                              [item.id]: e.target.value,
                            }))
                          }
                          disabled={isBusy}
                          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`reason-${item.id}`}
                          className="mb-1 block text-xs font-medium text-slate-600"
                        >
                          Rejection / failure reason (required to reject or fail)
                        </label>
                        <input
                          id={`reason-${item.id}`}
                          type="text"
                          maxLength={500}
                          placeholder="e.g. Invalid bank account details"
                          value={reasons[item.id] ?? ""}
                          onChange={(e) =>
                            setReasons((curr) => ({
                              ...curr,
                              [item.id]: e.target.value,
                            }))
                          }
                          disabled={isBusy}
                          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {item.status === "PENDING" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void runAction(item.id, "APPROVE")}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                          {isBusy && (
                            <Loader2 size={13} className="animate-spin" />
                          )}
                          Approve (Processing)
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void runAction(item.id, "COMPLETE")}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        Complete Payout
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void runAction(item.id, "REJECT")}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                      >
                        Reject & Refund
                      </button>

                      {item.status === "PROCESSING" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void runAction(item.id, "FAIL")}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-50"
                        >
                          Mark Failed & Refund
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })
        )}
      </section>

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
          <span>
            Page {pagination.page} of {pagination.totalPages} ({pagination.total}{" "}
            total)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-50"
            >
              <ChevronLeft size={14} />
              Prev
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() =>
                setPage((p) => Math.min(pagination.totalPages, p + 1))
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-50"
            >
              Next
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
