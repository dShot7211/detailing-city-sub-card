BEGIN;

ALTER TABLE "Card"
  ADD COLUMN "serviceSnapshot" JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN "choiceServiceId" TEXT,
  ADD COLUMN "usageVersion" INTEGER NOT NULL DEFAULT 0;

UPDATE "Card" AS card
SET "serviceSnapshot" = snapshot.entries
FROM (
  SELECT ps."planId", jsonb_agg(jsonb_build_object(
    'serviceId', ps."serviceId", 'name', s."name", 'kind', ps."kind",
    'quantity', ps."quantity", 'used', 0
  ) ORDER BY ps."position") AS entries
  FROM "PlanService" ps JOIN "Service" s ON s."id" = ps."serviceId"
  GROUP BY ps."planId"
) AS snapshot
WHERE card."planId" = snapshot."planId";

COMMIT;
