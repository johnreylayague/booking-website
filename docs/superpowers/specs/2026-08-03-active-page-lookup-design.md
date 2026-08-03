# Single-Path Active Page Lookup for the Access Gate — Design

**Date:** 2026-08-03
**Branch:** `20-auth-add-user-type-admincustomer-role`
**Status:** Approved

---

## 1. Goal

`requirePageAccess` currently loads every active `Page` row and filters in memory to find one match. Replace that with a single-row lookup by path, and close the gap where a deactivated page is still reachable by direct URL.

Two outcomes:

1. The gate queries one row instead of N.
2. `isActive: false` means unreachable, through both gates that resolve a page by path.

---

## 2. Scope

### In scope

- Rename `findPageByPath` → `findActivePageByPath` in `data/page-dto.ts` and add `isActive: true` to its `where` clause.
- Update `requirePageAccess` in `services/page-service.ts` to call it instead of `findAllActivePages()` + `.find()`.
- Update the import and call site in `services/customer-service.ts`.
- Update the stale doc-comment reference at `data/page-dto.ts:137`.
- Add one Playwright regression test for the deactivated-page case.

### Out of scope

- The `hasExactPermission` (page gate) vs `hasPermission` (customer gate) divergence. Real inconsistency, separate decision.
- `findAllActivePages` itself — it stays, unchanged, for `getVisiblePagesForUser` and `getPageNavByPath`.
- Any change to the `Page` schema or to the admin Pages tab.

---

## 3. Current State

`services/page-service.ts:73-74`:

```ts
const pages = await findAllActivePages();
const page = pages.find((p) => p.pathPattern === pathname);
```

`pathPattern` is `@unique` (`prisma/schema.prisma`), so this scan can only ever match one row — the fan-out is unnecessary.

`data/page-dto.ts:95` already provides the targeted lookup, but **without** an `isActive` filter:

```ts
export const findPageByPath = cache(
  async (pathPattern: string): Promise<PageDTO | null> => {
    const row = await prisma.page.findUnique({
      where: { pathPattern },
      select: { /* … */ },
    });
```

Swapping it in as-is would therefore be a security regression: a page an admin deactivated would stop throwing `NoMatchingPageError` and become reachable. That is why the filter is part of this change, not a follow-up.

### Deactivation is a live feature

Not dead config. The admin Pages form manages `isActive` (`app/(protected)/admin/pages/_components/page-form-dialog.tsx:102`, submitted at `:144` and `:160`) and the column renders in `pages-tab.tsx:98`. "Inactive ⇒ unreachable" is the intended semantic.

---

## 4. Data Layer — `data/page-dto.ts`

Rename to `findActivePageByPath`, matching the existing `findAllActivePages` convention so the name states the filter.

```ts
/**
 * Look up a single ACTIVE page by exact path pattern.
 * Returns null when no row matches OR the row is deactivated —
 * callers treat both as "no such page" and fail closed.
 */
export const findActivePageByPath = cache(
  async (pathPattern: string): Promise<PageDTO | null> => {
    const row = await prisma.page.findUnique({
      // `isActive` here is a FILTER (deactivated pages are unreachable).
      // The `isActive: true` inside `select` below is column selection —
      // same literal, different job.
      where: { pathPattern, isActive: true },
      select: { /* unchanged */ },
    });
```

Remains `cache()`-wrapped, returns `PageDTO | null`, stays pure data access — no session check, no permission check, no throws.

### Prisma compatibility

Project is on `@prisma/client` 7.8.0. Mixing a non-unique field into a `findUnique` `where` (`extendedWhereUnique`) has been GA since Prisma 5, so no preview flag is needed. Verify it typechecks during implementation; `findFirst` is the drop-in fallback if it does not.

---

## 5. Service Layer — `services/page-service.ts`

Step 2 of `requirePageAccess` becomes:

```ts
// 2. Page check. `pathPattern` is unique, and the DTO filters on
//    `isActive`, so a deactivated page resolves to null and fails closed.
const page = await findActivePageByPath(pathname);
if (!page) {
  throw new NoMatchingPageError(pathname);
}
```

Steps 1 (session) and 3 (permission) are untouched.

The declared return type stays `Promise<PageNavDTO>`. `PageDTO` contains every `PageNavDTO` field, so it satisfies the contract structurally; the extra fields are invisible to consumers, and the sole caller discards the value anyway.

`findAllActivePages` remains imported in this module — it is still called by `getVisiblePagesForUser` (at line 108) and `getPageNavByPath` (at line 156).

---

## 6. Ripple — `services/customer-service.ts`

`requireSectionAccess` (line 26) is the only other caller. It follows the rename and inherits the `isActive` fix — it has the identical hole today, so this closes both gates in one change. No other behavior changes.

### Callers confirmed unaffected

- Admin Pages tab reads via `findAllPages` (unfiltered) — listing and editing deactivated pages still works.
- `findPageById` is untouched.

---

## 7. Data Flow

```
[Request /admin/rbac]
  └─ proxy.ts sets x-pathname
       └─ app/(protected)/layout.tsx:46 → requirePageAccess(pathname)
            ├─ getSessionUserDTO()                → null      → UnauthorizedError
            ├─ findActivePageByPath(pathname)     ← 1 row, was N rows
            │    └─ null (missing OR inactive)    → NoMatchingPageError
            └─ hasExactPermission(perms, key)     → false     → ForbiddenError
                 └─ layout maps throw → redirect
```

---

## 8. Error Handling

Unchanged. The same three typed errors from `lib/errors.ts`, mapped to redirects by `app/(protected)/layout.tsx:48-58`:

| Condition                       | Error                 | Redirect                    |
| ------------------------------- | --------------------- | --------------------------- |
| No session                      | `UnauthorizedError`   | per-prefix login + callback |
| No row, **or row is inactive**  | `NoMatchingPageError` | `/forbidden`                |
| Missing permission              | `ForbiddenError`      | `/forbidden`                |

A deactivated page routes through the existing `NoMatchingPageError` branch. No new branch, no new error class — the fail-closed default already covers it.

---

## 9. Performance Tradeoff — Accepted

`findAllActivePages` is `cache()`-wrapped per request and `app/(protected)/admin/layout.tsx:15` calls `getVisiblePagesForUser`, which uses it, in the same render pass.

- `/admin/**` — the all-pages query still runs for the sidebar, so this adds one query.
- `/staff/**`, `/customer/**` — no sidebar consumer, so this saves the all-pages scan.

Accepted: the admin cost is one cached, indexed single-row lookup, and correctness (`isActive` enforcement) is the actual driver here, not query count.

---

## 10. Testing

No existing test in `tests/` covers `requirePageAccess` directly.

Add one Playwright regression case for the behavior this change closes:

1. As an admin, deactivate a page via the Pages tab.
2. As a user who **holds** that page's required permission, navigate to its path.
3. Assert redirect to `/forbidden`.

Step 2 matters — the user must have the permission, otherwise `ForbiddenError` would produce the same redirect and the test would pass without exercising the `isActive` filter at all.

---

## 11. Files Touched

| File                            | Change                                          |
| ------------------------------- | ----------------------------------------------- |
| `data/page-dto.ts`              | Rename + `isActive` filter + comments (95, 137) |
| `services/page-service.ts`      | `requirePageAccess` step 2 (73-77)              |
| `services/customer-service.ts`  | Import + call site (3, 26)                      |
| `tests/`                        | New deactivated-page regression spec            |
