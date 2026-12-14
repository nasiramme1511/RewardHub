import { unstable_rethrow } from "next/navigation";
import { NextRequest, NextResponse } from "next/server";
import { checkUserMaintenance } from "@/lib/platform-settings";
import { validateSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const auth = await validateSession();

    if (!auth) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const maintenanceResponse = await checkUserMaintenance(auth.user.role);
    if (maintenanceResponse) return maintenanceResponse;

    const requestedLimit = Number(request.nextUrl.searchParams.get("limit") ?? 20);
    const limit = Number.isInteger(requestedLimit)
      ? Math.min(Math.max(requestedLimit, 1), 50)
      : 20;

    const cursor = request.nextUrl.searchParams.get("cursor");

    const where = { userId: auth.user.id };

    const [unreadCount, rows] = await Promise.all([
      prisma.notification.count({
        where: { ...where, readAt: null },
      }),
      prisma.notification.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: limit + 1,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        select: {
          id: true,
          type: true,
          title: true,
          message: true,
          link: true,
          readAt: true,
          createdAt: true,
        },
      }),
    ]);

    const hasMore = rows.length > limit;
    const notifications = hasMore ? rows.slice(0, limit) : rows;

    return NextResponse.json({
      success: true,
      unreadCount,
      notifications,
      nextCursor: hasMore ? notifications[notifications.length - 1].id : null,
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error("[NOTIFICATIONS GET]", error);
    return NextResponse.json(
      { error: "Unable to load notifications." },
      { status: 500 }
    );
  }
}
