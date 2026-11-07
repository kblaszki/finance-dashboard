-- AlterTable
ALTER TABLE "CashTransaction" ADD COLUMN "sourceCountry" TEXT;

-- CreateIndex
CREATE INDEX "CashTransaction_accountId_sourceCountry_idx" ON "CashTransaction"("accountId", "sourceCountry");
