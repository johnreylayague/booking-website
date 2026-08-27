# Cashier Layout Discriminated Union Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convert `app/(protected)/cashier/layout.tsx` to use a single service function that returns a discriminated union (`getCustomerBookingsPageData`-style), so `user` and `pages` come back as a guaranteed non-null pair and the `CashierSidebar` props can be required.

**Architecture:** Add `getCashierLayoutData()` to `services/page-service.ts`. It calls `requirePermission(PERMISSIONS.CASHIER_ACCESS)`, returns `{ user, pages }` on `SUCCESS`, otherwise returns the typed failure branch. The cashier layout does one call, narrows on `result.type`, and passes non-null values to the sidebar. `CashierSidebar`'s `pages`, `userName`, `userEmail` props drop the `?`.

**Tech Stack:** Next.js 16 App Router, TypeScript, Prisma. No new dependencies.

**Spec:** This file (no separate design doc — the spec is the conversation trail and this plan).

---

## Context — Why this change

Current `app/(protected)/cashier/layout.tsx:19-23`:

```ts
const user = await getSessionUserDTO();
const cashierPages = await getSidebarPagesForUserByPermission(
  user?.id,
  PERMISSIONS.PAGES_CASHIER_NAMESPACE
);
```

`getSessionUserDTO()` returns `SessionUserDTO | null`. Layout spreads `user?.id`, `user?.name`, `user?.email` — defensive optional chaining. `CashierSidebar` declares all three props as optional (`?`) because of this.

The shared `ProtectedLayout` (`app/(protected)/layout.tsx:39-74`) already calls `requirePageAccess(pathname)` and redirects on failure, so by the time cashier layout runs, the user IS authenticated. But TS doesn't know that — and the optional chaining propagates into the sidebar's prop types.

`getCustomerBookingsPageData` (`services/customer-booking-service.ts:26-54`) is the in-repo template: one function, one discriminated-union result, success branch carries a guaranteed non-null typed payload. We mirror that for the cashier layout.

---

## File Structure

| File                                                      | Role                  | Change                                                        |
| --------------------------------------------------------- | --------------------- | ------------------------------------------------------------- |
| `services/page-service.ts`                                | Auth + business rules | **Add** `getCashierLayoutData()` and `GetCashierLayoutResult` |
| `app/(protected)/cashier/layout.tsx`                      | Render chrome         | **Switch** to new service; narrow on `result.type`            |
| `app/(protected)/cashier/_components/cashier-sidebar.tsx` | Sidebar UI            | **Drop `?`** from `pages`, `userName`, `userEmail` props      |

No new files. No new dependencies.

---

## Global Constraints

- **No new test framework.** Verify with `npm run lint` + `npm run build` + manual dev-server smoke. (No Playwright — per repo convention.)
- **DRY:** Reuse `requirePermission` and `getSidebarPagesForUserByPermission` — no new helpers.
- **YAGNI:** Don't add caching, batching, or extra fields to the result. The data shape is `{ user, pages }`.
- **Naming:** Function is `getCashierLayoutData`. Result type is `GetCashierLayoutResult`. Matches `getCustomerBookingsPageData`/`GetCustomerBookingsPageResult`.
- **Back-compat:** Don't touch admin/staff layouts in this plan (out of scope — same pattern can be applied later in a follow-up plan).
- **Discriminated union shape:** Same per-branch types as `requirePageAccess` / `getCustomerBookingsPageData`: `SuccessResult<CashierLayoutData> | UnauthorizedResult | ForbiddenResult | UnexpectedResult`. No `NO_MATCHING_PAGE` branch (layout doesn't probe a specific pathname).
- **Defense-in-depth redirect:** The shared `ProtectedLayout` already redirects unauth/forbidden. The cashier layout's non-`SUCCESS` branch maps to a `redirect()` so the layout is self-sufficient if invoked outside the protected wrapper.

---

## Task 1: Add `getCashierLayoutData` to page-service

**Files:**

- Modify: `services/page-service.ts` (append after the existing `getSidebarPagesForUserByPermission`, before the next section divider)

**Interfaces:**

- Consumes: `requirePermission`, `getSidebarPagesForUserByPermission`, `SessionUserDTO`, `PageNavDTO`
- Produces:
  - `export type CashierLayoutData = { user: SessionUserDTO; pages: PageNavDTO[] }`
  - `export type GetCashierLayoutResult = SuccessResult<CashierLayoutData> | UnauthorizedResult | ForbiddenResult | UnexpectedResult`
  - `export async function getCashierLayoutData(): Promise<GetCashierLayoutResult>`

- [ ] **Step 1: Locate the insertion point**

Open `services/page-service.ts`. Find the closing `}` of `getSidebarPagesForUserByPermission` (around line 214, ends with `});`). The new code goes immediately after, before the next section divider comment (`// Admin: full list of pages...` around line 219).

- [ ] **Step 2: Add the result type, data type, and function**

Insert this block:

```ts
// ─────────────────────────────────────────────────────────────────────────────
// Cashier layout
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Payload returned by `getCashierLayoutData` on `SUCCESS`. Used by the cashier
 * layout to render chrome (sidebar) — both fields are guaranteed non-null at
 * the type level after the caller narrows on `result.type === SUCCESS`.
 */
export type CashierLayoutData = {
  user: SessionUserDTO;
  pages: PageNavDTO[];
};

/**
 * Discriminated union returned by `getCashierLayoutData`. Mirrors the shape of
 * `getCustomerBookingsPageData` / `requirePageAccess` so layouts can branch
 * uniformly on `result.type`.
 * - `SUCCESS`:      session valid, `cashier.access` granted, pages fetched.
 * - `UNAUTHORIZED`: no session.
 * - `FORBIDDEN`:    session valid but lacks `cashier.access`.
 * - `UNEXPECTED`:   unhandled error during lookup.
 *
 * Branch contract for the cashier layout:
 *   - `SUCCESS`            → render sidebar with `data.user` + `data.pages`.
 *   - any other            → redirect (defense-in-depth — the shared
 *                            `ProtectedLayout` should have already redirected
 *                            before reaching this point).
 */
export type GetCashierLayoutResult =
  | SuccessResult<CashierLayoutData>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

/**
 * Cashier chrome data fetch. Single call replaces the layout's previous
 * `getSessionUserDTO()` + `getSidebarPagesForUserByPermission()` pair.
 *
 * Check order:
 *   1. Permission check via `requirePermission(CASHIER_ACCESS)`.
 *      `requirePermission` already encapsulates session + permission lookup
 *      and returns the typed failure branch if either fails.
 *   2. On `SUCCESS`, fetch the cashier sidebar pages using the same
 *      permission-namespace-scoped helper the layout already calls
 *      (`getSidebarPagesForUserByPermission` with `'pages.cashier.'`).
 *
 * Returns the typed payload — caller narrows on `result.type`.
 */
export async function getCashierLayoutData(): Promise<GetCashierLayoutResult> {
  const perm = await requirePermission(PERMISSIONS.CASHIER_ACCESS);
  if (perm.type !== ActionResult.SUCCESS) return perm;
  const user = perm.data;

  try {
    const pages = await getSidebarPagesForUserByPermission(
      user.id,
      PERMISSIONS.PAGES_CASHIER_NAMESPACE
    );

    return {
      type: ActionResult.SUCCESS,
      data: { user, pages },
      message: 'Authorized.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}
```

- [ ] **Step 3: Verify the imports are already present**

Confirm `services/page-service.ts` already imports:

- `requirePermission` and `RequirePermissionResult` (line 7-11)
- `getSidebarPagesForUserByPermission` (already defined in this file)
- `SessionUserDTO` (line 3)
- `PageNavDTO` (line 23)
- `PERMISSIONS` (line 26)
- `ActionResult`, `SuccessResult`, `UnauthorizedResult`, `ForbiddenResult`, `UnexpectedResult` (lines 28-35)

All should be present. If any are missing, add them to the existing import block.

- [ ] **Step 4: Verify with lint**

Run: `npm run lint`
Expected: PASS — no new errors (pure addition).

- [ ] **Step 5: Verify with type-check**

Run: `npm run build`
Expected: PASS — type-check phase succeeds (build will continue to its other steps).

- [ ] **Step 6: Commit**

```bash
git add services/page-service.ts
git commit -m "feat(services): add getCashierLayoutData for cashier chrome"
```

---

## Task 2: Switch cashier layout to the new service

**Files:**

- Modify: `app/(protected)/cashier/layout.tsx` (replace the whole file body)

**Interfaces:**

- Consumes: `getCashierLayoutData` (from Task 1), `CashierSidebar` (existing)
- Produces: layout calls one function, narrows on `result.type`, passes non-null values to sidebar

- [ ] **Step 1: Replace the imports**

Replace the existing imports:

```ts
import { CashierSidebar } from '@/app/(protected)/cashier/_components/cashier-sidebar';
import { PERMISSIONS } from '@/constants/permissions';
import { getSessionUserDTO } from '@/services/page-service';
import { getSidebarPagesForUserByPermission } from '@/services/page-service';
```

with:

```ts
import { redirect } from 'next/navigation';

import { CashierSidebar } from '@/app/(protected)/cashier/_components/cashier-sidebar';
import { ActionResult } from '@/utils/action-result';
import { getCashierLayoutData } from '@/services/page-service';
```

(Drop `PERMISSIONS` — no longer referenced from the layout. Drop `getSessionUserDTO` and `getSidebarPagesForUserByPermission` — replaced by `getCashierLayoutData`.)

- [ ] **Step 2: Replace the layout body**

Replace the entire function body (everything after `}: {`) with:

```ts
export default async function CashierLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const result = await getCashierLayoutData();

  // Defense-in-depth: the shared ProtectedLayout already redirects
  // unauth/forbidden requests before reaching this layout. Any non-SUCCESS
  // branch here means an invariant broke — bounce to /forbidden rather than
  // render with missing data.
  if (result.type !== ActionResult.SUCCESS) {
    redirect('/forbidden');
  }

  const { user, pages } = result.data;

  return (
    <div className="flex min-h-screen">
      <CashierSidebar
        pages={pages}
        userName={user.name}
        userEmail={user.email}
      />
      <div className="flex-1 p-8 overflow-auto">{children}</div>
    </div>
  );
}
```

- [ ] **Step 3: Verify with lint**

Run: `npm run lint`
Expected: PASS.

- [ ] **Step 4: Verify with build**

Run: `npm run build`
Expected: PASS — `CashierSidebar`'s `pages`, `userName`, `userEmail` props still accept the values (still typed as optional for now — Task 3 tightens them).

- [ ] **Step 5: Commit**

```bash
git add app/\(protected\)/cashier/layout.tsx
git commit -m "refactor(cashier): consume getCashierLayoutData via discriminated union"
```

---

## Task 3: Make `CashierSidebar` props required

**Files:**

- Modify: `app/(protected)/cashier/_components/cashier-sidebar.tsx:12-31`

**Interfaces:**

- Consumes: `CashierSidebarProps` (in-file)
- Produces: `pages`, `userName`, `userEmail` are required (no `?`); the component body drops `?? []` and `||` fallbacks where they exist only because of optionality.

- [ ] **Step 1: Update the `CashierSidebarProps` interface**

Replace:

```ts
interface CashierSidebarProps {
  /**
   * Server-computed list of cashier pages with display labels and icon keys.
   * Used to render links, labels, and resolve icons from the database
   * (Page table).
   */
  pages?: Array<{
    pathPattern: string;
    displayName: string;
    icon: string | null;
  }>;
  /**
   * Display name of the currently logged-in user. Shown in the sidebar footer.
   */
  userName?: string;
  /**
   * Email of the currently logged-in user. Shown as muted secondary text.
   */
  userEmail?: string;
}
```

with:

```ts
interface CashierSidebarProps {
  /**
   * Server-computed list of cashier pages with display labels and icon keys.
   * Always passed by the parent layout (after the discriminated-union narrow);
   * never undefined at the type level.
   */
  pages: Array<{
    pathPattern: string;
    displayName: string;
    icon: string | null;
  }>;
  /**
   * Display name of the currently logged-in user. Shown in the sidebar footer.
   */
  userName: string;
  /**
   * Email of the currently logged-in user. Shown as muted secondary text.
   */
  userEmail: string;
}
```

- [ ] **Step 2: Tighten the component body where optionality leaked in**

In the same file, replace:

```ts
const entries = (pages ?? []).map((p) => ({
  href: p.pathPattern,
  label: p.displayName,
  Icon: getPageIcon(p.icon),
}));
```

with:

```ts
const entries = pages.map((p) => ({
  href: p.pathPattern,
  label: p.displayName,
  Icon: getPageIcon(p.icon),
}));
```

Also replace the footer guard:

```ts
{(userName || userEmail) && (
```

Keep as-is. `userName || userEmail` is still meaningful (the component renders an empty `<div>` if BOTH are empty strings, which is the desired UX). Don't touch it.

- [ ] **Step 3: Verify with lint**

Run: `npm run lint`
Expected: PASS.

- [ ] **Step 4: Verify with build**

Run: `npm run build`
Expected: PASS — TypeScript now enforces that any caller passes all three props. The cashier layout (Task 2) does.

- [ ] **Step 5: Manual smoke test**

1. Run `npm run dev`.
2. Log in as a cashier user.
3. Navigate to `/cashier/dashboard`. Sidebar should render with the user's name + email + the four cashier pages.
4. Navigate to `/cashier/pos`. Sidebar identical.
5. Open browser devtools → check console for prop-related React warnings. Expected: none.

- [ ] **Step 6: Commit**

```bash
git add app/\(protected\)/cashier/_components/cashier-sidebar.tsx
git commit -m "refactor(cashier): require sidebar pages and user props"
```

---

## Self-Review

**1. Spec coverage:**

- Single function call replacing `getSessionUserDTO` + `getSidebarPagesForUserByPermission` → Task 1 ✓
- Discriminated-union shape mirroring `getCustomerBookingsPageData` → Task 1 ✓
- `if (result.type !== SUCCESS)` branch in layout → Task 2 ✓
- Sidebar props become non-nullable → Task 3 ✓
- Layout passes non-null values → Task 2 ✓

**2. Placeholder scan:**

- No "TBD" / "TODO" / "implement later" — checked.
- No "add appropriate error handling" — `try/catch` is explicit, redirect target is explicit.
- No "similar to Task N" — each task has its own code blocks.
- Code blocks present for every code step — checked.

**3. Type consistency:**

- `CashierLayoutData = { user: SessionUserDTO; pages: PageNavDTO[] }` — used identically in Task 1's `SuccessResult<CashierLayoutData>` and Task 2's `const { user, pages } = result.data`.
- `GetCashierLayoutResult` — defined once in Task 1, consumed once in Task 2.
- `getCashierLayoutData()` — signature matches between Task 1 (export) and Task 2 (call site).
- `CashierSidebar` prop names (`pages`, `userName`, `userEmail`) — match between Task 2 (caller) and Task 3 (interface).
- `PERMISSIONS.CASHIER_ACCESS` — same constant used in Task 1 that the existing code already references (verified at `constants/permissions.ts:54`).
- `PERMISSIONS.PAGES_CASHIER_NAMESPACE` — same constant used in Task 1 that the existing layout already references (verified at `constants/permissions.ts:81`).

---

## Follow-up (out of scope here)

These are intentionally NOT in this plan. File separate plans if/when needed:

- Apply the same discriminated-union pattern to `app/(protected)/admin/layout.tsx` and `app/(protected)/staff/layout.tsx` — each would gain a `getAdminLayoutData` / `getStaffLayoutData` service, and the admin/staff sidebars would drop their optional `?` props.
- Tighten `StaffSidebar` / `AdminSidebar` prop types to match the new cashier shape.
- Decide whether to keep the `CashierSidebar` footer guard `(userName || userEmail)` or remove it once required props guarantee both are non-empty strings.
