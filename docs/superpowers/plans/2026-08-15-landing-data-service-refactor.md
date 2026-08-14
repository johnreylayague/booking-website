# Landing Page Data/Service Refactor Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor `app/(public)/page.tsx` so data fetching goes through `data/` (raw Prisma → DTO) and presentation logic goes through `services/`, leaving the page as a thin async server component.

**Architecture:**
- **`data/landing-dto.ts`** — pure Prisma queries returning typed DTOs (`LandingStatsDTO`, `LandingCourtsPageDTO`).
- **`services/landing-service.ts`** — orchestrates the two DTOs and applies icon resolution via `getStatIcon()`. Returns a single `LandingPageData` payload.
- **`app/(public)/page.tsx`** — thin consumer. Calls `getLandingPageData()`, maps `LANDING_STAT_ITEMS` to render-ready tiles, returns JSX.

**Tech Stack:** Next.js 16 (App Router), TypeScript, Prisma, lucide-react, existing `lib/queries/errors.ts::withErrorHandling`.

**Spec:** No external spec — derived from current code at `app/(public)/page.tsx:1-79` and conventions in `docs/workflow/06-backend-conventions.md` (data → services → actions layering).

## Global Constraints

- Page is **read-only** — no `actions/` layer needed. Mutations on this surface do not exist today.
- `data/` files are Prisma queries returning typed DTOs. Mirror the shape of `data/court-dto.ts`, `data/booking-dto.ts`.
- `services/` files orchestrate DTOs, compose shapes, apply presentation logic. Mirror `services/booking-service.ts` and `services/report-service.ts`.
- The page is an **async server component** — keep `await Promise.all([...])` for parallel fetches.
- Reuse `withErrorHandling` from `@/lib/queries/errors` exactly as the current page does.
- Reuse `LANDING_STAT_ITEMS` from `@/constants/landing-stats` and `getStatIcon` from `@/constants/stat-icons` — do not duplicate them.
- After refactor, `lib/queries/court.ts::getCourts` and `lib/queries/stats.ts::getStats` are **unused** — keep them (other callers may exist; verified below).

---

## Pre-flight: confirm `lib/queries/court.ts` and `lib/queries/stats.ts` callers

Before deleting these files, run:

```bash
cd "D:/Github/booking-website/.claude/worktrees/refactor-customer"
grep -rn "from '@/lib/queries/court'" --include="*.ts" --include="*.tsx" .
grep -rn "from '@/lib/queries/stats'" --include="*.ts" --include="*.tsx" .
```

If only `app/(public)/page.tsx` imports them, the files can be deleted in Task 3. Otherwise leave them.

---

### Task 1: Create `data/landing-dto.ts` with raw Prisma → DTO queries

**Files:**
- Create: `data/landing-dto.ts`
- Test: none (DTO files in this codebase don't have unit tests; verified at runtime via the page)

**Interfaces:**
- Consumes: `@/lib/prisma` (existing `prisma` singleton)
- Produces:
  - `LandingStatsDTO` interface — `{ courtCount: number; venueCount: number; sportCount: number; avgRating: string }`
  - `LandingCourtsPageDTO` interface — `{ items: Court[]; total: number; page: number; pageSize: number; totalPages: number }` (reuses `Court` and `PaginatedResult<Court>` from `@/lib/types`)
  - `getLandingStatsDTO(): Promise<LandingStatsDTO>` — moves body from `lib/queries/stats.ts:10-28` verbatim
  - `getLandingCourtsDTO(params: { page: number; pageSize: number }): Promise<LandingCourtsPageDTO>` — moves body from `lib/queries/court.ts:14-86` but **strips the `search` param** (the public page doesn't use it)

- [ ] **Step 1: Write `data/landing-dto.ts`**

```ts
import 'server-only';
import { prisma } from '@/lib/prisma';
import { Court, PaginatedResult } from '@/lib/types';
import { parseJsonStringArray, parseJsonCoordinates } from './court-dto';
import { formatTimeOfDay } from './dto-helpers';

export interface LandingStatsDTO {
  courtCount: number;
  venueCount: number;
  sportCount: number;
  avgRating: string;
}

export async function getLandingStatsDTO(): Promise<LandingStatsDTO> {
  const [courtCount, venueCount, sportTypeCount, avgRating] = await Promise.all([
    prisma.court.count(),
    prisma.venue.count(),
    prisma.sportType.count(),
    prisma.court.aggregate({ _avg: { rating: true } }),
  ]);

  return {
    courtCount,
    venueCount,
    sportCount: sportTypeCount,
    avgRating: avgRating._avg.rating
      ? Number(avgRating._avg.rating).toFixed(1)
      : '0.0',
  };
}

export async function getLandingCourtsDTO(params: {
  page: number;
  pageSize: number;
}): Promise<LandingCourtsPageDTO> {
  const { page, pageSize } = params;
  const skip = (page - 1) * pageSize;

  const [courts, total] = await Promise.all([
    prisma.court.findMany({
      include: {
        venue: true,
        sportType: true,
        operatingHours: {
          include: { slots: { select: { hour: true }, orderBy: { hour: 'asc' } } },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: pageSize,
    }),
    prisma.court.count(),
  ]);

  const items: Court[] = courts.map((court) => ({
    id: court.uuid,
    uuid: court.uuid,
    name: court.name,
    sport: court.sportType.name.toLowerCase() as Court['sport'],
    sportTypeDbId: court.sportTypeId,
    sportTypeUuid: court.sportType.uuid,
    sportTypeName: court.sportType.name,
    venue: court.venue.name,
    venueUuid: court.venue.uuid,
    venueDbId: court.venueId,
    description: court.description || '',
    images: parseJsonStringArray(court.images),
    pricePerHour: Number(court.pricePerHour),
    amenities: parseJsonStringArray(court.amenities),
    rules: parseJsonStringArray(court.rules),
    rating: Number(court.rating),
    reviewCount: court.reviewCount,
    location: court.location,
    operatingHours: court.operatingHours.map((oh) => {
      const hours = oh.slots.map((s: { hour: number }) => s.hour);
      const minHour = hours[0] ?? 0;
      const maxHour = hours[hours.length - 1] ?? 0;
      const pad = (n: number) => String(n).padStart(2, '0');
      return {
        dayOfWeek: oh.dayOfWeek,
        openTime: `${pad(minHour)}:00`,
        closeTime: `${pad(maxHour + 1)}:00`,
        closed: oh.closed,
      };
    }),
    coordinates: parseJsonCoordinates(court.coordinates),
  }));

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}
```

Note: copy the body of `getCourts` from `lib/queries/court.ts:14-86` exactly — same field selections, same mapping — but **drop the `search` param branch**. `formatTimeOfDay` import isn't used in this function body — remove it if TS warns.

- [ ] **Step 2: Verify file compiles**

```bash
cd "D:/Github/booking-website/.claude/worktrees/refactor-customer"
npx tsc --noEmit data/landing-dto.ts
```

Expected: no errors. The `Court` and `PaginatedResult` types come from `@/lib/types`.

- [ ] **Step 3: Add `LandingCourtsPageDTO` to `data/dto-types.ts` if needed**

Check `data/dto-types.ts` first. If `LandingCourtsPageDTO` shape doesn't fit there, keep it inline in `data/landing-dto.ts` (as above). Only add to `dto-types.ts` if it's already the convention.

- [ ] **Step 4: Commit**

```bash
cd "D:/Github/booking-website/.claude/worktrees/refactor-customer"
git add data/landing-dto.ts
git commit -m "feat(data): add landing-dto with stats + paginated courts queries"
```

---

### Task 2: Create `services/landing-service.ts` orchestrating DTOs + icon mapping

**Files:**
- Create: `services/landing-service.ts`

**Interfaces:**
- Consumes:
  - `getLandingStatsDTO`, `getLandingCourtsDTO` from `@/data/landing-dto`
  - `withErrorHandling` from `@/lib/queries/errors`
  - `LANDING_STAT_ITEMS` from `@/constants/landing-stats`
  - `getStatIcon` from `@/constants/stat-icons`
- Produces:
  - `LandingStatTile` interface — `{ label: string; value: string | number; Icon: ComponentType<{ className?: string }> }`
  - `LandingPageData` interface — `{ stats: LandingStatTile[]; courts: LandingCourtsPageDTO['items'] }`
  - `getLandingPageData(): Promise<LandingPageData>` — parallel fetches stats + courts, applies icon resolution

- [ ] **Step 1: Write `services/landing-service.ts`**

```ts
import 'server-only';
import type { ComponentType } from 'react';
import { withErrorHandling } from '@/lib/queries/errors';
import {
  getLandingStatsDTO,
  getLandingCourtsDTO,
} from '@/data/landing-dto';
import { LANDING_STAT_ITEMS } from '@/constants/landing-stats';
import { getStatIcon } from '@/constants/stat-icons';

export interface LandingStatTile {
  label: string;
  value: string | number;
  Icon: ComponentType<{ className?: string }>;
}

export interface LandingPageData {
  stats: LandingStatTile[];
  courts: Awaited<ReturnType<typeof getLandingCourtsDTO>>['items'];
}

export async function getLandingPageData(): Promise<LandingPageData> {
  const [statsDto, courtsDto] = await Promise.all([
    withErrorHandling(getLandingStatsDTO, 'getLandingStatsDTO'),
    withErrorHandling(
      () => getLandingCourtsDTO({ page: 1, pageSize: 20 }),
      'getLandingCourtsDTO'
    ),
  ]);

  const values = [
    statsDto.courtCount,
    statsDto.venueCount,
    statsDto.sportCount,
    statsDto.avgRating,
  ];

  const stats: LandingStatTile[] = LANDING_STAT_ITEMS.map((item, i) => ({
    label: item.label,
    value: values[i],
    Icon: getStatIcon(item.iconKey),
  }));

  return { stats, courts: courtsDto.items };
}
```

- [ ] **Step 2: Verify file compiles**

```bash
cd "D:/Github/booking-website/.claude/worktrees/refactor-customer"
npx tsc --noEmit services/landing-service.ts
```

Expected: no errors. If TS complains about `ComponentType` import path, use `import type { ComponentType } from 'react'`.

- [ ] **Step 3: Commit**

```bash
cd "D:/Github/booking-website/.claude/worktrees/refactor-customer"
git add services/landing-service.ts
git commit -m "feat(services): add landing-service orchestrating stats + courts"
```

---

### Task 3: Refactor `app/(public)/page.tsx` to consume the service

**Files:**
- Modify: `app/(public)/page.tsx` (replace body)
- Delete (optional): `lib/queries/court.ts`, `lib/queries/stats.ts` — only if Pre-flight grep showed no other callers

**Interfaces:**
- Consumes: `getLandingPageData` from `@/services/landing-service`
- The page renders the same JSX — only the data-fetching lines change.

- [ ] **Step 1: Replace `app/(public)/page.tsx` imports**

Replace lines 1-7:

```ts
import { CourtCard } from '@/components/shared/court-card';
import { Empty, EmptyTitle, EmptyDescription } from '@/components/ui/empty';
import { getCourts } from '@/lib/queries/court';
import { getStats } from '@/lib/queries/stats';
import { withErrorHandling } from '@/lib/queries/errors';
import { LANDING_STAT_ITEMS } from '@/constants/landing-stats';
import { getStatIcon } from '@/constants/stat-icons';
```

With:

```ts
import { CourtCard } from '@/components/shared/court-card';
import { Empty, EmptyTitle, EmptyDescription } from '@/components/ui/empty';
import { getLandingPageData } from '@/services/landing-service';
```

- [ ] **Step 2: Replace the function body (lines 9-24)**

Replace:

```ts
export default async function HomePage() {
  const [{ items: courts }, stats] = await Promise.all([
    withErrorHandling(() => getCourts({ page: 1, pageSize: 20 }), 'getCourts'),
    withErrorHandling(getStats, 'getStats'),
  ]);

  const { courtCount, venueCount, sportCount, avgRating } = stats;

  const statsValues = [courtCount, venueCount, sportCount, avgRating];
  const statsData = LANDING_STAT_ITEMS.map((item, i) => {
    return {
      ...item,
      value: statsValues[i],
      Icon: getStatIcon(item.iconKey),
    };
  });
```

With:

```ts
export default async function HomePage() {
  const { stats: statsData, courts } = await getLandingPageData();
```

- [ ] **Step 3: Keep the JSX unchanged**

Lines 26-77 (the JSX) stay exactly as they are. The variable names `statsData` and `courts` are preserved so JSX references work without changes.

- [ ] **Step 4: Verify file compiles**

```bash
cd "D:/Github/booking-website/.claude/worktrees/refactor-customer"
npx tsc --noEmit "app/(public)/page.tsx"
```

Expected: no errors. If `statsData` type is no longer iterable (because `statsData` was the result of `.map()` but now is the raw `LandingStatTile[]`), the JSX still works since `.map()` is on the array.

- [ ] **Step 5: Run lint on the page**

```bash
cd "D:/Github/booking-website/.claude/worktrees/refactor-customer"
npx eslint "app/(public)/page.tsx"
```

Expected: no errors.

- [ ] **Step 6: Optional — delete unused `lib/queries/court.ts` and `lib/queries/stats.ts`**

Only if Pre-flight grep confirmed no other callers:

```bash
cd "D:/Github/booking-website/.claude/worktrees/refactor-customer"
git rm lib/queries/court.ts lib/queries/stats.ts
```

- [ ] **Step 7: Run dev server and verify the page renders**

```bash
cd "D:/Github/booking-website/.claude/worktrees/refactor-customer"
npm run dev
```

Then visit `http://localhost:3000/`. Confirm:
- 4 stat tiles render with correct icons (Courts/Venues/Sports/Avg Rating)
- Court grid renders below
- No console errors in browser devtools

- [ ] **Step 8: Commit**

```bash
cd "D:/Github/booking-website/.claude/worktrees/refactor-customer"
git add "app/(public)/page.tsx"
git commit -m "refactor(public-page): consume landing-service for stats + courts"

# Optional, only if Step 6 deleted files:
git commit --amend --no-edit
```

---

## Self-Review

**Spec coverage:**
- "go through data for query" → Task 1 (`data/landing-dto.ts`)
- "services for the logic" → Task 2 (`services/landing-service.ts`)
- "actions folder for mutation" → N/A, page is read-only (called out in Global Constraints)
- Page stays thin → Task 3

**Placeholder scan:** No "TBD", no "implement later", no "similar to Task N". Every step has concrete code.

**Type consistency:**
- `LandingStatsDTO` defined in Task 1, consumed in Task 2.
- `getLandingPageData` defined in Task 2, consumed in Task 3.
- `LandingStatTile` and `LandingPageData` only defined in Task 2; Task 3 just uses the inferred return type.
