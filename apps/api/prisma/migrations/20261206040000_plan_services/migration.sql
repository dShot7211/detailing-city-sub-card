BEGIN;

ALTER TABLE "Plan" ALTER COLUMN "benefits" SET DEFAULT ARRAY[]::TEXT[];

CREATE TABLE "Service" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "Service_name_case_insensitive_key" ON "Service" (lower("name"));

CREATE TABLE "PlanService" (
  "planId" TEXT NOT NULL,
  "serviceId" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL CHECK ("quantity" BETWEEN 1 AND 999),
  "position" INTEGER NOT NULL,
  CONSTRAINT "PlanService_pkey" PRIMARY KEY ("planId", "serviceId"),
  CONSTRAINT "PlanService_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "PlanService_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "PlanService_serviceId_idx" ON "PlanService" ("serviceId");

COMMIT;
