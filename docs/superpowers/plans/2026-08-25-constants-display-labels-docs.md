# Constants Folder — Move Status Labels + Document the Pattern

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the booking status label map out of `utils/booking-status-format.ts` and into `constants/booking.ts`, then update the docs so the `constants/` folder description and the "extract hardcoded literals" rule both cover enum→label mappings explicitly.

**Architecture:** Two-task plan. Task 1 is a code refactor — relocate the `LABELS` constant from `utils/booking-status-format.ts` (where it lives today as a local `const`) to `constants/booking.ts` (the existing booking constants file), and re-import it from the formatter. Task 2 is a doc-only change — update the `constants/` mentions in the workflow docs and add an enum→label example to the component-conventions rule. Both tasks leave a self-contained, independently committable change.

**Tech Stack:** Next.js 16, TypeScript, Prisma, Markdown.

**Spec:** `tmp/todo/notes.md` — user feedback from 2026-08-25: when the `formatBookingStatus` helper landed in commit `e6577c6`, the `LABELS` map was declared inline in the helper instead of placed in `constants/booking.ts`. The rule in `docs/notes/component-conventions.md` §1 only covered single-literal cases (e.g. `COURT_CARD_FALLBACK_IMAGE`), and the workflow docs only listed "permissions, route paths, icons, timezones" — so display-label mappings had no explicit home in the docs.

## Global Constraints

- Code follows `docs/notes/layered-architecture.md`: services call `data/`, pages call `services/`. `utils/` holds pure formatters; `constants/` holds static lookup data. The label map is data, not a formatter, so it belongs in `constants/`.
- `constants/booking.ts` already exists (`DAYS`, `CONVENIENCE_FEE_RATE`). Add `BOOKING_STATUS_LABELS` to the same file — don't create a new constants file.
- `Record<BookingStatus, string>` is the strict shape — every enum key must have a label, including `REFUNDED` (defensive; it never reaches the customer flow, but a missing key would break the type contract on a future enum addition).
- Doc changes follow the project's existing markdown style: short, direct sentences, no marketing prose.
- The `constants/` folder purpose line appears verbatim in two workflow files (`folder-structure.md:13` and `codebase-overview.md:77`). Update both — keep them in sync.
- `component-conventions.md` §1 already has the rule. Add a new ✅ block for enum→label mappings; don't replace the existing `COURT_CARD_FALLBACK_IMAGE` example — it remains the canonical single-literal case.
- Brace/quote style: match surrounding lines exactly.
- Two commits total (one per task). Atomic, easy to revert.

---

## File Structure

| File                                  | Change | Responsibility                                                                                       |
| ------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------- |
| `constants/booking.ts`                | Modify | Add `BOOKING_STATUS_LABELS: Record<BookingStatus, string>`.                                          |
| `utils/booking-status-format.ts`      | Modify | Drop the local `LABELS` map; re-export `formatBookingStatus` that reads from `constants/booking.ts`. |
| `docs/workflow/folder-structure.md`   | Modify | Add "display labels" to the `constants/` purpose line.                                               |
| `docs/workflow/codebase-overview.md`  | Modify | Add "display labels" to the constants/ mention in the DTO/constants paragraph.                       |
| `docs/notes/component-conventions.md` | Modify | Add enum→label mapping example to §1 "Extract Hardcoded Literals".                                   |
| _(no new files)_                      | —      | All targets are existing files.                                                                      |

Two commits: Task 1 (code) → Task 2 (docs).

---

## Task 1: Move `BOOKING_STATUS_LABELS` to `constants/booking.ts`

**Files:**

- Modify: `constants/booking.ts` (append after the existing two exports)
- Modify: `utils/booking-status-format.ts` (drop the inline map, import from constants)

**Interfaces:**

- Consumes:
  - `BookingStatus` enum from `@/prisma/generated/prisma/enums` — already imported in `utils/booking-status-format.ts:1`.
- Produces:
  - `BOOKING_STATUS_LABELS: Record<BookingStatus, string>` exported from `constants/booking.ts`. Six keys, same labels as the current inline map.
  - `formatBookingStatus(status: BookingStatus): string` exported from `utils/booking-status-format.ts`, now reading from `BOOKING_STATUS_LABELS[status]`.

- [ ] **Step 1: Add `BOOKING_STATUS_LABELS` to `constants/booking.ts`**

Open `constants/booking.ts`. Current state:

```ts
// Day-of-week labels for operating-hours display
export const DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

// Booking fee structure (5%)
export const CONVENIENCE_FEE_RATE = 0.05;
```

Append at the bottom of the file (after `CONVENIENCE_FEE_RATE`):

```ts
import { BookingStatus } from '@/prisma/generated/prisma/enums';

/**
 * Display labels for booking statuses. Keys mirror the Prisma enum verbatim
 * so a future status surfaces as a typed compile error here, not a silent
 * fall-through at render time. `REFUNDED` is defensive — the customer flow
 * never produces it (cashier/admin only) — but keeping the full map means a
 * later status added to the enum won't break the contract.
 */
export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  [BookingStatus.CONFIRMED]: 'Confirmed',
  [BookingStatus.COMPLETED]: 'Completed',
  [BookingStatus.CANCELLED]: 'Cancelled',
  [BookingStatus.CHECKED_IN]: 'Checked-in',
  [BookingStatus.NO_SHOW]: 'No-show',
  [BookingStatus.REFUNDED]: 'Refunded',
};
```

The `import` goes at the top of the file (after the existing file-level comment block), matching the existing import style. Re-check the final layout — `import` block at the top, then the three exports below it.

- [ ] **Step 2: Update `utils/booking-status-format.ts` to import from constants**

Current state of `utils/booking-status-format.ts`:

```ts
import { BookingStatus } from '@/prisma/generated/prisma/enums';

const LABELS: Record<BookingStatus, string> = {
  [BookingStatus.CONFIRMED]: 'Confirmed',
  [BookingStatus.COMPLETED]: 'Completed',
  [BookingStatus.CANCELLED]: 'Cancelled',
  [BookingStatus.CHECKED_IN]: 'Checked-in',
  [BookingStatus.NO_SHOW]: 'No-show',
  [BookingStatus.REFUNDED]: 'Refunded',
};

/**
 * User-facing label for a `BookingStatus` enum value. Renders the canonical
 * storage form (e.g. `NO_SHOW`) as a readable string ("No-show").
 *
 * The `REFUNDED` entry is defensive — it never reaches the customer flow
 * (cashier/admin only), but keeping a label means a future status added to
 * the enum surfaces as a fall-through rather than an "unknown" string.
 */
export function formatBookingStatus(status: BookingStatus): string {
  return LABELS[status];
}
```

Replace with:

```ts
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { BOOKING_STATUS_LABELS } from '@/constants/booking';

/**
 * User-facing label for a `BookingStatus` enum value. Renders the canonical
 * storage form (e.g. `NO_SHOW`) as a readable string ("No-show").
 *
 * The label map lives in `constants/booking.ts` so every consumer reads from
 * the same source — adding or renaming a label is a one-line change there,
 * not a hunt across the components that render the badge.
 */
export function formatBookingStatus(status: BookingStatus): string {
  return BOOKING_STATUS_LABELS[status];
}
```

Drop the inline `LABELS` const, swap the import line to point at `constants/booking`, update the doc comment to point readers at the constants file.

- [ ] **Step 3: Run TypeScript check**

Run:

```bash
npx tsc --noEmit
```

Expected: PASS. `Record<BookingStatus, string>` keeps the same shape; both consumer files (`booking-card.tsx`, `next-booking-card.tsx`) call `formatBookingStatus`, which still has the same signature.

- [ ] **Step 4: Run lint on the touched files**

Run:

```bash
npm run lint 2>&1 | grep -E "constants/booking|booking-status-format|booking-card|next-booking-card"
```

Expected: empty output. No lint errors on the modified files.

- [ ] **Step 5: Commit**

```bash
git add constants/booking.ts utils/booking-status-format.ts
git commit -m "refactor(booking): move BOOKING_STATUS_LABELS to constants/booking.ts"
```

---

## Task 2: Update the three docs

**Files:**

- Modify: `docs/workflow/folder-structure.md:13`
- Modify: `docs/workflow/codebase-overview.md:77`
- Modify: `docs/notes/component-conventions.md:9-35` (the §1 block)

**Interfaces:**

- Consumes: existing wording of the three lines being edited (read them first).
- Produces: each line lists "display labels" alongside the existing examples. The component-conventions example uses the actual `BOOKING_STATUS_LABELS` shape from `constants/booking.ts` (after Task 1 lands).

- [ ] **Step 1: Read the three target files**

Run:

```bash
git show HEAD~1:docs/workflow/folder-structure.md | head -20
git show HEAD~1:docs/workflow/codebase-overview.md | sed -n '70,85p'
git show HEAD~1:docs/notes/component-conventions.md | sed -n '1,40p'
```

(`HEAD~1` because Task 1's commit sits on top.) Verify the line numbers and exact wording before editing. The line numbers above (13, 77, 9-35) are the current state — confirm against HEAD~1.

- [ ] **Step 2: Update `docs/workflow/folder-structure.md`**

Replace line 13:

```markdown
| `constants/` | Static lookup data — permissions, route paths, icons, timezones. |
```

with:

```markdown
| `constants/` | Static lookup data — permissions, route paths, icons, timezones, display labels. |
```

Only the description column changes. Keep the surrounding table formatting (pipe alignment) intact.

- [ ] **Step 3: Update `docs/workflow/codebase-overview.md`**

Replace line 77:

```markdown
DTO shaping lives next to queries in `data/<domain>-dto.ts`. Constants live in
`constants/` (permissions, route paths, icons, timezones).
```

with:

```markdown
DTO shaping lives next to queries in `data/<domain>-dto.ts`. Constants live in
`constants/` (permissions, route paths, icons, timezones, display labels).
```

Only the parenthetical changes.

- [ ] **Step 4: Update `docs/notes/component-conventions.md` §1**

Open `docs/notes/component-conventions.md`. After the existing ✅ example (lines 26-35 in current HEAD~1), insert a second ✅ block that covers enum→label mappings. The insertion goes between the existing ✅ block and the paragraph that starts with "The name should describe intent…".

Insert this block right after the existing ✅ block:

````markdown
### ✅ Do — named constant for an enum→label mapping

```ts
// constants/booking.ts
import { BookingStatus } from '@/prisma/generated/prisma/enums';

/** Display labels for booking statuses. Keys mirror the Prisma enum verbatim. */
export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  [BookingStatus.CONFIRMED]: 'Confirmed',
  [BookingStatus.COMPLETED]: 'Completed',
  [BookingStatus.CANCELLED]: 'Cancelled',
  [BookingStatus.CHECKED_IN]: 'Checked-in',
  [BookingStatus.NO_SHOW]: 'No-show',
  [BookingStatus.REFUNDED]: 'Refunded',
};
```

```tsx
import { BOOKING_STATUS_LABELS } from '@/constants/booking';

<Badge>{BOOKING_STATUS_LABELS[booking.status]}</Badge>;
```

The mapping lives in `constants/`, not in the component, because every consumer
needs the same label — booking-card, next-booking-card, anything future. Keys
mirror the Prisma enum verbatim so a new status surfaces as a typed compile
error, not a silent fall-through.
````

Don't touch the existing ❌/✅ pair above it. The two ✅ blocks together cover both single-literal and mapping cases.

- [ ] **Step 5: Verify the diff**

Run:

```bash
git diff docs/workflow/folder-structure.md docs/workflow/codebase-overview.md docs/notes/component-conventions.md
```

Expected: three localized changes. No other lines touched. Markdown fences balanced (the new code blocks open and close on their own lines).

- [ ] **Step 6: Verify by reading**

Open each of the three files and read the modified sections in context. Confirm:

- `folder-structure.md` table row still aligns (pipes line up).
- `codebase-overview.md` parenthetical still has matching `(` and `)`.
- `component-conventions.md` §1 reads naturally — the two ✅ blocks are visually distinct (one for single literal, one for mapping) and the surrounding prose still flows.

- [ ] **Step 7: Commit**

```bash
git add docs/workflow/folder-structure.md docs/workflow/codebase-overview.md docs/notes/component-conventions.md
git commit -m "docs(constants): add display labels to constants folder examples"
```

---

## Self-Review

**1. Spec coverage:**

- Spec point 1 — "extract hardcoded labels to `constants/booking.ts`": covered by Task 1 Steps 1-2.
- Spec point 2 — "`constants/` description in workflow docs should mention display labels": covered by Task 2 Steps 2 and 3.
- Spec point 3 — "rule in component-conventions.md should cover enum→label mappings": covered by Task 2 Step 4.

No spec gaps.

**2. Placeholder scan:** No "TBD", "TODO", "implement later". Every code block is the final content. The `BookingStatus` example in Task 2 Step 4 mirrors the actual `BOOKING_STATUS_LABELS` shape in `constants/booking.ts` from Task 1 Step 1, so the doc matches the real code.

**3. Type / consistency:**

- `BookingStatus` is imported from `@/prisma/generated/prisma/enums` — same import path used in `app/(protected)/customer/bookings/_components/booking-card.tsx:8` and `utils/booking-status-format.ts` (post-refactor).
- `Record<BookingStatus, string>` matches in both places (`constants/booking.ts` declaration, `utils/booking-status-format.ts` consumer).
- The two `constants/` mentions in `folder-structure.md` and `codebase-overview.md` use the same word list (permissions, route paths, icons, timezones, display labels). Any drift between them is a doc bug — Task 2 Step 6 catches it.
- `formatBookingStatus` signature unchanged: `(status: BookingStatus) => string`. Both consumers (`booking-card.tsx`, `next-booking-card.tsx`) keep working without edits.

No issues found.
