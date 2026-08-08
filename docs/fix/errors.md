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

## `Encountered a script tag while rendering React component`

- **Error type**: Runtime Error (SSR/Render)
- **Error message**: `Encountered a script tag while rendering React component`
- **Root cause**: A JSX `<script>` element (even with `dangerouslySetInnerHTML`) was part of the component tree. React does not support rendering `<script>` tags as JSX children.
- **Fix**: Use `useEffect` to append CDN resources imperatively via `document.createElement('script')` and `document.createElement('link')` instead of JSX:
  ```tsx
  // Wrong — throws "Encountered a script tag" error
  <script dangerouslySetInnerHTML={{ __html: '...' }} />

  // Correct — use useEffect + direct DOM manipulation
  useEffect(() => {
    const js = document.createElement('script');
    js.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    js.onload = () => { /* init logic */ };
    document.head.appendChild(js);
  }, []);
  ```
- **File**: `app/(protected)/admin/courts/_components/admin-courts-map.tsx`

---

## React 19 + Next.js 16.2 Turbopack — Hydration Failure (Site-Wide)

- **Error type**: Runtime Error — No React hydration
- **Error message**: No React fibers found on any element (`__reactFiber*` absent from all DOM nodes). `dispatchEvent` does not trigger React handlers. Base-UI `data-base-ui-click-trigger` listeners never attach.
- **Root cause**: Next.js 16.2.10 (Turbopack) ships a streaming SSR bootstrap that calls `$RV()` (DOM cleanup) but never calls `hydrateRoot()`. Affects all pages using `'use client'` components site-wide.
- **Evidence**: 0 React fibers site-wide (`/`, `/auth/admin/login`, `/admin/courts`). Input `fill()` works on `/auth/admin/login` (pure HTML form, no React). Clicking `Add Court` button fails on `/admin/courts` (base-ui component, needs React hydration). No `__NEXT_DATA__` in HTML, no `hydrateRoot` in bootstrap.
- **Impact**: All `onClick`, `onChange`, base-ui dialog triggers, shadcn/ui interactive components fail silently. URL-based rendering (`useSearchParams`, `router.push`) continues to work.
- **Workaround (courts map)**: Leaflet CDN init uses `useEffect` + `document.createElement` (imperative, avoids React render). Uses `<a href>` links with URL params instead of `onClick`. Info window driven by `?selected=` URL param SSR-renders via `useSearchParams`.
- **Status**: Pre-existing systemic bug — requires Next.js patch or downgrade. Filed as known issue.
- **Files affected**: All pages with `'use client'` components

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
