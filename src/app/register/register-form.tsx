"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { PublicPlatformSettings } from "@/lib/platform-settings";

type RegistrationErrors = {
  fullName?: string[];
  email?: string[];
  password?: string[];
  confirmPassword?: string[];
};

export default function RegisterForm({
  settings,
}: {
  settings: PublicPlatformSettings;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialReferralCode = (
    searchParams.get("ref") ?? ""
  ).trim().toUpperCase();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [referralCode, setReferralCode] = useState(initialReferralCode);
  const [errors, setErrors] = useState<RegistrationErrors>({});
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({});
    setMessage("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          password,
          confirmPassword,
          ...(settings.referralsEnabled
            ? { referralCode: referralCode.trim().toUpperCase() }
            : {}),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message || "Registration failed.");

        if (data.errors) {
          setErrors(data.errors);
        }

        return;
      }

      router.push("/login?registered=1");
    } catch {
      setMessage("Unable to connect to the server. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const inputClass =
    "w-full rounded-lg border border-white/10 bg-slate-950 px-4 py-3 text-white outline-none transition focus:border-emerald-400";

  if (settings.maintenanceMode) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 py-12 text-white">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 p-8">
          <Link href="/" className="text-2xl font-bold">
            {settings.platformName}
          </Link>

          <h1 className="mt-8 text-2xl font-bold">Scheduled Maintenance</h1>

          <p className="mt-3 text-sm leading-6 text-slate-300">
            {settings.platformName} is temporarily unavailable due to scheduled
            maintenance. New account registration is paused.
          </p>

          {settings.supportEmail && (
            <p className="mt-4 text-xs text-slate-400">
              Support:{" "}
              <a
                href={`mailto:${settings.supportEmail}`}
                className="text-emerald-400 hover:underline"
              >
                {settings.supportEmail}
              </a>
            </p>
          )}

          <p className="mt-6 text-sm text-slate-400">
            Administrator or existing account?{" "}
            <Link
              href="/login"
              className="text-emerald-400 hover:text-emerald-300"
            >
              Sign in
            </Link>
          </p>
        </div>
      </main>
    );
  }

  if (!settings.registrationEnabled) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 py-12 text-white">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 p-8">
          <Link href="/" className="text-2xl font-bold">
            {settings.platformName}
          </Link>

          <h1 className="mt-8 text-2xl font-bold">Registration Closed</h1>

          <div
            role="status"
            className="mt-6 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-sm leading-6 text-amber-200"
          >
            New user registration is currently disabled on {settings.platformName}.
            Existing accounts are unaffected and can still sign in.
          </div>

          {settings.supportEmail && (
            <p className="mt-4 text-xs text-slate-400">
              Questions? Contact{" "}
              <a
                href={`mailto:${settings.supportEmail}`}
                className="text-emerald-400 hover:underline"
              >
                {settings.supportEmail}
              </a>
            </p>
          )}

          <div className="mt-6 flex items-center justify-between text-sm">
            <Link href="/" className="text-slate-400 hover:text-white">
              Back to home
            </Link>
            <Link
              href="/login"
              className="rounded-lg bg-emerald-500 px-4 py-2 font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              Sign in
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 py-12 text-white">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 p-8">
        <Link href="/" className="text-2xl font-bold">
          {settings.platformName}
        </Link>

        <h1 className="mt-8 text-3xl font-bold">Create account</h1>

        <p className="mt-2 text-slate-400">
          Join {settings.platformName} and get started.
        </p>

        {message && (
          <div
            role="alert"
            className="mt-6 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300"
          >
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-8 space-y-4">
          <div>
            <label className="mb-2 block text-sm">Full name</label>
            <input
              type="text"
              autoComplete="name"
              placeholder="Enter your full name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={inputClass}
              required
            />
            {errors.fullName?.[0] && (
              <p className="mt-1 text-sm text-red-400">
                {errors.fullName[0]}
              </p>
            )}
          </div>

          <div>
            <label className="mb-2 block text-sm">Email address</label>
            <input
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
              required
            />
            {errors.email?.[0] && (
              <p className="mt-1 text-sm text-red-400">
                {errors.email[0]}
              </p>
            )}
          </div>

          <div>
            <label className="mb-2 block text-sm">Password</label>
            <input
              type="password"
              autoComplete="new-password"
              placeholder="At least 10 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
              required
            />
            {errors.password?.[0] && (
              <p className="mt-1 text-sm text-red-400">
                {errors.password[0]}
              </p>
            )}
          </div>

          <div>
            <label className="mb-2 block text-sm">Confirm password</label>
            <input
              type="password"
              autoComplete="new-password"
              placeholder="Enter your password again"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={inputClass}
              required
            />
            {errors.confirmPassword?.[0] && (
              <p className="mt-1 text-sm text-red-400">
                {errors.confirmPassword[0]}
              </p>
            )}
          </div>

          {settings.referralsEnabled && (
            <div>
              <label className="mb-2 block text-sm">
                Referral code{" "}
                <span className="text-slate-500">(optional)</span>
              </label>

              <input
                type="text"
                autoComplete="off"
                placeholder="RH-XXXXXXXXXXXX"
                value={referralCode}
                onChange={(e) =>
                  setReferralCode(e.target.value.toUpperCase())
                }
                className={inputClass}
                maxLength={15}
              />

              <p className="mt-1 text-xs text-slate-500">
                Enter a code if someone invited you.
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-emerald-500 py-3 font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Creating account..." : "Create Account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-400">
          Already registered?{" "}
          <Link
            href="/login"
            className="text-emerald-400 hover:text-emerald-300"
          >
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
