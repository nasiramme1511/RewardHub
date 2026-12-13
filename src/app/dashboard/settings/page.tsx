import { redirect } from "next/navigation";
import {
  CalendarDays,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import { prisma } from "@/lib/prisma";
import { validateSession } from "@/lib/session";
import AccountSettingsForm from "@/components/dashboard/account-settings-form";

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}

export default async function AccountSettingsPage() {
  const auth = await validateSession();

  if (!auth) {
    redirect("/login");
  }

  if (auth.user.role !== "USER") {
    redirect("/admin");
  }

  const user = await prisma.user.findUnique({
    where: {
      id: auth.user.id,
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      status: true,
      createdAt: true,
      membership: {
        select: {
          membershipNumber: true,
          tier: true,
          status: true,
          createdAt: true,
        },
      },
    },
  });

  if (!user) {
    redirect("/login");
  }

  return (
    <div className="space-y-8">
      <section>
        <p className="text-sm font-semibold uppercase tracking-wider text-emerald-600">
          Account
        </p>

        <h1 className="mt-2 text-3xl font-bold text-slate-900">
          Account Settings
        </h1>

        <p className="mt-2 text-sm leading-6 text-slate-500">
          Manage your personal information and protect your RewardHub account.
        </p>
      </section>

      <section className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <AccountSettingsForm
            fullName={user.fullName}
            email={user.email}
          />
        </div>

        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                <ShieldCheck size={21} />
              </div>

              <div>
                <h2 className="font-bold text-slate-900">
                  Account Information
                </h2>

                <p className="text-xs text-slate-500">
                  Your account details
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-4">
              <InfoRow label="Account role" value={user.role} />

              <InfoRow
                label="Account status"
                value={user.status}
                status={user.status === "ACTIVE"}
              />

              <InfoRow
                label="Member since"
                value={formatDate(user.createdAt)}
              />
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
                <UserRound size={21} />
              </div>

              <div>
                <h2 className="font-bold text-slate-900">
                  Membership
                </h2>

                <p className="text-xs text-slate-500">
                  Your RewardHub membership
                </p>
              </div>
            </div>

            {user.membership ? (
              <div className="mt-6 space-y-4">
                <InfoRow
                  label="Membership number"
                  value={user.membership.membershipNumber}
                />

                <InfoRow
                  label="Membership tier"
                  value={user.membership.tier}
                />

                <InfoRow
                  label="Membership status"
                  value={user.membership.status}
                  status={user.membership.status === "ACTIVE"}
                />

                <InfoRow
                  label="Membership since"
                  value={formatDate(user.membership.createdAt)}
                />
              </div>
            ) : (
              <p className="mt-5 text-sm text-slate-500">
                No membership record is currently associated with your account.
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-slate-900 p-6 text-white">
            <div className="flex items-center gap-3">
              <CalendarDays className="text-emerald-400" size={21} />

              <h2 className="font-bold">Account Security</h2>
            </div>

            <p className="mt-3 text-sm leading-6 text-slate-300">
              Never share your password. RewardHub administrators will
              never ask you to disclose it.
            </p>
          </section>
        </div>
      </section>
    </div>
  );
}

function InfoRow({
  label,
  value,
  status,
}: {
  label: string;
  value: string;
  status?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1 border-b border-slate-100 pb-3 last:border-0 last:pb-0">
      <span className="text-xs font-medium text-slate-400">
        {label}
      </span>

      <span
        className={`break-all text-sm font-semibold ${
          status === undefined
            ? "text-slate-800"
            : status
              ? "text-emerald-700"
              : "text-red-600"
        }`}
      >
        {value}
      </span>
    </div>
  );
}
