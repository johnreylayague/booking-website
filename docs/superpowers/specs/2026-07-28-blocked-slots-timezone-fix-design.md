# Blocked Slots Timezone Fix Design

## Problem

`createBlockedSlotDTO` converts the date string to UTC via `Date.UTC()`, but MySQL `DATE` type has no timezone — it just stores the calendar date. When reading back, `getTimezoneOffset()` is applied incorrectly, causing date mismatch.

**Example:**
- Frontend sends: `"2026-07-01"`
- Stored in DB as UTC: `2026-07-01T00:00:00.000Z`
- When reading back with timezone offset: `2026-06-30`
- Comparison fails: `2026-06-30 !== 2026-07-01`

## Solution

Store dates as local dates (not UTC) and compare them directly without timezone offset conversion.

## Changes

### 1. `createBlockedSlotDTO` — Parse as local date

```typescript
// BEFORE:
const date = new Date(Date.UTC(year, month - 1, day));

// AFTER:
const date = new Date(`${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`);
```

### 2. `deleteBlockedSlotDTO` — Same change

Apply the same fix so create and delete use consistent date parsing.

### 3. `getBlockedSlotsDTO` — Remove timezone conversion

```typescript
// BEFORE:
const localDate = new Date(slot.date.getTime() + slot.date.getTimezoneOffset() * 60000);
return localDate.toISOString().split('T')[0] === dateStr;

// AFTER:
return slot.date.toISOString().split('T')[0] === dateStr;
```

## Files Affected

- `data/availability-dto.ts`

## Verification

After the fix:
1. Block a time slot on `2026-07-01`
2. The slot should appear with strikethrough styling
3. Reload the page — the blocked slot should persist
