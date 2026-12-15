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
  ChevronDown,
  Compass,
  Award,
  MessageSquare,
  UserCog,
  type LucideIcon,
} from "lucide-react";

type NavItem = {
  label: string;
  icon: LucideIcon;
  href: string;
  showUnreadBadge?: boolean;
};

type NavGroup = {
  id: string;
  heading: string;
  icon: LucideIcon;
  items: NavItem[];
};

const navigationGroups: NavGroup[] = [
  {
    id: "main",
    heading: "MAIN",
    icon: Compass,
    items: [
      { label: "Overview", icon: LayoutDashboard, href: "/dashboard" },
      { label: "Products", icon: ShoppingBag, href: "/dashboard/products" },
      { label: "Tasks & Rewards", icon: ClipboardList, href: "/dashboard/tasks" },
    ],
  },
  {
    id: "rewards",
    heading: "MY REWARDS",
    icon: Award,
    items: [
      { label: "Membership", icon: Gift, href: "/dashboard/membership" },
      { label: "My Wallet", icon: Wallet, href: "/dashboard/wallet" },
      { label: "Transactions", icon: ArrowLeftRight, href: "/dashboard/transactions" },
      { label: "Referrals", icon: Users, href: "/dashboard/referrals" },
    ],
  },
  {
    id: "communication",
    heading: "COMMUNICATION",
    icon: MessageSquare,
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
    id: "account",
    heading: "ACCOUNT",
    icon: UserCog,
    items: [
      { label: "Activity History", icon: History, href: "/dashboard/activity" },
      { label: "Account Settings", icon: Settings, href: "/dashboard/settings" },
    ],
  },
];

function isRouteActive(pathname: string, href: string) {
  return href === "/dashboard"
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);
}

function getActiveGroupId(pathname: string): string {
  for (const group of navigationGroups) {
    if (group.items.some((item) => isRouteActive(pathname, item.href))) {
      return group.id;
    }
  }
  return navigationGroups[0].id;
}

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
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const activeId = getActiveGroupId(pathname);
    return { [activeId]: true };
  });
  const [prevPathname, setPrevPathname] = useState(pathname);

  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    const activeId = getActiveGroupId(pathname);
    if (!openGroups[activeId]) {
      setOpenGroups((prev) => ({ ...prev, [activeId]: true }));
    }
  }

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

  function toggleGroup(groupId: string) {
    setOpenGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  }

  function renderNavGroups(compact = false, onNavigate?: () => void) {
    return (
      <div className="space-y-3">
        {navigationGroups.map((group) => {
          const GroupIcon = group.icon;
          const isOpen = Boolean(openGroups[group.id]);
          const hasActiveItem = group.items.some((item) =>
            isRouteActive(pathname, item.href)
          );
          const panelId = `user-nav-group-${group.id}${compact ? "-compact" : ""}`;

          if (compact) {
            return (
              <div key={group.id} className="space-y-1 border-t border-slate-100 pt-2 first:border-t-0 first:pt-0">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isRouteActive(pathname, item.href);
                  const badgeCount = item.showUnreadBadge ? unreadCount : 0;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={item.label}
                      aria-label={
                        badgeCount > 0
                          ? `${item.label} (${badgeCount} unread)`
                          : item.label
                      }
                      aria-current={active ? "page" : undefined}
                      onClick={onNavigate}
                      className={`relative flex min-h-10 items-center justify-center rounded-xl px-2 py-2.5 text-sm font-medium transition-colors ${
                        active
                          ? "bg-emerald-50 text-emerald-700"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      <Icon size={18} className="shrink-0" />
                      {badgeCount > 0 && (
                        <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white" />
                      )}
                    </Link>
                  );
                })}
              </div>
            );
          }

          return (
            <div key={group.id}>
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                aria-expanded={isOpen}
                aria-controls={panelId}
                className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-[11px] font-semibold uppercase tracking-wider transition-colors ${
                  hasActiveItem
                    ? "text-emerald-700 hover:bg-emerald-50/50"
                    : "text-slate-400 hover:bg-slate-50 hover:text-slate-700"
                }`}
              >
                <span className="flex items-center gap-2">
                  <GroupIcon size={14} className="shrink-0" />
                  <span>{group.heading}</span>
                </span>
                <ChevronDown
                  size={14}
                  className={`shrink-0 transition-transform duration-200 ${
                    isOpen ? "rotate-0" : "-rotate-90"
                  }`}
                />
              </button>

              <div
                id={panelId}
                className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                  isOpen
                    ? "grid-rows-[1fr] opacity-100"
                    : "grid-rows-[0fr] opacity-0"
                }`}
              >
                <div className="overflow-hidden">
                  <div className="mt-1 space-y-1">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = isRouteActive(pathname, item.href);
                      const badgeCount = item.showUnreadBadge ? unreadCount : 0;

                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          aria-current={active ? "page" : undefined}
                          tabIndex={isOpen ? 0 : -1}
                          onClick={onNavigate}
                          className={`flex min-h-10 items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                            active
                              ? "bg-emerald-50 text-emerald-700"
                              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                          }`}
                        >
                          <span className="flex items-center gap-3">
                            <Icon size={18} className="shrink-0" />
                            <span>{item.label}</span>
                          </span>

                          {badgeCount > 0 && (
                            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-semibold text-white">
                              {badgeCount > 99 ? "99+" : badgeCount}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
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
          className={`flex-1 overflow-y-auto py-4 ${
            collapsed ? "px-3" : "px-3.5"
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
              className="flex-1 overflow-y-auto px-3.5 py-4"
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
