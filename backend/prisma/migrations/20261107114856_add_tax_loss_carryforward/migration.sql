-- CreateTable
CREATE TABLE "TaxLossCarryforward" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "originYear" INTEGER NOT NULL,
    "originalAmountPln" DECIMAL NOT NULL,
    "remainingAmountPln" DECIMAL NOT NULL,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "TaxLossCarryforward_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "TaxLossCarryforward_userId_idx" ON "TaxLossCarryforward"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "TaxLossCarryforward_userId_originYear_key" ON "TaxLossCarryforward"("userId", "originYear");
