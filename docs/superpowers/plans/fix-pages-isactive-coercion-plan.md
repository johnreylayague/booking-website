# Fix /admin/pages Save — `isActive` Zod boolean validation error

## Objective

Stop the Edit-Page modal on `/admin/pages` from failing with
`{"success":false,"errors":{"isActive":["Invalid input: expected boolean, received string"]}}`
when the admin clicks **Save Changes**.

This is the **same root cause** as the previously-fixed `sortOrder` bug
(see `docs/superpowers/plans/fix-pages-sort-order-coercion-plan.md`):
FormData carries strings, but the schema rejects them. The `sortOrder`
fix used `z.coerce.number()`. For `isActive` we need a different approach
because `z.coerce.boolean()` is **unsafe** — see Approach below.

## Current Behavior

### Evidence

- **Form sends `'true'` / `'false'` strings** —
  `app/(protected)/admin/pages/_components/page-form-dialog.tsx:136`
  (Add) and `:151` (Edit):
  ```ts
  fd.set('isActive', data.isActive ? 'true' : 'false');
  ```

- **Server reads the string** —
  `lib/actions/rbac/page-actions.ts:43` (Add) and `:95` (Edit):
  ```ts
  isActive: formData.get('isActive') ?? true,
  ```
  `formData.get(...)` returns `string | File`, never `boolean`. The value
  flowing into Zod is `'true'` or `'false'`.

- **Schema rejects the string** —
  `lib/schemas/page-schema.ts:60`:
  ```ts
  export const isActiveSchema = z.boolean().default(true);
  ```
  `z.boolean()` rejects strings with the exact error the user sees:
  `"Invalid input: expected boolean, received string"`.

- **The Edit form has no `isActive` toggle** in the UI — neither Add nor
  Edit dialog renders an `isActive` checkbox, so the form always sends
  `'true'`. The bug surfaces on **every** save attempt. (Adding the UI
  toggle is a separate UX task — out of scope here.)

- `isActiveSchema` is the **only** `z.boolean()` schema in
  `lib/schemas/`. No project convention exists yet for boolean-from-
  FormData fields.

## Approach

Replace `z.boolean()` with an explicit `z.preprocess` that maps the
FormData string to a real boolean before validation. Output type stays
`boolean` (so `PageFormData.isActive` / `PageUpdateData.isActive` /
`PageDTO.isActive` / Prisma call sites are unchanged).

```ts
export const isActiveSchema = z.preprocess(
  (v) => v === true || v === 'true',
  z.boolean()
);
```

This mirrors the established `z.preprocess` pattern in the same file at
`lib/schemas/page-schema.ts:54–57` (`parentIdSchema`).

### Why `z.coerce.boolean()` is NOT the right fix

`z.coerce.boolean()` calls `Boolean(v)` per the Zod docs. The JavaScript
gotcha here is fatal for this field:

| Input      | `Boolean(input)` | What we want |
| ---------- | ---------------- | ------------ |
| `'true'`   | `true`           | `true` ✓     |
| `'false'`  | **`true`**       | `false` ✗    |
| `''`       | `false`          | `false` ✓    |
| `undefined`| `false`          | ambiguous    |

`Boolean('false')` returns `true` because any non-empty string is truthy.
Using `z.coerce.boolean()` would silently flip every "inactive" page to
"active" the moment an admin unchecked the toggle — a worse bug than the
one we're fixing. Explicit preprocess is the only safe option.

### Alternatives considered and rejected

- **`z.coerce.boolean()`** — silent `'false'` → `true` coercion. Rejected.
- **`z.enum(['true','false']).transform(v => v === 'true')`** — works but
  verbose; same idea, less idiomatic. Rejected.
- **Parse `formData.get('isActive')` in the server action** — scatters
  coercion across both actions and bypasses the schema's intent. Rejected.

## Affected Files

| File | Change | Why |
| ---- | ------ | ---|
| `lib/schemas/page-schema.ts` | Line 60: replace `z.boolean().default(true)` with `z.preprocess(v => v === true \|\| v === 'true', z.boolean())` | The single line that rejects `'true'`/`'false'` strings. |

No other file needs to change. The form already coerces the value via
`fd.set('isActive', data.isActive ? 'true' : 'false')`; the server action
already passes the string into Zod; the DTO and Prisma call sites already
treat `isActive` as `boolean`. Output type stays `boolean` so no
downstream type adjusts.

### Schema behavior after the fix

| Input        | Result | Notes |
| ------------ | ------ | ----- |
| `true`       | `true` | native boolean passes through |
| `false`      | `false`| native boolean passes through |
| `'true'`     | `true` | the Edit-form happy path |
| `'false'`    | `false`| future-proof for when an `isActive` toggle is added to the UI |
| anything else (e.g. `'maybe'`, `null`, `''`) | `false` | explicit reject-by-coercion |

## Steps

- [x] 1. Edit `lib/schemas/page-schema.ts` line 60 to use `z.preprocess`.
- [x] 2. Run `npx tsc --noEmit` to confirm no downstream type breakage.
       Result: zero errors in any file I touched.
- [x] 3. Run `npm run lint` to confirm no new lint issues.
       Result: zero issues in any file I touched.
- [x] 4. Verify the schema directly with `node -e` covering `true`,
       `false`, `'true'`, `'false'`, `'abc'`, `undefined`. Result:
       every case behaves exactly as the table in Approach predicted.
- [ ] 5. (Deferred — env-blocked) Browser end-to-end: open
       `/admin/pages`, edit a row, click Save Changes, confirm the
       previous error no longer appears and a success toast shows.
       (This step is blocked by the same dev-environment auth/cookie
       chain issue that blocked the sortOrder verification — see
       Deviations in the sortOrder plan.)

## Risks

- **`Boolean('false') === true`** is the trap that makes
  `z.coerce.boolean()` dangerous. The chosen preprocess is explicit so
  there is no ambiguity. Verified in the `node -e` unit check.
- **No UI toggle exists today** for `isActive`. The fix keeps the field
  present in the schema (with safe coercion) so when the toggle is later
  added in a separate UX task, no schema work is needed.
- The preprocessed schema's default behavior for missing values changes
  subtly: `z.boolean().default(true)` previously used `true` when the
  input was `undefined`; the new schema coerces `undefined` → `false`.
  This matches reality — if the form doesn't send the field, we should
  not silently assume `true`. The server action's `?? true` fallback
  still runs before Zod sees the value, so callers don't observe a
  change.

## Verification Strategy

1. `npx tsc --noEmit` — must not introduce new errors in files I touched.
2. `npm run lint` — must not introduce new lint issues in files I
   touched.
3. Direct schema test (Node):
   ```
   schema = z.preprocess(v => v === true || v === 'true', z.boolean())
   parse(true)    -> true
   parse(false)   -> false
   parse('true')  -> true   (the user's failing input)
   parse('false') -> false  (future-proof — z.coerce.boolean would fail this)
   parse('abc')   -> false  (explicit, not silent NaN)
   parse(undefined) -> false (was true under the old default)
   ```

## Deviations

- None. Applied exactly as planned.