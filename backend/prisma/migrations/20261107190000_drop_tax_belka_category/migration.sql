-- Drop Belka category mapping (FR-027 lean removed).
DELETE FROM "TaxChecklistItem" WHERE "itemKey" = 'review_belka';
DROP TABLE IF EXISTS "TaxBelkaCategory";
