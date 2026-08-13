# Slot-Based Operating Hours — Design Spec

**Date:** 2026-08-13
**Worktree:** `20-auth-add-user-type-admincustomer-role`
**Scope:** Replace the open/close time-range model on `/admin/operating-hours` with a per-court, per-day set of available whole-hour slots. Cashier POS reads the same data through a new slot-based API.

## Context

The current `OperatingHours` model uses `openTime`/`closeTime` to represent a contiguous operating window. Three problems:

1. **Minute granularity mismatch.** The admin dialog accepts any `HH:mm`, but the cashier time-slot picker at `app/(protected)/cashier/pos/_components/time-slot-picker.tsx:150` iterates `hour < closeHour` — it truncates to integer hours and treats the close hour as exclusive. A close time of `22:59` displays as `22:00` and stops accepting bookings at `21:59`.
2. **PHT/UTC storage is opaque.** `actions/operating-hours-actions.ts:60-61` writes `new Date("1970-01-01THH:mm:00+08:00")` so the DB column holds the UTC time portion. Reading back via `(getUTCHours() + 8) % 24` recovers PHT. The convention is intentional but confusing — the DB column shows `16:00` for what the user entered as `00:00`.
3. **No way to express non-contiguous hours.** A lunch break (open 06–13, close 15–22) can't be represented as a single range. Adding it would need either two rows per day or a derived list of exceptions.

This redesign addresses all three by changing the data shape from "range" to "set of available hours":

- Admin enters no times at all — just toggles which hours the court is available
- Whole hours only, no minutes anywhere
- Splits (lunch breaks, weekend-evening-only) are first-class

## Decisions

| Decision | Choice | Why |
|---|---|---|
| Storage shape | **Child table** (`OperatingHourSlot` per hour) | MySQL/Prisma-friendly; clean membership queries |
| Admin UI | **24-checkbox toggle grid** per court-day | Direct mapping to data; no input parsing |
| Time granularity | **Whole hours only** (`hour: Int 0..23`) | Matches cashier picker; eliminates mismatch |
| Existing data | **Truncate + seed defaults** | Simpler than range expansion; no minute-edge cases |
| Default slot set | **Hours 6..22 (17 slots)** | Same as existing `ensureOperatingHoursInvariant` default |
| `closed` flag | **Keep on `OperatingHours` parent** | Fast short-circuit; slots preserved when toggled |
| Cashier server guard | **Membership check** (`Set.has`) instead of range | Direct fit for slot model |
| Booking time-of-day | **Hour-aligned only** | Server rejects minute-precision writes (already enforced by cashier schema) |

## Architecture

```
                    ┌──────────────────────────────────────────────┐
   Schema (Prisma)  │  OperatingHours { courtId, dayOfWeek, closed }│
                    │  OperatingHourSlot { operatingHoursId, hour } │
                    └───────────────┬──────────────────────────────┘
                                    │
                    ┌───────────────▼──────────────────────────────┐
   Write path       │  actions/operating-hours-actions.ts          │
   (admin)          │  → requireAuth                              │
                    │  → zod parse (hours[], closed)              │
                    │  → $transaction:                            │
                    │     deleteMany(slots not in hours[])         │
                    │     createMany(new slots, skipDuplicates)    │
                    │     update(closed)                          │
                    │  → revalidatePath                            │
                    └───────────────┬──────────────────────────────┘
                                    │
                    ┌───────────────▼──────────────────────────────┐
   Read path        │  lib/queries/operating-hours.ts             │
   (admin card)     │  → getOperatingHoursGroupedByCourt          │
                    │  → formatSlotLabel(hours[])                 │
                    └───────────────┬──────────────────────────────┘
                                    │
                    ┌───────────────▼──────────────────────────────┐
   Read path        │  lib/operating-hours-server.ts              │
   (cashier)        │  → getAvailableHoursForPhtDay               │
                    │  → returns sorted number[]                  │
                    └───────────────┬──────────────────────────────┘
                                    │
                    ┌───────────────▼──────────────────────────────┐
   UI               │  /admin/operating-hours                     │
                    │  → 24-checkbox toggle grid per day          │
                    │  → Closed-all-day switch                    │
                    │  → Warning banner when 0 hours + open        │
                    │                                               │
                    │  /cashier/pos                                 │
                    │  → TimeSlotPicker iterates availableHours   │
                    │  → OUT_OF_HOURS guard uses Set membership   │
                    └──────────────────────────────────────────────┘
```

## Schema Changes

### Drop

```prisma
// from OperatingHours
openTime  DateTime @db.Time(0)
closeTime DateTime @db.Time(0)
```

### Add

```prisma
model OperatingHourSlot {
  id                Int             @id @default(autoincrement())
  operatingHoursId  Int
  hour              Int             // 0..23, PHT wall-clock hour
  operatingHours    OperatingHours @relation(fields: [operatingHoursId], references: [id], onDelete: Cascade)
  @@unique([operatingHoursId, hour])
  @@index([operatingHoursId])
  @@map("operating_hours_slot")
}
```

`OperatingHours` keeps `closed` and adds `slots OperatingHourSlot[]`.

### Migration SQL

```sql
-- prisma/migrations/<timestamp>_slot_based_operating_hours/migration.sql

-- 1. Create slot table (FK target must exist first; Prisma handles order)
CREATE TABLE operating_hours_slot (
  id                INT NOT NULL AUTO_INCREMENT,
  operatingHoursId  INT NOT NULL,
  hour              INT NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY operating_hours_slot_operatingHoursId_hour_key (operatingHoursId, hour),
  KEY operating_hours_slot_operatingHoursId_idx (operatingHoursId),
  CONSTRAINT operating_hours_slot_operatingHoursId_fkey
    FOREIGN KEY (operatingHoursId) REFERENCES operating_hours (id) ON DELETE CASCADE
);

-- 2. Wipe existing data (zero non-default configs to preserve in dev).
--    FK_CHECKS off because operating_hours_slot.operatingHoursId references
--    operating_hours.id even though slot rows haven't been seeded yet.
SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE operating_hours;
SET FOREIGN_KEY_CHECKS = 1;

-- 3. Drop range columns
ALTER TABLE operating_hours
  DROP COLUMN openTime,
  DROP COLUMN closeTime;
```

## Component Changes

### `lib/schemas/operating-hours-schema.ts` (rewrite)

```ts
import { z } from 'zod';
import { ActionResult } from '@/lib/utils/action-result';

// RHF input schema (friendly messages)
const hoursPreprocess = (val: unknown): number[] => {
  if (Array.isArray(val)) return val.map(Number);
  if (val == null || val === '') return [];
  return [Number(val)];
};

export const operatingHoursFormSchema = z.object({
  courtUuid: z.string().min(1, 'Court is required'),
  dayOfWeek: z.number().int().min(0).max(6),
  hours: z.preprocess(
    hoursPreprocess,
    z.array(z.number().int().min(0).max(23)).max(24)
  ),
  closed: z.boolean(),
});
export type OperatingHoursFormData = z.infer<typeof operatingHoursFormSchema>;

// Server input schema (strict messages)
export const operatingHoursInputSchema = z.object({
  courtUuid: z.string().min(1),
  dayOfWeek: z.coerce.number().int().min(0).max(6),
  hours: z.array(z.coerce.number().int().min(0).max(23)).max(24),
  closed: z.coerce.boolean(),
});
export type OperatingHoursInput = z.infer<typeof operatingHoursInputSchema>;

export type OperatingHoursErrors = {
  [K in keyof OperatingHoursInput]?: string[];
};

export type OperatingHoursFormState =
  | { type: typeof ActionResult.SUCCESS }
  | { type: typeof ActionResult.VALIDATION; message: string; errors: OperatingHoursErrors }
  | { type: typeof ActionResult.UNAUTHORIZED; message: string }
  | { type: typeof ActionResult.FORBIDDEN; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string };
```

### `actions/operating-hours-actions.ts` (rewrite)

```ts
'use server';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  operatingHoursInputSchema,
  type OperatingHoursFormState,
} from '@/lib/schemas/operating-hours-schema';
import { requireAuth } from '@/actions/auth-actions';
import { ActionResult } from '@/lib/utils/action-result';
import { UnauthorizedError, ForbiddenError } from '@/lib/errors';

export async function updateOperatingHours(
  uuid: string,
  formData: FormData
): Promise<OperatingHoursFormState> {
  await requireAuth();

  const rawInput = {
    courtUuid: formData.get('courtUuid'),
    dayOfWeek: formData.get('dayOfWeek'),
    hours: formData.getAll('hours'),
    closed: formData.get('closed'),
  };

  const parsed = operatingHoursInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const data = parsed.data;

  const oh = await prisma.operatingHours.findUnique({
    where: { uuid },
    select: { id: true, court: { select: { uuid: true } } },
  });

  if (!oh || oh.court.uuid !== data.courtUuid) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Operating hours record not found',
      errors: { courtUuid: ['Operating hours record not found'] },
    };
  }

  try {
    await prisma.$transaction([
      prisma.operatingHourSlot.deleteMany({
        where: {
          operatingHoursId: oh.id,
          hour: { notIn: data.hours },
        },
      }),
      ...(data.hours.length > 0
        ? [
            prisma.operatingHourSlot.createMany({
              data: data.hours.map((hour) => ({
                operatingHoursId: oh.id,
                hour,
              })),
              skipDuplicates: true,
            }),
          ]
        : []),
      prisma.operatingHours.update({
        where: { id: oh.id },
        data: { closed: data.closed },
      }),
    ]);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return { type: ActionResult.UNAUTHORIZED, message: 'Please log in to continue' };
    }
    if (error instanceof ForbiddenError) {
      return { type: ActionResult.FORBIDDEN, message: error.message };
    }
    console.error('updateOperatingHours failed:', error);
    return { type: ActionResult.UNEXPECTED, message: 'An error occurred. Please try again.' };
  }

  revalidatePath('/admin/operating-hours');
  revalidatePath('/cashier/pos');
  revalidatePath('/cashier/bookings');

  return { type: ActionResult.SUCCESS };
}
```

### `app/(protected)/admin/operating-hours/_components/edit-operating-hours-dialog.tsx` (rewrite)

Replace `<Input type="time">` × 2 with a single `<Controller name="hours">` rendering 24 checkboxes. Add amber warning banner when `closed=false && hours.length===0`. Convert `hours: number[]` to multi-value `FormData` via `formData.append('hours', String(h))` per element. Outer `try/catch` around the submit body.

### `app/(protected)/admin/operating-hours/_components/operating-hours-card.tsx` (modify)

```tsx
{h.closed || h.hours.length === 0
  ? 'Closed all day'
  : formatSlotLabel(h.hours)}
```

### `lib/queries/operating-hours.ts` (extend)

`OperatingHoursDTO.hours: number[]` replaces `openTime`/`closeTime`. New `formatSlotLabel(hours: number[]): string` walks the sorted set, finds contiguous runs, returns `"HH:00 – HH:00"` joined by `, `.

### `lib/operating-hours-server.ts` (replace)

```ts
import 'server-only';
import { prisma } from '@/lib/prisma';

export type OperatingHoursWindow = {
  closed: boolean;
  availableHours: number[];
};

export async function getAvailableHoursForPhtDay(
  courtId: number,
  phtDayOfWeek: number
): Promise<OperatingHoursWindow | null> {
  const row = await prisma.operatingHours.findFirst({
    where: { courtId, dayOfWeek: phtDayOfWeek },
    select: {
      closed: true,
      slots: { select: { hour: true } },
    },
  });
  if (!row) return null;
  return {
    closed: row.closed,
    availableHours: row.closed ? [] : row.slots.map((s) => s.hour).sort((a, b) => a - b),
  };
}
```

### `app/(protected)/cashier/pos/_components/time-slot-picker.tsx` (modify)

Props: replace `openHour: number; closeHour: number` with `availableHours: number[]`. Loop: `for (const hour of availableHours)`. Header label derives from `[0]` and `[at(-1)]`.

### `app/(protected)/cashier/pos/_components/court-grid.tsx` (modify)

```ts
// before
if (!oh.closed && (nowHour < open || nowHour >= close)) return 'maintenance';
// after
if (!oh.closed && !oh.availableHours.includes(nowHour)) return 'maintenance';
```

### `actions/cashier-booking-actions.ts` (modify)

Replace range check with membership. `expandToHours` returns the half-open range of hour slots the booking spans:

```ts
// Given startTime = "06:00:00" and endTime = "09:00:00", returns [6, 7, 8].
// Hour-aligned cashier bookings span N whole hours; this is N items.
function expandToHours(startTime: Date, endTime: Date): number[] {
  const startH = (startTime.getUTCHours() + 8) % 24;
  const endH = (endTime.getUTCHours() + 8) % 24;
  const out: number[] = [];
  for (let h = startH; h < endH; h++) out.push(h);
  return out;
}

const allowed = new Set(oh.availableHours);
const requestedHours = expandToHours(data.startTime, data.endTime);
if (requestedHours.some((h) => !allowed.has(h))) {
  return { type: ActionResult.OUT_OF_HOURS, message: 'Bookings must use available hours (HH:00 – HH:00).' };
}
```

### `data/operating-hours-invariant.ts` (modify)

Backfill missing days creates `OperatingHours` rows + 17 `OperatingHourSlot` rows (hours 6..22) per missing day.

### `prisma/seed.ts` (extend)

`seedOperatingHourSlots()` — for every court, create 7 `OperatingHours` rows with default slot sets.

## Error Handling

| Layer | Condition | Handling |
|---|---|---|
| Schema | `hours` array > 24 items | Zod rejects → `VALIDATION` branch |
| Schema | `hours` contains value > 23 or < 0 | Zod rejects → `VALIDATION` branch |
| Action | Court uuid not found | `VALIDATION` branch with `errors.courtUuid` |
| Action | `OperatingHours` row not found by uuid | `VALIDATION` branch (id tampering) |
| Action | Auth missing | `UNAUTHORIZED` branch → AlertDialog |
| Action | RBAC denies | `FORBIDDEN` branch → `router.push('/forbidden')` |
| Action | Prisma throws | `UNEXPECTED` branch → toast |
| Server guard | Booking start hour not in `availableHours` | `OUT_OF_HOURS` branch → toast + clear selection |
| Server guard | Court is `closed` today | `OUT_OF_HOURS` branch → toast |
| Server guard | Booking start hour < now | `OUT_OF_HOURS` branch → toast |
| UI | 0 hours + `closed=false` | Amber warning banner (not blocking) |
| UI | Network failure | Outer try/catch → `showErrorToast` |

## Out of scope

- Customer (`/book`) write path operating-hours enforcement (already flagged in 2026-08-12 spec)
- Cashier / customer TZ split (out of scope per 2026-08-12 spec)
- Minute-precision bookings (gone by design)
- Migration rollback (dev environment; for prod, DB backup precedes)
- Pre-existing bookings with `:30` minutes — logged during seed, left for manual review
- Per-hour pricing or staff assignment (future feature, easy to add later)

## Testing

### Manual (run `npm run dev`, sign in as admin)

1. Open Court 1 Thursday dialog — toggle grid shows 23 boxes pre-checked (hours 0–22).
2. Uncheck hours 5,6,7 — counter updates live. Warning banner stays hidden.
3. Uncheck all hours — warning banner appears.
4. Toggle Closed=true — grid disables, hours preserved in form state.
5. Toggle Closed=false — grid re-enables, hours still there.
6. Save with 8 hours + closed=false — DB shows 8 slot rows. Card label shows contiguous runs.
7. Save with closed=true and slots intact — DB shows `closed=true` + unchanged slots. Card shows "Closed all day".
8. Re-open dialog — values re-hydrate from DB.

### Manual (cashier)

9. Cashier loads `/cashier/pos` — court shows today's available hours as buttons.
10. Court with split hours — picker shows separate button groups with gaps.
11. Closed court — court card shows "Maintenance", picker hidden.
12. Court with empty slot set — same as closed (no buttons).
13. Booking at hour not in `availableHours` — server returns `OUT_OF_HOURS`.
14. Past hour click — button disabled with tooltip.

### Migration

15. `npx prisma migrate dev` — drops columns, creates `operating_hours_slot`.
16. `TRUNCATE operating_hours` — wipes existing data.
17. `npx prisma db seed` — creates 7 rows per court × N courts with default slots.
18. `/admin/operating-hours` — every court shows 06:00–22:00 windows.
19. DB verify: `SELECT COUNT(*) FROM operating_hours_slot` should equal `7 × courts × 17`.

### Build / type-check

20. `npm run lint` — no new lint issues.
21. `npm run build` — TS catches any discriminated-union missite.
22. `npx tsc --noEmit` — extra safety net.
23. (User runs Playwright) `npx playwright test` — no regressions in cashier flow.

## Documentation updates

- **Update** `docs/superpowers/specs/2026-08-12-cashier-pos-operating-hours-design.md` — replace range references with slot membership
- **Update** `docs/workflow/03-developer-guide.md` if it references the `openTime`/`closeTime` shape
- **Add** this spec (`2026-08-13-slot-based-operating-hours-design.md`)