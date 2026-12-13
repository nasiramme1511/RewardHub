import { ShieldCheck } from "lucide-react";
import LogoutButton from "@/components/dashboard/logout-button";

type AdminHeaderProps = {
  fullName: string;
  email: string;
};

export default function AdminHeader({
  fullName,
  email,
}: AdminHeaderProps) {
  return (
    <header className="flex min-h-20 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 pl-16 py-4 lg:px-8">
      <div className="min-w-0">
        <div className="flex items-center gap-2 text-sm font-semibold text-blue-700">
          <ShieldCheck size={16} className="shrink-0" />
          Administrator
        </div>
        <p className="mt-1 text-xs text-slate-500 sm:text-sm">
          Manage your RewardHub platform
        </p>
      </div>

      <div className="flex min-w-0 items-center gap-3">
        <div className="min-w-0 text-right">
          <p className="max-w-40 truncate text-sm font-semibold text-slate-900">
            {fullName}
          </p>
          <p className="hidden max-w-48 truncate text-xs text-slate-500 sm:block">
            {email}
          </p>
        </div>

        <LogoutButton />
      </div>
    </header>
  );
}
