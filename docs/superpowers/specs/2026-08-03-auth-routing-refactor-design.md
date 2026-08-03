# Auth Routing & Navbar Permission Refactor — Design

**Date:** 2026-08-03
**Branch:** `20-auth-add-user-type-admincustomer-role`
**Status:** Approved

---

## 1. Goal

Replace the legacy `/auth` tabbed page with per-role login routes, eliminate prop-drilled session state into the navbar, and align the navbar's display logic with the page-access gate. The navbar must source its visibility decisions from the pages table — never from hardcoded permission keys.

---

## 2. Scope

### In scope

- Delete legacy `app/(public)/auth/page.tsx`, `auth/layout.tsx`, and the two files in `auth/_components/`.
- Add a new service module `services/customer-service.ts` exporting `requireSectionAccess(path)` — a pure gate-style helper (session-first, throws typed errors on deny). No try/catch inside the service.
- Add `lib/errors.ts` consolidating all custom error classes (`UnauthorizedError`, `ForbiddenError`, `NoMatchingPageError`, plus the moved `QueryError` and `RbacPolicyError`). Single home for every error class in the project.
- Refactor `services/page-service.ts` to throw the new typed errors instead of plain `Error` (replaces string-matching in `app/(protected)/layout.tsx`).
- The navbar (route file) handles try/catch: swallows `'Forbidden'` (hide section), lets `'No matching page'` propagate (config error).
- Make `components/shared/navbar.tsx` self-contained: fetch the session inside, drop `user` / `userKind` props.
- Update Sign-In link targets in `navbar.tsx`, `mobile-menu.tsx`, `footer.tsx` from `/auth` to `/auth/customer/login`.
- Update the seed: reassign the existing `/auth` page row to `/auth/customer/login`.
- Delete `lib/auth/user-kind.ts` (its only callers — the two layouts and the navbar — no longer need it).

### Out of scope

- Admin/staff layout chrome (`app/(protected)/admin/layout.tsx`, `staff/layout.tsx`) — separate refactor.
- Playwright test updates — user tests manually; specs left as-is.
- Extracting a shared `<LoginForm role="..." />` component — future refactor.
- Removing or merging the per-role login routes (`/auth/admin/login`, `/auth/staff/login`, `/auth/customer/login`).

---

## 3. Routes — Final Map

```
/auth/admin/login           AdminLoginPage   → AdminLoginForm
/auth/staff/login           StaffLoginPage   → StaffLoginForm
/auth/customer/login        CustomerLoginPage → CustomerLoginForm
```

### Deleted

- `app/(public)/auth/page.tsx` — legacy tabbed Login + Signup.
- `app/(public)/auth/layout.tsx` — redirects logged-in users to `/`. Replaced by the gate.
- `app/(public)/auth/_components/login-form.tsx`
- `app/(public)/auth/_components/signup-form.tsx`

### Tradeoff accepted

A logged-in user can visit `/auth/admin/login` and see the form. The form action itself succeeds and redirects to the role's landing page — purely cosmetic, no security impact.

---

## 4. Services

### `services/page-service.ts` — unchanged

No new function added. All nav-access logic lives in `customer-service.ts`.

### `lib/errors.ts` — new file (consolidates all custom error classes)

Single home for every error class in the project. Replaces `lib/queries/errors.ts`'s `QueryError` and `lib/auth/rbac-policy.ts`'s `RbacPolicyError`. Both old files re-export from here for the rest of this refactor; future commits can drop the re-exports.

```ts
/**
 * Thrown when no session exists and one is required.
 * Caller should redirect to login.
 */
export class UnauthorizedError extends Error {
  constructor(message = 'Unauthorized') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

/**
 * Thrown when the session exists but lacks the required permission.
 * Caller should redirect to /forbidden or hide the section.
 */
export class ForbiddenError extends Error {
  constructor(message = 'Access Forbidden') {
    super(message);
    this.name = 'ForbiddenError';
  }
}

/**
 * Thrown when the pages table has no row for the requested path.
 * CONFIG error — loud failure, do NOT swallow.
 */
export class NoMatchingPageError extends Error {
  constructor(path: string) {
    super(`No matching page for "${path}"`);
    this.name = 'NoMatchingPageError';
  }
}

/**
 * Database query failed. Carries the context label for logs.
 */
export class QueryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'QueryError';
  }
}

/**
 * RBAC policy violation (reserved record, self-lockout, etc.).
 * `code` is a stable string callers can switch on.
 */
export class RbacPolicyError extends Error {
  constructor(message: string, public readonly code: string) {
    super(message);
    this.name = 'RbacPolicyError';
  }
}
```

### `lib/queries/errors.ts` — modified

Drop the `QueryError` class. Keep `withErrorHandling` (it now imports `QueryError` from `@/lib/errors`).

### `lib/auth/rbac-policy.ts` — modified

Drop the `RbacPolicyError` class. Import it from `@/lib/errors`.

### `services/customer-service.ts` — new file

Single exported function: `requireSectionAccess(path)`. Pure gate, throws typed errors on deny, returns the session user on success.

```ts
import 'server-only';
import { getSessionUserDTO, type SessionUserDTO } from '@/data/auth';
import { findPageByPath } from '@/data/page-dto';
import { getUserPermissions } from '@/data/permissions-dto';
import { hasPermission } from '@/data/dto-helpers';
import {
  UnauthorizedError,
  ForbiddenError,
  NoMatchingPageError,
} from '@/lib/errors';

/**
 * Gate-style access check — exact mirror of requirePageAccess.
 * - Fetches the session inside (no parameter).
 * - Throws typed errors on deny:
 *     UnauthorizedError      — no session
 *     ForbiddenError         — session lacks perm (carries missing key in message)
 *     NoMatchingPageError    — config error (pages row missing)
 * - Returns the session user on success.
 */
export async function requireSectionAccess(
  path: string,
): Promise<SessionUserDTO> {
  const session = await getSessionUserDTO();
  if (!session) {
    throw new UnauthorizedError();
  }

  const page = await findPageByPath(path);
  if (!page) {
    throw new NoMatchingPageError(path);
  }

  if (page.requiredPermissionKey) {
    const perms = await getUserPermissions(session.id);
    if (!hasPermission(perms, page.requiredPermissionKey)) {
      throw new ForbiddenError(
        `Forbidden: missing permission "${page.requiredPermissionKey}"`,
      );
    }
  }
  return session;
}
```

**The navbar calls `requireSectionAccess` directly** and handles `ForbiddenError` inline — no wrapper needed.

---

## 5. Navbar & Layouts

### `components/shared/navbar.tsx`

The navbar calls `requireSectionAccess` directly and handles `ForbiddenError` inline. The admin link is dropped entirely (admins navigate to `/admin` via direct URL or bookmark; the public navbar only advertises customer-facing links).

```ts
import Link from 'next/link';
import { logout } from '@/actions/auth-actions';
import { Button } from '@/components/ui/button';
import { CalendarIcon, UserIcon } from 'lucide-react';
import { MobileMenuToggle } from './mobile-menu';
import { requireSectionAccess } from '@/services/customer-service';
import { getSessionUserDTO } from '@/data/auth';
import { ForbiddenError } from '@/lib/errors';
import { PROTECTED_PREFIXES } from '@/constants/routes';

export async function Navbar() {
  // getSessionUserDTO is cache()-wrapped — no perf cost from re-fetch
  // inside requireSectionAccess.
  const user = await getSessionUserDTO();
  if (!user) {
    return <GuestNavbar />;
  }

  // Signed in: gate the customer section against the user's permissions.
  // requireSectionAccess throws ForbiddenError when the user lacks the
  // permission; that means "no customer links in the navbar".
  // NoMatchingPageError (config) propagates so misconfig fails loudly.
  // PROTECTED_PREFIXES.CUSTOMER is the same constant proxy.ts uses —
  // single source of truth for protected sections.
  let showCustomerLinks = false;
  try {
    await requireSectionAccess(PROTECTED_PREFIXES.CUSTOMER);
    showCustomerLinks = true;
  } catch (e) {
    if (!(e instanceof ForbiddenError)) {
      throw e;
    }
  }

  return <AuthedNavbar
    user={user}
    showCustomerLinks={showCustomerLinks}
  />;
}
```

> The actual JSX (header structure, customer links, mobile menu, footer) is unchanged from the current `navbar.tsx` minus the dropped admin link. Only the data flow changes: the navbar fetches its own session and resolves visibility itself; layouts no longer pass `user` / `userKind` props.

### Layout changes

- `app/(public)/layout.tsx` — drop `getSessionUserDTO` + `computeUserKind`, render `<Navbar />`.
- `app/(protected)/customer/layout.tsx` — same.

### Callers

- `components/shared/mobile-menu.tsx` — `<Link href="/auth">` → `<Link href="/auth/customer/login">`. Drop `user` prop; have it call `getNavAccessForUser()` directly.
- `components/shared/footer.tsx:24` — `<a href="/auth">` → `<a href="/auth/customer/login">`.

---

## 6. Seed

`prisma/seed.ts:155` currently has:

```ts
{ pathPattern: '/auth', displayName: 'Sign In', requiredPermissionId: null, ... },
```

Reassign to:

```ts
{ pathPattern: '/auth/customer/login', displayName: 'Customer Login', requiredPermissionId: <pages.customer id>, ... },
```

The admin and staff login rows already exist. No new permissions required.

---

## 7. Files Removed

- `app/(public)/auth/page.tsx`
- `app/(public)/auth/layout.tsx`
- `app/(public)/auth/_components/login-form.tsx`
- `app/(public)/auth/_components/signup-form.tsx`
- `lib/auth/user-kind.ts`

## 8. Files Added

- `lib/errors.ts`
- `services/customer-service.ts`

## 9. Files Modified

- `components/shared/navbar.tsx`
- `components/shared/mobile-menu.tsx`
- `components/shared/footer.tsx`
- `app/(public)/layout.tsx`
- `app/(protected)/customer/layout.tsx`
- `app/(protected)/layout.tsx` — switch string-matching catch to `instanceof` checks
- `services/page-service.ts` — throw typed errors instead of plain `Error`
- `lib/queries/errors.ts` — drop `QueryError` class; keep `withErrorHandling`, import class from `@/lib/errors`
- `lib/auth/rbac-policy.ts` — drop `RbacPolicyError` class; import from `@/lib/errors`
- `prisma/seed.ts`

---

## 10. Commit Sequence

1. `chore: delete legacy auth/_components (login-form, signup-form)`
2. `refactor(auth): remove unused /auth page and auth/layout`
3. `refactor(auth): point navbar/footer/mobile-menu Sign-In to /auth/customer/login`
4. `feat(errors): consolidate error classes in lib/errors.ts`
5. `refactor(services): page-service throws typed errors; layout uses instanceof`
6. `feat(services): create customer-service.ts with requireSectionAccess`
7. `refactor(navbar): fetch session inside, drop userKind prop, use requireSectionAccess + safeAccess`

Each commit leaves the app green.

---

## 11. Conventions Followed

- **`docs/notes/code-format.md` §5** — backend uses `data/` + `services/` + `actions/` only. No new layer.
- **`docs/notes/code-format.md` §6** — DTO interfaces in `data/dto-types.ts`. No new DTO interfaces added in this refactor.
- **Custom error pattern** — all error classes live in `lib/errors.ts`. Each extends `Error`, sets `name`, and optionally carries a stable code (see `RbacPolicyError`).
- **Try/catch in the route file** — `requireSectionAccess` throws typed errors; the navbar catches `ForbiddenError` inline and re-throws everything else (config errors must propagate). No wrapper function needed.
- **Single source of truth for protected prefixes** — the navbar imports `PROTECTED_PREFIXES.CUSTOMER` from `constants/routes.ts` (same constant `proxy.ts` uses). No hardcoded path strings.
- **Gate parity** — `requireSectionAccess` mirrors the gate's session-first / page-check / permission-check order; both throw the same typed errors (`UnauthorizedError` / `ForbiddenError` / `NoMatchingPageError`).

---

## 12. Open Risks

- **Logged-in user visits `/auth/admin/login`** — sees the form, submits, gets redirected to `/admin`. Cosmetic only.
- **Seed is not idempotent across environments** — the reassigned `/auth/customer/login` row must be re-seeded in dev. Out of scope; standard workflow.
- **`computeUserKind` removal** — if a future caller needs it, restore from git history.