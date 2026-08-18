# Services, Data & Routes — Conventions

Companion to `docs/notes/code-format.md` (cross-cutting code style). This doc captures how we shape code in the `data/`, `services/`, and route (`page.tsx`, `layout.tsx`, `error.tsx`, `loading.tsx`, `not-found.tsx`) layers.

---

## 1. Layer flow

```
page.tsx / layout.tsx / action → @/services/<name>-service → @/data/<name>-dto → @/lib/prisma
```

One-way. Pages never import DTOs. Services never call Prisma directly. DTOs never import services.

---

## 2. `data/` folder

**File layout**
- `data/*-dto.ts` — DAL functions (the `-dto` suffix is the standard)
- `data/dto-types.ts` — internal-only DTO interfaces (server side)
- `lib/dto/<domain>.ts` — DTOs that also reach the client
- `data/dto-helpers.ts` — pure utilities (`formatDate`, `parseJsonStringArray`, `getYmdPht`, …)
- `data/auth.ts` — one exception, no `-dto` suffix

**File header** — every DAL file starts with:
```ts
import 'server-only';
import { prisma } from '@/lib/prisma';
```

**Function prefixes**

| Prefix | Use for | Example |
|--------|---------|---------|
| `find*` | `findMany` / `findUnique` / `findFirst` | `findBookingByRef`, `findCustomerBookings` |
| `get*` | Single-entity getter | `getCourtDTO`, `getLandingStatsDTO` |
| `count*` | `prisma.count()` | `countBookingsInRange` |
| `aggregate*` | `prisma.aggregate` / `groupBy` | `aggregateRevenueInRange` |
| `create*Record` | Insert | `createBookingRecord` |
| `update*` | Update | `updateBookingStatus` |
| `mark*` | State transition | `markBookingCheckedIn` |
| `delete*Record` | Delete | `deleteBlockedSlotRecord` |

**Read pattern** — return typed DTO, map inline, never return raw Prisma rows.

```ts
export async function findCustomerBookings(userId: string): Promise<CustomerBookingDTO[]> {
  const rows = await prisma.booking.findMany({
    where: { profile: { userId } },
    orderBy: { date: 'desc' },
    include: { court: { select: { id: true, uuid: true, name: true } } },
  });
  return rows.map((b) => ({
    id: b.id,
    referenceNumber: b.referenceNumber,
    date: formatDate(b.date),
    subtotal: Number(b.subtotal),
  }));
}
```

Reference: `data/booking-dto.ts:findCustomerBookings`. Cache read-heavy functions with `import { cache } from 'react'`.

**Filter pattern** — composable spread, one filter per object:

```ts
const dateFilter   = { date: cashierDateWhere(params) };
const statusFilter = params.statuses.length ? { status: { in: params.statuses } } : {};
const channelFilter = params.channel === 'online' ? { profile: { userId: { not: null } } } : {};
const searchFilter = params.search ? { OR: [{ referenceNumber: { contains: params.search } }] } : {};

const rows = await prisma.booking.findMany({
  where: { ...dateFilter, ...statusFilter, ...channelFilter, ...searchFilter },
});
```

Reference: `data/booking-dto.ts:findCashierBookingsForDate`.

**Conversions before crossing the boundary:**
- `Decimal` → `Number(...)`
- `@db.Json` → `parseJsonStringArray` / `parseJsonCoordinates` from `data/court-dto.ts`
- `Date` / `@db.Date` / `@db.Time` → `formatDate` / `formatTime` from `data/dto-helpers.ts`

---

## 3. `services/` folder

**File header** — always `import 'server-only';` first.

Three return shapes. Pick by purpose:

| Return shape | Use when |
|--------------|----------|
| `Promise<T \| RequirePermissionResult>` | Auth-gated read/write; page handles 401/403 |
| `Promise<ServiceResult<T>>` | Service owns session → data pipeline (dashboard, profile) |
| `Promise<T>` + `throw new QueryError(...)` | Read-only aggregate where parent layout already gated access |

**Auth-gated read** (Pattern 1) — reference `services/booking-service.ts:60-69`:

```ts
export async function getBookingForView(ref: string): Promise<BookingConfirmationDTO | null | RequirePermissionResult> {
  const result = await requirePermission(PERMISSIONS.BOOKINGS_VIEW);
  if (result.type !== ActionResult.SUCCESS) return result;
  return findBookingByRef(ref);
}
```

**Self-contained result** (Pattern 2) — reference `services/customer-dashboard-service.ts:21-67`:

```ts
export async function getCustomerDashboardData(): Promise<ServiceResult<NextBookingData>> {
  try {
    const user = await getSessionUserDTO();
    if (!user) return { type: ActionResult.UNAUTHORIZED, data: null, message: 'Login required.' };
    const [nextBooking, pendingReviewCourts] = await Promise.all([
      findCustomerNextBooking(user.id),
      findCustomerPendingReviewCourts(user.id, new Date()),
    ]);
    return { type: ActionResult.SUCCESS, data: { nextBooking, /* ... */ }, message: 'ok' };
  } catch (error) {
    return { type: ActionResult.UNEXPECTED, data: null, message: error instanceof Error ? error.message : 'unexpected' };
  }
}
```

**Read-only aggregate** (Pattern 3) — reference `services/landing-service.ts:33-42`:

```ts
export async function getLandingPageData(): Promise<LandingPageData> {
  let statsDto, courtsDto;
  try {
    [statsDto, courtsDto] = await Promise.all([
      getLandingStatsDTO(),
      getLandingCourtsDTO({ page: 1, pageSize: 20 }),
    ]);
  } catch (error) {
    throw new QueryError(`getLandingPageData failed: ${error instanceof Error ? error.message : String(error)}`);
  }
  return { stats, courts: courtsDto.items };
}
```

**Errors** — always throw typed classes from `@/lib/errors` (`QueryError`, `ForbiddenError`, `UnauthorizedError`, `InvariantError`, `RbacPolicyError`). Never `throw new Error(...)`. Never `withErrorHandling`. Business-rule violations after the auth gate → `throw new ForbiddenError(...)`. Wrap aggregate failures with a caller label so error-boundary logs are readable.

For optional secondary calls, wrap individually so a single failure doesn't break the page:

```ts
let reviews: ReviewDTO[] = [];
try { reviews = await getReviewsDTO(courtUuid); } catch { /* degrade to empty */ }
```

---

## 4. Route files

### `page.tsx`

Only `export default async function Page()`. Extract everything else to `./_components/` and `./_lib/`.

Three consumption patterns:

**A. ServiceResult narrowing + redirect/throw** — reference `app/(protected)/customer/page.tsx:13-29`:

```tsx
const result = await getCustomerDashboardData();
if (result.type === ActionResult.UNAUTHORIZED) redirect(FORBIDDEN_PATH);
if (result.type === ActionResult.UNEXPECTED) throw new Error(result.message);
const { nextBooking, /* ... */ } = result.data;
```

**B. Typed-error throw** — when `error.tsx` needs to branch on `error.name`:

```tsx
if (result.type === 'unauthorized') throw new SessionExpiredError(result.message);
if (result.type === 'forbidden')    throw new ForbiddenPageError(result.message);
```

Reference: `app/(protected)/admin/page.tsx`.

**C. Plain destructure** — when parent layout already gated access:

```tsx
const { items, total, totalPages } = await getAdminBookingsAction({ /* ... */ });
```

Reference: `app/(protected)/admin/bookings/page.tsx`, `app/(public)/page.tsx`.

`redirect()` belongs only in pages/layouts — never in services/data/actions. Async params come as a Promise: `const params = await searchParams;` (never `(await searchParams).page`).

### `layout.tsx`

Two flavors:
- **Auth gate** — `app/(protected)/layout.tsx` runs `requirePageAccess(pathname)`, maps `PageAccessResult` branches to `redirect(...)`.
- **Chrome only** — `app/(public)/layout.tsx`, `app/(protected)/customer/layout.tsx` — just Navbar + main + Footer.

Store the deny target first, then `redirect()` after the switch:

```tsx
const result = await requirePageAccess(pathname);
if (result.type === ActionResult.SUCCESS) return <>{children}</>;

let denyRedirect: string | null = null;
if (result.type === ActionResult.UNAUTHORIZED) denyRedirect = `${login}?callbackUrl=...`;
else if (result.type === ActionResult.FORBIDDEN) denyRedirect = FORBIDDEN_PATH;

if (denyRedirect) redirect(denyRedirect);
return <>{children}</>;
```

Reference: `app/(protected)/layout.tsx:32-79`. Root `app/layout.tsx` is a server component with `next/font`, `<TooltipProvider>`, `<Toaster>`.

### `error.tsx`

Must be `'use client'`. Props: `{ error: Error & { digest?: string }, unstable_retry: () => void }`. Always log via `useEffect(() => console.error('[Error]', error), [error])`. Branch on `error.name` for typed errors (`SessionExpiredError` → "Sign in again" link, `ForbiddenPageError` → "Go home" link). Default branch uses `<Button onClick={unstable_retry}>Try Again</Button>`. Show stack trace + digest only when `process.env.NODE_ENV === 'development'`. Reference: `app/(protected)/admin/error.tsx`. Customer error uses a single `<Empty>`-state UI for all error types — reference `app/(protected)/customer/error.tsx`.

### `loading.tsx`

Server component (no `'use client'`). Static header + skeleton from `_components/`:

```tsx
export default function Loading() {
  return (
    <div className="space-y-6">
      <div>{/* static header */}</div>
      <CourtsTableSkeleton />
    </div>
  );
}
```

Reference: `app/(protected)/admin/courts/loading.tsx`.

### `not-found.tsx`

Pure presentational 404, no data fetching, no `'use client'`. Renders inside parent layout (sidebar stays visible). Triggered by `[...slug]/page.tsx` catch-all. Reference: `app/(protected)/admin/not-found.tsx`.

---

## 5. Cheat-sheet

| Pattern | Folder | First-line | Reads from | Throws / Returns |
|---------|--------|------------|------------|------------------|
| DAL read | `data/*-dto.ts` | `import 'server-only';` | `@/lib/prisma` | DTO or `null` |
| DAL write | `data/*-dto.ts` | `import 'server-only';` | `@/lib/prisma` | Prisma errors only |
| Service (auth-gated) | `services/*-service.ts` | `import 'server-only';` | `@/data/*`, `@/services/permission-service` | `ForbiddenError`; returns `RequirePermissionResult` for auth |
| Service (self-contained) | `services/*-service.ts` | `import 'server-only';` | `@/data/*` | Returns `ServiceResult<T>` (never throws) |
| Service (aggregate) | `services/*-service.ts` | `import 'server-only';` | `@/data/*` | `QueryError` |
| Action | `actions/*-actions.ts` | `'use server'` | `@/services/*` | `BaseActionResult<TValidation>` |
| Page | `app/.../page.tsx` | none | `@/services/*`, `./_components`, `./_lib` | `redirect(...)`, typed `Error` |
| Layout (auth gate) | `app/(protected)/layout.tsx` | none | `services/page-service` | `redirect(...)` |
| Layout (chrome) | `app/.../layout.tsx` | none | Navbar/Footer | none |
| Error | `app/.../error.tsx` | `'use client'` | `@/lib/errors` types | none |
| Loading | `app/.../loading.tsx` | none | `./_components` | none |
| Not-found | `app/.../not-found.tsx` | none | `next/link` | none |

---

## 6. When adding a new service — checklist

1. First line `import 'server-only';`.
2. Pick a return shape (§3 table).
3. If gated: first call is `requirePermission(...)`; check `result.type !== ActionResult.SUCCESS` before calling DTOs.
4. Wrap aggregates in one outer `try/catch` → `throw new QueryError('<serviceName> failed: ...')`.
5. Business-rule violations after the gate → `throw new ForbiddenError(...)` from `@/lib/errors`. Never `throw new Error(...)`.
6. Page consumer matches the return shape — Pattern A / B / C in §4.
