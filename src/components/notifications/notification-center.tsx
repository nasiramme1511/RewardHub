"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Bell,
  Check,
  CheckCheck,
  ChevronDown,
  Loader2,
  RefreshCw,
} from "lucide-react";

type NotificationItem = {
  id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
};

type NotificationsResponse = {
  success: boolean;
  unreadCount: number;
  notifications: NotificationItem[];
  nextCursor: string | null;
  error?: string;
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function safeInternalLink(link: string | null) {
  return link && link.startsWith("/") && !link.startsWith("//")
    ? link
    : null;
}

export default function NotificationCenter() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [updating, setUpdating] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState("");

  const loadNotifications = useCallback(async (cursor?: string) => {
    const isMore = Boolean(cursor);
    if (isMore) setLoadingMore(true);
    else setLoading(true);

    setError("");

    try {
      const params = new URLSearchParams({ limit: "20" });
      if (cursor) params.set("cursor", cursor);

      const response = await fetch(`/api/notifications?${params.toString()}`, {
        method: "GET",
        cache: "no-store",
      });

      const data = (await response.json()) as NotificationsResponse;

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Could not load notifications.");
      }

      setItems((current) =>
        cursor ? [...current, ...data.notifications] : data.notifications
      );
      setUnreadCount(data.unreadCount);
      setNextCursor(data.nextCursor);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load notifications."
      );
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadNotifications());
  }, [loadNotifications]);

  async function markAsRead(id: string) {
    const item = items.find((notification) => notification.id === id);
    if (!item || item.readAt || updating) return;

    setUpdating(id);
    setError("");

    try {
      const response = await fetch(
        `/api/notifications/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Could not mark notification as read.");
      }

      setItems((current) =>
        current.map((notification) =>
          notification.id === id
            ? { ...notification, readAt: new Date().toISOString() }
            : notification
        )
      );
      setUnreadCount((count) => Math.max(0, count - 1));
      window.dispatchEvent(new Event("rewardhub:notifications-updated"));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update notification."
      );
    } finally {
      setUpdating(null);
    }
  }

  async function markAllAsRead() {
    if (unreadCount === 0 || markingAll) return;

    setMarkingAll(true);
    setError("");

    try {
      const response = await fetch("/api/notifications/read-all", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Could not mark all as read.");
      }

      const now = new Date().toISOString();
      setItems((current) =>
        current.map((notification) =>
          notification.readAt
            ? notification
            : { ...notification, readAt: now }
        )
      );
      setUnreadCount(0);
      window.dispatchEvent(new Event("rewardhub:notifications-updated"));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update notifications."
      );
    } finally {
      setMarkingAll(false);
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-indigo-600" />
            <h2 className="text-lg font-semibold text-slate-900">
              Your notifications
            </h2>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            You have {unreadCount} unread{" "}
            {unreadCount === 1 ? "notification" : "notifications"}.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void loadNotifications()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => void markAllAsRead()}
            disabled={unreadCount === 0 || markingAll}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {markingAll ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCheck className="h-4 w-4" />
            )}
            Mark all as read
          </button>
        </div>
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
          Loading notifications...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <Bell className="mx-auto h-9 w-9 text-slate-300" />
          <h3 className="mt-3 font-semibold text-slate-800">
            No notifications yet
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Updates about your tasks, referrals, and membership will appear here.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <ul className="divide-y divide-slate-100">
            {items.map((item) => {
              const destination = safeInternalLink(item.link);
              const isUnread = !item.readAt;

              return (
                <li
                  key={item.id}
                  className={`flex gap-3 p-4 sm:p-5 ${
                    isUnread ? "bg-indigo-50/50" : "bg-white"
                  }`}
                >
                  <div className="mt-1 shrink-0">
                    <span
                      className={`block h-2.5 w-2.5 rounded-full ${
                        isUnread ? "bg-indigo-600" : "bg-slate-200"
                      }`}
                      aria-label={isUnread ? "Unread" : "Read"}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-slate-900">
                        {item.title}
                      </h3>
                      {isUnread && (
                        <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-700">
                          New
                        </span>
                      )}
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                      {item.message}
                    </p>
                    <p className="mt-2 text-xs text-slate-400">
                      {formatDate(item.createdAt)}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-4">
                      {destination && (
                        <Link
                          href={destination}
                          onClick={() => {
                            if (isUnread) void markAsRead(item.id);
                          }}
                          className="text-sm font-medium text-indigo-600 hover:text-indigo-800"
                        >
                          View details
                        </Link>
                      )}
                      {isUnread && (
                        <button
                          type="button"
                          onClick={() => void markAsRead(item.id)}
                          disabled={updating === item.id}
                          className="inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-slate-900 disabled:opacity-50"
                        >
                          {updating === item.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Check className="h-4 w-4" />
                          )}
                          Mark as read
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {nextCursor && (
            <div className="border-t border-slate-100 p-4 text-center">
              <button
                type="button"
                onClick={() => void loadNotifications(nextCursor)}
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
