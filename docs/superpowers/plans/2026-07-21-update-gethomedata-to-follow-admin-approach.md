# Home Page getHomeData Refactor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor `getHomeData` in `app/(main)/page.tsx` to follow the error handling pattern used in `app/admin/courts/page.tsx` — removing the wrapper function and wrapping each query with `withErrorHandling`.

**Architecture:** Remove the `getHomeData()` wrapper function and move data fetching inline in the component, wrapping each query with `withErrorHandling` from `@/lib/queries/errors`. This aligns with the admin page pattern and lets errors propagate rather than returning fallback values.

**Tech Stack:** Next.js 16 (App Router), TypeScript

---

## File to Modify

- Modify: `app/(main)/page.tsx:7-18`

---

### Task 1: Refactor `getHomeData` to inline with `withErrorHandling`

- [ ] **Step 1: Modify `app/(main)/page.tsx`**

Remove the `getHomeData` function (lines 7-18) and replace with inline data fetching.

**Before:**
```typescript
import { getCourts } from '@/lib/queries/court';
import { getStats } from '@/lib/queries/stats';

async function getHomeData() {
  try {
    const [paginatedCourts, stats] = await Promise.all([
      getCourts({ page: 1, pageSize: 20 }),
      getStats(),
    ]);
    return { courts: paginatedCourts.items, stats };
  } catch (err) {
    console.error('[HomePage] DB error:', err);
    return { courts: [], stats: { courtCount: 0, venueCount: 0, sportCount: 0, avgRating: 0 } };
  }
}

export default async function HomePage() {
  const { courts, stats } = await getHomeData();
```

**After:**
```typescript
import { getCourts } from '@/lib/queries/court';
import { getStats } from '@/lib/queries/stats';
import { withErrorHandling } from '@/lib/queries/errors';

export default async function HomePage() {
  const [{ items: courts }, stats] = await Promise.all([
    withErrorHandling(() => getCourts({ page: 1, pageSize: 20 }), 'getCourts'),
    withErrorHandling(getStats, 'getStats'),
  ]);
```

- [ ] **Step 2: Commit**

```bash
git add app/(main)/page.tsx
git commit -m "refactor(home): use withErrorHandling pattern from admin page"
```

---

## Verification

After refactor:
1. Run `npm run lint` — should pass
2. Run `npm run build` — should build successfully
3. Navigate to home page — should display courts and stats
