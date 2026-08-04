# Code Format

## Overview

This document is the single home for code format and style conventions used across the project. Add new rules as numbered sections below so the team has one place to look for formatting decisions.

---

## 1. JSX `.map()` Callbacks — Always Use Explicit `return`

### Rule

When using `.map()` (or other array methods like `.filter()`, `.flatMap()`) to render JSX, always use a **block-body** arrow function with an explicit `return` statement. Never use the concise-body implicit-return form.

### ❌ Don't — implicit return

```tsx
{items.map((item) => (
  <Row key={item.id} {...item} />
))}
```

### ✅ Do — explicit return

```tsx
{items.map((item) => {
  return (
    <Row key={item.id} {...item} />
  );
})}
```

### Why

- **Consistency** — all array callbacks share the same shape regardless of single vs. multi-line bodies.
- **Future-proof** — adding statements before the return (conditionals, hooks, logging) doesn't require refactoring the callback's outer shape.
- **Intent clarity** — the explicit `return` makes it obvious the callback produces a value.

### Applies to

- All `.map()`, `.filter()`, `.flatMap()` callbacks that return JSX in `.tsx` files.
- Any other array method that returns JSX elements.

### Reference

First applied at `app/(protected)/admin/page.tsx:121`.

## 2. Route-Scoped Code — `_lib/` for Helpers, `_components/` for Components

### Rule

Within a Next.js route segment, use two parallel private folders to separate concerns: `_components/` for React components (functions that return JSX) and `_lib/` for non-component code (pure functions, helpers, constants). Both folders are excluded from routing because of the leading underscore. Never place a pure helper in `_components/`; never place a JSX-returning component in `_lib/`.

### ❌ Don't — pure helper inside `_components/`

```tsx
// app/(protected)/admin/_components/status-badge.tsx
import type { BookingStatusDTO } from '@/lib/dto/booking';

export function getStatusBadgeVariant(status: BookingStatusDTO) {
  switch (status) {
    case 'upcoming':
      return 'default';
    // ...
  }
}
```

### ✅ Do — pure helper in `_lib/`

```ts
// app/(protected)/admin/_lib/status-badge.ts
import type { BookingStatusDTO } from '@/lib/dto/booking';

export function getStatusBadgeVariant(status: BookingStatusDTO) {
  switch (status) {
    case 'upcoming':
      return 'default';
    // ...
  }
}
```

```tsx
// app/(protected)/admin/_components/stat-card.tsx
export function StatCard({ title, value, icon: Icon }: { ... }) {
  return <Card>...</Card>;
}
```

### Why

- **Single responsibility per folder** — a reader opening `_components/` knows everything inside renders JSX; a reader opening `_lib/` knows everything inside is pure.
- **Searchability** — finding a status-to-variant mapping by mental model ("where do helpers live?") beats scanning by file name.
- **Avoids miscategorization** — a `tsx` extension on a file with no JSX is a smell; the folder rule makes the smell impossible by placement.
- **Scales per route** — each route segment owns its own `_components/` and `_lib/`, keeping related code local without forcing everything into a global `lib/`.

### Applies to

- All route segments under `app/` that have route-local components or helpers.
- Anything imported by two or more files inside the same route segment.

### Reference

First applied at `app/(protected)/admin/_lib/status-badge.ts` (moved out of `app/(protected)/admin/_components/status-badge.tsx`). Sibling component at `app/(protected)/admin/_components/stat-card.tsx`.

## 3. Page Files — One Function Only, Components in `_components/`

### Rule

A page file (e.g. `page.tsx`) must contain only the default-exported page function. Any other function or component defined inside the page file is a smell and must be extracted: React components (functions returning JSX) go to the route's `_components/` folder, and pure helpers go to the route's `_lib/` folder (see rule 2). The page file imports them by name.

### ❌ Don't — multiple functions in `page.tsx`

```tsx
// app/(protected)/admin/page.tsx
function StatCard({ title, value, icon: Icon }: { ... }) {
  return <Card>...</Card>;
}

function getStatusBadgeVariant(
  status: 'upcoming' | 'completed' | 'cancelled' | 'refunded'
) {
  switch (status) { ... }
}

export default async function AdminDashboardPage() { ... }
```

### ✅ Do — only the page function; components and helpers extracted

```tsx
// app/(protected)/admin/page.tsx
import { StatCard } from './_components/stat-card';
import { getStatusBadgeVariant } from './_lib/status-badge';

export default async function AdminDashboardPage() { ... }
```

```tsx
// app/(protected)/admin/_components/stat-card.tsx
export function StatCard({ title, value, icon: Icon }: { ... }) {
  return <Card>...</Card>;
}
```

### Why

- **One function per page file** — the page file describes the route, nothing else; scanning the file shows the page's structure in one read.
- **Reusability** — extracting a component makes it the natural import target for sibling pages in the same route.
- **Typed at the source** — typing helpers with real DTOs (e.g. `BookingStatusDTO`) catches missing cases at the helper, not at every call site.
- **Pairs with rule 2** — extracted components land in `_components/`, extracted helpers land in `_lib/`; together they form a complete separation.

### Applies to

- All `page.tsx` files under `app/`.
- Any top-level `function` or `const = (...) => ...` in a page file that does not belong to the page itself.

### Reference

---

## 4. Type Imports — Place at the Top, Not Inline

### Rule

Always declare type imports at the top of the file alongside the other imports. Do not use inline `import('module').Type` syntax inside type annotations — TypeScript allows it, but it fragments the import surface, makes the type hard to grep, and bypasses the normal import ordering.

### ❌ Don't — inline import inside a type annotation

```ts
export type PrismaBookingWithCourtAndUser = {
  // ...
  subtotal: import('@prisma/client/runtime/client').Decimal;
  convenienceFee: import('@prisma/client/runtime/client').Decimal;
  total: import('@prisma/client/runtime/client').Decimal;
  status: import('@/prisma/generated/prisma/enums').BookingStatus;
};
```

### ✅ Do — declare at the top, use by name

```ts
import type { Decimal } from '@prisma/client/runtime/client';
import { BookingStatus } from '@/prisma/generated/prisma/enums';

export type PrismaBookingWithCourtAndUser = {
  // ...
  subtotal: Decimal;
  convenienceFee: Decimal;
  total: Decimal;
  status: BookingStatus;
};
```

### Why

- **Greppable** — `grep "^import" data/dto-types.ts` shows every type the file depends on. Inline imports hide that.
- **Consistent with the rest of the codebase** — every other import in the project is top-level.
- **Lintable** — ESLint rules like `import/no-default-export`, `import/order`, and `no-duplicate-imports` work on top-level imports; inline imports bypass them.
- **No behavioral cost** — both forms compile to the same type; top-level is just easier to read.

### Applies to

All `.ts` and `.tsx` files. Especially `data/dto-types.ts` and any type-only files that re-export shapes from external modules.

### Reference

First applied at `data/dto-types.ts` — the `PrismaBookingWithCourtAndUser` type used four inline `import('…').*` references before being refactored to top-level imports.

First applied at `app/(protected)/admin/page.tsx`. Components extracted to `app/(protected)/admin/_components/stat-card.tsx`; helpers extracted to `app/(protected)/admin/_lib/status-badge.ts`.

## 5. Backend Folder Layout — Only data, services, actions

### Rule

The project uses a 3-layer backend structure. `data/` holds pure Prisma queries that return typed DTO shapes; `services/` adds auth (`requirePermission`, session check) and orchestrates DTO calls; `actions/` exposes `'use server'` wrappers around services. No additional backend layers (`repositories/`, `use-cases/`, `controllers/`, `gateways/`, `managers/`, etc.) should be introduced — extend one of the existing 3 instead.

### ❌ Don't — add a repositories/ layer

```
data/booking-dto.ts
data/booking-repository.ts   ← extra layer, splits the data access
services/booking-service.ts  ← auth + business rules
actions/booking-actions.ts   ← 'use server' wrapper
```

### ✅ Do — data + services + actions only

```
data/booking-dto.ts          ← pure prisma queries, returns typed DTOs
services/booking-service.ts  ← auth (requirePermission) + orchestration
actions/booking-actions.ts   ← 'use server' wrapper
```

### Why

- **Boundary clarity** — `data → services → actions` is the import direction. New layers break the rule and make it hard to tell where auth lives vs. where data lives.
- **Prevents over-engineering** — repositories/use-cases/controllers are abstractions over what `data/` already is. Adding them doubles the file count for no behavior gain.
- **Service layer is the auth gate** — putting auth in a `repositories/` or `gateways/` layer splits auth across two places. Keeping it in `services/` means one place to look.

### Applies to

All backend `*.ts` files. Folder additions under the project root for backend code must be one of `data/`, `services/`, or `actions/`.

### Reference

First applied at `data/booking-dto.ts` (query-focused DTO functions), `services/booking-service.ts` (auth + orchestration), `actions/booking-actions.ts` (`'use server'` wrapper).

## 6. DTO Interfaces — Central Type Registry in `data/dto-types.ts`

### Rule

All DTO interfaces returned by `data/*-dto.ts` functions live in `data/dto-types.ts`. Components, services, and actions import the types from this file (or from `lib/dto/<domain>.ts` for shapes shared with non-server code). No DTO interface is declared inside a `*-dto.ts` file — the DTO file is function implementations only.

### ❌ Don't — declare the interface inside the DTO file

```ts
// data/booking-dto.ts
export interface BookingConfirmationDTO {
  referenceNumber: string;
  courtName: string;
  venue: string;
  date: string;
  startTime: string;
  endTime: string;
  total: number;
}

export async function findBookingByRef(ref: string): Promise<BookingConfirmationDTO | null> {
  // ...
}
```

### ✅ Do — declare the interface in the central registry, import it

```ts
// data/dto-types.ts
export interface BookingConfirmationDTO {
  referenceNumber: string;
  courtName: string;
  venue: string;
  date: string;
  startTime: string;
  endTime: string;
  total: number;
}
```

```ts
// data/booking-dto.ts
import type { BookingConfirmationDTO } from './dto-types';

export async function findBookingByRef(ref: string): Promise<BookingConfirmationDTO | null> {
  // ...
}
```

### Why

- **One place to find every shape** — `grep "^export interface" data/dto-types.ts` lists the entire public contract. Inlining interfaces in DTO files spreads the contract across many files.
- **Prevents drift** — when two DTO files accidentally declare similar-but-different `BookingDTO` types, TypeScript treats them as distinct. Central registration forces a single canonical name.
- **Sharable with non-DTO code** — components and pages can import the type from `data/dto-types.ts` without pulling in the DTO file's `server-only` / Prisma surface (pairs with rule 5's layer separation).

### Applies to

All DTO interfaces returned by functions in `data/*-dto.ts`. Internal-only types (e.g. `Prisma.*GetPayload<{}>` row aliases) also live in `data/dto-types.ts` if they need to be shared between helpers.

### Reference

First applied at `data/dto-types.ts` — `BookingDTO`, `BookingConfirmationDTO`, `CourtDTO` were extracted out of `data/booking-dto.ts` and `data/dto-helpers.ts`.

## 7. Reusable DTO Helpers — `data/dto-helpers.ts`

### Rule

Formatters, parsers, mappers, and sync permission primitives used by `data/*-dto.ts` functions live in `data/dto-helpers.ts`. The file is domain-agnostic. DTO files import from it; nothing imports into it.

### ❌ Don't — inline a reusable helper inside a DTO file

```ts
// data/booking-dto.ts
export function formatTime(time: Date): string {
  return time.toString().slice(0, 5);
}

export async function findRecentBookings(limit: number): Promise<AdminBookingDTO[]> {
  const rows = await prisma.booking.findMany({...});
  return rows.map((b) => ({
    // ...
    startTime: formatTime(b.startTime),
    endTime: formatTime(b.endTime),
  }));
}
```

### ✅ Do — declare in `data/dto-helpers.ts`, import in the DTO file

```ts
// data/dto-helpers.ts
export function formatTime(time: Date): string {
  return time.toString().slice(0, 5);
}
```

```ts
// data/booking-dto.ts
import { formatTime } from './dto-helpers';

export async function findRecentBookings(limit: number): Promise<AdminBookingDTO[]> {
  const rows = await prisma.booking.findMany({...});
  return rows.map((b) => ({
    // ...
    startTime: formatTime(b.startTime),
    endTime: formatTime(b.endTime),
  }));
}
```

### Why

- **Single home for shared logic** — if `formatDate` is needed by `booking-dto.ts` and `availability-dto.ts`, defining it once in `dto-helpers.ts` means one fix touches both consumers.
- **Keeps DTO files focused** — `data/booking-dto.ts` reads as "what queries exist" + "how they map to DTOs" without the noise of utility functions.
- **Easy to audit** — opening `data/dto-helpers.ts` shows the project's entire reusable surface at a glance.

### Applies to

All `.ts` files in `data/`. Specifically: date/time formatters, string parsers (`parseLocalDate`, `parseTimeOfDay`), status enums → UI strings, path-matching primitives (`matchGlob`, `scoreSpecificity`), sync permission helpers (`hasPermission`, `hasAnyPermission`, `hasAllPermissions`).

### Reference

First applied at `data/dto-helpers.ts` — `formatDate`, `formatTime`, `parseLocalDate`, `parseTimeOfDay`, `mapStatusToUI`, `hasPermission`, `matchGlob`, `scoreSpecificity` all live here.

## 8. DTO Functions — Explicit Return Type + Inline Prisma → DTO Mapping

### Rule

Every public function in `data/*-dto.ts` declares an explicit return type (the typed DTO shape) and does explicit Prisma → DTO mapping **inline in the function body**. Never rely on structural subtyping (returning a wider Prisma row and letting the return-type annotation narrow it). Never delegate to a separate mapper helper called via `.map(...)`.

### ❌ Don't — return a raw Prisma row and rely on structural subtyping

```ts
// data/booking-dto.ts
export async function findOperatingHoursForDay(
  courtId: number,
  dayOfWeek: number
): Promise<OperatingHoursDTO | null> {
  return prisma.operatingHours.findFirst({     // ← raw row, wider than the DTO
    where: { courtId, dayOfWeek },
  });
}
```

### ❌ Don't — delegate to a separate mapper helper

```ts
// data/booking-dto.ts
import { mapBookingToDetailDTO } from './dto-helpers';

export async function findAdminBookings(...): Promise<AdminBookingDetailDTO[]> {
  const rows = await prisma.booking.findMany({...});
  return rows.map(mapBookingToDetailDTO);   // ← indirection; shape contract is hidden
}
```

### ✅ Do — explicit return type + inline mapping

```ts
// data/booking-dto.ts
export async function findOperatingHoursForDay(
  courtId: number,
  dayOfWeek: number
): Promise<OperatingHoursDTO | null> {
  const row = await prisma.operatingHours.findFirst({
    where: { courtId, dayOfWeek },
  });
  if (!row) return null;
  return {
    closed: row.closed,
    openTime: row.openTime,
    closeTime: row.closeTime,
  };
}

export async function findAdminBookings(params: {
  where: Prisma.BookingWhereInput;
  skip: number;
  take: number;
}): Promise<AdminBookingDetailDTO[]> {
  const rows = await prisma.booking.findMany({...});
  return rows.map((b) => ({
    id: b.id,
    referenceNumber: b.referenceNumber,
    userName: b.user.profile?.fullName ?? 'Unknown',
    userPhone: b.user.profile?.phoneNumber ?? null,
    courtName: b.court.name,
    courtVenue: b.court.location,
    date: formatDate(b.date),
    startTime: formatTime(b.startTime),
    endTime: formatTime(b.endTime),
    subtotal: Number(b.subtotal),
    convenienceFee: Number(b.convenienceFee),
    total: Number(b.total),
    status: mapStatusToUI(b.status),
    createdAt: b.createdAt.toISOString(),
  }));
}
```

### Why

- **Shape contract visible at the implementation site** — readers don't compare two types to know what fields are exposed; the return literal lists them.
- **Fails loudly on Prisma renames** — if a Prisma field is renamed, the explicit mapper breaks at the exact line of the field. Structural subtyping silently accepts the change.
- **No helper indirection** — every DTO function is self-contained; you don't need to jump to a mapper helper to see what a query produces.
- **Pairs with rule 7** — `dto-helpers.ts` holds reusable formatters/mappers; the DTO functions compose them inline instead of hiding the shape behind a single mega-mapper.

### Applies to

All public functions in `data/*-dto.ts`. Internal helpers (e.g. `findOperatingHoursForDay`, `findConfirmedBookingsForCourtDate`, `findBlockedSlotsForCourt`) also follow this rule — they return narrow DTOs (`OperatingHoursDTO`, `ConfirmedBookingSlotDTO`, `BlockedTimeDTO`) with inline mapping.

### Reference

First applied at `app/(public)/auth/layout.tsx:15` — confirm or replace.

## 9. Guard Results — Store Before Acting

### Rule

When checking a guard that returns a boolean, store the result in a named `const` before acting on it. Never inline the call into an `if` condition or similar control flow. `redirect()` calls belong only in Page and Layout files — never in service, data, or action files.

### ❌ Don't — Inline guard call

```tsx
if ((await getAuthState()).signedIn) {
  redirect('/');
}
```

### ✅ Do — Store result first

```tsx
const state = await getAuthState();
if (state.signedIn) {
  redirect(state.dashboard);
}
```

### Why

- **Clarity** — `const` documents intent before the side effect, making the guard's purpose clear at a glance.
- **Debuggability** — stepping through or logging `signedIn` is trivial; inlining hides the intermediate value.
- **Future-proof** — adding statements before the redirect (logging, analytics, state update) doesn't restructure the condition.

### Applies to

All `.tsx` and `.ts` files under `app/`, `components/`, `services/`, `data/`, and `actions/`.

### Reference

First applied at `app/(public)/auth/layout.tsx:15`.

First applied at `data/booking-dto.ts` — `findBookingByRef`, `findRecentBookings`, `findAdminBookings` (inline mapping) and the 3 internal helpers (`findOperatingHoursForDay`, `findConfirmedBookingsForCourtDate`, `findBlockedSlotsForCourt`). Previously these returned raw Prisma rows; `mapBookingToDetailDTO` was inlined into `findAdminBookings` to remove the helper indirection.

## 10. Async Function Results — Store Before Accessing

### Rule

When calling an async function, store its result in a variable before accessing properties or calling methods on it. Do not chain the call and property access in a single expression.

### ❌ Don't — Chained call and access

```tsx
const pathname = (await headers()).get('x-invoke-path') ?? '';
```

### ✅ Do — Store result first

```tsx
const headersList = await headers();
const pathname = headersList.get('x-invoke-path') ?? '';
```

### Why

- **Clarity** — intermediate variable names describe what you're capturing.
- **Debuggability** — log the variable without restructuring the expression.
- **Future-proof** — adding statements before the return doesn't refactor the shape.

### Applies to

All `.ts` and `.tsx` files.

### Reference

First applied at `app/(public)/auth/layout.tsx:36`.