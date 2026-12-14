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

    const rows = await prisma.activityLog.findMany({
      where: { userId: auth.user.id },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: {
        id: true,
        eventType: true,
        description: true,
        metadata: true,
        createdAt: true,
        actor: {
          select: { fullName: true },
        },
      },
    });

    const hasMore = rows.length > limit;
    const activities = hasMore ? rows.slice(0, limit) : rows;

    return NextResponse.json({
      success: true,
      activities,
      nextCursor: hasMore ? activities[activities.length - 1].id : null,
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error("[ACTIVITY GET]", error);
    return NextResponse.json(
      { error: "Unable to load activity history." },
      { status: 500 }
    );
  }
}
