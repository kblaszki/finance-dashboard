-- CreateTable
CREATE TABLE "SharedPerson" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SharedPerson_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SharedPool" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "shareMode" TEXT NOT NULL DEFAULT 'EQUAL',
    "ownerWeight" INTEGER NOT NULL DEFAULT 1,
    "startsOn" DATETIME,
    "endsOn" DATETIME,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SharedPool_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SharedPoolMember" (
    "poolId" INTEGER NOT NULL,
    "personId" INTEGER NOT NULL,
    "weight" INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT "SharedPoolMember_poolId_fkey" FOREIGN KEY ("poolId") REFERENCES "SharedPool" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SharedPoolMember_personId_fkey" FOREIGN KEY ("personId") REFERENCES "SharedPerson" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    PRIMARY KEY ("poolId", "personId")
);

-- CreateTable
CREATE TABLE "SharedPoolRule" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "poolId" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "refId" INTEGER NOT NULL,
    "categoryId" INTEGER,
    "tagId" INTEGER,
    CONSTRAINT "SharedPoolRule_poolId_fkey" FOREIGN KEY ("poolId") REFERENCES "SharedPool" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SharedPoolRule_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SharedPoolRule_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SharedPoolTxOverride" (
    "poolId" INTEGER NOT NULL,
    "cashTransactionId" INTEGER NOT NULL,
    "excluded" BOOLEAN NOT NULL DEFAULT false,
    "amountMinor" INTEGER,
    CONSTRAINT "SharedPoolTxOverride_poolId_fkey" FOREIGN KEY ("poolId") REFERENCES "SharedPool" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SharedPoolTxOverride_cashTransactionId_fkey" FOREIGN KEY ("cashTransactionId") REFERENCES "CashTransaction" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    PRIMARY KEY ("poolId", "cashTransactionId")
);

-- CreateTable
CREATE TABLE "SharedContribution" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "poolId" INTEGER NOT NULL,
    "personId" INTEGER,
    "amount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "occurredAt" DATETIME NOT NULL,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SharedContribution_poolId_fkey" FOREIGN KEY ("poolId") REFERENCES "SharedPool" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SharedContribution_personId_fkey" FOREIGN KEY ("personId") REFERENCES "SharedPerson" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "SharedPerson_userId_idx" ON "SharedPerson"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "SharedPerson_userId_nameKey_key" ON "SharedPerson"("userId", "nameKey");

-- CreateIndex
CREATE INDEX "SharedPool_userId_idx" ON "SharedPool"("userId");

-- CreateIndex
CREATE INDEX "SharedPoolMember_personId_idx" ON "SharedPoolMember"("personId");

-- CreateIndex
CREATE INDEX "SharedPoolRule_categoryId_idx" ON "SharedPoolRule"("categoryId");

-- CreateIndex
CREATE INDEX "SharedPoolRule_tagId_idx" ON "SharedPoolRule"("tagId");

-- CreateIndex
CREATE UNIQUE INDEX "SharedPoolRule_poolId_kind_refId_key" ON "SharedPoolRule"("poolId", "kind", "refId");

-- CreateIndex
CREATE INDEX "SharedPoolTxOverride_cashTransactionId_idx" ON "SharedPoolTxOverride"("cashTransactionId");

-- CreateIndex
CREATE INDEX "SharedContribution_poolId_occurredAt_idx" ON "SharedContribution"("poolId", "occurredAt");

-- CreateIndex
CREATE INDEX "SharedContribution_personId_idx" ON "SharedContribution"("personId");
