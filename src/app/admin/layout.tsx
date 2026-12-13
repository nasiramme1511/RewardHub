
import { Suspense } from "react";
import AdminSidebar from "@/components/admin/admin-sidebar";
import AdminHeader from "@/components/admin/admin-header";
import { requireAdmin } from "@/lib/admin";

async function AuthenticatedAdmin({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const auth = await requireAdmin();

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      <AdminSidebar />

      <div className="min-w-0 flex-1">
        <AdminHeader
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

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50">
          <p className="text-sm text-slate-500">
            Loading secure admin workspace...
          </p>
        </div>
      }
    >
      <AuthenticatedAdmin>{children}</AuthenticatedAdmin>
    </Suspense>
  );
}
