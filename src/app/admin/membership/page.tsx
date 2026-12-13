import type { ReactNode } from "react";
import { connection } from "next/server";
import Link from "next/link";
export const instant = false;
import {
  Users,
  UserCheck,
  UserX,
  BadgeCheck,
  Search,
} from "lucide-react";
import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import MembershipStatusControl from "@/components/admin/membership-status-control";

type PageProps = {
  searchParams: Promise<{
    q?: string;
    status?: string;
  }>;
};

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
});

async function MembershipList({
  searchParams,
}: {
  searchParams: PageProps["searchParams"];
}) {
  await connection();

  const params = await searchParams;
  const search = (params.q ?? "").trim().slice(0, 100);

  const status:
    | "ACTIVE"
    | "SUSPENDED"
    | undefined =
    params.status === "ACTIVE" || params.status === "SUSPENDED"
      ? params.status
      : undefined;

  const where: Prisma.MembershipWhereInput = {
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            {
              membershipNumber: {
                contains: search,
                mode: "insensitive",
              },
            },
            {
              user: {
                is: {
                  OR: [
                    {
                      fullName: {
                        contains: search,
                        mode: "insensitive",
                      },
                    },
                    {
                      email: {
                        contains: search,
                        mode: "insensitive",
                      },
                    },
                  ],
                },
              },
            },
          ],
        }
      : {}),
  };

  const [
    memberships,
    total,
    active,
    suspended,
    matching,
  ] = await Promise.all([
    prisma.membership.findMany({
      where,
      orderBy: {
        createdAt: "desc",
      },
      select: {
        id: true,
        membershipNumber: true,
        status: true,
        tier: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            role: true,
            status: true,
          },
        },
      },
    }),

    prisma.membership.count(),

    prisma.membership.count({
      where: {
        status: "ACTIVE",
      },
    }),

    prisma.membership.count({
      where: {
        status: "SUSPENDED",
      },
    }),

    prisma.membership.count({
      where,
    }),
  ]);

  return (
    <>
      <section className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total memberships"
          value={total}
          icon={<Users size={22} />}
        />

        <StatCard
          label="Active memberships"
          value={active}
          icon={<UserCheck size={22} />}
        />

        <StatCard
          label="Suspended memberships"
          value={suspended}
          icon={<UserX size={22} />}
        />
      </section>

      <section className="mb-6 rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex items-center gap-2">
          <Search size={19} className="text-slate-500" />
          <h2 className="font-semibold text-slate-900">
            Search memberships
          </h2>
        </div>

        <form
          action="/admin/membership"
          method="GET"
          className="grid gap-3 md:grid-cols-4"
        >
          <input
            type="search"
            name="q"
            defaultValue={search}
            maxLength={100}
            placeholder="Name, email, or membership number..."
            className="min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 md:col-span-2"
          />

          <select
            name="status"
            defaultValue={status ?? ""}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All membership statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
          </select>

          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800"
            >
              Search
            </button>

            <Link
              href="/admin/membership"
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Clear
            </Link>
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-5">
          <h2 className="font-semibold text-slate-900">
            Membership records
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            {matching} matching membership record(s).
          </p>
        </div>

        {memberships.length === 0 ? (
          <div className="p-10 text-center">
            <BadgeCheck
              size={32}
              className="mx-auto mb-3 text-slate-400"
            />
            <p className="font-medium text-slate-700">
              No memberships found.
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Try another search or status filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-4">Member</th>
                  <th className="px-5 py-4">Membership number</th>
                  <th className="px-5 py-4">Tier</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4">Joined</th>
                  <th className="px-5 py-4">Account</th>
                  <th className="px-5 py-4">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {memberships.map((membership) => (
                  <tr
                    key={membership.id}
                    className="align-top hover:bg-slate-50"
                  >
                    <td className="px-5 py-4">
                      <Link
                        href={`/admin/users/${membership.user.id}`}
                        className="font-semibold text-slate-900 hover:text-blue-700"
                      >
                        {membership.user.fullName}
                      </Link>

                      <p className="mt-1 text-xs text-slate-500">
                        {membership.user.email}
                      </p>

                      <p className="mt-1 text-xs text-slate-400">
                        {membership.user.role}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 font-mono text-xs font-semibold text-slate-700">
                      {membership.membershipNumber}
                    </td>

                    <td className="px-5 py-4">
                      {membership.tier}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          membership.status === "ACTIVE"
                            ? "bg-green-50 text-green-700"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {membership.status}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                      {dateFormatter.format(membership.createdAt)}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          membership.user.status === "ACTIVE"
                            ? "bg-green-50 text-green-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {membership.user.status}
                      </span>
                    </td>

                    <td className="min-w-44 px-5 py-4">
                      <MembershipStatusControl
                        membershipId={membership.id}
                        status={membership.status}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <div className="text-blue-600">{icon}</div>
      </div>

      <p className="mt-3 text-2xl font-bold text-slate-900">{value}</p>
    </div>
  );
}

export default function AdminMembershipsPage({
  searchParams,
}: PageProps) {
  return (
    <div>
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-wider text-blue-700">
          Administration
        </p>

        <h1 className="mt-2 text-3xl font-bold text-slate-900">
          Membership Management
        </h1>

        <p className="mt-2 text-sm leading-6 text-slate-500">
          View membership records, search members, and manage
          membership status independently of account status.
        </p>
      </div>

      <MembershipList searchParams={searchParams} />
    </div>
  );
}