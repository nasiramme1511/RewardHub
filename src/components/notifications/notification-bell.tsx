"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell } from "lucide-react";

export default function NotificationBell() {
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let active = true;

    async function refreshCount() {
      try {
        const response = await fetch("/api/notifications?limit=1", {
          cache: "no-store",
        });

        if (!response.ok) return;

        const data = await response.json();

        if (active && data.success) {
          setUnreadCount(data.unreadCount);
        }
      } catch {
        // Keep the existing count if the request temporarily fails.
      }
    }

    const refresh = () => {
      void refreshCount();
    };

    void Promise.resolve().then(refresh);

    window.addEventListener("focus", refresh);
    window.addEventListener("rewardhub:notifications-updated", refresh);

    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
      window.removeEventListener("rewardhub:notifications-updated", refresh);
    };
  }, []);

  return (
    <Link
      href="/dashboard/notifications"
      aria-label={`Notifications, ${unreadCount} unread`}
      className="relative rounded-full bg-slate-100 p-2.5 text-slate-600 transition hover:bg-emerald-50 hover:text-emerald-700"
    >
      <Bell size={20} />

      {unreadCount > 0 && (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      )}
    </Link>
  );
}
