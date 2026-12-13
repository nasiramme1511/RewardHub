"use client";

import { useState } from "react";

type Props = {
  membershipId: string;
  status: "ACTIVE" | "SUSPENDED";
};

type ApiResponse = {
  message?: string;
  error?: string;
};

export default function MembershipStatusControl({
  membershipId,
  status,
}: Props) {
  const [currentStatus, setCurrentStatus] = useState(status);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function updateStatus() {
    const nextStatus =
      currentStatus === "ACTIVE" ? "SUSPENDED" : "ACTIVE";

    const confirmed = window.confirm(
      nextStatus === "SUSPENDED"
        ? "Suspend this membership? This will not suspend the user's account or change their wallet."
        : "Reactivate this membership?"
    );

    if (!confirmed) return;

    setLoading(true);
    setMessage("");

    try {
      const response = await fetch(
        `/api/admin/memberships/${encodeURIComponent(membershipId)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status: nextStatus }),
        }
      );

      const responseText = await response.text();

      let data: ApiResponse;

      try {
        data = JSON.parse(responseText) as ApiResponse;
      } catch {
        throw new Error(
          `The server returned an unexpected response (HTTP ${response.status}). Please check the API route and server logs.`
        );
      }

      if (!response.ok) {
        throw new Error(
          data.error || `Unable to update membership (HTTP ${response.status}).`
        );
      }

      setCurrentStatus(nextStatus);
      setMessage(data.message || "Membership updated successfully.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={updateStatus}
        disabled={loading}
        className={`rounded-lg px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
          currentStatus === "ACTIVE"
            ? "bg-red-50 text-red-700 hover:bg-red-100"
            : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
        }`}
      >
        {loading
          ? "Updating..."
          : currentStatus === "ACTIVE"
            ? "Suspend membership"
            : "Reactivate membership"}
      </button>

      {message && (
        <p
          role="status"
          className="max-w-48 text-xs leading-5 text-slate-500"
        >
          {message}
        </p>
      )}
    </div>
  );
}
