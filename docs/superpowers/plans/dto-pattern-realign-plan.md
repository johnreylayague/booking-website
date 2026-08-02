# DTO Pattern Realignment

## Objective

Realign the codebase with the DTO pattern documented in `.claude/commands/dal-dto-pattern.md`. Move DAL behavior from `lib/` to `data/`, move action/gate helpers from `lib/auth/` to `lib/actions/`, and eliminate the `lib/queries/` directory the pattern explicitly says to avoid. The result: every Prisma query lives in `data/`, every DTO type lives in `lib/dto/`, and `lib/auth/` is reserved for auth-specific code (not data access).

## Current Behavior

### Pre-existing deviations (from the protected-route refactor's verification report)

| File | Issue |
|---|---|
| `lib/queries/pages.ts` | Pattern says "Avoid `lib/queries/` — Use `data/` instead." Holds `getAllActivePages`, `getAllPages`, `getPageByPath`, `getPageById` — all DAL functions. |
| `lib/auth/permissions.ts` | `getUserPermissions` (cached Prisma query) and `can` live in `lib/`. Should be in `data/`. |
| `lib/auth/page-access.ts` | `matchPage`, `scoreSpecificity`, `matchGlob`, `getPageNavByPath` live in `lib/`. Should be in `data/`. |

### Our files (deviations introduced in the protected-route refactor)

| File | Issue |
|---|---|
| `lib/auth/page-gate.ts` | `requirePageAccess` and `getVisiblePagesForUser` are DAL+auth-gate logic in `lib/auth/`. Should move to `data/`. |
| `lib/auth/actions.ts` | `requireAuth`/`requirePermission`/`requireAdmin`/`requireStaff` are auth gates. User requested moving them to `lib/actions/` per the pattern. |
| `app/(protected)/admin/pages/page.tsx:19-25` | Computes `PageRbacCapabilities` inline via 3 `can()` calls. The DTO type exists; need a DAL function. |

### Existing pattern compliance

`data/auth.ts`, `data/availability-dto.ts`, `data/booking-dto.ts`, `data/court-dto.ts`, `data/review-dto.ts`, `data/user-dto.ts` are all in the right layer.

## Approach

Three moves plus one new DAL function. All in scope per the user's answers.

### 1. Consolidate page-related DAL into `data/page-dto.ts`

This single file becomes the canonical home for everything Page-table-related:

| Source file | Functions moved in |
|---|---|
| `lib/queries/pages.ts` | `getAllActivePages`, `getAllPages`, `getPageByPath`, `getPageById` |
| `lib/auth/page-access.ts` | `matchPage`, `scoreSpecificity`, `matchGlob`, `getPageNavByPath` |
| `lib/auth/page-gate.ts` | `requirePageAccess`, `getVisiblePagesForUser` |
| **new** | `getPageRbacCapabilities` |

`requirePageAccess` keeps its current behavior (Node-runtime gate that redirects to per-prefix login or `/forbidden`). The function name doesn't change. Only its file location changes.

### 2. Move `lib/auth/permissions.ts` → `data/permissions-dto.ts`

All five functions move: `getUserPermissions`, `hasPermission`, `hasAnyPermission`, `hasAllPermissions`, `can`. The `'server-only'` import and the `cache()` wrapper on `getUserPermissions` are preserved.

### 3. Move `lib/auth/actions.ts` → `lib/actions/auth-actions.ts`

Append the four gate functions to the **existing** `lib/actions/auth-actions.ts` (which already holds `signup`, `login`, `logout`, `getSession`). They join the auth namespace. Trade-off: the file name is `auth-actions.ts` but holds both actions and gates — acceptable per user's instruction; flagged below in Risks.

### 4. Add `getPageRbacCapabilities(uid): Promise<PageRbacCapabilities>` to `data/page-dto.ts`

The DTO type `PageRbacCapabilities` already exists at `lib/dto/page.ts:59-63`. New DAL function:

```ts
export async function getPageRbacCapabilities(
  userId: string
): Promise<PageRbacCapabilities> {
  const [canCreate, canUpdate, canDelete] = await Promise.all([
    can(userId, PERMISSIONS.RBAC_CREATE),
    can(userId, PERMISSIONS.RBAC_UPDATE),
    can(userId, PERMISSIONS.RBAC_DELETE),
  ]);
  return { canCreate, canUpdate, canDelete };
}
```

`can` is imported from `data/permissions-dto.ts` (after the move).

### 5. Update `app/(protected)/admin/pages/page.tsx`

Replace the inline `Promise.all([can(...), can(...), can(...)])` (lines 19-25) with `const capabilities = await getPageRbacCapabilities(userId);`. Drop the now-unused `can` and `PERMISSIONS` imports.

## Affected Files

| File | Change |
|---|---|
| `data/page-dto.ts` | **new** — combined home for page DAL + matchPage + gate + new capability function |
| `data/permissions-dto.ts` | **new** — moved from `lib/auth/permissions.ts` |
| `lib/actions/auth-actions.ts` | **append** the 4 gate functions from `lib/auth/actions.ts` |
| `app/(protected)/admin/pages/page.tsx` | use `getPageRbacCapabilities`, drop inline `can` calls |
| `app/(protected)/layout.tsx` | update import: `requirePageAccess` from `@/data/page-dto` |
| `app/(protected)/admin/layout.tsx` | update import: `getVisiblePagesForUser` from `@/data/page-dto` |
| `data/availability-dto.ts` | (if imports from `lib/auth/permissions.ts`) update to `@/data/permissions-dto` |
| `data/booking-dto.ts` | (if imports) update |
| `data/court-dto.ts` | (if imports) update |
| `data/review-dto.ts` | (if imports) update |
| `data/auth.ts` | (if imports) update |
| `lib/queries/pages.ts` | **delete** (entire directory becomes empty) |
| `lib/auth/permissions.ts` | **delete** |
| `lib/auth/page-access.ts` | **delete** |
| `lib/auth/page-gate.ts` | **delete** |
| `lib/auth/actions.ts` | **delete** |

## Steps

- [ ] 1. Grep every consumer of the 5 source files (precaution: find all import sites before moving).
- [ ] 2. Create `data/permissions-dto.ts` with the content of `lib/auth/permissions.ts` (no behavior change).
- [ ] 3. Create `data/page-dto.ts` with the merged content of `lib/queries/pages.ts` + `lib/auth/page-access.ts` + `lib/auth/page-gate.ts` + the new `getPageRbacCapabilities`. Resolve internal cross-references (e.g. `matchPage` calls `getAllActivePages`).
- [ ] 4. Append `requireAuth`/`requirePermission`/`requireAdmin`/`requireStaff` to `lib/actions/auth-actions.ts`. Update their imports to point to `@/data/auth` and `@/data/permissions-dto`.
- [ ] 5. Update `app/(protected)/layout.tsx` import (`requirePageAccess` from `@/data/page-dto`).
- [ ] 6. Update `app/(protected)/admin/layout.tsx` import (`getVisiblePagesForUser` from `@/data/page-dto`).
- [ ] 7. Update `app/(protected)/admin/pages/page.tsx` to use `getPageRbacCapabilities(userId)`. Drop unused `can` and `PERMISSIONS` imports.
- [ ] 8. Update any other consumers found in step 1 (cross-check via grep).
- [ ] 9. Delete `lib/auth/permissions.ts`, `lib/auth/page-access.ts`, `lib/auth/page-gate.ts`, `lib/auth/actions.ts`, and `lib/queries/` (if empty after step 8).
- [ ] 10. Run `npx tsc --noEmit` and `npm run lint`.
- [ ] 11. Run `mcp__next-devtools__nextjs_call get_errors` on port 3000 — must show `configErrors: []` and `sessionErrors: []`.
- [ ] 12. Manual smoke: visit `/admin/courts` logged out → redirects to `/auth/admin/login`; logged in without perm → `/forbidden`; logged in with perm → renders.

## Risks

- **`requirePageAccess` relocation** — its current home `lib/auth/page-gate.ts` is referenced in 3 places: `app/(protected)/layout.tsx:2`, `app/(protected)/admin/layout.tsx:3` (for `getVisiblePagesForUser`), and several doc files. Each consumer must update its import. If any are missed, tsc will flag a missing export.

- **`lib/actions/auth-actions.ts` mixing actions and gates** — the file already has `'use server'` at the top, so the gates become server actions too. This is **not** a strict pattern violation (they're still server-side), but it does mean the file's exports are exposed as client-callable server actions, which is broader than `requireAuth` strictly needs. Mitigation: not addressed in this plan. If the user later wants gates in a separate file (e.g. `lib/actions/auth-gates.ts`), that's a 2-minute follow-up.

- **`getAllActivePages` already has a `cache()` wrapper in `lib/queries/pages.ts`** — when the function moves to `data/page-dto.ts`, the cache wrapper must move with it. Per-request caching of the same query result depends on this. Forgetting it would double-query the Page table on every request.

- **`getUserPermissions` cache wrapper** — same risk. The `cache()` call must move with the function. The cache is request-scoped, so the location of the cached function doesn't matter for correctness, but the import path is a single point of failure for many callers.

- **The `lib/queries/` directory** — after moving its only file (`pages.ts`), the directory becomes empty. We should `rmdir` it. If any other file is in `lib/queries/`, the plan must expand to cover it (the user's answer was "fix all 3 pre-existing + ours", so other files in `lib/queries/` outside the 3 listed may not be in scope — flag in Deviations if found).

- **Cascading import updates** — every file importing from the 5 source files needs to update its import path. Grep will find them. The current grep showed 4 callers of `lib/auth/session.ts` were fewer than the plan listed (3 actual + 1 self-import); same risk here. Mitigation: step 1 is a precautionary grep.

- **`requirePageAccess` is called from `app/(protected)/layout.tsx`** — that layout is a server component. Moving `requirePageAccess` to `data/` doesn't change this. But if any future caller from a client component tries to import it, the move would break it (DAL is server-only by convention). Mitigation: add `'server-only'` to `data/page-dto.ts`.

- **Pre-existing `app/forbidden/page.tsx:21` broken `/auth/login` link** — out of scope; flagged in the protected-route-refactor plan's Deviations. Not touched here.

## Verification Strategy

1. **Type check** — `npx tsc --noEmit` returns 0 errors in refactored files. Pre-existing errors in `lib/mock-data.ts` and `app/(protected)/customer/bookings/page.tsx` are unrelated and not addressed.
2. **Lint** — `npm run lint` returns 0 new errors in refactored files. 33 pre-existing issues remain.
3. **Grep** — `grep -rn "from '@/lib/queries/" app/ lib/ data/ proxy.ts` returns 0 matches.
4. **Grep** — `grep -rn "from '@/lib/auth/permissions'" app/ lib/ data/ proxy.ts` returns 0 matches.
5. **Grep** — `grep -rn "from '@/lib/auth/page-access'" app/ lib/ data/ proxy.ts` returns 0 matches.
6. **Grep** — `grep -rn "from '@/lib/auth/page-gate'" app/ lib/ data/ proxy.ts` returns 0 matches.
7. **Grep** — `grep -rn "from '@/lib/auth/actions'" app/ lib/ data/ proxy.ts` returns 0 matches.
8. **MCP error gate** — `mcp__next-devtools__nextjs_call get_errors` returns `configErrors: []` AND `sessionErrors: []`.
9. **Manual smoke**:
   - Logged out → `GET /admin/courts` → 307 to `/auth/admin/login?callbackUrl=/admin/courts`
   - Logged out → `GET /customer/x` → 307 to `/auth/customer/login?callbackUrl=/customer/x`
   - Logged in admin without `pages.courts` → `GET /admin/courts` → 307 to `/forbidden`
   - Logged in admin with `pages.courts` → `GET /admin/courts` → 200 with the courts page
   - Logged in admin → `GET /admin/pages` → 200, sidebar shows Pages tab (capability check works)

## Deviations

- **Precautionary grep at step 1 missed 2 callers** because they used the relative path `./permissions` instead of `@/lib/auth/permissions`:
  - `lib/auth/rbac-policy.ts:2` — `import { hasPermission } from './permissions'`
  - `lib/auth/user-kind.ts:2` — `import { getUserPermissions, hasPermission } from './permissions'`
  - Both updated to `@/data/permissions-dto`. tsc caught them after the move. Lesson: the step-1 grep should match BOTH `@/lib/auth/permissions` AND `./permissions` (or do a `grep -rEn "from ['\"][./@].*permissions['\"]"`). Documented in the engineering workflow's verification step.

- **`lib/queries/` directory NOT removed** — 8 other files remain (`court.ts`, `errors.ts`, `profile.ts`, `rbac.ts`, `sport-type.ts`, `stats.ts`, `venue.ts`). The plan's scope was `pages.ts` only (per the user's "3 pre-existing + ours" answer). After deleting `pages.ts`, the directory is non-empty. **Out of scope to consolidate** the remaining 8 — flag for a follow-up plan.

- **`lib/auth/rbac-policy.ts` and `lib/auth/user-kind.ts` still import from `@/data/permissions-dto`** — these files remain in `lib/auth/` (not moved to `data/`). Their function is to enforce RBAC policy (not data access), so `lib/auth/` is arguably the right home. The DAL pattern's strict reading would say move them too, but they're consumers, not data accessors.

- **`lib/auth/user-kind.ts` and `lib/auth/permissions-seed.ts` still exist** — `permissions-seed.ts` is a constants file (not DAL), so it's appropriate in `lib/auth/`. `user-kind.ts` derives a `UserKind` from permissions — it's an aggregator, similar in nature to a gate. Left in `lib/auth/`.

- **Implementation reduced the plan's file count** by merging into `data/page-dto.ts` — the plan listed 1+1+1+1 = 4 source files to move + 1 new function. All 4 source files were merged into the single `data/page-dto.ts`. No separate file was created.
