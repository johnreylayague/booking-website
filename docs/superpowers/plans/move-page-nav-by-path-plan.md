# Move `getPageNavByPath` to page-service + give it a named shape

## Objective

Move `getPageNavByPath` from `data/page-dto.ts` to `lib/services/page-service.ts` and give its return an explicit named shape (`PageNavByPath = Record<string, PageNavDTO>`), per the user's directive: *"currently it just returns the map, no shape at all, it should return key value — we know the key value or shape."*

The function currently violates the DTO file's stated contract — *"Every function is a thin wrapper around `prisma.page.*`"* — because it's a wrapper around `findAllActivePages` (another DTO), not `prisma.page.*`.

## Current Behavior

`data/page-dto.ts:191-200`:

```ts
// (banner comment at 177-189 is for the path-matching primitives in dto-helpers.ts)

/**
 * Build a `PageNavDTO` map keyed by pathPattern. Useful for the sidebar
 * to look up displayName/requiredPermission without a second DB query.
 */
export async function getPageNavByPath(): Promise<Map<string, PageNavDTO>> {
  const pages = await findAllActivePages();
  const map = new Map<string, PageNavDTO>();
  for (const p of pages) map.set(p.pathPattern, p);
  return map;
}
```

Issues:
1. **Wrong layer** — `data/page-dto.ts` is the prisma-wrapper layer; this function wraps another DTO. Belongs in the service layer.
2. **Opaque return type** — `Map<string, PageNavDTO>` is structurally typed but `Map` isn't JSON-serializable and the shape isn't named (callers can't reference `PageNavByPath` in their own type signatures).
3. **Uncached** — `findAllActivePages()` is wrapped in React `cache()`; this wrapper isn't. Repeated calls in one request re-build the Map. (Becomes a non-issue once moved: the source cache already deduplicates the DB hit. Building the object is cheap. Skipping `cache()` here for consistency with the rest of `page-service.ts`, which doesn't use `cache()`.)

**Zero consumers in the source tree.** `git grep "getPageNavByPath"` returns only the definition (line 195). Safe to move.

## Approach

1. Add `PageNavByPath` type alias to `lib/dto/page.ts` (alongside the other page DTOs: `PageDTO`, `PageNavDTO`, `PageMatchDTO`, `PageRbacCapabilities`).
2. Add the function to `lib/services/page-service.ts`. Body becomes a one-liner using `Object.fromEntries(...)`. JSDoc explains purpose.
3. Delete the function + its banner section comment from `data/page-dto.ts`. The orphaned "scoreSpecificity / matchGlob in dto-helpers.ts" comment at lines 188-189 stays — it's about path-matching primitives that the gate in page-service uses.

## Affected Files

| File | Change |
|---|---|
| `lib/dto/page.ts` | Add `export type PageNavByPath = Record<string, PageNavDTO>;` after the existing `PageMatchDTO` definition. |
| `lib/services/page-service.ts` | Import `PageNavByPath` (extend the existing `@/lib/dto/page` import). Add `export async function getPageNavByPath(): Promise<PageNavByPath>` with a JSDoc. |
| `data/page-dto.ts` | Delete the `// Path matching` section banner (lines 177-179) + the JSDoc + the function (lines 181-200). Keep the "(scoreSpecificity and matchGlob are in data/dto-helpers.ts...)" comment if it stays in a sensible location; otherwise delete it too. |
| (other) | No change. No consumers to update. |

## Code Changes

### Before / after — `lib/dto/page.ts` (add type alias)

```ts
// before — file ends after PageRbacCapabilities
export interface PageRbacCapabilities {
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}
```

```ts
// after — appended below PageRbacCapabilities

/**
 * Map of `pathPattern` → nav entry, for O(1) sidebar lookups by path.
 * Plain object (not `Map`) so it's JSON-serializable for client
 * components / `useState` payloads.
 */
export type PageNavByPath = Record<string, PageNavDTO>;
```

### Before / after — `lib/services/page-service.ts` (add function)

```ts
// before — file ends after getPageRbacCapabilities
export async function getPageRbacCapabilities(
  userId: string
): Promise<PageRbacCapabilities> {
  await requirePermission(PAGE_KEYS.rbacAll);
  const [canCreate, canUpdate, canDelete] = await Promise.all([
    can(userId, PERMISSIONS.RBAC_CREATE),
    can(userId, PERMISSIONS.RBAC_UPDATE),
    can(userId, PERMISSIONS.RBAC_DELETE),
  ]);
  return { canCreate, canUpdate, canDelete };
}
```

```ts
// after — appended below getPageRbacCapabilities

/**
 * O(1) `pathPattern` → nav-entry lookup. Used by the sidebar / nav
 * to resolve a current path's display info without a second DB query.
 *
 * The source `findAllActivePages()` is itself `cache()`-wrapped, so
 * repeated calls within the same request cost 1 DB query.
 */
export async function getPageNavByPath(): Promise<PageNavByPath> {
  const pages = await findAllActivePages();
  return Object.fromEntries(pages.map((p) => [p.pathPattern, p]));
}
```

Also extend the existing `import type { PageDTO, PageMatchDTO, PageRbacCapabilities } from '@/lib/dto/page';` line to include `PageNavByPath`.

### Before / after — `data/page-dto.ts` (delete function)

```ts
// before — lines 177-200
// ─────────────────────────────────────────────────────────────────────────────
// Path matching
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Higher score = more specific = tried first.
 *   /admin/courts/*  →  2 literal + 1 wildcard  =  20 - 1 = 19
 *   /admin/courts    →  2 literal + 0 wildcard  =  20 - 0 = 20
 *   /admin/*         →  1 literal + 1 wildcard  =  10 - 1 =  9
 *   /admin/**        →  1 literal + 2 wildcards =  10 - 2 =  8
 */
// (scoreSpecificity and matchGlob are in data/dto-helpers.ts; the gate
// in lib/services/page-service.ts uses them to score + match.)

/**
 * Build a `PageNavDTO` map keyed by pathPattern. Useful for the sidebar
 * to look up displayName/requiredPermission without a second DB query.
 */
export async function getPageNavByPath(): Promise<Map<string, PageNavDTO>> {
  const pages = await findAllActivePages();
  const map = new Map<string, PageNavDTO>();
  for (const p of pages) map.set(p.pathPattern, p);
  return map;
}
```

```ts
// after — section deleted entirely. The "scoreSpecificity and matchGlob" pointer
// is no longer needed here (nothing in this file uses path matching); it's
// preserved inside page-service.ts where the gate actually consumes them.
```

## Steps

- [x] 1. Add `export type PageNavByPath = Record<string, PageNavDTO>` to `lib/dto/page.ts` (after `PageRbacCapabilities`), with JSDoc.
- [x] 2. In `lib/services/page-service.ts`, extend the existing `@/lib/dto/page` import to include `PageNavByPath`.
- [x] 3. Append `getPageNavByPath` to `lib/services/page-service.ts` (after `getPageRbacCapabilities`). Use `Object.fromEntries` for the conversion.
- [x] 4. Delete the `// Path matching` section (banner + JSDoc + function) from `data/page-dto.ts`.
- [ ] 5. Verify — `npx tsc --noEmit` returns 0 new errors (12 pre-existing baseline). `npm run lint` returns 0 new problems (36 pre-existing baseline). MCP error gate: `get_errors` empty, `test_connection` healthy, `SELECT 1` returns 1.

## Risks

- **`Map` → `Record` is a behavior change** for any hypothetical caller that uses Map-only methods (`.get`, `.has`, `.set`, `.entries`). Risk is zero because there are no callers (verified via `git grep`). If a caller appears later, they'll get a `Record` instead — they should use bracket access / `Object.entries` / `Object.fromEntries`.
- **No auth check** — the function reads a public DTO (`findAllActivePages`) so no `requirePermission` is needed. It deliberately doesn't go through the gate. Same as `getVisiblePagesForUser` (which takes `userId | undefined` and returns `[]` for anonymous). No auth risk.
- **Service file convention** — every other function in `page-service.ts` does auth. This one doesn't. Acceptable because the data is public (active pages only). Documented via JSDoc.
- **`PageNavByPath` naming** — could collide with future types. None exist. Safe.
- **Header comment in `data/page-dto.ts`** — the file's docstring (lines 6-17) doesn't reference `getPageNavByPath`, so no comment cleanup needed there. The orphaned "Path matching" banner goes away.

## Verification Strategy

1. **Type check** — `npx tsc --noEmit` returns 0 new errors. The 12 pre-existing errors in `.next/{dev,types}/validator.ts`, `app/(protected)/customer/bookings/page.tsx`, `app/(public)/courts/[id]/page.tsx`, `lib/mock-data.ts` are out of scope.
2. **Lint** — `npm run lint` returns 0 new warnings. The 36 pre-existing problems are out of scope.
3. **MCP error gate** — `get_errors` returns `{"configErrors":[],"sessionErrors":[]}`; `test_connection` healthy; `SELECT 1` returns 1.
4. **Grep** — `git grep "getPageNavByPath"` shows the function defined only in `lib/services/page-service.ts`. `git grep "PageNavByPath"` shows it defined only in `lib/dto/page.ts`. No stale references.

## Deviations

- **Orphaned `scoreSpecificity` / `matchGlob` pointer comment removed too.** The 2-line pointer comment at `data/page-dto.ts:188-189` (which said those primitives live in `data/dto-helpers.ts` and are used by the gate in `page-service.ts`) was self-referential noise — it pointed at another file from inside the file it was commenting on, and the banner it belonged to (`// Path matching`) was the only thing in this file that didn't follow the DTO contract. The banner and pointer both went in the same edit. The gate in `page-service.ts` is unaffected; it imports `scoreSpecificity` / `matchGlob` directly from `@/data/dto-helpers` and has its own use of them.