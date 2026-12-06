CREATE TABLE "Plan" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL,
  "durationMonths" INTEGER NOT NULL CHECK ("durationMonths" IN (3, 6, 12)),
  "pricePaise" INTEGER NOT NULL CHECK ("pricePaise" >= 0),
  "benefits" TEXT[] NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);

ALTER TABLE "Card" ADD COLUMN "planId" TEXT;
ALTER TABLE "Card" ADD CONSTRAINT "Card_planId_fkey"
  FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "Card_planId_idx" ON "Card"("planId");
