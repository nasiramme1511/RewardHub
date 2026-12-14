import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkUserMaintenance } from "@/lib/platform-settings";
import { validateSession } from "@/lib/session";

export async function GET() {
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

    const announcements = await prisma.announcement.findMany({
      where: {
        status: "PUBLISHED",
      },
      orderBy: [
        { publishedAt: "desc" },
        { createdAt: "desc" },
      ],
      select: {
        id: true,
        title: true,
        content: true,
        publishedAt: true,
        createdAt: true,
        author: {
          select: {
            fullName: true,
          },
        },
        reads: {
          where: {
            userId: auth.user.id,
          },
          select: {
            readAt: true,
          },
          take: 1,
        },
      },
    });

    const formattedAnnouncements = announcements.map((announcement) => ({
      id: announcement.id,
      title: announcement.title,
      content: announcement.content,
      publishedAt: announcement.publishedAt,
      createdAt: announcement.createdAt,
      author: announcement.author,
      isRead: announcement.reads.length > 0,
      readAt: announcement.reads[0]?.readAt ?? null,
    }));

    return NextResponse.json(
      {
        success: true,
        announcements: formattedAnnouncements,
      },
      {
        headers: {
          "Cache-Control": "private, no-store, max-age=0",
        },
      }
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("[ANNOUNCEMENTS GET]", error);

    return NextResponse.json(
      { error: "Unable to load announcements." },
      { status: 500 }
    );
  }
}
