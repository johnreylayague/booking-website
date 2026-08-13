# Single-Path Active Page Lookup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the load-all-then-filter page lookup in `requirePageAccess` with a single-row query, and make deactivated pages unreachable through both path-based access gates.

**Architecture:** `data/page-dto.ts` already has a targeted `findPageByPath`, but it lacks the `isActive` filter that `findAllActivePages` applies — so adopting it as-is would let deactivated pages through. Rename it to `findActivePageByPath`, add the filter, then point both gates (`requirePageAccess`, `requireSectionAccess`) at it. The DTO layer stays pure data access; all auth and throwing stays in the services.

**Tech Stack:** Next.js (App Router, server components), Prisma 7.8.0 + MariaDB, TypeScript.

**Spec:** `docs/superpowers/specs/2026-08-03-active-page-lookup-design.md`

## Global Constraints

- **No automated tests.** The user verifies manually. Do not create or modify anything in `tests/`.
- **Do not run the app.** No `npm run dev`, no `npm run build`. The user starts and exercises it themselves. Static checks only: `npx tsc --noEmit` and `npm run lint`.
- **DTO layer stays pure** — `data/page-dto.ts` performs no session check, no permission check, and throws nothing. Auth lives in `services/`.
- **`findAllActivePages` is not removed.** It stays for `getVisiblePagesForUser` (`services/page-service.ts:108`) and `getPageNavByPath` (`:156`).
- **`requirePageAccess` keeps its declared return type** `Promise<PageNavDTO>`. `PageDTO` contains every `PageNavDTO` field, so it satisfies the contract structurally.
- **Prisma:** mixing the non-unique `isActive` into a `findUnique` `where` is valid here — verified against the generated `PageWhereUniqueInput`, which declares `isActive?: Prisma.BoolFilter<"Page"> | boolean` (`prisma/generated/prisma/models/Page.ts:333`). No preview flag, no `findFirst` fallback.
- **Verification per task:** `npx tsc --noEmit` then `npm run lint`. There is no `typecheck` npm script — `package.json` defines only `dev`, `build`, `start`, `lint`, `format`.
- **Always commit with an explicit pathspec** (`git commit -- <files>`). The working tree has unrelated staged and untracked changes from an in-flight auth refactor; a bare `git commit -a` or unscoped `git add` will sweep them in.
- **Out of scope:** the `hasExactPermission` (page gate) vs `hasPermission` (customer gate) divergence. Do not "fix" it.

## File Structure

| File | Responsibility | Change |
| --- | --- | --- |
| `data/page-dto.ts` | Pure Prisma access for the `Page` table | Rename `findPageByPath` → `findActivePageByPath`; add `isActive` filter; fix stale comment at `:137` |
| `services/customer-service.ts` | `requireSectionAccess` gate for customer sections | Follow the rename (import + call site) |
| `services/page-service.ts` | `requirePageAccess` gate + sidebar/RBAC helpers | Swap the load-all + `.find()` for the single-row lookup |
| `app/(protected)/layout.tsx` | Maps gate throws to redirects | Doc-comment accuracy only — no logic change |

**Task ordering rationale:** the rename breaks `services/customer-service.ts` the moment it lands, so Task 1 covers both files and keeps the build green in a single commit. Task 2 is independently reviewable — a reviewer could accept Task 1 and reject Task 2.

---

### Task 1: Rename the DTO and add the `isActive` filter

**Files:**
- Modify: `data/page-dto.ts:92-133` (the `findPageByPath` block) and `:137` (stale comment)
- Modify: `services/customer-service.ts:3` (import) and `:26` (call site)

**Interfaces:**
- Consumes: nothing from earlier tasks.
- Produces: `findActivePageByPath(pathPattern: string): Promise<PageDTO | null>` — exported from `data/page-dto.ts`, `cache()`-wrapped. Returns `null` when no row matches **or** the matched row has `isActive: false`. Task 2 depends on this exact name and signature.

- [ ] **Step 1: Rename the function and add the filter**

In `data/page-dto.ts`, replace the doc comment and opening of the `findPageByPath` block (lines 92-98). Find this:

```ts
/**
 * Look up a single page by exact path pattern.
 */
export const findPageByPath = cache(
  async (pathPattern: string): Promise<PageDTO | null> => {
    const row = await prisma.page.findUnique({
      where: { pathPattern },
```

Replace it with:

```ts
/**
 * Look up a single ACTIVE page by exact path pattern.
 *
 * Returns null when no row matches OR the matched row is deactivated —
 * callers treat both as "no such page" and fail closed. Deactivating a
 * page in the admin Pages tab therefore makes it unreachable by direct URL.
 */
export const findActivePageByPath = cache(
  async (pathPattern: string): Promise<PageDTO | null> => {
    const row = await prisma.page.findUnique({
      // FILTER: `pathPattern` is @unique; `isActive` narrows it so a
      // deactivated page resolves to null. Note the `isActive: true` inside
      // the `select` block below is column selection — same literal, and it
      // is doing an entirely different job.
      where: { pathPattern, isActive: true },
```

Leave the `select` block, the mapping, and the closing of the function exactly as they are.

- [ ] **Step 2: Fix the stale comment reference**

Still in `data/page-dto.ts`, around line 137, find:

```ts
 * For path-based lookup, use `findPageByPath`.
```

Replace with:

```ts
 * For path-based lookup, use `findActivePageByPath`.
```

- [ ] **Step 3: Update the only existing caller**

In `services/customer-service.ts` line 3, find:

```ts
import { findPageByPath } from '@/data/page-dto';
```

Replace with:

```ts
import { findActivePageByPath } from '@/data/page-dto';
```

Then at line 26, find:

```ts
  const page = await findPageByPath(path);
```

Replace with:

```ts
  const page = await findActivePageByPath(path);
```

This gate had the identical hole — it now inherits the fix. Do not change anything else in this file; in particular leave its `hasPermission` call alone.

- [ ] **Step 4: Verify no stale references remain**

Run: `grep -rn "findPageByPath" --include=*.ts --include=*.tsx . | grep -v node_modules`

Expected: **no output.** Any hit is a missed rename — fix it before continuing.

- [ ] **Step 5: Typecheck and lint**

Run: `npx tsc --noEmit`
Expected: no errors. In particular, no error on `where: { pathPattern, isActive: true }` — `PageWhereUniqueInput` accepts `isActive`.

Run: `npm run lint`
Expected: no new errors.

- [ ] **Step 6: Commit**

`--` must come *after* `-m`, or git reads the message as a pathspec and fails. PowerShell needs a here-string for the multi-line message, with the closing `'@` at column 0:

```powershell
git commit -m @'
refactor(page-dto): rename findPageByPath to findActivePageByPath, filter isActive

The lookup returned deactivated rows, so any gate resolving a page by
path would admit a page an admin had switched off. Adding isActive to
the where-clause makes both outcomes null, and the new name states the
filter the way findAllActivePages already does.

requireSectionAccess had the same hole and inherits the fix.
'@ -- data/page-dto.ts services/customer-service.ts
```

---

### Task 2: Point `requirePageAccess` at the single-row lookup

**Files:**
- Modify: `services/page-service.ts:7` (import), `:51-55` (doc comment), `:71-77` (step 2 of the gate)
- Modify: `app/(protected)/layout.tsx:17` (doc-comment accuracy only)

**Interfaces:**
- Consumes: `findActivePageByPath(pathPattern: string): Promise<PageDTO | null>` from Task 1.
- Produces: no signature change. `requirePageAccess(pathname: string): Promise<PageNavDTO>` keeps its exported name, parameter, and declared return type.

- [ ] **Step 1: Add the import**

In `services/page-service.ts` line 7, find:

```ts
import { findAllActivePages, findAllPages } from '@/data/page-dto';
```

Replace with:

```ts
import {
  findActivePageByPath,
  findAllActivePages,
  findAllPages,
} from '@/data/page-dto';
```

`findAllActivePages` and `findAllPages` both stay — they still have callers in this file.

- [ ] **Step 2: Replace the load-all-then-find with the single-row lookup**

In the same file, find these lines inside `requirePageAccess` (lines 71-77):

```ts
  // 2. Page check. `pathPattern` is unique (prisma/schema.prisma:375), so an
  //    exact match returns at most one row.
  const pages = await findAllActivePages();
  const page = pages.find((p) => p.pathPattern === pathname);
  if (!page) {
    throw new NoMatchingPageError(pathname);
  }
```

Replace with:

```ts
  // 2. Page check. Single-row lookup — `pathPattern` is @unique, so loading
  //    every active page to find one was unnecessary. The DTO also filters
  //    `isActive`, so a deactivated page resolves to null and fails closed
  //    through NoMatchingPageError, same as an unknown path.
  const page = await findActivePageByPath(pathname);
  if (!page) {
    throw new NoMatchingPageError(pathname);
  }
```

Leave step 1 (session) and step 3 (permission) untouched.

- [ ] **Step 3: Update the function's doc comment**

Still in `services/page-service.ts`, in the block comment above `requirePageAccess` (around lines 51-55), find:

```ts
 *   2. Page check — exact `pathPattern` match, which is unique
 *      (`prisma/schema.prisma:375`).
```

Replace with:

```ts
 *   2. Page check — exact `pathPattern` match against ACTIVE pages only.
 *      `pathPattern` is unique, so this is a single-row lookup; a missing
 *      row and a deactivated row are both treated as "no such page".
```

- [ ] **Step 4: Keep the layout's doc comment truthful**

In `app/(protected)/layout.tsx` line 17, find:

```
 *   2. finds the Page row for that exact pathname,
```

Replace with:

```
 *   2. finds the ACTIVE Page row for that exact pathname,
```

Comment only — the layout's logic and its error-to-redirect mapping do not change.

- [ ] **Step 5: Confirm the old pattern is gone and the survivors remain**

Run: `grep -n "findAllActivePages\|findActivePageByPath" services/page-service.ts`

Expected: `findActivePageByPath` on the import and once inside `requirePageAccess`; `findAllActivePages` on the import and inside `getVisiblePagesForUser` and `getPageNavByPath`. If `findAllActivePages` no longer appears outside the import, something was over-deleted — restore it.

- [ ] **Step 6: Typecheck and lint**

Run: `npx tsc --noEmit`
Expected: no errors. Notably no error on returning `PageDTO` where `PageNavDTO` is declared — `PageDTO` is a structural superset.

Run: `npm run lint`
Expected: no new errors.

- [ ] **Step 7: Commit**

Same rule as Task 1 — `--` after `-m`. Quote the parenthesised path; PowerShell would otherwise parse `(protected)` as an expression:

```powershell
git commit -m @'
refactor(page-service): resolve the gate's page with a single-row lookup

requirePageAccess loaded every active Page row and filtered in memory to
match one unique pathPattern. It now calls findActivePageByPath, which
also enforces isActive, so a deactivated page fails closed.

findAllActivePages stays for the sidebar helpers.
'@ -- services/page-service.ts "app/(protected)/layout.tsx"
```

---

### Task 3: Hand off for manual verification

**Files:** none — this task changes no code and runs no commands.

**Interfaces:**
- Consumes: the completed Tasks 1 and 2.
- Produces: nothing.

The implementer's work ends after Task 2. **Do not run `npm run dev` or `npm run build`** — the user starts and exercises the app themselves. Static checks (`npx tsc --noEmit`, `npm run lint`) already ran inside Tasks 1 and 2, so report their results and stop.

The checklist below is for the **user** to run at their convenience. Do not perform it, and do not write tests for it.

- [ ] Load an active admin page (e.g. `/admin/rbac`). Expect it to render, with the sidebar still listing the pages you have permission for — this confirms `getVisiblePagesForUser` was not disturbed.
- [ ] In the admin Pages tab, deactivate a page. As a user who **holds** that page's required permission, navigate directly to its path. Expect a redirect to `/forbidden`.

  The permission part matters — with a user who lacks it, `ForbiddenError` produces the same redirect and the check passes without exercising the `isActive` filter at all.
- [ ] Visit a customer section guarded by `requireSectionAccess`; confirm normal access is unaffected. Deactivate its page row and confirm it also redirects to `/forbidden`.
- [ ] Reactivate any page switched off during verification.

---

## Rollback

Both commits are isolated and touch four files total. To undo:

```bash
git revert <task-2-sha> <task-1-sha>
```

Reverting Task 2 alone is safe and restores the load-all behavior. Reverting Task 1 alone is **not** safe while Task 2 is in place — Task 2's call site would lose its function. Revert both, or Task 2 first.
