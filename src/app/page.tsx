
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";

import { getPlatformSettings } from "@/lib/platform-settings";

const features = [
  {
    number: "01",
    title: "Explore Products",
    description:
      "Discover available products and services through our organized catalog.",
  },
  {
    number: "02",
    title: "Complete Activities",
    description:
      "Participate in eligible activities and submit your work for verification.",
  },
  {
    number: "03",
    title: "Track Your Rewards",
    description:
      "Monitor approved rewards and review your transaction history transparently.",
  },
];

async function HomeContent() {
  await connection();
  const settings = await getPlatformSettings();

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      {/* Navigation */}
      <header className="border-b border-white/10">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <Link href="/" className="text-2xl font-bold tracking-tight">
            {settings.platformName}
          </Link>

          <div className="hidden items-center gap-8 text-sm text-slate-300 md:flex">
            <a href="#home" className="hover:text-emerald-400">Home</a>
            <a href="#how-it-works" className="hover:text-emerald-400">
              How it works
            </a>
            <a href="#features" className="hover:text-emerald-400">
              Features
            </a>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="hidden rounded-lg px-4 py-2 text-sm font-medium hover:bg-white/10 sm:block"
            >
              Login
            </Link>

            {settings.registrationEnabled && !settings.maintenanceMode && (
              <Link
                href="/register"
                className="rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                Get Started
              </Link>
            )}
          </div>
        </nav>
      </header>

      {/* Hero */}
      <section
        id="home"
        className="relative overflow-hidden px-6 py-24 md:py-36"
      >
        <div className="pointer-events-none absolute left-1/2 top-0 h-96 w-96 -translate-x-1/2 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative mx-auto max-w-5xl text-center">
          <div className="mb-8 inline-flex rounded-full border border-emerald-400/20 bg-emerald-400/10 px-4 py-2 text-sm text-emerald-300">
            Welcome to {settings.platformName}
          </div>

          <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-6xl md:text-7xl">
            Discover opportunities.
            <span className="block text-emerald-400">
              Earn through real activities.
            </span>
          </h1>

          <p className="mx-auto mt-8 max-w-2xl text-base leading-8 text-slate-400 md:text-lg">
            {settings.platformDescription}
          </p>

          <div className="mt-10 flex flex-col justify-center gap-4 sm:flex-row">
            {settings.registrationEnabled && !settings.maintenanceMode ? (
              <Link
                href="/register"
                className="rounded-xl bg-emerald-500 px-8 py-4 font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                Create Account →
              </Link>
            ) : (
              <Link
                href="/login"
                className="rounded-xl bg-emerald-500 px-8 py-4 font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                Sign In →
              </Link>
            )}

            <a
              href="#how-it-works"
              className="rounded-xl border border-white/15 px-8 py-4 font-semibold transition hover:bg-white/10"
            >
              Learn More
            </a>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="bg-slate-900/70 px-6 py-24">
        <div className="mx-auto max-w-7xl">
          <div className="mb-14 text-center">
            <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-emerald-400">
              Platform Features
            </p>

            <h2 className="text-3xl font-bold md:text-4xl">
              Everything in one place
            </h2>

            <p className="mx-auto mt-4 max-w-xl text-slate-400">
              A simple platform to discover services, complete activities,
              and manage your account.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {features.map((feature) => (
              <article
                key={feature.number}
                className="rounded-2xl border border-white/10 bg-slate-950 p-8 transition hover:-translate-y-1 hover:border-emerald-400/40"
              >
                <span className="text-3xl font-bold text-emerald-400">
                  {feature.number}
                </span>

                <h3 className="mt-6 text-xl font-semibold">
                  {feature.title}
                </h3>

                <p className="mt-3 leading-7 text-slate-400">
                  {feature.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="px-6 py-24">
        <div className="mx-auto max-w-4xl text-center">
          <h2 className="text-3xl font-bold md:text-4xl">
            Simple. Transparent. Accessible.
          </h2>

          <p className="mt-6 leading-8 text-slate-400">
            Create an account, explore available opportunities,
            complete eligible activities, and track verified rewards
            from your personal dashboard.
          </p>

          {settings.registrationEnabled && !settings.maintenanceMode && (
            <Link
              href="/register"
              className="mt-9 inline-flex rounded-xl bg-emerald-500 px-8 py-4 font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              Join {settings.platformName} →
            </Link>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 px-6 py-8">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 text-sm text-slate-500 md:flex-row">
          <p>© 2026 {settings.platformName}. All rights reserved.</p>
          <p>
            {settings.supportEmail
              ? `Support: ${settings.supportEmail}`
              : "Built with transparency and trust."}
          </p>
        </div>
      </footer>
    </main>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-slate-950" />}>
      <HomeContent />
    </Suspense>
  );
}
