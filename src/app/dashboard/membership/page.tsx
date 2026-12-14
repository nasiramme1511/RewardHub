import { redirect } from "next/navigation";
import {
  BadgeCheck,
  CalendarDays,
  ShieldCheck,
  Gift,
  ClipboardList,
  ShoppingBag,
  Wallet,
  ReceiptText,
} from "lucide-react";

import { getPlatformSettings } from "@/lib/platform-settings";
import { prisma } from "@/lib/prisma";
import { validateSession } from "@/lib/session";

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "long",
  day: "numeric",
});

const benefits = [
  {
    title: "Personal account",
    description: "Access your personal RewardHub dashboard.",
    icon: ShieldCheck,
  },
  {
    title: "Products catalogue",
    description: "Explore the published products catalogue.",
    icon: ShoppingBag,
  },
  {
    title: "Tasks and rewards",
    description: "View available tasks and submit eligible work.",
    icon: ClipboardList,
  },
  {
    title: "Wallet access",
    description: "Review your recorded wallet balance and activity.",
    icon: Wallet,
  },
  {
    title: "Transaction history",
    description: "Review your recorded wallet transactions.",
    icon: ReceiptText,
  },
];

export default async function MembershipPage() {
  const auth = await validateSession();

  if (!auth) {
    redirect("/login");
  }

  const [settings, membership] = await Promise.all([
    getPlatformSettings(),
    prisma.membership.findUnique({
      where: {
        userId: auth.user.id,
      },
      select: {
        membershipNumber: true,
        status: true,
        tier: true,
        createdAt: true,
      },
    }),
  ]);

  if (!settings.membershipsEnabled) {
    return (
      <div className="space-y-6">
        <section>
          <p className="text-sm font-semibold uppercase tracking-wider text-emerald-700">
            Member Centre
          </p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">
            My Membership
          </h1>
        </section>

        <section
          role="status"
          className="rounded-2xl border border-amber-200 bg-amber-50 p-6"
        >
          <h2 className="text-lg font-bold text-amber-900">
            Membership system is currently disabled
          </h2>
          <p className="mt-2 text-sm leading-6 text-amber-800">
            The membership system is currently disabled by the platform
            administrator. An active membership is not required to participate
            in tasks on {settings.platformName}.
          </p>
        </section>

        {membership && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">
              Preserved membership record
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Your existing membership record remains safely stored while the
              membership system is paused.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div>
                <p className="text-xs text-slate-400">Membership number</p>
                <p className="mt-1 font-mono text-sm font-semibold text-slate-800">
                  {membership.membershipNumber}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Tier</p>
                <p className="mt-1 text-sm font-semibold text-slate-800">
                  {membership.tier}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Recorded status</p>
                <p className="mt-1 text-sm font-semibold text-slate-800">
                  {membership.status}
                </p>
              </div>
            </div>
          </section>
        )}
      </div>
    );
  }

  if (!membership) {
    return (
      <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
        <h1 className="text-xl font-bold text-amber-900">
          Membership record unavailable
        </h1>
        <p className="mt-2 text-sm leading-6 text-amber-800">
          We could not find a membership record for your account.
          Please contact{" "}
          {settings.supportEmail ? (
            <a
              href={`mailto:${settings.supportEmail}`}
              className="font-semibold underline"
            >
              {settings.supportEmail}
            </a>
          ) : (
            "support"
          )}
          . Your wallet and account information have not been changed.
        </p>
      </section>
    );
  }

  const active = membership.status === "ACTIVE";

  return (
    <div className="space-y-8">
      <section>
        <p className="text-sm font-semibold uppercase tracking-wider text-emerald-700">
          Member Centre
        </p>

        <h1 className="mt-2 text-3xl font-bold text-slate-900">
          My Membership
        </h1>

        <p className="mt-2 text-sm leading-6 text-slate-500">
          View your membership information, status, and available
          account features.
        </p>
      </section>

      <section className="overflow-hidden rounded-2xl bg-slate-900 text-white shadow-sm">
        <div className="flex flex-col justify-between gap-6 p-7 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-emerald-400">
              <BadgeCheck size={20} />
              <span className="text-sm font-semibold">
                REWARDHUB MEMBERSHIP
              </span>
            </div>

            <h2 className="mt-5 text-3xl font-bold">
              {membership.tier}
            </h2>

            <p className="mt-2 text-sm text-slate-300">
              Standard Membership
            </p>
          </div>

          <div className="rounded-xl border border-white/15 bg-white/5 p-5">
            <p className="text-xs uppercase tracking-wider text-slate-400">
              Membership status
            </p>

            <div className="mt-3 flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  active ? "bg-emerald-400" : "bg-red-400"
                }`}
              />

              <span
                className={`text-lg font-semibold ${
                  active ? "text-emerald-400" : "text-red-400"
                }`}
              >
                {membership.status}
              </span>
            </div>
          </div>
        </div>

        <div className="grid gap-4 border-t border-white/10 bg-white/5 p-6 sm:grid-cols-2">
          <div>
            <p className="text-xs text-slate-400">
              Membership number
            </p>

            <p className="mt-2 break-all font-mono text-lg font-semibold tracking-wider">
              {membership.membershipNumber}
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-400">
              Member since
            </p>

            <p className="mt-2 flex items-center gap-2 text-sm font-semibold">
              <CalendarDays size={17} />
              {dateFormatter.format(membership.createdAt)}
            </p>
          </div>
        </div>
      </section>

      {!active && (
        <section className="rounded-xl border border-red-200 bg-red-50 p-5">
          <h2 className="font-semibold text-red-800">
            Membership suspended
          </h2>

          <p className="mt-2 text-sm leading-6 text-red-700">
            Your membership is currently suspended. Contact RewardHub
            support if you believe this status is incorrect. This
            membership status is separate from your account and wallet.
          </p>
        </section>
      )}

      <section>
        <div className="mb-5">
          <h2 className="text-xl font-bold text-slate-900">
            Membership features
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            These are the existing features available in RewardHub.
            Membership does not promise earnings or financial returns.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {benefits.map((benefit) => {
            const Icon = benefit.icon;

            return (
              <article
                key={benefit.title}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="mb-4 inline-flex rounded-xl bg-emerald-50 p-3 text-emerald-700">
                  <Icon size={21} />
                </div>

                <h3 className="font-semibold text-slate-900">
                  {benefit.title}
                </h3>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  {benefit.description}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-start gap-3">
          <Gift className="mt-1 text-emerald-600" size={21} />

          <div>
            <h2 className="font-semibold text-slate-900">
              Membership transparency
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              Standard membership is free. It does not require a deposit,
              purchase, or investment. It does not guarantee rewards.
              Rewards are recorded only when eligible activities are
              verified and approved under RewardHub rules.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}