-- CreateTable
CREATE TABLE "TaxBelkaCategory" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "categoryId" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TaxBelkaCategory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TaxBelkaCategory_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "TaxBelkaCategory_userId_idx" ON "TaxBelkaCategory"("userId");

-- CreateIndex
CREATE INDEX "TaxBelkaCategory_categoryId_idx" ON "TaxBelkaCategory"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "TaxBelkaCategory_userId_categoryId_key" ON "TaxBelkaCategory"("userId", "categoryId");
