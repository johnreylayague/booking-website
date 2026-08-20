# Layered Architecture

## Layer Chain (Strict One-Way)

```
page.tsx  →  services/  →  data/
```

- **Page files** call only `services/` — never `data/` directly.
- **Service files** call only `data/` — never another service's internals.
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

```ts
export async function getCustomerDashboardData(userId: number) {
  const userResult = await getSessionUserDTO(); // ← from data/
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
- **Queries in data/** — Prisma queries live in `data/`, not scattered in services.
- **Logic visible in service** — filtering, arithmetic, and transformations are written inline where the service function is called.
- **Typed `ServiceResult<T>`** — `data` + `message` always accessible at page level, no abstraction hiding the shape.
