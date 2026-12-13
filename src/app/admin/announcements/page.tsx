import AdminAnnouncementManager from "@/components/announcements/admin-announcement-manager";

export default function AdminAnnouncementsPage() {
  return (
    <div className="space-y-2">
      <div className="mb-8">
        <p className="mb-2 text-sm font-semibold text-blue-700">
          ADMINISTRATION
        </p>
        <h1 className="text-3xl font-bold text-slate-900">
          Announcements
        </h1>
        <p className="mt-2 text-slate-600">
          Publish important updates and communicate with RewardHub users.
        </p>
      </div>

      <AdminAnnouncementManager />
    </div>
  );
}
