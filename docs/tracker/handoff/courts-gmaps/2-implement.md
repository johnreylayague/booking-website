# 2-implement — courts-gmaps

## Files Touched

| File | Reason |
|------|--------|
| `app/(protected)/admin/courts/_components/admin-courts-map.tsx` | Replaced `<script dangerouslySetInnerHTML>` JSX (lines 76-120) with `useEffect` + direct DOM manipulation to fix "Encountered a script tag while rendering React component" error |

## What Changed

- Added `useEffect` to the `react` import
- Removed the `<script dangerouslySetInnerHTML>` block entirely
- Added a `useEffect(() => { ... }, [markerData])` hook containing all Leaflet bootstrap logic (CSS injection, JS injection, map init, marker creation, bounds fitting)
- No structural changes to the JSX return — the `#admin-courts-leaflet` container and marker list remain unchanged
