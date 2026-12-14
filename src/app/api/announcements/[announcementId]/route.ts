import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkUserMaintenance } from "@/lib/platform-settings";
import { validateSession } from "@/lib/session";

function hasValidOrigin(request: NextRequest) {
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
  request: NextRequest,
  { params }: { params: Promise<{ announcementId: string }> }
) {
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

    const { announcementId } = await params;

    if (!announcementId || announcementId.length > 128) {
      return NextResponse.json(
        { error: "Invalid announcement ID." },
        { status: 400 }
      );
    }

    const announcement = await prisma.announcement.findFirst({
      where: {
        id: announcementId,
        status: "PUBLISHED",
      },
      select: {
        id: true,
        title: true,
      },
    });

    if (!announcement) {
      return NextResponse.json(
        { error: "Published announcement not found." },
        { status: 404 }
      );
    }

    const newlyMarkedAsRead = await prisma.$transaction(async (tx) => {
      const readResult = await tx.announcementRead.createMany({
        data: [
          {
            announcementId: announcement.id,
            userId: auth.user.id,
          },
        ],
        skipDuplicates: true,
      });

      if (readResult.count === 1) {
        await tx.activityLog.create({
          data: {
            userId: auth.user.id,
            actorUserId: auth.user.id,
            eventType: "ANNOUNCEMENT_READ",
            description: `You read the announcement: ${announcement.title}`,
            metadata: {
              announcementId: announcement.id,
              announcementTitle: announcement.title,
            },
          },
        });
      }

      return readResult.count === 1;
    });

    return NextResponse.json({
      success: true,
      message: "Announcement marked as read.",
      newlyMarkedAsRead,
    });
  } catch (error) {
    console.error("[ANNOUNCEMENT READ PATCH]", error);

    return NextResponse.json(
      { error: "Unable to mark announcement as read." },
      { status: 500 }
    );
  }
}
