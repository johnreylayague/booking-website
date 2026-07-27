# Booking Panel Full End-to-End Implementation

## Overview

Implement complete booking flow from court detail page → slot selection → checkout → confirmation using real database instead of mock data.

## Scope

| Feature | Status |
|---------|--------|
| Real DB slot availability | New |
| Booking persistence | New |
| Auth-required checkout | Existing (auth pattern) |
| Simulated payment | Existing |

## Out of Scope

- Real payment gateway integration (GCash/Maya/Card APIs)
- Multi-hour bookings
- Pre-loading date availability (dates with open slots)
- Guest checkout

---

## Design

### 1. Prisma Schema Changes

**File:** `prisma/schema.prisma`

Add `Booking` model with supporting enums:

```prisma
model Booking {
  id              String        @id @default(uuid())
  referenceNumber String        @unique
  userId          String
  courtId         Int
  date            DateTime      @db.Date
  startTime       DateTime      @db.Time
  endTime         DateTime      @db.Time
  duration        Int           @default(1)
  subtotal        Decimal       @db.Decimal(12, 2)
  convenienceFee  Decimal       @db.Decimal(12, 2)
  total           Decimal       @db.Decimal(12, 2)
  status          BookingStatus @default(CONFIRMED)
  paymentMethod   PaymentMethod?
  createdAt       DateTime      @default(now())

  court Court @relation(fields: [courtId], references: [id])
  user  User  @relation(fields: [userId], references: [id])

  @@index([courtId, date])
  @@map("booking")
}

enum BookingStatus {
  CONFIRMED
  CANCELLED
  COMPLETED
  REFUNDED
}

enum PaymentMethod {
  GCASH
  MAYA
  CARD
}
```

**After schema change, run:**
```bash
npx prisma migrate dev
npx prisma generate
```

**Import generated enums from:**
```typescript
import { BookingStatus, PaymentMethod } from '@/prisma/generated/prisma/enums';
```

---

### 2. Data Access Layer

**File:** `data/booking-dto.ts` (new) — follows existing DTO naming convention

```typescript
import 'server-only';
import { prisma } from '@/lib/prisma';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { TimeSlot } from '@/lib/types';

export async function getAvailableSlots(
  courtDbId: number,
  date: Date
): Promise<TimeSlot[]> {
  // 1. Get court's operating hours for this day of week
  const dayOfWeek = date.getDay();
  const operatingHours = await prisma.operatingHours.findFirst({
    where: { courtId: courtDbId, dayOfWeek },
  });

  if (!operatingHours || operatingHours.closed) {
    return [];
  }

  // 2. Get confirmed bookings for this court + date
  const bookings = await prisma.booking.findMany({
    where: {
      courtId: courtDbId,
      date: date,
      status: BookingStatus.CONFIRMED,
    },
    select: { startTime: true, endTime: true },
  });

  // 3. Generate hourly slots and mark unavailable if booked
  const slots: TimeSlot[] = [];
  const openHour = operatingHours.openTime.getHours();
  const closeHour = operatingHours.closeTime.getHours();

  for (let h = openHour; h < closeHour; h++) {
    const timeStr = `${h.toString().padStart(2, '0')}:00`;

    // Check if this slot overlaps with any confirmed booking
    const isBooked = bookings.some((booking) => {
      const bookingStart = booking.startTime.getHours();
      const bookingEnd = booking.endTime.getHours();
      return h >= bookingStart && h < bookingEnd;
    });

    slots.push({ time: timeStr, available: !isBooked });
  }

  return slots;
}
```

---

### 3. Server Actions

**File:** `actions/booking-actions.ts` (new)

```typescript
'use server';

import { getCurrentSession } from '@/data/auth';
import { prisma } from '@/lib/prisma';
import { getAvailableSlots } from '@/data/booking-dto';
import { BookingStatus, PaymentMethod } from '@/prisma/generated/prisma/enums';
import { TimeSlot } from '@/lib/types';
import { revalidatePath } from 'next/cache';

export async function fetchAvailableSlots(
  courtDbId: number,
  dateStr: string
): Promise<TimeSlot[]> {
  const date = new Date(dateStr);
  return getAvailableSlots(courtDbId, date);
}

export async function createBooking(data: {
  courtDbId: number;
  date: string;
  startTime: string;
  endTime: string;
  subtotal: number;
  convenienceFee: number;
  total: number;
  paymentMethod: PaymentMethod;
}) {
  const session = await getCurrentSession();
  if (!session?.user?.id) {
    throw new Error('Unauthorized');
  }

  // Generate reference number
  const year = new Date().getFullYear();
  const random = Math.floor(Math.random() * 999999)
    .toString()
    .padStart(6, '0');
  const referenceNumber = `CA-${year}-${random}`;

  const booking = await prisma.booking.create({
    data: {
      referenceNumber,
      userId: session.user.id,
      courtId: data.courtDbId,
      date: new Date(data.date),
      startTime: new Date(`1970-01-01T${data.startTime}:00`),
      endTime: new Date(`1970-01-01T${data.endTime}:00`),
      duration: 1,
      subtotal: data.subtotal,
      convenienceFee: data.convenienceFee,
      total: data.total,
      status: BookingStatus.CONFIRMED,
      paymentMethod: data.paymentMethod,
    },
  });

  revalidatePath('/bookings');
  return booking;
}
```

---

### 4. BookingPanel Component

**Architecture: Server shell + Client child**

**File:** `components/shared/booking-panel.tsx` (modify to Server Component)

```typescript
// Server Component - thin shell that fetches initial data and renders client child
import { CourtDTO } from '@/data/court-dto';
import { BookingPanelClient } from './booking-panel-client';

export async function BookingPanel({ court }: { court: CourtDTO }) {
  return <BookingPanelClient court={court} />;
}
```

**File:** `components/shared/booking-panel-client.tsx` (new - Client Component)

All existing interactive logic moves here:
- `useState` for date, slot, slots
- Calendar interaction
- Slot selection
- Book Now → auth check → sessionStorage → router.push
- Pricing calculation

```typescript
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { CourtDTO } from '@/data/court-dto';
import { fetchAvailableSlots } from '@/actions/booking-actions';
import { TimeSlot, PendingBooking } from '@/lib/types';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Calendar } from '@/components/ui/calendar';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { format } from 'date-fns';

// Named export (not default) - imported by server shell
export function BookingPanelClient({ court }: { court: CourtDTO }) {
  const router = useRouter();
  const { data: session } = useSession();
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);
  const [slots, setSlots] = useState<TimeSlot[]>([]);

  const handleDateSelect = async (date: Date | undefined) => {
    setSelectedDate(date);
    setSelectedSlot(null);
    if (date) {
      const dateStr = format(date, 'yyyy-MM-dd');
      const generatedSlots = await fetchAvailableSlots(court.courtDbId, dateStr);
      setSlots(generatedSlots);
    } else {
      setSlots([]);
    }
  };

  // ... rest of existing interactive logic
}
```

---

### 5. Checkout Page

**File:** `app/(protected)/(customer)/checkout/page.tsx` (modify)

**Changes:**
- Add auth guard at top (redirect to login if no session)
- Replace `getCourtById` mock call with `getCourtDTO`
- Replace simulated "booking storage" with `createBooking` server action
- Store `referenceNumber` in sessionStorage for confirmation page lookup
- Import `PaymentMethod` from generated Prisma enums

```typescript
import { PaymentMethod } from '@/prisma/generated/prisma/enums';

// Before: sessionStorage.setItem('lastBooking', ...)
const booking = await createBooking({
  courtDbId: pendingBooking.courtDbId,
  date: pendingBooking.date,
  startTime: pendingBooking.startTime,
  endTime: pendingBooking.endTime,
  subtotal: pendingBooking.subtotal,
  convenienceFee: pendingBooking.convenienceFee,
  total: pendingBooking.total,
  paymentMethod: paymentMethod as PaymentMethod,
});

sessionStorage.setItem('referenceNumber', booking.referenceNumber);
router.push('/booking/confirmation');
```

---

### 6. Confirmation Page

**File:** `app/(protected)/(customer)/booking/confirmation/page.tsx` (modify)

**Changes:**
- Read `referenceNumber` from sessionStorage
- Fetch booking from DB by reference number
- Display booking details from real data

```typescript
// Fetch from DB instead of sessionStorage
const booking = await prisma.booking.findUnique({
  where: { referenceNumber },
  include: { court: true },
});
```

---

### 7. Type Updates

**File:** `lib/types.ts` (modify)

Add new type for client-side booking state that matches DTO:

```typescript
export interface PendingBookingDTO {
  courtDbId: number;
  courtUuid: string;
  date: string;
  startTime: string;
  endTime: string;
  duration: number;
  subtotal: number;
  convenienceFee: number;
  total: number;
}
```

---

## Implementation Order

1. Add `Booking` model to Prisma schema → run migration
2. Create `data/booking-dto.ts`
3. Create `actions/booking-actions.ts`
4. Update `lib/types.ts` with `PendingBookingDTO`
5. Refactor `booking-panel.tsx` to Server Component
6. Create `booking-panel-client.tsx` (Client Component)
7. Update `checkout/page.tsx` to use `createBooking`
8. Update `confirmation/page.tsx` to read from DB
9. Run TypeScript checks per file

---

## Files Summary

| Action | File |
|--------|------|
| Modify | `prisma/schema.prisma` |
| Create | `data/booking-dto.ts` |
| Create | `actions/booking-actions.ts` |
| Modify | `lib/types.ts` |
| Modify | `components/shared/booking-panel.tsx` |
| Create | `components/shared/booking-panel-client.tsx` |
| Modify | `app/(protected)/(customer)/checkout/page.tsx` |
| Modify | `app/(protected)/(customer)/booking/confirmation/page.tsx` |

---

## Notes

- `PendingBooking` type in `lib/types.ts` kept for backwards compat (checkout still uses it for sessionStorage structure)
- `PendingBookingDTO` is the new type for the full booking flow with DB IDs
- Auth uses existing `better-auth` pattern with `useSession` / `getCurrentSession()` server function
- **BookingPanel architecture**: Server shell (`booking-panel.tsx`) + Client child (`booking-panel-client.tsx`)
  - Server shell: thin wrapper, just renders client child
  - Client child: all interactive logic (state, calendar, slots, navigation)
