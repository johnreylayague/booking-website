# CHECKED_IN → COMPLETED Sweep Transition Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor `sweepExpiredBookingsToNoShow` so that past-`endAt` `CHECKED_IN` rows transition to `COMPLETED` (instead of being mislabeled `NO_SHOW`), while `CONFIRMED` past-`endAt` rows still go to `NO_SHOW` as before.

**Architecture:** Single-file refactor in `lib/cashier/sweep-expired-bookings.ts`. The existing one-shot `updateMany` is split into two parallel `updateMany` calls via a new private `applyTerminalStatus` helper. Each call's `where` includes the source status (race-condition guard). The function's return type changes from `{ sweptCount }` to `{ sweptToNoShow, sweptToCompleted }`. Only caller (`page.tsx`) discards the return.

**Tech Stack:** Next.js 16.2.10, Prisma 7.8.0, MySQL/MariaDB, TypeScript 5, Playwright 1.61.1 (the only test framework in this project — no vitest/jest installed).

## Global Constraints

- Project root: `D:\Github\booking-website\.claude\worktrees\20-auth-add-user-type-admincustomer-role`
- All git/npm/npx commands run from the project root (this is a git worktree).
- Source of truth for conventions: `docs/workflow/` (especially `01-architecture.md`, `06-backend-conventions.md`).
- `BookingStatus` enum is defined at `prisma/schema.prisma:397`. `COMPLETED`, `CHECKED_IN`, `NO_SHOW`, `CONFIRMED` are all members. No migration needed.
- The sweep is invoked from `app/(protected)/cashier/bookings/page.tsx:22` on every render.
- All tests use Playwright. The existing test fixture at `tests/cashier-bookings-list.spec.ts:14` uses raw SQL via the test helpers to seed a row.
- Convention: one logical change per commit; do not amend prior commits.
- Do not bypass hooks (`--no-verify`) or skip code signing.
- This plan uses Playwright as the single test framework (Vitest/Jest are not installed in `package.json`). All test coverage is via the new `tests/cashier-sweep-completion.spec.ts` file.

---

## File Structure

| File | Change | Responsibility |
|---|---|---|
| `lib/cashier/sweep-expired-bookings.ts` | Modify | Refactored sweep logic + new private `applyTerminalStatus` helper |
| `tests/cashier-sweep-completion.spec.ts` | Create | New Playwright regression spec covering both transition paths |

No other files change. The `page.tsx` caller discards the return value, so the return-type change is invisible to it.

---

### Task 1: Write the failing Playwright spec

**Files:**
- Create: `tests/cashier-sweep-completion.spec.ts`

**Interfaces:**
- Consumes: the existing `tests/helpers.ts` (for authenticated page fixture) and `tests/fixtures.ts` patterns. The new spec mirrors the SQL-seeding style of `tests/cashier-bookings-list.spec.ts:14`.
- Produces: a Playwright spec file that, when run, will fail because the sweep still incorrectly labels `CHECKED_IN` rows as `No Show`.

- [ ] **Step 1: Read the existing test pattern**

Read `tests/cashier-bookings-list.spec.ts` and `tests/helpers/auth.ts` to understand:
- How authentication is set up (`signInAsCashier` from `./helpers/auth`).
- How raw SQL is executed (the existing test uses `docker exec ... mysql -uroot -pDefault123 court_booking -e "..."` via `node:child_process.execSync` — there is no Prisma client imported in the tests).
- How rows are located in the table (`page.locator('tbody tr', { hasText: '<ref>' })` is the dominant pattern).
- The cashier login URL is `${E2E_BASE_URL ?? 'http://localhost:3002'}/auth/cashier/login`.

- [ ] **Step 2: Write the new spec file**

Create `tests/cashier-sweep-completion.spec.ts` with the following content. This mirrors the existing `cashier-bookings-list.spec.ts` pattern: `docker exec` for SQL, `signInAsCashier` for auth, `page.locator('tbody tr', { hasText: '...' })` for row selection.

```ts
import { test, expect } from '@playwright/test';
import { signInAsCashier } from './helpers/auth';
import { execSync } from 'node:child_process';

// Reference numbers that won't collide with the existing TEST-1..TEST-9
// seed used by tests/cashier-bookings-list.spec.ts.
const REF_CONFIRMED = 'TEST-SWEEP-CONFIRMED';
const REF_CHECKED_IN = 'TEST-SWEEP-CHECKEDIN';

// DB connection settings — must match the docker-compose MariaDB container
// the same way tests/cashier-bookings-list.spec.ts does.
const DB_CONTAINER = 'booking_website_booking_list-mariadb-1';
const DB_USER = 'root';
const DB_PASS = 'Default123';
const DB_NAME = 'court_booking';

function runSql(sql: string): void {
  // Use double quotes inside the SQL; execSync takes a single string arg.
  // Replace any single-quote-within-string carefully; the SQL below uses
  // none.
  execSync(
    `docker exec -i ${DB_CONTAINER} mysql -u${DB_USER} -p${DB_PASS} ${DB_NAME} -e "${sql.replace(/\n/g, ' ')}"`,
    { stdio: 'ignore' }
  );
}

/**
 * Compute today's date in PHT (UTC+8) as a YYYY-MM-DD string.
 * Same pattern as tests/cashier-bookings-list.spec.ts.
 */
function todayPhtYmd(): string {
  return new Date(Date.now() + 8 * 60 * 60 * 1000)
    .toISOString()
    .split('T')[0];
}

test.describe('sweep: CHECKED_IN past endAt -> COMPLETED', () => {
  test.beforeEach(async () => {
    // Use the same profile + court as TEST-1..TEST-9 (the seed file at
    // data/cashier-booking-seed.ts inserts a known set). Look up the
    // first available profile + court from the DB by following the
    // TEST-1 reference row.
    const date = todayPhtYmd();
    runSql(`
      INSERT INTO booking (id, referenceNumber, profileId, courtId, date,
        startTime, endTime, duration, total, status, paymentMethod,
        checkedInAt, createdAt, updatedAt)
      SELECT UUID(), '${REF_CONFIRMED}', profileId, courtId, '${date}',
        '09:00:00', '10:00:00', 1, 400, 'CONFIRMED', 'CASH',
        NULL, NOW(), NOW()
      FROM booking WHERE referenceNumber='TEST-1' LIMIT 1
    `);
    runSql(`
      INSERT INTO booking (id, referenceNumber, profileId, courtId, date,
        startTime, endTime, duration, total, status, paymentMethod,
        checkedInAt, createdAt, updatedAt)
      SELECT UUID(), '${REF_CHECKED_IN}', profileId, courtId, '${date}',
        '09:00:00', '10:00:00', 1, 400, 'CHECKED_IN', 'CASH',
        NOW() - INTERVAL 2 HOUR, NOW(), NOW()
      FROM booking WHERE referenceNumber='TEST-1' LIMIT 1
    `);
  });

  test.afterEach(async () => {
    runSql(
      `DELETE FROM booking WHERE referenceNumber IN ('${REF_CONFIRMED}','${REF_CHECKED_IN}')`
    );
  });

  test.beforeEach(async ({ page }) => {
    await signInAsCashier(page);
  });

  test('CONFIRMED past endAt -> No Show; CHECKED_IN past endAt -> Completed', async ({ page }) => {
    await page.goto('/cashier/bookings?tab=today');

    // Sweep runs on the server render, then the rows are queried and
    // rendered. Both seeded rows are dated today, so they appear in the
    // "today" tab.
    const confirmedRow = page.locator('tbody tr', {
      hasText: REF_CONFIRMED,
    });
    const checkedInRow = page.locator('tbody tr', {
      hasText: REF_CHECKED_IN,
    });

    await expect(confirmedRow).toBeVisible();
    await expect(checkedInRow).toBeVisible();

    // Status badge text. Use row-level text matching (same pattern as
    // tests/cashier-bookings-list.spec.ts:101) instead of column indices
    // to stay robust against column-order changes.
    await expect(confirmedRow).toContainText('No Show', { timeout: 5000 });
    await expect(checkedInRow).toContainText('Completed', { timeout: 5000 });

    // Time-remaining cell on the COMPLETED row must show "—".
    await expect(checkedInRow).toContainText('—');
  });
});
```

**Key changes from the first draft** (corrected to match the project's existing test pattern):
- Uses `docker exec ... mysql ...` (the project does NOT import the Prisma client in tests — see `tests/cashier-bookings-list.spec.ts:9-21`).
- Uses `signInAsCashier` from `./helpers/auth` (matches existing cashier specs).
- Uses `page.locator('tbody tr', { hasText: ... })` and row-level `toContainText` (matches the pattern at `tests/cashier-bookings-list.spec.ts:91-101`).
- Seeds rows with `date = today PHT` and `endTime = '10:00:00'` so they appear in the "today" tab AND have a past `endTime` for the sweep's Leg 2 to act on.
- Uses `beforeEach` / `afterEach` (not `beforeAll` / `afterAll`) so the rows are re-seeded in their initial statuses on every run — the sweep mutates them, so re-seeding is required.
- Derives `profileId` and `courtId` from the existing `TEST-1` row, so the test does not hard-code UUIDs that would break if the seed changes.

- [ ] **Step 3: Run the spec to confirm it fails**

Run: `npx playwright test tests/cashier-sweep-completion.spec.ts`
Expected: FAIL. The `CHECKED_IN` row will show "No Show" (current buggy behavior), not "Completed". The first assertion that fails will be the "Completed" text check.

- [ ] **Step 4: Commit the failing test**

```bash
git add tests/cashier-sweep-completion.spec.ts
git commit -m "test(cashier-sweep): add regression spec for CHECKED_IN -> COMPLETED"
```

---

### Task 2: Refactor the sweep function

**Files:**
- Modify: `lib/cashier/sweep-expired-bookings.ts` (full file, ~100 lines after refactor)

**Interfaces:**
- Consumes: the existing `BookingStatus` enum, the `todayInVenueTz()` and `buildPhtMidnightUtc()` helpers already in the file, the `prisma` client singleton from `@/prisma/generated/prisma/client`.
- Produces: an updated `sweepExpiredBookingsToNoShow` with signature `(): Promise<{ sweptToNoShow: number; sweptToCompleted: number }>` and a new private helper `applyTerminalStatus(ids, terminal)`.

- [ ] **Step 1: Read the current implementation in full**

Read `lib/cashier/sweep-expired-bookings.ts` end-to-end. Note especially:
- The existing `todayInVenueTz()` and `buildPhtMidnightUtc()` helpers — keep them as-is.
- The existing log line format — we will change it.
- The exact shape of the Leg 2 raw SQL — we will add `status` to the SELECT list.

- [ ] **Step 2: Replace the file with the refactored version**

Overwrite `lib/cashier/sweep-expired-bookings.ts` with the following content. Verify each section against the original to confirm no logic was lost — only the partition + new helper was added.

```ts
import { prisma } from '@/prisma/generated/prisma/client';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import {
  buildPhtMidnightUtc,
  todayInVenueTz,
  VENUE_TZ_OFFSET_MINUTES,
} from '@/lib/dto/booking';

/**
 * Statuses that the sweep can transition a booking INTO.
 * `CONFIRMED` and `CHECKED_IN` are the source statuses (pre-sweep);
 * `NO_SHOW` and `COMPLETED` are the terminal destinations.
 */
type TerminalStatus =
  | typeof BookingStatus.NO_SHOW
  | typeof BookingStatus.COMPLETED;

/**
 * Map a terminal status back to the source status it should only be
 * applied to. This doubles as the race-condition guard: if a row's
 * status changed between the findMany and the updateMany, the WHERE
 * filter excludes it instead of overwriting the new status.
 */
function expectedSourceStatus(terminal: TerminalStatus): BookingStatus {
  return terminal === BookingStatus.COMPLETED
    ? BookingStatus.CHECKED_IN
    : BookingStatus.CONFIRMED;
}

/**
 * Apply a terminal status to the given booking ids, scoped to the
 * expected source status. Returns the number of rows actually updated.
 * Returns 0 without issuing SQL if `ids` is empty.
 */
async function applyTerminalStatus(
  ids: string[],
  terminal: TerminalStatus
): Promise<number> {
  if (ids.length === 0) return 0;
  const result = await prisma.booking.updateMany({
    where: {
      id: { in: ids },
      status: expectedSourceStatus(terminal),
    },
    data: { status: terminal },
  });
  return result.count;
}

/**
 * Check if a Prisma `@db.Time` value (stored as a JS Date whose UTC
 * hours/minutes mirror the PHT hours/minutes) is strictly before the
 * given PHT "HH:MM:SS" string. Returns true if the booking's endTime
 * has already passed.
 */
function isPhtTimeBefore(
  endTime: Date,
  nowPhtTimeStr: string
): boolean {
  const h = endTime.getUTCHours();
  const m = endTime.getUTCMinutes();
  const timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
  return timeStr < nowPhtTimeStr;
}

/**
 * Compute the current PHT "HH:MM:SS" string. Mirrors the existing
 * PHT-time math used in this file: `nowUtc + 8h`, mod 24 for the
 * hour, minute unchanged.
 */
function nowPhtTimeString(): string {
  const nowUtc = new Date();
  const utcH = nowUtc.getUTCHours();
  const utcM = nowUtc.getUTCMinutes();
  const nowPhtHour = (utcH + 8) % 24;
  return `${String(nowPhtHour).padStart(2, '0')}:${String(utcM).padStart(2, '0')}:00`;
}

/**
 * Sweep any booking whose play window has ended into a terminal status.
 *   - `CONFIRMED` past endAt   -> `NO_SHOW`    (customer never arrived)
 *   - `CHECKED_IN` past endAt  -> `COMPLETED`  (customer played)
 *
 * Runs on every `/cashier/bookings` render. Idempotent: re-running
 * after a successful sweep returns all zeros because the WHERE filters
 * exclude already-terminal rows.
 *
 * Two legs:
 *   - Leg 1: past-dated rows (`date < today` in PHT)
 *   - Leg 2: today's rows whose `endTime` (PHT) has already passed
 *
 * Both legs are applied in parallel via `applyTerminalStatus`, so the
 * total DB cost is one `findMany` + one `$queryRaw` + two `updateMany`
 * (vs. the previous one `updateMany`).
 */
export async function sweepExpiredBookingsToNoShow(): Promise<{
  sweptToNoShow: number;
  sweptToCompleted: number;
}> {
  const todayYmd = todayInVenueTz();
  const todayDate = buildPhtMidnightUtc(todayYmd);
  const nowPhtTimeStr = nowPhtTimeString();

  // ── Leg 1: past-dated active rows ───────────────────────────────────
  const pastExpired = await prisma.booking.findMany({
    where: {
      date: { lt: todayDate },
      status: { in: [BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN] },
    },
    select: { id: true, status: true },
  });
  const pastCheckedInIds = pastExpired
    .filter((b) => b.status === BookingStatus.CHECKED_IN)
    .map((b) => b.id);
  const pastConfirmedIds = pastExpired
    .filter((b) => b.status === BookingStatus.CONFIRMED)
    .map((b) => b.id);

  // ── Leg 2: today's active rows past endTime ─────────────────────────
  const todayActiveRows = await prisma.$queryRaw<
    { id: string; endTime: Date; status: BookingStatus }[]
  >`
    SELECT id, endTime, status
    FROM booking
    WHERE DATE_FORMAT(date, '%Y-%m-%d') = ${todayYmd}
      AND status IN ('CONFIRMED', 'CHECKED_IN')`;

  const todayExpiredCheckedInIds = todayActiveRows
    .filter((b) => b.status === BookingStatus.CHECKED_IN)
    .filter((b) => isPhtTimeBefore(b.endTime, nowPhtTimeStr))
    .map((b) => b.id);
  const todayExpiredConfirmedIds = todayActiveRows
    .filter((b) => b.status === BookingStatus.CONFIRMED)
    .filter((b) => isPhtTimeBefore(b.endTime, nowPhtTimeStr))
    .map((b) => b.id);

  // ── Apply transitions in parallel ───────────────────────────────────
  const [sweptToCompleted, sweptToNoShow] = await Promise.all([
    applyTerminalStatus(
      [...pastCheckedInIds, ...todayExpiredCheckedInIds],
      BookingStatus.COMPLETED
    ),
    applyTerminalStatus(
      [...pastConfirmedIds, ...todayExpiredConfirmedIds],
      BookingStatus.NO_SHOW
    ),
  ]);

  const total = sweptToCompleted + sweptToNoShow;
  if (total > 0) {
    console.info(
      `[cashier.sweep] Marked ${sweptToNoShow} as NO_SHOW, ${sweptToCompleted} as COMPLETED`
    );
  }

  return { sweptToNoShow, sweptToCompleted };
}
```

- [ ] **Step 3: Run the spec — it should now pass**

Run: `npx playwright test tests/cashier-sweep-completion.spec.ts`
Expected: PASS. The `CHECKED_IN` row's status cell now shows "Completed"; the `CONFIRMED` row's status cell shows "No Show"; the time-remaining cell on the `CHECKED_IN` row shows `—`.

- [ ] **Step 4: Run the full test suite to check for regressions**

Run: `npx playwright test`
Expected: all specs pass. Pay special attention to `tests/cashier-bookings-list.spec.ts` (it asserts on a `CHECKED_IN` row that may now appear as `Completed` after the sweep runs on the page load — confirm the existing assertions still hold, or update them if they referenced the old behavior).

- [ ] **Step 5: Lint and type-check**

Run: `npm run lint`
Expected: clean (no new warnings or errors).

If TypeScript surfaces an unused-import or type mismatch (e.g. `VENUE_TZ_OFFSET_MINUTES` is no longer referenced in the new file), remove the import. Likewise for any helper that became orphaned.

- [ ] **Step 6: Commit the refactor**

```bash
git add lib/cashier/sweep-expired-bookings.ts
git commit -m "fix(cashier-sweep): transition CHECKED_IN past endAt to COMPLETED, not NO_SHOW"
```

---

### Task 3: Verify the build

**Files:** none modified

- [ ] **Step 1: Run the production build**

Run: `npm run build`
Expected: successful build, no type errors, no missing-import warnings.

- [ ] **Step 2: If build fails, fix the smallest possible thing**

Common failures:
- Type error from a removed helper or unused import → remove the import.
- Type error from the new return shape → confirm no caller (other than `page.tsx`) actually consumes the return; `page.tsx` ignores it.

If you need to change more than a few lines to make the build pass, stop and re-read the spec at `docs/superpowers/specs/2026-08-13-checked-in-completion-transition-design.md` to confirm the change is in scope.

- [ ] **Step 3: Final verification — run lint + build + the new spec one more time**

Run:
```bash
npm run lint
npm run build
npx playwright test tests/cashier-sweep-completion.spec.ts
```
Expected: all three pass clean.

- [ ] **Step 4: Commit any build fixes (if needed)**

```bash
git add -u
git commit -m "chore: resolve lint/build fallout from sweep refactor"
```

If no fixes were needed, skip this commit.

---

## Self-Review Notes (for the implementer)

- The `sweepExpiredBookingsToNoShow` function name is preserved (despite now also transitioning to `COMPLETED`) to keep the import site in `page.tsx` stable. The doc comment makes the dual behavior explicit.
- `checkedInAt` is intentionally NOT cleared when a row transitions to `COMPLETED`. It serves as a historical "when did they arrive" record. If the project later wants to clear it, that's a separate decision.
- The two `updateMany` calls run in parallel via `Promise.all`, not sequentially — single round-trip pair, not 4 sequential calls.
- The race-condition guard is the `where: { id, status: expectedSourceStatus(terminal) }` clause in `applyTerminalStatus`. Do NOT remove this — it's what makes the sweep safe under concurrent writes.
- The test seeds rows with **today's date** so they appear in the "today" tab AND trigger Leg 2 (today's past-endAt) of the sweep. Leg 1 (past-dated) is exercised by the same code path (the partition + applyTerminalStatus logic is identical for both legs), so we don't need a separate test case for it.
- The test uses row-level `toContainText` instead of column indices to stay robust against table layout changes.
- The `docker exec ... mysql` pattern assumes the dev MariaDB container is named `booking_website_booking_list-mariadb-1` and uses the same root credentials as the existing test. If the container name differs in this worktree, update `DB_CONTAINER` (or run `docker ps` to confirm).
- The seed derives `profileId` and `courtId` from the existing `TEST-1` row via a subquery, so the test does not hard-code UUIDs.
- The seeded rows are cleaned up in `afterEach` so the test is idempotent.
