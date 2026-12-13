
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ClipboardList,
  Plus,
  Send,
  Archive,
  RefreshCw,
} from "lucide-react";

type Task = {
  id: string;
  title: string;
  description: string;
  rewardAmount: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  createdAt: string;
};

export default function AdminTasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [rewardAmount, setRewardAmount] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyTask, setBusyTask] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/tasks");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load tasks.");
      }

      setTasks(data.tasks);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadInitialTasks() {
      try {
        const response = await fetch("/api/admin/tasks");
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to load tasks.");
        }

        if (!cancelled) {
          setTasks(data.tasks || []);
          setError("");
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Something went wrong."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadInitialTasks();

    return () => {
      cancelled = true;
    };
  }, []);

  async function createTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/admin/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          rewardAmount,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to create task.");
      }

      setMessage(data.message);
      setTitle("");
      setDescription("");
      setRewardAmount("");

      await loadTasks();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  async function updateTaskStatus(
    id: string,
    status: "PUBLISHED" | "ARCHIVED"
  ) {
    setBusyTask(id);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/admin/tasks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to update task.");
      }

      setMessage(data.message);
      await loadTasks();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setBusyTask(null);
    }
  }

  const currency = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  });

  return (
    <div>
      <div className="mb-8">
        <p className="mb-2 text-sm font-semibold text-blue-700">
          ADMINISTRATION
        </p>

        <h1 className="text-3xl font-bold text-slate-900">
          Task Management
        </h1>

        <p className="mt-2 text-slate-600">
          Create reward tasks and control their publication status.
        </p>
      </div>

      {message && (
        <div className="mb-5 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">
          {message}
        </div>
      )}

      {error && (
        <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <section className="mb-8 rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-5 flex items-center gap-3">
          <div className="rounded-lg bg-blue-50 p-2 text-blue-700">
            <Plus size={22} />
          </div>

          <div>
            <h2 className="font-semibold text-slate-900">
              Create a Reward Task
            </h2>
            <p className="text-sm text-slate-500">
              New tasks are saved as drafts.
            </p>
          </div>
        </div>

        <form onSubmit={createTask} className="space-y-4">
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Task title
            </label>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
              minLength={3}
              maxLength={120}
              placeholder="Example: Complete a product feedback survey"
              className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Description
            </label>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              required
              minLength={10}
              maxLength={2000}
              rows={4}
              placeholder="Explain the activity, requirements, and evidence participants must submit."
              className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="max-w-xs">
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Reward amount (USD)
            </label>
            <input
              type="number"
              value={rewardAmount}
              onChange={(event) => setRewardAmount(event.target.value)}
              required
              min="0.01"
              max="10000"
              step="0.01"
              placeholder="5.00"
              className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Plus size={17} />
            {saving ? "Creating..." : "Create Draft Task"}
          </button>
        </form>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-5">
          <div className="flex items-center gap-3">
            <ClipboardList className="text-blue-600" size={23} />
            <div>
              <h2 className="font-semibold text-slate-900">
                All Reward Tasks
              </h2>
              <p className="text-sm text-slate-500">
                {tasks.length} task(s) in the database
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadTasks()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        {loading ? (
          <p className="p-8 text-center text-sm text-slate-500">
            Loading reward tasks...
          </p>
        ) : tasks.length === 0 ? (
          <div className="p-10 text-center">
            <ClipboardList className="mx-auto mb-3 text-slate-400" size={32} />
            <p className="font-medium text-slate-700">
              No reward tasks yet.
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Create your first task using the form above.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {tasks.map((task) => (
              <article key={task.id} className="p-6">
                <div className="flex flex-col justify-between gap-4 md:flex-row">
                  <div className="min-w-0">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-slate-900">
                        {task.title}
                      </h3>

                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                        {task.status}
                      </span>
                    </div>

                    <p className="whitespace-pre-wrap text-sm text-slate-600">
                      {task.description}
                    </p>

                    <p className="mt-3 text-xs text-slate-400">
                      Created {new Date(task.createdAt).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-col items-start gap-3 md:items-end">
                    <p className="text-lg font-bold text-slate-900">
                      {currency.format(Number(task.rewardAmount))}
                    </p>

                    <div className="flex flex-wrap gap-2">
                      {task.status === "DRAFT" && (
                        <button
                          type="button"
                          disabled={busyTask === task.id}
                          onClick={() =>
                            void updateTaskStatus(task.id, "PUBLISHED")
                          }
                          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                          <Send size={14} />
                          Publish
                        </button>
                      )}

                      {task.status !== "ARCHIVED" && (
                        <button
                          type="button"
                          disabled={busyTask === task.id}
                          onClick={() =>
                            void updateTaskStatus(task.id, "ARCHIVED")
                          }
                          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          <Archive size={14} />
                          Archive
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
