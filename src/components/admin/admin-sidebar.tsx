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
  ArrowUpFromLine,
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
  ChevronDown,
  Layers,
  MessageSquare,
  SlidersHorizontal,
  UserCheck,
  type LucideIcon,
} from "lucide-react";

type AdminNavItem = {
  name: string;
  href: string;
  icon: LucideIcon;
};

type AdminNavGroup = {
  id: string;
  heading: string;
  icon: LucideIcon;
  items: AdminNavItem[];
};

const adminNavigationGroups: AdminNavGroup[] = [
  {
    id: "administration",
    heading: "ADMINISTRATION",
    icon: ShieldCheck,
    items: [
      { name: "Overview", href: "/admin", icon: LayoutDashboard },
      { name: "Users", href: "/admin/users", icon: Users },
      { name: "Memberships", href: "/admin/membership", icon: Gift },
      { name: "Referrals", href: "/admin/referrals", icon: UserCheck },
    ],
  },
  {
    id: "platform",
    heading: "PLATFORM MANAGEMENT",
    icon: Layers,
    items: [
      { name: "Products", href: "/admin/products", icon: ShoppingBag },
      { name: "Tasks", href: "/admin/tasks", icon: ClipboardList },
      { name: "Submissions", href: "/admin/submissions", icon: FileCheck },
      { name: "Transactions", href: "/admin/transactions", icon: Wallet },
      { name: "Withdrawals", href: "/admin/withdrawals", icon: ArrowUpFromLine },
    ],
  },
  {
    id: "communication",
    heading: "COMMUNICATION",
    icon: MessageSquare,
    items: [
      { name: "Announcements", href: "/admin/announcements", icon: Megaphone },
    ],
  },
  {
    id: "system",
    heading: "SYSTEM",
    icon: SlidersHorizontal,
    items: [
      { name: "Settings", href: "/admin/settings", icon: Settings },
    ],
  },
];

function isAdminRouteActive(pathname: string, href: string) {
  return href === "/admin"
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);
}

function getActiveAdminGroupId(pathname: string): string {
  for (const group of adminNavigationGroups) {
    if (group.items.some((item) => isAdminRouteActive(pathname, item.href))) {
      return group.id;
    }
  }
  return adminNavigationGroups[0].id;
}

export default function AdminSidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const activeId = getActiveAdminGroupId(pathname);
    return { [activeId]: true };
  });
  const [prevPathname, setPrevPathname] = useState(pathname);

  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    const activeId = getActiveAdminGroupId(pathname);
    if (!openGroups[activeId]) {
      setOpenGroups((prev) => ({ ...prev, [activeId]: true }));
    }
  }

  function toggleGroup(groupId: string) {
    setOpenGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  }

  function renderNavGroups(compact = false, onNavigate?: () => void) {
    return (
      <div className="space-y-3">
        {adminNavigationGroups.map((group) => {
          const GroupIcon = group.icon;
          const isOpen = Boolean(openGroups[group.id]);
          const hasActiveItem = group.items.some((item) =>
            isAdminRouteActive(pathname, item.href)
          );
          const panelId = `admin-nav-group-${group.id}${compact ? "-compact" : ""}`;

          if (compact) {
            return (
              <div
                key={group.id}
                className="space-y-1 border-t border-slate-800 pt-2 first:border-t-0 first:pt-0"
              >
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isAdminRouteActive(pathname, item.href);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={item.name}
                      aria-label={item.name}
                      aria-current={active ? "page" : undefined}
                      onClick={onNavigate}
                      className={`flex min-h-10 items-center justify-center rounded-lg px-2 py-2.5 text-sm font-medium transition ${
                        active
                          ? "bg-blue-600 text-white"
                          : "text-slate-300 hover:bg-slate-800 hover:text-white"
                      }`}
                    >
                      <Icon size={18} className="shrink-0" />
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
                    ? "text-blue-400 hover:bg-slate-900"
                    : "text-slate-400 hover:bg-slate-900 hover:text-slate-200"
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
                      const active = isAdminRouteActive(pathname, item.href);

                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          aria-current={active ? "page" : undefined}
                          tabIndex={isOpen ? 0 : -1}
                          onClick={onNavigate}
                          className={`flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                            active
                              ? "bg-blue-600 text-white"
                              : "text-slate-300 hover:bg-slate-800 hover:text-white"
                          }`}
                        >
                          <Icon size={18} className="shrink-0" />
                          <span>{item.name}</span>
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

  function workspaceLink(compact = false, onNavigate?: () => void) {
    return (
      <Link
        href="/dashboard"
        title={compact ? "Back to User Workspace" : undefined}
        aria-label={compact ? "Back to User Workspace" : undefined}
        onClick={onNavigate}
        className={`flex min-h-10 items-center rounded-lg py-2.5 text-sm text-slate-400 transition hover:bg-slate-800 hover:text-white ${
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
          className={`flex-1 overflow-y-auto py-4 ${
            collapsed ? "px-3" : "px-3.5"
          }`}
        >
          {renderNavGroups(collapsed)}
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

            <nav
              aria-label="Mobile administration"
              className="flex-1 overflow-y-auto px-3.5 py-4"
            >
              {renderNavGroups(false, () => setMobileOpen(false))}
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
