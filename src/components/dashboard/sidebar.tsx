"use client";

import { useEffect, useState } from "react";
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
  type LucideIcon,
} from "lucide-react";
import LogoutButton from "@/components/dashboard/logout-button";

type NavItem = {
  label: string;
  icon: LucideIcon;
  href: string;
  showUnreadBadge?: boolean;
};

type NavGroup = {
  heading: string;
  items: NavItem[];
  includeSignOut?: boolean;
};

const navigationGroups: NavGroup[] = [
  {
    heading: "MAIN",
    items: [
      { label: "Overview", icon: LayoutDashboard, href: "/dashboard" },
      { label: "Products", icon: ShoppingBag, href: "/dashboard/products" },
      { label: "Tasks & Rewards", icon: ClipboardList, href: "/dashboard/tasks" },
    ],
  },
  {
    heading: "MY REWARDS",
    items: [
      { label: "Membership", icon: Gift, href: "/dashboard/membership" },
      { label: "My Wallet", icon: Wallet, href: "/dashboard/wallet" },
      { label: "Transactions", icon: ArrowLeftRight, href: "/dashboard/transactions" },
      { label: "Referrals", icon: Users, href: "/dashboard/referrals" },
    ],
  },
  {
    heading: "COMMUNICATION",
    items: [
      { label: "Announcements", icon: Megaphone, href: "/dashboard/announcements" },
      {
        label: "Notifications",
        icon: Bell,
        href: "/dashboard/notifications",
        showUnreadBadge: true,
      },
    ],
  },
  {
    heading: "ACCOUNT",
    items: [
      { label: "Activity History", icon: History, href: "/dashboard/activity" },
      { label: "Account Settings", icon: Settings, href: "/dashboard/settings" },
    ],
    includeSignOut: true,
  },
];

export default function Sidebar({
  platformName = "RewardHub",
  supportEmail = "",
}: {
  platformName?: string;
  supportEmail?: string;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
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

        if (active && data.success && typeof data.unreadCount === "number") {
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

  function isActive(href: string) {
    return href === "/dashboard"
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`);
  }

  function renderNavGroups(compact = false, onNavigate?: () => void) {
    return (
      <div className="space-y-5">
        {navigationGroups.map((group) => (
          <div key={group.heading}>
            {!compact ? (
              <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {group.heading}
              </p>
            ) : (
              <div className="mx-3 mb-2 border-t border-slate-100 first:hidden" />
            )}

            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                const badgeCount = item.showUnreadBadge ? unreadCount : 0;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={compact ? item.label : undefined}
                    aria-label={
                      compact
                        ? badgeCount > 0
                          ? `${item.label} (${badgeCount} unread)`
                          : item.label
                        : undefined
                    }
                    aria-current={active ? "page" : undefined}
                    onClick={onNavigate}
                    className={`relative flex min-h-10 items-center rounded-xl py-2.5 text-sm font-medium transition-colors ${
                      compact ? "justify-center px-2" : "justify-between px-3"
                    } ${
                      active
                        ? "bg-emerald-50 text-emerald-700"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon size={18} className="shrink-0" />
                      {!compact && <span>{item.label}</span>}
                    </span>

                    {badgeCount > 0 && !compact && (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-semibold text-white">
                        {badgeCount > 99 ? "99+" : badgeCount}
                      </span>
                    )}

                    {badgeCount > 0 && compact && (
                      <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white" />
                    )}
                  </Link>
                );
              })}

              {group.includeSignOut && !compact && (
                <div className="pt-1">
                  <LogoutButton />
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    );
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
            <Link href="/" title={platformName} aria-label={`${platformName} home`}>
              <span className="text-xl font-extrabold text-slate-900">
                {platformName.slice(0, 2).toUpperCase()}
              </span>
            </Link>
          ) : (
            <div>
              <Link
                href="/"
                className="text-2xl font-bold tracking-tight text-slate-900"
              >
                {platformName}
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
          className={`flex-1 overflow-y-auto py-5 ${
            collapsed ? "px-3" : "px-4"
          }`}
        >
          {renderNavGroups(collapsed)}
        </nav>

        <div className="border-t border-slate-100 p-3">
          {collapsed ? (
            <div
              className="flex justify-center rounded-xl p-3 text-slate-500"
              title="Customer support"
            >
              <Headset size={19} />
            </div>
          ) : (
            <div className="rounded-xl bg-slate-50 p-3.5">
              <div className="flex items-center gap-2 text-slate-700">
                <Headset size={17} />
                <span className="text-xs font-semibold">Need help?</span>
              </div>
              <p className="mt-1.5 text-xs leading-5 text-slate-500">
                {supportEmail ? (
                  <>
                    Contact{" "}
                    <a
                      href={`mailto:${supportEmail}`}
                      className="font-medium text-emerald-700 hover:underline"
                    >
                      {supportEmail}
                    </a>
                  </>
                ) : (
                  "Customer support will be available here."
                )}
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
                  {platformName}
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

            <nav
              aria-label="Mobile main menu"
              className="flex-1 overflow-y-auto px-4 py-5"
            >
              {renderNavGroups(false, () => setMobileOpen(false))}
            </nav>

            <div className="border-t border-slate-100 p-4">
              <div className="rounded-xl bg-slate-50 p-3.5">
                <div className="flex items-center gap-2 text-slate-700">
                  <Headset size={17} />
                  <span className="text-xs font-semibold">Need help?</span>
                </div>
                <p className="mt-1.5 text-xs leading-5 text-slate-500">
                  {supportEmail ? (
                    <>
                      Contact{" "}
                      <a
                        href={`mailto:${supportEmail}`}
                        className="font-medium text-emerald-700 hover:underline"
                      >
                        {supportEmail}
                      </a>
                    </>
                  ) : (
                    "Customer support will be available here."
                  )}
                </p>
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
