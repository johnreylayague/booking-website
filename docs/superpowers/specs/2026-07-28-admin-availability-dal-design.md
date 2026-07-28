# Admin Availability DAL Design

## Context

Migrate `app/(protected)/admin/availability/page.tsx` from mock data to database.

## Current State

- Uses `courts` from `@/lib/mock-data`
- Blocked slots managed in local React state only
- No persistence to database

## Database Schema

### `court` table
| Column | Type |
|--------|------|
| id | int PK |
| uuid | varchar UNIQUE |
| venueId | int FK |
| name | varchar |
| sportTypeId | int FK |
| description | varchar |
| images | longtext |
| pricePerHour | decimal |
| ... | ... |

### `blocked_slot` table
| Column | Type |
|--------|------|
| id | int PK auto_increment |
| uuid | varchar UNIQUE |
| courtId | int FK |
| date | date |
| time | time |
| reason | varchar nullable |
| createdAt | datetime |

### `venue` table
| Column | Type |
|--------|------|
| id | int PK |
| uuid | varchar UNIQUE |
| name | varchar |

## DTO Types

**`lib/dto/availability.ts`**
```typescript
export interface CourtDTO {
  id: number;      // internal DB id
  uuid: string;   // public identifier
  name: string;
  venueName: string;
}

export interface BlockedSlotDTO {
  id: number;
  courtId: number;
  date: string;   // yyyy-MM-dd
  time: string;    // HH:mm
  reason: string | null;
}
```

## DAL Functions

**`data/availability-dto.ts`**

| Function | Purpose |
|----------|---------|
| `getCourtsDTO()` | Fetch all courts with venue name |
| `getBlockedSlotsDTO(courtId: number, date: string)` | Fetch blocked slots for court + date |
| `createBlockedSlotDTO(courtId: number, date: string, time: string)` | Create blocked_slot |
| `deleteBlockedSlotDTO(courtId: number, date: string, time: string)` | Delete blocked_slot |

## Server Actions

**`lib/actions/availability-actions.ts`**

| Action | Calls |
|--------|-------|
| `getCourts()` | `getCourtsDTO()` |
| `getBlockedSlots(courtId: number, date: string)` | `getBlockedSlotsDTO()` |
| `toggleBlockedSlot(courtId: number, date: string, time: string)` | Create or delete based on existence |

## UI Changes

**`app/(protected)/admin/availability/page.tsx`**

State changes:
- `selectedCourtId: string` (now stores DB id as string)
- `selectedDate: Date | undefined`
- `blockedSlots: string[]` (persisted, loaded from DB)
- `pendingBlockedSlots: string[]` (local changes not yet saved)
- `isSaving: boolean`
- `isLoading: boolean`

Flow:
1. On court select → fetch blocked slots via server action
2. On slot toggle → update `pendingBlockedSlots` only
3. "Save Changes" button appears when `pendingBlockedSlots !== blockedSlots`
4. On save → call `toggleBlockedSlot` for each changed slot → refresh blocked slots

## Files

| File | Action |
|------|--------|
| `lib/dto/availability.ts` | Create |
| `data/availability-dto.ts` | Create |
| `lib/actions/availability-actions.ts` | Create |
| `app/(protected)/admin/availability/page.tsx` | Modify |
