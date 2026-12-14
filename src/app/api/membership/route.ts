
import { NextResponse } from "next/server";

import {
  checkUserMaintenance,
  getPlatformSettings,
} from "@/lib/platform-settings";
import { validateSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  // Keep this outside try/catch.
  // Next.js uses this request-specific access to stop prerendering.
  request.headers.get("cookie");

  try {
    const auth = await validateSession();

    if (!auth) {
      return NextResponse.json(
        {
          success: false,
          message: "Authentication required.",
        },
        { status: 401 }
      );
    }

    const maintenanceResponse = await checkUserMaintenance(auth.user.role);
    if (maintenanceResponse) return maintenanceResponse;

    const [settings, membership] = await Promise.all([
      getPlatformSettings(),
      prisma.membership.findUnique({
        where: {
          userId: auth.user.id,
        },
        select: {
          id: true,
          membershipNumber: true,
          status: true,
          tier: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
    ]);

    if (!settings.membershipsEnabled) {
      return NextResponse.json({
        success: true,
        membershipsEnabled: false,
        membership,
        message: "The membership system is currently disabled.",
      });
    }

    if (!membership) {
      return NextResponse.json(
        {
          success: false,
          membershipsEnabled: true,
          message: "Membership record not found.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      membershipsEnabled: true,
      membership,
    });
  } catch (error) {
    console.error("[Membership GET] Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to retrieve membership information.",
      },
      { status: 500 }
    );
  }
}
