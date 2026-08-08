# 1-explore — courts-gmaps (REVISED)

**Task**: Fix error "Encountered a script tag while rendering React component" in `admin-courts-map.tsx`.

---

## Exact `<script>` Tag Location

`app/(protected)/admin/courts/_components/admin-courts-map.tsx`

- Opening tag: **line 78** (`<script`)
- Closing tag: **line 120** (`/>`)
- `dangerouslySetInnerHTML` block: **lines 79-119**

---

## What the Script Does (Leaflet Bootstrap)

The IIFE at lines 81-117:

1. **Guards against double injection** — `window.__leafletInited` flag
2. **Injects Leaflet CSS** (line 84-87) — creates a `<link rel="stylesheet">` pointing to `https://unpkg.com/leaflet@1.9.4/dist/leaflet.css`, appends to `document.head`
3. **Injects Leaflet JS** (line 88-116) — creates a `<script src="..." onload={...}>`, appends to `document.head`
4. **On load callback** (lines 90-114):
   - Gets `#admin-courts-leaflet` container
   - Initializes `L.map()` with `preferCanvas: true`, centered on Manila (14.5995, 120.9842)
   - Adds OSM tile layer
   - Stores map on `window.__leafletMap`
   - Iterates `markerData` (injected via `${JSON.stringify(markerData)}` at line 99), creates `L.divIcon` markers with blue circular divs, binds popups with court name + Edit link
   - Calls `map.fitBounds()` to auto-fit all markers

---

## Root Cause

**React's streaming SSR does not support `<script>` tags in component bodies.** When Next.js streams a `'use client'` component, it hoists `<script>` elements to the `<head>` of the document — but React's SSR renderer encounters them mid-tree-walk and throws:

```
Error: Encountered a script tag while rendering React component.
```

The comment at line 76 (`"runs before React hydration"`) is wrong for how React handles this — `dangerouslySetInnerHTML` with a `<script>` tag is still a `<script>` tag from React's perspective during streaming render.

---

## Recommended Fix Approach

### Pattern 1: `useEffect` + DOM manipulation (client-only)

Move all script injection into a `useEffect(() => { ... }, [])` hook. This defers the entire bootstrap to the browser after React has hydrated.

```tsx
// In admin-courts-map.tsx — approximate fix location

import { useEffect, useRef } from 'react';

export function AdminCourtsMap({ courts, venues }: AdminCourtsMapProps) {
  // ... existing useSearchParams, useMemo, etc.

  // NEW: client-only bootstrap
  useEffect(() => {
    // Guard
    if (window.__leafletInjected) return;
    window.__leafletInjected = true;

    // Inject CSS
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(css);

    // Inject JS
    const js = document.createElement('script');
    js.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    js.onload = () => { /* existing init logic */ };
    document.head.appendChild(js);
  }, [markerData]); // re-run if marker data changes

  return (
    <div ...>
      <div id="admin-courts-leaflet" ... />
      {/* marker list */}
    </div>
  );
}
```

**Key changes:**
- `useEffect` at the top of the component body (after existing hooks) wraps all DOM operations
- No `<script>` tag in JSX at all — the comment at line 76 + the `<script>` block (lines 76-120) are replaced entirely
- The `markerData` serialized into the script string (line 99 `${JSON.stringify(markerData)}`) is already available via closure in `useEffect`; move it to a `useEffect` ref or keep as a closure variable
- `markerData` comes from `useMemo` at lines 60-72 — that memoized array is stable across renders and safe to reference inside `useEffect`

**Trade-off**: The map will not render on the server (pure client-side). Given the systemic React 19 hydration bug documented in `docs/fix/errors.md:51-60` (React never hydrates in this sandbox), this is effectively already the case.

### Pattern 2: `<Template>` component (React 18+ alternative)

Use the `<Template>` component (provided by Next.js) which is a special component that passes through its children but re-renders on the client:

```tsx
import { Template } from 'next/dist/server/app-render';

<Template>
  <script dangerouslySetInnerHTML={{ __html: `...` }} />
</Template>
```

However this does not solve the root problem — `<script>` inside `<Template>` still confuses React's SSR. Pattern 1 is more reliable.

### Pattern 3: Next.js `Script` component with `strategy="afterInteractive"`

```tsx
import Script from 'next/script';

<Script
  id="leaflet-css"
  href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
  strategy="afterInteractive"
/>
<Script
  id="leaflet-init"
  dangerouslySetInnerHTML={{ __html: `...` }}
  strategy="afterInteractive"
/>
```

But this approach is designed for third-party analytics scripts, not for self-bootstrapping Leaflet with inline coordinate data — passing `markerData` through `dangerouslySetInnerHTML` with `Script` component has the same streaming SSR issue.

**Conclusion**: Pattern 1 (`useEffect` + direct DOM) is the most straightforward fix and matches how the codebase already handles client-only bootstrapping (e.g. the `window.__leafletInjected` guard that already exists).

---

## Fix Map (per file:line)

`app/(protected)/admin/courts/_components/admin-courts-map.tsx`

| What | Line(s) | Action |
|------|---------|--------|
| `useEffect` import | 4 | Add `useEffect` to existing `react` import |
| `useMemo` for marker JSON | 60-72 | Unchanged — remains source of truth for marker data |
| `<script>` block | 76-120 | **Remove entirely** |
| New `useEffect` for Leaflet bootstrap | After line 72 | Add `useEffect(() => { ... }, [markerData])` with all DOM-manipulation logic from the IIFE |

The `markerData` JSON injection at line 99 (`var markers = ${JSON.stringify(markerData)}`) moves inside `useEffect` as a closure-captured variable.

---

## Assumptions

1. The `window.__leafletInjected` guard in the existing IIFE (line 82) is meant to prevent double-injection during React re-renders. The `useEffect` approach preserves this — it runs once per mount (no deps = empty array), which is equivalent to the IIFE's guard.
2. `markerData` (from `useMemo`) is already memoized and stable across renders — no `useRef` needed to avoid stale closures.
3. The systemic React 19 hydration bug (`docs/fix/errors.md:51-60`) means `useEffect` already runs in practice (server render is broken but client-side bootstrap works). This fix is consistent with that pre-existing issue.
4. The `#admin-courts-leaflet` container (line 128) is already in the DOM before the `useEffect` fires, because the effect runs after mount — no timing issue.

---

## Unverified

- Whether `useEffect` without `[markerData]` as dep causes stale data (the existing IIFE re-evaluates `markers` from the captured closure each time). Adding `[markerData]` to deps is correct but causes an extra bootstrap cycle when courts change. The existing code already has this behavior via the `${JSON.stringify(markerData)}` template injection.
- Whether the `leaflet.js` `onload` callback fires reliably when the CDN is slow — no timeout or error boundary is present in the existing code.
- Whether removing the `<script>` tag from JSX eliminates the error in the Next.js streaming SSR context, or whether additional changes to the Next.js config (`experimental.strictNextScripts` or similar) are needed.

---

## Prior Context (from 1-explore.md original)

This explore phase was triggered by a new error not covered in the original 1-explore. The original 1-explore planned for Google Maps JS API via `@vis.gl/react-google-maps`. The implementation (2-implement.md) pivoted to Leaflet loaded via CDN because `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` was not configured. The current file (`admin-courts-map.tsx`) uses Leaflet with the inline `<script dangerouslySetInnerHTML>` pattern. This explore finds that pattern is broken in Next.js App Router streaming SSR.
