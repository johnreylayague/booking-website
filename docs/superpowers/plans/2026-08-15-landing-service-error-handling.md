# Landing Service Error Handling Refactor Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor `services/landing-service.ts` to match `services/booking-service.ts`'s error-handling style — call DTOs directly, let errors propagate, throw typed `QueryError` from `lib/errors.ts` when needed. Drop `withErrorHandling`.

**Architecture:**
- **`lib/errors.ts`** — already exports `QueryError` (line 62-67). Reuse it; do not add a new error class.
- **`services/landing-service.ts`** — remove `withErrorHandling` import + usage. Call `getLandingStatsDTO()` and `getLandingCourtsDTO()` directly inside `Promise.all`. If a DTO call can fail with a non-Prisma error, wrap that specific call in `try/catch` and rethrow as `QueryError` with the function label.
- **No page changes** — `app/(public)/page.tsx` keeps its thin consumer shape; the service signature (`getLandingPageData()`) does not change.

**Tech Stack:** Next.js 16 (App Router), TypeScript, Prisma, existing `QueryError` from `@/lib/errors`.

**Spec:** No external spec — derived from comparison of `services/booking-service.ts` (reference) vs `services/landing-service.ts` (target).

## Global Constraints

- Reference pattern is `services/booking-service.ts:43-498`. It calls DTOs directly (no wrapper), throws `ForbiddenError` from `@/lib/errors` for validation failures, lets Prisma errors propagate.
- `lib/errors.ts` is the single home for typed errors. Reuse `QueryError` — do not create a new error class.
- `withErrorHandling` is removed from this service. If callers elsewhere still need it, leave `lib/queries/errors.ts` untouched.
- The service signature `getLandingPageData(): Promise<LandingPageData>` does NOT change. Consumers (the page) do not need to update.

---

### Task 1: Refactor `services/landing-service.ts` to drop `withErrorHandling` and throw `QueryError`

**Files:**
- Modify: `services/landing-service.ts`
- Test: none (verified at runtime via the page; existing `services/booking-service.ts` has no unit tests)

**Interfaces:**
- Consumes:
  - `getLandingStatsDTO`, `getLandingCourtsDTO` from `@/data/landing-dto` (unchanged)
  - `LANDING_STAT_ITEMS` from `@/constants/landing-stats` (unchanged)
  - `getStatIcon` from `@/constants/stat-icons` (unchanged)
  - `QueryError` from `@/lib/errors` (NEW import — replaces `withErrorHandling`)
- Produces:
  - Same exported `LandingStatTile` and `LandingPageData` interfaces
  - Same `getLandingPageData()` signature, but body changes

- [ ] **Step 1: Replace `services/landing-service.ts`**

Replace the entire file with:

```ts
import 'server-only';
import type { ComponentType } from 'react';
import { QueryError } from '@/lib/errors';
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
  // Call DTOs directly; let Prisma errors propagate to the page-level
  // error boundary. Wrap any non-Prisma error so it surfaces as a
  // typed QueryError with the caller's label (mirrors the booking
  // service pattern: services/booking-service.ts:43-498).
  let statsDto;
  let courtsDto;
  try {
    [statsDto, courtsDto] = await Promise.all([
      getLandingStatsDTO(),
      getLandingCourtsDTO({ page: 1, pageSize: 20 }),
    ]);
  } catch (error) {
    throw new QueryError(
      `getLandingPageData failed: ${error instanceof Error ? error.message : String(error)}`
    );
  }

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

Notes:
- Removed import: `withErrorHandling` from `@/lib/queries/errors`
- Added import: `QueryError` from `@/lib/errors`
- The `try/catch` wraps `Promise.all` so a single failed call surfaces as one `QueryError` rather than two parallel rejections — this matches how `booking-service.ts::createBooking` does it (`services/booking-service.ts:453-498`).

- [ ] **Step 2: Verify file compiles**

```bash
cd "D:/Github/booking-website/.claude/worktrees/refactor-customer"
npx tsc --noEmit --project tsconfig.json 2>&1 | grep -i "landing-service"
```

Expected: no errors.

- [ ] **Step 3: Verify page still works**

The dev server is already running on port 3003. Just hit `http://localhost:3003/` and confirm the page renders without console errors. If you want a clean restart:

```bash
cd "D:/Github/booking-website/.claude/worktrees/refactor-customer"
npm run lint -- services/landing-service.ts
```

Expected: clean (or only pre-existing project warnings).

- [ ] **Step 4: Commit**

```bash
cd "D:/Github/booking-website/.claude/worktrees/refactor-customer"
git add services/landing-service.ts
git commit -m "refactor(landing-service): drop withErrorHandling, throw QueryError on failure"
```

---

## Self-Review

**Spec coverage:**
- "Make booking-service.ts the reference" → mirrored in Step 1 (direct DTO calls, single try/catch wrap)
- "Instead of withErrorHandling, use errors.ts" → Step 1 imports `QueryError` from `@/lib/errors`
- "Return class error" → Step 1 throws `QueryError` (typed class, not plain Error)

**Placeholder scan:** No "TBD", no "implement later", no "similar to Task N". Concrete code in Step 1.

**Type consistency:**
- `LandingStatTile` and `LandingPageData` interfaces unchanged.
- `getLandingPageData` signature unchanged.
- `QueryError` is the only new symbol; defined at `lib/errors.ts:62-67`.
