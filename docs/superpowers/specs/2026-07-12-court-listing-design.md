# Court Listing - Server Component Conversion

## Status: Approved

## Context
The main court listing page (`app/(main)/page.tsx`) currently uses mock data. We need to convert it to use real database data via Prisma.

## Design

### Approach
Convert `app/(main)/page.tsx` from a Client Component to a Server Component that fetches courts directly from Prisma.

### Changes

**`app/(main)/page.tsx`**
- Remove `'use client'` directive
- Add `async` to function signature
- Fetch courts via Prisma with `include: { venue, sportType, operatingHours }`
- Map database fields to `Court` type

**Data Mapping**
| Database Field | Court Type Field |
|----------------|------------------|
| `court.uuid` | `court.id` (string) |
| `court.name` | `court.name` |
| `court.sportType.name` | `court.sport` (lowercase) |
| `court.venue.name` | `court.venue` |
| `court.venue.uuid` | `court.venueId` |
| `court.description` | `court.description` |
| `court.images` | `court.images` |
| `court.pricePerHour` | `court.pricePerHour` |
| `court.amenities` | `court.amenities` |
| `court.rules` | `court.rules` |
| `court.rating` | `court.rating` |
| `court.reviewCount` | `court.reviewCount` |
| `court.location` | `court.location` |
| `court.operatingHours` | `court.operatingHours` |
| `court.coordinates` | `court.coordinates` |

### Scope
- Court listing only (no filtering yet)
- FilterBar component remains but won't be functional
- Stats show hardcoded counts from seeded data

### Files
- `app/(main)/page.tsx` - Modify

## Implementation Plan
1. Convert page to async Server Component
2. Import prisma from `@/lib/prisma`
3. Fetch courts with relations
4. Map fields to Court type
5. Remove mock data imports
6. Remove unused hooks (useState, useMemo)
