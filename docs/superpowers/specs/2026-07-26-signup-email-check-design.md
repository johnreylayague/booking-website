# Signup Email Duplicate Check — Design Spec

## Context

The current `signup` function in `lib/actions/auth-actions.ts` checks for duplicate emails on the `Profile` table. However, `better-auth`'s `signUpEmail` creates a `User` record, and the unique constraint is on `User.email`. This mismatch means duplicate emails can bypass the check and potentially cause errors from the database.

Additionally, better-auth has known issues (#8480, #4039) where it does not reliably throw on duplicate email — the explicit check is necessary.

## Change

In `lib/actions/auth-actions.ts`, line 37:

**Before:**
```ts
const existingProfile = await prisma.profile.findUnique({
  where: { email },
});
```

**After:**
```ts
const existingUser = await prisma.user.findUnique({
  where: { email },
});
```

And the error check on line 41:
**Before:**
```ts
if (existingProfile) {
```
**After:**
```ts
if (existingUser) {
```

## Data Flow

```
signup(FormData)
  └─ signupSchema.safeParse(rawData)        ← validate
       └─ prisma.user.findUnique({ email }) ← check User table (NOT Profile)
            ├─ user exists → return { errors: { email: ['Email already exists'] } }
            └─ no user    → auth.api.signUpEmail(...)
                              └─ createProfile(user.user.id, { ... })
```

## Files Affected

| File | Change |
|------|--------|
| `lib/actions/auth-actions.ts` | Replace `prisma.profile.findUnique` with `prisma.user.findUnique`, update variable name and error condition |

## No Changes Needed

- `Profile` table — no schema change, email remains on Profile for display/contact
- `User` table — already has `@@unique([email])` at schema line 138
- `createProfile` call — stays unchanged
- Error message — stays "Email already exists"
