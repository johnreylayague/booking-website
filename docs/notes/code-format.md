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