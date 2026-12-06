BEGIN;

CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "Card"
  ALTER COLUMN "vehicle" DROP NOT NULL,
  ADD COLUMN "legacyDuplicateMobile" TEXT;

-- Existing duplicate cards share a legacy key for their original mobile only.
UPDATE "Card"
SET "legacyDuplicateMobile" = "customerMobile"
WHERE "customerMobile" IN (
  SELECT "customerMobile"
  FROM "Card"
  GROUP BY "customerMobile"
  HAVING COUNT(*) > 1
);

-- Every other card uses its own ID as the key, so a matching mobile conflicts.
ALTER TABLE "Card" ADD CONSTRAINT "Card_customerMobile_no_duplicates"
  EXCLUDE USING gist (
    "customerMobile" WITH =,
    (CASE WHEN "customerMobile" = "legacyDuplicateMobile" THEN '' ELSE "id" END) WITH <>
  );

COMMIT;
