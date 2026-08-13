# Prisma Court Seed Restoration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restore the sport type, venue, court, operating hours, sample test user, and review seed records that the RBAC rewrite removed, through a dedicated `prisma/court-seed.ts` script.

**Architecture:** New standalone TypeScript script that mirrors the MariaDB adapter and `PrismaClient` pattern from `prisma/seed.ts:1-22`, opens one transaction with `{ timeout: 30000 }`, and upserts each catalog record by a stable natural key. The RBAC seed remains untouched; this script is invoked separately with `npx tsx prisma/court-seed.ts` after `npx prisma db seed`.

**Tech Stack:** TypeScript 5, Node.js/tsx, Prisma 7.8, `@prisma/adapter-mariadb` 7.8, MariaDB, ESLint

## Global Constraints

- Create only `prisma/court-seed.ts`.
- Do not modify `prisma/seed.ts`, `prisma.config.ts`, `prisma/schema.prisma`, `lib/auth/permissions-seed.ts`, generated Prisma files, or any migration.
- Reuse the DB environment validation block from `prisma/seed.ts:6-22` so missing env vars still throw `Missing required env vars: ...`.
- Open the seed work in one `prisma.$transaction(async (tx) => { ... }, { timeout: 30000 })`.
- Disconnect `prisma` in `finally` and log a final summary of seeded counts.
- Each catalog insert must be idempotent: a second run produces no duplicates and no errors.
- The user runs the script manually with `npx tsx prisma/court-seed.ts`; the assistant does not invoke it on the user's behalf.

## File Structure

- Create: `prisma/court-seed.ts` — standalone seed script with adapter setup, transaction, and catalog upserts.
- Reference: `prisma/seed.ts:1-22` — adapter and client initialization pattern.
- Reference: `prisma/schema.prisma:18-124` — model definitions for the seeded tables.
- No other files change.

---

### Task 1: Create the catalog seed script

**Files:**
- Create: `prisma/court-seed.ts`
- Test: no standalone test file; verification is the user's manual `npx tsx prisma/court-seed.ts` run twice against the development database

**Interfaces:**
- Consumes: environment variables `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`; existing `prisma/generated/prisma/client` types.
- Produces: one `prisma.court-seed.ts` script whose top-level `main()` returns a `Promise<void>` and exits 0 on success.

- [ ] **Step 1: Create the new file with the adapter and client setup**

Create `prisma/court-seed.ts` with this exact content:

```ts
import 'dotenv/config';
import { PrismaClient, Prisma } from '../prisma/generated/prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

const host = process.env.DB_HOST;
const port = process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : undefined;
const user = process.env.DB_USER;
const password = process.env.DB_PASSWORD;
const database = process.env.DB_NAME;

const missing: string[] = [];
if (!host) missing.push('DB_HOST');
if (!process.env.DB_PORT) missing.push('DB_PORT');
if (!user) missing.push('DB_USER');
if (!password) missing.push('DB_PASSWORD');
if (!database) missing.push('DB_NAME');

if (missing.length > 0) throw new Error(`Missing required env vars: ${missing.join(', ')}`);

const adapter = new PrismaMariaDb({ host, port, user, password, database, connectionLimit: 5 });
const prisma = new PrismaClient({ adapter });

type SportTypeDef = { key: string; name: string; description: string };
type VenueDef = { key: string; name: string; address: string; location: string; coordinates: { lat: number; lng: number } };
type CourtDef = {
  key: string;
  venueKey: string;
  sportTypeKey: string;
  name: string;
  description: string;
  pricePerHour: number;
  location: string;
  images: string[];
  amenities: string[];
  rules: string[];
};
type OperatingHoursDef = { courtKey: string; dayOfWeek: number; openTime: string; closeTime: string; closed: boolean };
type ReviewDef = { courtKey: string; rating: number; comment: string };

const SPORT_TYPES: SportTypeDef[] = [
  { key: 'basketball', name: 'Basketball', description: 'Indoor basketball court with hardwood flooring' },
  { key: 'tennis', name: 'Tennis', description: 'Professional tennis court with acrylic surface' },
  { key: 'volleyball', name: 'Volleyball', description: 'Indoor volleyball court with regulation net' },
  { key: 'badminton', name: 'Badminton', description: 'Badminton court with proper lighting' },
];

const VENUES: VenueDef[] = [
  { key: 'downtown', name: 'Downtown Sports Complex', address: '123 Main St, Quezon City', location: 'Metro Manila', coordinates: { lat: 14.5995, lng: 120.9842 } },
  { key: 'community', name: 'Community Sports Center', address: '456 Oak Ave, Makati', location: 'Metro Manila', coordinates: { lat: 14.5547, lng: 121.0244 } },
];

const COURTS: CourtDef[] = [
  { key: 'c1', venueKey: 'downtown', sportTypeKey: 'basketball', name: 'Court 1 - Main', description: 'Championship-size basketball court', pricePerHour: 500, location: 'Building A, Floor 1', images: ['https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=800'], amenities: ['Locker', 'Shower', 'Water Station'], rules: ['No food on court', 'Clean footwear only'] },
  { key: 'c2', venueKey: 'downtown', sportTypeKey: 'basketball', name: 'Court 2 - Standard', description: 'Standard basketball court', pricePerHour: 400, location: 'Building A, Floor 2', images: ['https://images.unsplash.com/photo-1547347298-4074fc3086f0?w=800'], amenities: ['Water Station'], rules: ['No food on court'] },
  { key: 'c3', venueKey: 'downtown', sportTypeKey: 'tennis', name: 'Court 3 - Championship', description: 'ITF-standard tennis court', pricePerHour: 600, location: 'Building B, Floor 1', images: ['https://images.unsplash.com/photo-1554068865-24cecd4e34b8?w=800'], amenities: ['Ball machine', 'Viewer seating', 'Pro shop'], rules: ['Proper tennis attire required'] },
  { key: 'c4', venueKey: 'community', sportTypeKey: 'tennis', name: 'Court 4 - Practice', description: 'Practice tennis court', pricePerHour: 350, location: 'Main Hall', images: ['https://images.unsplash.com/photo-1546519638-68e109498ffc?w=800'], amenities: ['Ball machine'], rules: ['Booking required'] },
  { key: 'c5', venueKey: 'downtown', sportTypeKey: 'volleyball', name: 'Court 5 - Beach', description: 'Beach volleyball court', pricePerHour: 450, location: 'Outdoor Area', images: ['https://images.unsplash.com/photo-1612872087720-bb8766a5ecf9?w=800'], amenities: ['Sand area', 'Seating'], rules: ['No outside food'] },
  { key: 'c6', venueKey: 'community', sportTypeKey: 'badminton', name: 'Court 6 - Indoor', description: 'Indoor badminton court', pricePerHour: 300, location: 'Sports Hall B', images: ['https://images.unsplash.com/photo-1536076496542-a9b89e8e8de2?w=800'], amenities: ['AC', 'Proper lighting'], rules: ['Non-marking shoes only'] },
];

const OPERATING_HOURS: OperatingHoursDef[] = COURTS.flatMap((court) => [
  { courtKey: court.key, dayOfWeek: 0, openTime: '08:00', closeTime: '20:00', closed: true },
  { courtKey: court.key, dayOfWeek: 1, openTime: '06:00', closeTime: '22:00', closed: false },
  { courtKey: court.key, dayOfWeek: 2, openTime: '06:00', closeTime: '22:00', closed: false },
  { courtKey: court.key, dayOfWeek: 3, openTime: '06:00', closeTime: '22:00', closed: false },
  { courtKey: court.key, dayOfWeek: 4, openTime: '06:00', closeTime: '22:00', closed: false },
  { courtKey: court.key, dayOfWeek: 5, openTime: '06:00', closeTime: '22:00', closed: false },
  { courtKey: court.key, dayOfWeek: 6, openTime: '06:00', closeTime: '22:00', closed: false },
]);

const REVIEWS: ReviewDef[] = [
  { courtKey: 'c1', rating: 4.5, comment: 'Championship-size court with great lighting and clean facilities.' },
  { courtKey: 'c1', rating: 5.0, comment: 'Amazing experience! The court was well-maintained.' },
  { courtKey: 'c2', rating: 4.0, comment: 'Good court for the price. A bit crowded on weekends.' },
  { courtKey: 'c3', rating: 4.8, comment: 'Professional-grade tennis court. Loved the acrylic surface!' },
  { courtKey: 'c4', rating: 4.2, comment: 'Great practice court. Ball machine is a nice touch.' },
];

async function upsertSportType(tx: Prisma.TransactionClient, def: SportTypeDef) {
  return tx.sportType.upsert({
    where: { name: def.name },
    update: { description: def.description },
    create: { name: def.name, description: def.description },
  });
}

async function upsertVenue(tx: Prisma.TransactionClient, def: VenueDef) {
  const existing = await tx.venue.findFirst({ where: { name: def.name, address: def.address } });
  if (existing) {
    return tx.venue.update({
      where: { id: existing.id },
      data: { location: def.location, coordinates: def.coordinates },
    });
  }
  return tx.venue.create({
    data: {
      name: def.name,
      address: def.address,
      location: def.location,
      coordinates: def.coordinates,
    },
  });
}

async function upsertCourt(tx: Prisma.TransactionClient, def: CourtDef, venueId: number, sportTypeId: number) {
  const existing = await tx.court.findFirst({ where: { name: def.name, venueId } });
  const data = {
    venueId,
    sportTypeId,
    name: def.name,
    description: def.description,
    pricePerHour: def.pricePerHour,
    location: def.location,
    images: def.images,
    amenities: def.amenities,
    rules: def.rules,
  };
  if (existing) {
    return tx.court.update({ where: { id: existing.id }, data });
  }
  return tx.court.create({ data });
}

async function upsertOperatingHour(tx: Prisma.TransactionClient, courtId: number, def: OperatingHoursDef) {
  return tx.operatingHours.upsert({
    where: { courtId_dayOfWeek: { courtId, dayOfWeek: def.dayOfWeek } },
    update: {
      openTime: new Date(`1970-01-01T${def.openTime}:00`),
      closeTime: new Date(`1970-01-01T${def.closeTime}:00`),
      closed: def.closed,
    },
    create: {
      courtId,
      dayOfWeek: def.dayOfWeek,
      openTime: new Date(`1970-01-01T${def.openTime}:00`),
      closeTime: new Date(`1970-01-01T${def.closeTime}:00`),
      closed: def.closed,
    },
  });
}

async function ensureTestUser(tx: Prisma.TransactionClient) {
  const existing = await tx.user.findUnique({ where: { id: 'user-1' } });
  if (existing) return existing;
  return tx.user.create({
    data: {
      id: 'user-1',
      email: 'test@example.com',
      name: 'Test User',
    },
  });
}

async function upsertReview(tx: Prisma.TransactionClient, def: ReviewDef, courtId: number, userId: string) {
  const existing = await tx.review.findFirst({ where: { courtId, userId, comment: def.comment } });
  if (existing) {
    return tx.review.update({ where: { id: existing.id }, data: { rating: def.rating } });
  }
  return tx.review.create({ data: { courtId, userId, rating: def.rating, comment: def.comment } });
}

async function main() {
  const result = await prisma.$transaction(
    async (tx) => {
      const sportTypeByKey = new Map<string, number>();
      for (const def of SPORT_TYPES) {
        const record = await upsertSportType(tx, def);
        sportTypeByKey.set(def.key, record.id);
      }

      const venueByKey = new Map<string, number>();
      for (const def of VENUES) {
        const record = await upsertVenue(tx, def);
        venueByKey.set(def.key, record.id);
      }

      const courtIdByKey = new Map<string, number>();
      for (const def of COURTS) {
        const venueId = venueByKey.get(def.venueKey);
        const sportTypeId = sportTypeByKey.get(def.sportTypeKey);
        if (!venueId) throw new Error(`Venue not found: ${def.venueKey}`);
        if (!sportTypeId) throw new Error(`Sport type not found: ${def.sportTypeKey}`);
        const record = await upsertCourt(tx, def, venueId, sportTypeId);
        courtIdByKey.set(def.key, record.id);
      }

      let operatingHoursCount = 0;
      for (const def of OPERATING_HOURS) {
        const courtId = courtIdByKey.get(def.courtKey);
        if (!courtId) throw new Error(`Court not found: ${def.courtKey}`);
        await upsertOperatingHour(tx, courtId, def);
        operatingHoursCount++;
      }

      const testUser = await ensureTestUser(tx);

      let reviewCount = 0;
      for (const def of REVIEWS) {
        const courtId = courtIdByKey.get(def.courtKey);
        if (!courtId) throw new Error(`Court not found: ${def.courtKey}`);
        await upsertReview(tx, def, courtId, testUser.id);
        reviewCount++;
      }

      return { operatingHoursCount, reviewCount };
    },
    { timeout: 30000 }
  );

  console.log(
    `Catalog seed completed: ${SPORT_TYPES.length} sport types, ${VENUES.length} venues, ${COURTS.length} courts, ${result.operatingHoursCount} operating hours, ${result.reviewCount} reviews, 1 test user.`
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
```

This file is the entire deliverable; no other files change.

- [ ] **Step 2: Run focused lint and type checks**

Run:

```bash
npx eslint prisma/court-seed.ts
npx tsc --noEmit prisma/court-seed.ts
```

Expected: both commands exit with code `0`. If `npx tsc --noEmit prisma/court-seed.ts` is rejected because the project requires a full project mode, run `npx tsc --noEmit` and confirm no new errors are introduced by `prisma/court-seed.ts` beyond the pre-existing unrelated failures already on the branch.

- [ ] **Step 3: Verify the script can be required without side effects**

Run:

```bash
node -e "require('fs').readFileSync('prisma/court-seed.ts','utf8')"
```

Expected: exit code `0` with no output. This proves the file exists and is readable without invoking Prisma.

- [ ] **Step 4: Hand off database verification to the user**

Report that the static checks passed and ask the user to run:

```bash
npx prisma db seed
npx tsx prisma/court-seed.ts
npx tsx prisma/court-seed.ts
```

Expected manual results:
- `npx prisma db seed` continues to complete the RBAC seed without errors.
- The first `npx tsx prisma/court-seed.ts` run completes with code `0`, prints `Catalog seed completed: 4 sport types, 2 venues, 6 courts, 42 operating hours, 5 reviews, 1 test user.`, and populates the catalog tables.
- The second `npx tsx prisma/court-seed.ts` run completes with code `0` and produces the same summary, with no duplicate records (sport types, venues, courts, operating hours, and reviews remain at the same counts).

Do not invoke these database commands on the user's behalf.

- [ ] **Step 5: Commit the new seed script**

Run:

```bash
git add prisma/court-seed.ts
git commit -m "feat(prisma-seed): restore catalog seed" -m "Co-Authored-By: Claude <noreply@anthropic.com>"
```

Expected: one focused commit adding only `prisma/court-seed.ts`. No other files in the worktree change.
