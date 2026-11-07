-- CreateTable
CREATE TABLE "PositionTransfer" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "fromAccountId" INTEGER NOT NULL,
    "toAccountId" INTEGER NOT NULL,
    "instrumentId" INTEGER NOT NULL,
    "quantity" DECIMAL NOT NULL,
    "effectiveAt" DATETIME NOT NULL,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PositionTransfer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PositionTransfer_fromAccountId_fkey" FOREIGN KEY ("fromAccountId") REFERENCES "Account" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PositionTransfer_toAccountId_fkey" FOREIGN KEY ("toAccountId") REFERENCES "Account" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PositionTransfer_instrumentId_fkey" FOREIGN KEY ("instrumentId") REFERENCES "Instrument" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "PositionTransfer_fromAccountId_effectiveAt_idx" ON "PositionTransfer"("fromAccountId", "effectiveAt");

-- CreateIndex
CREATE INDEX "PositionTransfer_toAccountId_effectiveAt_idx" ON "PositionTransfer"("toAccountId", "effectiveAt");

-- CreateIndex
CREATE INDEX "PositionTransfer_userId_idx" ON "PositionTransfer"("userId");

-- CreateIndex
CREATE INDEX "PositionTransfer_instrumentId_idx" ON "PositionTransfer"("instrumentId");
