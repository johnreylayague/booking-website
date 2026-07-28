# Blocked Slots in Booking Availability Design

## Problem

`getAvailableSlots` in `data/booking-dto.ts` only checks for existing bookings when determining slot availability. It does not query `prisma.blockedSlot`, so slots blocked by admins appear as available to customers.

## Solution

Add blocked slot query to `getAvailableSlots` and mark blocked slots as unavailable.

## Changes

### File: `data/booking-dto.ts`

**Modify `getAvailableSlots` function (around line 82-123)**

1. **After booking query, add blocked slot query:**
```typescript
const blockedSlots = await prisma.blockedSlot.findMany({
  where: { courtId: courtDbId },
});

const dateOnly = date.toISOString().split('T')[0];
const blockedTimes = blockedSlots
  .filter(slot => slot.date.toISOString().split('T')[0] === dateOnly)
  .map(slot => slot.time.toISOString().slice(11, 16));
```

2. **In the slot loop, check if blocked:**
```typescript
const isBlocked = blockedTimes.includes(timeStr);
const isBooked = bookings.some((booking) => {
  const bookingStart = booking.startTime.getHours();
  const bookingEnd = booking.endTime.getHours();
  return h >= bookingStart && h < bookingEnd;
});

slots.push({ time: timeStr, available: !isBooked && !isBlocked });
```

## Files Affected

- `data/booking-dto.ts`

## Verification

1. Navigate to a court booking page
2. Select a date where you previously blocked some time slots
3. Blocked slots should appear disabled (greyed out)
4. Customer cannot select blocked slots for booking
