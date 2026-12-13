"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  ChevronDown,
  Clock,
  Loader2,
  RefreshCw,
} from "lucide-react";

type ActivityItem = {
  id: string;
  eventType: string;
  description: string;
  metadata: unknown;
  createdAt: string;
  actor: { fullName: string } | null;
};

type ActivityResponse = {
  success: boolean;
  activities: ActivityItem[];
  nextCursor: string | null;
  error?: string;
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function ActivityHistory() {
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  const loadActivities = useCallback(async (cursor?: string) => {
    const isMore = Boolean(cursor);
    if (isMore) setLoadingMore(true);
    else setLoading(true);

    setError("");

    try {
      const params = new URLSearchParams({ limit: "20" });
      if (cursor) params.set("cursor", cursor);

      const response = await fetch(`/api/activity?${params.toString()}`, {
        method: "GET",
        cache: "no-store",
      });

      const data = (await response.json()) as ActivityResponse;

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Could not load activity history.");
      }

      setItems((current) =>
        cursor ? [...current, ...data.activities] : data.activities
      );
      setNextCursor(data.nextCursor);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load activity history."
      );
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadActivities());
  }, [loadActivities]);

  return (
    <section className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-500">
          A record of important actions and changes on your account.
        </p>
        <button
          type="button"
          onClick={() => void loadActivities()}
          disabled={loading}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white p-12 text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Loading activity...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <Activity className="mx-auto h-9 w-9 text-slate-300" />
          <h3 className="mt-3 font-semibold text-slate-800">
            No activity recorded yet
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Important account activity will appear here.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
          <ol className="space-y-6">
            {items.map((item, index) => (
              <li key={item.id} className="relative flex gap-4">
                <div className="flex flex-col items-center">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                    <Activity className="h-4 w-4" />
                  </span>
                  {index !== items.length - 1 && (
                    <span className="mt-2 min-h-6 w-px flex-1 bg-slate-200" />
                  )}
                </div>

                <div className="min-w-0 flex-1 pb-1">
                  <p className="font-medium leading-6 text-slate-900">
                    {item.description}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {formatDate(item.createdAt)}
                    </span>
                    {item.actor?.fullName && (
                      <span>Updated by {item.actor.fullName}</span>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ol>

          {nextCursor && (
            <div className="mt-6 border-t border-slate-100 pt-4 text-center">
              <button
                type="button"
                onClick={() => void loadActivities(nextCursor)}
                disabled={loadingMore}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {loadingMore ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
                Load more
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
