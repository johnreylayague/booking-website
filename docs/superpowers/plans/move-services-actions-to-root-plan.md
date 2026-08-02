# Move `lib/services/` and `lib/actions/` to project root

## Objective

Move both folders from `lib/` to the project root:

- `lib/services/` → `services/`
- `lib/actions/` → `actions/`

Then update every `@/lib/services/*` and `@/lib/actions/*` import to `@/services/*` and `@/actions/*`, and bring the workflow docs in line with the new structure.

**Note:** `actions/booking-actions.ts` already exists at the project root (a pre-existing inconsistency — it's imported from `components/shared/booking-panel-client.tsx` and `app/(protected)/customer/checkout/page.tsx`). After this plan, the whole `actions/` folder is at root and the inconsistency goes away.

## Current Behavior

```
lib/
  services/                    ← 4 files (auth + business rules layer)
    permission-service.ts
    availability-service.ts
    booking-service.ts
    page-service.ts
  actions/                     ← 13 files (server actions)
    auth-actions.ts
    court-actions.ts
    profile-actions.ts
    admin-actions.ts
    admin-bookings-actions.ts
    availability-actions.ts
    rbac/
      action-utils.ts
      group-actions.ts
      permission-actions.ts
      rbac-read.ts
      role-actions.ts
      user-rbac-actions.ts
      page-actions.ts
actions/
  booking-actions.ts           ← already at root (pre-existing inconsistency)
```

**Import sites today** (`git grep` results): 13 files import `@/lib/services/*`; 39 files import `@/lib/actions/*` (including the 13 files inside `lib/actions/` itself that import each other).

**Documentation that needs to follow the move:**
- `docs/workflow/03-developer-guide.md:25` — folder tree shows `lib/actions/`
- `docs/workflow/05-frontend-conventions.md:34, 57, 93` — `lib/actions/<feature>-actions.ts`
- `docs/workflow/06-backend-conventions.md:7, 52` — `lib/actions/...`

## Approach

Pure path rename. Mechanical steps, tsc catches every missed import.

1. **`git mv` the folders** to preserve git history:
   - `git mv lib/services services`
   - `git mv lib/actions actions` (merge into existing `actions/`)
2. **Rewrite import paths** globally: `@/lib/services/` → `@/services/`, `@/lib/actions/` → `@/actions/`. Use a `Replace` loop on every `.ts` / `.tsx` file.
3. **Update 3 docs** to drop the `lib/` prefix.
4. **Verify** with tsc + lint + MCP gate.

No file contents change — only folder location and import paths.

## Affected Files

### Files moved (17)

| Source | Destination |
|---|---|
| `lib/services/permission-service.ts` | `services/permission-service.ts` |
| `lib/services/availability-service.ts` | `services/availability-service.ts` |
| `lib/services/booking-service.ts` | `services/booking-service.ts` |
| `lib/services/page-service.ts` | `services/page-service.ts` |
| `lib/actions/auth-actions.ts` | `actions/auth-actions.ts` |
| `lib/actions/court-actions.ts` | `actions/court-actions.ts` |
| `lib/actions/profile-actions.ts` | `actions/profile-actions.ts` |
| `lib/actions/admin-actions.ts` | `actions/admin-actions.ts` |
| `lib/actions/admin-bookings-actions.ts` | `actions/admin-bookings-actions.ts` |
| `lib/actions/availability-actions.ts` | `actions/availability-actions.ts` |
| `lib/actions/rbac/action-utils.ts` | `actions/rbac/action-utils.ts` |
| `lib/actions/rbac/group-actions.ts` | `actions/rbac/group-actions.ts` |
| `lib/actions/rbac/permission-actions.ts` | `actions/rbac/permission-actions.ts` |
| `lib/actions/rbac/rbac-read.ts` | `actions/rbac/rbac-read.ts` |
| `lib/actions/rbac/role-actions.ts` | `actions/rbac/role-actions.ts` |
| `lib/actions/rbac/user-rbac-actions.ts` | `actions/rbac/user-rbac-actions.ts` |
| `lib/actions/rbac/page-actions.ts` | `actions/rbac/page-actions.ts` |

### Files with import-path rewrites (~40 sites across ~36 files)

All `@/lib/services/*` → `@/services/*` and `@/lib/actions/*` → `@/actions/*` across:
- The 17 moved files themselves (their cross-references)
- ~25 consumer files: `actions/booking-actions.ts`, `components/admin/admin-sidebar.tsx`, `components/shared/navbar.tsx`, `app/(protected)/layout.tsx`, `app/(protected)/admin/**`, `app/(public)/auth/**`, etc.

(Exact site list available via `grep -rE "@/lib/(services|actions)" --include='*.ts' --include='*.tsx'`.)

### Docs updated (3)

| File | Change |
|---|---|
| `docs/workflow/03-developer-guide.md` | Line 25: `actions/ # Server actions` moves out from under `lib/` to root level in the folder tree. |
| `docs/workflow/05-frontend-conventions.md` | Lines 34, 57, 93: drop `lib/` prefix from `lib/actions/<feature>-actions.ts`. |
| `docs/workflow/06-backend-conventions.md` | Lines 7, 52: drop `lib/` prefix from `lib/actions/...`. |

## Code Changes

No code changes — only paths. The before/after for a representative import:

```ts
// before
import { getAdminDashboardDataAction } from '@/lib/actions/admin-actions';
import { requirePageAccess } from '@/lib/services/page-service';

// after
import { getAdminDashboardDataAction } from '@/actions/admin-actions';
import { requirePageAccess } from '@/services/page-service';
```

The tsconfig `paths` alias `@/*` → `./*` already supports both `@/lib/...` and `@/actions/...`, so no tsconfig change.

## Steps

- [ ] 1. `git mv lib/services services` (creates `services/` at root, removes `lib/services/`).
- [ ] 2. `git mv lib/actions actions` (merges into the existing root-level `actions/`, removes `lib/actions/`).
- [ ] 3. Global import rewrite: `@/lib/services/` → `@/services/` and `@/lib/actions/` → `@/actions/`. Apply to all `.ts` / `.tsx` files.
- [ ] 4. Update `docs/workflow/03-developer-guide.md` (line 25 — folder tree).
- [ ] 5. Update `docs/workflow/05-frontend-conventions.md` (lines 34, 57, 93).
- [ ] 6. Update `docs/workflow/06-backend-conventions.md` (lines 7, 52).
- [ ] 7. Verify — `npx tsc --noEmit` returns 0 new errors (12 pre-existing baseline). `npm run lint` returns 0 new problems (36 pre-existing baseline). MCP error gate: `get_errors` empty, `test_connection` healthy, `SELECT 1` returns 1. Final grep: `git grep "@/lib/services"` and `git grep "@/lib/actions"` return 0 hits.

## Risks

- **Mechanical refactor touching many files** — risk is missing an import site, but tsc catches every miss.
- **`lib/services` and `lib/actions` directories must be fully removed** after the move (no leftover empty dirs). `git mv` handles this.
- **`actions/` already exists at root** with `booking-actions.ts` — `git mv lib/actions actions` should merge cleanly (no name collision because `lib/actions/` doesn't contain `booking-actions.ts`).
- **`lib/` retains** `lib/prisma.ts`, `lib/auth/`, `lib/dto/`, `lib/types.ts`, `lib/utils/`, `lib/mock-data.ts`, `lib/icons/`. None of those move.
- **Docs updated inline** — small risk of formatting drift in markdown; tsc/lint don't catch it. Manual review after step 6.
- **`@/lib/(services|actions)` could appear in unrelated strings** (e.g. doc comments, error messages) — the global grep-then-rewrite should still be safe because `@/lib/services` and `@/lib/actions` are distinctive prefixes.
- **One concern:** if any non-import string contains `@/lib/services` or `@/lib/actions`, the rewrite will replace it. Quick check: those prefixes are import-path syntax only; comments/error strings wouldn't use them. Acceptable.

## Verification Strategy

1. **Type check** — `npx tsc --noEmit` returns 0 new errors. The 12 pre-existing errors in `.next/{dev,types}/validator.ts`, `app/(protected)/customer/bookings/page.tsx`, `app/(public)/courts/[id]/page.tsx`, `lib/mock-data.ts` are out of scope.
2. **Lint** — `npm run lint` returns 0 new warnings. The 36 pre-existing problems are out of scope.
3. **MCP error gate** — `get_errors` returns `{"configErrors":[],"sessionErrors":[]}`; `test_connection` healthy; `SELECT 1` returns 1.
4. **Grep spot-checks**:
   - `git grep -E "@/lib/services" -- '*.ts' '*.tsx'` → 0 hits.
   - `git grep -E "@/lib/actions" -- '*.ts' '*.tsx'` → 0 hits.
   - `git grep -E "@/(services|actions)/"` should match the moved files + consumers.
   - `ls lib/services lib/actions` → both `No such file or directory`.
   - `ls services actions` → both populated.

## Deviations

(empty until implementation begins)