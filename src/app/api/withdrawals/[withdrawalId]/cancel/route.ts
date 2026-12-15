import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { checkUserMaintenance } from "@/lib/platform-settings";
import { validateSession } from "@/lib/session";
import { hasValidOrigin } from "@/lib/security/request";
import { cancelWithdrawalInTx } from "@/lib/withdrawal";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ withdrawalId: string }> }
) {
  try {
    if (!hasValidOrigin(request)) {
      return NextResponse.json(
        { error: "Invalid request origin." },
        { status: 403 }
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
        { error: "Active user account access required." },
        { status: 403 }
      );
    }

    const { withdrawalId } = await params;
    if (!withdrawalId || withdrawalId.length > 191) {
      return NextResponse.json(
        { error: "Invalid withdrawal ID." },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction((tx) =>
      cancelWithdrawalInTx(tx, {
        withdrawalId,
        userId: auth.user.id,
      })
    );

    if (result.kind === "NOT_FOUND") {
      return NextResponse.json(
        { error: "Withdrawal request not found." },
        { status: 404 }
      );
    }

    if (result.kind === "CANNOT_CANCEL") {
      return NextResponse.json(
        { error: "Only pending withdrawal requests can be cancelled." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Withdrawal request cancelled and reserved funds returned.",
    });
  } catch (error) {
    console.error("[WITHDRAWAL CANCEL PATCH]", error);
    return NextResponse.json(
      { error: "Unable to cancel withdrawal request." },
      { status: 500 }
    );
  }
}
