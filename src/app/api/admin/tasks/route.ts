
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { validateSession } from "@/lib/session";
import { hasJsonContentType, hasValidOrigin } from "@/lib/security/request";

const createTaskSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(2000),
  rewardAmount: z.coerce.number().positive().max(10000),
});

const updateTaskSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["PUBLISHED", "ARCHIVED"]),
});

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

  if (auth.user.role !== "ADMIN") {
    return {
      error: NextResponse.json(
        { error: "Administrator access required." },
        { status: 403 }
      ),
    };
  }

  return { auth };
}

// GET: List tasks for administrators.
export async function GET() {
  const access = await getAdmin();

  if ("error" in access) {
  return access.error;
}

  const tasks = await prisma.rewardTask.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      description: true,
      rewardAmount: true,
      status: true,
      createdAt: true,
    },
  });

  return NextResponse.json({
    tasks: tasks.map((task) => ({
      ...task,
      rewardAmount: task.rewardAmount.toString(),
    })),
  });
}

// POST: Create a new task as a draft.
export async function POST(request: Request) {
  if (!hasValidOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 }
    );
  }

  if (!hasJsonContentType(request)) {
    return NextResponse.json(
      { error: "Content-Type must be application/json." },
      { status: 415 }
    );
  }


  const access = await getAdmin();

  if (access.error) {
    return access.error;
  }

  try {
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }
    const parsed = createTaskSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please check the task information.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const task = await prisma.rewardTask.create({
      data: {
        title: parsed.data.title,
        description: parsed.data.description,
        rewardAmount: parsed.data.rewardAmount,
        status: "DRAFT",
      },
      select: {
        id: true,
        title: true,
        description: true,
        rewardAmount: true,
        status: true,
        createdAt: true,
      },
    });

    return NextResponse.json(
      {
        message: "Task created successfully as a draft.",
        task: {
          ...task,
          rewardAmount: task.rewardAmount.toString(),
        },
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to create the task." },
      { status: 500 }
    );
  }
}

// PATCH: Publish or archive a task.
export async function PATCH(request: Request) {
  if (!hasValidOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 }
    );
  }

  if (!hasJsonContentType(request)) {
    return NextResponse.json(
      { error: "Content-Type must be application/json." },
      { status: 415 }
    );
  }


  const access = await getAdmin();

  if (access.error) {
    return access.error;
  }

  try {
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }
    const parsed = updateTaskSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid task update." },
        { status: 400 }
      );
    }

    const existingTask = await prisma.rewardTask.findUnique({
      where: { id: parsed.data.id },
      select: { id: true, status: true },
    });

    if (!existingTask) {
      return NextResponse.json(
        { error: "Task not found." },
        { status: 404 }
      );
    }

    if (existingTask.status === "ARCHIVED") {
      return NextResponse.json(
        { error: "Archived tasks cannot be changed." },
        { status: 409 }
      );
    }

    const task = await prisma.rewardTask.update({
      where: { id: parsed.data.id },
      data: { status: parsed.data.status },
      select: {
        id: true,
        title: true,
        description: true,
        rewardAmount: true,
        status: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      message: `Task ${parsed.data.status.toLowerCase()} successfully.`,
      task: {
        ...task,
        rewardAmount: task.rewardAmount.toString(),
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to update the task." },
      { status: 500 }
    );
  }
}
