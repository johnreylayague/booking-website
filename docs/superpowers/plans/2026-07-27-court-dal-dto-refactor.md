# Plan: Refactor Court Detail Page to DAL/DTO Pattern

## Context

`app/(public)/courts/[id]/page.tsx` directly calls `getCourtById()` — move data fetching to a `data/` DAL module following `data/user-dto.ts` pattern.

## Files to Create

### `data/court-dto.ts`

```typescript
import 'server-only'
import { prisma } from '@/lib/prisma'
import { SportType } from '@/lib/types'

class CourtDTO {
  id: string
  uuid: string
  name: string
  sport: SportType
  venue: string
  venueUuid: string
  venueDbId: number
  sportTypeDbId: number
  sportTypeUuid: string
  sportTypeName: string
  description: string
  images: string[]
  pricePerHour: number
  amenities: string[]
  rules: string[]
  rating: number
  reviewCount: number
  location: string
  operatingHours: {
    dayOfWeek: number
    openTime: string
    closeTime: string
    closed: boolean
  }[]
  coordinates?: { lat: number; lng: number }

  constructor({
    uuid,
    name,
    description,
    images,
    pricePerHour,
    amenities,
    rules,
    rating,
    reviewCount,
    location,
    coordinates,
    venue,
    sportType,
    operatingHours,
  }: {
    uuid: string
    name: string
    description: string | null
    images: string[]
    pricePerHour: number
    amenities: string[]
    rules: string[]
    rating: number
    reviewCount: number
    location: string
    coordinates: { lat: number; lng: number } | null
    venue: { name: string; uuid: string; id: number }
    sportType: { name: string; uuid: string; id: number }
    operatingHours: {
      dayOfWeek: number
      openTime: string
      closeTime: string
      closed: boolean
    }[]
  }) {
    this.id = uuid
    this.uuid = uuid
    this.name = name
    this.sport = sportType.name.toLowerCase() as SportType
    this.venue = venue.name
    this.venueUuid = venue.uuid
    this.venueDbId = venue.id
    this.sportTypeDbId = sportType.id
    this.sportTypeUuid = sportType.uuid
    this.sportTypeName = sportType.name
    this.description = description ?? ''
    this.images = images
    this.pricePerHour = pricePerHour
    this.amenities = amenities
    this.rules = rules
    this.rating = rating
    this.reviewCount = reviewCount
    this.location = location
    this.operatingHours = operatingHours
    this.coordinates = coordinates ?? undefined
  }
}

export async function getCourtDTO(uuid: string) {
  const court = await prisma.court.findUnique({
    where: { uuid },
    include: {
      venue: true,
      sportType: true,
      operatingHours: true,
    },
  })

  if (!court) return null

  return new CourtDTO({
    uuid: court.uuid,
    name: court.name,
    description: court.description,
    images: Array.isArray(court.images)
      ? court.images
      : JSON.parse(String(court.images)),
    pricePerHour: Number(court.pricePerHour),
    amenities: Array.isArray(court.amenities)
      ? court.amenities
      : JSON.parse(String(court.amenities)),
    rules: Array.isArray(court.rules)
      ? court.rules
      : JSON.parse(String(court.rules)),
    rating: Number(court.rating),
    reviewCount: court.reviewCount,
    location: court.location,
    coordinates: court.coordinates
      ? JSON.parse(court.coordinates as string)
      : null,
    venue: {
      name: court.venue.name,
      uuid: court.venue.uuid,
      id: court.venue.id,
    },
    sportType: {
      name: court.sportType.name,
      uuid: court.sportType.uuid,
      id: court.sportType.id,
    },
    operatingHours: court.operatingHours.map((oh) => ({
      dayOfWeek: oh.dayOfWeek,
      openTime: oh.openTime.toString().slice(0, 5),
      closeTime: oh.closeTime.toString().slice(0, 5),
      closed: oh.closed,
    })),
  })
}
```

## Files to Modify

### `app/(public)/courts/[id]/page.tsx`

```diff
- import { getCourtById } from "@/lib/queries/court"
+ import { getCourtDTO } from "@/data/court-dto"

- const court = await getCourtById(id);
+ const court = await getCourtDTO(id);
```

## Verification

1. `npm run build` — no type errors
2. Visit `/courts/[uuid]` — gallery, booking panel, operating hours render correctly
3. `npm run lint` — no errors
