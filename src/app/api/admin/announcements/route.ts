import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { validateSession } from "@/lib/session";

const announcementSchema = z.object({
  title: z.string().trim().min(3).max(160),
  content: z.string().trim().min(5).max(10000),
});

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

async function getAdmin() {
  const auth = await validateSession();

  if (!auth) {
    return {
      error: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  if (auth.user.role !== "ADMIN" || auth.user.status !== "ACTIVE") {
    return {
      error: NextResponse.json(
        { error: "Administrator access required." },
        { status: 403 }
      ),
    };
  }

  return { auth };
}

export async function GET() {
  try {
    const access = await getAdmin();
    if ("error" in access) return access.error;

    const announcements = await prisma.announcement.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        title: true,
        content: true,
        status: true,
        publishedAt: true,
        createdAt: true,
        updatedAt: true,
        author: {
          select: { fullName: true },
        },
        _count: {
          select: { reads: true },
        },
      },
    });

    return NextResponse.json({ success: true, announcements });
  } catch (error) {
    console.error("[ADMIN ANNOUNCEMENTS GET]", error);
    return NextResponse.json(
      { error: "Unable to load announcements." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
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

    const access = await getAdmin();
    if ("error" in access) return access.error;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const parsed = announcementSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid announcement information.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const announcement = await prisma.announcement.create({
      data: {
        ...parsed.data,
        authorId: access.auth.user.id,
        status: "DRAFT",
      },
      select: {
        id: true,
        title: true,
        content: true,
        status: true,
        createdAt: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Announcement draft created.",
        announcement,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[ADMIN ANNOUNCEMENTS POST]", error);
    return NextResponse.json(
      { error: "Unable to create announcement." },
      { status: 500 }
    );
  }
}
