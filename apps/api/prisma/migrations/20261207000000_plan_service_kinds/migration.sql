BEGIN;

CREATE TYPE "PlanServiceKind" AS ENUM ('FIXED', 'CHOICE');

ALTER TABLE "PlanService"
  ADD COLUMN "kind" "PlanServiceKind" NOT NULL DEFAULT 'FIXED',
  ADD CONSTRAINT "PlanService_choice_quantity_check" CHECK ("kind" <> 'CHOICE' OR "quantity" = 1);

COMMIT;
