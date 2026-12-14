import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/password";
import { checkUserMaintenance } from "@/lib/platform-settings";
import { validateSession } from "@/lib/session";
import { changePasswordSchema } from "@/lib/validations/account";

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
        { error: "Your account is not permitted to change its password." },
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

    const parsed = changePasswordSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please check your password information.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const {
      currentPassword,
      newPassword,
    } = parsed.data;

    // Verify the current password before changing anything.
    const passwordIsValid = await verifyPassword(
      currentPassword,
      auth.user.passwordHash
    );

    if (!passwordIsValid) {
      return NextResponse.json(
        { error: "Your current password is incorrect." },
        { status: 400 }
      );
    }

    // Hash the new password using the existing scrypt implementation.
    const newPasswordHash = await hashPassword(newPassword);

    // Update the password and invalidate every session atomically.
    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.user.updateMany({
        where: {
          id: auth.user.id,
          role: "USER",
          status: "ACTIVE",
          passwordHash: auth.user.passwordHash,
        },
        data: {
          passwordHash: newPasswordHash,
        },
      });

      if (result.count !== 1) {
        return false;
      }

      await tx.session.deleteMany({
        where: {
          userId: auth.user.id,
        },
      });

      return true;
    });

    if (!updated) {
      return NextResponse.json(
        {
          error:
            "Your account changed during this request. Please sign in again and retry.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      message:
        "Password changed successfully. All existing sessions have been signed out. Please sign in again.",
    });
  } catch (error) {
    console.error("[ACCOUNT PASSWORD PATCH]", error);

    return NextResponse.json(
      { error: "Unable to change your password." },
      { status: 500 }
    );
  }
}
