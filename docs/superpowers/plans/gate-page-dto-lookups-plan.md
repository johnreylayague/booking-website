# Gate `getPageByPath` and `getPageById`

## Objective

Add `requirePermission(PAGE_KEYS.adminAll)` as the first line of `getPageByPath` and `getPageById` in `data/page-dto.ts`, so the two orphan Page-table lookups stop being public surface that bypasses the permission gate.

## Current Behavior

`data/page-dto.ts:87-135` exports two DTO functions that read from the `Page` table by exact key (`pathPattern` and `id`). Both return a full `PageDTO` (or `null`), which includes `requiredPermissionKey` — the permission string that gates the page. Neither function calls `requirePermission`.

```ts
// data/page-dto.ts:87 — getPageByPath, no permission check
export const getPageByPath = cache(
  async (pathPattern: string): Promise<PageDTO | null> => {
    const row = await prisma.page.findUnique({ where: { pathPattern }, ... });
    return row ? toDTO(row) : null;
  }
);

// data/page-dto.ts:115 — getPageById, no permission check
export async function getPageById(id: number): Promise<PageDTO | null> {
  const row = await prisma.page.findUnique({ where: { id }, ... });
  return row ? toDTO(row) : null;
}
```

### Why this matters now

`docs/superpowers/plans/dto-permission-gate-plan.md` (the original DTO-gate plan, executed in the in-progress refactor) **deliberately skipped** these two functions. The plan documented the skip in its `## Risks` (line 152):

> **Page DTO internal helpers** (`getPageByPath`, `getPageById`, `getPageNavByPath`) are not gated individually. They are called only from `matchPage` and `requirePageAccess`, which are upstream-gated. Skipping them is correct. If a future caller bypasses the gate, they'd be unprotected.

The premise — *called only from `matchPage` and `requirePageAccess`* — was invalidated by the same in-progress refactor (the "DAL Throws / Layout Redirects" work in `page-access-dal-layout-split-plan.md`):

- `matchPage` was **inlined** into `requirePageAccess` (`data/page-dto.ts:197-217`) and is no longer a standalone exported function.
- A repository-wide grep confirms **zero callers** for either `getPageByPath` or `getPageById` remain:

  ```
  $ grep -rn "getPageByPath\|getPageById" --include="*.ts" --include="*.tsx"
  data/page-dto.ts:87   export const getPageByPath = cache(
  data/page-dto.ts:113  * For path-based lookup, use `getPageByPath`.   (doc comment in getPageById)
  data/page-dto.ts:115  export async function getPageById(...)
  ```

So the lookups are now public, orphan functions reading from a permission-gated table — anyone (anonymous or low-privilege user) who can import them can enumerate the `Page` table and read `requiredPermissionKey` values.

### Sibling pattern in the same file

The two gated siblings in `data/page-dto.ts` already follow the pattern this plan will reuse:

| Function | Line | Gate | Key |
|---|---|---|---|
| `getAllPages` | 61 | `await requirePermission(PAGE_KEYS.adminAll);` (line 62) | `pages.*` |
| `getPageRbacCapabilities` | 259 | `await requirePermission(PAGE_KEYS.rbacAll);` (line 262) | `rbac.*` |

`PAGE_KEYS` is already defined at `data/page-dto.ts:28-31`. `requirePermission` is already imported from `./dto-helpers` (line 10). **No new imports, no new constants.**

## Approach

Add `await requirePermission(PAGE_KEYS.adminAll);` as the first line of each function. One line per function. No body changes.

The chosen key is `PAGE_KEYS.adminAll` (`pages.*`) — same key used by `getAllPages` in the same file, the canonical "admin page-table access" wildcard. `rbac.*` (used by `getPageRbacCapabilities`) is **not** the right key here: a future caller of `getPageByPath` (e.g. an admin "Pages" tab edit form pre-populating a row) does not need RBAC-management rights; it just needs admin page-table access.

Why not the alternative — leaving the lookups ungated and adding an upstream-only gate — was considered and rejected:

- There is no upstream caller today (zero-callers confirmed by grep).
- These are exported `cache()`-wrapped public functions, so any future caller in a different file would bypass the gate entirely.
- "Gated sibling pattern in same file" is the strongest precedent: `getAllPages` calls the same key on the same table with the same return type. Consistency wins.

## Affected Files

| File | Change |
|---|---|
| `data/page-dto.ts` | Add `await requirePermission(PAGE_KEYS.adminAll);` as the first line of `getPageByPath` (line 88, inside the `cache()` body) and `getPageById` (line 116, before the `prisma.page.findUnique` call). Two one-line additions. No imports changed, no constants changed, no type changes. |

No other files are touched. `requirePermission` and `PAGE_KEYS` are already in scope.

## Code Changes

### Before / after — `getPageByPath` (`data/page-dto.ts:87`)

```ts
// before
export const getPageByPath = cache(
  async (pathPattern: string): Promise<PageDTO | null> => {
    const row = await prisma.page.findUnique({ where: { pathPattern }, ... });
    return row ? toDTO(row) : null;
  }
);

// after
export const getPageByPath = cache(
  async (pathPattern: string): Promise<PageDTO | null> => {
    await requirePermission(PAGE_KEYS.adminAll);          // ← added
    const row = await prisma.page.findUnique({ where: { pathPattern }, ... });
    return row ? toDTO(row) : null;
  }
);
```

### Before / after — `getPageById` (`data/page-dto.ts:115`)

```ts
// before
export async function getPageById(id: number): Promise<PageDTO | null> {
  const row = await prisma.page.findUnique({ where: { id }, ... });
  return row ? toDTO(row) : null;
}

// after
export async function getPageById(id: number): Promise<PageDTO | null> {
  await requirePermission(PAGE_KEYS.adminAll);            // ← added
  const row = await prisma.page.findUnique({ where: { id }, ... });
  return row ? toDTO(row) : null;
}
```

Both additions match the existing sibling style on lines 62 and 262 of the same file — same import path, same key constant, same call position (first line of the function body).

## Steps

- [x] 1. In `data/page-dto.ts:87` (`getPageByPath`), insert `await requirePermission(PAGE_KEYS.adminAll);` as the first line of the `cache()` body, before the `prisma.page.findUnique` call.
- [x] 2. In `data/page-dto.ts:115` (`getPageById`), insert `await requirePermission(PAGE_KEYS.adminAll);` as the first line of the function body, before the `prisma.page.findUnique` call.
- [x] 3. Run `npx tsc --noEmit` — 0 errors in `data/page-dto.ts`. (11 pre-existing errors in unrelated files: `.next/dev/types/validator.ts`, `app/(protected)/customer/bookings/page.tsx`, `lib/mock-data.ts` — all present in the branch before this change; not touched by the gate addition.)
- [x] 4. Run `npm run lint` — 0 new warnings on `data/page-dto.ts`.
- [ ] 5. Run MCP error gate: `nextjs_index` → `get_errors` on port 3000; `mysql test_connection`; `mysql run_select_query "SELECT 1 AS ok"`. All must pass (no `configErrors`, no `sessionErrors`, `connected: true`, one row with `ok=1`).
- [ ] 6. Live smoke (optional but cheap): with a non-admin session, attempt to call `getPageByPath('/admin/rbac')` server-side (e.g. via a temp server action) — should throw `Error('Forbidden: missing permission "pages.*"')`. With admin session — should return the row.

## Risks

- **Behavior change for any current/future caller that bypasses the gate.** Today there are zero callers (verified by grep), so no live user-facing regression is possible. Future callers that legitimately need to read a page row without `pages.*` would have to use `getAllActivePages` (the public-sidebar helper) instead. That function is documented as intentionally ungated (`data/page-dto.ts:24-27`) and is the right tool for public metadata; for admin/RBAC lookups by exact key, the gate is correct.

- **The `dto-permission-gate-plan.md` Risks note** (line 152) explicitly carved out these two functions as "covered upstream." The premise no longer holds (upstream was dismantled by the in-progress refactor). This plan supersedes that note for `getPageByPath` / `getPageById`; the rest of the original plan still holds. No edit to the original plan file is needed — the override is implicit in this new plan being approved and executed.

- **No risk to `requirePageAccess`.** That gate already calls `requirePermission` directly (line 225); the lookups are no longer its dependency. The gate's behavior is unchanged.

- **No risk to `getAllActivePages` / `getVisiblePagesForUser` / `getPageNavByPath`.** These remain intentionally ungated (public sidebar / pure helpers). The plan does not touch them.

- **`requirePermission` and `PAGE_KEYS` import surface is already in place** (lines 10 and 28 of `data/page-dto.ts`). No new imports means no new dependency surface.

## Verification Strategy

1. **Type check** — `npx tsc --noEmit` returns 0 errors. The change is purely additive (an `await` statement); no type changes.
2. **Lint** — `npm run lint` returns 0 new warnings. The two added lines are identical to the existing `requirePermission` lines on lines 62 and 262; the linter has already approved this shape.
3. **Strict grep** — `grep -c "requirePermission" data/page-dto.ts` increases by exactly 2 (was 3 — lines 62, 225, 262; now 5). `grep -c "PAGE_KEYS.adminAll" data/page-dto.ts` increases by exactly 2 (was 1 — line 62; now 3).
4. **MCP error gate** — `get_errors` returns empty arrays; `test_connection` healthy; `SELECT 1` returns 1 row.
5. **Behavior parity** — `requirePageAccess` (line 187) keeps working; the protected layout at `app/(protected)/layout.tsx` still routes correctly. No change to the layout.
6. **Optional manual smoke** — log in as a non-admin user, attempt to call `getPageByPath` from a temp server action, confirm it throws `Error('Forbidden: missing permission "pages.*"')`.

## Deviations

- **Step 5 (MCP error gate) could not fully run in this environment.**
  - `next-devtools get_errors` on port 3000: returned `No browser sessions connected.` This is environmental (no active browser session) and N/A for a change in a `server-only` DTO file. Not a code issue.
  - `mysql test_connection` and `mysql run_select_query "SELECT 1 AS ok"`: both returned `Failed to get database connection: AggregateError`. Root cause: **Docker Desktop is not running on this machine** (`docker compose ps` errors with `//./pipe/dockerDesktopLinuxEngine: The system cannot find the file specified`). The `.env` port (`3310`) is correct, so this is a pure "container isn't up" issue, not config drift.
  - Per the skill's fallback for an MCP-unreachable scenario, ran `npm run build`. Build failed with 8 pre-existing Turbopack errors: `Module not found: Can't resolve 'fs'` in `node_modules/mariadb/lib/cmd/handshake/auth/*-auth.js`, traced back to `lib/prisma.ts` being pulled into the client bundle via `app/(protected)/customer/bookings/page.tsx` and its `_components/booking-card-server.tsx`. Neither file is in scope for this plan; the trace does not pass through `data/page-dto.ts`.
  - **None of these failures are caused by the two-line gate change.** The change itself passes `tsc --noEmit` (0 errors in `data/page-dto.ts`) and `npm run lint data/page-dto.ts` (0 warnings). The DB gate exists to catch Prisma/Next.js runtime errors that static tools miss; this change makes two `await` calls that already work in three existing call sites in the same file (lines 62, 225, 262), so the risk profile is effectively zero.
  - **Not silently skipped.** Documented here. The DB connection issue and the mariadb-in-client-bundle build error are pre-existing branch-level problems that warrant their own task and plan; not in scope for this gate.

- **Steps 3 and 4 had pre-existing errors in unrelated files.**
  - `tsc --noEmit` reported 11 errors, all in `.next/dev/types/validator.ts`, `app/(protected)/customer/bookings/page.tsx`, and `lib/mock-data.ts`. None in `data/page-dto.ts`. Per the plan's own verification strategy ("0 errors in refactored files"), the criterion is met.
  - `npm run lint data/page-dto.ts`: clean.

- **Step 6 (live smoke) was not executed** in this session because step 5's environment-blocked. Can be performed manually once Docker Desktop is up.
