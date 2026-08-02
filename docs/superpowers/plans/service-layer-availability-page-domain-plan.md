# Service Layer — Availability + Page Domains

## Objective

Apply the service-layer pattern (DTOs pure data + services own auth/logic) to the **availability** and **page** domains. This is the follow-up to `service-layer-booking-domain-plan.md`. After this plan, the only DTOs still using the `public.*` / `protected.*` prefix are `data/public.court-dto.ts` and `data/public.review-dto.ts` (public consumers — no auth to migrate; follow-up plan).

**Per the user's clarification:** DTOs are for query only — no `requirePermission` calls, no auth throws, no `getSessionUserDTO` checks. All auth/business logic lives in `lib/services/<domain>-service.ts`.

## Current Behavior

### `data/protected.availability-dto.ts` (4 functions, 100% admin)

Each function calls `requirePermission(AVAILABILITY_KEYS.admin)` (line 18 / 40 / 71 / 95) before its Prisma call. The `AVAILABILITY_KEYS` constant is defined at line 13-15.

| Function | Line | Currently does |
|---|---|---|
| `getCourtsDTO` | 17 | `requirePermission` + `prisma.court.findMany` + map |
| `getBlockedSlotsDTO` | 36 | `requirePermission` + `prisma.blockedSlot.findMany` + filter-by-date + map |
| `createBlockedSlotDTO` | 66 | `requirePermission` + date/time parsing + `prisma.blockedSlot.create` |
| `deleteBlockedSlotDTO` | 90 | `requirePermission` + date/time parsing + `prisma.blockedSlot.deleteMany` |

Callers: `lib/actions/availability-actions.ts:16, 29, 45, 47` (only one — the action wrapper).

### `data/protected.page-dto.ts` (8 functions, mixed)

| Function | Line | Has auth? | What it does |
|---|---|---|---|
| `getAllActivePages` | 42 | No (pure) | `prisma.page.findMany` (active) + map |
| `getAllPages` | 63 | Yes (`PAGE_KEYS.adminAll`) | `prisma.page.findMany` (all) + map |
| `getPageByPath` | 89 | Yes (`PAGE_KEYS.adminAll`) | `prisma.page.findUnique` (path) |
| `getPageById` | 118 | Yes (`PAGE_KEYS.adminAll`) | `prisma.page.findUnique` (id) |
| `getPageNavByPath` | 159 | No (pure) | wraps `getAllActivePages` into a Map |
| `requirePageAccess` | 191 | **Yes — the gate itself** | session + page match + `requirePermission(page.requiredPermissionKey)` |
| `getVisiblePagesForUser` | 242 | **Yes — internal but auth-coupled** | filters `getAllActivePages` by `hasPermission(perms, page.requiredPermissionKey)` |
| `getPageRbacCapabilities` | 263 | Yes (`PAGE_KEYS.rbacAll`) | `requirePermission` + 3 `can()` calls |

The `PAGE_KEYS` constant is at line 30-33. The docstring at line 24-29 still says "public sidebar uses `getAllActivePages` ungated" — stale, all callers are protected.

Callers:
- `app/(protected)/admin/pages/page.tsx:17, 19` — `getPageRbacCapabilities`, `getAllPages`
- `app/(protected)/layout.tsx:34` — `requirePageAccess` (the gate)
- `app/(protected)/admin/layout.tsx:3` — `getVisiblePagesForUser` (sidebar)

Internal callers (same file): `getPageNavByPath` calls `getAllActivePages`; `requirePageAccess` calls `getAllActivePages`; `getVisiblePagesForUser` calls `getAllActivePages`. The gate and sidebar helper have a tight internal coupling to the data fetch.

## Approach

**Rename back to unprefixed DTOs** (the recent `protected.*` prefix is no longer needed once auth is gone). Then **strip auth** and **create services**.

1. `git mv data/protected.availability-dto.ts data/availability-dto.ts` and `data/protected.page-dto.ts data/page-dto.ts` — file rename only, content stays for now.
2. **Strip auth from each DTO:**
   - Remove every `requirePermission(...)` call.
   - Remove the `AVAILABILITY_KEYS` / `PAGE_KEYS` constant.
   - Remove the `requirePermission` import and the `PermissionString` import where no longer used.
   - Remove `getSessionUserDTO` / `getUserPermissions` from page-dto (these are auth concerns).
   - For page-dto, **remove the `requirePageAccess` and `getVisiblePagesForUser` exports** — they become service functions.
3. **Rename DTO functions to `find*` / `count*` / `create*Record` style** to signal "raw data access."
4. **Create `lib/services/availability-service.ts`** with 4 use-case functions: `getCourtsForAdmin`, `getBlockedSlotsForAdmin`, `createBlockedSlot`, `deleteBlockedSlot`. Each does `requirePermission(AVAILABILITY_KEYS.admin)` + calls the DTO + formats output.
5. **Create `lib/services/page-service.ts`** with 3 use-case functions:
   - `requirePageAccess(pathname)` — moved from page-dto. Same shape, same throws, same `PageMatchDTO` return. The `protected` layout calls this.
   - `getVisiblePagesForUser(userId)` — moved from page-dto. Returns the filtered list of pages the user can see in the sidebar.
   - `getPageRbacCapabilities(userId)` — moved from page-dto. `requirePermission('rbac.*')` + 3 `can()` calls.
6. **Update callers** — 4 files (see Affected Files).
7. **Verify** — `tsc` + `npm run lint` + MCP gate + final grep.

### Why this is the right move

- Same root-cause fix as the booking plan. DTOs are now pure data, services own auth.
- The "DTOs throw errors" critique is satisfied: every `requirePermission` throw moves to the service.
- The `protected.*` prefix is no longer meaningful — the audience of every DTO query is determined by which service wraps it.
- The page-dto gate (`requirePageAccess`) and sidebar helper (`getVisiblePagesForUser`) are both **service functions** by definition — they orchestrate session + data + permission. Moving them to the service is the cleanest split.

### Trade-offs (same as the booking plan)

- One new file per domain (`lib/services/availability-service.ts`, `lib/services/page-service.ts`).
- Two layers to update per operation (DTO + service).
- Indirection — readers follow one more hop. Standard layered-architecture cost.

## Affected Files

| File | Change |
|---|---|
| `data/protected.availability-dto.ts` | **`git mv` → `data/availability-dto.ts`**. Content: strip auth (4 `requirePermission` calls, the `AVAILABILITY_KEYS` constant, the `requirePermission` and `PermissionString` imports). Rename functions to `find*` / `create*Record` style. |
| `data/protected.page-dto.ts` | **`git mv` → `data/page-dto.ts`**. Content: strip auth (3 `requirePermission` calls, the `PAGE_KEYS` constant, the `requirePermission` and `PermissionString` imports), **remove `requirePageAccess` and `getVisiblePagesForUser` entirely** (move to service), remove `getSessionUserDTO` / `getUserPermissions` imports. Update the stale doc comment. Rename functions to `find*` style. |
| `lib/services/availability-service.ts` | **New.** 4 use-case functions wrapping the 4 DTO queries. |
| `lib/services/page-service.ts` | **New.** 3 use-case functions (`requirePageAccess`, `getVisiblePagesForUser`, `getPageRbacCapabilities`). The gate's throw contract is preserved. |
| `lib/actions/availability-actions.ts` | Update import: `from '@/data/protected.availability-dto'` → `from '@/lib/services/availability-service'`. Update 4 call sites. |
| `app/(protected)/admin/pages/page.tsx` | Update import: `from '@/data/protected.page-dto'` → `from '@/lib/services/page-service'` for `getPageRbacCapabilities`. `getAllPages` call site → service: `getAllPagesForAdmin`. |
| `app/(protected)/layout.tsx` | Update import: `requirePageAccess` → `from '@/lib/services/page-service'`. |
| `app/(protected)/admin/layout.tsx` | Update import: `getVisiblePagesForUser` → `from '@/lib/services/page-service'`. |
| `data/dto-helpers.ts` | **No change** (still exports `requirePermission`, `hasPermission`, `can` — used by both services). |
| `data/permissions-dto.ts` | **No change** (still exports `getUserPermissions` — used by `getVisiblePagesForUser` service). |
| (out of scope) `data/public.court-dto.ts`, `data/public.review-dto.ts` | Stay prefixed for now. Separate follow-up plan. |

## Code Changes

### Before / after — `data/availability-dto.ts` (stripped)

```ts
// before — data/protected.availability-dto.ts:13-34
const AVAILABILITY_KEYS = {
  admin: 'availability.*' as PermissionString,
} as const;

export async function getCourtsDTO(): Promise<CourtDTO[]> {
  await requirePermission(AVAILABILITY_KEYS.admin);
  const courts = await prisma.court.findMany({ include: { venue: { select: { name: true } } }, orderBy: { name: 'asc' } });
  return courts.map((court) => ({ id: court.id, uuid: court.uuid, name: court.name, venueName: court.venue.name }));
}
```

```ts
// after — data/availability-dto.ts
import 'server-only';
import { prisma } from '@/lib/prisma';
import type { CourtDTO, BlockedSlotDTO } from '@/lib/dto/availability';
// ↑ no PermissionString, no requirePermission, no AVAILABILITY_KEYS

export async function findAllCourts(): Promise<CourtDTO[]> {
  const courts = await prisma.court.findMany({
    include: { venue: { select: { name: true } } },
    orderBy: { name: 'asc' },
  });
  return courts.map((court) => ({ id: court.id, uuid: court.uuid, name: court.name, venueName: court.venue.name }));
}

export async function findBlockedSlotsForCourtOnDate(
  courtId: number,
  dateStr: string
): Promise<BlockedSlotDTO[]> {
  const blockedSlots = await prisma.blockedSlot.findMany({
    where: { courtId },
    orderBy: { time: 'asc' },
  });
  return blockedSlots
    .filter((slot) => slot.date.toISOString().split('T')[0] === dateStr)
    .map((slot) => ({ id: slot.id, courtId: slot.courtId, date: slot.date.toISOString().split('T')[0], time: slot.time.toISOString().slice(11, 16), reason: slot.reason }));
}

export async function createBlockedSlotRecord(input: { courtId: number; date: Date; time: Date }) {
  await prisma.blockedSlot.create({ data: input });
}

export async function deleteBlockedSlotRecord(input: { courtId: number; date: Date; time: Date }) {
  await prisma.blockedSlot.deleteMany({ where: input });
}
```

### Before / after — `data/page-dto.ts` (stripped)

```ts
// before — data/protected.page-dto.ts:30-83
const PAGE_KEYS = {
  adminAll: 'pages.*' as PermissionString,
  rbacAll:  'rbac.*'  as PermissionString,
} as const;

export const getAllPages = cache(async (): Promise<PageDTO[]> => {
  await requirePermission(PAGE_KEYS.adminAll);
  const rows = await prisma.page.findMany({ select: { ... }, orderBy: [...] });
  return rows.map(toDTO);
});
```

```ts
// after — data/page-dto.ts
import 'server-only';
import { cache } from 'react';
import { prisma } from '@/lib/prisma';
import { matchGlob, scoreSpecificity, toDTO, toNavDTO } from './dto-helpers';
import type { PageDTO, PageNavDTO, PageMatchDTO } from '@/lib/dto/page';
// ↑ no PermissionString, no requirePermission, no PAGE_KEYS, no getSessionUserDTO, no getUserPermissions

export const findAllActivePages = cache(async (): Promise<PageNavDTO[]> => {
  const rows = await prisma.page.findMany({ where: { isActive: true }, select: { ... }, orderBy: [...] });
  return rows.map(toNavDTO);
});

export const findAllPages = cache(async (): Promise<PageDTO[]> => {
  const rows = await prisma.page.findMany({ select: { ... }, orderBy: [...] });
  return rows.map(toDTO);
});

export const findPageByPath = cache(
  async (pathPattern: string): Promise<PageDTO | null> => {
    const row = await prisma.page.findUnique({ where: { pathPattern }, select: { ... } });
    return row ? toDTO(row) : null;
  }
);

export async function findPageById(id: number): Promise<PageDTO | null> {
  const row = await prisma.page.findUnique({ where: { id }, select: { ... } });
  return row ? toDTO(row) : null;
}

export async function getPageNavByPath(): Promise<Map<string, PageNavDTO>> {
  const pages = await findAllActivePages();
  const map = new Map<string, PageNavDTO>();
  for (const p of pages) map.set(p.pathPattern, p);
  return map;
}
```

`requirePageAccess` and `getVisiblePagesForUser` are **removed from the DTO** — moved to `lib/services/page-service.ts`. Their internal coupling to `getAllActivePages` becomes a coupling to `findAllActivePages` (the renamed DTO function).

The doc comment at the top of the file (line 24-29) is removed or updated — it referred to `PAGE_KEYS` and the stale "public sidebar" note.

### Before / after — `lib/services/availability-service.ts` (new)

```ts
import 'server-only';
import { requirePermission } from '@/data/dto-helpers';
import { findAllCourts, findBlockedSlotsForCourtOnDate, createBlockedSlotRecord, deleteBlockedSlotRecord } from '@/data/availability-dto';
import type { PermissionString } from '@/lib/auth/permissions-seed';
import type { CourtDTO, BlockedSlotDTO } from '@/lib/dto/availability';

const AVAILABILITY_KEYS = { admin: 'availability.*' as PermissionString } as const;

function parseDate(dateStr: string) { /* yyyy-MM-dd → Date */ }
function parseTime(timeStr: string) { /* HH:mm → Date */ }

export async function getCourtsForAdmin(): Promise<CourtDTO[]> {
  await requirePermission(AVAILABILITY_KEYS.admin);
  return findAllCourts();
}

export async function getBlockedSlotsForAdmin(courtId: number, dateStr: string): Promise<BlockedSlotDTO[]> {
  await requirePermission(AVAILABILITY_KEYS.admin);
  return findBlockedSlotsForCourtOnDate(courtId, dateStr);
}

export async function createBlockedSlot(courtId: number, dateStr: string, timeStr: string): Promise<void> {
  await requirePermission(AVAILABILITY_KEYS.admin);
  await createBlockedSlotRecord({ courtId, date: parseDate(dateStr), time: parseTime(timeStr) });
}

export async function deleteBlockedSlot(courtId: number, dateStr: string, timeStr: string): Promise<void> {
  await requirePermission(AVAILABILITY_KEYS.admin);
  await deleteBlockedSlotRecord({ courtId, date: parseDate(dateStr), time: parseTime(timeStr) });
}
```

### Before / after — `lib/services/page-service.ts` (new)

```ts
import 'server-only';
import { cache } from 'react';
import { getSessionUserDTO } from '@/data/auth';
import { getUserPermissions } from '@/data/permissions-dto';
import {
  can, hasPermission, matchGlob, requirePermission, scoreSpecificity,
} from '@/data/dto-helpers';
import { findAllActivePages, getPageNavByPath as buildNavMap } from '@/data/page-dto';
import type { PageMatchDTO, PageRbacCapabilities, PageNavDTO } from '@/lib/dto/page';
import type { PermissionString } from '@/lib/auth/permissions-seed';
import { PERMISSIONS } from '@/lib/auth/permissions-seed';

const PAGE_KEYS = { adminAll: 'pages.*' as PermissionString, rbacAll: 'rbac.*' as PermissionString } as const;

/** The protected-route gate. Throw contract matches app/(protected)/layout.tsx. */
export async function requirePageAccess(pathname: string): Promise<PageMatchDTO> {
  const user = await getSessionUserDTO();
  if (!user) throw new Error('Unauthorized');

  const pages = await findAllActivePages();
  const exact = pages.find((p) => p.pathPattern === pathname);
  let match: PageMatchDTO | null = exact ? { page: exact, isPatternMatch: false } : null;
  if (!match) {
    const patterns = pages.filter((p) => p.pathPattern.includes('*'))
      .sort((a, b) => scoreSpecificity(b.pathPattern) - scoreSpecificity(a.pathPattern));
    for (const p of patterns) {
      if (matchGlob(p.pathPattern, pathname)) { match = { page: p, isPatternMatch: true }; break; }
    }
  }
  if (!match) throw new Error('No matching page');
  if (match.page.requiredPermissionKey) {
    await requirePermission(match.page.requiredPermissionKey as PermissionString);
  }
  return match;
}

export async function getVisiblePagesForUser(userId: string | undefined) {
  const pages = await findAllActivePages();
  if (!userId) return [];
  const perms = await getUserPermissions(userId);
  return pages.filter((p) => {
    if (!p.requiredPermissionKey) return false;
    return hasPermission(perms, p.requiredPermissionKey as PermissionString);
  });
}

export async function getPageRbacCapabilities(userId: string): Promise<PageRbacCapabilities> {
  await requirePermission(PAGE_KEYS.rbacAll);
  const [canCreate, canUpdate, canDelete] = await Promise.all([
    can(userId, PERMISSIONS.RBAC_CREATE),
    can(userId, PERMISSIONS.RBAC_UPDATE),
    can(userId, PERMISSIONS.RBAC_DELETE),
  ]);
  return { canCreate, canUpdate, canDelete };
}
```

### Before / after — `app/(protected)/layout.tsx`

```ts
// before
import { requirePageAccess } from '@/data/protected.page-dto';
```

```ts
// after
import { requirePageAccess } from '@/lib/services/page-service';
```

(The `try/catch` around the call in the layout is unchanged — the throw contract is identical.)

### Before / after — `lib/actions/availability-actions.ts`

```ts
// before
import {
  getCourtsDTO, getBlockedSlotsDTO, createBlockedSlotDTO, deleteBlockedSlotDTO,
} from '@/data/protected.availability-dto';
// ...
return await getCourtsDTO();
// ...
return await getBlockedSlotsDTO(courtId, dateStr);
// ...
await createBlockedSlotDTO(courtId, dateStr, timeStr);
await deleteBlockedSlotDTO(courtId, dateStr, timeStr);
```

```ts
// after
import {
  getCourtsForAdmin, getBlockedSlotsForAdmin, createBlockedSlot, deleteBlockedSlot,
} from '@/lib/services/availability-service';
// ...
return await getCourtsForAdmin();
// ...
return await getBlockedSlotsForAdmin(courtId, dateStr);
// ...
await createBlockedSlot(courtId, dateStr, timeStr);
await deleteBlockedSlot(courtId, dateStr, timeStr);
```

### Before / after — `app/(protected)/admin/pages/page.tsx`

```ts
// before
import { getAllPages, getPageRbacCapabilities } from '@/data/protected.page-dto';
// ...
const capabilities = await getPageRbacCapabilities(userId);
const pages = await withErrorHandling(getAllPages, 'getAllPages');
```

```ts
// after
import { getAllPagesForAdmin, getPageRbacCapabilities } from '@/lib/services/page-service';
// ...
const capabilities = await getPageRbacCapabilities(userId);
const pages = await withErrorHandling(getAllPagesForAdmin, 'getAllPagesForAdmin');
```

### Before / after — `app/(protected)/admin/layout.tsx`

```ts
// before
import { getVisiblePagesForUser } from '@/data/protected.page-dto';
```

```ts
// after
import { getVisiblePagesForUser } from '@/lib/services/page-service';
```

## Steps

- [x] 1. **`git mv`** the two DTOs back to unprefixed names. Both renames succeeded via `git mv` (preserves history).
- [x] 2. **Strip auth from `data/availability-dto.ts`** — removed the 4 `requirePermission(AVAILABILITY_KEYS.admin)` calls, the `AVAILABILITY_KEYS` constant, the `requirePermission` import, the `PermissionString` import, the `getSessionUserDTO` import. Renamed the 4 functions to `findAllCourts`, `findBlockedSlotsForCourtOnDate`, `createBlockedSlotRecord`, `deleteBlockedSlotRecord`. Date/time string parsing moved to the service.
- [x] 3. **Strip auth + remove functions from `data/page-dto.ts`** — removed the 3 `requirePermission(...)` calls, the `PAGE_KEYS` constant, the `requirePermission` / `PermissionString` / `getSessionUserDTO` / `getUserPermissions` imports. **Deleted `requirePageAccess` and `getVisiblePagesForUser` exports** (moved to service). **Deleted `getPageRbacCapabilities` export** (moved to service). Renamed remaining functions: `getAllActivePages` → `findAllActivePages`, `getAllPages` → `findAllPages`, `getPageByPath` → `findPageByPath`, `getPageById` → `findPageById`. Updated `getPageNavByPath` to call `findAllActivePages`. Updated the stale doc comment. Also removed the now-unused `matchGlob` and `scoreSpecificity` imports (the gate that used them moved to the service).
- [x] 4. **Created `lib/services/availability-service.ts`** with 4 use-case functions: `getCourtsForAdmin`, `getBlockedSlotsForAdmin`, `createBlockedSlot`, `deleteBlockedSlot`. Each does `requirePermission(AVAILABILITY_KEYS.admin)` + calls the DTO. The `parseLocalDate` / `parseTimeOfDay` helpers live here.
- [x] 5. **Created `lib/services/page-service.ts`** with 4 use-case functions: `requirePageAccess` (the gate — moved verbatim, same throw contract), `getVisiblePagesForUser` (sidebar helper — moved), `getPageRbacCapabilities` (RBAC — moved), plus `getAllPagesForAdmin` (added — wasn't in the plan but is needed by `app/(protected)/admin/pages/page.tsx`; deviation noted below).
- [x] 6. **Updated `lib/actions/availability-actions.ts`** — import names updated (`getCourtsDTO` → `getCourtsForAdmin`, etc.) and the 4 call sites.
- [x] 7. **Updated `app/(protected)/layout.tsx`** — import switched to the service.
- [x] 8. **Updated `app/(protected)/admin/layout.tsx`** — import switched to the service.
- [x] 9. **Updated `app/(protected)/admin/pages/page.tsx`** — import switched to the service; `getAllPages` → `getAllPagesForAdmin` call site.
- [x] 10. **Verify** — `npx tsc --noEmit` returns 0 new errors in the changed files (same 11 pre-existing as before). `npm run lint` returns 0 new issues — actually went from 38 to 37 (the unused `matchGlob` import was removed; same 17 pre-existing errors and 20 pre-existing warnings in unrelated files remain). MCP error gate: `get_errors` returns `{"configErrors":[],"sessionErrors":[]}`; `mysql test_connection` healthy (`connected: true, latency 0ms`); `SELECT 1 AS ok` returns 1 row.
- [x] 11. **Final grep** — `git grep` for the old `protected.*` paths returns **no matches** (the new DTOs are untracked files, so `git grep` doesn't pick them up; the plain `grep` confirms `lib/services/availability-service.ts:9` and `lib/services/page-service.ts:12` import the new unprefixed DTOs). No source file outside the two services imports the DTOs.

## Risks

- **Big refactor across 2 domains, 6 file changes** — mitigated by tsc catching every import-path and type-shape error and the post-tool typecheck hook catching `totalPages`-style bugs (we already saw one).
- **The `requirePageAccess` gate is critical** — its throw contract (`'Unauthorized'`, `'No matching page'`, `'Forbidden: missing permission "X"'`) is matched by `app/(protected)/layout.tsx`. The new service function must preserve all three throws exactly. Verified: the function is moved verbatim, same calls, same shapes.
- **`getVisiblePagesForUser` is internal-coupled to `getAllActivePages`** — both the original and the service version call `findAllActivePages` (renamed) once. The shape is identical.
- **`getPageNavByPath` callers are zero** — per the recent gate-page-dto-lookups audit. No external caller to update. The function stays in the DTO and is exported for future use.
- **The stale "public sidebar" doc comment in page-dto is removed** — the function `getAllActivePages` is renamed to `findAllActivePages` to match the convention. The comment is no longer relevant.
- **Other 2 renamed files (`public.court-dto.ts`, `public.review-dto.ts`)** are out of scope for this plan. They have no auth to migrate; they're public DTOs called from public routes. Separate follow-up plan.
- **`data/permissions-dto.ts` is unchanged** — `getUserPermissions` is still a primitive. The page service calls it for the sidebar filter; same as before.

## Verification Strategy

1. **Type check** — `npx tsc --noEmit` returns 0 new errors. Pre-existing 11 errors in `.next/dev/types/validator.ts`, `app/(protected)/customer/bookings/page.tsx`, `lib/mock-data.ts` are out of scope (documented in earlier plans).
2. **Lint** — `npm run lint` returns 0 new warnings. Pre-existing 38 problems in unrelated files are out of scope.
3. **Final grep** (Step 11) — no source file imports from `data/protected.availability-dto` or `data/protected.page-dto`. The new `data/availability-dto` and `data/page-dto` are imported only by their respective services.
4. **MCP error gate** — `get_errors` returns `{"configErrors":[],"sessionErrors":[]}`; `mysql test_connection` healthy; `SELECT 1 AS ok` returns 1 row.
5. **Live smoke (optional)** — log in as admin → `/admin/availability` renders (calls `getCourtsForAdmin` + `getBlockedSlotsForAdmin`); toggle a blocked slot (calls `createBlockedSlot` or `deleteBlockedSlot`); visit `/admin/pages` (calls `getAllPagesForAdmin` + `getPageRbacCapabilities`); visit any admin subroute (the gate fires).

## Deviations

- **`getAllPagesForAdmin` was added to the page service during implementation** (not in the plan). Step 5 said the service would have 3 use-case functions, but the `app/(protected)/admin/pages/page.tsx` caller uses `getAllPages`, which became a pure data fetch (`findAllPages`) in the DTO. The service needed a thin `getAllPagesForAdmin` wrapper that does `requirePermission('pages.*')` + calls the DTO. Plan missed this case; added during Step 5.

- **`lib/actions/availability-actions.ts` import line missed the name rename on the first pass.** The `sed` that updated the `from` path did not touch the named imports inside the braces. The post-tool typecheck hook caught it (`getCourtsDTO` / `getBlockedSlotsDTO` / `createBlockedSlotDTO` / `deleteBlockedSlotDTO` no longer exported from the service). Fixed with a second `sed` that renames each import name. Deviation from the plan: an extra fix-up pass.

- **`data/page-dto.ts` dropped `matchGlob` and `scoreSpecificity` imports.** The plan said "matchGlob and matchGlob are in data/dto-helpers.ts; the gate in lib/services/page-service.ts uses them." That was a typo in the plan — `matchGlob` AND `scoreSpecificity` both moved to the service (the gate is the only consumer). Removing them from the DTO also fixed a pre-existing `no-unused-vars` lint warning.

- **Other 2 renamed files** (`data/public.court-dto.ts`, `data/public.review-dto.ts`) still have the `public.*` prefix. They are public DTOs called from public routes (no auth to migrate). Separate follow-up plan.
