-- CreateTable
CREATE TABLE "MetalPosition" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "accountId" INTEGER NOT NULL,
    "metal" TEXT NOT NULL,
    "form" TEXT NOT NULL,
    "quantity" DECIMAL NOT NULL,
    "unitMassGrams" DECIMAL NOT NULL,
    "purity" DECIMAL NOT NULL,
    "purchasedAt" DATETIME NOT NULL,
    "unitCost" DECIMAL NOT NULL,
    "costCurrency" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "MetalPosition_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "MetalPosition_accountId_idx" ON "MetalPosition"("accountId");

-- CreateIndex
CREATE INDEX "MetalPosition_accountId_metal_idx" ON "MetalPosition"("accountId", "metal");
