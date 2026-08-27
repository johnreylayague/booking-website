# Extract Brand and Nav Label Constants Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extract two repeated display strings — `'CourtAccess'` (5 call sites) and `'Back to Site'` (3 call sites) — into named constants under `constants/`, so future label/brand changes happen in one place.

**Architecture:** Two new constant files (`constants/brand.ts`, `constants/nav.ts`) hold the values. Each existing call site imports the constant instead of inlining the literal. No behavior changes — pure refactor.

**Tech Stack:** TypeScript, Next.js 16 App Router, React 19, lucide-react.

**Spec:** `docs/notes/component-conventions.md` §1 ("Extract Hardcoded Literals to `constants/<domain>.ts`"). Plan also references the crosscheck report in this conversation.

## Global Constraints

- These constants files must follow the existing `constants/` style: top-level named exports, no default export, brief JSDoc explaining intent (see `constants/routes-paths.ts` for the model).
- No new dependencies. Pure TypeScript literal exports.
- Existing call sites must keep the same visible UI text — the constant's value equals the literal it replaces.
- No new tests required: these constants are pure data with no behavior. Verification is the post-edit typecheck plus a visual check that the rendered UI text is unchanged.
- Working tree is `D:\Github\booking-website\.claude\worktrees\refactor-customer`. All `git` commands run there.

---

## File Structure

| File                                                         | Action | Responsibility                                                                                      |
| ------------------------------------------------------------ | ------ | --------------------------------------------------------------------------------------------------- |
| `constants/brand.ts`                                         | Create | Single `BRAND_NAME` export.                                                                         |
| `constants/nav.ts`                                           | Create | `NAV_LABELS` object with `BACK_TO_SITE` (and any future nav labels).                                |
| `app/(protected)/cashier/_components/cashier-sidebar.tsx`    | Modify | Import `BRAND_NAME`; use in `<span>`. Import `NAV_LABELS.BACK_TO_SITE`; use in "Back to Site" link. |
| `app/(protected)/admin/_components/admin-sidebar.tsx`        | Modify | Same imports as cashier.                                                                            |
| `app/(protected)/staff/_components/staff-sidebar.tsx`        | Modify | Same imports as cashier.                                                                            |
| `app/(protected)/cashier/pos/_components/cashier-header.tsx` | Modify | Import `BRAND_NAME`; use in `<span>`.                                                               |
| `components/shared/guest-navbar.tsx`                         | Modify | Import `BRAND_NAME`; use in `<span>`.                                                               |
| `components/shared/authed-navbar.tsx`                        | Modify | Import `BRAND_NAME`; use in `<span>`.                                                               |

`app/layout.tsx:29` uses `'CourtAccess - Book Sports Courts Online'` inside `metadata.title` — this is a metadata string, not a brand display, and is **out of scope** for this plan. `data/revenue-export.ts:73` uses `'CourtAccess Cashier'` as an Excel file creator field — different value, also out of scope.

---

### Task 1: Add `BRAND_NAME` constant

**Files:**

- Create: `constants/brand.ts`

**Interfaces:**

- Consumes: nothing (leaf constant).
- Produces: `export const BRAND_NAME: 'CourtAccess'`. Other tasks import this name.

- [ ] **Step 1: Create the constant file**

Write `constants/brand.ts`:

```ts
/**
 * Display name of the application shown in chrome (sidebar headers,
 * navbars, cashier POS header). Single source of truth — change here
 * to rebrand everywhere.
 *
 * Out of scope: metadata strings in `app/layout.tsx` (use the full
 * "Brand - Tagline" form there) and per-surface strings like the
 * Excel creator field in `data/revenue-export.ts`.
 */
export const BRAND_NAME = 'CourtAccess';
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: no new errors.

- [ ] **Step 3: Commit**

```bash
git add constants/brand.ts
git commit -m "feat(constants): add BRAND_NAME"
```

---

### Task 2: Replace `'CourtAccess'` literals with `BRAND_NAME`

**Files:**

- Modify: `app/(protected)/cashier/_components/cashier-sidebar.tsx:1-10` (add import) and `:49` (use constant)
- Modify: `app/(protected)/admin/_components/admin-sidebar.tsx:1-10` (add import) and `:50` (use constant)
- Modify: `app/(protected)/staff/_components/staff-sidebar.tsx:1-10` (add import) and `:50` (use constant)
- Modify: `app/(protected)/cashier/pos/_components/cashier-header.tsx:1-10` (add import) and `:30` (use constant)
- Modify: `components/shared/guest-navbar.tsx:1-15` (add import) and `:16` (use constant)
- Modify: `components/shared/authed-navbar.tsx:1-15` (add import) and `:31` (use constant)

**Interfaces:**

- Consumes: `BRAND_NAME` from `constants/brand.ts` (Task 1).
- Produces: each of the six files imports and renders `BRAND_NAME` instead of the literal `'CourtAccess'`.

- [ ] **Step 1: Update `cashier-sidebar.tsx`**

Add the import alongside the existing `@/lib/utils` import in `cashier-sidebar.tsx`:

```ts
import { BRAND_NAME } from '@/constants/brand';
```

Change line 49 from:

```tsx
<span className="text-xl font-semibold">CourtAccess</span>
```

to:

```tsx
<span className="text-xl font-semibold">{BRAND_NAME}</span>
```

- [ ] **Step 2: Update `admin-sidebar.tsx`**

Same import addition. Change line 50 from:

```tsx
<span className="text-xl font-semibold">CourtAccess</span>
```

to:

```tsx
<span className="text-xl font-semibold">{BRAND_NAME}</span>
```

- [ ] **Step 3: Update `staff-sidebar.tsx`**

Same import addition. Change line 50 from:

```tsx
<span className="text-xl font-semibold">CourtAccess</span>
```

to:

```tsx
<span className="text-xl font-semibold">{BRAND_NAME}</span>
```

- [ ] **Step 4: Update `cashier-header.tsx`**

Add the import at the top. Change line 30 from:

```tsx
<span className="font-heading text-lg font-semibold">CourtAccess</span>
```

to:

```tsx
<span className="font-heading text-lg font-semibold">{BRAND_NAME}</span>
```

- [ ] **Step 5: Update `guest-navbar.tsx`**

Add the import at the top. Change line 16 from:

```tsx
CourtAccess;
```

to:

```tsx
{
  BRAND_NAME;
}
```

Preserve any wrapping `<Link>`, `<span>`, or className that exists around the literal at this line — only the inner text node changes.

- [ ] **Step 6: Update `authed-navbar.tsx`**

Add the import at the top. Change line 31 from:

```tsx
CourtAccess;
```

to:

```tsx
{
  BRAND_NAME;
}
```

Preserve any wrapping element/className — only the inner text node changes.

- [ ] **Step 7: Verify no `CourtAccess` literal remains in scope**

Run: `grep -rn "'CourtAccess'" app/ components/`
Expected: no output (the only remaining `'CourtAccess'` strings live in `app/layout.tsx` and `data/revenue-export.ts`, both out of scope).

Run: `grep -rn "\"CourtAccess\"" app/ components/`
Expected: no output.

- [ ] **Step 8: Verify typecheck**

Run: `npx tsc --noEmit`
Expected: no new errors.

- [ ] **Step 9: Commit**

```bash
git add app/\(protected\)/cashier/_components/cashier-sidebar.tsx \
        app/\(protected\)/admin/_components/admin-sidebar.tsx \
        app/\(protected\)/staff/_components/staff-sidebar.tsx \
        app/\(protected\)/cashier/pos/_components/cashier-header.tsx \
        components/shared/guest-navbar.tsx \
        components/shared/authed-navbar.tsx
git commit -m "refactor(chrome): use BRAND_NAME constant for CourtAccess display"
```

---

### Task 3: Add `NAV_LABELS.BACK_TO_SITE` constant

**Files:**

- Create: `constants/nav.ts`

**Interfaces:**

- Consumes: nothing (leaf constant).
- Produces: `export const NAV_LABELS: { BACK_TO_SITE: 'Back to Site' }`. Other tasks import this name.

- [ ] **Step 1: Create the constant file**

Write `constants/nav.ts`:

```ts
/**
 * Display labels for shared navigation links. Object form (vs flat
 * constants) leaves room for future nav labels — `NAV_LABELS.HOME`,
 * `NAV_LABELS.SETTINGS`, etc. — without renaming every call site.
 *
 * If a label is needed in only one place and never repeated, prefer
 * keeping the literal at the call site per
 * `docs/notes/component-conventions.md` §1.
 */
export const NAV_LABELS = {
  BACK_TO_SITE: 'Back to Site',
} as const;
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: no new errors.

- [ ] **Step 3: Commit**

```bash
git add constants/nav.ts
git commit -m "feat(constants): add NAV_LABELS.BACK_TO_SITE"
```

---

### Task 4: Replace `'Back to Site'` literals with `NAV_LABELS.BACK_TO_SITE`

**Files:**

- Modify: `app/(protected)/cashier/_components/cashier-sidebar.tsx:1-10` (add import) and `:99` (use constant)
- Modify: `app/(protected)/admin/_components/admin-sidebar.tsx:1-10` (add import) and `:100` (use constant)
- Modify: `app/(protected)/staff/_components/staff-sidebar.tsx:1-10` (add import) and `:100` (use constant)

**Interfaces:**

- Consumes: `NAV_LABELS` from `constants/nav.ts` (Task 3).
- Produces: each of the three sidebars imports and renders `NAV_LABELS.BACK_TO_SITE` instead of the literal `'Back to Site'`.

- [ ] **Step 1: Update `cashier-sidebar.tsx`**

Add the import alongside the existing `@/constants/brand` import:

```ts
import { NAV_LABELS } from '@/constants/nav';
```

Change line 99 (the text node inside the "Back to Site" `<Link>`) from:

```tsx
          Back to Site
```

to:

```tsx
{
  NAV_LABELS.BACK_TO_SITE;
}
```

- [ ] **Step 2: Update `admin-sidebar.tsx`**

Same import addition. Change line 100 (same pattern) from:

```tsx
          Back to Site
```

to:

```tsx
{
  NAV_LABELS.BACK_TO_SITE;
}
```

- [ ] **Step 3: Update `staff-sidebar.tsx`**

Same import addition. Change line 100 (same pattern) from:

```tsx
          Back to Site
```

to:

```tsx
{
  NAV_LABELS.BACK_TO_SITE;
}
```

- [ ] **Step 4: Verify no `'Back to Site'` literal remains in scope**

Run: `grep -rn "'Back to Site'" app/ components/`
Expected: no output.

Run: `grep -rn '"Back to Site"' app/ components/`
Expected: no output.

- [ ] **Step 5: Verify typecheck**

Run: `npx tsc --noEmit`
Expected: no new errors.

- [ ] **Step 6: Commit**

```bash
git add app/\(protected\)/cashier/_components/cashier-sidebar.tsx \
        app/\(protected\)/admin/_components/admin-sidebar.tsx \
        app/\(protected\)/staff/_components/staff-sidebar.tsx
git commit -m "refactor(sidebars): use NAV_LABELS.BACK_TO_SITE for Back to Site link"
```

---

## Self-Review

**1. Spec coverage:**

- ✅ `docs/notes/component-conventions.md` §1 — extract repeated literals to `constants/`. Both `'CourtAccess'` (5x) and `'Back to Site'` (3x) covered.
- ✅ Out-of-scope strings (metadata, Excel creator) explicitly excluded.

**2. Placeholder scan:**

- No "TBD", "TODO", "implement later".
- No "similar to Task N" — every step shows the exact diff.
- No vague "add appropriate error handling" — no error handling needed for pure literal constants.
- No orphan test code — pure data constants don't need tests.

**3. Type consistency:**

- `BRAND_NAME` (Task 1) is referenced identically in Task 2 steps.
- `NAV_LABELS.BACK_TO_SITE` (Task 3) is referenced identically in Task 4 steps.
- File paths and line numbers match the verified state from the crosscheck.
