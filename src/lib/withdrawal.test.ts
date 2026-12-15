import { describe, it, expect, vi, beforeEach } from "vitest";
import { Prisma } from "@prisma/client";
import {
  adminWithdrawalActionSchema,
  calculateWithdrawalAmounts,
  cancelWithdrawalInTx,
  createWithdrawalInTx,
  createWithdrawalSchema,
  maskDestinationDetails,
  reviewWithdrawalInTx,
} from "./withdrawal";

function createMockTx(overrides: Record<string, unknown> = {}) {
  return {
    walletTransaction: {
      findUnique: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: "wtx_1" }),
      update: vi.fn().mockResolvedValue({ id: "wtx_1" }),
    },
    wallet: {
      findUnique: vi.fn().mockResolvedValue({
        id: "wallet_1",
        currency: "USD",
        balance: new Prisma.Decimal("100.00"),
      }),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      update: vi.fn().mockResolvedValue({ id: "wallet_1" }),
    },
    withdrawalRequest: {
      create: vi.fn().mockResolvedValue({
        id: "wdr_1",
        amount: new Prisma.Decimal("50.00"),
        feeAmount: new Prisma.Decimal("1.00"),
        netAmount: new Prisma.Decimal("49.00"),
        currency: "USD",
        status: "PENDING",
        paymentMethod: "usdt_trc20",
        destinationDetails: "TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE",
        createdAt: new Date(),
      }),
      findUnique: vi.fn(),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      update: vi.fn().mockResolvedValue({ id: "wdr_1" }),
    },
    notification: {
      create: vi.fn().mockResolvedValue({ id: "notif_1" }),
    },
    activityLog: {
      create: vi.fn().mockResolvedValue({ id: "act_1" }),
    },
    ...overrides,
  } as unknown as Prisma.TransactionClient;
}

describe("Withdrawal schemas and helpers", () => {
  it("calculates PayPal 2% fee and net payout accurately", () => {
    const res = calculateWithdrawalAmounts("100.00", "paypal");
    expect(res.amount.toFixed(2)).toBe("100.00");
    expect(res.feeAmount.toFixed(2)).toBe("2.00");
    expect(res.netAmount.toFixed(2)).toBe("98.00");
  });

  it("calculates flat fees for bank transfer and USDT TRC-20", () => {
    const bank = calculateWithdrawalAmounts("50.00", "bank_transfer");
    expect(bank.feeAmount.toFixed(2)).toBe("2.00");
    expect(bank.netAmount.toFixed(2)).toBe("48.00");

    const usdt = calculateWithdrawalAmounts("50.00", "usdt_trc20");
    expect(usdt.feeAmount.toFixed(2)).toBe("1.00");
    expect(usdt.netAmount.toFixed(2)).toBe("49.00");
  });

  it("validates min/max withdrawal amounts and destination formats", () => {
    expect(
      createWithdrawalSchema.safeParse({
        amount: "5.00",
        paymentMethod: "paypal",
        destinationDetails: "user@example.com",
      }).success
    ).toBe(false);

    expect(
      createWithdrawalSchema.safeParse({
        amount: "6000.00",
        paymentMethod: "paypal",
        destinationDetails: "user@example.com",
      }).success
    ).toBe(false);

    expect(
      createWithdrawalSchema.safeParse({
        amount: "25.00",
        paymentMethod: "paypal",
        destinationDetails: "not-an-email",
      }).success
    ).toBe(false);

    expect(
      createWithdrawalSchema.safeParse({
        amount: "25.00",
        paymentMethod: "usdt_trc20",
        destinationDetails: "TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE",
      }).success
    ).toBe(true);
  });

  it("requires paymentReference for COMPLETE and rejectionReason for REJECT/FAIL", () => {
    expect(
      adminWithdrawalActionSchema.safeParse({
        withdrawalId: "wdr_1",
        action: "COMPLETE",
      }).success
    ).toBe(false);

    expect(
      adminWithdrawalActionSchema.safeParse({
        withdrawalId: "wdr_1",
        action: "COMPLETE",
        paymentReference: "PAY-12345",
      }).success
    ).toBe(true);

    expect(
      adminWithdrawalActionSchema.safeParse({
        withdrawalId: "wdr_1",
        action: "REJECT",
      }).success
    ).toBe(false);

    expect(
      adminWithdrawalActionSchema.safeParse({
        withdrawalId: "wdr_1",
        action: "FAIL",
        rejectionReason: "Invalid wallet address",
      }).success
    ).toBe(true);
  });

  it("masks sensitive destination details", () => {
    expect(maskDestinationDetails("paypal", "alice.smith@example.com")).toBe(
      "al******@example.com"
    );
    expect(
      maskDestinationDetails("usdt_trc20", "TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE")
    ).toBe("TQn9••••bLSE");
  });
});

describe("Withdrawal transactional business logic", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reserves funds atomically and records pending transaction + notification", async () => {
    const tx = createMockTx();
    const res = await createWithdrawalInTx(tx, {
      userId: "user_1",
      amount: "50.00",
      paymentMethod: "usdt_trc20",
      destinationDetails: "TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE",
      idempotencyKey: "idem-12345678",
    });

    expect(res.kind).toBe("SUCCESS");
    expect(tx.wallet.updateMany).toHaveBeenCalledWith({
      where: {
        id: "wallet_1",
        currency: "USD",
        balance: { gte: new Prisma.Decimal("50.00") },
      },
      data: {
        balance: { decrement: new Prisma.Decimal("50.00") },
      },
    });
    expect(tx.walletTransaction.create).toHaveBeenCalledTimes(1);
    expect(tx.withdrawalRequest.create).toHaveBeenCalledTimes(1);
    expect(tx.notification.create).toHaveBeenCalledTimes(1);
  });

  it("rejects withdrawal on insufficient balance or concurrent overspend", async () => {
    const tx = createMockTx();
    (tx.wallet.updateMany as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      count: 0,
    });

    const res = await createWithdrawalInTx(tx, {
      userId: "user_1",
      amount: "500.00",
      paymentMethod: "bank_transfer",
      destinationDetails: "John Doe Bank 1234567890",
      idempotencyKey: "idem-concurrent-1",
    });

    expect(res.kind).toBe("INSUFFICIENT_BALANCE");
    expect(tx.withdrawalRequest.create).not.toHaveBeenCalled();
    expect(tx.walletTransaction.create).not.toHaveBeenCalled();
  });

  it("prevents duplicate submissions via idempotency key", async () => {
    const tx = createMockTx();
    (
      tx.walletTransaction.findUnique as ReturnType<typeof vi.fn>
    ).mockResolvedValueOnce({ id: "existing_tx" });

    const res = await createWithdrawalInTx(tx, {
      userId: "user_1",
      amount: "25.00",
      paymentMethod: "paypal",
      destinationDetails: "user@example.com",
      idempotencyKey: "idem-duplicate-1",
    });

    expect(res.kind).toBe("DUPLICATE_REQUEST");
    expect(tx.wallet.updateMany).not.toHaveBeenCalled();
  });

  it("allows user to cancel PENDING request and refunds reserved funds once", async () => {
    const tx = createMockTx();
    (
      tx.withdrawalRequest.findUnique as ReturnType<typeof vi.fn>
    ).mockResolvedValueOnce({
      id: "wdr_1",
      userId: "user_1",
      amount: new Prisma.Decimal("30.00"),
      status: "PENDING",
      paymentMethod: "paypal",
      reservedTransactionId: "wtx_res_1",
    });

    const res = await cancelWithdrawalInTx(tx, {
      withdrawalId: "wdr_1",
      userId: "user_1",
    });

    expect(res.kind).toBe("SUCCESS");
    expect(tx.wallet.update).toHaveBeenCalledWith({
      where: { userId: "user_1" },
      data: { balance: { increment: new Prisma.Decimal("30.00") } },
    });
    expect(tx.walletTransaction.update).toHaveBeenCalledWith({
      where: { id: "wtx_res_1" },
      data: expect.objectContaining({ status: "REVERSED" }),
    });
  });

  it("blocks cancellation when request is already PROCESSING", async () => {
    const tx = createMockTx();
    (
      tx.withdrawalRequest.findUnique as ReturnType<typeof vi.fn>
    ).mockResolvedValueOnce({
      id: "wdr_1",
      userId: "user_1",
      amount: new Prisma.Decimal("30.00"),
      status: "PROCESSING",
      paymentMethod: "paypal",
      reservedTransactionId: "wtx_res_1",
    });

    const res = await cancelWithdrawalInTx(tx, {
      withdrawalId: "wdr_1",
      userId: "user_1",
    });

    expect(res.kind).toBe("CANNOT_CANCEL");
    expect(tx.wallet.update).not.toHaveBeenCalled();
  });

  it("completes payout with paymentReference and prevents duplicate completion", async () => {
    const tx = createMockTx();
    (
      tx.withdrawalRequest.findUnique as ReturnType<typeof vi.fn>
    ).mockResolvedValueOnce({
      id: "wdr_1",
      userId: "user_1",
      amount: new Prisma.Decimal("40.00"),
      netAmount: new Prisma.Decimal("39.00"),
      currency: "USD",
      status: "PROCESSING",
      paymentMethod: "usdt_trc20",
      reservedTransactionId: "wtx_res_1",
      completedTransactionId: null,
      reviewedAt: new Date(),
      user: { wallet: { id: "wallet_1", currency: "USD" } },
    });

    const res = await reviewWithdrawalInTx(tx, {
      withdrawalId: "wdr_1",
      adminUserId: "admin_1",
      action: "COMPLETE",
      paymentReference: "TXN-ABC-123",
    });

    expect(res.kind).toBe("SUCCESS");
    expect(tx.walletTransaction.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        type: "DEBIT",
        status: "COMPLETED",
        idempotencyKey: "withdrawal-complete:wdr_1",
      }),
      select: { id: true },
    });

    // Duplicate completion attempt
    (
      tx.withdrawalRequest.findUnique as ReturnType<typeof vi.fn>
    ).mockResolvedValueOnce({
      id: "wdr_1",
      userId: "user_1",
      amount: new Prisma.Decimal("40.00"),
      netAmount: new Prisma.Decimal("39.00"),
      currency: "USD",
      status: "COMPLETED",
      paymentMethod: "usdt_trc20",
      reservedTransactionId: "wtx_res_1",
      completedTransactionId: "wtx_comp_1",
      reviewedAt: new Date(),
      user: { wallet: { id: "wallet_1", currency: "USD" } },
    });

    const dup = await reviewWithdrawalInTx(tx, {
      withdrawalId: "wdr_1",
      adminUserId: "admin_1",
      action: "COMPLETE",
      paymentReference: "TXN-ABC-123",
    });

    expect(dup.kind).toBe("INVALID_STATE");
  });

  it("releases reserved funds exactly once when admin rejects or marks payout failed", async () => {
    const tx = createMockTx();
    (
      tx.withdrawalRequest.findUnique as ReturnType<typeof vi.fn>
    ).mockResolvedValueOnce({
      id: "wdr_2",
      userId: "user_1",
      amount: new Prisma.Decimal("25.00"),
      netAmount: new Prisma.Decimal("23.00"),
      currency: "USD",
      status: "PROCESSING",
      paymentMethod: "bank_transfer",
      reservedTransactionId: "wtx_res_2",
      completedTransactionId: null,
      reviewedAt: new Date(),
      user: { wallet: { id: "wallet_1", currency: "USD" } },
    });

    const failRes = await reviewWithdrawalInTx(tx, {
      withdrawalId: "wdr_2",
      adminUserId: "admin_1",
      action: "FAIL",
      rejectionReason: "Bank transfer bounced",
    });

    expect(failRes.kind).toBe("SUCCESS");
    expect(tx.wallet.update).toHaveBeenCalledWith({
      where: { userId: "user_1" },
      data: { balance: { increment: new Prisma.Decimal("25.00") } },
    });
    expect(tx.walletTransaction.update).toHaveBeenCalledWith({
      where: { id: "wtx_res_2" },
      data: expect.objectContaining({ status: "FAILED" }),
    });
  });
});
