# Move data/ Helper Files to Proper Locations

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move function-only, non-query files from `data/` to either `utils/` (globally used) or `app/(protected)/cashier/*/_lib/` (single-page/service scoped).

**Architecture:** Four files are reorganized based on usage scope. `dto-helpers` is truly global across services → `utils/dto-helpers.ts`. The other three are scoped to the cashier revenue feature area → private `_lib` next to the service that uses them.

**Tech Stack:** TypeScript, Next.js App Router, ExcelJS (for revenue-export).

**Spec:** This plan.

---

## Usage Analysis (verified)

| File                      | Used By                                                                                                         | Scope                          | Destination                                                |
| ------------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------ | ---------------------------------------------------------- |
| `data/dto-helpers.ts`     | `services/availability-service`, `services/cashier-revenue-service`, `data/booking-dto`, `data/permissions-dto` | **Global** — multiple services | `utils/dto-helpers.ts`                                     |
| `data/revenue-export.ts`  | `services/cashier-revenue-service` only                                                                         | Cashier revenue feature        | `app/(protected)/cashier/revenue/_lib/revenue-export.ts`   |
| `data/revenue-params.ts`  | `services/cashier-filter-service` only                                                                          | Cashier revenue feature        | `app/(protected)/cashier/revenue/_lib/revenue-params.ts`   |
| `data/cashier-filters.ts` | `services/cashier-filter-service`, `data/revenue-params`                                                        | Cashier bookings feature       | `app/(protected)/cashier/bookings/_lib/cashier-filters.ts` |

---

## Task 1: Move dto-helpers.ts to utils/

**Files:**

- Create: `utils/dto-helpers.ts` (copy content)
- Modify: `services/availability-service.ts` (update import)
- Delete: `data/dto-helpers.ts`

**Interfaces:**

- Produces: `formatDate`, `formatTime`, `parseLocalDate`, `parseTimeOfDay` — same signatures as before

- [ ] **Step 1: Create utils/dto-helpers.ts**

Copy `data/dto-helpers.ts` content to `utils/dto-helpers.ts`. No code changes — same content, same function signatures.

- [ ] **Step 2: Update services/availability-service.ts import**

File: `services/availability-service.ts:3`

```typescript
// Change from:
import { parseLocalDate, parseTimeOfDay } from '@/data/dto-helpers';
// To:
import { parseLocalDate, parseTimeOfDay } from '@/utils/dto-helpers';
```

- [ ] **Step 3: Update data/booking-dto.ts import**

File: `data/booking-dto.ts:7`

```typescript
// Change from:
import { formatDate, formatTime } from './dto-helpers';
// To:
import { formatDate, formatTime } from '@/utils/dto-helpers';
```

- [ ] **Step 4: Verify no remaining imports from @/data/dto-helpers**

Run: `grep -r "from ['\"]@/data/dto-helpers" --include="*.ts" .`
Expected: No matches (other than self-imports in data/ which will be deleted).

- [ ] **Step 5: Delete data/dto-helpers.ts**

- [ ] **Step 6: Commit**

```bash
git add utils/dto-helpers.ts services/availability-service.ts data/booking-dto.ts
git rm data/dto-helpers.ts
git commit -m "refactor: move dto-helpers to utils/ — globally used"
```

---

## Task 2: Move cashier-filters.ts to app/(protected)/cashier/bookings/_lib/

**Files:**

- Create: `app/(protected)/cashier/bookings/_lib/cashier-filters.ts`
- Modify: `data/revenue-params.ts` (update import path)
- Modify: `services/cashier-filter-service.ts` (update import path)
- Delete: `data/cashier-filters.ts`

**Interfaces:**

- Produces: `ChannelFilter`, `isISODate`, `parseCsvInts`, `parseStatuses`, `parseChannel`, `ISO_DATE`, `VALID_STATUSES` — same signatures as before

- [ ] **Step 1: Create app/(protected)/cashier/bookings/\_lib/cashier-filters.ts**

Copy `data/cashier-filters.ts` content. Update the internal self-import comment if present. The file content itself is unchanged.

- [ ] **Step 2: Update data/revenue-params.ts import**

File: `data/revenue-params.ts:2-7`

```typescript
// Change from:
import {
  parseChannel,
  parseCsvInts,
  parseStatuses,
  type ChannelFilter,
} from '@/data/cashier-filters';

// To (relative path since cashier-filters moves out of data/):
import {
  parseChannel,
  parseCsvInts,
  parseStatuses,
  type ChannelFilter,
} from '@/app/(protected)/cashier/bookings/_lib/cashier-filters';
```

Also update the `parseCashierFilterParams` return type reference to `ChannelFilter` — this still resolves correctly since `ChannelFilter` is a type and the import path update handles it.

- [ ] **Step 3: Update services/cashier-filter-service.ts import**

File: `services/cashier-filter-service.ts:1`

```typescript
// Change from:
import { isISODate } from '@/data/cashier-filters';
// To:
import { isISODate } from '@/app/(protected)/cashier/bookings/_lib/cashier-filters';
```

- [ ] **Step 4: Verify no remaining imports from @/data/cashier-filters**

Run: `grep -r "@/data/cashier-filters" --include="*.ts" .`
Expected: No matches.

- [ ] **Step 5: Delete data/cashier-filters.ts**

- [ ] **Step 6: Commit**

```bash
git add app/(protected)/cashier/bookings/_lib/cashier-filters.ts
git add data/revenue-params.ts services/cashier-filter-service.ts
git rm data/cashier-filters.ts
git commit -m "refactor: move cashier-filters to cashier/bookings/_lib/"
```

---

## Task 3: Move revenue-params.ts and revenue-export.ts to app/(protected)/cashier/revenue/_lib/

**Files:**

- Create: `app/(protected)/cashier/revenue/_lib/revenue-params.ts`
- Create: `app/(protected)/cashier/revenue/_lib/revenue-export.ts`
- Modify: `data/revenue-params.ts` (update import in revenue-export — see Step 3)
- Modify: `services/cashier-revenue-service.ts` (update import)
- Delete: `data/revenue-params.ts`
- Delete: `data/revenue-export.ts`

**Interfaces:**

- Produces (`revenue-params.ts`): `parseCashierFilterParams` function, `ChannelFilter` type re-export — same signatures
- Produces (`revenue-export.ts`): `buildRevenueWorkbook`, `revenueExportFilename`, `REVENUE_EXPORT_HEADERS` — same signatures

- [ ] **Step 1: Create app/(protected)/cashier/revenue/\_lib/revenue-params.ts**

Copy `data/revenue-params.ts` content. The import from `@/data/cashier-filters` will be updated in Step 3 — copy the file first with its current content.

- [ ] **Step 2: Create app/(protected)/cashier/revenue/\_lib/revenue-export.ts**

Copy `data/revenue-export.ts` content. The import from `@/data/dto-types` stays as `@/data/dto-types` (that file stays in `data/` — it's just type definitions). No other changes needed.

- [ ] **Step 3: Update app/(protected)/cashier/revenue/\_lib/revenue-params.ts import**

File (now at new location): `app/(protected)/cashier/revenue/_lib/revenue-params.ts:2-7`

```typescript
// Change from:
import {
  parseChannel,
  parseCsvInts,
  parseStatuses,
  type ChannelFilter,
} from '@/data/cashier-filters';

// To (the cashier-filters file now lives here too):
import {
  parseChannel,
  parseCsvInts,
  parseStatuses,
  type ChannelFilter,
} from '@/app/(protected)/cashier/bookings/_lib/cashier-filters';
```

Note: `revenue-params` is in `cashier/revenue/_lib/` and `cashier-filters` is in `cashier/bookings/_lib/` — they are sibling folders, so the relative path is:
`@/app/(protected)/cashier/bookings/_lib/cashier-filters`

- [ ] **Step 4: Update services/cashier-revenue-service.ts import**

File: `services/cashier-revenue-service.ts:14-16`

```typescript
// Change from:
import {
  buildRevenueWorkbook,
  revenueExportFilename,
} from '@/data/revenue-export';

// To:
import {
  buildRevenueWorkbook,
  revenueExportFilename,
} from '@/app/(protected)/cashier/revenue/_lib/revenue-export';
```

- [ ] **Step 5: Verify no remaining imports from @/data/revenue-params or @/data/revenue-export**

Run: `grep -r "@/data/revenue-params\|@/data/revenue-export" --include="*.ts" .`
Expected: No matches.

- [ ] **Step 6: Delete data/revenue-params.ts and data/revenue-export.ts**

- [ ] **Step 7: Commit**

```bash
git add app/(protected)/cashier/revenue/_lib/revenue-params.ts
git add app/(protected)/cashier/revenue/_lib/revenue-export.ts
git add services/cashier-revenue-service.ts
git add data/revenue-params.ts  # already updated in step 3
git rm data/revenue-params.ts data/revenue-export.ts
git commit -m "refactor: move revenue-params and revenue-export to cashier/revenue/_lib/"
```

---

## Task 4: Verify build

- [ ] **Step 1: Run TypeScript check**

Run: `npx tsc --noEmit`
Expected: No errors related to the moved files.

- [ ] **Step 2: Run lint**

Run: `npm run lint`
Expected: Clean.

---

## Summary of Moves

```
BEFORE                          AFTER
─────────────────────────────────────────────────────────────────
data/dto-helpers.ts        →    utils/dto-helpers.ts
data/cashier-filters.ts    →    app/(protected)/cashier/bookings/_lib/cashier-filters.ts
data/revenue-params.ts     →    app/(protected)/cashier/revenue/_lib/revenue-params.ts
data/revenue-export.ts     →    app/(protected)/cashier/revenue/_lib/revenue-export.ts
```
