
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole, UserCheck, UserX } from "lucide-react";

type UserStatus = "ACTIVE" | "SUSPENDED";
type UserRole = "USER" | "ADMIN";

type UserStatusControlProps = {
  userId: string;
  status: UserStatus;
  role: UserRole;
};

export default function UserStatusControl({
  userId,
  status,
  role,
}: UserStatusControlProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  if (role === "ADMIN") {
    return (
      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium text-slate-600">
        <LockKeyhole size={14} />
        Protected admin
      </span>
    );
  }

  async function changeStatus() {
    const nextStatus: UserStatus =
      status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";

    const confirmed = window.confirm(
      nextStatus === "SUSPENDED"
        ? "Suspend this account? The user will be logged out and will not be able to sign in."
        : "Reactivate this account? The user will be able to sign in again.",
    );

    if (!confirmed) return;

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/admin/users/${encodeURIComponent(userId)}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status: nextStatus }),
        },
      );

      const contentType = response.headers.get("content-type") ?? "";

      if (!contentType.includes("application/json")) {
        throw new Error(
          `The server returned a non-JSON response (HTTP ${response.status}). Check the API route location.`,
        );
      }

      const data: {
        message?: string;
        error?: string;
      } = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? "Unable to update account.");
      }

      setSuccess(data.message ?? "Account status updated successfully.");

      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  const isActive = status === "ACTIVE";

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={changeStatus}
        disabled={loading}
        className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
          isActive
            ? "bg-red-50 text-red-700 hover:bg-red-100"
            : "bg-green-50 text-green-700 hover:bg-green-100"
        }`}
      >
        {isActive ? <UserX size={15} /> : <UserCheck size={15} />}

        {loading
          ? "Updating..."
          : isActive
            ? "Suspend account"
            : "Reactivate account"}
      </button>

      {error && (
        <p className="max-w-64 text-xs text-red-600" role="alert">
          {error}
        </p>
      )}

      {success && (
        <p className="max-w-64 text-xs text-green-700" role="status">
          {success}
        </p>
      )}
    </div>
  );
}
