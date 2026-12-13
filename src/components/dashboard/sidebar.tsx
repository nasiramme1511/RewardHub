"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingBag,
  ClipboardList,
  Wallet,
  ArrowLeftRight,
  Users,
  Settings,
  Headset,
  Gift,
  Bell,
  History,
  Megaphone,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
} from "lucide-react";

const navigation = [
  { label: "Overview", icon: LayoutDashboard, href: "/dashboard" },
  { label: "Products", icon: ShoppingBag, href: "/dashboard/products" },
  { label: "Tasks & Rewards", icon: ClipboardList, href: "/dashboard/tasks" },
  { label: "Membership", icon: Gift, href: "/dashboard/membership" },
  { label: "My Wallet", icon: Wallet, href: "/dashboard/wallet" },
  { label: "Transactions", icon: ArrowLeftRight, href: "/dashboard/transactions" },
  { label: "Referrals", icon: Users, href: "/dashboard/referrals" },
  { label: "Announcements", icon: Megaphone, href: "/dashboard/announcements" },
  { label: "Notifications", icon: Bell, href: "/dashboard/notifications" },
  { label: "Activity History", icon: History, href: "/dashboard/activity" },
  { label: "Account Settings", icon: Settings, href: "/dashboard/settings" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  function isActive(href: string) {
    return href === "/dashboard"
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
          title={compact ? item.label : undefined}
          aria-label={compact ? item.label : undefined}
          aria-current={active ? "page" : undefined}
          onClick={onNavigate}
          className={`flex min-h-11 items-center rounded-xl py-3 text-sm font-medium transition-colors ${
            compact ? "justify-center px-2" : "gap-3 px-3"
          } ${
            active
              ? "bg-emerald-50 text-emerald-700"
              : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
          }`}
        >
          <Icon size={19} className="shrink-0" />
          {!compact && <span>{item.label}</span>}
        </Link>
      );
    });
  }

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-slate-200 bg-white transition-[width] duration-200 lg:flex ${
          collapsed ? "w-20" : "w-64"
        }`}
      >
        <div
          className={`flex min-h-20 items-center border-b border-slate-100 ${
            collapsed ? "justify-center px-2" : "justify-between px-5"
          }`}
        >
          {collapsed ? (
            <Link href="/" title="RewardHub" aria-label="RewardHub home">
              <span className="text-xl font-extrabold text-slate-900">
                R<span className="text-emerald-500">H</span>
              </span>
            </Link>
          ) : (
            <div>
              <Link href="/" className="text-2xl font-bold tracking-tight text-slate-900">
                Reward<span className="text-emerald-500">Hub</span>
              </Link>
              <p className="mt-1 text-xs text-slate-400">User workspace</p>
            </div>
          )}

          <button
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={`rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 ${
              collapsed ? "absolute right-1 top-2" : ""
            }`}
          >
            {collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
          </button>
        </div>

        <nav
          aria-label="Main menu"
          className={`flex-1 space-y-2 overflow-y-auto py-6 ${
            collapsed ? "px-3" : "px-4"
          }`}
        >
          {!collapsed && (
            <p className="mb-4 px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Main Menu
            </p>
          )}
          {navigationLinks(collapsed)}
        </nav>

        <div className="border-t border-slate-100 p-3">
          {collapsed ? (
            <div className="flex justify-center rounded-xl p-3 text-slate-500" title="Customer support">
              <Headset size={19} />
            </div>
          ) : (
            <div className="rounded-xl bg-slate-50 p-4">
              <div className="flex items-center gap-2 text-slate-700">
                <Headset size={18} />
                <span className="text-sm font-semibold">Need help?</span>
              </div>
              <p className="mt-2 text-xs leading-5 text-slate-500">
                Customer support will be available here.
              </p>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile menu button */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        aria-label="Open navigation menu"
        aria-expanded={mobileOpen}
        aria-controls="mobile-user-sidebar"
        className="fixed left-3 top-4 z-50 rounded-lg border border-slate-200 bg-white p-2.5 text-slate-700 shadow-sm lg:hidden"
      >
        <Menu size={20} />
      </button>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 bg-slate-950/50"
          />

          <aside
            id="mobile-user-sidebar"
            className="absolute inset-y-0 left-0 flex w-[min(19rem,85vw)] flex-col bg-white shadow-2xl"
          >
            <div className="flex min-h-20 items-center justify-between border-b border-slate-100 px-5">
              <div>
                <Link
                  href="/"
                  onClick={() => setMobileOpen(false)}
                  className="text-2xl font-bold tracking-tight text-slate-900"
                >
                  Reward<span className="text-emerald-500">Hub</span>
                </Link>
                <p className="mt-1 text-xs text-slate-400">User workspace</p>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={21} />
              </button>
            </div>

            <nav aria-label="Mobile main menu" className="flex-1 space-y-2 overflow-y-auto px-4 py-5">
              <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Main Menu
              </p>
              {navigationLinks(false, () => setMobileOpen(false))}
            </nav>

            <div className="border-t border-slate-100 p-4">
              <div className="rounded-xl bg-slate-50 p-4">
                <div className="flex items-center gap-2 text-slate-700">
                  <Headset size={18} />
                  <span className="text-sm font-semibold">Need help?</span>
                </div>
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  Customer support will be available here.
                </p>
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
