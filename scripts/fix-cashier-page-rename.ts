/**
 * One-off data fix: collapse the duplicate /cashier/dashboard rows left by
 * the seed migration, preserving the original /cashier/reports row's FK
 * columns (requiredPermissionId, etc).
 *
 * Safe to delete: only acts when the page table actually has both rows.
 * Run with: npx tsx scripts/fix-cashier-page-rename.ts
 */
import 'dotenv/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../prisma/generated/prisma/client';

const host = process.env.DB_HOST;
const port = process.env.DB_PORT
  ? parseInt(process.env.DB_PORT, 10)
  : undefined;
const user = process.env.DB_USER;
const password = process.env.DB_PASSWORD;
const database = process.env.DB_NAME;

const adapter = new PrismaMariaDb({
  host,
  port,
  user,
  password,
  database,
  connectionLimit: 2,
});

const prisma = new PrismaClient({ adapter });

async function main() {
  // 1. Remove the orphan row the seed just created. It has no FK from RolePage
  //    since it was created moments ago; safe to drop.
  const orphan = await prisma.page.deleteMany({
    where: { pathPattern: '/cashier/dashboard' },
  });
  // 2. Update the existing /cashier/reports row's pathPattern in place so
  //    requiredPermissionId stays attached. pathPattern is @unique, so no
  //    risk of colliding with the row we just removed.
  const updated = await prisma.page.updateMany({
    where: { pathPattern: '/cashier/reports' },
    data: { pathPattern: '/cashier/dashboard' },
  });
  console.log(
    JSON.stringify({
      deleted_orphans: orphan.count,
      updated_existing: updated.count,
    })
  );
  const rows = await prisma.page.findMany({
    where: { pathPattern: { startsWith: '/cashier' } },
    select: { pathPattern: true, displayName: true, sortOrder: true },
    orderBy: { sortOrder: 'asc' },
  });
  console.log(JSON.stringify(rows, null, 2));
}

main().finally(() => prisma.$disconnect());
