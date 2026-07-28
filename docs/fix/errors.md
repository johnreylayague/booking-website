# Errors & Fixes Log

---

## Nested `<button>` Elements in Radix Components

- **Error type**: Console Hydration Error
- **Error message**: `In HTML, <button> cannot be a descendant of <button>`
- **Root cause**: Using `asChild` prop on `DialogTrigger`/`TooltipTrigger` with `Button` component. The `asChild` passes props to child but `Button` renders its own `<button>` → nested buttons.
- **Fix**: Use `render` prop instead of `asChild`:
  ```tsx
  // Wrong
  <DialogTrigger asChild><Button>...</Button></DialogTrigger>

  // Correct
  <DialogTrigger render={<Button>...</Button>} />
  ```
- **File**: `app/(protected)/admin/bookings/bookings-table.tsx`

---

## `window is not defined` in Client Component

- **Error type**: Runtime Error (SSR)
- **Error message**: `window is not defined`
- **Root cause**: Accessing `window.location.search` directly in a `'use client'` component during SSR.
- **Fix**: Use `useSearchParams()` hook from `next/navigation`:
  ```tsx
  import { useSearchParams } from 'next/navigation';

  const searchParams = useSearchParams();
  const value = searchParams.get('search');
  ```
- **File**: `app/(protected)/admin/bookings/_components/bookings-search.tsx`

---

## Missing `pending` in BookingStatusDTO

- **Error type**: TypeScript Error
- **Error message**: `Type '"pending"' is not assignable to type '"upcoming" | "completed" | "cancelled" | "refunded"'`
- **Root cause**: Union type missing `pending` status value that exists in database.
- **Fix**: Added `pending` to the union type in `lib/dto/booking.ts`:
  ```typescript
  export type BookingStatusDTO = 'upcoming' | 'pending' | 'completed' | 'cancelled' | 'refunded';
  ```
- **File**: `lib/dto/booking.ts`

---

## Icon Missing After Converting to `render` Prop

- **Error type**: UI Bug
- **Error message**: (Icon not visible in UI)
- **Root cause**: When converting from `asChild` to `render` prop, forgot to include the icon inside the render element.
- **Fix**: Ensure icon is inside the render element:
  ```tsx
  // Wrong
  <DialogTrigger render={<Button onClick={...} />} />

  // Correct
  <DialogTrigger render={<Button onClick={...}><EyeIcon /></Button>} />
  ```
- **File**: `app/(protected)/admin/bookings/bookings-table.tsx`
