# Code Format Rules Summary

## 1. JSX Array Callbacks

* Always use `{}` block body with explicit `return`.
* Never use implicit returns in `.map()`, `.filter()`, `.flatMap()` when returning JSX.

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

* JSX → `_components/`
* Non-JSX logic → `_lib/`
* Never mix responsibilities.

---

## 3. Page Files

`page.tsx` should contain only:

```tsx
export default async function Page() {}
```

Do not put:

* Components
* Helper functions
* Utility logic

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
import('module').Type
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

* Date formatting
* Time formatting
* Parsers
* Permission matching
* Shared mappers

DTO files import helpers; helpers do not import DTO files.

---

## 8. DTO Functions

Every DTO function must:

1. Have explicit return types.
2. Query Prisma.
3. Map Prisma → DTO inline.

Avoid:

```ts
return prisma.booking.findMany()
```

Avoid:

```ts
rows.map(mapBooking)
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

* `redirect()` only belongs in:

  * Pages
  * Layouts

Never inside:

* services
* data
* actions

---

## 10. Async Results

Never chain async calls with property access.

Avoid:

```ts
(await headers()).get('path')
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

# Overall Philosophy

The project follows these principles:

1. **Keep files single-purpose**

   * Pages describe routes.
   * Components render UI.
   * Lib contains logic.
   * Data contains queries.

2. **Make code obvious**

   * Explicit returns.
   * Explicit types.
   * Explicit variables.
   * Explicit mappings.

3. **Avoid hidden behavior**

   * No magic Prisma → DTO conversions.
   * No inline async chains.
   * No hidden helpers.

4. **Prefer clarity over fewer lines**

   * More lines are acceptable if they make intent obvious.
