"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  CreditCard,
  Landmark,
  Loader2,
  RefreshCw,
  Search,
  Send,
  XCircle,
  type LucideIcon,
} from "lucide-react";

type WithdrawalStatus =
  | "PENDING"
  | "PROCESSING"
  | "COMPLETED"
  | "REJECTED"
  | "FAILED"
  | "CANCELLED";

type MethodInfo = {
  id: "bank_transfer" | "paypal" | "usdt_trc20";
  filterKey: "BANK_TRANSFER" | "PAYPAL" | "USDT";
  label: string;
  feeDescription: string;
  helperText: string;
  placeholder: string;
  keywords: string;
  icon: LucideIcon;
};

type WithdrawalRecord = {
  id: string;
  amount: string;
  feeAmount: string;
  netAmount: string;
  currency: string;
  status: WithdrawalStatus;
  paymentMethod: string;
  destinationMasked: string;
  paymentReference: string | null;
  rejectionReason: string | null;
  reviewedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
};

const METHODS: MethodInfo[] = [
  {
    id: "bank_transfer",
    filterKey: "BANK_TRANSFER",
    label: "Bank Transfer",
    feeDescription: "$2.00 flat fee",
    helperText: "Include account holder name, bank name, and account or IBAN.",
    placeholder: "Account holder name, bank name, and account / IBAN number",
    keywords: "bank transfer wire iban account",
    icon: Landmark,
  },
  {
    id: "paypal",
    filterKey: "PAYPAL",
    label: "PayPal",
    feeDescription: "2.00% transaction fee",
    helperText: "Enter the verified PayPal email address for your payout.",
    placeholder: "PayPal email address (e.g. name@example.com)",
    keywords: "paypal email",
    icon: CreditCard,
  },
  {
    id: "usdt_trc20",
    filterKey: "USDT",
    label: "USDT (TRC-20)",
    feeDescription: "$1.00 flat fee",
    helperText: "Enter a 34-character TRON (TRC-20) wallet address starting with T.",
    placeholder: "TRC-20 wallet address (starts with T, 34 characters)",
    keywords: "usdt trc20 trc-20 crypto tron tether",
    icon: Coins,
  },
];

type MethodFilter = "ALL" | MethodInfo["filterKey"];

const METHOD_FILTERS: { key: MethodFilter; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "BANK_TRANSFER", label: "Bank Transfer" },
  { key: "PAYPAL", label: "PayPal" },
  { key: "USDT", label: "USDT" },
];

const MIN_AMOUNT = 10;
const MAX_AMOUNT = 5000;

const statusBadges: Record<WithdrawalStatus, string> = {
  PENDING: "bg-amber-50 text-amber-700",
  PROCESSING: "bg-blue-50 text-blue-700",
  COMPLETED: "bg-emerald-50 text-emerald-700",
  REJECTED: "bg-red-50 text-red-700",
  FAILED: "bg-red-50 text-red-700",
  CANCELLED: "bg-slate-100 text-slate-600",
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

function getMethodLabel(id: string) {
  return METHODS.find((m) => m.id === id)?.label ?? id;
}

function calculatePreview(amountStr: string, method: MethodInfo["id"]) {
  const num = Number(amountStr);
  if (!Number.isFinite(num) || num <= 0) {
    return { valid: false, amount: 0, fee: 0, net: 0 };
  }

  let fee = 0;
  if (method === "paypal") {
    fee = Math.round(num * 0.02 * 100) / 100;
  } else if (method === "usdt_trc20") {
    fee = 1;
  } else {
    fee = 2;
  }

  const net = Math.max(0, Math.round((num - fee) * 100) / 100);
  return { valid: true, amount: num, fee, net };
}

function createIdempotencyKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `wdr_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export default function WithdrawalManager({
  initialBalance,
}: {
  initialBalance: number;
}) {
  const router = useRouter();
  const [availableBalance, setAvailableBalance] = useState(initialBalance);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [paymentMethod, setPaymentMethod] =
    useState<MethodInfo["id"]>("bank_transfer");
  const [methodSearch, setMethodSearch] = useState("");
  const [methodFilter, setMethodFilter] = useState<MethodFilter>("ALL");
  const [amount, setAmount] = useState("");
  const [destinationDetails, setDestinationDetails] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    createIdempotencyKey()
  );

  const [submitting, setSubmitting] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadWithdrawals = useCallback(async () => {
    try {
      const response = await fetch("/api/withdrawals", { cache: "no-store" });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load withdrawals.");
      }

      if (data.wallet) {
        setAvailableBalance(Number(data.wallet.balance));
      }
      setWithdrawals(data.withdrawals || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load withdrawals."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function fetchInitial() {
      try {
        const response = await fetch("/api/withdrawals", { cache: "no-store" });
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to load withdrawals.");
        }

        if (!cancelled) {
          if (data.wallet) {
            setAvailableBalance(Number(data.wallet.balance));
          }
          setWithdrawals(data.withdrawals || []);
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
  }, []);

  const activeMethod = useMemo(
    () => METHODS.find((m) => m.id === paymentMethod) ?? METHODS[0],
    [paymentMethod]
  );

  const filteredMethods = useMemo(() => {
    const query = methodSearch.trim().toLowerCase();
    return METHODS.filter((method) => {
      const matchesFilter =
        methodFilter === "ALL" || method.filterKey === methodFilter;
      const matchesSearch =
        !query ||
        method.label.toLowerCase().includes(query) ||
        method.feeDescription.toLowerCase().includes(query) ||
        method.keywords.includes(query);
      return matchesFilter && matchesSearch;
    });
  }, [methodSearch, methodFilter]);

  const preview = useMemo(
    () => calculatePreview(amount, paymentMethod),
    [amount, paymentMethod]
  );

  function validateClient(): string | null {
    if (!preview.valid) {
      return "Enter a valid withdrawal amount in USD.";
    }
    if (preview.amount < MIN_AMOUNT || preview.amount > MAX_AMOUNT) {
      return `Withdrawal amount must be between ${currencyFormatter.format(MIN_AMOUNT)} and ${currencyFormatter.format(MAX_AMOUNT)}.`;
    }
    if (preview.amount > availableBalance) {
      return "Withdrawal amount exceeds your available wallet balance.";
    }
    if (preview.net <= 0) {
      return "Net payout must be greater than zero after fees.";
    }
    if (destinationDetails.trim().length < 5) {
      return "Enter complete destination details.";
    }
    return null;
  }

  function handleReviewClick(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const validationError = validateClient();
    if (validationError) {
      setError(validationError);
      return;
    }

    setConfirming(true);
  }

  async function handleConfirmSubmit() {
    if (submitting) return;
    setSubmitting(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/withdrawals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: amount.trim(),
          paymentMethod,
          destinationDetails: destinationDetails.trim(),
          idempotencyKey,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to submit withdrawal request.");
      }

      setSuccess(
        data.message || "Withdrawal request submitted and funds reserved."
      );
      setAmount("");
      setDestinationDetails("");
      setConfirming(false);
      setIdempotencyKey(createIdempotencyKey());
      await loadWithdrawals();
      window.dispatchEvent(new Event("rewardhub:notifications-updated"));
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to submit withdrawal request."
      );
      setConfirming(false);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel(withdrawalId: string) {
    if (cancellingId) return;
    if (
      !window.confirm(
        "Cancel this pending withdrawal request and return the reserved funds to your wallet?"
      )
    ) {
      return;
    }

    setCancellingId(withdrawalId);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/withdrawals/${encodeURIComponent(withdrawalId)}/cancel`,
        { method: "PATCH" }
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to cancel withdrawal request.");
      }

      setSuccess(
        data.message ||
          "Withdrawal request cancelled and reserved funds returned."
      );
      await loadWithdrawals();
      window.dispatchEvent(new Event("rewardhub:notifications-updated"));
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to cancel withdrawal request."
      );
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Request Withdrawal
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Submit a payout request from your available USD wallet balance.
              Payouts are manually verified and confirmed by an administrator.
            </p>
          </div>
          <div className="rounded-xl bg-emerald-50 px-4 py-2.5 text-right">
            <p className="text-xs font-medium text-emerald-700">
              Available Balance
            </p>
            <p className="mt-0.5 text-lg font-bold text-emerald-800">
              {currencyFormatter.format(availableBalance)}
            </p>
          </div>
        </div>

        <form onSubmit={handleReviewClick} className="mt-6 space-y-5">
          <div className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-medium text-slate-700">
                Payment method
              </p>

              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter payment methods">
                {METHOD_FILTERS.map((filter) => {
                  const active = methodFilter === filter.key;
                  return (
                    <button
                      key={filter.key}
                      type="button"
                      onClick={() => setMethodFilter(filter.key)}
                      aria-pressed={active}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                        active
                          ? "bg-slate-900 text-white"
                          : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {filter.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="relative">
              <Search
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={methodSearch}
                onChange={(e) => setMethodSearch(e.target.value)}
                placeholder="Search payment methods..."
                aria-label="Search payment methods"
                disabled={submitting}
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            {filteredMethods.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center">
                <p className="text-sm font-medium text-slate-700">
                  No payment methods match your search or filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMethodSearch("");
                    setMethodFilter("ALL");
                  }}
                  className="mt-2 text-xs font-semibold text-emerald-700 hover:underline"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-3">
                {filteredMethods.map((method) => {
                  const Icon = method.icon;
                  const selected = paymentMethod === method.id;

                  return (
                    <button
                      key={method.id}
                      type="button"
                      disabled={submitting}
                      aria-pressed={selected}
                      onClick={() => {
                        setPaymentMethod(method.id);
                        setConfirming(false);
                      }}
                      className={`relative flex cursor-pointer flex-col items-start rounded-xl border p-4 text-left transition ${
                        selected
                          ? "border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-200"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60"
                      } disabled:cursor-not-allowed disabled:opacity-60`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span
                          className={`inline-flex h-9 w-9 items-center justify-center rounded-lg ${
                            selected
                              ? "bg-emerald-600 text-white"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          <Icon size={18} />
                        </span>

                        {selected && (
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white">
                            <Check size={12} />
                          </span>
                        )}
                      </div>

                      <p className="mt-3 text-sm font-bold text-slate-900">
                        {method.label}
                      </p>
                      <p className="mt-0.5 text-xs font-medium text-slate-500">
                        {method.feeDescription}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="withdrawal-amount"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Amount (USD)
              </label>
              <input
                id="withdrawal-amount"
                type="number"
                min={MIN_AMOUNT}
                max={MAX_AMOUNT}
                step="0.01"
                inputMode="decimal"
                placeholder={`${MIN_AMOUNT}.00`}
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setConfirming(false);
                }}
                disabled={submitting}
                required
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
              <p className="mt-1 text-xs text-slate-400">
                Min {currencyFormatter.format(MIN_AMOUNT)} • Max{" "}
                {currencyFormatter.format(MAX_AMOUNT)}
              </p>
            </div>

            <div>
              <label
                htmlFor="withdrawal-destination"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Destination details ({activeMethod.label})
              </label>
              <textarea
                id="withdrawal-destination"
                rows={2}
                maxLength={300}
                placeholder={activeMethod.placeholder}
                value={destinationDetails}
                onChange={(e) => {
                  setDestinationDetails(e.target.value);
                  setConfirming(false);
                }}
                disabled={submitting}
                required
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
              <p className="mt-1 text-xs text-slate-400">
                {activeMethod.helperText}
              </p>
            </div>
          </div>

          {preview.valid && (
            <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
              <div>
                <p className="text-xs text-slate-500">Reserved from wallet</p>
                <p className="mt-1 text-base font-bold text-slate-900">
                  {currencyFormatter.format(preview.amount)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">
                  Processing fee ({activeMethod.feeDescription})
                </p>
                <p className="mt-1 text-base font-bold text-slate-700">
                  −{currencyFormatter.format(preview.fee)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Estimated net payout</p>
                <p className="mt-1 text-base font-bold text-emerald-700">
                  {currencyFormatter.format(preview.net)}
                </p>
              </div>
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700"
            >
              {error}
            </p>
          )}

          {success && (
            <p
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-700"
            >
              {success}
            </p>
          )}

          {confirming ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-sm font-semibold text-amber-900">
                Confirm withdrawal request
              </p>
              <p className="mt-1 text-xs leading-5 text-amber-800">
                {currencyFormatter.format(preview.amount)} will be reserved from
                your available wallet balance immediately. Net payout after{" "}
                {currencyFormatter.format(preview.fee)} fee:{" "}
                <strong>{currencyFormatter.format(preview.net)}</strong> via{" "}
                {activeMethod.label}.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleConfirmSubmit()}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Send size={14} />
                  )}
                  {submitting ? "Submitting..." : "Confirm & Reserve Funds"}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirming(false)}
                  className="rounded-lg border border-amber-300 bg-white px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                >
                  Edit
                </button>
              </div>
            </div>
          ) : (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting || availableBalance < MIN_AMOUNT}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ArrowUpRight size={16} />
                Review Withdrawal
              </button>
            </div>
          )}
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 p-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Withdrawal History
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Track your withdrawal requests, payout references, and statuses.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadWithdrawals()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw size={14} />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Loading withdrawal history...
          </div>
        ) : withdrawals.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No withdrawal requests submitted yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {withdrawals.map((item) => (
              <div key={item.id} className="p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {getMethodLabel(item.paymentMethod)} •{" "}
                      <span className="font-mono text-xs text-slate-500">
                        {item.destinationMasked}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Requested: {formatDate(item.createdAt)}
                      {item.reviewedAt &&
                        ` • Updated: ${formatDate(item.reviewedAt)}`}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="text-base font-bold text-slate-900">
                        {currencyFormatter.format(Number(item.amount))}
                      </p>
                      <p className="text-xs text-slate-500">
                        Net: {currencyFormatter.format(Number(item.netAmount))}{" "}
                        (Fee: {currencyFormatter.format(Number(item.feeAmount))})
                      </p>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${statusBadges[item.status]}`}
                    >
                      {item.status === "COMPLETED" ? (
                        <CheckCircle2 size={12} />
                      ) : item.status === "REJECTED" ||
                        item.status === "FAILED" ? (
                        <XCircle size={12} />
                      ) : item.status === "CANCELLED" ? (
                        <Ban size={12} />
                      ) : (
                        <Clock size={12} />
                      )}
                      {item.status}
                    </span>
                  </div>
                </div>

                {item.paymentReference && (
                  <p className="mt-2 text-xs text-emerald-700">
                    Payment reference:{" "}
                    <span className="font-mono font-semibold">
                      {item.paymentReference}
                    </span>
                  </p>
                )}

                {item.rejectionReason && (
                  <p className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                    <span className="font-semibold">Reason: </span>
                    {item.rejectionReason}
                  </p>
                )}

                {item.status === "PENDING" && (
                  <div className="mt-3">
                    <button
                      type="button"
                      disabled={cancellingId === item.id}
                      onClick={() => void handleCancel(item.id)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      {cancellingId === item.id
                        ? "Cancelling..."
                        : "Cancel Request"}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
