import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { checkUserMaintenance } from "@/lib/platform-settings";
import { validateSession } from "@/lib/session";
import { updateProfileSchema } from "@/lib/validations/account";

function hasValidOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");

  if (!origin || !host) {
    return false;
  }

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

    const maintenanceResponse = await checkUserMaintenance(auth.user.role);
    if (maintenanceResponse) return maintenanceResponse;

    if (auth.user.role !== "USER" || auth.user.status !== "ACTIVE") {
      return NextResponse.json(
        { error: "Your account is not permitted to update this profile." },
        { status: 403 }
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

    const parsed = updateProfileSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please check your profile information.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const result = await prisma.user.updateMany({
      where: {
        id: auth.user.id,
        role: "USER",
        status: "ACTIVE",
      },
      data: {
        fullName: parsed.data.fullName,
      },
    });

    if (result.count !== 1) {
      return NextResponse.json(
        { error: "Your account could not be updated. Please sign in again." },
        { status: 409 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: auth.user.id },
      select: {
        id: true,
        fullName: true,
        email: true,
        updatedAt: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Account not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: "Your profile was updated successfully.",
      user,
    });
  } catch (error) {
    console.error("[ACCOUNT PROFILE PATCH]", error);

    return NextResponse.json(
      { error: "Unable to update your profile." },
      { status: 500 }
    );
  }
}
