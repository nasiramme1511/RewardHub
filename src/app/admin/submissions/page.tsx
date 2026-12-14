
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ClipboardList,
  RefreshCw,
  CheckCircle,
  XCircle,
  Clock,
  ExternalLink,
  Loader2,
  AlertCircle,
  Coins,
} from "lucide-react";

type SubmissionStatus = "PENDING" | "APPROVED" | "REJECTED";

type TaskSubmission = {
  id: string;
  status: SubmissionStatus;
  note: string | null;
  proofUrl: string | null;
  rejectionReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
  user: {
    id: string;
    fullName: string;
    email: string;
  };
  task: {
    id: string;
    title: string;
    rewardAmount: string;
  };
};

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

function formatDate(value: string) {
  return new Date(value).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function getSafeProofUrl(value: string | null) {
  if (!value) return null;

  try {
    const url = new URL(value);

    if (url.protocol === "https:" || url.protocol === "http:") {
      return url.toString();
    }
  } catch {
    return null;
  }

  return null;
}

function StatusBadge({ status }: { status: SubmissionStatus }) {
  const styles = {
    PENDING: "bg-amber-50 text-amber-700",
    APPROVED: "bg-green-50 text-green-700",
    REJECTED: "bg-red-50 text-red-700",
  };

  const icons = {
    PENDING: Clock,
    APPROVED: CheckCircle,
    REJECTED: XCircle,
  };

  const Icon = icons[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${styles[status]}`}
    >
      <Icon size={14} />
      {status}
    </span>
  );
}

export default function AdminSubmissionsPage() {
  const [submissions, setSubmissions] = useState<TaskSubmission[]>([]);
  const [rejectionReasons, setRejectionReasons] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadSubmissions = useCallback(async () => {
    setError("");

    try {
      const response = await fetch("/api/admin/submissions", {
        method: "GET",
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load submissions.");
      }

      setSubmissions(data.submissions || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load task submissions."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadInitialSubmissions() {
      try {
        const response = await fetch("/api/admin/submissions", {
          method: "GET",
          cache: "no-store",
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to load submissions.");
        }

        if (!cancelled) {
          setSubmissions(data.submissions || []);
          setError("");
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load task submissions."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadInitialSubmissions();

    return () => {
      cancelled = true;
    };
  }, []);

  async function reviewSubmission(
    submissionId: string,
    decision: "APPROVED" | "REJECTED"
  ) {
    const reason = (rejectionReasons[submissionId] ?? "").trim();
    if (decision === "REJECTED" && reason.length < 3) {
      setError("Please enter a short rejection reason (at least 3 characters) before rejecting.");
      return;
    }

    const confirmation =
      decision === "APPROVED"
        ? "Approve this submission and credit the task reward to the user's wallet?"
        : "Reject this task submission with the provided reason?";

    if (!window.confirm(confirmation)) {
      return;
    }

    setBusyId(submissionId);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/admin/submissions", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          submissionId,
          decision,
          ...(decision === "REJECTED" ? { rejectionReason: reason } : {}),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to review submission.");
      }

      setMessage(data.message || "Submission reviewed successfully.");

      await loadSubmissions();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while reviewing."
      );
    } finally {
      setBusyId(null);
    }
  }

  const pendingCount = submissions.filter(
    (submission) => submission.status === "PENDING"
  ).length;

  const approvedCount = submissions.filter(
    (submission) => submission.status === "APPROVED"
  ).length;

  const rejectedCount = submissions.filter(
    (submission) => submission.status === "REJECTED"
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <ClipboardList className="text-blue-600" size={25} />
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Task Submissions
            </h1>
          </div>

          <p className="mt-2 text-sm text-slate-500">
            Review user work and approve or reject submitted tasks.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadSubmissions()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Pending review</p>
          <p className="mt-2 text-2xl font-bold text-amber-600">
            {pendingCount}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Approved</p>
          <p className="mt-2 text-2xl font-bold text-green-600">
            {approvedCount}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Rejected</p>
          <p className="mt-2 text-2xl font-bold text-red-600">
            {rejectedCount}
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      {message && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700"
        >
          <CheckCircle size={18} className="mt-0.5 shrink-0" />
          {message}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <Loader2 className="mx-auto animate-spin text-blue-600" size={28} />
          <p className="mt-3 text-sm text-slate-500">
            Loading task submissions...
          </p>
        </div>
      ) : submissions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <ClipboardList className="mx-auto text-slate-400" size={34} />

          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            No submissions yet
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            User task submissions will appear here when they are received.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {submissions.map((submission) => {
            const proofUrl = getSafeProofUrl(submission.proofUrl);
            const isBusy = busyId === submission.id;

            return (
              <article
                key={submission.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      {submission.task.title}
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                      Submitted by {submission.user.fullName}
                    </p>

                    <p className="text-xs text-slate-400">
                      {submission.user.email}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={submission.status} />
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-slate-50 p-4">
                    <p className="text-xs font-medium text-slate-500">
                      Task reward
                    </p>

                    <p className="mt-1 flex items-center gap-2 font-semibold text-green-700">
                      <Coins size={17} />
                      {currencyFormatter.format(
                        Number(submission.task.rewardAmount)
                      )}
                    </p>
                  </div>

                  <div className="rounded-xl bg-slate-50 p-4">
                    <p className="text-xs font-medium text-slate-500">
                      Submitted on
                    </p>

                    <p className="mt-1 text-sm font-medium text-slate-800">
                      {formatDate(submission.createdAt)}
                    </p>
                  </div>
                </div>

                <div className="mt-5">
                  <h3 className="text-sm font-semibold text-slate-800">
                    Work description
                  </h3>

                  <p className="mt-2 whitespace-pre-line rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">
                    {submission.note || "No description provided."}
                  </p>
                </div>

                <div className="mt-4">
                  <h3 className="text-sm font-semibold text-slate-800">
                    Proof
                  </h3>

                  {proofUrl ? (
                    <a
                      href={proofUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex items-center gap-2 break-all text-sm font-medium text-blue-600 hover:text-blue-800"
                    >
                      Open submitted proof
                      <ExternalLink size={15} />
                    </a>
                  ) : (
                    <p className="mt-2 text-sm text-slate-400">
                      No proof URL provided.
                    </p>
                  )}
                </div>

                {submission.reviewedAt && (
                  <p className="mt-4 text-xs text-slate-400">
                    Reviewed: {formatDate(submission.reviewedAt)}
                  </p>
                )}

                {submission.status === "REJECTED" && submission.rejectionReason && (
                  <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800">
                    <span className="font-semibold">Rejection reason: </span>
                    {submission.rejectionReason}
                  </div>
                )}

                {submission.status === "PENDING" && (
                  <div className="mt-5 space-y-3 border-t border-slate-100 pt-5">
                    <div>
                      <label
                        htmlFor={`rejection-reason-${submission.id}`}
                        className="mb-1.5 block text-xs font-medium text-slate-600"
                      >
                        Rejection reason (required if rejecting)
                      </label>
                      <input
                        id={`rejection-reason-${submission.id}`}
                        type="text"
                        value={rejectionReasons[submission.id] ?? ""}
                        onChange={(e) =>
                          setRejectionReasons((current) => ({
                            ...current,
                            [submission.id]: e.target.value,
                          }))
                        }
                        maxLength={500}
                        placeholder="e.g. Proof link is inaccessible or incomplete"
                        disabled={isBusy}
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-blue-500"
                      />
                    </div>

                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          void reviewSubmission(submission.id, "APPROVED")
                        }
                        disabled={isBusy}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-green-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isBusy ? (
                          <Loader2 size={16} className="animate-spin" />
                        ) : (
                          <CheckCircle size={16} />
                        )}
                        Approve and Credit Reward
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          void reviewSubmission(submission.id, "REJECTED")
                        }
                        disabled={isBusy}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-5 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <XCircle size={16} />
                        Reject
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
