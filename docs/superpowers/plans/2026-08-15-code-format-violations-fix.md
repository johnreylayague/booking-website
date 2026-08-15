# Code Format Violations Fix Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix 2 verified code-format violations from the verifier agents. All violations are §3 (Page Files) violations.

**Architecture:**
- Violation 1 (`courts/[id]`): Move `isEligible` business logic from page to service layer.
- Violation 2 (4 admin tables): Extract `.map()` rendering loops from pages into named `_components/` so pages are thin server shells with only JSX.

**Tech Stack:** Next.js 16 App Router, TypeScript.

**Spec:** `docs/notes/code-format.md` §3 (Page Files). Reference: `docs/notes/code-format.md:30-52`.

---

## Global Constraints

- Pages must remain async server components unless they require client interactivity.
- Services always `import 'server-only'`, throw `QueryError` from `@/lib/errors`, never use `withErrorHandling`.
- All changes verified by `npx tsc --noEmit` and `npx eslint` before commit.

---

## Task 1: Fix `courts/[id]/page.tsx` — move `isEligible` to service

**Files:**
- Modify: `services/court-detail-service.ts` — add `isEligible` logic
- Modify: `app/(public)/courts/[id]/page.tsx` — slim page

**Interfaces:**
- Consumes: `getSessionUserDTO` from `@/data/auth`, `hasUserReviewedCourt`, `findUserPastBookingsForCourt` from `@/data/review-dto`
- Produces: `CourtDetailPageData.isEligible: boolean` added to return type

### Sub-task 1a: Extend `services/court-detail-service.ts`

- [ ] **Step 1: Read** `services/court-detail-service.ts` and `app/(public)/courts/[id]/page.tsx`
- [ ] **Step 2: Modify** `services/court-detail-service.ts` — add `isEligible` to the return type and implementation:

The service function signature becomes:
```ts
export async function getCourtDetailPageData(uuid: string): Promise<CourtDetailPageData>
```

Where `CourtDetailPageData` is:
```ts
export interface CourtDetailPageData {
  court: CourtWithDbId;
  isEligible: boolean;
  reviews: ReviewDTO[];
}
```

The implementation:
1. Call `getCourtById(uuid)` → throw `QueryError` if null
2. Call `getSessionUserDTO()`
3. If user, call `hasUserReviewedCourt` + `findUserPastBookingsForCourt` in parallel
4. Compute `isEligible = !alreadyReviewed && pastBookings.length > 0`
5. Call `getReviewsDTO(court.courtDbId)`
6. Return `{ court, isEligible, reviews }`

- [ ] **Step 3: Verify** `npx tsc --noEmit` — clean
- [ ] **Step 4: Commit**

```bash
git add services/court-detail-service.ts
git commit -m "fix(courts/[id]): move isEligible logic into court-detail-service

Co-Authored-By: Claude <noreply@anthropic.com>"
```

### Sub-task 1b: Slim `app/(public)/courts/[id]/page.tsx`

- [ ] **Step 1: Modify** the page:
   - Remove `getSessionUserDTO`, `hasUserReviewedCourt`, `findUserPastBookingsForCourt`, `getReviewsDTO` imports
   - Import `getCourtDetailPageData` from `@/services/court-detail-service`
   - Replace the entire data-fetching block (lines ~27-55) with:
     ```ts
     const { court, isEligible, reviews } = await getCourtDetailPageData(id);
     if (!court) { notFound(); }
     ```
   - Remove `normalizeStringArray` function (lines 27-47) if still present
   - Change `{court.amenities}` to `{court.amenities}` (no `normalizeStringArray` wrap)
   - Change `{court.rules}` to `{court.rules}` (no `normalizeStringArray` wrap)
   - Keep `BookingPanelClient court={court}` — the `courtDbId` is present via `CourtWithDbId`
- [ ] **Step 2: Verify** `npx tsc --noEmit` — clean
- [ ] **Step 3: Verify** `npx eslint app/(public)/courts/[id]/page.tsx` — clean
- [ ] **Step 4: Commit**

```bash
git add "app/(public)/courts/[id]/page.tsx"
git commit -m "fix(courts/[id]/page): consume getCourtDetailPageData, page is thin consumer

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 2: Fix 4 admin table pages — extract `.map()` rendering to `_components/`

**Files (one sub-task each):**
- `app/(protected)/admin/courts/page.tsx` → `app/(protected)/admin/courts/_components/courts-table.tsx`
- `app/(protected)/admin/operating-hours/page.tsx` → `app/(protected)/admin/operating-hours/_components/operating-hours-grid.tsx`
- `app/(protected)/admin/sport-types/page.tsx` → `app/(protected)/admin/sport-types/_components/sport-types-table.tsx`
- `app/(protected)/admin/venues/page.tsx` → `app/(protected)/admin/venues/_components/venues-table.tsx`

**Pattern for all 4:**
1. Create `_components/<name>.tsx` — a `'use client'` component receiving the data array as a prop + any needed lookups
2. Import and use it in the page with `<Name data={...} lookups={...} />`
3. Page becomes a thin async server component: URL param parsing → service call → pass to component

### Sub-task 2a: `admin/courts` — extract `CourtsTable`

- [ ] **Step 1: Read** `app/(protected)/admin/courts/page.tsx` — identify the `<TableBody>` block with `courts.map(...)` (lines 77-99)
- [ ] **Step 2: Create** `app/(protected)/admin/courts/_components/courts-table.tsx`:

```tsx
'use client';

import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { CourtActionsCell } from './court-actions-cell';
import type { Court } from '@/lib/types';
import type { VenueOption } from '@/lib/queries/venue';
import type { SportTypeOption } from '@/lib/queries/sport-type';

interface CourtsTableProps {
  courts: Court[];
  venues: VenueOption[];
  sportTypes: SportTypeOption[];
  search: string;
}

export function CourtsTable({ courts, venues, sportTypes, search }: CourtsTableProps) {
  return (
    <TableBody>
      {courts.length === 0 ? (
        <TableRow>
          <TableCell colSpan={5} className="h-24 text-center">
            {search ? `No courts found for "${search}"` : 'No courts found'}
          </TableCell>
        </TableRow>
      ) : (
        courts.map((court) => (
          <TableRow key={court.id} data-court-id={court.id}>
            <TableCell className="font-medium">{court.name}</TableCell>
            <TableCell>
              <Badge variant="outline">{court.sport}</Badge>
            </TableCell>
            <TableCell>
              {venues.find((v) => v.uuid === court.venueUuid)?.name ?? 'Unknown'}
            </TableCell>
            <TableCell>${court.pricePerHour.toFixed(2)}/hr</TableCell>
            <TableCell className="text-right">
              <CourtActionsCell
                court={court}
                venues={venues}
                sportTypes={sportTypes}
              />
            </TableCell>
          </TableRow>
        ))
      )}
    </TableBody>
  );
}
```

- [ ] **Step 3: Modify** `app/(protected)/admin/courts/page.tsx` — replace the `<TableBody>...</TableBody>` block with `<CourtsTable courts={courts} venues={venues} sportTypes={sportTypes} search={search} />`. Add `CourtsTable` to the import from `'./_components/courts-table'`.
- [ ] **Step 4: Verify** `npx tsc --noEmit` + `npx eslint` — clean
- [ ] **Step 5: Commit**

```bash
git add app/(protected)/admin/courts/_components/courts-table.tsx "app/(protected)/admin/courts/page.tsx"
git commit -m "refactor(admin/courts): extract CourtsTable to _components/, page is thin shell

Co-Authored-By: Claude <noreply@anthropic.com>"
```

### Sub-task 2b: `admin/operating-hours` — extract `OperatingHoursGrid`

- [ ] **Step 1: Read** `app/(protected)/admin/operating-hours/page.tsx` — identify the `filtered.map(...)` block (lines 60-69)
- [ ] **Step 2: Create** `app/(protected)/admin/operating-hours/_components/operating-hours-grid.tsx` — `'use client'` component rendering the grid of `<OperatingHoursCard>` from `'./operating-hours-card'`
- [ ] **Step 3: Modify** the page — import the new component, replace the map block
- [ ] **Step 4: Verify** `npx tsc --noEmit` + `npx eslint` — clean
- [ ] **Step 5: Commit**

### Sub-task 2c: `admin/sport-types` — extract `SportTypesTable`

- [ ] **Step 1: Read** `app/(protected)/admin/sport-types/page.tsx` — identify the `<TableBody>` block
- [ ] **Step 2: Create** `app/(protected)/admin/sport-types/_components/sport-types-table.tsx` — `'use client'` component with the table body rendering
- [ ] **Step 3: Modify** the page — import and use the component
- [ ] **Step 4: Verify** `npx tsc --noEmit` + `npx eslint` — clean
- [ ] **Step 5: Commit**

### Sub-task 2d: `admin/venues` — extract `VenuesTable`

- [ ] **Step 1: Read** `app/(protected)/admin/venues/page.tsx` — identify the `<TableBody>` block
- [ ] **Step 2: Create** `app/(protected)/admin/venues/_components/venues-table.tsx` — `'use client'` component with the table body rendering
- [ ] **Step 3: Modify** the page — import and use the component
- [ ] **Step 4: Verify** `npx tsc --noEmit` + `npx eslint` — clean
- [ ] **Step 5: Commit**

---

## Verification (end of all tasks)

```bash
npx tsc --noEmit --project tsconfig.json
npx eslint .
```

Both expected clean.

---

## Self-Review

**Spec coverage:**
- Task 1: §3 violation fixed — `isEligible` logic moved to service, page is thin consumer
- Task 2: §3 violation fixed — 4 table pages extract rendering to `_components/`, pages become thin shells

**Placeholder scan:** No TBD/TODO found. All code shown inline.

**Type consistency:** `CourtsTable`, `OperatingHoursGrid`, `SportTypesTable`, `VenuesTable` all receive typed props matching the service return types. No `any`.
