import { UserRound } from "lucide-react";
import LogoutButton from "@/components/dashboard/logout-button";
import NotificationBell from "@/components/notifications/notification-bell";

type DashboardHeaderProps = {
  fullName: string;
  email: string;
};

export default function DashboardHeader({
  fullName,
  email,
}: DashboardHeaderProps) {
  return (
    <header className="sticky top-0 z-20 flex min-h-20 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 pl-16 backdrop-blur sm:px-5 md:px-8">
      <div className="min-w-0">
        <p className="text-xs text-slate-400 sm:text-sm">Workspace</p>
        <h1 className="truncate text-base font-bold text-slate-800 sm:text-lg">
          My Dashboard
        </h1>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-4">
        <NotificationBell />

        <div className="flex items-center gap-2 border-l border-slate-200 pl-2 sm:gap-3 sm:pl-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 sm:h-10 sm:w-10">
            <UserRound size={20} />
          </div>

          <div className="hidden sm:block">
            <p className="max-w-40 truncate text-sm font-semibold text-slate-800">
              {fullName}
            </p>
            <p className="max-w-40 truncate text-xs text-slate-400">
              {email}
            </p>
          </div>

          <div className="hidden sm:block">
            <LogoutButton />
          </div>
        </div>
      </div>
    </header>
  );
}
