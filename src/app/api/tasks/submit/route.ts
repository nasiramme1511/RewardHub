
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import {
  checkUserMaintenance,
  getPlatformSettings,
} from "@/lib/platform-settings";
import { validateSession } from "@/lib/session";

// Validate the information submitted by the user.
const submissionSchema = z
  .object({
    taskId: z.string().trim().min(1, "Task ID is required").max(191),

    note: z.string().trim().max(1000, "Note must be 1000 characters or fewer").optional(),

    proofUrl: z
      .string()
      .trim()
      .url("Enter a valid proof URL")
      .refine((value) => {
        try {
          const url = new URL(value);
          return url.protocol === "http:" || url.protocol === "https:";
        } catch {
          return false;
        }
      }, "Proof URL must use HTTP or HTTPS")
      .optional(),
  })
  .refine(
    (data) => Boolean(data.note) || Boolean(data.proofUrl),
    {
      message: "Provide a note or a proof URL",
    }
  );

// Basic same-origin protection for this cookie-authenticated POST route.
function hasValidOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");

  if (!origin || !host) {
    return false;
  }

  try {
    const originUrl = new URL(origin);
    return originUrl.host.toLowerCase() === host.toLowerCase();
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  try {
    // 1. Check the request origin.
    if (!hasValidOrigin(request)) {
      return NextResponse.json(
        { error: "Invalid request origin." },
        { status: 403 }
      );
    }

    // 2. Accept JSON requests only.
    if (!request.headers.get("content-type")?.includes("application/json")) {
      return NextResponse.json(
        { error: "Content-Type must be application/json." },
        { status: 415 }
      );
    }

    // 3. Verify the user's login session.
    const auth = await validateSession();

    if (!auth) {
      return NextResponse.json(
        { error: "You must be logged in to submit a task." },
        { status: 401 }
      );
    }

    const maintenanceResponse = await checkUserMaintenance(auth.user.role);
    if (maintenanceResponse) return maintenanceResponse;

    // 4. Only regular active users can submit tasks.
    if (auth.user.role !== "USER" || auth.user.status !== "ACTIVE") {
      return NextResponse.json(
        { error: "Your account is not permitted to submit tasks." },
        { status: 403 }
      );
    }

    // 5. Require an active membership only when the membership system is enabled.
    const settings = await getPlatformSettings();

    if (settings.membershipsEnabled) {
      const membership = await prisma.membership.findUnique({
        where: { userId: auth.user.id },
        select: { status: true },
      });

      if (!membership || membership.status !== "ACTIVE") {
        return NextResponse.json(
          {
            error: "An active membership is required to submit tasks.",
          },
          { status: 403 }
        );
      }
    }

    // 6. Read and validate the request body.
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const validation = submissionSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error: "Please check your submission details.",
          details: validation.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { taskId, note, proofUrl } = validation.data;

    // 6. Confirm that the task exists and is published.
    const task = await prisma.rewardTask.findFirst({
      where: {
        id: taskId,
        status: "PUBLISHED",
      },
      select: {
        id: true,
        title: true,
      },
    });

    if (!task) {
      return NextResponse.json(
        { error: "This task does not exist or is not available." },
        { status: 404 }
      );
    }

    // 7. Save the submission and create a confirmation notification atomically.
    // Never accept userId from the request body.
    const submission = await prisma.$transaction(async (tx) => {
      const created = await tx.taskSubmission.create({
        data: {
          userId: auth.user.id,
          taskId: task.id,
          note: note || null,
          proofUrl: proofUrl || null,
          status: "PENDING",
        },
        select: {
          id: true,
          taskId: true,
          status: true,
          note: true,
          proofUrl: true,
          createdAt: true,
        },
      });

      await tx.notification.create({
        data: {
          userId: auth.user.id,
          type: "SYSTEM",
          title: "Task submission received",
          message: `Your submission for "${task.title}" has been received and is awaiting administrator review.`,
          link: `/dashboard/tasks/${task.id}`,
          eventKey: `task-submitted:${created.id}`,
        },
      });

      return created;
    });

    // 8. Return the saved submission.
    return NextResponse.json(
      {
        success: true,
        message: "Your task submission was received and is awaiting review.",
        submission,
      },
      { status: 201 }
    );
  } catch (error) {
    // 9. Handle duplicate submissions.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "You have already submitted this task." },
        { status: 409 }
      );
    }

    // Log unexpected errors on the server, not in the user's response.
    console.error("[TASK SUBMISSION API]", error);

    return NextResponse.json(
      { error: "Something went wrong while submitting your task." },
      { status: 500 }
    );
  }
}
