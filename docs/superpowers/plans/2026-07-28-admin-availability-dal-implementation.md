# Admin Availability DAL Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate `app/(protected)/admin/availability/page.tsx` from mock data to database using the DAL/DTO pattern.

**Architecture:** Replace `import { courts } from "@/lib/mock-data"` with server actions that call DAL functions. Blocked slots persist to `blocked_slot` table with user confirmation before saving.

**Tech Stack:** Next.js, Prisma, MySQL, server actions, DAL/DTO pattern

---

## File Map

| File | Action |
|------|--------|
| `lib/dto/availability.ts` | Create - DTO types |
| `data/availability-dto.ts` | Create - DAL with Prisma queries |
| `lib/actions/availability-actions.ts` | Create - server action wrappers |
| `app/(protected)/admin/availability/page.tsx` | Modify - use server actions |
| `app/(protected)/admin/page.tsx` | Check - verify pattern consistency |

---

## Task 1: Create DTO Types

**Files:**
- Create: `lib/dto/availability.ts`

- [ ] **Step 1: Create DTO types file**

```typescript
// lib/dto/availability.ts

export interface CourtDTO {
  id: number;
  uuid: string;
  name: string;
  venueName: string;
}

export interface BlockedSlotDTO {
  id: number;
  courtId: number;
  date: string;   // yyyy-MM-dd
  time: string;   // HH:mm
  reason: string | null;
}
```

- [ ] **Step 2: Commit**

```bash
git add lib/dto/availability.ts
git commit -m "feat(admin): add availability DTO types"
```

---

## Task 2: Create DAL Functions

**Files:**
- Create: `data/availability-dto.ts`

Note: Prisma `blocked_slot.date` is `DateTime @db.Date`, so it must be compared with date-only range. `blocked_slot.time` is `DateTime @db.Time`, stored as time on 1970-01-01.

- [ ] **Step 1: Create DAL file**

```typescript
// data/availability-dto.ts
import 'server-only';
import { prisma } from '@/lib/prisma';
import type { CourtDTO, BlockedSlotDTO } from '@/lib/dto/availability';

export async function getCourtsDTO(): Promise<CourtDTO[]> {
  const courts = await prisma.court.findMany({
    include: {
      venue: {
        select: { name: true },
      },
    },
    orderBy: { name: 'asc' },
  });

  return courts.map((court) => ({
    id: court.id,
    uuid: court.uuid,
    name: court.name,
    venueName: court.venue.name,
  }));
}

export async function getBlockedSlotsDTO(
  courtId: number,
  dateStr: string
): Promise<BlockedSlotDTO[]> {
  const date = new Date(dateStr);
  // Set to midnight for date-only comparison
  date.setHours(0, 0, 0, 0);

  const blockedSlots = await prisma.blockedSlot.findMany({
    where: {
      courtId,
      date,
    },
    orderBy: { time: 'asc' },
  });

  return blockedSlots.map((slot) => ({
    id: slot.id,
    courtId: slot.courtId,
    date: slot.date.toISOString().split('T')[0],
    time: slot.time.toString().slice(0, 5), // e.g. "09:00"
    reason: slot.reason,
  }));
}

export async function createBlockedSlotDTO(
  courtId: number,
  dateStr: string,
  timeStr: string
): Promise<void> {
  const date = new Date(dateStr);
  date.setHours(0, 0, 0, 0);

  // Parse time string "HH:mm" to create a time value
  const [hours, minutes] = timeStr.split(':').map(Number);
  const time = new Date('1970-01-01T' + timeStr + ':00');

  await prisma.blockedSlot.create({
    data: {
      courtId,
      date,
      time,
    },
  });
}

export async function deleteBlockedSlotDTO(
  courtId: number,
  dateStr: string,
  timeStr: string
): Promise<void> {
  const date = new Date(dateStr);
  date.setHours(0, 0, 0, 0);

  const time = new Date('1970-01-01T' + timeStr + ':00');

  await prisma.blockedSlot.deleteMany({
    where: {
      courtId,
      date,
      time,
    },
  });
}
```

- [ ] **Step 2: Commit**

```bash
git add data/availability-dto.ts
git commit -m "feat(admin): add availability DAL functions"
```

---

## Task 3: Create Server Actions

**Files:**
- Create: `lib/actions/availability-actions.ts`

- [ ] **Step 1: Create server actions file**

```typescript
// lib/actions/availability-actions.ts
'use server';

import {
  getCourtsDTO,
  getBlockedSlotsDTO,
  createBlockedSlotDTO,
  deleteBlockedSlotDTO,
} from '@/data/availability-dto';
import type { CourtDTO, BlockedSlotDTO } from '@/lib/dto/availability';

export async function getCourtsAction(): Promise<CourtDTO[]> {
  try {
    return await getCourtsDTO();
  } catch (error) {
    console.error('Failed to fetch courts:', error);
    return [];
  }
}

export async function getBlockedSlotsAction(
  courtId: number,
  dateStr: string
): Promise<BlockedSlotDTO[]> {
  try {
    return await getBlockedSlotsDTO(courtId, dateStr);
  } catch (error) {
    console.error('Failed to fetch blocked slots:', error);
    return [];
  }
}

export async function toggleBlockedSlotAction(
  courtId: number,
  dateStr: string,
  timeStr: string,
  isBlocked: boolean
): Promise<void> {
  try {
    if (isBlocked) {
      await deleteBlockedSlotDTO(courtId, dateStr, timeStr);
    } else {
      await createBlockedSlotDTO(courtId, dateStr, timeStr);
    }
  } catch (error) {
    console.error('Failed to toggle blocked slot:', error);
    throw error;
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add lib/actions/availability-actions.ts
git commit -m "feat(admin): add availability server actions"
```

---

## Task 4: Update Admin Availability Page

**Files:**
- Modify: `app/(protected)/admin/availability/page.tsx:1-162`

Key changes:
1. Replace `import { courts }` with `getCourtsAction`
2. Add `useTransition` for async operations
3. Add state for `blockedSlots` (loaded from DB), `pendingBlockedSlots` (local changes)
4. Fetch blocked slots when court+date selected
5. "Save Changes" button appears when `pendingBlockedSlots` differs from `blockedSlots`
6. On save, iterate through changed slots and call `toggleBlockedSlotAction`

- [ ] **Step 1: Replace the full file content**

```tsx
// app/(protected)/admin/availability/page.tsx
"use client";

import { useState, useTransition, useEffect, useCallback } from "react";
import { format } from "date-fns";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  getCourtsAction,
  getBlockedSlotsAction,
  toggleBlockedSlotAction,
} from "@/lib/actions/availability-actions";
import type { CourtDTO, BlockedSlotDTO } from "@/lib/dto/availability";

const TIME_SLOTS = [
  "06:00", "07:00", "08:00", "09:00", "10:00", "11:00",
  "12:00", "13:00", "14:00", "15:00", "16:00", "17:00",
  "18:00", "19:00", "20:00", "21:00", "22:00",
];

export default function AdminAvailabilityPage() {
  const [courts, setCourts] = useState<CourtDTO[]>([]);
  const [selectedCourtId, setSelectedCourtId] = useState<string>("");
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [blockedSlots, setBlockedSlots] = useState<string[]>([]);
  const [pendingBlockedSlots, setPendingBlockedSlots] = useState<string[]>([]);
  const [isLoadingCourts, setIsLoadingCourts] = useState(true);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Fetch courts on mount
  useEffect(() => {
    getCourtsAction().then((data) => {
      setCourts(data);
      setIsLoadingCourts(false);
    });
  }, []);

  // Fetch blocked slots when court + date selected
  useEffect(() => {
    if (!selectedCourtId || !selectedDate) return;

    setIsLoadingSlots(true);
    const dateStr = format(selectedDate, "yyyy-MM-dd");
    const courtDbId = parseInt(selectedCourtId, 10);

    getBlockedSlotsAction(courtDbId, dateStr)
      .then((slots: BlockedSlotDTO[]) => {
        const slotKeys = slots.map((s) => `${s.date}-${s.time}`);
        setBlockedSlots(slotKeys);
        setPendingBlockedSlots(slotKeys);
      })
      .finally(() => setIsLoadingSlots(false));
  }, [selectedCourtId, selectedDate]);

  const selectedCourt = courts.find((c) => c.id.toString() === selectedCourtId);

  const getSlotKey = (date: Date, time: string) => {
    return `${format(date, "yyyy-MM-dd")}-${time}`;
  };

  const isSlotBlocked = (date: Date, time: string) => {
    if (!date) return false;
    return pendingBlockedSlots.includes(getSlotKey(date, time));
  };

  const toggleSlot = (date: Date, time: string) => {
    const key = getSlotKey(date, time);
    if (pendingBlockedSlots.includes(key)) {
      setPendingBlockedSlots(pendingBlockedSlots.filter((s) => s !== key));
    } else {
      setPendingBlockedSlots([...pendingBlockedSlots, key]);
    }
  };

  const hasUnsavedChanges = JSON.stringify(pendingBlockedSlots.sort()) !== JSON.stringify(blockedSlots.sort());

  const handleSaveChanges = () => {
    if (!selectedCourtId || !selectedDate) return;

    setIsSaving(true);
    const dateStr = format(selectedDate, "yyyy-MM-dd");
    const courtDbId = parseInt(selectedCourtId, 10);

    // Find added slots (in pending but not in blocked)
    const addedSlots = pendingBlockedSlots.filter(
      (s) => !blockedSlots.includes(s)
    );
    // Find removed slots (in blocked but not in pending)
    const removedSlots = blockedSlots.filter(
      (s) => !pendingBlockedSlots.includes(s)
    );

    // Determine which slots to create (added) and which to delete (removed)
    const creates = addedSlots.map((key) => {
      const [, time] = key.split("-");
      return { time };
    });
    const deletes = removedSlots.map((key) => {
      const [, time] = key.split("-");
      return { time };
    });

    startTransition(async () => {
      try {
        // Delete removed slots first
        for (const { time } of deletes) {
          await toggleBlockedSlotAction(courtDbId, dateStr, time, true);
        }
        // Create added slots
        for (const { time } of creates) {
          await toggleBlockedSlotAction(courtDbId, dateStr, time, false);
        }

        // Refresh blocked slots
        const updated = await getBlockedSlotsAction(courtDbId, dateStr);
        const slotKeys = updated.map((s) => `${s.date}-${s.time}`);
        setBlockedSlots(slotKeys);
        setPendingBlockedSlots(slotKeys);
      } catch (error) {
        console.error("Failed to save changes:", error);
      } finally {
        setIsSaving(false);
      }
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Manage Availability</h1>
        <p className="text-muted-foreground">
          Set blocked and available time slots for your courts
        </p>
      </div>

      <div className="flex flex-col gap-4 md:flex-row md:items-center">
        <div className="w-full md:w-64">
          <Select
            value={selectedCourtId}
            onValueChange={(value) => {
              setSelectedCourtId(value || "");
              setBlockedSlots([]);
              setPendingBlockedSlots([]);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select court" />
            </SelectTrigger>
            <SelectContent>
              {courts.map((court) => (
                <SelectItem key={court.id} value={court.id.toString()}>
                  {court.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {selectedCourt && (
          <Badge variant="outline" className="md:ml-2">
            {selectedCourt.venueName}
          </Badge>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Select Date</CardTitle>
          </CardHeader>
          <CardContent>
            <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={(date) => {
                setSelectedDate(date);
                if (date && selectedCourtId) {
                  // Slots will be fetched by the useEffect
                }
              }}
              className="rounded-md border"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              {selectedDate
                ? `Time Slots for ${format(selectedDate, "MMMM d, yyyy")}`
                : "Select a date to view time slots"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!selectedDate ? (
              <p className="text-muted-foreground text-center py-8">
                Select a date from the calendar to view and manage time slots
              </p>
            ) : !selectedCourtId ? (
              <p className="text-muted-foreground text-center py-8">
                Select a court to view time slots
              </p>
            ) : isLoadingSlots ? (
              <p className="text-muted-foreground text-center py-8">
                Loading...
              </p>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {TIME_SLOTS.map((time) => {
                    const blocked = isSlotBlocked(selectedDate, time);
                    return (
                      <Button
                        key={time}
                        variant={blocked ? "secondary" : "outline"}
                        size="sm"
                        onClick={() => toggleSlot(selectedDate, time)}
                        className={cn(
                          "text-xs",
                          blocked && "bg-muted line-through opacity-60"
                        )}
                      >
                        {time}
                      </Button>
                    );
                  })}
                </div>

                {hasUnsavedChanges && (
                  <div className="flex justify-end">
                    <Button
                      onClick={handleSaveChanges}
                      disabled={isSaving || isPending}
                    >
                      {isSaving ? "Saving..." : "Save Changes"}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Legend</CardTitle>
        </CardHeader>
        <CardContent className="flex gap-4">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded border border-input bg-background" />
            <span className="text-sm">Available</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-muted" />
            <span className="text-sm">Blocked</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add "app/(protected)/admin/availability/page.tsx"
git commit -m "feat(admin): use database for availability management"
```

---

## Task 5: Verify Implementation

**Files:**
- Check: `app/(protected)/admin/availability/page.tsx`

- [ ] **Step 1: Verify no mock data import**

```bash
grep -n "mock-data" "app/(protected)/admin/availability/page.tsx"
```
Expected: no output (no mock data import)

- [ ] **Step 2: Verify all required imports present**

```bash
grep -n "from \"@/lib/actions/availability-actions\"" "app/(protected)/admin/availability/page.tsx"
grep -n "from \"@/lib/dto/availability\"" "app/(protected)/admin/availability/page.tsx"
```
Expected: both imports present

- [ ] **Step 3: Check for TypeScript errors**

```bash
npx tsc --noEmit --pretty
```
Expected: no errors (or only pre-existing errors unrelated to this change)

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "feat(admin): complete availability database migration"
```

---

## Spec Coverage Check

- [x] DTO types created in `lib/dto/availability.ts`
- [x] DAL functions in `data/availability-dto.ts` using Prisma
- [x] Server actions in `lib/actions/availability-actions.ts`
- [x] Page updated to use server actions with pending/save flow
- [x] No mock data import remaining
- [x] Confirm-first save flow implemented

## Type Consistency Check

- `CourtDTO.id` is `number` (DB int)
- `BlockedSlotDTO.date` is `string` (yyyy-MM-dd)
- `BlockedSlotDTO.time` is `string` (HH:mm)
- All function signatures match across DAL → Actions → Page
