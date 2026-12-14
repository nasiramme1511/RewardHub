import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ClipboardList,
  Coins,
  CalendarDays,
  CheckCircle,
  AlertTriangle,
  ArrowRight,
  Clock,
  XCircle,
} from "lucide-react";

import { prisma } from "@/lib/prisma";
import { getPlatformSettings } from "@/lib/platform-settings";
import { validateSession } from "@/lib/session";
import SubmissionHistory, {
  type UserSubmissionItem,
} from "@/components/tasks/submission-history";

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

async function PublishedTasks() {
  const auth = await validateSession();

  if (!auth) {
    redirect("/login");
  }

  const settings = await getPlatformSettings();

  const [tasks, submissions, membership] = await Promise.all([
    prisma.rewardTask.findMany({
      where: {
        status: "PUBLISHED",
      },
      orderBy: {
        createdAt: "desc",
      },
      select: {
        id: true,
        title: true,
        description: true,
        rewardAmount: true,
        createdAt: true,
      },
    }),

    prisma.taskSubmission.findMany({
      where: {
        userId: auth.user.id,
      },
      orderBy: {
        createdAt: "desc",
      },
      select: {
        id: true,
        taskId: true,
        status: true,
        note: true,
        proofUrl: true,
        rejectionReason: true,
        createdAt: true,
        reviewedAt: true,
        task: {
          select: {
            title: true,
            rewardAmount: true,
          },
        },
      },
    }),

    settings.membershipsEnabled && auth.user.role === "USER"
      ? prisma.membership.findUnique({
          where: {
            userId: auth.user.id,
          },
          select: {
            status: true,
          },
        })
      : Promise.resolve(null),
  ]);

  const submissionStatusByTask = new Map(
    submissions.map((submission) => [submission.taskId, submission.status])
  );

  const hasActiveMembership = settings.membershipsEnabled
    ? membership?.status === "ACTIVE"
    : true;

  const submissionHistoryItems: UserSubmissionItem[] = submissions.map(
    (s) => ({
      id: s.id,
      taskId: s.taskId,
      taskTitle: s.task.title,
      rewardAmount: s.task.rewardAmount.toString(),
      status: s.status,
      note: s.note,
      proofUrl: s.proofUrl,
      rejectionReason: s.rejectionReason,
      createdAt: s.createdAt.toISOString(),
      reviewedAt: s.reviewedAt ? s.reviewedAt.toISOString() : null,
    })
  );

  return (
    <div className="space-y-8">
      {auth.user.role === "USER" && !hasActiveMembership && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-200 bg-amber-50 p-5"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="mt-0.5 shrink-0 text-amber-600"
              size={21}
            />
            <div>
              <h2 className="font-semibold text-amber-900">
                Membership Suspended
              </h2>
              <p className="mt-1 text-sm leading-6 text-amber-800">
                Your membership is currently suspended. You can continue viewing
                published tasks and your previous submissions, but submitting
                new tasks is unavailable. Please contact customer support for
                assistance.
              </p>
            </div>
          </div>
        </div>
      )}

      {tasks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50">
            <ClipboardList className="text-blue-600" size={27} />
          </div>

          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            No tasks available yet
          </h2>

          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
            There are currently no published reward tasks. Please check back
            later when new tasks become available.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {tasks.map((task) => {
            const existingStatus = submissionStatusByTask.get(task.id);

            return (
              <article
                key={task.id}
                className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                        <CheckCircle size={13} />
                        Published
                      </span>

                      {existingStatus && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                            existingStatus === "APPROVED"
                              ? "bg-emerald-50 text-emerald-700"
                              : existingStatus === "REJECTED"
                                ? "bg-red-50 text-red-700"
                                : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {existingStatus === "APPROVED" ? (
                            <CheckCircle size={12} />
                          ) : existingStatus === "REJECTED" ? (
                            <XCircle size={12} />
                          ) : (
                            <Clock size={12} />
                          )}
                          {existingStatus}
                        </span>
                      )}
                    </div>

                    <h2 className="text-lg font-bold text-slate-900">
                      <Link
                        href={`/dashboard/tasks/${task.id}`}
                        className="hover:text-emerald-700"
                      >
                        {task.title}
                      </Link>
                    </h2>
                  </div>

                  <div className="shrink-0 rounded-xl bg-emerald-50 px-4 py-2.5 text-right">
                    <div className="flex items-center justify-end gap-1 text-xs font-medium text-emerald-700">
                      <Coins size={14} />
                      Reward
                    </div>

                    <p className="mt-0.5 text-lg font-bold text-emerald-700">
                      {currencyFormatter.format(task.rewardAmount.toNumber())}
                    </p>
                  </div>
                </div>

                <p className="mt-3 line-clamp-3 whitespace-pre-line text-sm leading-6 text-slate-600">
                  {task.description}
                </p>

                <div className="mt-auto pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <span className="flex items-center gap-1.5 text-xs text-slate-500">
                      <CalendarDays size={14} />
                      Published: {task.createdAt.toLocaleDateString("en-US")}
                    </span>

                    <Link
                      href={`/dashboard/tasks/${task.id}`}
                      className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
                    >
                      {existingStatus ? "View submission" : "View task details"}
                      <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <SubmissionHistory submissions={submissionHistoryItems} />
    </div>
  );
}

export default function TasksPage() {
  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <ClipboardList className="text-blue-600" size={25} />
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Tasks & Rewards
          </h1>
        </div>

        <p className="mt-2 text-sm text-slate-500">
          Explore published tasks, review instructions, submit your evidence,
          and track approval status.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
            <p className="text-sm text-slate-500">
              Loading available tasks...
            </p>
          </div>
        }
      >
        <PublishedTasks />
      </Suspense>
    </div>
  );
}
