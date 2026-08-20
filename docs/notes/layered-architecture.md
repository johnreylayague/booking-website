# Layered Architecture

## Layer Chain (Strict One-Way)

```
page.tsx  →  services/  →  data/
```

- **Page files** call only `services/` — never `data/` directly.
- **Service files** call only `data/` — never another service's internals.
- **No cross-layer skipping.**

---

## Service Functions — Inline All Data Logic

All Prisma queries, DTO mapping, and date computations live **inside** the service function body. No delegation to `@/data/booking-dto/*` helper files from a service.

Package imports (`date-fns`, Prisma client, etc.) used inline within the function.

### ❌ Don't — delegation to external DTO helper

```ts
import { findCustomerNextBooking } from '@/data/booking-dto';

export async function getCustomerDashboardData(userId: number) {
  // ❌ external helper hides the query
  const nextBooking = await findCustomerNextBooking(userId);
}
```

### ✅ Do — inline query inside service

```ts
export async function getCustomerDashboardData(userId: number) {
  // ✅ inline Prisma call — query visible here
  const nextBooking = await db.booking.findFirst({
    where: { userId, status: 'CONFIRMED' },
    orderBy: { date: 'asc' },
  });

  // ✅ inline date logic
  const reviewable = await db.booking.findMany({
    where: { userId, status: 'COMPLETED' },
  });
  const pending = reviewable.filter((b) =>
    isAfter(new Date(), addDays(new Date(b.date), 14))
  );
}
```

---

## Page — Unwrap `ServiceResult<T>` Inline

Call the service, then immediately destructure with type guards. No helper to extract data — unwrap inline at every call site.

### ❌ Don't — helper unwrap

```tsx
// ❌ abstraction hides the shape
const { nextBooking } = unwrapDashboardResult(await getCustomerDashboardData());
```

### ✅ Do — inline unwrap with typed type guards

```tsx
const result = await getCustomerDashboardData();

if (result.type === ActionResult.UNAUTHORIZED) {
  throw new Error(result.message);
}
if (result.type === ActionResult.UNEXPECTED) {
  throw new Error(result.message);
}
if (result.type !== ActionResult.SUCCESS) {
  throw new Error('Unexpected error');
}

const {
  nextBooking,
  pendingReviewCount,
  firstCourt,
  firstName,
  userFullName,
} = result.data;
```

---

## Why

- **Consistency** — strict one-way chain, no skipping layers.
- **Single responsibility per layer** — page is thin JSX, service is orchestration, data is queries.
- **No hidden logic** — all data logic is visible inside the service function.
- **Typed `ServiceResult<T>`** — `data` + `message` always accessible at page level, no abstraction hiding the shape.
