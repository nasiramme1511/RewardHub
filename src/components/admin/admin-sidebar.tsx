"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  ClipboardList,
  FileCheck,
  Wallet,
  Settings,
  ArrowLeft,
  ShieldCheck,
  ShoppingBag,
  Gift,
  Megaphone,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
} from "lucide-react";

const navigation = [
  { name: "Overview", href: "/admin", icon: LayoutDashboard },
  { name: "Users", href: "/admin/users", icon: Users },
  { name: "Memberships", href: "/admin/membership", icon: Gift },
  { name: "Referrals", href: "/admin/referrals", icon: Users },
  { name: "Products", href: "/admin/products", icon: ShoppingBag },
  { name: "Tasks", href: "/admin/tasks", icon: ClipboardList },
  { name: "Submissions", href: "/admin/submissions", icon: FileCheck },
  { name: "Transactions", href: "/admin/transactions", icon: Wallet },
  { name: "Announcements", href: "/admin/announcements", icon: Megaphone },
  { name: "Settings", href: "/admin/settings", icon: Settings },
];

export default function AdminSidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  function isActive(href: string) {
    return href === "/admin"
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`);
  }

  function navigationLinks(compact = false, onNavigate?: () => void) {
    return navigation.map((item) => {
      const Icon = item.icon;
      const active = isActive(item.href);

      return (
        <Link
          key={item.href}
          href={item.href}
          title={compact ? item.name : undefined}
          aria-label={compact ? item.name : undefined}
          aria-current={active ? "page" : undefined}
          onClick={onNavigate}
          className={`flex min-h-11 items-center rounded-lg py-3 text-sm font-medium transition ${
            compact ? "justify-center px-2" : "gap-3 px-3"
          } ${
            active
              ? "bg-blue-600 text-white"
              : "text-slate-300 hover:bg-slate-800 hover:text-white"
          }`}
        >
          <Icon size={19} className="shrink-0" />
          {!compact && <span>{item.name}</span>}
        </Link>
      );
    });
  }

  function workspaceLink(compact = false, onNavigate?: () => void) {
    return (
      <Link
        href="/dashboard"
        title={compact ? "Back to User Workspace" : undefined}
        aria-label={compact ? "Back to User Workspace" : undefined}
        onClick={onNavigate}
        className={`flex min-h-11 items-center rounded-lg py-3 text-sm text-slate-400 transition hover:bg-slate-800 hover:text-white ${
          compact ? "justify-center px-2" : "gap-3 px-3"
        }`}
      >
        <ArrowLeft size={18} className="shrink-0" />
        {!compact && <span>Back to User Workspace</span>}
      </Link>
    );
  }

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-slate-800 bg-slate-950 text-white transition-[width] duration-200 lg:flex ${
          collapsed ? "w-20" : "w-64"
        }`}
      >
        <div
          className={`flex min-h-20 items-center border-b border-slate-800 ${
            collapsed ? "justify-center px-2" : "justify-between px-5"
          }`}
        >
          {collapsed ? (
            <div className="rounded-lg bg-blue-600 p-2" title="RewardHub Admin">
              <ShieldCheck size={22} />
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-600 p-2">
                <ShieldCheck size={22} />
              </div>
              <div>
                <h2 className="text-lg font-bold">RewardHub</h2>
                <p className="text-xs text-slate-400">Admin Panel</p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={collapsed ? "Expand admin sidebar" : "Collapse admin sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={`rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white ${
              collapsed ? "absolute right-1 top-2" : ""
            }`}
          >
            {collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
          </button>
        </div>

        <nav
          aria-label="Administration"
          className={`flex-1 space-y-1 overflow-y-auto py-5 ${
            collapsed ? "px-3" : "px-4"
          }`}
        >
          {!collapsed && (
            <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Administration
            </p>
          )}
          {navigationLinks(collapsed)}
        </nav>

        <div className="border-t border-slate-800 p-3">
          {workspaceLink(collapsed)}
        </div>
      </aside>

      {/* Mobile menu button */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        aria-label="Open admin navigation menu"
        aria-expanded={mobileOpen}
        aria-controls="mobile-admin-sidebar"
        className="fixed left-3 top-4 z-50 rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-white shadow-sm lg:hidden"
      >
        <Menu size={20} />
      </button>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <button
            type="button"
            aria-label="Close admin navigation menu"
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 bg-slate-950/60"
          />

          <aside
            id="mobile-admin-sidebar"
            className="absolute inset-y-0 left-0 flex w-[min(19rem,85vw)] flex-col border-r border-slate-800 bg-slate-950 text-white shadow-2xl"
          >
            <div className="flex min-h-20 items-center justify-between border-b border-slate-800 px-5">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-blue-600 p-2">
                  <ShieldCheck size={22} />
                </div>
                <div>
                  <h2 className="text-lg font-bold">RewardHub</h2>
                  <p className="text-xs text-slate-400">Admin Panel</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close admin navigation menu"
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X size={21} />
              </button>
            </div>

            <nav aria-label="Mobile administration" className="flex-1 space-y-1 overflow-y-auto px-4 py-5">
              <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Administration
              </p>
              {navigationLinks(false, () => setMobileOpen(false))}
            </nav>

            <div className="border-t border-slate-800 p-3">
              {workspaceLink(false, () => setMobileOpen(false))}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
