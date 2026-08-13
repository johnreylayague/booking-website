# 3-verify — courts-gmaps

## Fix: "Encountered a script tag while rendering React component"

**Error**: React components cannot render `<script>` HTML tags — Next.js/React throws `Encountered a script tag while rendering React component` when a JSX `<script>` element (even with `dangerouslySetInnerHTML`) is part of the component tree.

**Root cause**: The original `admin-courts-map.tsx` used a `<script dangerouslySetInnerHTML>` JSX element inside the component return to bootstrap Leaflet from CDN.

**Fix applied**: Replaced the `<script dangerouslySetInnerHTML>` JSX block with a `useEffect` hook that appends the Leaflet CSS and JS CDN resources to `document.head` via `document.createElement`, then initializes the map and markers imperatively.

---

## Checks

### 1. `npm run lint` — FAIL (pre-existing errors only)

```
✖ 35 problems (17 errors, 18 warnings)
```

No new lint errors introduced by this change. All 17 errors and 18 warnings are pre-existing in other files (`lib/mock-data.ts`, `actions/`, `hooks/use-mobile.ts`, `tests/fixtures.ts`, etc.). `admin-courts-map.tsx` itself has zero lint errors.

---

### 2. `npx tsc --noEmit` — FAIL (pre-existing errors only)

```
lib/mock-data.ts(39,3): error TS2739: Type '...' is missing properties from type 'Court': uuid, venueDbId, sportTypeDbId, sportTypeName
```

Eight TypeScript errors, all in `lib/mock-data.ts` — pre-existing and unrelated to courts-gmaps. `admin-courts-map.tsx` compiles cleanly.

---

### 3. `npm run build` — FAIL (pre-existing type errors)

The build fails at the TypeScript step due to the pre-existing `lib/mock-data.ts` errors. The courts-gmaps component compiles successfully (Next.js reports "Compiled successfully in 5.7s" before the type-check phase). No new build errors introduced.

---

### 4. Next.js MCP `get_errors` on port 5000 — PASS

```
{"configErrors":[],"sessionErrors":[]}
```

Zero errors for `admin-courts-map.tsx` or the courts page in the running dev server.

---

### 5. `<script` JSX tag removed — PASS

```
$ grep -r "<script" app/(protected)/admin/courts/
No matches found
```

Both `page.tsx` and `_components/admin-courts-map.tsx` contain no `<script` JSX element. Leaflet bootstrap now uses `useEffect` + `document.createElement('script')`.

---

## What Remains Broken

- **`lib/mock-data.ts` type errors** (8 TS errors): Mock data missing `uuid`, `venueDbId`, `sportTypeDbId`, `sportTypeName` fields on `Court` objects. Pre-existing, unrelated to courts-gmaps.
- **17 pre-existing lint errors** across unrelated files (set-state-in-effect, prefer-const, rules-of-hooks, no-explicit-any).
- **React 19 + Next.js 16.2 Turbopack hydration issue** (site-wide, documented in `docs/fix/errors.md`). The courts-gmaps fix is immune to this now because Leaflet init is deferred via `useEffect` rather than inline script.

---

## Conclusion

The "Encountered a script tag while rendering React component" fix is **verified**:
- The `<script dangerouslySetInnerHTML>` JSX is gone from both files
- Zero new lint, type, or runtime errors introduced
- Next.js dev server reports no errors
- The component compiles successfully
- The remaining failures are all pre-existing, unrelated issues