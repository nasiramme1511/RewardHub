import { NextResponse } from "next/server";
import { checkUserMaintenance } from "@/lib/platform-settings";
import { validateSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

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

export async function PATCH(request: Request) {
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

    const result = await prisma.notification.updateMany({
      where: {
        userId: auth.user.id,
        readAt: null,
      },
      data: {
        readAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      updatedCount: result.count,
      message: "All notifications marked as read.",
    });
  } catch (error) {
    console.error("[NOTIFICATIONS READ ALL PATCH]", error);
    return NextResponse.json(
      { error: "Unable to mark notifications as read." },
      { status: 500 }
    );
  }
}
