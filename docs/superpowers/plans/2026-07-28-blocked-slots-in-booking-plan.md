# Blocked Slots in Booking Availability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add blocked slot query to `getAvailableSlots` so blocked slots appear unavailable to customers.

**Architecture:** Modify `getAvailableSlots` to query `prisma.blockedSlot` and check if each time slot is blocked before marking it available.

**Tech Stack:** Next.js, Prisma, MySQL

---

## File Map

- Modify: `data/booking-dto.ts` — contains `getAvailableSlots` function

---

## Tasks

### Task 1: Add blocked slot query to `getAvailableSlots`

**Files:**
- Modify: `data/booking-dto.ts:82-123`

- [ ] **Step 1: Read current implementation**

Read `data/booking-dto.ts` lines 82-123 to understand the current slot generation logic.

- [ ] **Step 2: Add blocked slot query after booking query**

After line 104 (after the bookings query), add:

```typescript
// Query blocked slots for this court
const blockedSlots = await prisma.blockedSlot.findMany({
  where: { courtId: courtDbId },
});

const dateOnly = date.toISOString().split('T')[0];
const blockedTimes = blockedSlots
  .filter(slot => slot.date.toISOString().split('T')[0] === dateOnly)
  .map(slot => slot.time.toISOString().slice(11, 16));
```

- [ ] **Step 3: Update slot availability check**

In the slot loop (around line 113), modify the `isBooked` check to also check `isBlocked`:

```typescript
const isBlocked = blockedTimes.includes(timeStr);
const isBooked = bookings.some((booking) => {
  const bookingStart = booking.startTime.getHours();
  const bookingEnd = booking.endTime.getHours();
  return h >= bookingStart && h < bookingEnd;
});

slots.push({ time: timeStr, available: !isBooked && !isBlocked });
```

- [ ] **Step 4: Verify the file compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 5: Commit**

```bash
git add data/booking-dto.ts
git commit -m "fix: exclude blocked slots from available slots"
```

---

### Task 2: Manual verification

- [ ] **Step 1: Start dev server**

Run: `npm run dev`

- [ ] **Step 2: Verify blocked slots appear disabled**

1. Navigate to a court page as a customer
2. Go to `/admin/availability` and block some time slots for a court on a specific date
3. As a customer, select that court and date
4. **Verify the blocked slots appear greyed out (disabled)**

- [ ] **Step 3: Verify blocked slots cannot be booked**

1. Attempt to click a blocked slot
2. **Verify it cannot be selected**
