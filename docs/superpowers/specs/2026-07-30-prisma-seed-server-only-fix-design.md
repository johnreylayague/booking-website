# Prisma Seed `server-only` Fix Design

## Problem

`npx prisma db seed` runs `npx tsx prisma/seed.ts` as a standalone Node.js process. The first line of `prisma/seed.ts` imports the `server-only` marker package, whose default Node.js export intentionally throws. As a result, execution stops before environment validation, Prisma initialization, or any database operation.

## Scope

Remove only the following line from `prisma/seed.ts`:

```ts
import 'server-only';
```

Keep all remaining imports, RBAC seed definitions, environment validation, Prisma adapter configuration, transaction logic, dependencies, and migrations unchanged. The `server-only` dependency remains installed because Next.js server modules elsewhere in the application still use it.

## Architecture and Execution Flow

The seed remains a standalone CLI entrypoint configured by `prisma.config.ts`.

```text
npx prisma db seed
  -> Prisma reads prisma.config.ts
  -> Prisma runs npx tsx prisma/seed.ts
  -> seed.ts loads dotenv and Prisma dependencies
  -> seed.ts validates required database environment variables
  -> Prisma executes the RBAC seed transaction
  -> Prisma disconnects in the existing finally block
```

Removing the marker restores the intended Node.js execution path without changing application runtime behavior.

## Error Handling

No error-handling behavior changes. Missing database environment variables continue to produce the existing explicit error, transaction failures continue through the existing catch handler, and Prisma continues to disconnect in `finally`.

## Verification

The assistant will run a non-database lint or type check for `prisma/seed.ts`. The assistant will not execute `npx prisma db seed`; the user will run that command manually because it writes seed records to the configured database. Success means the command passes the previous import point and proceeds to the seed's environment validation or transaction execution without the `server-only` exception.

## Files

- Modify: `prisma/seed.ts`
- Do not modify: `prisma.config.ts`, `package.json`, Prisma schema, migrations, or generated client
