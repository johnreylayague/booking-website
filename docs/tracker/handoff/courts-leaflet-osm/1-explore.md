# 1-explore — courts-leaflet-osm

## Locations

| File | Line(s) | Relevance |
|---|---|---|
| `app/(protected)/admin/courts/_components/admin-courts-map.tsx` | 1-172 | Target file to replace (Google Maps iframe → Leaflet) |
| `app/(protected)/admin/courts/page.tsx` | 43-66 | Data-fetching page; passes `courts[]` + `venues[]` to map |
| `lib/queries/court.ts` | 41-67 | `getCourts()` maps `coordinates` from Prisma JSON |
| `lib/queries/venue.ts` | 1-25 | `getVenues()` exposes `coordinates?: { lat, lng }` on `VenueOption` |
| `lib/schemas/court-schema.ts` | 35-46 | `parseCourtCoordinates()` helper (no change needed) |
| `prisma/court-seed.ts` | 53-60 | c3/c4 carry explicit coords; others fall back to parent venue |

## What to Reuse

- `VenueForMap` interface — shape of venue objects passed to the map component
- `AdminCourtsMap` props — `{ courts: Court[], venues: VenueForMap[] }`
- Coordinate resolution logic (lines 48-64) — `court.coordinates → venue.coordinates → skip`
- `DEFAULT_CENTER` `{ lat: 14.5995, lng: 120.9842 }` — Manila, map center
- `data-testid="admin-courts-marker"` + `data-court-id` — must be preserved for Playwright
- `data-testid="admin-courts-info-window"` — must be preserved for Playwright
- Edit link URL `/admin/courts?edit=${court.id}` — must be preserved
- `data-testid="admin-courts-map-card"` on Card root
- `lib/queries/venue.ts` — no changes needed
- `lib/queries/court.ts` — no changes needed
- `lib/schemas/court-schema.ts` — no changes needed

## End-to-End Flow

```
1. AdminCourtsPage renders
2. Promise.all([getCourts(), getVenues(), getSportTypes()])
3. AdminCourtsMap receives { courts, venues }
4. venueByUuid Map built from venues
5. markers array: courts.map → court.coordinates ?? venue.coordinates ?? null
6. displayable = markers.filter(lat/lng !== null) — courts without coords SKIPPED
7. Leaflet MapContainer at DEFAULT_CENTER (Manila)
8. Each displayable court → <Marker> at (lat, lng)
9. Marker click → <Popup> with court name + Edit link
10. Sidebar marker buttons toggle selectedCourtId state → info window
```

## Assumptions

| Item | Status |
|---|---|
| Leaflet + react-leaflet will be installed | ASSUMED |
| leaflet peer dep version compatible with react-leaflet v4 | ASSUMED |
| AdminCourtsMap already 'use client' — no SSR window issues | CONFIRMED |
| DEFAULT_CENTER (Manila) is appropriate | CONFIRMED |
| Courts without coords are skipped from map (sidebar still shows them) | CONFIRMED |
| data-testid attrs must be preserved | CONFIRMED |
| No changes needed to venue.ts, court.ts, court-schema.ts | CONFIRMED |

## Unverified

1. Leaflet / react-leaflet package availability in package.json
2. OSM tile server rate limits in production
3. Marker icon assets in Next.js (leaflet default icons require fix)
4. Responsive behavior of h-[420px] on mobile
5. Popup vs sidebar redundancy after switching to Leaflet native popups
