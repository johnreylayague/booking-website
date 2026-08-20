# Signup Action Hardening Plan

## Goal

Fix four defects in `signup` (`actions/auth-actions.ts:33-112`) without moving it out of the action layer.

## Scope decision — logic stays in the action

Rejected an earlier proposal to extract into `services/auth-service.ts`. Rationale:

- `docs/notes/form-action-pattern.md` §1 says `services/` handles business logic **"if any"**; §4's template says **"possibly calling"** a service. Both are permissive, not mandatory.
- `docs/notes/layered-architecture.md`'s chain is `page.tsx → services/ → data/` — actions are not in that chain.
- Repo precedent: `court-actions.ts`, `operating-hours-actions.ts`, and `cashier-booking-actions.ts` all call `prisma` directly from actions.
- `bookCourt` delegates because it owns real domain logic (availability, idempotency, pricing). Signup is a linear write sequence.

The return-union contract and the client form already match the pattern (verified earlier; `tsc` clean).

---

## Defects

| # | Defect | Location | Impact |
|---|---|---|---|
| 1 | Duplicate email returns `UNAUTHORIZED` | `auth-actions.ts:100` | User gets a vague error toast instead of a field error on `email` |
| 2 | Missing `customers` group silently skipped | `auth-actions.ts:73` | Group-less user created, action still returns `SUCCESS` |
| 3 | Four sequential writes, no transaction | `auth-actions.ts:62-86` | Partial failure orphans a user with no profile/group |
| 4 | `data: {}` on SUCCESS | `auth-actions.ts:90` | Meaningless payload; `login` uses `data: null` |

### Defect 1 — evidence

`node_modules/better-auth/dist/api/routes/sign-up.mjs:207`:

```js
throw APIError.from("UNPROCESSABLE_ENTITY", BASE_ERROR_CODES.USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL);
```

HTTP 422, not 401. `form-action-pattern.md` §6 maps `CONFLICT` → `showFormError(result.message)` + `setError` per field — the correct handling for a taken email. `ConflictResult` already exists at `lib/utils/action-result.ts:88`.

---

## Steps

### 1. Widen the union — `lib/schemas/auth-schema.ts`

```diff
 export type SignupFormState =
-  | SuccessResult<Record<string, never>>
+  | SuccessResult<null>
   | ValidationResult<SignupFieldErrors>
-  | UnauthorizedResult
+  | ConflictResult<SignupFieldErrors>
   | UnexpectedResult;
```

Swap the `UnauthorizedResult` import for `ConflictResult`. Fixes defects 1 and 4 at the type level.

### 2. Rewrite the action body — `actions/auth-actions.ts`

- Keep `safeParse` → `VALIDATION` unchanged (§4).
- After `signUpEmail`, look up the `customers` group **before** any profile write; return `UNEXPECTED` when absent (defect 2).
- Wrap `createProfile` + `userGroup.upsert` + `profile.update` in `prisma.$transaction` (defect 3). Precedent: `cashier-booking-actions.ts:198`.
- `catch`: `isAPIError(error)` → `CONFLICT` with `errors: { email: [error.message] }` (defect 1).
- `return { type: SUCCESS, data: null, message: 'Account created.' }` (defect 4).
- Add `revalidatePath('/')` before returning SUCCESS (§7). **Open question** — confirm a cached route actually reflects new users; drop this if nothing is stale.

`createProfile` must accept a transaction client. Check `lib/queries/profile.ts` — if it hardcodes `prisma`, add an optional `tx` parameter.

### 3. Update the CONFLICT branch — `customer-signup-form.tsx`

```diff
-      if (result.type === ActionResult.UNAUTHORIZED) {
-        showErrorToast(result.message);
+      if (result.type === ActionResult.CONFLICT) {
+        showFormError(result.message);
+        Object.entries(result.errors).forEach(...)  // same shape as the VALIDATION branch
         return;
       }
```

Per §6. The `setError` loop is identical to the existing VALIDATION handler.

---

## Verification

1. `npx tsc --noEmit` — zero errors in `auth-actions.ts`, `auth-schema.ts`, `customer-signup-form.tsx`. (15 pre-existing errors in admin/cashier/staff login forms are out of scope — the `result?.errors` anti-pattern, §8.)
2. `npm run lint`
3. Manual: sign up with a **fresh** email → success toast, tab switches to Login; user has a profile and `customers` group membership.
4. Manual: sign up with an **existing** email → inline error on the email field, no toast.
5. DB check: no user rows without a matching profile.

## Out of scope

- Fixing the admin/cashier/staff login forms' property-presence discrimination (§8) — separate change.
- Moving `createProfile` from `lib/queries/` to `data/`.
