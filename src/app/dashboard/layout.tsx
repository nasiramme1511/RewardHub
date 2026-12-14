import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";

import Sidebar from "@/components/dashboard/sidebar";
import DashboardHeader from "@/components/dashboard/dashboard-header";
import LogoutButton from "@/components/dashboard/logout-button";
import { getPlatformSettings } from "@/lib/platform-settings";
import { validateSession } from "@/lib/session";
export const instant = false;

async function AuthenticatedDashboard({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const auth = await validateSession();

  if (!auth) {
    redirect("/login");
  }

  // Keep administrators out of the regular-user workspace.
  // Render a notice instead of throwing NEXT_REDIRECT.
  if (auth.user.role === "ADMIN") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
        <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 3 3 7v2c0 5.5 3.8 9.8 9 12 5.2-2.2 9-6.5 9-12V7l-9-4Z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          </div>

          <h1 className="mt-5 text-2xl font-bold text-slate-900">
            Administrator Account
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-500">
            You are signed in as an administrator. The regular-user
            workspace is not available to administrator accounts.
            Please use the secure administration workspace.
          </p>

          <Link
            href="/admin"
            className="mt-7 inline-flex w-full items-center justify-center rounded-lg bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            Open Admin Workspace
          </Link>
        </div>
      </main>
    );
  }

  const settings = await getPlatformSettings();

  if (settings.maintenanceMode) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-12">
        <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
              <path d="M12 9v4" />
              <path d="M12 17h.01" />
            </svg>
          </div>

          <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-amber-700">
            Scheduled Maintenance
          </p>

          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            {settings.platformName} is temporarily unavailable
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-500">
            We are performing scheduled maintenance to improve your experience.
            Your account, wallet balance, and existing records are safe and
            preserved. Please check back shortly.
          </p>

          {settings.supportEmail && (
            <p className="mt-4 text-xs text-slate-500">
              Need urgent assistance? Contact{" "}
              <a
                href={`mailto:${settings.supportEmail}`}
                className="font-medium text-blue-600 hover:underline"
              >
                {settings.supportEmail}
              </a>
            </p>
          )}

          <div className="mt-7 flex items-center justify-center gap-3">
            <LogoutButton />
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      <Sidebar
        platformName={settings.platformName}
        supportEmail={settings.supportEmail}
      />

      <div className="min-w-0 flex-1">
        <DashboardHeader
          fullName={auth.user.fullName}
          email={auth.user.email}
        />

        <main className="mx-auto w-full max-w-7xl p-5 md:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50">
          <p className="text-sm text-slate-500">
            Loading your secure workspace...
          </p>
        </div>
      }
    >
      <AuthenticatedDashboard>
        {children}
      </AuthenticatedDashboard>
    </Suspense>
  );
}
