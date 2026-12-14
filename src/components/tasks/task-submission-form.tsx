
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Send,
  Loader2,
  CheckCircle,
  AlertCircle,
  Clock,
  ShieldAlert,
  Image,
} from "lucide-react";

type TaskSubmissionFormProps = {
  taskId: string;
  existingStatus?: "PENDING" | "APPROVED" | "REJECTED";
  canSubmit: boolean;
  hasExistingSubmission?: boolean;
};

export default function TaskSubmissionForm({
  taskId,
  existingStatus,
  canSubmit,
  hasExistingSubmission = Boolean(existingStatus),
}: TaskSubmissionFormProps) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(Boolean(existingStatus));

  if (hasExistingSubmission && existingStatus) {
    const status = existingStatus;

    return (
      <div className="mt-5 rounded-xl border border-blue-200 bg-blue-50 p-4">
        <div className="flex items-start gap-3">
          {status === "APPROVED" ? (
            <CheckCircle className="mt-0.5 shrink-0 text-green-600" size={20} />
          ) : status === "REJECTED" ? (
            <AlertCircle className="mt-0.5 shrink-0 text-red-600" size={20} />
          ) : (
            <Clock className="mt-0.5 shrink-0 text-blue-600" size={20} />
          )}

          <div>
            <p className="text-sm font-semibold text-slate-900">
              {status === "APPROVED"
                ? "Your submission was approved"
                : status === "REJECTED"
                  ? "Your submission was rejected"
                  : "Your submission is awaiting review"}
            </p>

            <p className="mt-1 text-xs text-slate-600">
              Submission status: {status}
            </p>

            <p className="mt-1 text-xs text-slate-500">
              Each task can currently be submitted only once.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!canSubmit) {
    return (
      <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4">
        <div className="flex items-start gap-3">
          <ShieldAlert
            className="mt-0.5 shrink-0 text-amber-600"
            size={20}
          />
          <div>
            <p className="text-sm font-semibold text-amber-900">
              {canSubmit
                ? "Task submission unavailable"
                : "Task submission unavailable"}
            </p>
            <p className="mt-1 text-sm leading-6 text-amber-800">
              Your membership must be active to submit new tasks. Your
              existing task records and rewards remain unaffected.
            </p>
          </div>
        </div>
      </div>
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setMessage("");
    setError("");

    if (!note.trim() && !proofUrl.trim()) {
      setError("Please provide a work description or proof URL.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/tasks/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          taskId,
          note: note.trim() || undefined,
          proofUrl: proofUrl.trim() || undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to submit your task.");
      }

      setMessage(
        data.message || "Your submission was received and is awaiting review."
      );
      setSubmitted(true);
      setNote("");
      setProofUrl("");
      window.dispatchEvent(new Event("rewardhub:notifications-updated"));
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  if (submitted) {
    return (
      <div className="mt-5 rounded-xl border border-blue-200 bg-blue-50 p-4">
        <div className="flex items-start gap-3">
          <Clock className="mt-0.5 shrink-0 text-blue-600" size={20} />
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Your submission is awaiting review
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Submission status: PENDING
            </p>
            {message && (
              <p className="mt-2 text-sm text-green-700">{message}</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-5 space-y-4 border-t border-slate-200 pt-5"
    >
      <div>
        <h3 className="text-sm font-semibold text-slate-900">
          Submit your completed task
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Provide evidence of your completed work. You can submit a written
          description, a link to an image/screenshot/PDF/document, or both. At
          least one is required.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor={`note-${taskId}`}
            className="mb-2 block text-sm font-medium text-slate-700"
          >
            Written response
          </label>

        <textarea
          id={`note-${taskId}`}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Explain how you completed this task..."
          maxLength={1000}
          rows={4}
          disabled={loading}
          className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:opacity-60"
        />

        <p className="mt-1 text-right text-xs text-slate-400">
          {note.length}/1000 characters
        </p>
        </div>

        <div>
          <label
            htmlFor={`proof-${taskId}`}
            className="mb-2 block text-sm font-medium text-slate-700"
          >
            Proof URL (image, screenshot, PDF, or document)
          </label>

          <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
            <Image size={14} className="shrink-0" />
            <span>Paste a publicly viewable link (http/https)</span>
          </div>

          <input
            id={`proof-${taskId}`}
            type="url"
            value={proofUrl}
            onChange={(event) => setProofUrl(event.target.value)}
            placeholder="https://example.com/your-proof"
            disabled={loading}
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:opacity-60"
          />
        </div>
        </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {message && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg bg-green-50 p-3 text-sm text-green-700"
        >
          <CheckCircle size={18} className="mt-0.5 shrink-0" />
          <p>{message}</p>
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? (
          <>
            <Loader2 size={17} className="animate-spin" />
            Submitting...
          </>
        ) : (
          <>
            <Send size={17} />
            Submit for Review
          </>
        )}
      </button>
    </form>
  );
}
