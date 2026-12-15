import { Prisma } from "@prisma/client";
import { z } from "zod";

export const MIN_WITHDRAWAL_USD = 10;
export const MAX_WITHDRAWAL_USD = 5000;

export const WITHDRAWAL_METHODS = {
  bank_transfer: {
    id: "bank_transfer",
    label: "Bank Transfer",
    feeDescription: "$2.00 flat fee",
    placeholder: "Account holder name, bank name, and account / IBAN number",
  },
  paypal: {
    id: "paypal",
    label: "PayPal",
    feeDescription: "2.00% fee",
    placeholder: "PayPal email address (e.g. name@example.com)",
  },
  usdt_trc20: {
    id: "usdt_trc20",
    label: "USDT (TRC-20)",
    feeDescription: "$1.00 flat fee",
    placeholder: "TRC-20 wallet address (starts with T, 34 characters)",
  },
} as const;

export type WithdrawalMethodKey = keyof typeof WITHDRAWAL_METHODS;

export const withdrawalMethodKeys = Object.keys(
  WITHDRAWAL_METHODS
) as [WithdrawalMethodKey, ...WithdrawalMethodKey[]];

export const createWithdrawalSchema = z
  .object({
    amount: z
      .string()
      .trim()
      .regex(
        /^(?:0|[1-9]\d{0,15})(?:\.\d{1,2})?$/,
        "Enter a valid USD amount with up to 2 decimal places."
      )
      .refine((val) => {
        const num = Number(val);
        return num >= MIN_WITHDRAWAL_USD && num <= MAX_WITHDRAWAL_USD;
      }, `Withdrawal amount must be between $${MIN_WITHDRAWAL_USD.toFixed(2)} and $${MAX_WITHDRAWAL_USD.toFixed(2)}.`),
    paymentMethod: z.enum(withdrawalMethodKeys, {
      message: "Select a valid payment method.",
    }),
    destinationDetails: z
      .string()
      .trim()
      .min(5, "Enter complete destination details.")
      .max(300, "Destination details must be 300 characters or fewer."),
    idempotencyKey: z
      .string()
      .trim()
      .min(8)
      .max(128)
      .regex(/^[a-zA-Z0-9_-]+$/, "Invalid idempotency key.")
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.paymentMethod === "paypal") {
      const emailCheck = z.string().email().safeParse(data.destinationDetails);
      if (!emailCheck.success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["destinationDetails"],
          message: "Enter a valid PayPal email address.",
        });
      }
    }

    if (data.paymentMethod === "usdt_trc20") {
      if (!/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(data.destinationDetails)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["destinationDetails"],
          message: "Enter a valid TRC-20 wallet address (34 characters starting with T).",
        });
      }
    }

    if (data.paymentMethod === "bank_transfer") {
      if (data.destinationDetails.length < 10) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["destinationDetails"],
          message: "Enter bank name, account holder, and account/IBAN details.",
        });
      }
    }
  });

export const adminWithdrawalActionSchema = z
  .object({
    withdrawalId: z.string().trim().min(1).max(191),
    action: z.enum(["APPROVE", "COMPLETE", "REJECT", "FAIL"]),
    paymentReference: z
      .string()
      .trim()
      .max(120, "Payment reference must be 120 characters or fewer.")
      .optional(),
    rejectionReason: z
      .string()
      .trim()
      .max(500, "Reason must be 500 characters or fewer.")
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.action === "COMPLETE") {
      if (!data.paymentReference || data.paymentReference.length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["paymentReference"],
          message: "Payment reference is required (at least 3 characters) to complete payout.",
        });
      }
    }

    if (data.action === "REJECT" || data.action === "FAIL") {
      if (!data.rejectionReason || data.rejectionReason.length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["rejectionReason"],
          message: "A reason (at least 3 characters) is required when rejecting or failing a withdrawal.",
        });
      }
    }
  });

export function getMethodLabel(method: string): string {
  if (method in WITHDRAWAL_METHODS) {
    return WITHDRAWAL_METHODS[method as WithdrawalMethodKey].label;
  }
  return method;
}

export function calculateWithdrawalAmounts(
  amountInput: string | Prisma.Decimal,
  method: WithdrawalMethodKey
): {
  amount: Prisma.Decimal;
  feeAmount: Prisma.Decimal;
  netAmount: Prisma.Decimal;
} {
  const amount =
    amountInput instanceof Prisma.Decimal
      ? amountInput
      : new Prisma.Decimal(amountInput);

  let feeAmount: Prisma.Decimal;

  if (method === "paypal") {
    feeAmount = amount
      .mul(new Prisma.Decimal("0.02"))
      .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  } else if (method === "usdt_trc20") {
    feeAmount = new Prisma.Decimal("1.00");
  } else {
    feeAmount = new Prisma.Decimal("2.00");
  }

  const netAmount = amount.sub(feeAmount);

  return {
    amount: amount.toDecimalPlaces(2),
    feeAmount: feeAmount.toDecimalPlaces(2),
    netAmount: netAmount.toDecimalPlaces(2),
  };
}

export function maskDestinationDetails(
  method: string,
  details: string
): string {
  const trimmed = details.trim();
  if (!trimmed) return "—";

  if (method === "paypal" && trimmed.includes("@")) {
    const [local, domain] = trimmed.split("@");
    const maskedLocal =
      local.length <= 2
        ? `${local[0] ?? "*"}*`
        : `${local.slice(0, 2)}${"*".repeat(Math.min(local.length - 2, 6))}`;
    return `${maskedLocal}@${domain}`;
  }

  if (trimmed.length <= 8) {
    return `${trimmed.slice(0, 2)}••••`;
  }

  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

export async function createWithdrawalInTx(
  tx: Prisma.TransactionClient,
  params: {
    userId: string;
    amount: string;
    paymentMethod: WithdrawalMethodKey;
    destinationDetails: string;
    idempotencyKey: string;
  }
) {
  const { amount, feeAmount, netAmount } = calculateWithdrawalAmounts(
    params.amount,
    params.paymentMethod
  );

  if (netAmount.lte(0)) {
    return { kind: "INVALID_NET_AMOUNT" as const };
  }

  const reserveKey = `withdrawal-reserve:${params.userId}:${params.idempotencyKey}`;

  const existingTx = await tx.walletTransaction.findUnique({
    where: { idempotencyKey: reserveKey },
    select: { id: true },
  });

  if (existingTx) {
    return { kind: "DUPLICATE_REQUEST" as const };
  }

  const wallet = await tx.wallet.findUnique({
    where: { userId: params.userId },
    select: { id: true, currency: true, balance: true },
  });

  if (!wallet) {
    return { kind: "WALLET_NOT_FOUND" as const };
  }

  if (wallet.currency !== "USD") {
    return { kind: "CURRENCY_MISMATCH" as const };
  }

  // Atomically reserve funds only if available balance >= amount.
  const reservedWallet = await tx.wallet.updateMany({
    where: {
      id: wallet.id,
      currency: "USD",
      balance: { gte: amount },
    },
    data: {
      balance: { decrement: amount },
    },
  });

  if (reservedWallet.count !== 1) {
    return { kind: "INSUFFICIENT_BALANCE" as const };
  }

  const methodLabel = getMethodLabel(params.paymentMethod);

  const reservedTx = await tx.walletTransaction.create({
    data: {
      walletId: wallet.id,
      type: "DEBIT",
      status: "PENDING",
      amount,
      description: `Withdrawal request reserved (${methodLabel})`,
      reference: `WDR-RES-${params.idempotencyKey}`,
      idempotencyKey: reserveKey,
    },
    select: { id: true },
  });

  const withdrawal = await tx.withdrawalRequest.create({
    data: {
      userId: params.userId,
      amount,
      feeAmount,
      netAmount,
      currency: "USD",
      status: "PENDING",
      paymentMethod: params.paymentMethod,
      destinationDetails: params.destinationDetails,
      reservedTransactionId: reservedTx.id,
    },
    select: {
      id: true,
      amount: true,
      feeAmount: true,
      netAmount: true,
      currency: true,
      status: true,
      paymentMethod: true,
      destinationDetails: true,
      createdAt: true,
    },
  });

  await tx.notification.create({
    data: {
      userId: params.userId,
      type: "WITHDRAWAL_SUBMITTED",
      title: "Withdrawal request submitted",
      message: `Your ${amount.toFixed(2)} USD withdrawal request via ${methodLabel} (net payout ${netAmount.toFixed(2)} USD) has been submitted and is awaiting review.`,
      link: "/dashboard/wallet",
      eventKey: `withdrawal-submitted:${withdrawal.id}`,
    },
  });

  await tx.activityLog.create({
    data: {
      userId: params.userId,
      actorUserId: params.userId,
      eventType: "WITHDRAWAL_SUBMITTED",
      description: `Requested withdrawal of ${amount.toFixed(2)} USD via ${methodLabel}.`,
      metadata: {
        withdrawalId: withdrawal.id,
        amount: amount.toString(),
        feeAmount: feeAmount.toString(),
        netAmount: netAmount.toString(),
        paymentMethod: params.paymentMethod,
      },
    },
  });

  return { kind: "SUCCESS" as const, withdrawal };
}

export async function cancelWithdrawalInTx(
  tx: Prisma.TransactionClient,
  params: {
    withdrawalId: string;
    userId: string;
  }
) {
  const existing = await tx.withdrawalRequest.findUnique({
    where: { id: params.withdrawalId },
    select: {
      id: true,
      userId: true,
      amount: true,
      status: true,
      paymentMethod: true,
      reservedTransactionId: true,
    },
  });

  if (!existing || existing.userId !== params.userId) {
    return { kind: "NOT_FOUND" as const };
  }

  if (existing.status !== "PENDING") {
    return { kind: "CANNOT_CANCEL" as const };
  }

  const updated = await tx.withdrawalRequest.updateMany({
    where: {
      id: existing.id,
      userId: params.userId,
      status: "PENDING",
    },
    data: {
      status: "CANCELLED",
      cancelledAt: new Date(),
    },
  });

  if (updated.count !== 1) {
    return { kind: "CANNOT_CANCEL" as const };
  }

  await tx.wallet.update({
    where: { userId: params.userId },
    data: {
      balance: { increment: existing.amount },
    },
  });

  if (existing.reservedTransactionId) {
    await tx.walletTransaction.update({
      where: { id: existing.reservedTransactionId },
      data: {
        status: "REVERSED",
        description: `Withdrawal cancelled by user (${getMethodLabel(existing.paymentMethod)})`,
      },
    });
  }

  await tx.notification.create({
    data: {
      userId: params.userId,
      type: "WITHDRAWAL_CANCELLED",
      title: "Withdrawal request cancelled",
      message: `Your withdrawal request of ${existing.amount.toFixed(2)} USD has been cancelled and the reserved funds were returned to your wallet balance.`,
      link: "/dashboard/wallet",
      eventKey: `withdrawal-status:${existing.id}:CANCELLED`,
    },
  });

  await tx.activityLog.create({
    data: {
      userId: params.userId,
      actorUserId: params.userId,
      eventType: "WITHDRAWAL_CANCELLED",
      description: `Cancelled withdrawal request of ${existing.amount.toFixed(2)} USD.`,
      metadata: {
        withdrawalId: existing.id,
        amount: existing.amount.toString(),
      },
    },
  });

  return { kind: "SUCCESS" as const };
}

export async function reviewWithdrawalInTx(
  tx: Prisma.TransactionClient,
  params: {
    withdrawalId: string;
    adminUserId: string;
    action: "APPROVE" | "COMPLETE" | "REJECT" | "FAIL";
    paymentReference?: string;
    rejectionReason?: string;
  }
) {
  const existing = await tx.withdrawalRequest.findUnique({
    where: { id: params.withdrawalId },
    select: {
      id: true,
      userId: true,
      amount: true,
      netAmount: true,
      currency: true,
      status: true,
      paymentMethod: true,
      reservedTransactionId: true,
      completedTransactionId: true,
      reviewedAt: true,
      user: {
        select: {
          wallet: {
            select: { id: true, currency: true },
          },
        },
      },
    },
  });

  if (!existing) {
    return { kind: "NOT_FOUND" as const };
  }

  const methodLabel = getMethodLabel(existing.paymentMethod);

  if (params.action === "APPROVE") {
    if (existing.status !== "PENDING") {
      return { kind: "INVALID_STATE" as const };
    }

    const updated = await tx.withdrawalRequest.updateMany({
      where: { id: existing.id, status: "PENDING" },
      data: {
        status: "PROCESSING",
        reviewedById: params.adminUserId,
        reviewedAt: new Date(),
      },
    });

    if (updated.count !== 1) {
      return { kind: "INVALID_STATE" as const };
    }

    await tx.notification.create({
      data: {
        userId: existing.userId,
        type: "WITHDRAWAL_APPROVED",
        title: "Withdrawal approved for processing",
        message: `Your withdrawal request of ${existing.amount.toFixed(2)} USD via ${methodLabel} has been approved and is being processed.`,
        link: "/dashboard/wallet",
        eventKey: `withdrawal-status:${existing.id}:PROCESSING`,
      },
    });

    await tx.activityLog.create({
      data: {
        userId: existing.userId,
        actorUserId: params.adminUserId,
        eventType: "WITHDRAWAL_PROCESSING",
        description: `Administrator approved withdrawal of ${existing.amount.toFixed(2)} USD for processing.`,
        metadata: { withdrawalId: existing.id },
      },
    });

    return { kind: "SUCCESS" as const, status: "PROCESSING" as const };
  }

  if (params.action === "COMPLETE") {
    if (existing.status !== "PENDING" && existing.status !== "PROCESSING") {
      return { kind: "INVALID_STATE" as const };
    }

    const wallet = existing.user.wallet;
    if (!wallet || wallet.currency !== "USD") {
      return { kind: "WALLET_INVALID" as const };
    }

    const ref = params.paymentReference?.trim();
    if (!ref) {
      return { kind: "MISSING_REFERENCE" as const };
    }

    const updated = await tx.withdrawalRequest.updateMany({
      where: {
        id: existing.id,
        status: { in: ["PENDING", "PROCESSING"] },
      },
      data: {
        status: "COMPLETED",
        paymentReference: ref,
        reviewedById: params.adminUserId,
        reviewedAt: existing.reviewedAt ?? new Date(),
      },
    });

    if (updated.count !== 1) {
      return { kind: "INVALID_STATE" as const };
    }

    if (existing.reservedTransactionId) {
      await tx.walletTransaction.update({
        where: { id: existing.reservedTransactionId },
        data: {
          status: "REVERSED",
          description: `Withdrawal reservation settled (${methodLabel})`,
        },
      });
    }

    const completedTx = await tx.walletTransaction.create({
      data: {
        walletId: wallet.id,
        type: "DEBIT",
        status: "COMPLETED",
        amount: existing.amount,
        description: `Withdrawal payout completed (${methodLabel}) — Ref: ${ref}`,
        reference: `WDR-PAY-${existing.id}`,
        idempotencyKey: `withdrawal-complete:${existing.id}`,
      },
      select: { id: true },
    });

    await tx.withdrawalRequest.update({
      where: { id: existing.id },
      data: { completedTransactionId: completedTx.id },
    });

    await tx.notification.create({
      data: {
        userId: existing.userId,
        type: "WITHDRAWAL_COMPLETED",
        title: "Withdrawal payout completed",
        message: `Your withdrawal of ${existing.amount.toFixed(2)} USD (net ${existing.netAmount.toFixed(2)} USD) via ${methodLabel} has been paid. Reference: ${ref}.`,
        link: "/dashboard/wallet",
        eventKey: `withdrawal-status:${existing.id}:COMPLETED`,
      },
    });

    await tx.activityLog.create({
      data: {
        userId: existing.userId,
        actorUserId: params.adminUserId,
        eventType: "WITHDRAWAL_COMPLETED",
        description: `Completed withdrawal payout of ${existing.amount.toFixed(2)} USD (Ref: ${ref}).`,
        metadata: {
          withdrawalId: existing.id,
          paymentReference: ref,
        },
      },
    });

    return { kind: "SUCCESS" as const, status: "COMPLETED" as const };
  }

  // REJECT or FAIL -> release reserved funds back to wallet balance exactly once.
  if (existing.status !== "PENDING" && existing.status !== "PROCESSING") {
    return { kind: "INVALID_STATE" as const };
  }

  const targetStatus = params.action === "REJECT" ? "REJECTED" : "FAILED";
  const reason = params.rejectionReason?.trim() || "No reason provided.";

  const updated = await tx.withdrawalRequest.updateMany({
    where: {
      id: existing.id,
      status: { in: ["PENDING", "PROCESSING"] },
    },
    data: {
      status: targetStatus,
      rejectionReason: reason,
      reviewedById: params.adminUserId,
      reviewedAt: new Date(),
    },
  });

  if (updated.count !== 1) {
    return { kind: "INVALID_STATE" as const };
  }

  await tx.wallet.update({
    where: { userId: existing.userId },
    data: {
      balance: { increment: existing.amount },
    },
  });

  if (existing.reservedTransactionId) {
    await tx.walletTransaction.update({
      where: { id: existing.reservedTransactionId },
      data: {
        status: targetStatus === "FAILED" ? "FAILED" : "REVERSED",
        description:
          targetStatus === "FAILED"
            ? `Withdrawal payout failed (${methodLabel}): ${reason}`
            : `Withdrawal rejected (${methodLabel}): ${reason}`,
      },
    });
  }

  await tx.notification.create({
    data: {
      userId: existing.userId,
      type:
        targetStatus === "FAILED"
          ? "WITHDRAWAL_FAILED"
          : "WITHDRAWAL_REJECTED",
      title:
        targetStatus === "FAILED"
          ? "Withdrawal payout failed"
          : "Withdrawal request rejected",
      message:
        targetStatus === "FAILED"
          ? `Your withdrawal of ${existing.amount.toFixed(2)} USD failed (${reason}). Reserved funds have been returned to your wallet.`
          : `Your withdrawal request of ${existing.amount.toFixed(2)} USD was rejected (${reason}). Reserved funds have been returned to your wallet.`,
      link: "/dashboard/wallet",
      eventKey: `withdrawal-status:${existing.id}:${targetStatus}`,
    },
  });

  await tx.activityLog.create({
    data: {
      userId: existing.userId,
      actorUserId: params.adminUserId,
      eventType: `WITHDRAWAL_${targetStatus}`,
      description: `Withdrawal of ${existing.amount.toFixed(2)} USD marked ${targetStatus}: ${reason}`,
      metadata: {
        withdrawalId: existing.id,
        reason,
      },
    },
  });

  return { kind: "SUCCESS" as const, status: targetStatus };
}
