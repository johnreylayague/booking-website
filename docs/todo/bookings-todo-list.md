# Bookings TODO List

**Last Updated:** 2026-07-27

## Overview

Outstanding tasks for optimizing the bookings page and related components.

---

## 1. Optimize Bookings Page: Combine Multiple Court Queries into Single Request

**Status:** Not Started
**Priority:** High

### Problem

The bookings page currently makes **multiple separate queries** — one query per booking card to fetch court data (N+1 problem). Each `BookingCard` or `BookingCardServer` likely calls `getCourtById(booking.courtId)` individually.

### Example (Current Pattern)

```
bookings.map(booking => <BookingCardServer courtId={booking.courtId} />)
// Each <BookingCardServer> calls getCourtById(courtId) → N queries for N bookings
```

### Solution

Replace per-card court fetching with a **single batch request**:

1. Collect all `courtId` values from the bookings list
2. Create a `getCourtsByIds(courtIds: string[])` function that fetches all courts in **one DB call**
3. Pass the pre-fetched court data to each card, or fetch all courts at the page level

### Tasks

- [ ] Identify current court fetch pattern in bookings page
- [ ] Create `getCourtsByIds(courtIds: string[])` query function
- [ ] Update bookings page to fetch all courts in single request
- [ ] Pass court data to BookingCard/BookingCardServer components
- [ ] Verify no N+1 queries remain

### References

- `lib/queries/getCourtById.ts` — existing single-court query to model batch version from
- `app/(protected)/bookings/page.tsx` — bookings page

---

## File Dependencies

```
lib/queries/getCourtsByIds.ts  # NEW: batch court query
app/(protected)/bookings/page.tsx  # update to use batch query
```
