"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, Settings, ShieldCheck, UserRound } from "lucide-react";
import LogoutButton from "@/components/dashboard/logout-button";

type ProfileMenuProps = {
  fullName: string;
  email: string;
  variant: "user" | "admin";
};

export default function ProfileMenu({
  fullName,
  email,
  variant,
}: ProfileMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const isAdmin = variant === "admin";
  const settingsHref = isAdmin ? "/admin/settings" : "/dashboard/settings";
  const settingsLabel = isAdmin ? "Platform Settings" : "Account Settings";

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Open account menu"
        className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-left transition hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
      >
        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full sm:h-9 sm:w-9 ${
            isAdmin
              ? "bg-blue-100 text-blue-700"
              : "bg-emerald-100 text-emerald-700"
          }`}
        >
          {isAdmin ? <ShieldCheck size={18} /> : <UserRound size={18} />}
        </div>

        <div className="hidden min-w-0 sm:block">
          <p className="max-w-36 truncate text-sm font-semibold text-slate-800">
            {fullName}
          </p>
          <p className="max-w-36 truncate text-xs text-slate-400">{email}</p>
        </div>

        <ChevronDown
          size={15}
          className={`shrink-0 text-slate-400 transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-2 shadow-lg"
        >
          <div className="border-b border-slate-100 px-3 py-2.5">
            <p className="truncate text-sm font-semibold text-slate-900">
              {fullName}
            </p>
            <p className="truncate text-xs text-slate-500">{email}</p>
          </div>

          <div className="py-1.5">
            <Link
              href={settingsHref}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 hover:text-slate-900"
            >
              <Settings size={16} className="text-slate-400" />
              {settingsLabel}
            </Link>
          </div>

          <div className="border-t border-slate-100 pt-1.5">
            <LogoutButton />
          </div>
        </div>
      )}
    </div>
  );
}
