
"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

type RegistrationErrors = {
  fullName?: string[];
  email?: string[];
  password?: string[];
  confirmPassword?: string[];
};

function RegisterForm() {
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
          referralCode: referralCode.trim().toUpperCase(),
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

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 py-12 text-white">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 p-8">
        <Link href="/" className="text-2xl font-bold">
          Reward<span className="text-emerald-400">Hub</span>
        </Link>

        <h1 className="mt-8 text-3xl font-bold">Create account</h1>

        <p className="mt-2 text-slate-400">
          Join RewardHub and get started.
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

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
          Loading registration form...
        </main>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}
