# Seed Fix: Add Test User for Reviews

## Problem

`prisma db seed` fails with `P2003` (foreign key constraint violation) when creating `Review` records. The reviews reference `userId` values (`'user-1'`, `'user-2'`, etc.) that don't exist in the database.

## Solution

Add a single test user before the reviews section in `prisma/seed.ts`. All 5 reviews will reference this one user.

## Changes

**File: `prisma/seed.ts`**

1. Before line 163 (Reviews section), add:
```ts
const testUser = await prisma.user.create({
  data: {
    id: 'user-1',
    email: 'test@example.com',
    name: 'Test User',
  },
});
```

2. Update each review's `userId` to use `testUser.id` instead of hardcoded strings:
```ts
userId: testUser.id,
```

Since all 5 reviews share the same user, the reviews array becomes:
```ts
const reviews = [
  { courtId: court1.id, userId: testUser.id, rating: 4.5, comment: '...' },
  { courtId: court1.id, userId: testUser.id, rating: 5.0, comment: '...' },
  { courtId: court2.id, userId: testUser.id, rating: 4.0, comment: '...' },
  { courtId: court3.id, userId: testUser.id, rating: 4.8, comment: '...' },
  { courtId: court4.id, userId: testUser.id, rating: 4.2, comment: '...' },
];
```

## Notes

- This is a minimal fix to unblock seeding. The `User` model fields (`email`, `name`) are inferred from the Prisma schema.
- The test user `id: 'user-1'` matches the first hardcoded `userId` already in the reviews array, making the change minimal.
