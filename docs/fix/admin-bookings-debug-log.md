# Admin Bookings — Debug Log

## Errors Encountered During Implementation

---

### 1. Missing `pending` in `BookingStatusDTO`

**Error:** TypeScript error in `bookings-table.tsx`
```
Type '"pending"' is not assignable to type '"upcoming" | "completed" | "cancelled" | "refunded"'
```

**Root Cause:** The `BookingStatusDTO` type in `lib/dto/booking.ts` was missing the `pending` status value that exists in the database.

**Fix:** Added `pending` to the union type:
```typescript
// Before
export type BookingStatusDTO = 'upcoming' | 'completed' | 'cancelled' | 'refunded';

// After
export type BookingStatusDTO = 'upcoming' | 'pending' | 'completed' | 'cancelled' | 'refunded';
```

**File:** `lib/dto/booking.ts`

---

### 2. Nested `<button>` Elements — `TooltipTrigger` with `asChild`

**Error:** Console hydration error
```
In HTML, <button> cannot be a descendant of <button>
```

**Root Cause:** Using `TooltipTrigger asChild` with a `Button` component. The `asChild` prop passes trigger props to the child, but `Button` renders its own `<button>`, creating nested buttons.

**First Attempted Fix:** Replaced `Button` with a styled `<button>` element:
```tsx
// Still wrong — using asChild with button
<TooltipTrigger asChild>
  <button className="...">
    <CopyIcon />
  </button>
</TooltipTrigger>
```

**Final Fix:** Use the `render` prop instead of `asChild`:
```tsx
<TooltipTrigger
  render={<Button variant="ghost" size="icon-sm" onClick={handleCopy} className="text-muted-foreground" />}
/>
```

**File:** `app/(protected)/admin/bookings/bookings-table.tsx`

---

### 3. Nested `<button>` Elements — `DialogTrigger` with `asChild`

**Error:** Same console hydration error, but from `DialogTrigger`

**Root Cause:** Same as above — `DialogTrigger asChild` + `Button` = nested buttons

**Fix:** Use the `render` prop instead of `asChild`:
```tsx
// Before (wrong)
<DialogTrigger asChild>
  <Button variant="ghost" size="icon-sm" onClick={() => setSelectedBooking(booking)}>
    <EyeIcon className="size-4" />
  </Button>
</DialogTrigger>

// After (correct)
<DialogTrigger
  render={<Button variant="ghost" size="icon-sm" onClick={() => setSelectedBooking(booking)}><EyeIcon className="size-4" /></Button>}
/>
```

**File:** `app/(protected)/admin/bookings/bookings-table.tsx`

---

### 4. `window is not defined` in Client Component

**Error:** Runtime error during SSR
```
window is not defined
at BookingsSearch (bookings-search.tsx:28)
```

**Root Cause:** Using `window.location.search` directly in a `'use client'` component. During SSR/hydration, `window` does not exist.

**First Attempted Fix:** Used `defaultValue={new URLSearchParams(window.location.search).get('search')}` — still used `window`.

**Fix:** Use `useSearchParams()` hook from `next/navigation` (which is SSR-safe) and `useState` + `useEffect` to sync:
```tsx
'use client';

import { useSearchParams } from 'next/navigation';

export function BookingsSearch() {
  const searchParams = useSearchParams();
  const [searchValue, setSearchValue] = useState(
    searchParams.get('search') ?? ''
  );

  // Sync URL → input when URL changes externally
  useEffect(() => {
    setSearchValue(searchParams.get('search') ?? '');
  }, [searchParams]);

  // Push to URL when value changes
  useEffect(() => {
    // ... router.push with new params
  }, [searchValue]);

  return (
    <Input
      value={searchValue}
      onChange={(e) => setSearchValue(e.target.value)}
    />
  );
}
```

**File:** `app/(protected)/admin/bookings/_components/bookings-search.tsx`

---

### 5. EyeIcon Missing from DialogTrigger

**Symptom:** Eye icon not visible in the actions column, but click still worked

**Root Cause:** When converting from `asChild` to `render` prop, the icon was not included inside the render element:
```tsx
// Before (icon was inside Button)
<DialogTrigger asChild>
  <Button variant="ghost" size="icon-sm" onClick={...}>
    <EyeIcon className="size-4" />  // ← icon here
  </Button>
</DialogTrigger>

// After (icon was missing)
<DialogTrigger
  render={<Button variant="ghost" size="icon-sm" onClick={...} />}  // ← no icon
/>
```

**Fix:** Added the icon inside the render prop:
```tsx
<DialogTrigger
  render={<Button variant="ghost" size="icon-sm" onClick={...}><EyeIcon className="size-4" /></Button>}
/>
```

**File:** `app/(protected)/admin/bookings/bookings-table.tsx`

---

## Key Takeaways

1. **When using Radix-based components (`Dialog`, `Tooltip`):** Use `render` prop instead of `asChild` when the child is a compound component like `Button` that renders its own primitive.

2. **`window` in client components:** Never access `window` directly during render. Use `useSearchParams()` from `next/navigation` for URL access in SSR-safe way.

3. **Compound components with `asChild`:** When a component like `Button` renders its own `<button>`, wrapping it in `asChild` will cause nested buttons. Use `render={<Button />} ` syntax instead.

## Commits

- `33d8884` - fix: add pending to BookingStatusDTO
- `90c4513` - fix: add asChild to DialogTrigger and TooltipTrigger to avoid nested buttons
- `a7e3e47` - fix: replace Button with styled button in CopyButton to avoid nested buttons
- `05360b6` - fix: use TooltipTrigger render prop instead of asChild
- `3a2b21f` - fix: use DialogTrigger render prop instead of asChild
- `2f7afc5` - fix: use useSearchParams instead of window.location.search
- `4a7f78b` - fix: add EyeIcon back to DialogTrigger button
