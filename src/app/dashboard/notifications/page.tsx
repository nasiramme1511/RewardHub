import NotificationCenter from "@/components/notifications/notification-center";

export default function NotificationsPage() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Notifications
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Stay informed about important updates to your RewardHub account.
        </p>
      </div>

      <NotificationCenter />
    </div>
  );
}
