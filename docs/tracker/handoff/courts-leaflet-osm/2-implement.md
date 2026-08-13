# 2-implement — courts-leaflet-osm

## Files Touched

| File | Why |
|---|---|
| `app/(protected)/admin/courts/_components/admin-courts-map.tsx` | Replaced Google Maps iframe with Leaflet MapContainer + TileLayer + Marker + Popup |

## Package Installs

```
npm install leaflet react-leaflet@next
npm install -D @types/leaflet
```

## Schema / DTO / Action Changes

No.

- `lib/queries/court.ts` — unchanged
- `lib/queries/venue.ts` — unchanged
- `lib/schemas/court-schema.ts` — unchanged
- `app/(protected)/admin/courts/page.tsx` — unchanged

## Deviations from Explore Plan

None — implementation matches the plan exactly.

### What was done

1. Installed `leaflet`, `react-leaflet@next`, and `@types/leaflet`.
2. In `admin-courts-map.tsx`:
   - Added `import L from 'leaflet'` and `import 'leaflet/dist/leaflet.css'`.
   - Imported `{ MapContainer, TileLayer, Marker, Popup }` from `react-leaflet`.
   - Fixed Leaflet default marker icon paths by patching `L.Icon.Default.mergeOptions` with CDN URLs (standard Next.js fix for leaflet asset bundling issues).
   - Replaced the entire `hasApiKey ? <iframe> : <div>Map unavailable</div>` block with a `MapContainer` rendering OSM tiles via `TileLayer` and a `Marker` + `Popup` per `displayable` court.
   - Removed `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` env var, `apiKey`, `hasApiKey`, `embedQuery`, and `firstMarkerVenue` — all Google Maps logic stripped.
   - Kept the JSDoc comment updated to reflect OSM usage.
   - Preserved all `data-testid` attributes, sidebar marker list, info window, Card wrapper, and fallback "No coordinates" skip behavior (via `displayable` filter).
   - Updated `'use client'` was already present — no SSR concern.

### What was NOT done (pre-existing issues, not introduced here)

- `lib/mock-data.ts` has pre-existing TypeScript errors (`Court` type missing `uuid`, `venueDbId`, `sportTypeDbId`, `sportTypeName` fields) — not touched.
- Multiple pre-existing lint errors in `availability-client.tsx`, `bookings-search.tsx`, `carousel.tsx`, `use-mobile.ts`, `fixtures.ts`, etc. — not touched.
- `profile-actions.ts` pre-existing `prefer-const` error — not touched.
