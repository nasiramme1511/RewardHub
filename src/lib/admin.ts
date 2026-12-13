
import "server-only";

import { redirect } from "next/navigation";
import { validateSession } from "@/lib/session";

export async function requireAdmin() {
  const auth = await validateSession();

  // Require an authenticated session.
  if (!auth) {
    redirect("/login");
  }

  // Only administrators may continue.
  if (auth.user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  return auth;
}
