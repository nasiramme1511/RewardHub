
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { validateSession } from "@/lib/session";

const actionSchema = z.object({
  action: z.enum(["SAVE", "PUBLISH", "ARCHIVE"]),
  title: z.string().trim().min(3).max(160).optional(),
  content: z.string().trim().min(5).max(10000).optional(),
}).strict();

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

    if (!request.headers.get("content-type")?.includes("application/json")) {
      return NextResponse.json(
        { error: "Content-Type must be application/json." },
        { status: 415 }
      );
    }

    const auth = await validateSession();

    if (!auth) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    if (auth.user.role !== "ADMIN" || auth.user.status !== "ACTIVE") {
      return NextResponse.json(
        { error: "Administrator access required." },
        { status: 403 }
      );
    }

    const { announcementId } = await params;

    if (!announcementId || announcementId.length > 128) {
      return NextResponse.json(
        { error: "Invalid announcement ID." },
        { status: 400 }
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

    const parsed = actionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid announcement action.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { action, title, content } = parsed.data;

    if (action === "SAVE" && (!title || !content)) {
      return NextResponse.json(
        { error: "A valid title and message are required to save a draft." },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const announcement = await tx.announcement.findUnique({
        where: { id: announcementId },
        select: {
          id: true,
          title: true,
          status: true,
        },
      });

      if (!announcement) {
        return { kind: "NOT_FOUND" as const };
      }

      if (action === "SAVE") {
        if (announcement.status !== "DRAFT") {
          return { kind: "NOT_DRAFT" as const };
        }

        const updated = await tx.announcement.updateMany({
          where: {
            id: announcementId,
            status: "DRAFT",
          },
          data: { title: title!, content: content! },
        });

        if (updated.count !== 1) {
          return { kind: "CONFLICT" as const };
        }

        return { kind: "SAVED" as const };
      }

      if (action === "PUBLISH") {
        if (announcement.status !== "DRAFT") {
          return { kind: "NOT_DRAFT" as const };
        }

        const updated = await tx.announcement.updateMany({
          where: {
            id: announcementId,
            status: "DRAFT",
          },
          data: {
            status: "PUBLISHED",
            publishedAt: new Date(),
          },
        });

        if (updated.count !== 1) {
          return { kind: "CONFLICT" as const };
        }

        const activeUsers = await tx.user.findMany({
          where: { status: "ACTIVE" },
          select: { id: true },
        });

        const notificationResult = await tx.notification.createMany({
          data: activeUsers.map((user) => ({
            userId: user.id,
            type: "SYSTEM" as const,
            title: `New announcement: ${announcement.title}`,
            message: `A new announcement has been published: ${announcement.title}`,
            link: "/dashboard/announcements",
            eventKey: `announcement:${announcementId}:user:${user.id}`,
          })),
          skipDuplicates: true,
        });

        await tx.activityLog.create({
          data: {
            userId: auth.user.id,
            actorUserId: auth.user.id,
            eventType: "ANNOUNCEMENT_PUBLISHED",
            description: `You published the announcement: ${announcement.title}`,
            metadata: { announcementId },
          },
        });

        return {
          kind: "PUBLISHED" as const,
          notifiedUsers: notificationResult.count,
        };
      }

      if (announcement.status === "ARCHIVED") {
        return { kind: "ALREADY_ARCHIVED" as const };
      }

      const archived = await tx.announcement.updateMany({
        where: {
          id: announcementId,
          status: announcement.status,
        },
        data: { status: "ARCHIVED" },
      });

      if (archived.count !== 1) {
        return { kind: "CONFLICT" as const };
      }

      await tx.activityLog.create({
        data: {
          userId: auth.user.id,
          actorUserId: auth.user.id,
          eventType: "ANNOUNCEMENT_ARCHIVED",
          description: `You archived the announcement: ${announcement.title}`,
          metadata: { announcementId },
        },
      });

      return { kind: "ARCHIVED" as const };
    });

    switch (result.kind) {
      case "NOT_FOUND":
        return NextResponse.json(
          { error: "Announcement not found." },
          { status: 404 }
        );

      case "NOT_DRAFT":
        return NextResponse.json(
          { error: "Only draft announcements can be edited or published." },
          { status: 409 }
        );

      case "ALREADY_ARCHIVED":
        return NextResponse.json(
          { error: "This announcement is already archived." },
          { status: 409 }
        );

      case "CONFLICT":
        return NextResponse.json(
          { error: "The announcement changed during this request. Refresh and try again." },
          { status: 409 }
        );

      case "SAVED":
        return NextResponse.json({
          success: true,
          message: "Announcement draft saved successfully.",
        });

      case "PUBLISHED":
        return NextResponse.json({
          success: true,
          message: "Announcement published.",
          notifiedUsers: result.notifiedUsers,
        });

      case "ARCHIVED":
        return NextResponse.json({
          success: true,
          message: "Announcement archived successfully.",
        });
    }
  } catch (error) {
    console.error("[ADMIN ANNOUNCEMENT PATCH]", error);

    return NextResponse.json(
      { error: "Unable to update announcement." },
      { status: 500 }
    );
  }
}
