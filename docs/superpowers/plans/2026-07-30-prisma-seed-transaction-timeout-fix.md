# Prisma Seed Transaction Efficiency Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prevent Prisma `P2028` seed failures by batching role-permission insertion while retaining a 30-second transaction safety margin.

**Architecture:** Keep the existing atomic interactive transaction. Replace the helper that executes 27 sequential `rolePermission.upsert()` operations with an in-memory list of role/permission pairs and one `rolePermission.createMany({ skipDuplicates: true })` call; preserve the explicit `{ timeout: 30000 }` transaction option.

**Tech Stack:** TypeScript 5, Node.js/tsx, Prisma 7.8, `@prisma/adapter-mariadb` 7.8, MariaDB, ESLint

## Global Constraints

- Modify only `prisma/seed.ts` implementation logic.
- Keep the seed as one atomic transaction.
- Retain `{ timeout: 30000 }` on the transaction.
- Preserve all permission, role, group, group-role, and user seed definitions.
- Preserve the existing `permByKey()` missing-permission error.
- Do not modify `prisma.config.ts`, `prisma/schema.prisma`, `lib/auth/permissions-seed.ts`, generated Prisma files, migrations, or dependencies.
- Do not alter unrelated existing worktree changes.

## File Structure

- Modify: `prisma/seed.ts:107-124` — construct and batch-insert role-permission links.
- Verify: `prisma/seed.ts:205` — retain the existing 30-second transaction timeout; the exact line may shift after editing.
- Reference: `docs/superpowers/specs/2026-07-30-prisma-seed-transaction-timeout-fix-design.md` — approved design and execution flow.
- No new production or test files.

---

### Task 1: Batch role-permission seed records

**Files:**
- Modify: `prisma/seed.ts:107-124`
- Test: no standalone test file; this seed is an integration script whose regression is verified by static checks and two idempotent development seed executions

**Interfaces:**
- Consumes: `ROLE_PERMISSION_KEYS`, `permByKey(key: string): string`, and the seeded `adminRole`, `superAdminRole`, `staffRole`, and `customerRole` records.
- Produces: one `Array<{ roleId: string; permissionId: string }>` passed to `tx.rolePermission.createMany({ data, skipDuplicates: true })`.
- Preserves: Prisma's `@@unique([roleId, permissionId])` idempotency boundary and the transaction option `{ timeout: 30000 }`.

- [ ] **Step 1: Capture the focused pre-change state**

Run:

```bash
git status --short
git diff -- prisma/seed.ts
```

Expected: `prisma/seed.ts` already contains the independent `server-only` import removal and `{ timeout: 30000 }` change. Existing migration, CLAUDE.md, and documentation changes remain untouched.

- [ ] **Step 2: Run the precondition check**

Run:

```bash
node -e "const s=require('fs').readFileSync('prisma/seed.ts','utf8'); if(!s.includes('tx.rolePermission.upsert')) process.exit(1); if(s.includes('tx.rolePermission.createMany')) process.exit(1); console.log('sequential role-permission seed confirmed')"
```

Expected: exit code `0` and `sequential role-permission seed confirmed`, proving the old query-per-link implementation is present before the change.

- [ ] **Step 3: Replace the sequential helper with one batch insert**

Replace this block:

```ts
    async function seedRolePermissions(roleKey: keyof typeof ROLE_PERMISSION_KEYS, roleId: string) {
      const keys = ROLE_PERMISSION_KEYS[roleKey];
      for (const key of keys) {
        await tx.rolePermission.upsert({
          where: {
            roleId_permissionId: { roleId, permissionId: permByKey(key) },
          },
          update: {},
          create: { roleId, permissionId: permByKey(key) },
        });
      }
    }

    await seedRolePermissions('admin', adminRole.id);
    await seedRolePermissions('super-admin', superAdminRole.id);
    await seedRolePermissions('staff', staffRole.id);
    await seedRolePermissions('customer', customerRole.id);
```

with:

```ts
    const rolePermissionSeeds: Array<[keyof typeof ROLE_PERMISSION_KEYS, string]> = [
      ['admin', adminRole.id],
      ['super-admin', superAdminRole.id],
      ['staff', staffRole.id],
      ['customer', customerRole.id],
    ];

    const rolePermissions = rolePermissionSeeds.flatMap(([roleKey, roleId]) =>
      ROLE_PERMISSION_KEYS[roleKey].map((key) => ({
        roleId,
        permissionId: permByKey(key),
      }))
    );

    await tx.rolePermission.createMany({
      data: rolePermissions,
      skipDuplicates: true,
    });
```

This preserves the four role mappings, resolves every permission through `permByKey()`, and changes only the database write pattern.

- [ ] **Step 4: Run the focused static regression check**

Run:

```bash
node -e "const s=require('fs').readFileSync('prisma/seed.ts','utf8'); if(s.includes('tx.rolePermission.upsert')) process.exit(1); if(!s.includes('tx.rolePermission.createMany')) process.exit(1); if(!s.includes('skipDuplicates: true')) process.exit(1); if(!s.includes('{ timeout: 30000 }')) process.exit(1); console.log('batched seed and timeout confirmed')"
```

Expected: exit code `0` and `batched seed and timeout confirmed`.

- [ ] **Step 5: Run focused lint and TypeScript checks**

Run:

```bash
npx eslint prisma/seed.ts
npx tsc --noEmit
```

Expected: both commands exit with code `0` and report no errors from `prisma/seed.ts`.

- [ ] **Step 6: Review the implementation diff**

Run:

```bash
git diff --check -- prisma/seed.ts
git diff -- prisma/seed.ts
```

Expected: no whitespace errors. The role-permission section contains one `createMany` call instead of the sequential helper; `{ timeout: 30000 }` remains present; no permission, role, group, or user definitions changed.

- [ ] **Step 7: Verify the development seed twice**

Run against the configured development database:

```bash
npx prisma db seed
npx prisma db seed
```

Expected: both commands exit with code `0`, neither reports `P2028`, and the second run succeeds through `skipDuplicates` without duplicate role-permission errors.

- [ ] **Step 8: Commit only the seed implementation**

Run:

```bash
git add prisma/seed.ts
git commit -m "fix(prisma-seed): batch role permissions" -m "Co-Authored-By: Claude <noreply@anthropic.com>"
```

Expected: one focused commit containing the current seed execution fixes while unrelated worktree files remain unstaged.
