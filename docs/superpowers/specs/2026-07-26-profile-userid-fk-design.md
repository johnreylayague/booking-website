# Profile userId FK — Design Spec

## Goal

Link `Profile` to `User` via a proper foreign key (`userId`) so `getProfile()` returns the correct profile for the authenticated user.

## Background

- `User.id` is a nanoid string (e.g. `e5q1xHHA7FHGfZLxyxWK23CxMZwju8bL`)
- `Profile.uuid` is a UUID (`ffc3c5b0-57ea-4210-be61-f97b881478b1`) — they don't match
- `getProfile()` was using `where: { uuid: session.user.id }` which returned `null` for all users
- `Profile` now has a `userId` field (`String`, `unique`) with an FK to `User.id`

## Schema Changes (applied manually via migration)

```prisma
model Profile {
  userId String @unique
  user   User   @relation(fields: [userId], references: [id], onDelete: Cascade)
  // ... existing fields
}

model User {
  profile Profile?
  // ... existing fields
}
```

## Changes

### `lib/queries/profile.ts`

- `getProfile()` — change `where: { uuid: session.user.id }` → `where: { userId: session.user.id }`
- `createProfile(data)` — add `userId: string` to params, pass to `prisma.profile.create()`

### `lib/actions/auth-actions.ts`

- Capture user object from `auth.api.signUpEmail()` response
- Pass `userId: user.id` to `createProfile()`

```ts
const user = await auth.api.signUpEmail({
  body: { email, password, name },
});
await createProfile({
  userId: user.id,
  fullName: name,
  email,
  phoneNumber: phone || '',
  profileStatus: ProfileStatus.ACTIVE,
});
```

### `lib/actions/profile-actions.ts`

- Pass `userId: session.user.id` to `createProfile()` in `saveProfile()`
- Session is available via `auth.api.getSession()` — same pattern as `getProfile()`

### `prisma/generated/`

- Run `npx prisma generate` to regenerate types after migration

## Files

| File | Changes |
|------|---------|
| `lib/queries/profile.ts` | `getProfile()` lookup, `createProfile()` params |
| `lib/actions/auth-actions.ts` | Capture user ID from sign-up response |
| `lib/actions/profile-actions.ts` | Pass userId to createProfile |
| `prisma/generated/` | Regenerate types |
