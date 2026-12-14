import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { validateSession } from "@/lib/session";
import {
  ensurePlatformSettings,
} from "@/lib/platform-settings";
import {
  hasJsonContentType,
  hasValidOrigin,
} from "@/lib/security/request";

const settingsSchema = z
  .object({
    platformName: z
      .string()
      .trim()
      .min(2, "Platform name must be at least 2 characters.")
      .max(80, "Platform name must be 80 characters or fewer."),
    platformDescription: z
      .string()
      .trim()
      .min(5, "Platform description must be at least 5 characters.")
      .max(500, "Platform description must be 500 characters or fewer."),
    supportEmail: z
      .string()
      .trim()
      .pipe(
        z.union([
          z.literal(""),
          z
            .string()
            .email("Enter a valid support email address.")
            .max(254, "Support email must be 254 characters or fewer."),
        ])
      ),
    maintenanceMode: z.boolean(),
    registrationEnabled: z.boolean(),
    referralsEnabled: z.boolean(),
    membershipsEnabled: z.boolean(),
    defaultCurrency: z.literal("USD", {
      message: "Only USD is supported as the default currency.",
    }),
  })
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one setting must be provided.",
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

  if (
    auth.user.role !== "ADMIN" ||
    auth.user.status !== "ACTIVE"
  ) {
    return {
      error: NextResponse.json(
        { error: "Active administrator access required." },
        { status: 403 }
      ),
    };
  }

  return { auth };
}

// GET: Retrieve the current platform settings.
export async function GET() {
  try {
    const access = await getAdmin();

    if ("error" in access) {
      return access.error;
    }

    const settings = await ensurePlatformSettings();

    return NextResponse.json(
      { settings },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[ADMIN SETTINGS GET]", error);

    return NextResponse.json(
      { error: "Unable to load platform settings." },
      { status: 500 }
    );
  }
}

// PATCH: Validate and persist platform settings.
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

  if ("error" in access) {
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

    const parsed = settingsSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please check the submitted settings.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const settings = await prisma.platformSetting.upsert({
      where: { id: "default" },
      create: {
        id: "default",
        ...parsed.data,
      },
      update: parsed.data,
    });

    return NextResponse.json(
      {
        message: "Platform settings saved successfully.",
        settings,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[ADMIN SETTINGS PATCH]", error);

    return NextResponse.json(
      { error: "Unable to save platform settings." },
      { status: 500 }
    );
  }
}
