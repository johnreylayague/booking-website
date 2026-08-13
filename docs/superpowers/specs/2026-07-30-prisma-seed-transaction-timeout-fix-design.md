# Prisma Seed Transaction Efficiency Fix Design

## Problem

`npx prisma db seed` runs `npx tsx prisma/seed.ts` and can fail inside the interactive `prisma.$transaction(async (tx) => { ... })` block with Prisma error `P2028`. The observed transaction exceeded Prisma's default 5000 ms timeout while executing sequential `rolePermission.upsert()` calls.

The seed currently performs 19 sequential permission upserts, 12 sequential role/group/group-role upserts, and 27 sequential role-permission upserts. The role-permission loop is where cumulative transaction time crossed the five-second limit; the individual upsert was valid, but the transaction had already expired.

Prisma's transaction guidance recommends keeping interactive transactions short because long-running transactions hurt performance and can cause deadlocks. The generated Prisma client supports `RolePermission.createMany()` with `skipDuplicates`, and the schema's `@@unique([roleId, permissionId])` constraint provides the duplicate key used for idempotency.

## Decision

Use both query batching and an explicit timeout:

1. Replace the 27 sequential `rolePermission.upsert()` calls with one `rolePermission.createMany({ data, skipDuplicates: true })` call.
2. Retain the existing `{ timeout: 30000 }` interactive transaction option as a safety margin for slow development database connections.

Batching addresses the root cause by reducing database round-trips. The timeout remains defensive rather than serving as the only fix.

## Scope

Modify only `prisma/seed.ts`:

- Build all role-permission link records from `ROLE_PERMISSION_KEYS` and the seeded role IDs.
- Insert those records with one `tx.rolePermission.createMany()` call using `skipDuplicates: true`.
- Keep the existing 30-second transaction timeout.

Do not modify:

- `prisma.config.ts`
- `prisma/schema.prisma`
- `lib/auth/permissions-seed.ts`
- Migration files or generated Prisma client files
- Permission, role, group, or user seed definitions
- Dependencies

## Architecture and Execution Flow

```text
npx prisma db seed
  -> Prisma reads prisma.config.ts
  -> Prisma runs npx tsx prisma/seed.ts
  -> seed.ts validates database environment variables
  -> seed.ts opens one transaction with timeout: 30000 ms
       -> upserts 19 permissions and records their IDs
       -> upserts four roles
       -> upserts four groups
       -> upserts four group-role links
       -> builds 27 role-permission records in memory
       -> inserts all role-permission records in one createMany query
            -> skipDuplicates uses the roleId/permissionId unique constraint
       -> seeds configured admin and staff users when absent
       -> seeds the test customer when absent
  -> transaction commits
  -> Prisma disconnects in finally
```

The transaction remains atomic: any failure rolls back all seed operations performed in that run.

## Components

### Role-to-ID mapping

Create an in-memory mapping from each `ROLE_PERMISSION_KEYS` key to its seeded role ID. This keeps the permission definitions as the source of truth and avoids duplicating role assignments.

### Batched link construction

Flatten each role's permission keys into records containing `roleId` and the corresponding `permissionId` returned by `permByKey()`. Missing permission keys continue to throw the existing explicit `Permission not found: <key>` error before the database insert.

### Batched insert

Call `tx.rolePermission.createMany()` once with the flattened records and `skipDuplicates: true`. The existing composite unique constraint makes repeated seed runs idempotent without issuing one upsert per link.

## Error Handling

No error-handling behavior changes:

- Missing environment variables still throw the existing explicit validation error.
- Missing permission mappings still throw before role-permission insertion.
- Prisma transaction failures still reach `main().catch(...)` and exit with code 1.
- `prisma.$disconnect()` still runs in `finally`.
- A failed batch causes the entire transaction to roll back.

## Verification

1. Review the focused diff and confirm only the intended `prisma/seed.ts` seed logic changed.
2. Run ESLint against `prisma/seed.ts`.
3. Run the project's relevant static TypeScript/build check if required by existing scripts.
4. Run `npx prisma db seed` twice against the development database:
   - First run completes without `P2028`.
   - Second run also completes and creates no duplicate role-permission links.
5. Confirm the transaction retains `{ timeout: 30000 }`.

## Sources

- [Prisma transactions](https://www.prisma.io/docs/orm/prisma-client/queries/transactions)
- [Prisma CRUD and createMany](https://www.prisma.io/docs/orm/prisma-client/queries/crud)
- [MariaDB INSERT IGNORE](https://mariadb.com/docs/server/reference/sql-statements/data-manipulation/inserting-loading-data/insert-ignore)
