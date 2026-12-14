"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle,
  Clock,
  ExternalLink,
  FileText,
  XCircle,
} from "lucide-react";

export type UserSubmissionItem = {
  id: string;
  taskId: string;
  taskTitle: string;
  rewardAmount: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  note: string | null;
  proofUrl: string | null;
  rejectionReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
};

type FilterStatus = "ALL" | "PENDING" | "APPROVED" | "REJECTED";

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

function getSafeProofUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol === "http:" || url.protocol === "https:") {
      return url.toString();
    }
  } catch {
    return null;
  }
  return null;
}

const statusMeta: Record<
  UserSubmissionItem["status"],
  { label: string; style: string; hint: string; icon: typeof Clock }
> = {
  PENDING: {
    label: "Pending",
    style: "bg-amber-50 text-amber-700",
    hint: "Waiting for administrator review. No reward credited yet.",
    icon: Clock,
  },
  APPROVED: {
    label: "Approved",
    style: "bg-emerald-50 text-emerald-700",
    hint: "Accepted and credited to your wallet.",
    icon: CheckCircle,
  },
  REJECTED: {
    label: "Rejected",
    style: "bg-red-50 text-red-700",
    hint: "Not accepted. No reward credited.",
    icon: XCircle,
  },
};

export default function SubmissionHistory({
  submissions,
}: {
  submissions: UserSubmissionItem[];
}) {
  const [filter, setFilter] = useState<FilterStatus>("ALL");

  const counts = useMemo(
    () => ({
      ALL: submissions.length,
      PENDING: submissions.filter((s) => s.status === "PENDING").length,
      APPROVED: submissions.filter((s) => s.status === "APPROVED").length,
      REJECTED: submissions.filter((s) => s.status === "REJECTED").length,
    }),
    [submissions]
  );

  const filtered = useMemo(
    () =>
      filter === "ALL"
        ? submissions
        : submissions.filter((s) => s.status === filter),
    [submissions, filter]
  );

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="flex flex-col gap-4 border-b border-slate-100 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">My Submissions</h2>
          <p className="mt-1 text-sm text-slate-500">
            Track your submitted evidence, review status, and reward outcomes.
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter submissions by status">
          {(
            [
              ["ALL", "All"],
              ["PENDING", "Pending"],
              ["APPROVED", "Approved"],
              ["REJECTED", "Rejected"],
            ] as const
          ).map(([key, label]) => {
            const active = filter === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {label} ({counts[key]})
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <FileText className="mx-auto text-slate-300" size={32} />
          <p className="mt-3 text-sm font-semibold text-slate-800">
            {submissions.length === 0
              ? "No task submissions yet"
              : `No ${filter.toLowerCase()} submissions`}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {submissions.length === 0
              ? "Open a published task above to read the instructions and submit your evidence."
              : "Try selecting another status filter."}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {filtered.map((item) => {
            const meta = statusMeta[item.status];
            const Icon = meta.icon;
            const safeProofUrl = getSafeProofUrl(item.proofUrl);

            return (
              <article key={item.id} className="p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link
                      href={`/dashboard/tasks/${item.taskId}`}
                      className="text-base font-bold text-slate-900 hover:text-emerald-700 hover:underline"
                    >
                      {item.taskTitle}
                    </Link>
                    <p className="mt-1 text-xs text-slate-500">
                      Submitted: {formatDate(item.createdAt)}
                      {item.reviewedAt &&
                        ` • Reviewed: ${formatDate(item.reviewedAt)}`}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold text-emerald-700">
                      {currencyFormatter.format(Number(item.rewardAmount))}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${meta.style}`}
                    >
                      <Icon size={13} />
                      {meta.label}
                    </span>
                  </div>
                </div>

                <p className="mt-2 text-xs text-slate-500">{meta.hint}</p>

                {item.status === "REJECTED" && (
                  <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                    <span className="font-semibold">Rejection reason: </span>
                    {item.rejectionReason || "No reason provided by administrator."}
                  </div>
                )}

                {(item.note || safeProofUrl) && (
                  <div className="mt-3 rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs text-slate-600">
                    {item.note && (
                      <p className="whitespace-pre-line leading-5">
                        <span className="font-semibold text-slate-700">
                          Submitted response:{" "}
                        </span>
                        {item.note}
                      </p>
                    )}
                    {safeProofUrl && (
                      <a
                        href={safeProofUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1.5 inline-flex items-center gap-1 font-medium text-blue-600 hover:underline"
                      >
                        View submitted proof link
                        <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
