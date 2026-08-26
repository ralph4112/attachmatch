-- Move from per-application payments to a monthly subscription + one free trial per user.

-- AlterTable
ALTER TABLE "Application" DROP COLUMN "isPaid";

-- AlterTable
ALTER TABLE "Payment" DROP CONSTRAINT "Payment_applicationId_fkey",
DROP COLUMN "applicationId";

-- AlterTable
ALTER TABLE "User" ADD COLUMN "freeTrialUsedAt" TIMESTAMP(3),
ADD COLUMN "subscriptionExpiresAt" TIMESTAMP(3);
