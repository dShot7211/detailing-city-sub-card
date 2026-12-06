import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('Set DATABASE_URL before starting the API or seeding accounts.');

export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
  omit: { card: { vehicle: true, legacyDuplicateMobile: true } },
});
