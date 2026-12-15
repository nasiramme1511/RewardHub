import { ShieldCheck } from "lucide-react";
import ProfileMenu from "@/components/dashboard/profile-menu";

type AdminHeaderProps = {
  fullName: string;
  email: string;
};

export default function AdminHeader({
  fullName,
  email,
}: AdminHeaderProps) {
  return (
    <header className="sticky top-0 z-20 flex min-h-20 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-4 pl-16 backdrop-blur lg:px-8">
      <div className="min-w-0">
        <div className="flex items-center gap-2 text-sm font-semibold text-blue-700">
          <ShieldCheck size={16} className="shrink-0" />
          Administrator
        </div>
        <p className="mt-1 text-xs text-slate-500 sm:text-sm">
          Manage your RewardHub platform
        </p>
      </div>

      <ProfileMenu fullName={fullName} email={email} variant="admin" />
    </header>
  );
}
