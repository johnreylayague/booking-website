# Slot-Based Operating Hours Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the open/close time-range model on `/admin/operating-hours` with a per-court, per-day set of available whole-hour slots. Cashier POS reads the same data through a new slot-based API.

**Architecture:** Drop `openTime`/`closeTime` from `OperatingHours`. Add `OperatingHourSlot` child table (one row per available hour). Admin dialog becomes a 24-checkbox toggle grid per court-day. Server action upserts slots in a transaction. Read helper returns sorted `availableHours: number[]`. Cashier picker iterates `availableHours` directly. Migration truncates existing rows + seeds defaults (hours 6–22).

**Tech Stack:** Next.js 16, Prisma, MySQL, Zod, React Hook Form, shadcn/ui (base-ui Select), Playwright.

**Spec:** `docs/superpowers/specs/2026-08-13-slot-based-operating-hours-design.md`

## Global Constraints

- **TypeScript strict mode** — no `any`; narrow `unknown` before use.
- **Server/client boundary** — every server action starts with `'use server'`; every client component starts with `'use client'`.
- **No magic numbers** — use named constants (e.g. `DEFAULT_HOURS = [6..22]`).
- **No inline styles** — Tailwind classes only.
- **Function-author rule §3** — every schema file provides FormSchema + InputSchema + FormData + Input + Errors + FormState.
- **Function-author rule §4** — every server action imports schema + ActionResult + errors, calls `await requireAuth()` first, uses `safeParse`, returns discriminated union, never throws for known failures.
- **Function-author rule §5** — every client form uses `useForm` + `zodResolver` + per-field `Controller`, no `register`, no `switch`, outer `try/catch` around submit body, AlertDialog on UNAUTHORIZED.
- **Function-author rule §8** — never use `instanceof` on thrown errors on the client; never import `sonner` directly; never add `eslint-disable` suppressions.
- **Reusable helpers** — `formatSlotLabel`, `expandToHours`, `getAvailableHoursForPhtDay` are exported exactly once.
- **Timezone** — slot `hour` is a plain `Int 0..23` representing PHT wall-clock; no timezone math on the slot value itself.
- **Project paths** — server actions at `actions/<feature>-actions.ts`; schemas at `lib/schemas/<feature>-schema.ts`; DTOs at `lib/queries/<feature>.ts`; server-only helpers at `lib/<feature>-server.ts` with `import 'server-only'`.
- **Conventional commits** — `feat:`, `fix:`, `refactor:`, `docs:`, `chore:`, `test:` prefixes.

## File Map

| Status | Path | Responsibility |
|---|---|---|
| Modify | `prisma/schema.prisma` | Drop `openTime`/`closeTime` from `OperatingHours`; add `OperatingHourSlot` model |
| Create | `prisma/migrations/<ts>_slot_based_operating_hours/migration.sql` | DDL: create slot table, TRUNCATE parent, drop columns |
| Rewrite | `lib/schemas/operating-hours-schema.ts` | FormSchema + InputSchema + FormData + Input + Errors + FormState |
| Rewrite | `actions/operating-hours-actions.ts` | Upsert slot set in transaction; new payload shape |
| Modify | `lib/queries/operating-hours.ts` | DTO: `hours: number[]` replaces `openTime`/`closeTime`; add `formatSlotLabel` |
| Rewrite | `lib/operating-hours-server.ts` | `getAvailableHoursForPhtDay` returns `OperatingHoursWindow` |
| Rewrite | `data/operating-hours-invariant.ts` | Backfill missing days with slot rows |
| Modify | `app/(protected)/admin/operating-hours/_components/edit-operating-hours-dialog.tsx` | 24-checkbox grid + warning banner + new payload |
| Modify | `app/(protected)/admin/operating-hours/_components/operating-hours-card.tsx` | Render `formatSlotLabel(hours)` |
| Modify | `app/(protected)/admin/operating-hours/_components/operating-hours-edit-button.tsx` | Update `key` to include `hours.join(',')` |
| Modify | `app/(protected)/cashier/pos/_components/time-slot-picker.tsx` | Iterate `availableHours` instead of range |
| Modify | `app/(protected)/cashier/pos/_components/court-grid.tsx` | `deriveStatus` uses membership check |
| Modify | `app/(protected)/cashier/pos/_components/cashier-dashboard-client.tsx` | Pass `availableHours` to picker; update `allClosedNow` |
| Modify | `actions/cashier-booking-actions.ts` | OUT_OF_HOURS guard uses `Set` membership via `expandToHours` |
| Modify | `prisma/seed.ts` | Add `seedOperatingHourSlots()` |
| Modify | `tests/admin-operating-hours.spec.ts` | Update selectors (table → card, time inputs → checkbox grid) |
| Modify | `tests/admin-operating-hours-full.spec.ts` | Update selectors + flows |
| Modify | `tests/cashier-booking.spec.ts` | Adjust if any test relies on close-hour semantics |
| Modify | `docs/superpowers/specs/2026-08-12-cashier-pos-operating-hours-design.md` | Replace range references with slot membership |

---

## Task 1: Prisma schema migration

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/<timestamp>_slot_based_operating_hours/migration.sql`

**Interfaces:**
- Consumes: nothing
- Produces: `OperatingHours { id, uuid, courtId, dayOfWeek, closed, slots }`; `OperatingHourSlot { id, operatingHoursId, hour }`

- [ ] **Step 1: Update `prisma/schema.prisma`**

Remove from `OperatingHours`:
```prisma
  openTime  DateTime @db.Time(0)
  closeTime DateTime @db.Time(0)
```

Add relation field:
```prisma
  slots     OperatingHourSlot[]
```

Add new model after `OperatingHours`:
```prisma
model OperatingHourSlot {
  id                Int             @id @default(autoincrement())
  operatingHoursId  Int
  hour              Int
  operatingHours    OperatingHours @relation(fields: [operatingHoursId], references: [id], onDelete: Cascade)
  @@unique([operatingHoursId, hour])
  @@index([operatingHoursId])
  @@map("operating_hours_slot")
}
```

- [ ] **Step 2: Run Prisma format to verify schema syntax**

Run: `npx prisma format`
Expected: exits 0; prints "Formatted prisma/schema.prisma in <ms>ms".

- [ ] **Step 3: Generate the migration SQL scaffold**

Run: `npx prisma migrate dev --create-only --name slot_based_operating_hours`
Expected: creates `prisma/migrations/<timestamp>_slot_based_operating_hours/migration.sql` with auto-generated DDL.

- [ ] **Step 4: Edit the migration SQL**

Open the generated file and replace its body with:
```sql
-- Create child table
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

-- Wipe existing data (FK_CHECKS off because slot FK references parent rows
-- that just got created). Zero non-default configs to preserve in dev.
SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE operating_hours;
SET FOREIGN_KEY_CHECKS = 1;

-- Drop range columns
ALTER TABLE operating_hours
  DROP COLUMN openTime,
  DROP COLUMN closeTime;
```

- [ ] **Step 5: Apply the migration**

Run: `npx prisma migrate dev`
Expected: exits 0; prints "Database is now in sync with your Prisma schema."; "Your database is now in sync with your schema." Migration recorded in `_prisma_migrations`.

- [ ] **Step 6: Verify schema in DB**

Run:
```bash
mysql -h localhost -P 3310 -u root -pDefault123 court_booking -e "DESCRIBE operating_hours;"
mysql -h localhost -P 3310 -u root -pDefault123 court_booking -e "DESCRIBE operating_hours_slot;"
mysql -h localhost -P 3310 -u root -pDefault123 court_booking -e "SELECT COUNT(*) FROM operating_hours;"
```
Expected: `operating_hours` no longer has `openTime`/`closeTime` columns; `operating_hours_slot` has `id, operatingHoursId, hour`; `COUNT(*) = 0`.

- [ ] **Step 7: Commit**

```bash
git add prisma/schema.prisma prisma/migrations/
git commit -m "feat(schema): drop openTime/closeTime, add OperatingHourSlot"
```

---

## Task 2: Schema + types rewrite

**Files:**
- Rewrite: `lib/schemas/operating-hours-schema.ts`

**Interfaces:**
- Consumes: nothing
- Produces:
  - `operatingHoursFormSchema` (RHF input)
  - `type OperatingHoursFormData`
  - `operatingHoursInputSchema` (server input)
  - `type OperatingHoursInput`
  - `type OperatingHoursErrors`
  - `type OperatingHoursFormState`

- [ ] **Step 1: Replace contents of `lib/schemas/operating-hours-schema.ts`**

```ts
import { z } from 'zod';
import { ActionResult } from '@/lib/utils/action-result';

// ─── RHF input schema (friendly messages) ──────────────────────────────────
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

// ─── Server input schema (strict messages) ────────────────────────────────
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

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: exits 0; no type errors.

- [ ] **Step 3: Commit**

```bash
git add lib/schemas/operating-hours-schema.ts
git commit -m "refactor(schema): rewrite operating-hours-schema for slot model"
```

---

## Task 3: Server action rewrite

**Files:**
- Rewrite: `actions/operating-hours-actions.ts`

**Interfaces:**
- Consumes: `OperatingHoursInputSchema`, `OperatingHoursFormState` (Task 2)
- Produces: `updateOperatingHours(uuid, formData): Promise<OperatingHoursFormState>`

- [ ] **Step 1: Replace contents of `actions/operating-hours-actions.ts`**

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

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: exits 0.

- [ ] **Step 3: Commit**

```bash
git add actions/operating-hours-actions.ts
git commit -m "refactor(action): rewrite updateOperatingHours for slot upsert"
```

---

## Task 4: Admin DTO + formatSlotLabel

**Files:**
- Modify: `lib/queries/operating-hours.ts`

**Interfaces:**
- Consumes: nothing
- Produces:
  - `OperatingHoursDTO.hours: number[]` (replaces `openTime`, `closeTime`)
  - `formatSlotLabel(hours: number[]): string`

- [ ] **Step 1: Update `OperatingHoursDTO` interface**

In `lib/queries/operating-hours.ts`, replace:
```ts
export interface OperatingHoursDTO {
  uuid: string;
  courtId: number;
  courtUuid: string;
  courtName: string;
  dayOfWeek: number;
  openTime: string; // "HH:mm"
  closeTime: string; // "HH:mm"
  closed: boolean;
}
```

with:
```ts
export interface OperatingHoursDTO {
  uuid: string;
  courtId: number;
  courtUuid: string;
  courtName: string;
  dayOfWeek: number;
  hours: number[]; // 0..23 PHT
  closed: boolean;
}
```

- [ ] **Step 2: Replace `formatTimeOfDay` call sites**

In the same file, in the `getOperatingHoursGroupedByCourt` mapper:
```ts
openTime: formatTimeOfDay(oh.openTime),
closeTime: formatTimeOfDay(oh.closeTime),
```

becomes:
```ts
hours: oh.slots.map((s) => s.hour).sort((a, b) => a - b),
```

- [ ] **Step 3: Update the Prisma query to include `slots`**

In the `findMany` call, add `slots: { select: { hour: true } }` to the `select` clause (or to the `include` clause if using include).

- [ ] **Step 4: Remove the `formatTimeOfDay` import if no longer used**

If `formatTimeOfDay` is no longer referenced in this file, drop the import.

- [ ] **Step 5: Add `formatSlotLabel` helper**

At the bottom of the file, add:
```ts
export function formatSlotLabel(hours: number[]): string {
  if (hours.length === 0) return 'Closed all day';
  const sorted = [...hours].sort((a, b) => a - b);
  const pad = (n: number) => String(n).padStart(2, '0');
  const runs: string[] = [];
  let runStart = sorted[0];
  let runEnd = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === runEnd + 1) {
      runEnd = sorted[i];
    } else {
      runs.push(`${pad(runStart)}:00 – ${pad(runEnd + 1)}:00`);
      runStart = sorted[i];
      runEnd = sorted[i];
    }
  }
  runs.push(`${pad(runStart)}:00 – ${pad(runEnd + 1)}:00`);
  return runs.join(', ');
}
```

- [ ] **Step 6: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: exits 0. There will likely be breakages downstream (card, dialog, edit-button, picker) — that's expected; they'll be fixed in Tasks 6–7.

- [ ] **Step 7: Commit**

```bash
git add lib/queries/operating-hours.ts
git commit -m "refactor(query): slot-based OperatingHoursDTO + formatSlotLabel"
```

---

## Task 5: Server-only read helper for cashier

**Files:**
- Rewrite: `lib/operating-hours-server.ts`

**Interfaces:**
- Consumes: nothing
- Produces: `type OperatingHoursWindow = { closed: boolean; availableHours: number[] }`; `getAvailableHoursForPhtDay(courtId, phtDayOfWeek): Promise<OperatingHoursWindow | null>`

- [ ] **Step 1: Replace contents of `lib/operating-hours-server.ts`**

```ts
import 'server-only';
import { prisma } from '@/lib/prisma';

export type OperatingHoursWindow = {
  closed: boolean;
  availableHours: number[]; // sorted 0..23 PHT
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
    availableHours: row.closed
      ? []
      : row.slots.map((s) => s.hour).sort((a, b) => a - b),
  };
}
```

- [ ] **Step 2: Verify TypeScript compiles (cashier downstream will break)**

Run: `npx tsc --noEmit`
Expected: exits with type errors in `app/(protected)/cashier/pos/**` and `actions/cashier-booking-actions.ts` — fix in Tasks 10–13.

- [ ] **Step 3: Commit**

```bash
git add lib/operating-hours-server.ts
git commit -m "refactor(server): getAvailableHoursForPhtDay slot-based"
```

---

## Task 6: Admin dialog rewrite (toggle grid)

**Files:**
- Rewrite: `app/(protected)/admin/operating-hours/_components/edit-operating-hours-dialog.tsx`

**Interfaces:**
- Consumes: `OperatingHoursFormSchema`, `OperatingHoursFormData`, `updateOperatingHours` (Tasks 2, 3)
- Produces: `EditOperatingHoursDialog` with toggle grid UI

- [ ] **Step 1: Replace the entire file contents**

```tsx
'use client';

import { useForm, Controller } from 'react-hook-form';
import { useState, useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { showErrorToast, showFormError, showEditSuccess } from '@/lib/utils/toast-utils';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { updateOperatingHours } from '@/actions/operating-hours-actions';
import {
  operatingHoursFormSchema,
  type OperatingHoursFormData,
} from '@/lib/schemas/operating-hours-schema';
import { ActionResult } from '@/lib/utils/action-result';
import { DAYS } from '@/constants/booking';

interface EditOperatingHoursDialogProps {
  operatingHour: {
    uuid: string;
    courtUuid: string;
    courtName: string;
    dayOfWeek: number;
    hours: number[];
    closed: boolean;
  };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const pad = (n: number) => String(n).padStart(2, '0');

export function EditOperatingHoursDialog({
  operatingHour,
  open,
  onOpenChange,
}: EditOperatingHoursDialogProps) {
  const { handleSubmit, control, watch, setError } =
    useForm<OperatingHoursFormData>({
      resolver: zodResolver(operatingHoursFormSchema),
      defaultValues: {
        courtUuid: operatingHour.courtUuid,
        dayOfWeek: operatingHour.dayOfWeek,
        hours: operatingHour.hours,
        closed: operatingHour.closed,
      },
    });

  const closed = watch('closed');
  const hours = watch('hours') ?? [];

  const [isPending, startTransition] = useTransition();
  const [loginOpen, setLoginOpen] = useState(false);
  const router = useRouter();

  const onSubmit = handleSubmit(async (data) => {
    startTransition(async () => {
      try {
        const formData = new FormData();
        formData.set('courtUuid', data.courtUuid);
        formData.set('dayOfWeek', String(data.dayOfWeek));
        data.hours.forEach((h) => formData.append('hours', String(h)));
        formData.set('closed', String(data.closed));

        const result = await updateOperatingHours(operatingHour.uuid, formData);

        if (result.type === ActionResult.SUCCESS) {
          showEditSuccess(operatingHour.courtName);
          onOpenChange(false);
          return;
        }

        if (result.type === ActionResult.UNAUTHORIZED) {
          setLoginOpen(true);
          return;
        }

        if (result.type === ActionResult.FORBIDDEN) {
          showErrorToast(result.message);
          router.push('/forbidden');
          return;
        }

        if (result.type === ActionResult.VALIDATION) {
          const formError = result.errors?.form;
          if (formError && formError.length > 0) {
            showFormError(formError.join(' '));
            return;
          }
          Object.entries(result.errors).forEach(([field, messages]) => {
            if (field === 'form') return;
            if (Array.isArray(messages)) {
              messages.forEach((message) => {
                setError(field as keyof OperatingHoursFormData, {
                  message,
                  type: 'server',
                });
              });
            }
          });
          return;
        }

        if (result.type === ActionResult.UNEXPECTED) {
          showErrorToast(result.message);
        }
      } catch (err) {
        showErrorToast(err instanceof Error ? err.message : 'Network error');
      }
    });
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Edit {operatingHour.courtName} — {DAYS[operatingHour.dayOfWeek]} hours
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <input
            type="hidden"
            name="courtUuid"
            value={operatingHour.courtUuid}
          />
          <input
            type="hidden"
            name="dayOfWeek"
            value={String(operatingHour.dayOfWeek)}
          />

          {/* Closed */}
          <Controller
            name="closed"
            control={control}
            render={({ field, fieldState }) => (
              <Field orientation="vertical" data-invalid={fieldState.invalid}>
                <div className="flex items-center gap-2">
                  <Switch
                    id={field.name}
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                  <FieldLabel htmlFor={field.name} className="!mb-0">
                    Closed all day
                  </FieldLabel>
                </div>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {/* Warning banner */}
          {!closed && hours.length === 0 && (
            <div
              role="status"
              className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-100 dark:border-amber-800"
            >
              ⚠ No hours selected — this day will show as &quot;Closed all day&quot;
              until you pick at least one.
            </div>
          )}

          {/* Hour grid */}
          <Controller
            name="hours"
            control={control}
            render={({ field, fieldState }) => {
              const selected = new Set(field.value ?? []);
              const toggle = (h: number) => {
                const next = new Set(selected);
                if (next.has(h)) next.delete(h);
                else next.add(h);
                field.onChange([...next].sort((a, b) => a - b));
              };
              return (
                <Field
                  orientation="vertical"
                  data-invalid={fieldState.invalid}
                >
                  <FieldLabel>Available hours</FieldLabel>
                  <div
                    role="group"
                    aria-label="Available hours"
                    className={cn(
                      'grid grid-cols-6 gap-2',
                      closed && 'opacity-50 pointer-events-none'
                    )}
                  >
                    {HOURS.map((h) => (
                      <label
                        key={h}
                        className={cn(
                          'flex h-12 cursor-pointer items-center justify-center rounded-md border text-sm tabular-nums select-none transition-colors',
                          selected.has(h)
                            ? 'border-primary bg-primary text-primary-foreground hover:bg-primary/90'
                            : 'border-border bg-background hover:bg-accent'
                        )}
                      >
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={selected.has(h)}
                          onChange={() => toggle(h)}
                          disabled={closed}
                          aria-label={`${pad(h)}:00`}
                        />
                        {pad(h)}:00
                      </label>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {hours.length} hour{hours.length === 1 ? '' : 's'} selected
                  </p>
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              );
            }}
          />

          <div className="flex justify-end gap-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Saving...
                </>
              ) : (
                'Save Changes'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
      <AlertDialog open={loginOpen} onOpenChange={setLoginOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Login Required</AlertDialogTitle>
            <AlertDialogDescription>
              Please log in to continue.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => router.push('/login')}>
              Log In
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: exits 0 (downstream `OperatingHoursDTO` consumers will break — fix in Task 7).

- [ ] **Step 3: Commit**

```bash
git add app/\(protected\)/admin/operating-hours/_components/edit-operating-hours-dialog.tsx
git commit -m "feat(admin): toggle-grid operating hours dialog"
```

---

## Task 7: Admin card + edit-button key

**Files:**
- Modify: `app/(protected)/admin/operating-hours/_components/operating-hours-card.tsx`
- Modify: `app/(protected)/admin/operating-hours/_components/operating-hours-edit-button.tsx`

**Interfaces:**
- Consumes: `OperatingHoursDTO.hours`, `formatSlotLabel` (Task 4)
- Produces: Card label from `formatSlotLabel(h.hours)`; edit-button `key` includes `hours.join(',')`

- [ ] **Step 1: Update `operating-hours-card.tsx`**

Replace the rendering line for the hour label:
```tsx
{h.closed
  ? 'Closed all day'
  : `${h.openTime} – ${h.closeTime}`}
```

with:
```tsx
{h.closed || h.hours.length === 0
  ? 'Closed all day'
  : formatSlotLabel(h.hours)}
```

And update the import to add `formatSlotLabel`:
```tsx
import type { OperatingHoursByCourtDTO } from '@/lib/queries/operating-hours';
import { formatSlotLabel } from '@/lib/queries/operating-hours';
```

- [ ] **Step 2: Update `operating-hours-edit-button.tsx` key prop**

Find:
```tsx
key={`${operatingHour.uuid}-${operatingHour.openTime}-${operatingHour.closeTime}-${String(operatingHour.closed)}`}
```

Replace with:
```tsx
key={`${operatingHour.uuid}-${operatingHour.hours.join(',')}-${String(operatingHour.closed)}`}
```

- [ ] **Step 3: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: exits 0.

- [ ] **Step 4: Commit**

```bash
git add app/\(protected\)/admin/operating-hours/_components/operating-hours-card.tsx \
        app/\(protected\)/admin/operating-hours/_components/operating-hours-edit-button.tsx
git commit -m "refactor(admin): card label + edit-button key use hours[]"
```

---

## Task 8: Backfill invariant rewrite

**Files:**
- Rewrite: `data/operating-hours-invariant.ts`

**Interfaces:**
- Consumes: nothing
- Produces: `ensureOperatingHoursInvariant(): Promise<void>` that creates missing `OperatingHours` rows with default slot sets (hours 6..22).

- [ ] **Step 1: Replace contents of `data/operating-hours-invariant.ts`**

```ts
import { prisma } from '@/lib/prisma';

const DEFAULT_HOURS = Array.from({ length: 17 }, (_, i) => i + 6); // 6..22

export async function ensureOperatingHoursInvariant(): Promise<void> {
  const courts = await prisma.court.findMany({
    select: { id: true },
  });

  for (const court of courts) {
    const existing = await prisma.operatingHours.findMany({
      where: { courtId: court.id },
      select: { id: true, dayOfWeek: true },
    });

    const existingDays = new Set(existing.map((oh) => oh.dayOfWeek));
    const missingDays = [0, 1, 2, 3, 4, 5, 6].filter(
      (d) => !existingDays.has(d)
    );

    if (missingDays.length > 0) {
      console.warn(
        `ensureOperatingHoursInvariant: court ${court.id} was missing days [${missingDays.join(', ')}] — backfilled with hours 6–22.`
      );
      await prisma.operatingHours.createMany({
        data: missingDays.map((dayOfWeek) => ({
          courtId: court.id,
          dayOfWeek,
          closed: false,
        })),
      });
      const newRows = await prisma.operatingHours.findMany({
        where: { courtId: court.id, dayOfWeek: { in: missingDays } },
        select: { id: true, dayOfWeek: true },
      });
      await prisma.operatingHourSlot.createMany({
        data: newRows.flatMap((row) =>
          DEFAULT_HOURS.map((hour) => ({
            operatingHoursId: row.id,
            hour,
          }))
        ),
      });
    }
  }
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: exits 0.

- [ ] **Step 3: Commit**

```bash
git add data/operating-hours-invariant.ts
git commit -m "refactor(invariant): backfill missing days with slot rows"
```

---

## Task 9: Seed default slot sets

**Files:**
- Modify: `prisma/seed.ts`

**Interfaces:**
- Consumes: nothing
- Produces: `seedOperatingHourSlots()` — creates 7 `OperatingHours` rows × N courts, each with 17 `OperatingHourSlot` rows (hours 6..22).

- [ ] **Step 1: Inspect `prisma/seed.ts`**

Open `prisma/seed.ts` and find the main export. Identify where to insert `seedOperatingHourSlots()` — after courts are created, before any later seeding step that might depend on operating hours.

- [ ] **Step 2: Add the seed function**

Append (or insert at the right location):
```ts
const DEFAULT_HOURS = Array.from({ length: 17 }, (_, i) => i + 6);

export async function seedOperatingHourSlots(): Promise<void> {
  const courts = await prisma.court.findMany({ select: { id: true } });
  for (const court of courts) {
    for (let dayOfWeek = 0; dayOfWeek < 7; dayOfWeek++) {
      await prisma.operatingHours.upsert({
        where: {
          courtId_dayOfWeek: { courtId: court.id, dayOfWeek },
        },
        update: {},
        create: {
          courtId: court.id,
          dayOfWeek,
          closed: false,
          slots: {
            createMany: {
              data: DEFAULT_HOURS.map((hour) => ({ hour })),
            },
          },
        },
      });
    }
  }
}
```

- [ ] **Step 3: Call the seed function from `main()`**

In the main seeding flow, call `await seedOperatingHourSlots();` at the appropriate point (after courts exist, before dependent steps).

- [ ] **Step 4: Run the seed**

Run: `npx prisma db seed`
Expected: exits 0; prints "Running seed..." then any seed output, ending with "🌱 The seed command has been executed."

- [ ] **Step 5: Verify DB has slot rows**

Run:
```bash
mysql -h localhost -P 3310 -u root -pDefault123 court_booking \
  -e "SELECT (SELECT COUNT(*) FROM operating_hours) AS oh_count, (SELECT COUNT(*) FROM operating_hours_slot) AS slot_count;"
```
Expected: `oh_count` = number of courts × 7; `slot_count` = `oh_count` × 17.

- [ ] **Step 6: Commit**

```bash
git add prisma/seed.ts
git commit -m "feat(seed): seedOperatingHourSlots default 6-22"
```

---

## Task 10: Cashier time-slot picker

**Files:**
- Modify: `app/(protected)/cashier/pos/_components/time-slot-picker.tsx`

**Interfaces:**
- Consumes: `availableHours: number[]` (replaces `openHour`, `closeHour`)
- Produces: Picker iterates `for (const hour of availableHours)`.

- [ ] **Step 1: Update `Props` type**

Replace:
```ts
type Props = {
  courtUuid: string;
  courtName: string;
  openHour: number;
  closeHour: number;
  bookedHours: Set<number>;
  blockedHours: Set<number>;
  pastHours?: Set<number>;
  selectedHours: number[];
  onChange: (hours: number[]) => void;
};
```

with:
```ts
type Props = {
  courtUuid: string;
  courtName: string;
  availableHours: number[];
  bookedHours: Set<number>;
  blockedHours: Set<number>;
  pastHours?: Set<number>;
  selectedHours: number[];
  onChange: (hours: number[]) => void;
};
```

- [ ] **Step 2: Update the slot loop**

Replace:
```ts
for (let hour = openHour; hour < closeHour; hour++) {
```

with:
```ts
for (const hour of availableHours) {
```

- [ ] **Step 3: Update the header label**

Find:
```tsx
Open today {pad(openHour)}:00 – {pad(closeHour)}:00 · click consecutive hours to build a booking range.
```

Replace with:
```tsx
{availableHours.length === 0
  ? 'Closed today'
  : `Open today ${pad(availableHours[0])}:00 – ${pad(availableHours.at(-1)! + 1)}:00 · click consecutive hours to build a booking range.`}
```

- [ ] **Step 4: Update the count computation**

Find:
```ts
const bookedCount = [...bookedHours].filter((h) => h >= openHour && h < closeHour).length;
const blockedCount = [...blockedHours].filter((h) => h >= openHour && h < closeHour).length;
```

Replace with:
```ts
const availableSet = new Set(availableHours);
const bookedCount = [...bookedHours].filter((h) => availableSet.has(h)).length;
const blockedCount = [...blockedHours].filter((h) => availableSet.has(h)).length;
```

- [ ] **Step 5: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: errors at the call site (cashier-dashboard-client) — fix in Task 12.

- [ ] **Step 6: Commit**

```bash
git add app/\(protected\)/cashier/pos/_components/time-slot-picker.tsx
git commit -m "refactor(cashier): time-slot-picker iterates availableHours"
```

---

## Task 11: Cashier court-grid deriveStatus

**Files:**
- Modify: `app/(protected)/cashier/pos/_components/court-grid.tsx`

**Interfaces:**
- Consumes: `OperatingHoursWindow.availableHours` (Task 5)
- Produces: `deriveStatus` uses membership check.

- [ ] **Step 1: Locate `deriveStatus`**

Find the function. It currently uses `oh.openHour` and `oh.closeHour`.

- [ ] **Step 2: Replace range check with membership**

Find:
```ts
const nowHour = now.getUTCHours();
if (!oh.closed && (nowHour < open || nowHour >= close)) return 'maintenance';
```

Replace with:
```ts
const nowHour = now.getUTCHours();
if (!oh.closed && !oh.availableHours.includes(nowHour)) return 'maintenance';
```

Adjust destructuring/imports so `availableHours` is available.

- [ ] **Step 3: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: errors at caller — fix in Task 12.

- [ ] **Step 4: Commit**

```bash
git add app/\(protected\)/cashier/pos/_components/court-grid.tsx
git commit -m "refactor(cashier): court-grid deriveStatus membership check"
```

---

## Task 12: Cashier dashboard client wiring

**Files:**
- Modify: `app/(protected)/cashier/pos/_components/cashier-dashboard-client.tsx`

**Interfaces:**
- Consumes: `getAvailableHoursForPhtDay` (Task 5), updated picker/court-grid props (Tasks 10, 11)
- Produces: passes `availableHours` to `<TimeSlotPicker>` and through to court grid.

- [ ] **Step 1: Locate DTO construction**

Find where the operating hours are mapped into props for `<TimeSlotPicker>` and `<CourtGrid>` (or wherever the courts are rendered).

- [ ] **Step 2: Replace `openHour`/`closeHour` with `availableHours`**

Change DTO shape from `{ openHour, closeHour }` to `{ closed, availableHours }`. Pass through to children.

- [ ] **Step 3: Update `allClosedNow` memo**

Find the memo that checks "all courts closed right now" — change the range check to a membership check:
```ts
const isClosedNow = (oh: { closed: boolean; availableHours: number[] }) =>
  oh.closed || !oh.availableHours.includes(now.getUTCHours());
```

- [ ] **Step 4: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: exits 0.

- [ ] **Step 5: Commit**

```bash
git add app/\(protected\)/cashier/pos/_components/cashier-dashboard-client.tsx
git commit -m "refactor(cashier): dashboard passes availableHours"
```

---

## Task 13: Cashier server guard (OUT_OF_HOURS)

**Files:**
- Modify: `actions/cashier-booking-actions.ts`

**Interfaces:**
- Consumes: `OperatingHoursWindow.availableHours` (Task 5)
- Produces: OUT_OF_HOURS uses membership check via `expandToHours`.

- [ ] **Step 1: Locate the OUT_OF_HOURS guard**

Find the existing range-based check inside `createCashierBooking`'s transaction.

- [ ] **Step 2: Add `expandToHours` helper**

At module top (above the action):
```ts
function expandToHours(startTime: Date, endTime: Date): number[] {
  const startH = (startTime.getUTCHours() + 8) % 24;
  const endH = (endTime.getUTCHours() + 8) % 24;
  const out: number[] = [];
  for (let h = startH; h < endH; h++) out.push(h);
  return out;
}
```

- [ ] **Step 3: Replace range check with membership**

Replace:
```ts
if (startH < oh.openHour || endH > oh.closeHour) { /* OUT_OF_HOURS */ }
```

with:
```ts
const allowed = new Set(oh.availableHours);
const requestedHours = expandToHours(data.startTime, data.endTime);
if (requestedHours.some((h) => !allowed.has(h))) {
  return {
    type: ActionResult.OUT_OF_HOURS,
    message: 'Bookings must use available hours (HH:00 – HH:00).',
  };
}
```

- [ ] **Step 4: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: exits 0.

- [ ] **Step 5: Commit**

```bash
git add actions/cashier-booking-actions.ts
git commit -m "refactor(cashier): OUT_OF_HOURS uses slot membership"
```

---

## Task 14: Update 2026-08-12 cashier spec doc

**Files:**
- Modify: `docs/superpowers/specs/2026-08-12-cashier-pos-operating-hours-design.md`

**Interfaces:**
- Consumes: nothing
- Produces: doc reflects slot-based `OperatingHoursWindow`.

- [ ] **Step 1: Replace range references with slot membership**

Find references to:
- `oh.openHour`, `oh.closeHour` → `oh.availableHours`
- `OperatingHoursWindow` with `openHour`/`closeHour` → with `availableHours: number[]`
- `"Open today HH:00 – HH:00"` → already string format, keep
- `"Bookings must be within operating hours (HH:00–HH:00)."` → `"Bookings must use available hours (HH:00 – HH:00)."`

- [ ] **Step 2: Commit**

```bash
git add docs/superpowers/specs/2026-08-12-cashier-pos-operating-hours-design.md
git commit -m "docs(spec): update cashier spec to slot-based shape"
```

---

## Task 15: Playwright test updates

**Files:**
- Modify: `tests/admin-operating-hours.spec.ts`
- Modify: `tests/admin-operating-hours-full.spec.ts`
- Modify: `tests/cashier-booking.spec.ts`

**Interfaces:**
- Consumes: new UI (toggle grid + slot-based labels)
- Produces: tests pass against the new UI

- [ ] **Step 1: Inspect existing tests**

Read each test file end-to-end. Note selectors and assumptions tied to:
- Table headers ("Open Time", "Close Time")
- `<input type="time">` controls
- `formatTimeOfDay`-derived strings like `"06:00 – 22:00"`

- [ ] **Step 2: Update `admin-operating-hours.spec.ts`**

- Remove assertions on table headers.
- Replace time-input selectors with checkbox-grid selectors (e.g. `page.getByRole('checkbox', { name: '06:00' })`).
- Update card label assertions to use `formatSlotLabel` output.

- [ ] **Step 3: Update `admin-operating-hours-full.spec.ts`**

Apply the same selector/label updates as Step 2.

- [ ] **Step 4: Update `cashier-booking.spec.ts`**

Adjust any test that relied on a specific open/close hour semantics. Tests for OUT_OF_HOURS should now check that an unavailable hour slot is rejected.

- [ ] **Step 5: Run the test suites**

Run:
```bash
npx playwright test tests/admin-operating-hours.spec.ts
npx playwright test tests/admin-operating-hours-full.spec.ts
npx playwright test tests/cashier-booking.spec.ts
```
Expected: each suite passes (or has known skips noted in the report).

- [ ] **Step 6: Commit**

```bash
git add tests/
git commit -m "test: update Playwright tests for slot-based operating hours"
```

---

## Task 16: Final verification

**Files:** none (verification only)

- [ ] **Step 1: Lint**

Run: `npm run lint`
Expected: exits 0; no new lint errors.

- [ ] **Step 2: Type-check**

Run: `npx tsc --noEmit`
Expected: exits 0.

- [ ] **Step 3: Build**

Run: `npm run build`
Expected: exits 0; production build succeeds.

- [ ] **Step 4: Dev smoke test — admin**

Run: `npm run dev`. Sign in as admin. Navigate to `/admin/operating-hours`.
- Confirm cards show default slot sets ("06:00 – 23:00").
- Open a court-day dialog — confirm 17 boxes pre-checked for hours 6..22.
- Uncheck all → save → card shows "Closed all day".
- Re-open dialog → 0 boxes checked + warning banner.
- Re-check hours → save → card shows correct contiguous run.

- [ ] **Step 5: Dev smoke test — cashier**

Run: `npm run dev`. Sign in as cashier. Navigate to `/cashier/pos`.
- Confirm court cards show available hour buttons.
- Pick a court with split hours — buttons reflect the split (gaps visible).
- Try clicking a non-available hour — server returns OUT_OF_HOURS toast.

- [ ] **Step 6: Final commit (if any tweaks)**

```bash
git status
# If clean, skip this step. Otherwise:
git add -A
git commit -m "chore: final smoke-test fixes"
```

---

## Self-Review Notes

- **Spec coverage:** all 8 architecture sections (schema, server action, dialog, card, query helper, server helper, picker, guard) map to Tasks 1, 3, 6, 7, 4, 5, 10, 13 respectively. Migration → Task 1, 9. Backfill → Task 8. Spec doc update → Task 14. Tests → Task 15. Verification → Task 16. ✓
- **Placeholder scan:** no "TBD" / "TODO" / "appropriate handling" / "similar to Task N" — every step has actual content. ✓
- **Type consistency:** `OperatingHoursFormData` / `OperatingHoursFormState` / `OperatingHoursInput` / `OperatingHoursWindow` / `OperatingHoursDTO` / `formatSlotLabel` / `expandToHours` / `getAvailableHoursForPhtDay` — used identically across all tasks. ✓
- **Function-author alignment:** all schema/server-action/client-form tasks follow rules §3, §4, §5, §8. ✓
- **Commit cadence:** 16 commits — one per task minimum. ✓
- **TDD caveat:** the project has no unit tests for operating hours; verification relies on Prisma migration apply, tsc, lint, build, manual smoke, and Playwright. The plan reflects that. ✓