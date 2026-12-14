
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { getPlatformSettingsFromTx } from "@/lib/platform-settings";
import { validateSession } from "@/lib/session";

const reviewSchema = z.object({
  submissionId: z.string().trim().min(1).max(191),
  decision: z.enum(["APPROVED", "REJECTED"]),
  rejectionReason: z
    .string()
    .trim()
    .max(500, "Rejection reason must be 500 characters or fewer.")
    .optional(),
});

function hasValidOrigin(request: NextRequest): boolean {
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

// GET: Retrieve submissions for administrator review.
export async function GET() {
  try {
    const access = await getAdmin();

    if ("error" in access) {
      return access.error;
    }

    const submissions = await prisma.taskSubmission.findMany({
      orderBy: {
        createdAt: "desc",
      },
      select: {
        id: true,
        status: true,
        note: true,
        proofUrl: true,
        rejectionReason: true,
        createdAt: true,
        reviewedAt: true,
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
        task: {
          select: {
            id: true,
            title: true,
            rewardAmount: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      submissions: submissions.map((submission) => ({
        ...submission,
        task: {
          ...submission.task,
          rewardAmount: submission.task.rewardAmount.toString(),
        },
      })),
    });
  } catch (error) {
    console.error("[ADMIN SUBMISSIONS GET]", error);

    return NextResponse.json(
      { error: "Unable to load task submissions." },
      { status: 500 }
    );
  }
}

// PATCH: Approve or reject a pending submission.
export async function PATCH(request: NextRequest) {
  try {
    // Protect this cookie-authenticated state-changing request.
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

    if ("error" in access) {
      return access.error;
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

    const validation = reviewSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error: "Invalid review information.",
          details: validation.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { submissionId, decision, rejectionReason } = validation.data;
    const normalizedRejectionReason =
      decision === "REJECTED" && rejectionReason ? rejectionReason : null;

    const result = await prisma.$transaction(async (tx) => {
      // Load the submission and the wallet belonging to its owner.
      const submission = await tx.taskSubmission.findUnique({
        where: {
          id: submissionId,
        },
        select: {
          id: true,
          status: true,
          userId: true,
          task: {
            select: {
              title: true,
              rewardAmount: true,
            },
          },
          user: {
            select: {
              wallet: {
                select: {
                  id: true,
                  currency: true,
                },
              },
            },
          },
        },
      });

      if (!submission) {
        return { kind: "NOT_FOUND" as const };
      }

      if (submission.status !== "PENDING") {
        return { kind: "ALREADY_REVIEWED" as const };
      }

      const wallet = submission.user.wallet;

      // Approval requires a valid wallet and positive reward.
      if (decision === "APPROVED") {
        if (!wallet) {
          return { kind: "WALLET_NOT_FOUND" as const };
        }

        if (wallet.currency !== "USD") {
          return { kind: "CURRENCY_MISMATCH" as const };
        }

        if (submission.task.rewardAmount.toNumber() <= 0) {
          return { kind: "INVALID_REWARD" as const };
        }
      }

      // Conditional update prevents two administrators from
      // reviewing and approving the same pending submission.
      const updated = await tx.taskSubmission.updateMany({
        where: {
          id: submission.id,
          status: "PENDING",
        },
        data: {
          status: decision,
          reviewedAt: new Date(),
          reviewedById: access.auth.user.id,
          rejectionReason: normalizedRejectionReason,
        },
      });

      if (updated.count !== 1) {
        return { kind: "ALREADY_REVIEWED" as const };
      }

      // Qualify the referral only after the referred member's first approved task
      // and only when the referral system is enabled.
      if (decision === "APPROVED") {
        const txSettings = await getPlatformSettingsFromTx(tx);
        if (txSettings.referralsEnabled) {
          const pendingReferral = await tx.referral.findFirst({
            where: {
              referredUserId: submission.userId,
              status: "PENDING",
              qualifyingSubmissionId: null,
            },
            select: {
              id: true,
              referrerId: true,
              referredUser: {
                select: {
                  fullName: true,
                },
              },
            },
          });

          if (pendingReferral) {
            const qualified = await tx.referral.updateMany({
              where: {
                id: pendingReferral.id,
                status: "PENDING",
                qualifyingSubmissionId: null,
              },
              data: {
                status: "ELIGIBLE",
                qualifyingSubmissionId: submission.id,
              },
            });

            if (qualified.count === 1) {
              await tx.notification.create({
                data: {
                  userId: pendingReferral.referrerId,
                  type: "SYSTEM",
                  title: "Referral qualified for review",
                  message: `Your referral for ${pendingReferral.referredUser.fullName} completed a qualifying task and is now eligible for administrator review.`,
                  link: "/dashboard/referrals",
                  eventKey: `referral-eligible:${pendingReferral.id}`,
                },
              });
            }
          }
        }
      }

      // Only approved submissions receive wallet credit.
      if (decision === "APPROVED" && wallet) {
        const amount = submission.task.rewardAmount;

        // The unique idempotency key provides an additional
        // database-level safeguard against duplicate credits.
        await tx.walletTransaction.create({
          data: {
            walletId: wallet.id,
            type: "CREDIT",
            status: "COMPLETED",
            amount,
            description: `Reward for completing: ${submission.task.title}`,
            reference: `TASK-${submission.id}`,
            idempotencyKey: `task-submission:${submission.id}`,
          },
        });

        await tx.wallet.update({
          where: {
            id: wallet.id,
          },
          data: {
            balance: {
              increment: amount,
            },
          },
        });
      }

      const reward =
        decision === "APPROVED"
          ? submission.task.rewardAmount.toString()
          : "0";

      await tx.notification.create({
        data: {
          userId: submission.userId,
          type: decision === "APPROVED" ? "TASK_APPROVED" : "TASK_REJECTED",
          title: decision === "APPROVED" ? "Task approved" : "Task rejected",
          message:
            decision === "APPROVED"
              ? `Your submission for "${submission.task.title}" was approved. ${reward} USD has been credited to your wallet.`
              : normalizedRejectionReason
                ? `Your submission for "${submission.task.title}" was rejected: ${normalizedRejectionReason}`
                : `Your submission for "${submission.task.title}" was rejected by an administrator.`,
          link: "/dashboard/tasks",
          eventKey: `task-review:${submission.id}`,
        },
      });

      await tx.activityLog.create({
        data: {
          userId: submission.userId,
          actorUserId: access.auth.user.id,
          eventType: `TASK_${decision}`,
          description:
            decision === "APPROVED"
              ? `Your task submission "${submission.task.title}" was approved.`
              : `Your task submission "${submission.task.title}" was rejected.`,
          metadata: {
            submissionId: submission.id,
            taskTitle: submission.task.title,
            rewardAmount: reward,
          },
        },
      });

      return {
        kind: "SUCCESS" as const,
        decision,
        reward,
      };
    });

    if (result.kind === "NOT_FOUND") {
      return NextResponse.json(
        { error: "Submission not found." },
        { status: 404 }
      );
    }

    if (result.kind === "ALREADY_REVIEWED") {
      return NextResponse.json(
        { error: "This submission has already been reviewed." },
        { status: 409 }
      );
    }

    if (result.kind === "WALLET_NOT_FOUND") {
      return NextResponse.json(
        { error: "The user does not have a wallet." },
        { status: 409 }
      );
    }

    if (result.kind === "CURRENCY_MISMATCH") {
      return NextResponse.json(
        { error: "The user's wallet currency does not match USD." },
        { status: 409 }
      );
    }

    if (result.kind === "INVALID_REWARD") {
      return NextResponse.json(
        { error: "The task reward amount is invalid." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      message:
        result.decision === "APPROVED"
          ? `Submission approved. ${result.reward} USD credited to the user's wallet.`
          : "Submission rejected successfully.",
      decision: result.decision,
      creditedAmount: result.reward,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "A duplicate wallet transaction was prevented." },
        { status: 409 }
      );
    }

    console.error("[ADMIN SUBMISSIONS PATCH]", error);

    return NextResponse.json(
      { error: "Unable to review this submission." },
      { status: 500 }
    );
  }
}
