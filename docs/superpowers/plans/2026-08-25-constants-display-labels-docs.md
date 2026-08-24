# Constants Folder — Document Display Labels as a Valid Use Case

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the docs explicit that display-label mappings (e.g. `BookingStatus → "No-show"`) belong in `constants/<domain>.ts`, alongside the existing examples (permissions, route paths, icons, timezones).

**Architecture:** Doc-only change. Three files in `docs/` get a one-line tweak — `folder-structure.md` and `codebase-overview.md` add "display labels" to the `constants/` description, and `component-conventions.md` §1 gains an enum→label mapping example alongside the existing `COURT_CARD_FALLBACK_IMAGE` example. No code changes, no test changes, no schema changes.

**Tech Stack:** Markdown.

**Spec:** `tmp/todo/notes.md` — user feedback from 2026-08-25: when status-label extraction to `constants/booking.ts` was reviewed, the existing docs only mentioned "permissions, route paths, icons, timezones" — display labels weren't called out, so the reviewer couldn't tell from docs alone whether they belonged there.

## Global Constraints

- Doc changes follow the project's existing markdown style: short, direct sentences, no marketing prose.
- The `constants/` folder purpose line appears verbatim in two files (`folder-structure.md:13` and `codebase-overview.md:77`). Update both — keep them in sync.
- `component-conventions.md` §1 already has the rule. Add a new ❌/✅ pair (or extend the existing ✅) covering enum→label mappings. Don't replace the existing example — `COURT_CARD_FALLBACK_IMAGE` is still the canonical single-literal case.
- Brace/quote style: match surrounding lines exactly (Markdown doesn't have braces; respect existing punctuation and capitalization).
- One commit at the end — atomic doc update.

---

## File Structure

| File                                  | Change | Responsibility                                                                 |
| ------------------------------------- | ------ | ------------------------------------------------------------------------------ |
| `docs/workflow/folder-structure.md`   | Modify | Add "display labels" to the `constants/` purpose line.                         |
| `docs/workflow/codebase-overview.md`  | Modify | Add "display labels" to the constants/ mention in the DTO/constants paragraph. |
| `docs/notes/component-conventions.md` | Modify | Add enum→label mapping example to §1 "Extract Hardcoded Literals".             |
| _(no new files)_                      | —      | No new docs.                                                                   |

Single commit. Doc-only changes don't justify multi-commit splits.

---

## Task 1: Update the three docs

**Files:**

- Modify: `docs/workflow/folder-structure.md:13`
- Modify: `docs/workflow/codebase-overview.md:77`
- Modify: `docs/notes/component-conventions.md:9-35` (the §1 block)

**Interfaces:**

- Consumes: existing wording of the three lines being edited (read them first).
- Produces: each line lists "display labels" alongside the existing examples. The component-conventions example uses a real enum→label shape (e.g. `BookingStatus → "No-show"`).

- [ ] **Step 1: Read the three target files**

Run:

```bash
git show HEAD:docs/workflow/folder-structure.md | head -20
git show HEAD:docs/workflow/codebase-overview.md | sed -n '70,85p'
git show HEAD:docs/notes/component-conventions.md | sed -n '1,40p'
```

Verify the line numbers and exact wording before editing. The line numbers above (13, 77, 9-35) are the current state — confirm against HEAD.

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

Open `docs/notes/component-conventions.md`. After the existing ✅ example (lines 26-35 in current HEAD), insert a second ✅ block that covers enum→label mappings. The insertion goes between the existing ✅ block and the paragraph that starts with "The name should describe intent…".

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

- Spec point 1 — "`constants/` description in workflow docs should mention display labels": covered by Task 1 Steps 2 and 3.
- Spec point 2 — "rule in component-conventions.md should cover enum→label mappings": covered by Task 1 Step 4.

No spec gaps.

**2. Placeholder scan:** No "TBD", "TODO", "implement later". Every code block is the final content. The `BookingStatus` example in Step 4 mirrors the actual `constants/booking.ts` shape (after the planned extraction lands) so it's not hypothetical.

**3. Type / consistency:**

- `BookingStatus` is imported from `@/prisma/generated/prisma/enums` — same import path used in `app/(protected)/customer/bookings/_components/booking-card.tsx:8` and `services/customer-booking-service.ts` consumers.
- `Record<BookingStatus, string>` matches the planned shape for `BOOKING_STATUS_LABELS` in `constants/booking.ts`.
- The two `constants/` mentions in `folder-structure.md` and `codebase-overview.md` use the same word list (permissions, route paths, icons, timezones, display labels). Any drift between them is a doc bug — Step 6 catches it.

No issues found.
