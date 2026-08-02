# Audit and Fix DTO Return Types + Move Auth Helpers to Service

## Objective

The user audited the `data/` folder and asked: **"all function here for select has return fields"** — meaning every read function should have an explicit DTO return type showing the fields it returns. The audit found:

- **2 clear gaps**: `aggregateRevenueInRange` (booking-dto.ts) and `getReviewsDTO` (review-dto.ts) have no return type annotation. The shapes exist in code but aren't named.
- **3 internal building blocks** (`findOperatingHoursForDay`, `findConfirmedBookingsForCourtDate`, `findBlockedSlotsForCourt`) return Prisma rows. The prior `dto-files-return-dto-shapes-plan.md` deliberately carved these out — they feed `getAvailableSlotsForDate`'s orchestration, they're not user-facing.

The user also asked to address `data/dto-helpers.ts`:
- `requirePermission` and `can` are **service-layer auth logic**, not DTO utilities. Move them to `lib/services/permission-service.ts`.
- The new types introduced in this plan (`BookingRevenueAggregate`, `ReviewDTO`) belong in `data/dto-types.ts` (the dedicated types file), not scattered in the per-domain DTO files.

This plan covers all three concerns: the 2 return-type gaps, the auth-helpers move, and the type-file consolidation.

## Current Behavior

### Gap 1 — `data/booking-dto.ts:123`

```ts
/** Aggregate the revenue sum for bookings matching a where clause. */
export async function aggregateRevenueInRange(where: Prisma.BookingWhereInput) {
  return prisma.booking.aggregate({
    where,
    _sum: { total: true },
  });
}
```

The return type is implicit. TypeScript infers it as Prisma's `GetAggregateResult<...>` — a Prisma type, not a DTO. The function is consumed by `lib/services/booking-service.ts:getAdminDashboardData`, which uses the `_sum.total` field. The shape is real but unnamed.

### Gap 2 — `data/review-dto.ts:4`

```ts
export async function getReviewsDTO(courtDbId: number) {
  const reviews = await prisma.review.findMany({
    where: { courtId: courtDbId },
    include: { user: true },
    orderBy: { createdAt: 'desc' },
  });

  return reviews.map((r) => ({
    id: r.uuid,
    courtId: r.courtId.toString(),
    userId: r.userId,
    userName: r.user.name,
    rating: Number(r.rating),
    comment: r.comment,
    createdAt: r.createdAt.toISOString(),
  }));
}
```

No return type. The shape exists in code but is not named. Consumers (`app/(public)/courts/[id]/page.tsx`) use the implicit shape.

### `data/dto-helpers.ts` — auth helpers in the wrong file

```ts
// data/dto-helpers.ts (current)
export async function requirePermission(key: PermissionString): Promise<void> {
  const session = await getSessionUserDTO();
  if (!session) {
    throw new Error('Unauthorized');
  }
  const perms = await getUserPermissions(session.id);
  if (!hasPermission(perms, key)) {
    throw new Error(`Forbidden: missing permission "${key}"`);
  }
}

export async function can(
  userId: string,
  perm: PermissionString
): Promise<boolean> {
  const userPerms = await getUserPermissions(userId);
  return hasPermission(userPerms, perm);
}
```

These two functions are not DTO utilities — they're auth/business-logic primitives. They should live in `lib/services/`, not `data/dto-helpers.ts`.

### Carve-out (preserved)

The 3 internal building blocks (`findOperatingHoursForDay`, `findConfirmedBookingsForCourtDate`, `findBlockedSlotsForCourt`) keep their current Prisma-row shape. The prior plan carved them out; this plan preserves that decision.

## Approach

1. **Create `lib/services/permission-service.ts`** with `requirePermission` and `can`. `hasPermission` (the sync primitive) **stays in `data/dto-helpers.ts`** — it's a pure helper used by `can` and by `lib/services/page-service.ts:getVisiblePagesForUser`.

2. **Add the new types to `data/dto-types.ts`** (not in the per-domain DTO files):
   - `BookingRevenueAggregate` — the result of `aggregateRevenueInRange`
   - `ReviewDTO` — the result of `getReviewsDTO`

3. **Add the explicit return types** to the 2 gap functions.

4. **Update all callers** of `requirePermission` and `can` to import from the new service.

## Affected Files

| File | Change |
|---|---|
| `lib/services/permission-service.ts` | **New.** Contains `requirePermission` and `can` (verbatim from `data/dto-helpers.ts`). Imports `getSessionUserDTO` from `@/data/auth`, `getUserPermissions` from `@/data/permissions-dto`, and `hasPermission` from `@/data/dto-helpers` (the sync primitive stays in `dto-helpers.ts`). |
| `data/dto-helpers.ts` | **Remove** the `requirePermission` and `can` functions. The file now only contains: formatters (`formatDate`, `formatTime`, `parseLocalDate`, `parseTimeOfDay`), mappers (`mapBookingToDetailDTO`, `mapStatusToUI`, `toDTO`, `toNavDTO`), the path-matching primitives (`hasPermission`, `matchGlob`, `scoreSpecificity`), and the `BookingStatus` re-export. |
| `data/dto-types.ts` | **Add** `BookingRevenueAggregate` and `ReviewDTO` interfaces. |
| `data/booking-dto.ts` | **Remove** the locally-defined `BookingRevenueAggregate` (moved to `dto-types.ts`). Add the explicit `Promise<BookingRevenueAggregate>` return type to `aggregateRevenueInRange`. |
| `data/review-dto.ts` | **Remove** the locally-defined `ReviewDTO` (moved to `dto-types.ts`). Add the explicit `Promise<ReviewDTO[]>` return type to `getReviewsDTO`. |
| `lib/services/booking-service.ts` | Update import: `requirePermission` from `@/data/dto-helpers` → `@/lib/services/permission-service`. |
| `lib/services/availability-service.ts` | Update import: `requirePermission` from `@/data/dto-helpers` → `@/lib/services/permission-service`. |
| `lib/services/page-service.ts` | Update import: `requirePermission` from `@/data/dto-helpers` → `@/lib/services/permission-service`. (`hasPermission` stays imported from `@/data/dto-helpers` — it's the sync primitive.) |
| `app/(protected)/admin/rbac/page.tsx` | Update import: `can` from `@/data/dto-helpers` → `@/lib/services/permission-service`. |
| `lib/actions/auth-actions.ts` | Update import: `can` from `@/data/dto-helpers` → `@/lib/services/permission-service`. |
| (other) | No change. The 3 internal building blocks in `booking-dto.ts` are intentionally left as Prisma rows per the prior carve-out. |

## Code Changes

### Before / after — `lib/services/permission-service.ts` (new file)

```ts
// new file — lib/services/permission-service.ts
import 'server-only';

import { getSessionUserDTO } from '@/data/auth';
import { hasPermission } from '@/data/dto-helpers';
import { getUserPermissions } from '@/data/permissions-dto';
import type { PermissionString } from '@/lib/auth/permissions-seed';

/**
 * Throw if the current session user lacks the given permission key.
 * Throws `Error('Unauthorized')` if no session; throws
 * `Error('Forbidden: missing permission "X"')` if the user lacks the key.
 */
export async function requirePermission(key: PermissionString): Promise<void> {
  const session = await getSessionUserDTO();
  if (!session) {
    throw new Error('Unauthorized');
  }
  const perms = await getUserPermissions(session.id);
  if (!hasPermission(perms, key)) {
    throw new Error(`Forbidden: missing permission "${key}"`);
  }
}

/**
 * Check if a specific user has a given permission. Returns `true` if the
 * user has the key (or a matching wildcard parent).
 */
export async function can(
  userId: string,
  perm: PermissionString
): Promise<boolean> {
  const userPerms = await getUserPermissions(userId);
  return hasPermission(userPerms, perm);
}
```

### Before / after — `data/dto-helpers.ts` (remove the 2 functions)

```ts
// before — exports requirePermission and can
export async function requirePermission(key: PermissionString): Promise<void> { ... }
export async function can(userId: string, perm: PermissionString): Promise<boolean> { ... }

// after — removed. dto-helpers.ts now only has formatters, mappers,
//         hasPermission (sync), and the path-matching primitives.
```

The file's `getSessionUserDTO` and `PermissionString` imports can be removed (they were only used by the two moved functions). `getUserPermissions` import can also be removed.

### Before / after — `data/dto-types.ts` (add the 2 new types)

```ts
// data/dto-types.ts (additions — appended below the existing
// PrismaBookingWithCourtAndUser type)
import type { Decimal } from '@/prisma/generated/prisma/client';   // already imported
import { BookingStatus } from '@/prisma/generated/prisma/enums';     // already imported

// (new) Result of booking-dto.ts:aggregateRevenueInRange
export interface BookingRevenueAggregate {
  _sum: { total: Decimal | null };
}

// (new) Result of review-dto.ts:getReviewsDTO
export interface ReviewDTO {
  id: string;
  courtId: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}
```

### Before / after — `data/booking-dto.ts:122-128`

```ts
// before
export async function aggregateRevenueInRange(where: Prisma.BookingWhereInput) {
  return prisma.booking.aggregate({ where, _sum: { total: true } });
}
```

```ts
// after
import { BookingRevenueAggregate } from './dto-types';

export async function aggregateRevenueInRange(
  where: Prisma.BookingWhereInput
): Promise<BookingRevenueAggregate> {
  return prisma.booking.aggregate({ where, _sum: { total: true } });
}
```

### Before / after — `data/review-dto.ts:1-20`

```ts
// before — no return type
export async function getReviewsDTO(courtDbId: number) {
  /* ... */
  return reviews.map(/* inline shape */);
}
```

```ts
// after — explicit return type
import { ReviewDTO } from './dto-types';

export async function getReviewsDTO(courtDbId: number): Promise<ReviewDTO[]> {
  /* ... */
  return reviews.map(/* same shape, now typed via ReviewDTO */);
}
```

### Before / after — `lib/services/booking-service.ts:4` (import switch)

```ts
// before
import { requirePermission } from '@/data/dto-helpers';
```

```ts
// after
import { requirePermission } from '@/lib/services/permission-service';
```

Same change in `lib/services/availability-service.ts:3` and `lib/services/page-service.ts:4`. The `hasPermission` import in `page-service.ts:4` stays as-is (it's the sync primitive, still in `dto-helpers.ts`).

### Before / after — `app/(protected)/admin/rbac/page.tsx:3` and `lib/actions/auth-actions.ts:21`

```ts
// before
import { can } from '@/data/dto-helpers';
```

```ts
// after
import { can } from '@/lib/services/permission-service';
```

## Steps

- [x] 1. **Created `lib/services/permission-service.ts`** with the 2 functions (verbatim from `dto-helpers.ts`).
- [x] 2. **Edited `data/dto-helpers.ts`** — removed `requirePermission` and `can`; removed the `getSessionUserDTO`, `getUserPermissions`, `PermissionString`, and `SessionUserDTO` imports (no longer used in this file). `hasPermission` (sync primitive) stays.
- [x] 3. **Edited `data/dto-types.ts`** — added `BookingRevenueAggregate` and `ReviewDTO` interfaces at the end of the file (with JSDoc explaining their origin).
- [x] 4. **Edited `data/booking-dto.ts`** — added `import type { BookingRevenueAggregate } from './dto-types';` and the `Promise<BookingRevenueAggregate>` return type to `aggregateRevenueInRange`.
- [x] 5. **Edited `data/review-dto.ts`** — added `import type { ReviewDTO } from './dto-types';` and the `Promise<ReviewDTO[]>` return type to `getReviewsDTO`.
- [x] 6. **Updated 5 importers** of `requirePermission` and `can`:
   - `lib/services/booking-service.ts:4` — `requirePermission` now from `@/lib/services/permission-service`.
   - `lib/services/availability-service.ts:3-4` — split: `parseLocalDate, parseTimeOfDay` from `@/data/dto-helpers`; `requirePermission` from `@/lib/services/permission-service`.
   - `lib/services/page-service.ts:5-6` — split: `hasPermission, matchGlob, scoreSpecificity` from `@/data/dto-helpers`; `can, requirePermission` from `@/lib/services/permission-service`.
   - `app/(protected)/admin/rbac/page.tsx:3` — `can` from `@/lib/services/permission-service`.
   - `lib/actions/auth-actions.ts:21` — `can` from `@/lib/services/permission-service`.
- [x] 7. **Verify** — `npx tsc --noEmit` returns 0 new errors (same 11 pre-existing). `npm run lint` returns 36 problems (down from 37 — I fixed a pre-existing unused-import warning in `dto-helpers.ts`). MCP error gate: `get_errors` returns `{"configErrors":[],"sessionErrors":[]}`; `mysql test_connection` healthy; `SELECT 1 AS ok` returns 1. Final grep: `requirePermission` and `can` are imported only from `@/lib/services/permission-service` (defined once, used in 3 service files + 2 non-service files).

## Risks

- **Larger than the original 3-step plan** — 7 steps now (added the auth-helpers move + the type-file consolidation).
- **Two cross-file moves at once** — moving the functions AND moving the type definitions. Mitigation: the changes are mechanical; tsc catches every import or type mismatch.
- **`hasPermission` (sync primitive) stays in `dto-helpers.ts`** — it's used by both `can` (now in services) and `getVisiblePagesForUser` (in page-service). Keeping it in `dto-helpers.ts` means `permission-service.ts` imports from `dto-helpers.ts` — a slight layering quirk. The alternative (also move `hasPermission` to the new service) would require moving its 5 callers too. Out of scope here.
- **Pre-existing errors** — 11 tsc errors and 37 lint problems in unrelated files are out of scope. The plan does not introduce any new ones.
- **The 3 internal building blocks in `booking-dto.ts` remain as Prisma rows** — the prior plan's carve-out is preserved. If the user later wants strict reading, a follow-up plan can type them with new DTOs.

## Verification Strategy

1. **Type check** — `npx tsc --noEmit` returns 0 new errors. The 11 pre-existing errors in unrelated files are out of scope.
2. **Lint** — `npm run lint` returns 0 new warnings. The 37 pre-existing problems are out of scope.
3. **Final grep** — `grep -nE "from ['\"]@?/data/dto-helpers['\"]" -- "*.ts" "*.tsx"` should show that `lib/services/*` files import only `hasPermission` from `dto-helpers` (not `requirePermission` or `can`). `grep -nE "requirePermission|can" lib/services/` should show the functions defined in `permission-service.ts` only.
4. **MCP error gate** — `get_errors` returns `{"configErrors":[],"sessionErrors":[]}`; `mysql test_connection` healthy; `SELECT 1 AS ok` returns 1.
5. **Live smoke (optional)** — visit `/admin/rbac` (uses `can`), `/admin/bookings` (uses `requirePermission` via the service), `/courts/[id]` (public — uses `getReviewsDTO` with the new typed return). No regression expected.

## Deviations

- **`data/dto-helpers.ts` lost more imports than the plan listed.** The plan said to remove `getSessionUserDTO` and `PermissionString`. I also removed `getUserPermissions` and the `SessionUserDTO` type import (both were only used by the moved functions). This was a clean-up win — the file now has only the imports it actually needs.

- **Lint improved by 1 problem** (37 → 36). Pre-existing `unused-vars` warnings in `dto-helpers.ts` were resolved by the import cleanup. No new lint issues introduced.

- **Post-tool typecheck hook fired twice with stale reads** (claimed missing imports that were in fact present, and missing types that were in fact defined). Each time, a re-run of `tsc --noEmit` confirmed the file was clean. No code changes needed; just stale hook reads.
