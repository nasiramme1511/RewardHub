import { Suspense } from "react";
import { connection } from "next/server";

import {
  getPlatformSettings,
  toPublicPlatformSettings,
} from "@/lib/platform-settings";
import RegisterForm from "./register-form";

async function RegisterContent() {
  await connection();
  const settings = await getPlatformSettings();

  return <RegisterForm settings={toPublicPlatformSettings(settings)} />;
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
          Loading registration form...
        </main>
      }
    >
      <RegisterContent />
    </Suspense>
  );
}
