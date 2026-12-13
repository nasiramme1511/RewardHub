
import { Prisma } from "@prisma/client";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import {
  Users,
  ShieldCheck,
  UserCheck,
  ArrowUpRight,
  Search,
} from "lucide-react";

import { prisma } from "@/lib/prisma";
import UserStatusControl from "@/components/admin/user-status-control";

type UsersPageProps = {
  searchParams: Promise<{
    q?: string;
    status?: string;
    role?: string;
  }>;
};

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
});

function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(amount);
}

async function UserList({
  searchParams,
}: {
  searchParams: UsersPageProps["searchParams"];
}) {
  await connection();

  const params = await searchParams;

  const search = (params.q ?? "").trim().slice(0, 100);

  const status: "ACTIVE" | "SUSPENDED" | undefined =
    params.status === "ACTIVE" || params.status === "SUSPENDED"
      ? params.status
      : undefined;

  const role: "USER" | "ADMIN" | undefined =
    params.role === "USER" || params.role === "ADMIN"
      ? params.role
      : undefined;

  const where: Prisma.UserWhereInput = {
    ...(status ? { status } : {}),
    ...(role ? { role } : {}),
    ...(search
      ? {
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
        }
      : {}),
  };

  const [
    users,
    totalUsers,
    activeUsers,
    adminUsers,
    matchingUsers,
  ] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: {
        createdAt: "desc",
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        status: true,
        createdAt: true,
        wallet: {
          select: {
            balance: true,
            currency: true,
          },
        },
      },
    }),

    prisma.user.count(),

    prisma.user.count({
      where: {
        status: "ACTIVE",
      },
    }),

    prisma.user.count({
      where: {
        role: "ADMIN",
      },
    }),

    prisma.user.count({
      where,
    }),
  ]);

  return (
    <>
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Users"
          value={totalUsers}
          icon={<Users size={22} />}
        />

        <StatCard
          label="Active Users"
          value={activeUsers}
          icon={<UserCheck size={22} />}
        />

        <StatCard
          label="Administrators"
          value={adminUsers}
          icon={<ShieldCheck size={22} />}
        />
      </div>

      <section className="mb-6 rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex items-center gap-2">
          <Search size={19} className="text-slate-500" />

          <h2 className="font-semibold text-slate-900">
            Search and filter accounts
          </h2>
        </div>

        <form
          action="/admin/users"
          method="GET"
          className="grid gap-3 md:grid-cols-4"
        >
          <input
            type="search"
            name="q"
            defaultValue={search}
            placeholder="Search name or email..."
            maxLength={100}
            className="min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 md:col-span-2"
          />

          <select
            name="status"
            defaultValue={status ?? ""}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
          >
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
          </select>

          <select
            name="role"
            defaultValue={role ?? ""}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
          >
            <option value="">All roles</option>
            <option value="USER">Users</option>
            <option value="ADMIN">Administrators</option>
          </select>

          <div className="flex flex-wrap gap-2 md:col-span-4">
            <button
              type="submit"
              className="rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800"
            >
              Apply filters
            </button>

            <Link
              href="/admin/users"
              className="rounded-lg border border-slate-300 px-5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Clear filters
            </Link>
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-2 border-b border-slate-200 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-slate-900">
              Registered Accounts
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Search results: {matchingUsers} account(s).
            </p>
          </div>
        </div>

        {users.length === 0 ? (
          <div className="p-10 text-center">
            <Users
              className="mx-auto mb-3 text-slate-400"
              size={32}
            />

            <p className="font-medium text-slate-700">
              No matching accounts found.
            </p>

            <p className="mt-1 text-sm text-slate-500">
              Try changing your search or filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-4">User</th>
                  <th className="px-6 py-4">Role</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Wallet</th>
                  <th className="px-6 py-4">Joined</th>
                  <th className="px-6 py-4">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {users.map((user) => (
                  <tr
                    key={user.id}
                    className="hover:bg-slate-50"
                  >
                    <td className="px-6 py-4">
                      <p className="font-medium text-slate-900">
                        {user.fullName}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {user.email}
                      </p>
                    </td>

                    <td className="px-6 py-4">
                      <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                        {user.role}
                      </span>
                    </td>

                    <td className="px-6 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-medium ${
                          user.status === "ACTIVE"
                            ? "bg-green-50 text-green-700"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {user.status}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-6 py-4 font-medium text-slate-700">
                      {formatMoney(
                        user.wallet?.balance.toNumber() ?? 0,
                        user.wallet?.currency ?? "USD"
                      )}
                    </td>

                    <td className="whitespace-nowrap px-6 py-4 text-slate-500">
                      {dateFormatter.format(user.createdAt)}
                    </td>

                    <td className="min-w-48 px-6 py-4">
                      <div className="flex flex-col items-start gap-3">
                        <Link
                          href={`/admin/users/${user.id}`}
                          className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-blue-700 hover:text-blue-900"
                        >
                          View details
                          <ArrowUpRight size={15} />
                        </Link>

                        <UserStatusControl
                          userId={user.id}
                          status={user.status}
                          role={user.role}
                        />
                      </div>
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
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-3 text-blue-600">{icon}</div>

      <p className="text-sm text-slate-500">{label}</p>

      <p className="mt-1 text-2xl font-bold text-slate-900">
        {value}
      </p>
    </div>
  );
}

export default function UsersPage({
  searchParams,
}: UsersPageProps) {
  return (
    <div>
      <div className="mb-8">
        <p className="mb-2 text-sm font-semibold text-blue-700">
          ADMINISTRATION
        </p>

        <h1 className="text-3xl font-bold text-slate-900">
          User Management
        </h1>

        <p className="mt-2 text-slate-600">
          Search accounts, review wallet balances, and manage user access.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="rounded-xl border bg-white p-8 text-center text-slate-500">
            Loading registered users...
          </div>
        }
      >
        <UserList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
