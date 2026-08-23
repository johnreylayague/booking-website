# Code Format Rules Summary

## 1. JSX Array Callbacks

- Always use `{}` block body with explicit `return`.
- Never use implicit returns in `.map()`, `.filter()`, `.flatMap()` when returning JSX.

**Goal:** Consistency and easier future edits.

---

## 2. Route Folder Organization

Inside each Next.js route:

```
route/
├── _components/   → React components (returns JSX)
└── _lib/          → helpers, utilities, constants, pure functions
```

Rules:

- JSX → `_components/`
- Non-JSX logic → `_lib/`
- Never mix responsibilities.

---

## 3. Page Files

`page.tsx` should contain only:

```tsx
export default async function Page() {}
```

Do not put:

- Components
- Helper functions
- Utility logic

Extract them:

```
page.tsx
 ├── _components/
 └── _lib/
```

---

## 4. Type Imports

Always import types at the top.

Avoid:

```ts
import('module').Type;
```

Prefer:

```ts
import type { Type } from 'module';
```

**Goal:** Easier searching, cleaner imports.

---

## 5. Backend Layers

Only use these backend folders:

```
data/
services/
actions/
```

Responsibilities:

```
data
 ↓
Prisma queries + DTO mapping

services
 ↓
Auth checks + business orchestration

actions
 ↓
'use server' wrappers
```

Do not create:

```
repositories/
controllers/
use-cases/
gateways/
managers/
```

---

## 6. DTO Type Location

All DTO interfaces belong in:

```
data/dto-types.ts
```

Example:

```
data/
├── dto-types.ts       ← interfaces
├── booking-dto.ts     ← functions only
```

Do not define DTO interfaces inside DTO files.

---

## 7. DTO Helpers

Shared DTO utilities go in:

```
data/dto-helpers.ts
```

Examples:

- Date formatting
- Time formatting
- Parsers
- Permission matching
- Shared mappers

DTO files import helpers; helpers do not import DTO files.

---

## 8. DTO Functions

Every DTO function must:

1. Have explicit return types.
2. Query Prisma.
3. Map Prisma → DTO inline.

Avoid:

```ts
return prisma.booking.findMany();
```

Avoid:

```ts
rows.map(mapBooking);
```

Prefer:

```ts
return rows.map((booking) => ({
  id: booking.id,
  name: booking.name,
}));
```

**Goal:** DTO shape is visible and errors appear early.

---

## 9. Guard Results

Store guard results before using them.

Avoid:

```ts
if ((await auth()).signedIn)
```

Prefer:

```ts
const state = await auth();

if (state.signedIn)
```

Also:

- `redirect()` only belongs in:

  - Pages
  - Layouts

Never inside:

- services
- data
- actions

---

## 10. Async Results

Never chain async calls with property access.

Avoid:

```ts
(await headers()).get('path');
```

Prefer:

```ts
const headersList = await headers();

headersList.get('path');
```

---

## 11. Event Handlers

Never write inline JSX handlers.

Avoid:

```tsx
<Button onClick={() => save()}>
```

Prefer:

```tsx
async function handleSave() {
  await save();
}

<Button onClick={handleSave}>
```

Handlers belong above `return`.

---

## 12. React Component — State, Refs, Hooks, and Handler Ordering

Always declare state, refs, and hooks at the top of the component, grouped with section comments. Place derived values and handlers after.

Avoid:

```tsx
export function Component() {
  const handleClick = () => setCount((c) => c + 1);

  const [count, setCount] = useState(0); // ← scattered after handlers

  return <Button onClick={handleClick}>{count}</Button>;
}
```

Prefer:

```tsx
export function Component() {
  // ── Local state ──────────────────────────────────────────────────────────
  const [count, setCount] = useState(0);
  const [slots, setSlots] = useState<TimeSlot[]>([]);

  // ── Refs ─────────────────────────────────────────────────────────────────
  const idempotencyKeyRef = useRef(crypto.randomUUID());

  // ── React Hooks ───────────────────────────────────────────────────────────
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  // ── Derived values ────────────────────────────────────────────────────────
  const total = subtotal + convenienceFee;

  // ── Handlers ─────────────────────────────────────────────────────────────
  const handleClick = () => setCount((c) => c + 1);

  return <Button onClick={handleClick}>{count}</Button>;
}
```

**Goal:** Consistency, scannability, and avoids accidental Rules of Hooks violations.

---

## 13. Service Errors — Use Typed `lib/errors.ts` Classes

### Rule

Services must throw typed error classes from `@/lib/errors` (e.g. `QueryError`, `ForbiddenError`, `UnauthorizedError`, `InvariantError`, `RbacPolicyError`) when something fails. Never use plain `Error` or `throw new Error('...')` from a service. Never wrap DTO calls in `withErrorHandling` — let Prisma errors propagate, and convert them to typed errors at the service layer if you need a labeled message.

### ❌ Don't — plain Error or withErrorHandling wrap

```ts
export async function getLandingPageData() {
  const [stats, courts] = await Promise.all([
    withErrorHandling(getLandingStatsDTO, 'getLandingStatsDTO'),
    withErrorHandling(() => getLandingCourtsDTO({...}), 'getLandingCourtsDTO'),
  ]);
  if (!stats || !courts) throw new Error('Failed to load page');
}
```

### ✅ Do — typed QueryError on failure, no withErrorHandling

```ts
export async function getLandingPageData() {
  try {
    const [statsDto, courtsDto] = await Promise.all([
      getLandingStatsDTO(),
      getLandingCourtsDTO({ page: 1, pageSize: 20 }),
    ]);
    return { stats, courts: courtsDto.items };
  } catch (error) {
    throw new QueryError(
      `getLandingPageData failed: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}
```

### Why

- **Consistency** — every service failure surfaces as a known class, so error boundaries can `switch (error.name)` reliably.
- **Future-proof** — adding new error categories (validation, conflict, etc.) means appending to `lib/errors.ts`, not changing call sites.
- **Mirrors booking-service** — the same pattern is already used by `services/booking-service.ts` (throws `ForbiddenError` for ownership/status validation).

### Applies to

All `*.ts` files in `services/`.

### Reference

First applied at `services/landing-service.ts:23-39`. Pattern mirrored from `services/booking-service.ts:418-421` (`throw new ForbiddenError(...)`).

---

## 14. React Hook Form — Use `formState.isSubmitting`, Not `useTransition`

### Rule

For forms built with `react-hook-form`, drive the submit-pending UI (button disabled state, loading label, spinner) from `useForm`'s `formState.isSubmitting`. Do not wrap the submit handler in `startTransition`, and do not pair `useTransition` with RHF just to read `isPending`.

`handleSubmit` already toggles `isSubmitting` for the entire async lifetime of the inner handler (validation → submission → resolution). Layering React's `useTransition` on top produces two sources of truth that flicker out of sync.

### ❌ Don't — `useTransition` wrapping the RHF submit

```tsx
const [isPending, startTransition] = useTransition();

const onSubmit = handleSubmit(async (data) => {
  startTransition(async () => {
    const result = await login(data);
    /* ... */
  });
});

return (
  <Button disabled={isPending}>{isPending ? 'Logging in...' : 'Login'}</Button>
);
```

### ✅ Do — destructure `isSubmitting` from RHF

```tsx
const {
  handleSubmit,
  formState: { isSubmitting },
} = useForm<LoginFormData>({/* ... */});

const onSubmit = handleSubmit(async (data) => {
  const result = await login(data);
  /* ... */
});

return (
  <Button disabled={isSubmitting}>
    {isSubmitting ? 'Logging in...' : 'Login'}
  </Button>
);
```

### Why

- **Single source of truth.** RHF's `formState.isSubmitting` covers validation, server action, and error mapping with one boolean.
- **No flicker.** Mixing `isPending` and `isSubmitting` flips them at different points (transition vs. handler resolve), causing brief UI desync on errors.
- **Less indirection.** One async body, no `startTransition(async () => { ... })` shell to wrap.
- **Already imported.** RHF is the form library; pulling loading state from React's transition hook adds a dependency the form already covers.

### Applies to

All client components using `useForm` from `react-hook-form`.

### Reference

First applied at `app/(public)/auth/customer/_components/customer-login-form.tsx` and `customer-signup-form.tsx` (Tasks 2 and 3 of the 2026-08-16 auth-flow migration plan).

---

# Overall Philosophy

The project follows these principles:

1. **Keep files single-purpose**

   - Pages describe routes.
   - Components render UI.
   - Lib contains logic.
   - Data contains queries.

2. **Make code obvious**

   - Explicit returns.
   - Explicit types.
   - Explicit variables.
   - Explicit mappings.

3. **Avoid hidden behavior**

   - No magic Prisma → DTO conversions.
   - No inline async chains.
   - No hidden helpers.

4. **Prefer clarity over fewer lines**

   - More lines are acceptable if they make intent obvious.

---

## 15. DTO Return Types — Prefer Named Interfaces Over `Awaited<ReturnType<typeof fn>>`

### Rule

When a service exposes a DTO-shaped payload (data returned to a page, passed between layers, or surfaced in a result type), **import a named interface from `data/dto-types.ts`** and use it directly. Do not infer the shape by chaining `Awaited<ReturnType<typeof someDtoFn>>` — that couples the consumer's type to the data function's return and hides the shape behind a derived alias.

### ❌ Don't — derive the DTO shape from the data function's inferred return

```ts
// services/customer-profile-service.ts
import { getProfile } from '@/data/profile';

export interface CustomerProfileData {
  profile: Awaited<ReturnType<typeof getProfile>>; // ← shape hidden behind derivation
}
```

### ✅ Do — import a named interface from `data/dto-types.ts`

```ts
// services/customer-profile-service.ts
import type { ProfileDTO } from '@/data/dto-types';

export interface CustomerProfileData {
  profile: ProfileDTO | null;
}
```

### Why

- **Visible shape** — `ProfileDTO` reads at the call site; no need to chase `getProfile` to learn the field set.
- **Decoupled from inference** — renaming a Prisma field in `getProfile` doesn't silently change the service's exported interface; the DTO file owns the contract.
- **Honest nullability** — `Awaited<ReturnType<typeof getProfile>>` collapses `null` into the inferred union only if the data function explicitly typed it that way; a named DTO states the nullability once, in one place.
- **Mirrors `code-format.md` §6 and §8** — DTO interfaces belong in `data/dto-types.ts`; DTO functions carry explicit return types. This rule closes the loop on the consumer side.

### Applies to

All `*.ts` files in `services/` that wrap a data-layer DTO.

### Reference

First applied at `services/customer-profile-service.ts:7` (`Awaited<ReturnType<typeof getProfile>>`). Mirrors the "DTO interfaces belong in `data/dto-types.ts`" rule in §6 and the "explicit return types" rule in §8.

---

## 16. Top-Level Folder Responsibilities

### Rule

Use the project-root folders for their documented purpose only:

- `utils/` — pure, reusable helper functions (date math, formatting, action-result envelopes).
- `constants/` — static lookup data and hard-coded string values (permissions, route paths, icons, timezones).
- `types/` — shared type-only declarations safe for both client and server (no `import 'server-only'`).

Don't scatter these concerns across route folders — keep the canonical home at the project root.

### ❌ Don't — colocate utils/constants/types inside route folders

```tsx
// app/(protected)/cashier/_lib/format-peso.ts — duplicated per feature
export function formatPeso(amount: number) {
  return `₱${amount.toFixed(2)}`;
}

// app/(protected)/cashier/_lib/routes.ts — hard-coded paths copied into components
export const POS_ROUTE = '/cashier/pos';

// app/(protected)/cashier/_components/types.ts — type declared next to one consumer
export type CourtCardProps = { /* ... */ };
```

### ✅ Do — import from the project-root folders

```tsx
// utils/number-format.ts (project root)
export function formatPeso(amount: number) {
  return `₱${amount.toFixed(2)}`;
}

// constants/routes.ts (project root)
export const POS_ROUTE = '/cashier/pos' as const;

// types/court.ts (project root) — shared across client + server
export type CourtCardProps = { /* ... */ };
```

```tsx
// any consumer — imports from the canonical location
import { formatPeso } from '@/utils/number-format';
import { POS_ROUTE } from '@/constants/routes';
import type { CourtCardProps } from '@/types/court';
```

### Why

- **Single source of truth** — one canonical location for each concern; no duplicate helpers, paths, or types across route folders.
- **Discoverability** — anyone hunting for a helper, constant, or shared type starts at the project root, not by grepping every `_lib/`.
- **Cross-cutting reuse** — `utils/`, `constants/`, and `types/` are imported by every layer (page, component, service, data); scattering them inside routes breaks that reusability.
- **Mirrors the canonical docs** — `docs/workflow/folder-structure.md` (lines 13, 20, 21) is the source of truth for these purposes; `docs/notes/` mirrors the rule so the format guide and the architecture doc agree.

### Applies to

All `*.ts` and `*.tsx` files at the project root and inside route folders. New helpers, constants, or shared types must live in `utils/`, `constants/`, or `types/` respectively.

### Reference

`docs/workflow/folder-structure.md` lines 13, 20, 21 (the canonical purpose statements for `constants/`, `types/`, and `utils/`).

## 17. Route Contents — Only Page-Related Components

### Rule

Inside a Next.js route folder, only `page.tsx` and `_components/` belong there. Every file in `_components/` must be a piece of UI directly related to that route's page — nothing else. Don't put unrelated components, utilities, constants, or types inside a route.

### ❌ Don't — mix unrelated files into a route

```tsx
// app/(public)/auth/login/
// ├── page.tsx
// ├── _components/
// │   ├── login-form.tsx       ← route-related ✓
// │   ├── footer.tsx           ← belongs elsewhere (shared layout, not login)
// │   └── date-picker.tsx      ← unrelated to the login page
// ├── utils.ts                 ← belongs in /utils at project root
// └── constants.ts             ← belongs in /constants at project root
```

### ✅ Do — only page-related components in `_components/`

```tsx
// app/(public)/auth/login/
// ├── page.tsx
// └── _components/
//     ├── login-form.tsx       ← directly used by login/page.tsx
//     └── signup-link.tsx      ← directly used by login/page.tsx
```

### Why

- **Single-purpose folders** — a route folder stays scoped to one page's UI.
- **Encapsulation** — anything unrelated sits at the project root (`utils/`, `constants/`, `types/`) or in a shared component folder where other routes can reuse it.
- **Easier pruning** — deleting a route means deleting one page + one small `_components/`, nothing leaks.
- **Mirrors §2 and §16** — `_components/` only holds route UI; shared concerns live elsewhere.

### Applies to

All route folders under `app/`.

### Reference

First applied at `<file>`:`<line>` — confirm or replace.
