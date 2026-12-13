"use client";

import { useEffect, useState } from "react";
import { Megaphone, CheckCheck, RefreshCw } from "lucide-react";

type Announcement = {
  id: string;
  title: string;
  content: string;
  publishedAt: string | null;
  createdAt: string;
  author: { fullName: string };
  isRead: boolean;
  readAt: string | null;
};

export default function UserAnnouncementCenter() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function loadAnnouncements() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/announcements", {
        cache: "no-store",
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load announcements.");
      }

      setItems(data.announcements);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load announcements."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void Promise.resolve().then(() => loadAnnouncements());
  }, []);

  async function markAsRead(id: string) {
    setBusyId(id);
    setError("");

    try {
      const response = await fetch(`/api/announcements/${id}`, {
        method: "PATCH",
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to mark announcement as read.");
      }

      setItems((current) =>
        current.map((item) =>
          item.id === id ? { ...item, isRead: true, readAt: new Date().toISOString() } : item
        )
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to mark announcement as read."
      );
    } finally {
      setBusyId(null);
    }
  }

  const unreadCount = items.filter((item) => !item.isRead).length;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-slate-900 p-6 text-white">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-500/20 p-3 text-blue-300">
              <Megaphone size={25} />
            </div>
            <div>
              <h2 className="text-xl font-bold">RewardHub announcements</h2>
              <p className="mt-1 text-sm text-slate-300">
                Important updates from the RewardHub administration team.
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-white/10 px-4 py-3 text-sm">
            <span className="font-bold">{unreadCount}</span>
            <span className="ml-1 text-slate-300">unread</span>
          </div>
        </div>
      </section>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => void loadAnnouncements()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading announcements...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Megaphone className="mx-auto text-slate-400" size={34} />
          <h3 className="mt-4 font-semibold text-slate-800">
            No announcements yet
          </h3>
          <p className="mt-2 text-sm text-slate-500">
            New updates from RewardHub will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <article
              key={item.id}
              className={`rounded-xl border bg-white p-6 ${
                item.isRead
                  ? "border-slate-200"
                  : "border-blue-200 shadow-sm"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {!item.isRead && (
                    <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
                  )}
                  <span
                    className={`text-xs font-semibold ${
                      item.isRead ? "text-slate-500" : "text-blue-700"
                    }`}
                  >
                    {item.isRead ? "READ" : "NEW ANNOUNCEMENT"}
                  </span>
                </div>

                <time className="text-xs text-slate-400">
                  {new Date(item.publishedAt ?? item.createdAt).toLocaleString()}
                </time>
              </div>

              <h3 className="mt-3 text-lg font-bold text-slate-900">
                {item.title}
              </h3>

              <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-600">
                {item.content}
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <p className="text-xs text-slate-400">
                  Published by {item.author.fullName}
                </p>

                {!item.isRead && (
                  <button
                    type="button"
                    onClick={() => void markAsRead(item.id)}
                    disabled={busyId === item.id}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    <CheckCheck size={16} />
                    {busyId === item.id ? "Saving..." : "Mark as read"}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
