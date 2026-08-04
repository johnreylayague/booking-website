# Booking Ref, Permission Errors, and Auth Cleanup Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Three related fixes: `requirePermission` returns the session user (eliminates redundant `getSessionUserDTO` call), uses proper error classes, and reference numbers use sequential counter.

**Architecture:** `requirePermission` becomes the single source of truth for auth — it checks session, checks permission, and returns the session user. Callers use the returned user directly. Reference numbers use `CA-YYYY-NNNNNN` format where `NNNNNN` is a sequential counter.

**Tech Stack:** Next.js (App Router), TypeScript, Prisma, `lib/errors.ts`

---

## Global Constraints

- Import `UnauthorizedError` and `ForbiddenError` from `@/lib/errors` — existing error classes
- Do not create new error classes
- Reference format: `CA-YYYY-NNNNNN` where `NNNNNN` is `1`-padded sequential count of all bookings
- `requirePermission` return type changes from `Promise<void>` to `Promise<SessionUserDTO>`

---

## Task 1: Update `services/permission-service.ts` — Return Session, Use Proper Error Classes

**Files:**
- Modify: `services/permission-service.ts`

**Interfaces:**
- Produces: `requirePermission` returns `Promise<SessionUserDTO>` (the session user); throws `UnauthorizedError` / `ForbiddenError` from `@/lib/errors`

- [ ] **Step 1: Add imports**

Add after existing imports:
```typescript
import { UnauthorizedError, ForbiddenError } from '@/lib/errors';
```

- [ ] **Step 2: Replace `requirePermission` function body**

Replace the entire function:
```typescript
export async function requirePermission(key: PermissionString): Promise<void> {
  const session = await getSessionUserDTO();
  if (!session) {
    throw new Error('Unauthorized');
  }
  const perms = await getUserPermissions(session.id);
  if (!hasPermission(perms, key)) {
    throw new Error(`Forbidden: missing permission "${key}"`);
  }
}
```

With:
```typescript
export async function requirePermission(key: PermissionString): Promise<SessionUserDTO> {
  const session = await getSessionUserDTO();
  if (!session) {
    throw new UnauthorizedError();
  }
  const perms = await getUserPermissions(session.id);
  if (!hasPermission(perms, key)) {
    throw new ForbiddenError(`Forbidden: missing permission "${key}"`);
  }
  return session;
}
```

Note: Find `SessionUserDTO` by checking `data/auth.ts` or `data/dto-types.ts` for the exact type of the session user object.

- [ ] **Step 3: Update JSDoc comment**

Replace the comment:
```typescript
/**
 * Throw if the current session user lacks the given permission key.
 * Throws `Error('Unauthorized')` if no session; throws
 * `Error('Forbidden: missing permission "X"')` if the user lacks the key.
 */
```

With:
```typescript
/**
 * Throw if the current session user lacks the given permission key.
 * Throws `UnauthorizedError` if no session; throws
 * `ForbiddenError` if the user lacks the key.
 * @returns The authenticated session user.
 */
```

- [ ] **Step 4: Verify type-check passes**

```bash
npx eslint services/permission-service.ts --quiet
```

Expected: no errors

- [ ] **Step 5: Commit**

```bash
git add services/permission-service.ts
git commit -m "refactor(permissions): use UnauthorizedError and ForbiddenError; return session user

requirePermission now returns SessionUserDTO so callers don't need
a separate getSessionUserDTO() call.

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 2: Update `createBookingForUser` — Use Returned Session, Sequential Reference

**Files:**
- Modify: `services/booking-service.ts`

**Interfaces:**
- Consumes: `BOOKING_KEYS.create`; `requirePermission` now returns `SessionUserDTO`
- Produces: `createBookingForUser` uses returned session user; sequential reference number

- [ ] **Step 1: Replace session check + reference generation in `createBookingForUser`**

Find the `createBookingForUser` function body. It currently has:
```typescript
const user = await getSessionUserDTO();
if (!user) {
  throw new UnauthorizedError();
}

await requirePermission(BOOKING_KEYS.create);

const year = new Date().getFullYear();
const random = Math.floor(Math.random() * 999999)
  .toString()
  .padStart(6, '0');
const referenceNumber = `CA-${year}-${random}`;
```

Replace with:
```typescript
const user = await requirePermission(BOOKING_KEYS.create);

const year = new Date().getFullYear();
const totalBookings = await countBookingsInRange({});
const sequence = (totalBookings + 1).toString().padStart(6, '0');
const referenceNumber = `CA-${year}-${sequence}`;
```

- [ ] **Step 2: Verify type-check passes**

```bash
npx eslint services/booking-service.ts --quiet
```

Expected: no errors

- [ ] **Step 3: Commit**

```bash
git add services/booking-service.ts
git commit -m "refactor(booking): use returned session from requirePermission; sequential ref numbers

requirePermission now returns the session user, eliminating the
redundant getSessionUserDTO call. Reference numbers are sequential.

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Spec Coverage Check

| Spec Requirement | Task |
|---|---|
| `requirePermission` returns session user | Task 1 |
| `permission-service.ts` throws `UnauthorizedError` | Task 1 |
| `permission-service.ts` throws `ForbiddenError` | Task 1 |
| Remove redundant `getSessionUserDTO()` from `createBookingForUser` | Task 2 |
| Sequential reference counter (not random) | Task 2 |

**No gaps found.**
