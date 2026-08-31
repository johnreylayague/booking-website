# Layered Architecture

## Layer Chain (Strict One-Way)

```
page.tsx  →  services/  →  data/  →  prisma
actions/  →  services/  →  data/  →  prisma
```

- **Page files** call only `services/` — never `data/` directly.
- **Action files** call only `services/` — never `data/` directly. Form actions parse input, call a service, and map the result union to the action response.
- **Service files** call only `data/` — never another service's internals.
- **`data/` files** are the only layer that imports `prisma` — DB queries and `$transaction` calls stay here.
- **No cross-layer skipping.**

---

## Service Functions — Inline Filtering, Arithmetic, Transformations

Queries stay in `data/` files. The service function calls data-layer functions and performs **filtering, arithmetic, and transformations** inline — not extracted to helper files.

### ❌ Don't — extract filtering/arithmetic to a helper

```ts
// ❌ service calls a helper instead of inline logic
const pendingCount = computePendingCount(pendingReviewCourts);

// helpers/compute-pending-count.ts
export function computePendingCount(courts: Court[]) {
  return courts.filter(...).length; // ← logic hidden in another file
}
```

### ✅ Do — inline filtering/arithmetic in service

````ts
export async function getCustomerDashboardData(): Promise<GetCustomerDashboardResult> {
  try {
    const userResult = await getSessionUserDTO(); // ← from data/
    if (!userResult) {
      return {
        type: ActionResult.UNAUTHORIZED,
        data: null,
        message: 'Please log in.',
      };
    }

    const nextBooking = await findCustomerNextBooking(userResult.id); // ← query in data/
    const pendingReviewCourts = await findCustomerPendingReviewCourts(userResult.id, new Date()); // ← query in data/

    // ✅ inline filtering
    const pendingReviewCount = pendingReviewCourts.length;

    // ✅ inline array logic
    const firstCourt = pendingReviewCourts[0] ?? null;

    // ✅ inline arithmetic
    const total = selectedDuration * court.pricePerHour;

    // ✅ inline transformation
    const firstName = userResult?.name?.split(' ')[0] ?? 'there';

    return {
      type: ActionResult.SUCCESS,
      data: { nextBooking, pendingReviewCount, firstCourt, firstName },
      message: 'Dashboard loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error ? error.message : 'An unexpected error occurred.',
    };
  }
}

### ❌ Don't — nest try/catch around each step

```ts
// ❌ each step has its own try/catch
try {
  const user = await getSessionUserDTO();
  try {
    const court = await getCourtById(uuid);
    // ...
  } catch {
    // ...
  }
} catch {
  // ...
}
````

### ✅ Do — one try/catch wrapping the whole flow

```ts
try {
  const user = await getSessionUserDTO();
  const court = await getCourtById(uuid);
  // ...
  return {
    type: ActionResult.SUCCESS,
    data: {/* ... */},
    message: 'Loaded.',
  };
} catch (error) {
  return {
    type: ActionResult.UNEXPECTED,
    data: null,
    message:
      error instanceof Error ? error.message : 'An unexpected error occurred.',
  };
}
```

### ❌ Don't — `as` cast to force types

```ts
// ❌ force a nullable return into a non-null shape
const court = (await getCourtById(uuid)) as CourtDTO;

// ❌ double-cast null to satisfy `data: T`
return {
  type: ActionResult.NO_MATCHING_PAGE,
  data: null as unknown as CourtDetailPageData,
  message: '...',
};
```

### ✅ Do — let TS narrow; use `NOT_FOUND` for null data

```ts
// ✅ trust the narrow after the null guard
const court = await getCourtById(uuid);
if (!court) {
  return {
    type: ActionResult.NOT_FOUND, // data: null is part of the contract
    data: null,
    message: `Court not found: ${uuid}`,
  };
}
// court is now non-null — use directly
```

````

---

## Result Types — Composable Per-Branch

Each service returns a **narrow union of per-branch result types** composed from `@/utils/action-result`. No generic `ServiceResult<T>` — services declare the exact branches they emit.

### Shared types

| Type | `data` | When to use |
| --- | --- | --- |
| `SuccessResult<T>` | `T` | Happy path. `T` is the page-data payload. |
| `UnauthorizedResult` | `null` | No session / signed-out. |
| `ForbiddenResult` | `null` | Authenticated but lacks permission. |
| `NoMatchingPageResult<T>` | `T` | Page-access flow (e.g. `page-service.ts` → `layout.tsx` role redirect). Carries a typed payload (e.g. `perms`) so consumers can route. |
| `NotFoundResult` | `null` | Generic resource missing (e.g. `court-detail-service.ts` → `notFound()`). Use when the failure is "no row" — not page-access. |
| `UnexpectedResult` | `null` | Thrown/unhandled — wraps the `try/catch` body. |
| `VALIDATION` / `CONFLICT` / `OUT_OF_HOURS` | (action-layer) | Server-action results — see `ValidationResult<T>` and `ConflictResult<T>` above. |

### Composing a service result

Pick only the branches the function actually returns. Example — `court-detail-service.ts`:

```ts
import type {
  SuccessResult,
  NotFoundResult,
  UnexpectedResult,
} from '@/utils/action-result';

export type GetCourtDetailPageResult =
  | SuccessResult<CourtDetailPageData>
  | NotFoundResult
  | UnexpectedResult;
````

Example — `customer-booking-service.ts` (auth-gated, can never return `UNAUTHORIZED`):

```ts
export type GetCustomerBookingsPageResult =
  SuccessResult<CustomerBookingsPageData> | ForbiddenResult | UnexpectedResult;
```

Rule of thumb: if `data` would be meaningless, choose a `data: null` variant instead of fabricating one with `as`.

---

## Page — Unwrap Result Union Inline

Call the service, then immediately destructure with type guards. No helper to extract data — unwrap inline at every call site.

### ❌ Don't — helper unwrap

```tsx
// ❌ abstraction hides the shape
const { nextBooking } = unwrapDashboardResult(await getCustomerDashboardData());
```

### ✅ Do — inline unwrap with typed type guards

Each branch the service actually returns gets one explicit guard. After the last `throw`, TS narrows `result.data` to the `SUCCESS` branch — no fallback `!== SUCCESS` check is needed (narrow unions make it dead code).

```tsx
const result = await getCustomerDashboardData();

if (result.type === ActionResult.UNAUTHORIZED) {
  throw new Error(result.message);
}
if (result.type === ActionResult.UNEXPECTED) {
  throw new Error(result.message);
}

const { nextBooking, pendingReviewCount, firstCourt, firstName, userFullName } =
  result.data;
```

Two-branch union (`SuccessResult<T> | UnexpectedResult`):

```tsx
const result = await getCustomerBookingsPageData();

if (result.type === ActionResult.UNEXPECTED) {
  throw new Error(result.message);
}

const { upcoming, checkedIn, completed, cancelled, noShow } = result.data;
```

---

## Why

- **Consistency** — strict one-way chain, no skipping layers.
- **`prisma` contained in `data/`** — only `data/` files import `prisma`; `services/` and `actions/` are pure business logic.
- **Queries in data/** — Prisma queries and `$transaction` calls live in `data/`, not scattered in services.
- **Logic visible in service** — filtering, arithmetic, and transformations are written inline where the service function is called.
- **Honest narrowing** — each service declares the branches it actually returns; consumers narrow against a tight union, not a wider shared one.
- **Typed result union** — `data` + `message` always accessible at page level, no abstraction hiding the shape.
- **Tight unions drop dead guards** — with narrow per-branch unions, the `!== SUCCESS` fallback check is dead code; TS narrows `result.data` after the explicit per-branch `throw`s.
