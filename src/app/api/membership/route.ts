
import { NextResponse } from "next/server";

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

    const membership = await prisma.membership.findUnique({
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
    });

    if (!membership) {
      return NextResponse.json(
        {
          success: false,
          message: "Membership record not found.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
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
