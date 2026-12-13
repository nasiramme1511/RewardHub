"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  LockKeyhole,
  Save,
  UserRound,
} from "lucide-react";

type Props = {
  fullName: string;
  email: string;
};

type ApiResponse = {
  message?: string;
  error?: string;
  user?: {
    fullName: string;
    email: string;
  };
};

async function readResponse(response: Response): Promise<ApiResponse> {
  const contentType = response.headers.get("content-type");

  if (!contentType?.includes("application/json")) {
    throw new Error(
      "The server returned an unexpected response. Please refresh and try again."
    );
  }

  return response.json() as Promise<ApiResponse>;
}

export default function AccountSettingsForm({
  fullName,
  email,
}: Props) {
  const router = useRouter();

  const [name, setName] = useState(fullName);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");

  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");

  async function updateProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setProfileLoading(true);
    setProfileMessage("");
    setProfileError("");

    try {
      const response = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fullName: name,
        }),
      });

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(data.error || "Unable to update your profile.");
      }

      if (data.user) {
        setName(data.user.fullName);
      }

      setProfileMessage(data.message || "Profile updated successfully.");

      router.refresh();
    } catch (error) {
      setProfileError(
        error instanceof Error
          ? error.message
          : "Something went wrong."
      );
    } finally {
      setProfileLoading(false);
    }
  }

  async function changePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setPasswordLoading(true);
    setPasswordMessage("");
    setPasswordError("");

    try {
      const response = await fetch("/api/account/password", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmNewPassword,
        }),
      });

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(data.error || "Unable to change your password.");
      }

      setPasswordMessage(
        data.message || "Password changed successfully."
      );

      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");

      // All sessions were invalidated by the server.
      // Send the user to login rather than leaving them on a protected page.
      router.replace("/login");
      router.refresh();
    } catch (error) {
      setPasswordError(
        error instanceof Error
          ? error.message
          : "Something went wrong."
      );
    } finally {
      setPasswordLoading(false);
    }
  }

  return (
    <>
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
            <UserRound size={22} />
          </div>

          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Personal Information
            </h2>

            <p className="text-sm text-slate-500">
              Update your profile information.
            </p>
          </div>
        </div>

        <form onSubmit={updateProfile} className="mt-7 space-y-5">
          <div>
            <label
              htmlFor="fullName"
              className="mb-2 block text-sm font-semibold text-slate-700"
            >
              Full name
            </label>

            <input
              id="fullName"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              minLength={2}
              maxLength={100}
              required
              autoComplete="name"
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          <div>
            <label
              htmlFor="email"
              className="mb-2 block text-sm font-semibold text-slate-700"
            >
              Email address
            </label>

            <input
              id="email"
              type="email"
              value={email}
              readOnly
              className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500"
            />

            <p className="mt-2 text-xs text-slate-400">
              Your registered email address cannot be changed here.
            </p>
          </div>

          {profileError && (
            <p role="alert" className="text-sm text-red-600">
              {profileError}
            </p>
          )}

          {profileMessage && (
            <p role="status" className="text-sm text-emerald-700">
              {profileMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={profileLoading || name.trim() === fullName}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Save size={17} />

            {profileLoading ? "Saving..." : "Save Profile"}
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
            <LockKeyhole size={22} />
          </div>

          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Change Password
            </h2>

            <p className="text-sm text-slate-500">
              Protect your account with a strong password.
            </p>
          </div>
        </div>

        <form onSubmit={changePassword} className="mt-7 space-y-5">
          <div>
            <label
              htmlFor="currentPassword"
              className="mb-2 block text-sm font-semibold text-slate-700"
            >
              Current password
            </label>

            <input
              id="currentPassword"
              type="password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              maxLength={128}
              required
              autoComplete="current-password"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          <div>
            <label
              htmlFor="newPassword"
              className="mb-2 block text-sm font-semibold text-slate-700"
            >
              New password
            </label>

            <input
              id="newPassword"
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              minLength={10}
              maxLength={128}
              required
              autoComplete="new-password"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            />

            <p className="mt-2 text-xs text-slate-400">
              Use at least 10 characters.
            </p>
          </div>

          <div>
            <label
              htmlFor="confirmNewPassword"
              className="mb-2 block text-sm font-semibold text-slate-700"
            >
              Confirm new password
            </label>

            <input
              id="confirmNewPassword"
              type="password"
              value={confirmNewPassword}
              onChange={(event) => setConfirmNewPassword(event.target.value)}
              maxLength={128}
              required
              autoComplete="new-password"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          <div className="rounded-xl bg-amber-50 p-4">
            <p className="text-xs leading-5 text-amber-800">
              For security, changing your password signs out all existing
              sessions, including this one. You will need to log in again
              using your new password.
            </p>
          </div>

          {passwordError && (
            <p role="alert" className="text-sm text-red-600">
              {passwordError}
            </p>
          )}

          {passwordMessage && (
            <p role="status" className="text-sm text-emerald-700">
              {passwordMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={
              passwordLoading ||
              !currentPassword ||
              !newPassword ||
              !confirmNewPassword
            }
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <LockKeyhole size={17} />

            {passwordLoading ? "Updating..." : "Change Password"}
          </button>
        </form>
      </section>
    </>
  );
}
