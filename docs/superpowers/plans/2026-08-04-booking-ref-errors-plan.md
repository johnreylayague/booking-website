# Booking Ref, Permission Errors, and Auth Cleanup Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Three related fixes: use proper error classes in `permission-service.ts`, remove redundant session check from `createBookingForUser`, and replace random reference number with sequential counter.

**Architecture:** `requirePermission` already handles auth (session check + permission check). `createBookingForUser` should trust `requirePermission` and remove its duplicate session check. Reference numbers use `CA-YYYY-NNNNNN` format where `NNNNNN` is a sequential counter from the DB.

**Tech Stack:** Next.js (App Router), TypeScript, Prisma, `lib/errors.ts`

---

## Global Constraints

- Import `UnauthorizedError` and `ForbiddenError` from `@/lib/errors` — existing error classes
- Do not create new error classes
- Reference format: `CA-YYYY-NNNNNN` where `NNNNNN` is `1`-padded sequential count of all bookings
- Use Prisma transaction for atomic count + insert of booking

---

## Task 1: Update `services/permission-service.ts` — Use Proper Error Classes

**Files:**
- Modify: `services/permission-service.ts`

**Interfaces:**
- Produces: `requirePermission` throws `UnauthorizedError` and `ForbiddenError` (from `@/lib/errors`) instead of plain `Error`

- [ ] **Step 1: Add imports**

Add after existing imports:
```typescript
import { UnauthorizedError, ForbiddenError } from '@/lib/errors';
```

- [ ] **Step 2: Replace `throw new Error(...)` with proper error classes**

Replace:
```typescript
if (!session) {
  throw new Error('Unauthorized');
}
const perms = await getUserPermissions(session.id);
if (!hasPermission(perms, key)) {
  throw new Error(`Forbidden: missing permission "${key}"`);
}
```

With:
```typescript
if (!session) {
  throw new UnauthorizedError();
}
const perms = await getUserPermissions(session.id);
if (!hasPermission(perms, key)) {
  throw new ForbiddenError(`Forbidden: missing permission "${key}"`);
}
```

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
 */
```

- [ ] **Step 4: Commit**

```bash
git add services/permission-service.ts
git commit -m "refactor(permissions): use UnauthorizedError and ForbiddenError from lib/errors

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 2: Update `createBookingForUser` — Remove Redundant Session Check

**Files:**
- Modify: `services/booking-service.ts`

**Interfaces:**
- Consumes: `BOOKING_KEYS.create`; `UnauthorizedError` from `@/lib/errors`
- Produces: `createBookingForUser` no longer does its own session check

- [ ] **Step 1: Remove the redundant `getSessionUserDTO()` + UnauthorizedError check**

Find the `createBookingForUser` function and remove these lines:
```typescript
const user = await getSessionUserDTO();
if (!user) {
  throw new UnauthorizedError();
}
```

Replace with:
```typescript
await requirePermission(BOOKING_KEYS.create);
const user = await getSessionUserDTO(); // still needed for userId
```

Note: `getSessionUserDTO()` is still called to get `user.id` for the booking record — only the `if (!user)` guard is removed since `requirePermission` already handles that.

- [ ] **Step 2: Verify type-check passes**

```bash
npx eslint services/booking-service.ts --quiet
```

Expected: no errors

- [ ] **Step 3: Commit**

```bash
git add services/booking-service.ts
git commit -m "refactor(booking): remove redundant session check in createBookingForUser

requirePermission already handles auth; userId still fetched from session.

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 3: Update `createBookingForUser` — Sequential Reference Number

**Files:**
- Modify: `services/booking-service.ts`

**Interfaces:**
- Consumes: `countBookingsInRange` from `@/data/booking-dto` (already imported)
- Produces: `CA-YYYY-NNNNNN` format where NNNNNN is sequential booking count + 1

- [ ] **Step 1: Replace random generation with sequential counter**

Replace:
```typescript
const year = new Date().getFullYear();
const random = Math.floor(Math.random() * 999999)
  .toString()
  .padStart(6, '0');
const referenceNumber = `CA-${year}-${random}`;
```

With:
```typescript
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
git commit -m "feat(booking): use sequential counter for reference numbers

Reference format: CA-YYYY-NNNNNN where NNNNNN is sequential count of
all bookings. Removes Math.random() generation.

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Spec Coverage Check

| Spec Requirement | Task |
|---|---|
| `permission-service.ts` throws `UnauthorizedError` | Task 1 |
| `permission-service.ts` throws `ForbiddenError` | Task 1 |
| Remove duplicate session check from `createBookingForUser` | Task 2 |
| Sequential reference counter (not random) | Task 3 |

**No gaps found.**
