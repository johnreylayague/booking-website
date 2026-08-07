---
name: database-testing
description: Use when verifying database writes, reads, updates, deletes — data consistency, foreign key constraints, idempotencyKey behavior, and reference sequence monotonicity.
---

# Database Testing

## Trigger
When the QA agent needs to verify:
- A booking, court, user, or page was correctly created in the DB after a form submission
- An update changed exactly the right fields
- A delete removed the record and cascaded or blocked correctly
- Foreign key constraints are enforced (e.g., booking on a deleted court)
- IdempotencyKey on booking creation produces one record for duplicate submissions
- ReferenceSequence counters are monotonic (no gaps from deleted records in unexpected places)
- Optimistic locking or version fields prevent lost updates

## When NOT to invoke
- Purely UI/frontend verification → use `ui-testing` or `form-validation-testing`
- API response shape validation → use `api-testing`
- Auth/authZ behavior → use `authentication-testing` or `authorization-testing`
- Performance of bulk reads → use `performance-testing`

## Procedure

1. **Snapshot before** — run `mcp__mysql__run_select_query` for the relevant table(s).
2. **Perform the action** — submit the form / fire the server action.
3. **Snapshot after** — run the same query again.
4. **Diff** — compare before vs after. Verify:
   - New record has all expected fields populated
   - No orphaned FK references
   - Timestamps are reasonable (createdAt, updatedAt)
   - Default values are applied where expected
5. **FK constraint test** — manually delete a parent record (court, user) via direct DB query if safe, then try to create a dependent record (booking). Should fail at the DB layer.
6. **IdempotencyKey test** — submit the same booking form twice with the same `idempotencyKey`. Should create exactly one booking record.
7. **Race condition** — submit the same valid slot booking from two different sessions simultaneously. Only one should succeed.
8. **Tail dev log** after the action, run MariaDB triage if needed.

## Prisma model hints
Check `prisma/schema.prisma` for:
- `@id @default(cuid())` on all models
- `@unique` constraints
- `@relation` FK paths
- `@@index` for query performance
- `idempotencyKey` field on booking

## Reusable references
- Schema: `prisma/schema.prisma`
- Test users: `docs/testing/TEST_USERS.md`
- Helpers: `tests/helpers.ts` (login helpers for session context)

## Output
- Before/after snapshots per table
- Diff analysis (what changed, what didn't, what should have)
- FK constraint test result
- IdempotencyKey test result
- Bugs filed with DB evidence
