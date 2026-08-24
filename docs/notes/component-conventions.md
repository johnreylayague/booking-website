# Component Conventions

Conventions for writing React components in this repo. Pairs with
`docs/notes/layered-architecture.md` (which covers the data-flow chain) and
`docs/workflow/folder-structure.md` (which documents the `constants/` folder).

---

## 1. Extract Hardcoded Literals to `constants/<domain>.ts`

URLs, asset paths, fallback strings, role keys, route names — anything that
isn't a local variable and isn't a prop. If you find yourself typing the same
string in two components, it's a constant.

### ❌ Don't — inline literal in the component

```tsx
// ❌ magic string, copy-pasted if a second card needs it
const DEFAULT_IMAGE =
  'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=800';
```

### ✅ Do — named constant in `constants/<domain>.ts`

```ts
// constants/courts.ts
/** Fallback image shown when a court has no images. Served from /public. */
export const COURT_CARD_FALLBACK_IMAGE = '/no-image.png';
```

```tsx
import { COURT_CARD_FALLBACK_IMAGE } from '@/constants/courts';

const imageUrl = images[0] ?? COURT_CARD_FALLBACK_IMAGE;
```

### ✅ Do — named constant for an enum→label mapping

```ts
// constants/booking.ts
import { BookingStatus } from '@/prisma/generated/prisma/enums';

/** Display labels for booking statuses. Keys mirror the Prisma enum verbatim. */
export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  [BookingStatus.CONFIRMED]: 'Confirmed',
  [BookingStatus.COMPLETED]: 'Completed',
  [BookingStatus.CANCELLED]: 'Cancelled',
  [BookingStatus.CHECKED_IN]: 'Checked-in',
  [BookingStatus.NO_SHOW]: 'No-show',
  [BookingStatus.REFUNDED]: 'Refunded',
};
```

```tsx
import { BOOKING_STATUS_LABELS } from '@/constants/booking';

<Badge>{BOOKING_STATUS_LABELS[booking.status]}</Badge>;
```

The mapping lives in `constants/`, not in the component, because every consumer
needs the same label — booking-card, next-booking-card, anything future. Keys
mirror the Prisma enum verbatim so a new status surfaces as a typed compile
error, not a silent fall-through.

The name should describe intent, not value. `COURT_CARD_FALLBACK_IMAGE` over
`DEFAULT_IMAGE` — the second tells you nothing about where it's used.

---

## 2. Destructure Every Used Field at the Top of the Function

If the component reads more than one field from a props object, pull them
all out in a single destructure block. No `props.X`, no `obj.field` inside
JSX, no per-field `const` lines.

### ❌ Don't — repeated `court.X` access

```tsx
export function CourtCard({ court }: CourtCardProps) {
  return (
    <Link href={`/courts/${court.uuid}`}>
      <Image alt={court.name} ... />
      <span>{court.venue}</span>
      <span>₱{formatPeso(court.pricePerHour)}</span>
    </Link>
  );
}
```

### ✅ Do — single destructure block, bare names in JSX

```tsx
export function CourtCard({ court }: CourtCardProps) {
  const { uuid, name, venue, pricePerHour, images } = court;
  const imageUrl = images[0] ?? COURT_CARD_FALLBACK_IMAGE;

  return (
    <Link href={`/courts/${uuid}`}>
      <Image alt={name} ... />
      <span>{venue}</span>
      <span>₱{formatPeso(pricePerHour)}</span>
    </Link>
  );
}
```

Sanity check after editing: `grep "<ComponentName>"` should show zero
`court.` references — if any survive, the destructure is incomplete.

---

## 3. Don't Re-Normalize DTO-Typed Props in Components

If a prop is typed by a DTO and the DTO's producer already normalizes the
data (parses JSON, drops nulls, narrows unions), the component trusts the
DTO. Don't re-run the same parser at the call site — that's defensive
duplication hiding the real contract.

### ❌ Don't — defensive normalizer in the component

```tsx
function normalizeImages(images: unknown): string[] {
  if (Array.isArray(images)) {
    /* ... */
  }
  if (typeof images === 'string') {
    /* JSON.parse ... */
  }
  return [];
}

export function CourtCard({ court }: CourtCardProps) {
  const imageUrl = normalizeImages(court.images)[0] || DEFAULT_IMAGE;
}
```

`CourtDTO['images']` is already `string[]` because every producer in
`data/court-dto.ts` runs `parseJsonStringArray` before returning. The local
helper is dead code.

### ✅ Do — trust the DTO type

```tsx
export function CourtCard({ court }: CourtCardProps) {
  const { images } = court;
  const imageUrl = images[0] ?? COURT_CARD_FALLBACK_IMAGE;
}
```

This is the same principle as `docs/notes/layered-architecture.md`
("Tight unions drop dead guards") applied to DTO-typed props. The DTO is
the trust boundary; the component is downstream of it.

---

## 4. Remove Unused Imports

If you delete the last usage of an import, also delete the import line.
Don't leave dead imports behind for "later" — `npm run lint` flags them
(`@typescript-eslint/no-unused-vars`, enabled via `eslint-config-next/typescript`),
and the next person reading the file shouldn't have to wonder whether the
import is dead or just unreferenced in the snippet they can see.

### ❌ Don't — orphan import

```tsx
import { getEndTime } from '@/utils/time-utils'; // no `getEndTime` in this file

export function BookingPanelClient({ court }: { court: CourtWithId }) {
  // ...
}
```

### ✅ Do — delete the line

```tsx
// no import

export function BookingPanelClient({ court }: { court: CourtWithId }) {
  // ...
}
```

If an import is genuinely needed for a side effect (a type-only import,
a CSS side-effect import, a registered global), keep it and disable the
rule for that line with a short comment explaining why — see
`app/(protected)/admin/pages/page.tsx:1` for the only accepted exception
in this repo.

---

## 5. Always Use Braces on `if` Statements

Single-line `if` statements without braces are not allowed. Even when the
body is one short line, wrap it in `{ }`. This is enforced by
`prettier` (default `curly` setting via `prettier`'s print width) and
matches the project's `eslint-config-next` baseline.

### ❌ Don't — braceless `if`

```tsx
if (!data.date) showErrorToast('Date is required');
if (selectedSlots.length === 0) showErrorToast('Time slot is required');
if (!data.paymentMethod)
  setError('paymentMethod', {
    message: 'Payment method is required',
    type: 'required',
  });
return;
```

### ✅ Do — braced `if`

```tsx
if (!data.date) {
  showErrorToast('Date is required');
}
if (selectedSlots.length === 0) {
  showErrorToast('Time slot is required');
}
if (!data.paymentMethod) {
  setError('paymentMethod', {
    message: 'Payment method is required',
    type: 'required',
  });
}
return;
```

Mixed styles in the same file are the worst outcome — pick one
(braces) and stick with it. Adding a second statement to a braceless
`if` later is a common source of bugs (the new line silently becomes
unconditional).

---

## 6. Place Component-Local Interfaces Above the Component

Interfaces and type aliases that exist solely to type a single component's
props belong directly above that component. Don't wedge them between import
blocks — keep imports together as a single block, then put the interface
right before the component that uses it. This keeps the import section
scannable and keeps the type next to its sole consumer.

### ❌ Don't — interface split the import block

```tsx
import type { CourtDTO } from '@/data/court-dto';
import type { TimeSlot } from '@/services/booking-service';

interface CourtWithId extends CourtDTO {
  courtId: number;
}
import { getAvailableSlots, bookCourt } from '@/actions/booking-actions';
import {
  bookingFormSchema,
  type BookingFormData,
  type BookingFieldErrorEntries,
} from '@/app/(public)/courts/[id]/_schemas/booking-schema';
// ... more imports
```

The interface sits between two import lines, so anyone scanning imports has
to skip past it, and anyone scrolling for the component has to skip past a
dozen imports to find the type that explains its props.

### ✅ Do — imports together, interface co-located with component

```tsx
import type { CourtDTO } from '@/data/court-dto';
import type { TimeSlot } from '@/services/booking-service';
import { getAvailableSlots, bookCourt } from '@/actions/booking-actions';
import {
  bookingFormSchema,
  type BookingFormData,
  type BookingFieldErrorEntries,
} from '@/app/(public)/courts/[id]/_schemas/booking-schema';
// ... more imports

interface CourtWithId extends CourtDTO {
  courtId: number;
}

export function BookingPanelClient({ court }: { court: CourtWithId }) {
  // ...
}
```

One import block, then the interface, then the component. The reader meets
the type and its only user in the same glance. If an interface is shared
across multiple files, promote it to a module under `_schemas/`,
`_types/`, or the relevant domain folder — don't repeat the placement
trick in every consumer.

---

## Why

- **Named constants** travel better than magic strings — the import name
  documents intent at every call site.
- **Full destructure** makes the component's data dependencies visible in
  one place and makes incomplete refactors obvious (`grep "court\."`).
- **Trust the DTO** keeps normalization in one layer (data/) where it
  belongs, instead of letting it leak into every consumer.
- **Co-located interfaces** keep the import block scannable and put the
  type next to its only reader, so the component's contract is visible
  in one glance.
