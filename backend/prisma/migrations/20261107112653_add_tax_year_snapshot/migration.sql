-- CreateTable
CREATE TABLE "TaxYearSnapshot" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "taxYear" INTEGER NOT NULL,
    "reportType" TEXT NOT NULL,
    "rulesetVersion" TEXT NOT NULL,
    "inputsHash" TEXT NOT NULL,
    "payload" TEXT NOT NULL,
    "frozenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "TaxYearSnapshot_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "TaxYearSnapshot_userId_taxYear_idx" ON "TaxYearSnapshot"("userId", "taxYear");

-- CreateIndex
CREATE UNIQUE INDEX "TaxYearSnapshot_userId_taxYear_reportType_key" ON "TaxYearSnapshot"("userId", "taxYear", "reportType");
