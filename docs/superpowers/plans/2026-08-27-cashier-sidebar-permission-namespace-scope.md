# Cashier Sidebar Permission-Namespace Scope Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the hardcoded `/cashier` path prefix in `app/(protected)/cashier/layout.tsx` with a permission-key-prefix filter (`pages.cashier.`), so the cashier sidebar's scope signal is tied to permission semantics rather than URL strings.

**Architecture:** Migrate the four cashier pages to require new `pages.cashier.*` permissions (one per page). Add a new DTO `findActivePagesByPermissionKeyPrefix` and a new service `getSidebarPagesForUserByPermission` that filters at the DB layer. Update the cashier layout to call the new service. Staff/admin/customer layouts stay on the existing path-prefix approach (out of scope here — separate follow-up plan).

**Tech Stack:** Next.js 16 App Router, Prisma, TypeScript, ESLint. No new dependencies.

**Spec:** This file (no separate design doc — the spec is the conversation trail and this plan).

---

## Context — Why this change

Current state (verified against `court_booking.page`):

| pathPattern          | displayName | requiredPermissionKey |
| -------------------- | ----------- | --------------------- |
| `/cashier/bookings`  | Bookings    | `cashier.access`      |
| `/cashier/dashboard` | Dashboard   | `reports.view`        |
| `/cashier/pos`       | POS         | `cashier.access`      |
| `/cashier/revenue`   | Revenue     | `cashier.access`      |

The cashier layout calls `getSidebarPagesForUser(user.id, '/cashier')`. The prefix is hardcoded and tied to URL strings. If a page's `pathPattern` gets renamed, the sidebar silently drops it.

Desired state: cashier pages require `pages.cashier.*` permissions. Layout hardcodes only the short, semantic prefix `pages.cashier.`. Sidebar scope is determined by the permission namespace, which is independent of the URL.

---

## File Structure

| File                                 | Role                               | Change                                                                                              |
| ------------------------------------ | ---------------------------------- | --------------------------------------------------------------------------------------------------- |
| `prisma/seed.ts`                     | Seed script                        | **Add** `pages.cashier.*` permission entries; **add** to cashier role; **update** cashier page rows |
| `data/page-dto.ts`                   | Pure data access — Prisma wrappers | **Add** `findActivePagesByPermissionKeyPrefix` (cached)                                             |
| `services/page-service.ts`           | Auth + business rules              | **Add** `getSidebarPagesForUserByPermission`                                                        |
| `app/(protected)/cashier/layout.tsx` | Render chrome                      | **Switch** to the new service call                                                                  |

No new files. No file splits. No new dependencies.

---

## Global Constraints

- **No new test framework.** Verify with `npm run lint` + `npm run build` + manual dev-server smoke. (No Playwright — per repo convention.)
- **DRY:** One source of truth for the permission-key-prefix predicate. Same `startsWith` clause in the DTO; same `hasPermission` predicate in the service. Don't reintroduce the JS-side filter in the layout.
- **YAGNI:** Don't add pagination, sorting, or extra filter args to `findActivePagesByPermissionKeyPrefix`. Only the prefix is needed today.
- **No-edit zone:** `requirePageAccess`, `findActivePagesByPrefix`, `findAllActivePages`, `findActivePageByPath`, `findPagesPaginated`, `findAllPages`, `findPageById` — leave untouched.
- **Naming:** The DTO is `findActivePagesByPermissionKeyPrefix` (plural "Pages"). The service is `getSidebarPagesForUserByPermission`. Both take a single `prefix: string`. The layout hardcodes only `'pages.cashier.'` (note trailing dot — required for the `startsWith` to be exact).
- **Back-compat:** Keep `getSidebarPagesForUser(userId, pathPrefix?)` and its DB helper `findActivePagesByPrefix` untouched. Staff/admin/customer layouts continue to use them.
- **DB predicate semantics:** `requiredPerm.key startsWith prefix`. Caller passes `'pages.cashier.'` (with trailing dot). This excludes accidental matches like `pages.cashier-room`.

---

## Task 1: Add `pages.cashier.*` permissions to seed

**Files:**

- Modify: `prisma/seed.ts:57-92` (the `RESOURCE_ACTION_PERMS` array)

**Interfaces:**

- Consumes: existing seed permission rows
- Produces: four new permission rows with keys `pages.cashier.dashboard`, `pages.cashier.pos`, `pages.cashier.bookings`, `pages.cashier.revenue`

- [ ] **Step 1: Open `prisma/seed.ts` and locate the `RESOURCE_ACTION_PERMS` array**

Open `prisma/seed.ts`. Find the line `// pages — dedicated per-route permissions (one per page row).` (around line 65). The new entries go after that comment block.

- [ ] **Step 2: Add the four new cashier permission rows**

Append these four entries inside the `RESOURCE_ACTION_PERMS` array, immediately after the existing `pages.staff` entry (line 92):

```ts
  // pages — cashier section (per-page access for cashier role)
  { resource: 'pages', action: 'cashier.dashboard', key: 'pages.cashier.dashboard' },
  { resource: 'pages', action: 'cashier.pos', key: 'pages.cashier.pos' },
  { resource: 'pages', action: 'cashier.bookings', key: 'pages.cashier.bookings' },
  { resource: 'pages', action: 'cashier.revenue', key: 'pages.cashier.revenue' },
```

- [ ] **Step 3: Verify with lint**

Run: `npm run lint`
Expected: PASS — no new errors (pure data addition, no unused vars).

- [ ] **Step 4: Commit**

```bash
git add prisma/seed.ts
git commit -m "feat(seed): add pages.cashier.* permission entries"
```

---

## Task 2: Update cashier page rows to use new permissions

**Files:**

- Modify: `prisma/seed.ts:498-530` (the cashier page rows in the page seed)

**Interfaces:**

- Consumes: `permissionIdByKey` lookup map (already exists in seed)
- Produces: each cashier page row's `requiredPermissionId` points to its new `pages.cashier.*` permission

- [ ] **Step 1: Locate the cashier page rows**

Open `prisma/seed.ts`. Find the `// Cashier` comment (line 498). The four rows below it are: `/cashier/dashboard`, `/cashier/pos`, `/cashier/bookings`, `/cashier/revenue`.

- [ ] **Step 2: Update the four `requiredPermissionId` lookups**

Change each row's `requiredPermissionId` line from its current key to its new `pages.cashier.*` key:

```ts
        // /cashier/dashboard
        requiredPermissionId: permissionIdByKey.get('pages.cashier.dashboard') ?? null,
        // /cashier/pos
        requiredPermissionId: permissionIdByKey.get('pages.cashier.pos') ?? null,
        // /cashier/bookings
        requiredPermissionId: permissionIdByKey.get('pages.cashier.bookings') ?? null,
        // /cashier/revenue
        requiredPermissionId: permissionIdByKey.get('pages.cashier.revenue') ?? null,
```

(The `?? null` fallback pattern matches the surrounding code.)

- [ ] **Step 3: Verify with lint**

Run: `npm run lint`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add prisma/seed.ts
git commit -m "feat(seed): route cashier pages through pages.cashier.* permissions"
```

---

## Task 3: Add new permissions to cashier role

**Files:**

- Modify: `prisma/seed.ts:144-151` (the cashier role's permission list)

**Interfaces:**

- Consumes: `ROLE_PERMISSION_KEYS.cashier` array
- Produces: cashier role has all four `pages.cashier.*` permissions

- [ ] **Step 1: Locate the cashier role permissions**

Open `prisma/seed.ts`. Find `cashier: [` (line 144). The list currently is: `cashier.access`, `reports.view`, `bookings.view`, `bookings.update`, `profile.view`, `profile.update`.

- [ ] **Step 2: Add the four `pages.cashier.*` keys**

Replace the cashier role array with:

```ts
  cashier: [
    'cashier.access',
    'reports.view',
    'bookings.view',
    'bookings.update',
    'profile.view',
    'profile.update',
    'pages.cashier.dashboard',
    'pages.cashier.pos',
    'pages.cashier.bookings',
    'pages.cashier.revenue',
  ],
```

(Keep the original six keys — they're still used elsewhere or for the parent layout's `requirePageAccess` fallback. The new four are what gates the sidebar entries once Task 5 lands.)

- [ ] **Step 3: Verify with lint**

Run: `npm run lint`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add prisma/seed.ts
git commit -m "feat(seed): grant cashier role pages.cashier.* permissions"
```

---

## Task 4: Add `findActivePagesByPermissionKeyPrefix` to data layer

**Files:**

- Modify: `data/page-dto.ts` (append after the existing `findActivePagesByPrefix`, before the next section divider)

**Interfaces:**

- Consumes: `prisma.page.findMany`, types `PageNavDTO`, `PageRouteTypeDTO`
- Produces: `findActivePagesByPermissionKeyPrefix: (prefix: string) => Promise<PageNavDTO[]>` — `cache()`-wrapped, ordered `sortOrder asc, displayName asc`, only `isActive: true` rows

- [ ] **Step 1: Open `data/page-dto.ts` and locate the spot**

Find the closing `});` of `findActivePagesByPrefix` (the function added by the prior plan). Add the new function immediately after it, before the next section divider comment.

- [ ] **Step 2: Add the `findActivePagesByPermissionKeyPrefix` function**

Insert this code:

```ts
/**
 * Active pages whose `requiredPerm.key` starts with the given prefix.
 * Mirrors `findActivePagesByPrefix` (path-based) but scopes by permission
 * namespace instead of URL — used by role layouts that want the sidebar
 * scope signal tied to permission semantics.
 *
 * Caller is responsible for passing a prefix that ends in `.` (or other
 * delimiter) if they want exact-namespace matching, e.g. `'pages.cashier.'`.
 * Without the trailing dot, `pages.cashier` would also match `pages.cashier-room`.
 */
export const findActivePagesByPermissionKeyPrefix = cache(
  async (prefix: string): Promise<PageNavDTO[]> => {
    const rows = await prisma.page.findMany({
      where: {
        isActive: true,
        requiredPermissionId: { not: null },
        requiredPerm: { key: { startsWith: prefix } },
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
      routeType: row.routeType,
      sortOrder: row.sortOrder,
      icon: row.icon,
      requiredPermissionKey: row.requiredPerm?.key ?? null,
    }));
  }
);
```

- [ ] **Step 3: Export the new function from the service layer's import**

In `services/page-service.ts`, add `findActivePagesByPermissionKeyPrefix` to the existing import block from `@/data/page-dto`. (Find the existing import around line 14 that already lists `findActivePagesByPrefix`.)

- [ ] **Step 4: Verify with lint**

Run: `npm run lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add data/page-dto.ts services/page-service.ts
git commit -m "feat(data): add findActivePagesByPermissionKeyPrefix DTO"
```

---

## Task 5: Add `getSidebarPagesForUserByPermission` service

**Files:**

- Modify: `services/page-service.ts` (append after the existing `getSidebarPagesForUser`)

**Interfaces:**

- Consumes: `findActivePagesByPermissionKeyPrefix`, `getUserPermissions`, `hasPermission`
- Produces: `getSidebarPagesForUserByPermission: (userId: string | undefined, permissionKeyPrefix: string) => Promise<PageNavDTO[]>`

- [ ] **Step 1: Locate the right spot**

Open `services/page-service.ts`. Find the closing `}` of `getSidebarPagesForUser` (around line 175). The new function goes immediately after, before the back-compat wrapper.

- [ ] **Step 2: Add the new service function**

Insert this code:

```ts
/**
 * Sidebar helper (permission-namespace scoped): returns active pages
 * whose `requiredPermissionKey` starts with the given prefix, further
 * filtered by what the user can access.
 *
 * Use this instead of `getSidebarPagesForUser(userId, pathPrefix)` when
 * the role layout wants the sidebar scope signal to be permission-based
 * rather than URL-based.
 *
 * Mirrors the original `getSidebarPagesForUser` filter chain — pages
 * with no `requiredPermissionKey` are hidden from all sidebars.
 */
export async function getSidebarPagesForUserByPermission(
  userId: string | undefined,
  permissionKeyPrefix: string
): Promise<PageNavDTO[]> {
  if (!userId) return [];

  const [perms, pages] = await Promise.all([
    getUserPermissions(userId),
    findActivePagesByPermissionKeyPrefix(permissionKeyPrefix),
  ]);

  return pages.filter((p) => {
    if (!p.requiredPermissionKey) return false;
    return hasPermission(perms, p.requiredPermissionKey);
  });
}
```

- [ ] **Step 3: Verify with lint**

Run: `npm run lint`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add services/page-service.ts
git commit -m "feat(services): add getSidebarPagesForUserByPermission"
```

---

## Task 6: Switch cashier layout to the new service

**Files:**

- Modify: `app/(protected)/cashier/layout.tsx:1-3, 18-20`

**Interfaces:**

- Consumes: `getSidebarPagesForUserByPermission` (from Task 5)
- Produces: layout calls the new service with the hardcoded prefix `'pages.cashier.'`

- [ ] **Step 1: Update the imports**

Replace the existing import block:

```ts
import { getSessionUserDTO } from '@/services/page-service';
import { getSidebarPagesForUser } from '@/services/page-service';
```

with:

```ts
import { getSessionUserDTO } from '@/services/page-service';
import { getSidebarPagesForUserByPermission } from '@/services/page-service';
```

(Keep `getSessionUserDTO` — it's still needed.)

- [ ] **Step 2: Update the service call**

Replace the line:

```ts
const cashierPages = user
  ? await getSidebarPagesForUser(user.id, '/cashier')
  : [];
```

with:

```ts
const cashierPages = user
  ? await getSidebarPagesForUserByPermission(user.id, 'pages.cashier.')
  : [];
```

- [ ] **Step 3: Update the comment on the layout**

The existing block comment (lines 5–8) says _"The shared parent layout has already run `requirePageAccess(pathname)`..."_. Keep it — still accurate.

- [ ] **Step 4: Verify with lint**

Run: `npm run lint`
Expected: PASS.

- [ ] **Step 5: Verify with build**

Run: `npm run build`
Expected: PASS — no type errors.

- [ ] **Step 6: Manual smoke test**

1. Run `npm run dev`.
2. Log in as a cashier user.
3. Navigate to `/cashier/dashboard`. Sidebar should show: Dashboard, POS, Bookings, Revenue.
4. Navigate to `/cashier/pos`. Same sidebar list.
5. Log out, log in as a non-cashier user (e.g., customer). Try `/cashier/pos` → should redirect to `/forbidden` (parent layout still gates access — unchanged).

- [ ] **Step 7: Commit**

```bash
git add app/\(protected\)/cashier/layout.tsx
git commit -m "refactor(cashier): scope sidebar by pages.cashier.* permission namespace"
```

---

## Task 7: Re-seed the DB and verify

**Files:**

- Modify: none (DB only)

- [ ] **Step 1: Re-seed the development DB**

Run: `npx prisma db seed`
Expected: All four cashier pages updated; new permissions exist; cashier role has them. Verify with:

```sql
SELECT p.pathPattern, ap.key
FROM page p
JOIN auth_permission ap ON p.requiredPermissionId = ap.id
WHERE p.pathPattern LIKE '/cashier%'
ORDER BY p.pathPattern;
```

Expected output:

| pathPattern          | key                       |
| -------------------- | ------------------------- |
| `/cashier/bookings`  | `pages.cashier.bookings`  |
| `/cashier/dashboard` | `pages.cashier.dashboard` |
| `/cashier/pos`       | `pages.cashier.pos`       |
| `/cashier/revenue`   | `pages.cashier.revenue`   |

- [ ] **Step 2: Verify role grant**

Run:

```sql
SELECT ap.key
FROM auth_role_permission rp
JOIN auth_role ar ON rp.roleId = ar.id
JOIN auth_permission ap ON rp.permissionId = ap.id
WHERE ar.slug = 'cashier'
  AND ap.key LIKE 'pages.cashier.%'
ORDER BY ap.key;
```

Expected: four rows (`pages.cashier.bookings`, `pages.cashier.dashboard`, `pages.cashier.pos`, `pages.cashier.revenue`).

- [ ] **Step 3: Manual sidebar check**

Repeat Task 6 Step 6 against the re-seeded DB. Sidebar should render all four entries for a cashier user.

- [ ] **Step 4: Commit (if any seed-file tweak was needed)**

If Step 1 or 2 revealed a seed typo, fix `prisma/seed.ts` and commit:

```bash
git add prisma/seed.ts
git commit -m "fix(seed): correct pages.cashier.* seed entries"
```

Otherwise skip — no commit.

---

## Self-Review

**1. Spec coverage:**

- Add `pages.cashier.*` permissions → Task 1 ✓
- Update cashier page rows → Task 2 ✓
- Grant cashier role → Task 3 ✓
- New DTO → Task 4 ✓
- New service → Task 5 ✓
- Update cashier layout → Task 6 ✓
- Verify → Tasks 6 (lint/build/smoke) + 7 (DB seed check) ✓

**2. Placeholder scan:**

- No "TBD" / "TODO" / "implement later" — checked.
- No "add appropriate error handling" — null fallbacks are explicit.
- No "similar to Task N" — each task has its own code blocks.
- Code blocks present for every code step — checked.

**3. Type consistency:**

- `findActivePagesByPermissionKeyPrefix(prefix: string): Promise<PageNavDTO[]>` — used identically in Task 5's import and call.
- `getSidebarPagesForUserByPermission(userId, permissionKeyPrefix)` — signature matches between Task 5 definition and Task 6 call.
- Hardcoded prefix `'pages.cashier.'` (with trailing dot) — same in Task 6 call and Task 4 DTO doc.
- `requiredPermissionId: { not: null }` in DTO matches the seed's nullable field type.

---

## Follow-up (out of scope here)

These are intentionally NOT in this plan. File separate plans if/when needed:

- Apply the same pattern to staff/admin/customer layouts (each would use `pages.staff.`, `pages.admin.`, `pages.customer.`).
- Drop the now-unused `cashier.access` requirement from `requirePageAccess` once all cashier pages route through `pages.cashier.*`.
- Remove the orphan `pages.staff` permission (verified: zero pages use it).
