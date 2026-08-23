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

## Why

- **Named constants** travel better than magic strings — the import name
  documents intent at every call site.
- **Full destructure** makes the component's data dependencies visible in
  one place and makes incomplete refactors obvious (`grep "court\."`).
- **Trust the DTO** keeps normalization in one layer (data/) where it
  belongs, instead of letting it leak into every consumer.
