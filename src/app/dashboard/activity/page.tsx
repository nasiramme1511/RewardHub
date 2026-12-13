import ActivityHistory from "@/components/activity/activity-history";

export default function ActivityPage() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Activity History
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Review important actions and changes associated with your account.
        </p>
      </div>

      <ActivityHistory />
    </div>
  );
}
