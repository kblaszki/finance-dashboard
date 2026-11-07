-- CreateTable
CREATE TABLE "TaxChecklistItem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "taxYear" INTEGER NOT NULL,
    "itemKey" TEXT NOT NULL,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TaxChecklistItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "TaxChecklistItem_userId_taxYear_idx" ON "TaxChecklistItem"("userId", "taxYear");

-- CreateIndex
CREATE UNIQUE INDEX "TaxChecklistItem_userId_taxYear_itemKey_key" ON "TaxChecklistItem"("userId", "taxYear", "itemKey");
