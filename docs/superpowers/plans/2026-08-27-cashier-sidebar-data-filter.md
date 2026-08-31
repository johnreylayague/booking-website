# Cashier Sidebar Data-Filter & `visibleHrefs` Removal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the `/cashier`, `/staff`, `/admin` path-prefix filter from role layouts into a Prisma query in the data layer, and drop the redundant `visibleHrefs` prop from the three sidebar components.

**Architecture:** Add a prefix-aware DTO (`findActivePagesByPrefix`) that filters at the DB layer. Service layer gains `getSidebarPagesForUser(userId, prefix?)` that combines the DB filter with the existing permission filter. Layouts become render-only — they call the service with their prefix and pass the result to the sidebar. Sidebars iterate `pages` directly and drop the `visibleHrefs` prop entirely.

**Tech Stack:** Next.js 16 App Router, Prisma, TypeScript, ESLint. No new dependencies.

**Spec:** `tmp/cashier-data-filter-and-visiblehrefs.md` (design doc with before/after snippets for each file)

## File Structure

| File                                                      | Role                               | Change                                                                             |
| --------------------------------------------------------- | ---------------------------------- | ---------------------------------------------------------------------------------- |
| `data/page-dto.ts`                                        | Pure data access — Prisma wrappers | **Add** `findActivePagesByPrefix` (cached)                                         |
| `services/page-service.ts`                                | Auth + business rules              | **Add** `getSidebarPagesForUser`; rewrite `getVisiblePagesForUser` as thin wrapper |
| `app/(protected)/cashier/layout.tsx`                      | Render chrome                      | **Replace** — drop filter/map/console.log                                          |
| `app/(protected)/staff/layout.tsx`                        | Render chrome                      | **Replace** — drop filter/map                                                      |
| `app/(protected)/admin/layout.tsx`                        | Render chrome                      | **Replace** — drop `visibleHrefs`                                                  |
| `app/(protected)/cashier/_components/cashier-sidebar.tsx` | Client nav                         | **Replace** entries builder; drop `visibleHrefs` prop                              |
| `app/(protected)/staff/_components/staff-sidebar.tsx`     | Client nav                         | **Replace** entries builder; drop `visibleHrefs` prop                              |
| `app/(protected)/admin/_components/admin-sidebar.tsx`     | Client nav                         | **Replace** entries builder; drop `visibleHrefs` prop                              |

No new files. No file splits. No new dependencies.

---

## Global Constraints

- **No new test framework.** The project has no Vitest/Jest setup for unit-testing `data/` or `services/`. The repo's `tests/` directory is empty. We verify with `npm run lint` + `npm run build` + manual dev-server smoke. (No Playwright — per user direction.)
- **DRY:** One source of truth for the prefix predicate. Same `OR` clause in the DTO; same `hasPermission` predicate in the service. Don't reintroduce the JS-side filter in any layout.
- **YAGNI:** Don't add pagination, sorting, or extra filter args to `findActivePagesByPrefix`. Only the prefix is needed today.
- **Back-compat:** `getVisiblePagesForUser` stays as a thin wrapper around `getSidebarPagesForUser(id)` so any un-tracked caller keeps working.
- **Console logs:** The cashier layout currently has a debug `console.log` block (`'==== TOP ===='`, `{user}`, `{visiblePages}`, etc.). Drop it in this refactor — it was never production code.
- **Naming:** The DTO is `findActivePagesByPrefix` (plural, "Pages"). The service is `getSidebarPagesForUser` (plural, "Pages"). The function signature takes a single `prefix: string` (no array).
- **No-edit zone:** `requirePageAccess`, `getAllPagesForAdmin`, `getPagesForAdminPage`, `getPageRbacCapabilities`, `getPageNavByPath`, `findAllActivePages`, `findActivePageByPath`, `findPagesPaginated`, `findAllPages`, `findPageById` — leave untouched.
- **DB predicate semantics:** `pathPattern === prefix || pathPattern.startsWith(prefix + '/')`. This is **stricter** than today's cashier filter (`startsWith('/cashier')`, which would match `/cashier-room`). Flag in PR if any `/cashier-room`-style rows exist; they'd be hidden by this change (intended).

---

## Task 1: Add `findActivePagesByPrefix` to data layer

**Files:**

- Modify: `data/page-dto.ts:54-91` (append after `findAllActivePages`, before `findAllPages`)

**Interfaces:**

- Consumes: `prisma.page.findMany`, types `PageNavDTO`, `PageRouteTypeDTO`
- Produces: `findActivePagesByPrefix: (prefix: string) => Promise<PageNavDTO[]>` — `cache()`-wrapped, ordered `sortOrder asc, displayName asc`, only `isActive: true` rows

- [ ] **Step 1: Open `data/page-dto.ts` and locate the spot to add code

Open `data/page-dto.ts`. Find the line `// ─────────────────────────────────────────────────────────────────────────────` that appears AFTER `findAllActivePages` (around line 53). The new function goes immediately below the existing `findAllActivePages` closing `});`, before that comment.

- [ ] **Step 2: Add the `findActivePagesByPrefix` function

Insert this code into `data/page-dto.ts` directly after the closing `});` of `findAllActivePages`:

```ts
/**
 * Active pages whose `pathPattern` equals the prefix or starts with
 * `prefix + '/'`. Order matches `findAllActivePages`.
 *
 * Use from role layouts to scope sidebars server-side. Keep
 * `findAllActivePages` for callers that want everything (the parent gate,
 * admin Pages tab, etc.).
 *
 * The `OR` keeps exact-prefix (`/cashier`) and nested (`/cashier/...`)
 * matches while excluding accidentally-similar paths (`/cashier-room`).
 */
export const findActivePagesByPrefix = cache(
  async (prefix: string): Promise<PageNavDTO[]> => {
    const rows = await prisma.page.findMany({
      where: {
        isActive: true,
        OR: [
          { pathPattern: prefix },
          { pathPattern: { startsWith: `${prefix}/` } },
        ],
      },
      select: {
        id: true,
        pathPattern: true,
        displayName: true,
        routeType: true,
        sortOrder: true,
        icon: true,
        requiredPermissionId: true,
        requiredPerm: { select: { key: true } },
      },
      orderBy: [{ sortOrder: 'asc' }, { displayName: 'asc' }],
    });
    return rows.map((row) => ({
      id: row.id,
      pathPattern: row.pathPattern,
      displayName: row.displayName,
      requiredPermissionId: row.requiredPermissionId,
      requiredPermissionKey: row.requiredPerm?.key ?? null,
      routeType: row.routeType as PageRouteTypeDTO,
      sortOrder: row.sortOrder,
      icon: row.icon,
    }));
  }
);
```

- [ ] **Step 3: Verify the file still type-checks

Run: `npm run build`
Expected: build succeeds. If it fails with a TypeScript error, double-check the imports at the top of the file — `cache` from `react` is already imported.

- [ ] **Step 4: Verify lint passes

Run: `npm run lint`
Expected: no new errors. If `cache()` arrow-function-with-object-arg style trips a rule, keep the existing style — `findAllActivePages` uses the same shape and is lint-clean.

- [ ] **Step 5: Commit

```bash
git add data/page-dto.ts
git commit -m "feat(data): add findActivePagesByPrefix for role-scoped sidebar queries"
```

---

## Task 2: Add `getSidebarPagesForUser` to service layer

**Files:**

- Modify: `services/page-service.ts:153-168` (replace the existing `getVisiblePagesForUser` function)

**Interfaces:**

- Consumes: `findActivePagesByPrefix` (Task 1), `findAllActivePages`, `getUserPermissions`, `hasPermission`, types `PageNavDTO`
- Produces:
  - `getSidebarPagesForUser(userId: string | undefined, prefix?: string): Promise<PageNavDTO[]>`
  - `getVisiblePagesForUser(userId: string | undefined): Promise<PageNavDTO[]>` — thin wrapper

- [ ] **Step 1: Open `services/page-service.ts`

Open `services/page-service.ts`. The existing `getVisiblePagesForUser` lives at lines 153-168 inside the "Sidebar + RBAC helpers" block. Replace it.

- [ ] **Step 2: Replace `getVisiblePagesForUser` block with the new helper + wrapper

Replace the entire `getVisiblePagesForUser` function (lines 153-168) with this:

```ts
/**
 * Sidebar helper: returns active pages visible to the given user, optionally
 * scoped to a single path prefix (e.g. `/cashier`).
 *
 * Combines two filters:
 *   1. Permission — same rule as the previous `getVisiblePagesForUser`:
 *      a page appears iff the user has its required permission. Pages with
 *      no `requiredPermissionKey` are hidden from all sidebars.
 *   2. Prefix — when provided, restricts to pages whose `pathPattern` equals
 *      the prefix or starts with `prefix + '/'`.
 *
 * Pass `prefix = undefined` for a global list (admin's case).
 */
export async function getSidebarPagesForUser(
  userId: string | undefined,
  prefix?: string
): Promise<PageNavDTO[]> {
  if (!userId) return [];

  const [perms, pages] = await Promise.all([
    getUserPermissions(userId),
    prefix ? findActivePagesByPrefix(prefix) : findAllActivePages(),
  ]);

  return pages.filter((p) => {
    if (!p.requiredPermissionKey) return false;
    return hasPermission(perms, p.requiredPermissionKey);
  });
}

/**
 * Back-compat wrapper. Same as `getSidebarPagesForUser(id)` without prefix.
 * Kept so existing callers (actions, admin Pages tab, anything we missed)
 * don't break.
 */
export async function getVisiblePagesForUser(userId: string | undefined) {
  return getSidebarPagesForUser(userId);
}
```

- [ ] **Step 3: Verify the build is still clean

Run: `npm run build`
Expected: build succeeds.

- [ ] **Step 4: Verify lint passes

Run: `npm run lint`
Expected: clean.

- [ ] **Step 5: Commit

```bash
git add services/page-service.ts
git commit -m "feat(service): add getSidebarPagesForUser with optional path prefix"
```

---

## Task 3: Cashier layout + sidebar

**Files:**

- Modify: `app/(protected)/cashier/layout.tsx` (replace entire file body)
- Modify: `app/(protected)/cashier/_components/cashier-sidebar.tsx:13-54` (interface + entries builder)

**Interfaces:**

- Consumes: `getSidebarPagesForUser` (Task 2), `getSessionUserDTO`
- Produces: cashier layout calls `getSidebarPagesForUser(user.id, '/cashier')` and passes `pages` to `CashierSidebar`. `CashierSidebar` no longer accepts `visibleHrefs`.

- [ ] **Step 1: Replace `app/(protected)/cashier/layout.tsx`

Open `app/(protected)/cashier/layout.tsx`. Replace the entire file contents with:

```tsx
import { CashierSidebar } from '@/app/(protected)/cashier/_components/cashier-sidebar';
import { getSessionUserDTO } from '@/services/page-service';
import { getSidebarPagesForUser } from '@/services/page-service';

/**
 * Cashier chrome. The shared parent layout (app/(protected)/layout.tsx) has
 * already run `requirePageAccess(pathname)` — this layout only renders UI.
 */
export default async function CashierLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUserDTO();
  const cashierPages = user
    ? await getSidebarPagesForUser(user.id, '/cashier')
    : [];

  return (
    <div className="flex min-h-screen">
      <CashierSidebar
        pages={cashierPages}
        userName={user?.name}
        userEmail={user?.email}
      />
      <div className="flex-1 p-8 overflow-auto">{children}</div>
    </div>
  );
}
```

The old file's `console.log` debug block (lines 14-29) is gone. The import of `getVisiblePagesForUser` is replaced with `getSidebarPagesForUser`.

- [ ] **Step 2: Update `cashier-sidebar.tsx` — drop `visibleHrefs` prop

Open `app/(protected)/cashier/_components/cashier-sidebar.tsx`. Make three edits:

Edit A — replace the interface (lines 13-37):

```tsx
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

Edit B — replace the function signature (lines 39-44):

```tsx
export function CashierSidebar({
  pages,
  userName,
  userEmail,
}: CashierSidebarProps) {
```

Edit C — replace the entries builder (lines 47-54):

```tsx
const entries = (pages ?? []).map((p) => ({
  href: p.pathPattern,
  label: p.displayName,
  Icon: getPageIcon(p.icon),
}));
```

The `usePathname` call above the entries builder stays. The rest of the JSX (the `<aside>`, the `<nav>`, the footer block, `LogoutButton`) stays unchanged.

- [ ] **Step 3: Verify build is clean

Run: `npm run build`
Expected: build succeeds.

- [ ] **Step 4: Verify lint passes

Run: `npm run lint`
Expected: clean.

- [ ] **Step 5: Smoke-test cashier sidebar in dev server

Run: `npm run dev`, log in as a cashier role, visit `/cashier` (and each child route). Confirm the sidebar shows only `/cashier*` links, labels and icons match before, and the active highlight still tracks the current pathname.

- [ ] **Step 6: Commit

```bash
git add "app/(protected)/cashier/layout.tsx" "app/(protected)/cashier/_components/cashier-sidebar.tsx"
git commit -m "refactor(cashier): use getSidebarPagesForUser + drop visibleHrefs prop"
```

---

## Task 4: Staff layout + sidebar

**Files:**

- Modify: `app/(protected)/staff/layout.tsx` (replace entire file body)
- Modify: `app/(protected)/staff/_components/staff-sidebar.tsx:13-54` (interface + entries builder)

**Interfaces:**

- Consumes: `getSidebarPagesForUser` (Task 2)
- Produces: staff layout calls `getSidebarPagesForUser(user.id, '/staff')` and passes `pages` to `StaffSidebar`. `StaffSidebar` no longer accepts `visibleHrefs`.

- [ ] **Step 1: Replace `app/(protected)/staff/layout.tsx`

Open `app/(protected)/staff/layout.tsx`. Replace the entire file contents with:

```tsx
import { StaffSidebar } from '@/app/(protected)/staff/_components/staff-sidebar';
import { getSessionUserDTO } from '@/services/page-service';
import { getSidebarPagesForUser } from '@/services/page-service';

/**
 * Staff chrome. The shared parent layout (app/(protected)/layout.tsx) has
 * already run `requirePageAccess(pathname)` — this layout only renders UI.
 */
export default async function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUserDTO();
  const staffPages = user
    ? await getSidebarPagesForUser(user.id, '/staff')
    : [];

  return (
    <div className="flex min-h-screen">
      <StaffSidebar
        pages={staffPages}
        userName={user?.name}
        userEmail={user?.email}
      />

      <div className="flex-1 p-8 overflow-auto">{children}</div>
    </div>
  );
}
```

- [ ] **Step 2: Update `staff-sidebar.tsx` — drop `visibleHrefs` prop

Open `app/(protected)/staff/_components/staff-sidebar.tsx`. Make three edits.

Edit A — replace the interface (lines 13-37) with:

```tsx
interface StaffSidebarProps {
  /**
   * Server-computed list of staff pages with display labels and icon keys.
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

Edit B — replace the function signature (lines 39-44) with:

```tsx
export function StaffSidebar({
  pages,
  userName,
  userEmail,
}: StaffSidebarProps) {
```

Edit C — replace the entries builder (lines 46-53) with:

```tsx
const entries = (pages ?? []).map((p) => ({
  href: p.pathPattern,
  label: p.displayName,
  Icon: getPageIcon(p.icon),
}));
```

The rest of the file (JSX, `LogoutButton`, imports) is unchanged.

- [ ] **Step 3: Verify build is clean

Run: `npm run build`
Expected: build succeeds.

- [ ] **Step 4: Verify lint passes

Run: `npm run lint`
Expected: clean.

- [ ] **Step 5: Smoke-test staff sidebar in dev server

Run: `npm run dev`, log in as a staff role, visit `/staff` and its children. Confirm only `/staff*` links render and active highlighting works.

- [ ] **Step 6: Commit

```bash
git add "app/(protected)/staff/layout.tsx" "app/(protected)/staff/_components/staff-sidebar.tsx"
git commit -m "refactor(staff): use getSidebarPagesForUser + drop visibleHrefs prop"
```

---

## Task 5: Admin layout + sidebar

**Files:**

- Modify: `app/(protected)/admin/layout.tsx` (replace entire file body)
- Modify: `app/(protected)/admin/_components/admin-sidebar.tsx:13-54` (interface + entries builder)

**Interfaces:**

- Consumes: `getSidebarPagesForUser` (Task 2)
- Produces: admin layout calls `getSidebarPagesForUser(user?.id)` (no prefix) and passes `pages` to `AdminSidebar`. `AdminSidebar` no longer accepts `visibleHrefs`.

- [ ] **Step 1: Replace `app/(protected)/admin/layout.tsx`

Open `app/(protected)/admin/layout.tsx`. Replace the entire file contents with:

```tsx
import { AdminSidebar } from '@/app/(protected)/admin/_components/admin-sidebar';
import { getSessionUserDTO } from '@/services/page-service';
import { getSidebarPagesForUser } from '@/services/page-service';

/**
 * Admin chrome. The shared parent layout (app/(protected)/layout.tsx) has
 * already run `requirePageAccess(pathname)` — this layout only renders UI.
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUserDTO();
  const adminPages = await getSidebarPagesForUser(user?.id);

  return (
    <div className="flex min-h-screen">
      <AdminSidebar
        pages={adminPages}
        userName={user?.name}
        userEmail={user?.email}
      />

      <div className="flex-1 p-8 overflow-auto">{children}</div>
    </div>
  );
}
```

Note: admin passes no prefix — the service falls through to `findAllActivePages()`, identical to today. Note: `user?.id` (no guard) is fine — `getSidebarPagesForUser` returns `[]` when `userId` is undefined.

- [ ] **Step 2: Update `admin-sidebar.tsx` — drop `visibleHrefs` prop

Open `app/(protected)/admin/_components/admin-sidebar.tsx`. Make three edits.

Edit A — replace the interface (lines 13-37) with:

```tsx
interface AdminSidebarProps {
  /**
   * Server-computed list of admin pages with display labels and icon keys.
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

Edit B — replace the function signature (lines 39-44) with:

```tsx
export function AdminSidebar({
  pages,
  userName,
  userEmail,
}: AdminSidebarProps) {
```

Edit C — replace the entries builder (lines 47-54) with:

```tsx
const entries = (pages ?? []).map((p) => ({
  href: p.pathPattern,
  label: p.displayName,
  Icon: getPageIcon(p.icon),
}));
```

The rest of the file (JSX, `LogoutButton`, imports) is unchanged.

- [ ] **Step 3: Verify build is clean

Run: `npm run build`
Expected: build succeeds.

- [ ] **Step 4: Verify lint passes

Run: `npm run lint`
Expected: clean.

- [ ] **Step 5: Smoke-test admin sidebar in dev server

Run: `npm run dev`, log in as an admin, visit `/admin` and its children. Confirm the full set of admin-visible pages renders and active highlighting works.

- [ ] **Step 6: Commit

```bash
git add "app/(protected)/admin/layout.tsx" "app/(protected)/admin/_components/admin-sidebar.tsx"
git commit -m "refactor(admin): use getSidebarPagesForUser + drop visibleHrefs prop"
```

---

## Task 6: Final verification

**Files:** none — read-only checks across all six modified files.

- [ ] **Step 1: Confirm no lingering `visibleHrefs` references

Run:

```bash
rg "visibleHrefs" app/
```

Expected: no matches. If anything still shows up, the previous task missed an edit — go back and fix.

- [ ] **Step 2: Confirm no layout still calls `getVisiblePagesForUser`

Run:

```bash
rg "getVisiblePagesForUser" app/
```

Expected: no matches. (The function is kept in `services/page-service.ts` as a back-compat wrapper, but no layout should still call it — they should all use `getSidebarPagesForUser`.)

- [ ] **Step 3: Confirm no layout has a JS-side prefix filter

Run:

```bash
rg "pathPattern\.startsWith" "app/(protected)/"
```

Expected: no matches. The `OR` clause lives only in the data layer now.

- [ ] **Step 4: Full lint sweep

Run: `npm run lint`
Expected: clean.

- [ ] **Step 5: Full build

Run: `npm run build`
Expected: succeeds, no warnings about the modified files.

- [ ] **Step 6: End-to-end sidebar check (manual)

Run: `npm run dev`. For each role (admin, staff, cashier):

1. Log in as that role.
2. Visit `/admin`, `/staff`, `/cashier` and a child of each.
3. Confirm: only that role's pages appear in the sidebar; an unauthorized page (one whose `requiredPermissionKey` the user lacks) is still hidden; the active link highlights correctly.
4. Confirm: navigating to a child route keeps the parent entry highlighted (current `isActive` logic uses `pathname.startsWith(href)`).

- [ ] **Step 7: Confirm the gate still works (manual)

While logged in as each role, navigate to a URL that role lacks (e.g. cashier tries `/admin/...`). The shared `app/(protected)/layout.tsx` should still redirect via `requirePageAccess` (which we did NOT touch).

- [ ] **Step 8: Final commit if any cleanup was needed

If Steps 1-3 found leftover references, fix them and commit:

```bash
git add <files>
git commit -m "chore: remove leftover visibleHrefs/prefix-filter references"
```

If nothing was found, no commit needed — Tasks 1-5 already produced the final state.

---

## Out of Scope (do NOT do these in this plan)

- Adding a Vitest/Jest harness for `data/` and `services/`. Bigger lift than the refactor; needs team decision.
- Adding Playwright tests for sidebar rendering. Per user direction.
- Removing `getVisiblePagesForUser` from `page-service.ts`. Kept as back-compat wrapper.
- Refactoring the parent `app/(protected)/layout.tsx` gate.
- Touching `customer/layout.tsx` (uses `Navbar`, not a role sidebar).
- Splitting any of the modified files. They're not too large after the refactor.
- Changing the `requirePageAccess` permission-key shape or any RBAC semantics.
- Adding new pages or routes to test the prefix filter. Existing pages with `/cashier`, `/staff`, `/admin` paths suffice.
