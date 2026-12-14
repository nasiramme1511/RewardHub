import PlatformSettingsForm from "./platform-settings-form";

export default function AdminSettingsPage() {
  return (
    <div className="space-y-8">
      <section>
        <p className="mb-2 text-sm font-semibold text-blue-700">
          PLATFORM CONTROL CENTER
        </p>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
          Platform Settings
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
          Configure RewardHub identity, registration, membership, referral, and
          platform availability.
        </p>
      </section>

      <PlatformSettingsForm />
    </div>
  );
}
