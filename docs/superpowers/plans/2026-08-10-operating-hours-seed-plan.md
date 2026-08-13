# Operating Hours — Durable Seed Plan

**Goal:** Record court operating hours in the seed so they are version-controlled and reproducible, and make re-running the seed **non-destructive** — running it again must never overwrite hours an admin has edited.

**Scope:** Operating hours only. Does **not** touch the Court Booking Cashier plan (`2026-08-10-court-booking-cashier.md`) or anything under `app/(public-terminal)/booking/`.

---

## Why this is needed (evidence)

### P1 — Re-running the catalog seed silently overwrites admin edits

`prisma/court-seed.ts:134-145` — `upsertOperatingHour` has a populated `update:` block:

```ts
return tx.operatingHours.upsert({
  where: { courtId_dayOfWeek: { courtId, dayOfWeek: def.dayOfWeek } },
  update: {
    openTime: new Date(`1970-01-01T${def.openTime}:00`),
    closeTime: new Date(`1970-01-01T${def.closeTime}:00`),
    closed: def.closed,
  },
  ...
```

Every re-run resets all three fields to the hardcoded defaults. Any change made through
`actions/operating-hours-actions.ts` (the admin UI edit path) is lost.

**Drift already exists.** Current DB vs `prisma/court-seed.ts:63`:

| Day | DB (actual) | Seed def | Match |
|---|---|---|---|
| 0 Sun | `00:00–12:00` closed | `08:00–20:00` closed | ❌ |
| 1–6 Mon–Sat | `06:00–22:00` open | `06:00–22:00` open | ✅ |

All 6 courts are uniform. So one real edit is currently sitting in the DB that a re-run would erase.

### P2 — The catalog seed is orphaned from `prisma db seed`

`prisma.config.ts:10` registers only `npx tsx prisma/seed.ts`. `prisma/court-seed.ts` has **no npm script**
(`package.json` scripts are just dev/build/start/lint/format) and must be run by hand. On a fresh database
`npx prisma db seed` produces RBAC rows but **zero courts and zero operating hours**. The two-step sequence
is documented only inside an old plan file (`2026-07-30-prisma-court-seed-restore.md:7`), not in the repo's
commands or README.

### P3 — The runtime invariant masks loss and silently defaults to OPEN

`data/operating-hours-invariant.ts:20-29` runs on every `/admin/operating-hours` render and backfills any
missing day with `06:00–22:00, closed: false`.

Two consequences:

1. **Loss is invisible.** Delete rows and the page repopulates with defaults — no error, no warning. You
   cannot tell "configured 06:00–22:00" from "silently regenerated 06:00–22:00".
2. **It fails OPEN, not closed.** A lost Sunday row (`closed: true` in the seed) comes back as
   `closed: false`. This is not cosmetic — `getCashierTodaySnapshot` in the cashier plan selects courts via
   `operatingHours: { some: { dayOfWeek, closed: false } }`, so a regenerated row makes a court appear
   bookable on a day it should be shut.

---

## Design decision: create-only seeding

Operating hours are **operator-owned data** once seeded. The seed's job is to bootstrap a new database, not
to assert ongoing truth. So the seed becomes create-only: it fills gaps, never overwrites.

This matches the existing convention — `prisma/seed.ts` already uses `update: {}` in **10 places** for
permissions, roles, and groups. `upsertOperatingHour` is the outlier.

Deliberate resets stay possible via an explicit opt-in flag, so the destructive path requires intent.

---

## Task 1: Capture current hours into the seed

**Files:** `prisma/court-seed.ts`

Record what the database actually holds today, so seed and DB agree before behaviour changes.

- [ ] **Step 1** — Replace the `OPERATING_HOURS` definition (`prisma/court-seed.ts:62-70`) so Sunday matches
      the live value:

```ts
const OPERATING_HOURS: OperatingHoursDef[] = COURTS.flatMap((court) => [
  { courtKey: court.key, dayOfWeek: 0, openTime: '00:00', closeTime: '12:00', closed: true },
  { courtKey: court.key, dayOfWeek: 1, openTime: '06:00', closeTime: '22:00', closed: false },
  { courtKey: court.key, dayOfWeek: 2, openTime: '06:00', closeTime: '22:00', closed: false },
  { courtKey: court.key, dayOfWeek: 3, openTime: '06:00', closeTime: '22:00', closed: false },
  { courtKey: court.key, dayOfWeek: 4, openTime: '06:00', closeTime: '22:00', closed: false },
  { courtKey: court.key, dayOfWeek: 5, openTime: '06:00', closeTime: '22:00', closed: false },
  { courtKey: court.key, dayOfWeek: 6, openTime: '06:00', closeTime: '22:00', closed: false },
]);
```

- [ ] **Step 2** — Verify the seed now matches the DB exactly:

```sql
SELECT dayOfWeek, TIME_FORMAT(openTime,'%H:%i') openT,
       TIME_FORMAT(closeTime,'%H:%i') closeT, closed, COUNT(*) courts
FROM operating_hours GROUP BY dayOfWeek, openTime, closeTime, closed ORDER BY dayOfWeek;
```

Expected: 7 rows, `courts = 6` each, values identical to the block above.

---

## Task 2: Make seeding create-only

**Files:** `prisma/court-seed.ts`

- [ ] **Step 1** — Add a force flag near the top, below the env validation:

```ts
/**
 * Operating hours are operator-owned after the first seed — admins edit them via
 * /admin/operating-hours. The seed therefore fills gaps only and never overwrites.
 * Set SEED_OPERATING_HOURS_FORCE=1 to deliberately reset every court back to the
 * definitions in this file (destructive — discards admin edits).
 */
const FORCE_OPERATING_HOURS = process.env.SEED_OPERATING_HOURS_FORCE === '1';
```

- [ ] **Step 2** — Rewrite `upsertOperatingHour` (`prisma/court-seed.ts:133-148`) so `update` is empty
      unless forced:

```ts
async function upsertOperatingHour(tx: Prisma.TransactionClient, courtId: number, def: OperatingHoursDef) {
  const values = {
    openTime: new Date(`1970-01-01T${def.openTime}:00`),
    closeTime: new Date(`1970-01-01T${def.closeTime}:00`),
    closed: def.closed,
  };
  return tx.operatingHours.upsert({
    where: { courtId_dayOfWeek: { courtId, dayOfWeek: def.dayOfWeek } },
    // Create-only by default: preserves admin edits across re-runs.
    update: FORCE_OPERATING_HOURS ? values : {},
    create: { courtId, dayOfWeek: def.dayOfWeek, ...values },
  });
}
```

- [ ] **Step 3** — Report which mode ran, so a destructive run is never silent. In the closing
      `console.log` (`prisma/court-seed.ts:223-225`), append:

```ts
FORCE_OPERATING_HOURS
  ? ' (operating hours FORCE-RESET to seed defaults)'
  : ' (operating hours preserved where already present)'
```

---

## Task 3: One documented command

**Files:** `package.json`, `README.md`

- [ ] **Step 1** — Add scripts so the full sequence is a single entry point:

```json
"db:seed": "npx prisma db seed && npx tsx prisma/court-seed.ts",
"db:seed:catalog": "npx tsx prisma/court-seed.ts"
```

- [ ] **Step 2** — Document in `README.md` under a "Database seeding" heading: `npm run db:seed` is
      idempotent and safe to re-run; operating hours are preserved; `SEED_OPERATING_HOURS_FORCE=1 npm run
      db:seed:catalog` is the deliberate reset.

---

## Task 4: Stop the invariant failing open  ⚠️ needs sign-off

**Files:** `data/operating-hours-invariant.ts`

This is the one behaviour change with blast radius beyond seeding — it affects which courts appear as
bookable. **Confirm before implementing.**

- [ ] **Step 1** — Backfill missing days as `closed: true` instead of `false`, so absent configuration can
      never manufacture availability:

```ts
data: missingDays.map((dayOfWeek) => ({
  courtId: court.id,
  dayOfWeek,
  openTime: new Date('1970-01-01T06:00:00'),
  closeTime: new Date('1970-01-01T22:00:00'),
  // Fail closed: a day with no configured hours is shut until an admin opens it.
  // Defaulting to open would silently make courts bookable after data loss.
  closed: true,
})),
```

- [ ] **Step 2** — Warn when the invariant actually fires, so silent regeneration becomes visible:

```ts
console.warn(
  `ensureOperatingHoursInvariant: court ${court.id} was missing days [${missingDays.join(', ')}] — created as closed.`
);
```

**Trade-off:** a newly created court now shows every day closed until an admin sets hours, instead of
defaulting to 06:00–22:00 open. That is the safer default, but it is a visible change in behaviour for the
new-court flow, and it means a new court will not appear on `/booking` until configured.

**Alternative if you prefer current behaviour:** keep `closed: false` and add the `console.warn` from Step 2
only. That fixes invisibility but leaves the fail-open risk in place.

---

## Task 5: Verify durability

- [ ] **Step 1** — Edit one court's Wednesday hours via `/admin/operating-hours` to a distinctive value
      (e.g. `07:30–19:45`).

- [ ] **Step 2** — Re-run the seed twice:

```bash
npm run db:seed
npm run db:seed
```

- [ ] **Step 3** — Confirm the edit survived:

```sql
SELECT courtId, TIME_FORMAT(openTime,'%H:%i') openT, TIME_FORMAT(closeTime,'%H:%i') closeT
FROM operating_hours WHERE dayOfWeek = 3 ORDER BY courtId;
```

Expected: the edited court still reads `07:30–19:45`. **Before this plan, it would read `06:00–22:00`.**

- [ ] **Step 4** — Confirm the force path still works:

```bash
SEED_OPERATING_HOURS_FORCE=1 npm run db:seed:catalog
```

Expected: the court resets to `06:00–22:00`, and the console reports `FORCE-RESET`.

- [ ] **Step 5** — Delete one row and confirm the invariant warns rather than silently healing:

```sql
DELETE FROM operating_hours WHERE courtId = 1 AND dayOfWeek = 3;
```

Load `/admin/operating-hours`; expect a `console.warn` naming court 1 and day 3.

- [ ] **Step 6** — Checks:

```bash
npx tsc --noEmit
npm run lint
```

> Note: `npx tsc --noEmit` currently reports 9 **pre-existing** errors in `data/booking-dto.ts` and
> `lib/mock-data.ts`, unrelated to this work. Confirm the count does not grow.

---

## Out of scope

- The cashier `/booking` route and everything in `2026-08-10-court-booking-cashier.md`.
- Per-court (as opposed to uniform) operating hours in the seed — all 6 courts currently share one pattern.
- Blocked slots (`BlockedSlot`), which are event data, not configuration.

---

## Execution notes (2026-08-10) — what actually happened

Tasks 1, 2, 3 and 5 were implemented as written. Two deviations:

### Task 4 implemented conservatively

Only the `console.warn` (Step 2) was applied. The fail-closed change (Step 1) was **not** made:
flipping the backfill default to `closed: true` would change which courts appear on `/booking`, and that
surface is ringfenced by the cashier plan. `closed: false` remains the backfill default, so the fail-open
risk described in P3 is **still present** — it is now merely visible via the warning. Revisit once the
cashier work lands.

### Unplanned: an 8-hour timezone bug, found by the force path

Running `SEED_OPERATING_HOURS_FORCE=1` wrote `22:00–14:00` instead of `06:00–22:00`, and Sunday
`16:00–04:00` instead of `00:00–12:00` — every value shifted by the machine's UTC offset (`-480` min,
Asia/Manila).

Root cause: reads and writes disagreed.

- **Read** — `data/dto-helpers.ts:28` `formatTimeOfDay` uses `getUTCHours()`.
- **Write** — every site built `new Date('1970-01-01T06:00:00')` with no `Z`, which parses as *local* time.
  On UTC+8 that stores `1969-12-31T22:00:00Z`, so `getUTCHours()` reads back `22`.

Fixed by appending `Z` at all four write sites:

| File | Site |
|---|---|
| `prisma/court-seed.ts` | `upsertOperatingHour` |
| `data/operating-hours-invariant.ts` | backfill `createMany` |
| `actions/operating-hours-actions.ts` | admin UI edit — **live bug**, hours saved via the UI were stored 8h off |
| `actions/court-actions.ts` | nested `operatingHours.create` on court creation |

The corrupted rows were restored with a force re-seed after the fix, and verified back to
`00:00–12:00` closed (Sun) / `06:00–22:00` open (Mon–Sat) across all 6 courts.

**Caveat:** this bug is timezone-dependent. It would not reproduce on a UTC machine, and any operating-hours
row written by the admin UI *before* this fix, on a non-UTC machine, is stored shifted. The current dev
dataset was reset by the force re-seed, but other environments may need an audit.

