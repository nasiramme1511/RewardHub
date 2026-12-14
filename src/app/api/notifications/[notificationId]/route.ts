import { NextResponse } from "next/server";
import { checkUserMaintenance } from "@/lib/platform-settings";
import { validateSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

type RouteContext = {
  params: Promise<{ notificationId: string }>;
};

function hasValidOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");

  if (!origin || !host) return false;

  try {
    return new URL(origin).host.toLowerCase() === host.toLowerCase();
  } catch {
    return false;
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    if (!hasValidOrigin(request)) {
      return NextResponse.json(
        { error: "Invalid request origin." },
        { status: 403 }
      );
    }

    const auth = await validateSession();

    if (!auth) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const maintenanceResponse = await checkUserMaintenance(auth.user.role);
    if (maintenanceResponse) return maintenanceResponse;

    const { notificationId } = await context.params;

    if (!notificationId || notificationId.length > 128) {
      return NextResponse.json(
        { error: "Invalid notification ID." },
        { status: 400 }
      );
    }

    const notification = await prisma.notification.findFirst({
      where: {
        id: notificationId,
        userId: auth.user.id,
      },
      select: {
        id: true,
        readAt: true,
      },
    });

    if (!notification) {
      return NextResponse.json(
        { error: "Notification not found." },
        { status: 404 }
      );
    }

    if (!notification.readAt) {
      await prisma.notification.updateMany({
        where: {
          id: notification.id,
          userId: auth.user.id,
          readAt: null,
        },
        data: { readAt: new Date() },
      });
    }

    return NextResponse.json({
      success: true,
      message: "Notification marked as read.",
    });
  } catch (error) {
    console.error("[NOTIFICATION READ PATCH]", error);
    return NextResponse.json(
      { error: "Unable to update notification." },
      { status: 500 }
    );
  }
}
