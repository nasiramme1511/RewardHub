import UserAnnouncementCenter from "@/components/announcements/user-announcement-center";

export default function UserAnnouncementsPage() {
  return (
    <div className="space-y-2">
      <div className="mb-8">
        <p className="mb-2 text-sm font-semibold text-blue-700">
          USER WORKSPACE
        </p>
        <h1 className="text-3xl font-bold text-slate-900">
          Announcements
        </h1>
        <p className="mt-2 text-slate-600">
          Stay informed about RewardHub news and important updates.
        </p>
      </div>

      <UserAnnouncementCenter />
    </div>
  );
}
