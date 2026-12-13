
import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  ClipboardList,
  Coins,
  CalendarDays,
  CheckCircle,
  AlertTriangle,
} from "lucide-react";

import { prisma } from "@/lib/prisma";
import { validateSession } from "@/lib/session";
import TaskSubmissionForm from "@/components/tasks/task-submission-form";

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

async function PublishedTasks() {
  const auth = await validateSession();

  if (!auth) {
    redirect("/login");
  }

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
      select: {
        taskId: true,
        status: true,
      },
    }),

    auth.user.role === "USER"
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
    submissions.map((submission) => [
      submission.taskId,
      submission.status,
    ])
  );

  const hasActiveMembership = membership?.status === "ACTIVE";

  if (auth.user.role === "USER" && !hasActiveMembership) {
    // Suspended or missing membership: browsing remains available,
    // but the submission component will not allow new submissions.
  }

  if (tasks.length === 0) {
    return (
      <div className="space-y-6">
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
                  Your membership is currently suspended. You can still view
                  your existing task records, but submitting new tasks is
                  unavailable. Please contact customer support for assistance.
                </p>
              </div>
            </div>
          </div>
        )}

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
      </div>
    );
  }

  return (
    <div className="space-y-6">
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
                Your membership is currently suspended. You can continue
                viewing published tasks and your previous submissions, but
                submitting new tasks is unavailable. Please contact customer
                support for assistance.
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {tasks.map((task) => {
          const existingStatus = submissionStatusByTask.get(task.id);

          return (
            <article
              key={task.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                    <CheckCircle size={14} />
                    Published task
                  </div>

                  <h2 className="text-lg font-bold text-slate-900">
                    {task.title}
                  </h2>
                </div>

                <div className="shrink-0 rounded-xl bg-green-50 px-4 py-3 text-right">
                  <div className="flex items-center justify-end gap-1 text-xs font-medium text-green-700">
                    <Coins size={14} />
                    Reward
                  </div>

                  <p className="mt-1 text-lg font-bold text-green-700">
                    {currencyFormatter.format(task.rewardAmount.toNumber())}
                  </p>
                </div>
              </div>

              <p className="mt-4 whitespace-pre-line text-sm leading-7 text-slate-600">
                {task.description}
              </p>

              <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
                <CalendarDays size={15} />
                Published: {task.createdAt.toLocaleDateString("en-US")}
              </div>

              <TaskSubmissionForm
                taskId={task.id}
                existingStatus={existingStatus}
                canSubmit={
                  auth.user.role === "USER" && hasActiveMembership
                }
                hasExistingSubmission={Boolean(existingStatus)}
              />
            </article>
          );
        })}
      </div>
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
          Explore available tasks, complete genuine activities, and submit
          your work for review.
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
