CREATE TYPE "Role" AS ENUM ('SUPER_ADMIN', 'ADMIN');

CREATE TABLE "User" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL,
  "mobile" TEXT NOT NULL,
  "passwordHash" TEXT NOT NULL,
  "role" "Role" NOT NULL,
  "passwordVersion" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE UNIQUE INDEX "User_mobile_key" ON "User"("mobile");

CREATE TABLE "Card" (
  "id" TEXT PRIMARY KEY,
  "customerName" TEXT NOT NULL,
  "customerMobile" TEXT NOT NULL,
  "vehicle" TEXT NOT NULL,
  "plan" TEXT NOT NULL,
  "startsOn" DATE NOT NULL,
  "endsOn" DATE NOT NULL,
  "cancelledAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Card_date_order" CHECK ("endsOn" >= "startsOn")
);
