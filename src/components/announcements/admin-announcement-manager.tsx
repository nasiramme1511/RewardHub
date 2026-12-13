"use client";

import { useEffect, useState } from "react";
import {
  Megaphone,
  Save,
  Send,
  Archive,
  RefreshCw,
} from "lucide-react";

type Announcement = {
  id: string;
  title: string;
  content: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  author: { fullName: string };
  _count: { reads: number };
};

export default function AdminAnnouncementManager() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadAnnouncements() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/announcements", {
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

  function resetForm() {
    setTitle("");
    setContent("");
    setEditingId(null);
    setError("");
    setMessage("");
  }

  function editAnnouncement(item: Announcement) {
    setEditingId(item.id);
    setTitle(item.title);
    setContent(item.content);
    setMessage("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submitDraft(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        editingId
          ? `/api/admin/announcements/${editingId}`
          : "/api/admin/announcements",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            editingId
              ? { action: "SAVE", title, content }
              : { title, content }
          ),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to save announcement.");
      }

      setMessage(data.message || "Draft saved successfully.");
      resetForm();
      await loadAnnouncements();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save announcement."
      );
    } finally {
      setSaving(false);
    }
  }

  async function performAction(
    id: string,
    action: "PUBLISH" | "ARCHIVE"
  ) {
    const confirmation =
      action === "PUBLISH"
        ? "Publish this announcement and notify all active users?"
        : "Archive this announcement? It will no longer appear to users.";

    if (!window.confirm(confirmation)) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`/api/admin/announcements/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to update announcement.");
      }

      setMessage(
        action === "PUBLISH"
          ? `${data.message} Notifications created for ${data.notifiedUsers} active users.`
          : data.message
      );

      await loadAnnouncements();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update announcement."
      );
    } finally {
      setSaving(false);
    }
  }

  const statusStyle = {
    DRAFT: "bg-amber-100 text-amber-800",
    PUBLISHED: "bg-emerald-100 text-emerald-800",
    ARCHIVED: "bg-slate-200 text-slate-700",
  };

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-xl bg-blue-50 p-3 text-blue-700">
            <Megaphone size={24} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {editingId ? "Edit announcement draft" : "Create announcement"}
            </h2>
            <p className="text-sm text-slate-500">
              Write a message for your RewardHub users.
            </p>
          </div>
        </div>

        <form onSubmit={submitDraft} className="space-y-4">
          <div>
            <label
              htmlFor="announcement-title"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Announcement title
            </label>
            <input
              id="announcement-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
              minLength={3}
              maxLength={160}
              placeholder="Enter a clear announcement title"
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label
              htmlFor="announcement-content"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Announcement message
            </label>
            <textarea
              id="announcement-content"
              value={content}
              onChange={(event) => setContent(event.target.value)}
              required
              minLength={5}
              maxLength={10000}
              rows={7}
              placeholder="Write your announcement..."
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
            <p className="mt-1 text-right text-xs text-slate-400">
              {content.length}/10,000 characters
            </p>
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          {message && (
            <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
              {message}
            </p>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Save size={17} />
              {saving ? "Saving..." : editingId ? "Save changes" : "Save draft"}
            </button>

            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel editing
              </button>
            )}
          </div>
        </form>
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Announcement history
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Manage drafts, published announcements, and archived messages.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadAnnouncements()}
            disabled={loading}
            aria-label="Refresh announcements"
            className="rounded-lg border border-slate-200 p-3 text-slate-600 hover:bg-white disabled:opacity-50"
          >
            <RefreshCw size={18} />
          </button>
        </div>

        {loading ? (
          <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading announcements...
          </p>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <Megaphone className="mx-auto text-slate-400" size={32} />
            <p className="mt-3 font-semibold text-slate-700">
              No announcements yet
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Create your first announcement above.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {items.map((item) => (
              <article
                key={item.id}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle[item.status]}`}>
                        {item.status}
                      </span>
                      <span className="text-xs text-slate-400">
                        {new Date(item.createdAt).toLocaleString()}
                      </span>
                    </div>

                    <h3 className="text-lg font-bold text-slate-900">
                      {item.title}
                    </h3>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                      {item.content}
                    </p>
                    <p className="mt-3 text-xs text-slate-400">
                      By {item.author.fullName}
                      {item.status === "PUBLISHED" &&
                        ` · ${item._count.reads} users have read this`}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                  {item.status === "DRAFT" && (
                    <>
                      <button
                        type="button"
                        onClick={() => editAnnouncement(item)}
                        disabled={saving}
                        className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        Edit draft
                      </button>

                      <button
                        type="button"
                        onClick={() => void performAction(item.id, "PUBLISH")}
                        disabled={saving}
                        className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <Send size={15} />
                        Publish and notify
                      </button>
                    </>
                  )}

                  {item.status !== "ARCHIVED" && (
                    <button
                      type="button"
                      onClick={() => void performAction(item.id, "ARCHIVE")}
                      disabled={saving}
                      className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                    >
                      <Archive size={15} />
                      Archive
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
