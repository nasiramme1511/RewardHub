-- CreateEnum
CREATE TYPE "WithdrawalStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'REJECTED', 'FAILED', 'CANCELLED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'WITHDRAWAL_SUBMITTED';
ALTER TYPE "NotificationType" ADD VALUE 'WITHDRAWAL_APPROVED';
ALTER TYPE "NotificationType" ADD VALUE 'WITHDRAWAL_REJECTED';
ALTER TYPE "NotificationType" ADD VALUE 'WITHDRAWAL_COMPLETED';
ALTER TYPE "NotificationType" ADD VALUE 'WITHDRAWAL_FAILED';
ALTER TYPE "NotificationType" ADD VALUE 'WITHDRAWAL_CANCELLED';

-- AlterTable
ALTER TABLE "PlatformSetting" ADD COLUMN     "withdrawalFeePercentage" DECIMAL(5,2) NOT NULL DEFAULT 0.00,
ADD COLUMN     "withdrawalMaximumAmount" DECIMAL(18,2) NOT NULL DEFAULT 10000.00,
ADD COLUMN     "withdrawalMinimumAmount" DECIMAL(18,2) NOT NULL DEFAULT 10.00,
ADD COLUMN     "withdrawalsEnabled" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "WithdrawalRequest" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "feeAmount" DECIMAL(18,2) NOT NULL,
    "netAmount" DECIMAL(18,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "status" "WithdrawalStatus" NOT NULL DEFAULT 'PENDING',
    "paymentMethod" TEXT NOT NULL,
    "destinationDetails" TEXT NOT NULL,
    "paymentReference" TEXT,
    "rejectionReason" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "reservedTransactionId" TEXT,
    "completedTransactionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WithdrawalRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WithdrawalRequest_paymentReference_key" ON "WithdrawalRequest"("paymentReference");

-- CreateIndex
CREATE UNIQUE INDEX "WithdrawalRequest_reservedTransactionId_key" ON "WithdrawalRequest"("reservedTransactionId");

-- CreateIndex
CREATE UNIQUE INDEX "WithdrawalRequest_completedTransactionId_key" ON "WithdrawalRequest"("completedTransactionId");

-- CreateIndex
CREATE INDEX "WithdrawalRequest_userId_status_idx" ON "WithdrawalRequest"("userId", "status");

-- CreateIndex
CREATE INDEX "WithdrawalRequest_status_createdAt_idx" ON "WithdrawalRequest"("status", "createdAt");

-- CreateIndex
CREATE INDEX "WithdrawalRequest_reservedTransactionId_idx" ON "WithdrawalRequest"("reservedTransactionId");

-- CreateIndex
CREATE INDEX "WithdrawalRequest_completedTransactionId_idx" ON "WithdrawalRequest"("completedTransactionId");

-- AddForeignKey
ALTER TABLE "WithdrawalRequest" ADD CONSTRAINT "WithdrawalRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WithdrawalRequest" ADD CONSTRAINT "WithdrawalRequest_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
