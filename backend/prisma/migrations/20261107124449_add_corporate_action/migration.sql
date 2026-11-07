-- CreateTable
CREATE TABLE "CorporateAction" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "accountId" INTEGER NOT NULL,
    "instrumentId" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "effectiveAt" DATETIME NOT NULL,
    "ratioNum" INTEGER,
    "ratioDen" INTEGER,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CorporateAction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CorporateAction_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "CorporateAction_instrumentId_fkey" FOREIGN KEY ("instrumentId") REFERENCES "Instrument" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "CorporateAction_accountId_effectiveAt_idx" ON "CorporateAction"("accountId", "effectiveAt");

-- CreateIndex
CREATE INDEX "CorporateAction_userId_idx" ON "CorporateAction"("userId");

-- CreateIndex
CREATE INDEX "CorporateAction_instrumentId_idx" ON "CorporateAction"("instrumentId");
