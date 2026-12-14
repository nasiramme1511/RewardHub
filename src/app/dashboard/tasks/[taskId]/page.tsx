import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle,
  Clock,
  Coins,
  ExternalLink,
  FileCheck2,
  XCircle,
} from "lucide-react";

import { prisma } from "@/lib/prisma";
import { getPlatformSettings } from "@/lib/platform-settings";
import { validateSession } from "@/lib/session";
import TaskSubmissionForm from "@/components/tasks/task-submission-form";

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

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

async function TaskDetailContent({ taskId }: { taskId: string }) {
  const auth = await validateSession();
  if (!auth) {
    redirect("/login");
  }

  const settings = await getPlatformSettings();

  const [task, submission, membership] = await Promise.all([
    prisma.rewardTask.findFirst({
      where: {
        id: taskId,
        status: "PUBLISHED",
      },
      select: {
        id: true,
        title: true,
        description: true,
        rewardAmount: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    }),

    prisma.taskSubmission.findUnique({
      where: {
        userId_taskId: {
          userId: auth.user.id,
          taskId,
        },
      },
      select: {
        id: true,
        status: true,
        note: true,
        proofUrl: true,
        rejectionReason: true,
        createdAt: true,
        reviewedAt: true,
      },
    }),

    settings.membershipsEnabled && auth.user.role === "USER"
      ? prisma.membership.findUnique({
          where: { userId: auth.user.id },
          select: { status: true },
        })
      : Promise.resolve(null),
  ]);

  if (!task) {
    notFound();
  }

  const hasActiveMembership = settings.membershipsEnabled
    ? membership?.status === "ACTIVE"
    : true;
  const canSubmit = auth.user.role === "USER" && hasActiveMembership;
  const safeProofUrl = getSafeProofUrl(submission?.proofUrl ?? null);

  return (
    <div className="space-y-6">
      <Link
        href="/dashboard/tasks"
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft size={16} />
        Back to Tasks & Rewards
      </Link>

      <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-6">
          <div className="min-w-0 flex-1">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <CheckCircle size={14} />
              Published task
            </div>
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              {task.title}
            </h1>
            <p className="mt-2 flex items-center gap-2 text-xs text-slate-500">
              <CalendarDays size={14} />
              Published {task.createdAt.toLocaleDateString("en-US")}
            </p>
          </div>

          <div className="shrink-0 rounded-xl bg-emerald-50 px-5 py-3.5 text-right">
            <div className="flex items-center justify-end gap-1.5 text-xs font-medium text-emerald-700">
              <Coins size={15} />
              Task Reward
            </div>
            <p className="mt-1 text-2xl font-bold text-emerald-700">
              {currencyFormatter.format(task.rewardAmount.toNumber())}
            </p>
          </div>
        </div>

        <div className="mt-6 space-y-6">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Instructions
            </h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-700">
              {task.description}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-start gap-3">
              <FileCheck2
                size={19}
                className="mt-0.5 shrink-0 text-blue-600"
              />
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Required evidence & submission rules
                </h3>
                <p className="mt-1 text-xs leading-5 text-slate-600">
                  Provide a clear written description of your completed work, an
                  external proof link (such as a screenshot, document, or
                  publicly viewable URL), or both. Each task can be submitted
                  once and is reviewed by an administrator before any USD reward
                  is credited to your wallet.
                </p>
              </div>
            </div>
          </div>

          {auth.user.role === "USER" && !hasActiveMembership && !submission && (
            <div
              role="alert"
              className="rounded-xl border border-amber-200 bg-amber-50 p-4"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle
                  className="mt-0.5 shrink-0 text-amber-600"
                  size={19}
                />
                <div>
                  <p className="text-sm font-semibold text-amber-900">
                    Membership Suspended
                  </p>
                  <p className="mt-1 text-xs leading-5 text-amber-800">
                    Your membership is currently suspended. Submitting new tasks
                    is unavailable until your membership is active.
                  </p>
                </div>
              </div>
            </div>
          )}

          {submission ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {submission.status === "APPROVED" ? (
                    <CheckCircle className="text-emerald-600" size={20} />
                  ) : submission.status === "REJECTED" ? (
                    <XCircle className="text-red-600" size={20} />
                  ) : (
                    <Clock className="text-amber-600" size={20} />
                  )}
                  <h2 className="text-base font-bold text-slate-900">
                    Submission Status: {submission.status}
                  </h2>
                </div>
                <span className="text-xs text-slate-500">
                  Submitted {submission.createdAt.toLocaleDateString("en-US")}
                  {submission.reviewedAt &&
                    ` • Reviewed ${submission.reviewedAt.toLocaleDateString("en-US")}`}
                </span>
              </div>

              {submission.status === "REJECTED" && (
                <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                  <span className="font-semibold">Rejection reason: </span>
                  {submission.rejectionReason ||
                    "No reason provided by administrator."}
                </div>
              )}

              {submission.note && (
                <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700">
                  <p className="font-semibold text-slate-500">
                    Your written response
                  </p>
                  <p className="mt-1 whitespace-pre-line leading-5">
                    {submission.note}
                  </p>
                </div>
              )}

              {safeProofUrl && (
                <div className="mt-3">
                  <a
                    href={safeProofUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
                  >
                    View submitted proof URL
                    <ExternalLink size={13} />
                  </a>
                </div>
              )}
            </div>
          ) : (
            <TaskSubmissionForm
              taskId={task.id}
              canSubmit={canSubmit}
              hasExistingSubmission={false}
            />
          )}
        </div>
      </article>
    </div>
  );
}

export default async function TaskDetailPage({
  params,
}: {
  params: Promise<{ taskId: string }>;
}) {
  const { taskId } = await params;

  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm text-slate-500">Loading task details...</p>
        </div>
      }
    >
      <TaskDetailContent taskId={taskId} />
    </Suspense>
  );
}
