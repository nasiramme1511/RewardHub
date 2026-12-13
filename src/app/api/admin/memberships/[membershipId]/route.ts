import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { validateSession } from "@/lib/session";

const statusSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"]),
});

type RouteContext = {
  params: Promise<{
    membershipId: string;
  }>;
};

function hasValidOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");

  if (!origin || !host) return false;

  try {
    return new URL(origin).host.toLowerCase() === host.toLowerCase();
  } catch {
    return false;
  }
}

export async function PATCH(
  request: Request,
  context: RouteContext
) {
  try {
    // Reject requests from a different origin.
    if (!hasValidOrigin(request)) {
      return NextResponse.json(
        { error: "Invalid request origin." },
        { status: 403 }
      );
    }

    // Require JSON.
    if (!request.headers.get("content-type")?.includes("application/json")) {
      return NextResponse.json(
        { error: "Content-Type must be application/json." },
        { status: 415 }
      );
    }

    // Verify the current session.
    const auth = await validateSession();

    if (!auth) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    // Require an active administrator.
    if (
      auth.user.role !== "ADMIN" ||
      auth.user.status !== "ACTIVE"
    ) {
      return NextResponse.json(
        { error: "Active administrator access required." },
        { status: 403 }
      );
    }

    const { membershipId } = await context.params;

    if (!membershipId || membershipId.length > 128) {
      return NextResponse.json(
        { error: "Invalid membership ID." },
        { status: 400 }
      );
    }

    // Parse and validate the request body.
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
        { error: "Choose a valid membership status." },
        { status: 400 }
      );
    }

    const requestedStatus = parsed.data.status;

    const membership = await prisma.membership.findUnique({
      where: { id: membershipId },
      select: {
        id: true,
        membershipNumber: true,
        status: true,
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });

    if (!membership) {
      return NextResponse.json(
        { error: "Membership not found." },
        { status: 404 }
      );
    }

    if (membership.status === requestedStatus) {
      return NextResponse.json(
        { error: "Membership already has that status." },
        { status: 409 }
      );
    }

    // Update membership and record its event atomically.
    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.membership.updateMany({
        where: {
          id: membership.id,
          status: membership.status,
        },
        data: {
          status: requestedStatus,
        },
      });

      if (updated.count !== 1) {
        return { kind: "CONFLICT" as const };
      }

      const eventKey = `membership-status:${membership.id}:${randomUUID()}`;
      const suspended = requestedStatus === "SUSPENDED";

      await tx.notification.create({
        data: {
          userId: membership.user.id,
          type: "MEMBERSHIP_STATUS",
          title: suspended ? "Membership suspended" : "Membership reactivated",
          message: suspended
            ? "Your RewardHub membership has been suspended. You cannot submit tasks until it is reactivated."
            : "Your RewardHub membership has been reactivated. You can submit tasks again.",
          link: "/dashboard/membership",
          eventKey,
        },
      });

      await tx.activityLog.create({
        data: {
          userId: membership.user.id,
          actorUserId: auth.user.id,
          eventType: suspended
            ? "MEMBERSHIP_SUSPENDED"
            : "MEMBERSHIP_REACTIVATED",
          description: suspended
            ? "Your membership was suspended by an administrator."
            : "Your membership was reactivated by an administrator.",
          metadata: {
            membershipId: membership.id,
            membershipNumber: membership.membershipNumber,
            previousStatus: membership.status,
            newStatus: requestedStatus,
          },
        },
      });

      return { kind: "SUCCESS" as const };
    });

    if (result.kind === "CONFLICT") {
      return NextResponse.json(
        {
          error:
            "Membership changed during this request. Refresh and try again.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      message:
        requestedStatus === "SUSPENDED"
          ? "Membership suspended successfully."
          : "Membership reactivated successfully.",
      membership: {
        id: membership.id,
        membershipNumber: membership.membershipNumber,
        status: requestedStatus,
        user: membership.user,
      },
    });
  } catch (error) {
    console.error("[Admin Membership Status PATCH]", error);

    return NextResponse.json(
      { error: "Unable to update membership status." },
      { status: 500 }
    );
  }
}
