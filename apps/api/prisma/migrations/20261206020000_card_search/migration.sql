CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX "Card_customerName_trgm_idx" ON "Card" USING GIN ("customerName" gin_trgm_ops);
CREATE INDEX "Card_customerMobile_prefix_idx" ON "Card" ("customerMobile" text_pattern_ops);
CREATE INDEX "Card_createdAt_id_idx" ON "Card" ("createdAt" DESC, "id" ASC);
