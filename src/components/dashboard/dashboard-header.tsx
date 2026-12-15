import NotificationBell from "@/components/notifications/notification-bell";
import ProfileMenu from "@/components/dashboard/profile-menu";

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

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <NotificationBell />
        <ProfileMenu fullName={fullName} email={email} variant="user" />
      </div>
    </header>
  );
}
