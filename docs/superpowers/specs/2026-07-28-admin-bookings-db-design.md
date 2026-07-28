# Admin Bookings — Mock to Database Migration

## Context

The `/admin/bookings` page currently uses hardcoded mock data from `@/lib/mock-data`. The goal is to replace it with real database data using the DAL & DTO pattern.

## Approach

Follow the existing DAL & DTO pattern:
- `lib/actions/admin-bookings-actions.ts` — Server action (thin wrapper)
- `data/booking-dto.ts` — DAL with Prisma query
- `lib/dto/booking.ts` — DTO types

## Changes

### 1. DTO Types (`lib/dto/booking.ts`)

Add `AdminBookingDetailDTO` for full booking details:

```typescript
export interface AdminBookingDetailDTO {
  id: string;
  referenceNumber: string;
  userName: string;
  userPhone: string | null;
  courtName: string;
  courtVenue: string;
  date: string;        // yyyy-MM-dd
  startTime: string;   // HH:mm
  endTime: string;     // HH:mm
  subtotal: number;
  convenienceFee: number;
  total: number;
  status: BookingStatusDTO;
  createdAt: string;   // ISO string for formatting in UI
}
```

### 2. DAL (`data/booking-dto.ts`)

Add `getAdminBookingsDTO()`:

```typescript
export async function getAdminBookingsDTO(): Promise<AdminBookingDetailDTO[]> {
  const bookings = await prisma.booking.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      court: { select: { name: true, location: true } },
      user: { include: { profile: { select: { fullName: true, phoneNumber: true } } } },
    },
  });

  return bookings.map(mapBookingToDetailDTO);
}
```

Add helper `mapBookingToDetailDTO()` with status mapping.

### 3. Server Action (`lib/actions/admin-bookings-actions.ts`)

```typescript
'use server';

import { getAdminBookingsDTO } from '@/data/booking-dto';

export async function getAdminBookingsAction(): Promise<AdminBookingDetailDTO[]> {
  try {
    return await getAdminBookingsDTO();
  } catch (error) {
    console.error('Failed to fetch admin bookings:', error);
    return [];
  }
}
```

### 4. Page (`app/(protected)/admin/bookings/page.tsx`)

- Convert to Server Component (remove `'use client'`)
- Import and call `getAdminBookingsAction()`
- Pass data to client sub-component for interactivity (search, dialog)

## Data Flow

```
Page (Server)                    Client Sub-component
    │                                    │
    ├─ getAdminBookingsAction() ────────►│
    │                                   │
    │    ← AdminBookingDetailDTO[] ──────┤
    │                                   │
    │                                   ├─ useState (search)
    │                                   ├─ useState (selectedBooking)
    │                                   └─ Filter + Display
```

## Status Mapping

| DB (BookingStatus) | UI (BookingStatusDTO) |
|--------------------|-----------------------|
| CONFIRMED          | upcoming              |
| COMPLETED          | completed             |
| CANCELLED          | cancelled             |
| REFUNDED           | refunded              |
| PENDING            | pending               |

## Notes

- `date` stored as `DateTime @db.Date` — convert to `yyyy-MM-dd` string
- `startTime`/`endTime` stored as `DateTime @db.Time` — convert to `HH:mm` string
- Search remains client-side for instant filtering
- Error handling: server action returns empty array on failure
