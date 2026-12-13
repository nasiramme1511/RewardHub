
import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { validateSession } from "@/lib/session";
import { hasJsonContentType, hasValidOrigin } from "@/lib/security/request";

const statusSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"]),
});

type RouteContext = {
  params: Promise<{ userId: string }>;
};

export async function PATCH(
  request: Request,
  context: RouteContext,
) {
  if (!hasValidOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 }
    );
  }

  if (!hasJsonContentType(request)) {
    return NextResponse.json(
      { error: "Content-Type must be application/json." },
      { status: 415 }
    );
  }


  // Only authenticated administrators may change account status.
  const auth = await validateSession();

  if (!auth) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }

  if (auth.user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Administrator access required." },
      { status: 403 },
    );
  }

  try {
    const { userId } = await context.params;

    if (!userId || userId.length > 128) {
      return NextResponse.json(
        { error: "Invalid user ID." },
        { status: 400 },
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }
    const parsed = statusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Choose a valid account status." },
        { status: 400 },
      );
    }

    const requestedStatus = parsed.data.status;

    const result = await prisma.$transaction(async (tx) => {
      const targetUser = await tx.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          fullName: true,
          role: true,
          status: true,
        },
      });

      if (!targetUser) {
        return { kind: "NOT_FOUND" as const };
      }

      // Administrator accounts must never be suspended here.
      if (targetUser.role !== "USER") {
        return { kind: "PROTECTED" as const };
      }

      if (targetUser.status === requestedStatus) {
        return { kind: "UNCHANGED" as const };
      }

      // Compare the previous status to prevent conflicting updates.
      const updated = await tx.user.updateMany({
        where: {
          id: targetUser.id,
          role: "USER",
          status: targetUser.status,
        },
        data: {
          status: requestedStatus,
        },
      });

      if (updated.count !== 1) {
        return { kind: "CONFLICT" as const };
      }

      let deletedSessions = 0;

      if (requestedStatus === "SUSPENDED") {
        // Immediately invalidate all existing sessions.
        const deleted = await tx.session.deleteMany({
          where: { userId: targetUser.id },
        });

        deletedSessions = deleted.count;
      }

      const suspended = requestedStatus === "SUSPENDED";

      await tx.notification.create({
        data: {
          userId: targetUser.id,
          type: "ACCOUNT_STATUS",
          title: suspended ? "Account suspended" : "Account reactivated",
          message: suspended
            ? "Your RewardHub account has been suspended. Contact support if you believe this is a mistake."
            : "Your RewardHub account has been reactivated. You can log in again.",
          link: "/dashboard/settings",
          eventKey: `account-status:${targetUser.id}:${randomUUID()}`,
        },
      });

      await tx.activityLog.create({
        data: {
          userId: targetUser.id,
          actorUserId: auth.user.id,
          eventType: suspended ? "ACCOUNT_SUSPENDED" : "ACCOUNT_REACTIVATED",
          description: suspended
            ? "Your account was suspended by an administrator."
            : "Your account was reactivated by an administrator.",
          metadata: {
            previousStatus: targetUser.status,
            newStatus: requestedStatus,
          },
        },
      });

      return {
        kind: "SUCCESS" as const,
        user: {
          id: targetUser.id,
          fullName: targetUser.fullName,
          status: requestedStatus,
        },
        deletedSessions,
      };
    });

    if (result.kind === "NOT_FOUND") {
      return NextResponse.json(
        { error: "User account not found." },
        { status: 404 },
      );
    }

    if (result.kind === "PROTECTED") {
      return NextResponse.json(
        { error: "Administrator accounts are protected." },
        { status: 403 },
      );
    }

    if (result.kind === "UNCHANGED") {
      return NextResponse.json(
        { error: "The account already has that status." },
        { status: 409 },
      );
    }

    if (result.kind === "CONFLICT") {
      return NextResponse.json(
        { error: "The account changed during this request. Refresh and try again." },
        { status: 409 },
      );
    }

    return NextResponse.json({
      message:
        result.user.status === "SUSPENDED"
          ? "Account suspended successfully. Existing sessions were invalidated."
          : "Account reactivated successfully. The user can log in again.",
      user: result.user,
      invalidatedSessions: result.deletedSessions,
    });
  } catch (error) {
    console.error("[Admin User Status PATCH]", error);

    return NextResponse.json(
      { error: "Unable to update this account." },
      { status: 500 },
    );
  }
}
