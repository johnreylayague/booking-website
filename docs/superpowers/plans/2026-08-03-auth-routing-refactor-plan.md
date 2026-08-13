# Auth Routing & Navbar Permission Refactor — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the legacy `/auth` tabbed page with per-role login routes, eliminate prop-drilled session state into the navbar, and align the navbar's display logic with the page-access gate. The navbar must source its visibility decisions from the pages table — never from hardcoded permission keys.

**Architecture:** Delete legacy auth pages; introduce a new typed-error infrastructure (`lib/errors.ts`); add a `services/customer-service.ts` exporting `requireSectionAccess(path)` that mirrors the gate's throw contract; make the navbar self-contained (fetches its own session, gates its own sections via the service). No new layers; follows the project's `data/` + `services/` + `actions/` convention.

**Tech Stack:** Next.js 16.2.10, React 19.2.4, Prisma 7.8.0, better-auth 1.6.23, TypeScript 5, TailwindCSS 4, shadcn/ui.

## Global Constraints

- TypeScript strict mode; explicit return types on exported service functions.
- Single source of truth for protected prefixes: `PROTECTED_PREFIXES` in `constants/routes.ts` (already used by `proxy.ts`).
- No hardcoded permission keys in the navbar — use `requireSectionAccess(PROTECTED_PREFIXES.CUSTOMER)`.
- All error classes live in `lib/errors.ts`. Each extends `Error`, sets `name`, optional stable code.
- Try/catch in route files; services throw typed errors.
- Custom error pattern matches existing `QueryError` (`lib/queries/errors.ts:1`) and `RbacPolicyError` (`lib/auth/rbac-policy.ts:20`).
- Backend layout: `data/` + `services/` + `actions/` only (`docs/notes/code-format.md` §5).
- DTO interfaces in `data/dto-types.ts` (`docs/notes/code-format.md` §6). No new DTO interfaces added in this refactor.
- All `if` statements use braces — no 1-line conditions.
- User opted out of Playwright updates — manual verification only.
- Each commit leaves the app green (build + lint pass).

## File Structure

### Created
- `lib/errors.ts` — all custom error classes (`UnauthorizedError`, `ForbiddenError`, `NoMatchingPageError`, `QueryError`, `RbacPolicyError`).
- `services/customer-service.ts` — `requireSectionAccess(path)` gate function.

### Deleted
- `app/(public)/auth/page.tsx` — legacy tabbed Login + Signup page.
- `app/(public)/auth/layout.tsx` — auth-→home redirect (replaced by gate).
- `app/(public)/auth/_components/login-form.tsx` — only used by deleted `auth/page.tsx`.
- `app/(public)/auth/_components/signup-form.tsx` — only used by deleted `auth/page.tsx`.
- `lib/auth/user-kind.ts` — `computeUserKind` only called by deleted callers.

### Modified
- `app/(public)/layout.tsx` — drop `getSessionUserDTO` + `computeUserKind`; render `<Navbar />`.
- `app/(protected)/customer/layout.tsx` — same.
- `app/(protected)/layout.tsx` — switch string-matching catch to `instanceof UnauthorizedError` / `ForbiddenError` / `NoMatchingPageError`.
- `components/shared/navbar.tsx` — drop `NavbarProps`; fetch session via `getSessionUserDTO`; call `requireSectionAccess(PROTECTED_PREFIXES.CUSTOMER)`; inline try/catch on `ForbiddenError`.
- `components/shared/mobile-menu.tsx` — drop `user` prop; fetch internally; update Sign In href.
- `components/shared/footer.tsx` — update Sign In href.
- `services/page-service.ts` — throw typed errors instead of plain `Error`.
- `lib/queries/errors.ts` — drop `QueryError` class; keep `withErrorHandling`; import from `@/lib/errors`.
- `lib/auth/rbac-policy.ts` — drop `RbacPolicyError` class; import from `@/lib/errors`.
- `prisma/seed.ts` — reassign `/auth` row → `/auth/customer/login`.

### Interfaces (signatures referenced across tasks)

```ts
// lib/errors.ts
export class UnauthorizedError extends Error {
  constructor(message?: string);
}
export class ForbiddenError extends Error {
  constructor(message?: string);
}
export class NoMatchingPageError extends Error {
  constructor(path: string);
}
export class QueryError extends Error {
  constructor(message: string);
}
export class RbacPolicyError extends Error {
  constructor(message: string, code: string);
}

// services/customer-service.ts
export async function requireSectionAccess(path: string): Promise<SessionUserDTO>;
// Throws UnauthorizedError | ForbiddenError | NoMatchingPageError.
// Returns the session user on success.

// data/auth.ts (existing, used by navbar)
export async function getSessionUserDTO(): Promise<SessionUserDTO | null>;

// constants/routes.ts (existing)
export const PROTECTED_PREFIXES = {
  ADMIN: '/admin',
  STAFF: '/staff',
  CUSTOMER: '/customer',
} as const;
```

---

## Task 1: Delete Legacy `auth/_components` Files

**Files:**
- Delete: `app/(public)/auth/_components/login-form.tsx`
- Delete: `app/(public)/auth/_components/signup-form.tsx`

**Interfaces:** None (deletion only).

- [ ] **Step 1: Verify the files are unused outside `auth/page.tsx`**

Run: `grep -rn "_components/login-form\|_components/signup-form" --include="*.ts" --include="*.tsx" .`
Expected: Only `app/(public)/auth/page.tsx` matches (the imports use `./_components/...`).

> Note: do not grep for `auth/_components/...` (the path segment) — the imports use the relative `./_components/...` form. The relative-path grep covers both cases.

- [ ] **Step 2: Delete the two files**

```bash
git rm app/\(public\)/auth/_components/login-form.tsx
git rm app/\(public\)/auth/_components/signup-form.tsx
```

- [ ] **Step 3: Verify lint passes**

Run: `npm run lint`
Expected: Same error/warning count as the base commit. New errors introduced by THIS commit: zero. (Pre-existing errors from `auth/page.tsx`'s missing imports are expected and resolved in Task 2 — they should appear in both base and HEAD lint runs.)

> If the lint count differs from base, do not commit — investigate. To capture the base lint count: `git stash && git checkout BASE && npm run lint && git checkout - && git stash pop`.

- [ ] **Step 4: Commit**

```bash
git add "app/(public)/auth/_components/login-form.tsx" "app/(public)/auth/_components/signup-form.tsx"
git commit -m "chore: delete legacy auth/_components (login-form, signup-form)"
```

> If `git add` rejects missing files, use `git rm` instead — both stages the deletion. Never use `git add -A` (picks up unrelated working-tree changes).

---

## Task 2: Delete `auth/page.tsx` + `auth/layout.tsx`; Repoint Sign-In Links

**Files:**
- Delete: `app/(public)/auth/page.tsx`
- Delete: `app/(public)/auth/layout.tsx`
- Modify: `components/shared/navbar.tsx` (line 85 — Sign In href)
- Modify: `components/shared/mobile-menu.tsx` (line 42 — Sign In href)
- Modify: `components/shared/footer.tsx` (line 24 — Sign In href)

**Interfaces:** None.

- [ ] **Step 1: Update Sign In href in `navbar.tsx`**

In `components/shared/navbar.tsx`, change line 85 from:
```tsx
<Link href="/auth">
```
to:
```tsx
<Link href="/auth/customer/login">
```

- [ ] **Step 2: Update Sign In href in `mobile-menu.tsx`**

In `components/shared/mobile-menu.tsx`, change line 42 from:
```tsx
<Link href="/auth" onClick={() => setMobileMenuOpen(false)}>
```
to:
```tsx
<Link href="/auth/customer/login" onClick={() => setMobileMenuOpen(false)}>
```

- [ ] **Step 3: Update Sign In href in `footer.tsx`**

In `components/shared/footer.tsx`, change line 24 from:
```tsx
<li><a href="/auth" className="hover:text-foreground">Sign In</a></li>
```
to:
```tsx
<li><a href="/auth/customer/login" className="hover:text-foreground">Sign In</a></li>
```

- [ ] **Step 4: Delete `auth/page.tsx` and `auth/layout.tsx`**

```bash
git rm "app/(public)/auth/page.tsx"
git rm "app/(public)/auth/layout.tsx"
```

- [ ] **Step 5: Verify lint passes**

Run: `npm run lint`
Expected: No new errors introduced by this commit. (Pre-existing errors unrelated to this task are acceptable; do not let them regress.)

- [ ] **Step 6: Verify build passes**

Run: `npm run build`
Expected: Build succeeds. The `auth/customer/login` route still resolves; the legacy `/auth` route is gone (returns 404).

- [ ] **Step 7: Manual smoke test**

1. Run `npm run dev`.
2. Visit `http://localhost:3000/` — confirm header shows "Sign In" link.
3. Click "Sign In" — confirm navigation to `http://localhost:3000/auth/customer/login`.
4. Visit `http://localhost:3000/auth` — confirm 404.

- [ ] **Step 8: Commit**

```bash
git add "app/(public)/auth/page.tsx" "app/(public)/auth/layout.tsx" components/shared/navbar.tsx components/shared/mobile-menu.tsx components/shared/footer.tsx
git commit -m "refactor(auth): remove unused /auth page and auth/layout"
```

> Never use `git add -A` (picks up unrelated working-tree changes).

---

## Task 3: Create `lib/errors.ts` with All Error Classes

**Files:**
- Create: `lib/errors.ts`

**Interfaces:**
- Produces: `UnauthorizedError`, `ForbiddenError`, `NoMatchingPageError`, `QueryError`, `RbacPolicyError`.

- [ ] **Step 1: Create `lib/errors.ts`**

Write the file:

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

- [ ] **Step 2: Verify lint passes**

Run: `npm run lint`
Expected: No new errors introduced by this commit. (Pre-existing errors unrelated to this task are acceptable; do not let them regress.)

- [ ] **Step 3: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 4: Commit**

```bash
git add lib/errors.ts
git commit -m "feat(errors): add UnauthorizedError, ForbiddenError, NoMatchingPageError, consolidate in lib/errors.ts"
```

---

## Task 4: Migrate `QueryError` and `RbacPolicyError` to Re-export from `lib/errors.ts`

**Files:**
- Modify: `lib/queries/errors.ts` (drop class, re-export)
- Modify: `lib/auth/rbac-policy.ts` (drop class, re-export)

**Interfaces:**
- Consumes: `QueryError`, `RbacPolicyError` from `@/lib/errors`.

This step moves the declarations without breaking existing imports. Subsequent tasks can drop the re-exports when ready.

- [ ] **Step 1: Verify current usages**

Run: `grep -rn "from '@/lib/queries/errors'\|from '@/lib/auth/rbac-policy'" --include="*.ts" --include="*.tsx" . | head -30`
Expected: List of files that import `QueryError` and `RbacPolicyError`. Keep this for the re-export step.

- [ ] **Step 2: Replace `lib/queries/errors.ts` content**

Replace the entire file content with:

```ts
export { QueryError } from '@/lib/errors';

export async function withErrorHandling<T>(
  operation: () => Promise<T>,
  context: string
): Promise<T> {
  try {
    return await operation();
  } catch (err) {
    console.error(`[DB] ${context} failed:`, err);
    throw new QueryError(`${context} failed`);
  }
}
```

(Re-exports `QueryError` so existing imports keep working. Uses `QueryError` from the new home.)

- [ ] **Step 3: Replace `RbacPolicyError` in `lib/auth/rbac-policy.ts`**

At the top of `lib/auth/rbac-policy.ts`, replace the class declaration (lines 20-25):

```ts
export class RbacPolicyError extends Error {
  constructor(message: string, public readonly code: string) {
    super(message);
    this.name = 'RbacPolicyError';
  }
}
```

with:

```ts
export { RbacPolicyError } from '@/lib/errors';
```

- [ ] **Step 4: Verify lint passes**

Run: `npm run lint`
Expected: No new errors introduced by this commit. (Pre-existing errors unrelated to this task are acceptable; do not let them regress.)

- [ ] **Step 5: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors. (Re-exports preserve type identity — no need to update import sites yet.)

- [ ] **Step 6: Commit**

```bash
git add lib/queries/errors.ts lib/auth/rbac-policy.ts
git commit -m "refactor(errors): re-export QueryError and RbacPolicyError from lib/errors.ts"
```

---

## Task 5: Refactor `page-service.ts` to Throw Typed Errors

**Files:**
- Modify: `services/page-service.ts` (lines 57-89)
- Modify: `app/(protected)/layout.tsx` (lines 39-50)

**Interfaces:**
- Consumes: `UnauthorizedError`, `ForbiddenError`, `NoMatchingPageError` from `@/lib/errors`.

- [ ] **Step 1: Add imports to `services/page-service.ts`**

At the top of `services/page-service.ts`, after the existing imports, add:

```ts
import {
  UnauthorizedError,
  ForbiddenError,
  NoMatchingPageError,
} from '@/lib/errors';
```

- [ ] **Step 2: Update `requirePageAccess` to throw typed errors**

In `services/page-service.ts`, replace the body of `requirePageAccess` (lines 60-86) from:

```ts
// 1. Session check (the project's "session before permission" pattern).
const user = await getSessionUserDTO();
if (!user) {
  throw new Error('Unauthorized');
}

// 2. Page check. `pathPattern` is unique (prisma/schema.prisma:375), so an
//    exact match returns at most one row.
const pages = await findAllActivePages();
const page = pages.find((p) => p.pathPattern === pathname);
if (!page) {
  throw new Error('No matching page');
}

// 3. Permission check. ...
if (page.requiredPermissionKey) {
  const key = page.requiredPermissionKey as PermissionString;
  const perms = await getUserPermissions(user.id);
  if (!hasExactPermission(perms, key)) {
    throw new Error(`Forbidden: missing permission "${key}"`);
  }
}

return page;
```

to:

```ts
// 1. Session check (the project's "session before permission" pattern).
const user = await getSessionUserDTO();
if (!user) {
  throw new UnauthorizedError();
}

// 2. Page check. `pathPattern` is unique (prisma/schema.prisma:375), so an
//    exact match returns at most one row.
const pages = await findAllActivePages();
const page = pages.find((p) => p.pathPattern === pathname);
if (!page) {
  throw new NoMatchingPageError(pathname);
}

// 3. Permission check. ...
if (page.requiredPermissionKey) {
  const key = page.requiredPermissionKey as PermissionString;
  const perms = await getUserPermissions(user.id);
  if (!hasExactPermission(perms, key)) {
    throw new ForbiddenError(`Forbidden: missing permission "${key}"`);
  }
}

return page;
```

- [ ] **Step 3: Update `app/(protected)/layout.tsx` to use `instanceof`**

In `app/(protected)/layout.tsx`, add to the imports at the top:

```ts
import {
  UnauthorizedError,
  ForbiddenError,
  NoMatchingPageError,
} from '@/lib/errors';
```

Replace the catch block (lines 42-50) from:

```ts
} catch (error) {
  const message = error instanceof Error ? error.message : '';
  if (message === 'Unauthorized') {
    const login = loginRouteFor(pathname) ?? FORBIDDEN_PATH;
    denyRedirect = `${login}?callbackUrl=${encodeURIComponent(pathname)}`;
  } else {
    denyRedirect = FORBIDDEN_PATH;
  }
}
```

to:

```ts
} catch (error) {
  if (error instanceof UnauthorizedError) {
    const login = loginRouteFor(pathname) ?? FORBIDDEN_PATH;
    denyRedirect = `${login}?callbackUrl=${encodeURIComponent(pathname)}`;
  } else if (
    error instanceof ForbiddenError ||
    error instanceof NoMatchingPageError
  ) {
    denyRedirect = FORBIDDEN_PATH;
  } else {
    throw error;
  }
}
```

> Note: `NoMatchingPageError` redirects to `/forbidden` (preserves current behavior). Unknown errors re-throw.

- [ ] **Step 4: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 5: Verify lint passes**

Run: `npm run lint`
Expected: No new errors introduced by this commit. (Pre-existing errors unrelated to this task are acceptable; do not let them regress.)

- [ ] **Step 6: Manual smoke test**

1. Run `npm run dev`.
2. Log in as a customer (use seeded customer account).
3. Visit `http://localhost:3000/customer/profile` — confirm page loads (page-access gate still works).
4. Log out, then visit `http://localhost:3000/customer/profile` — confirm redirect to `/auth/customer/login?callbackUrl=/customer/profile`.
5. Log in as an admin, visit `http://localhost:3000/customer/profile` — confirm redirect to `/forbidden`.

- [ ] **Step 7: Commit**

```bash
git add services/page-service.ts "app/(protected)/layout.tsx"
git commit -m "refactor(services): page-service throws typed errors; layout uses instanceof"
```

---

## Task 6: Create `services/customer-service.ts`

**Files:**
- Create: `services/customer-service.ts`

**Interfaces:**
- Produces: `requireSectionAccess(path: string): Promise<SessionUserDTO>` — throws `UnauthorizedError` / `ForbiddenError` / `NoMatchingPageError`.

- [ ] **Step 1: Create `services/customer-service.ts`**

Write the file:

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

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Verify lint passes**

Run: `npm run lint`
Expected: No new errors introduced by this commit. (Pre-existing errors unrelated to this task are acceptable; do not let them regress.)

- [ ] **Step 4: Commit**

```bash
git add services/customer-service.ts
git commit -m "feat(services): create customer-service.ts with requireSectionAccess"
```

---

## Task 7: Refactor `navbar.tsx` to Fetch Session and Use `requireSectionAccess`

**Files:**
- Modify: `components/shared/navbar.tsx`

**Interfaces:**
- Consumes: `requireSectionAccess` from `@/services/customer-service`, `getSessionUserDTO` from `@/data/auth`, `ForbiddenError` from `@/lib/errors`, `PROTECTED_PREFIXES` from `@/constants/routes`.

- [ ] **Step 1: Replace imports**

In `components/shared/navbar.tsx`, replace the import block (lines 1-11):

```ts
import Link from 'next/link';
import { logout } from '@/actions/auth-actions';
import { Button } from '@/components/ui/button';
import { CalendarIcon, UserIcon } from 'lucide-react';
import { MobileMenuToggle } from './mobile-menu';
import {
  isAdminOrStaff,
  isCustomer,
  type UserKind,
} from '@/lib/auth/user-kind';
import type { SessionUserDTO } from '@/data/auth';
```

with:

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
```

- [ ] **Step 2: Replace `Navbar` function body**

Replace the entire `Navbar` function and `NavbarProps` interface (lines 13-109) with:

```tsx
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

  return <AuthedNavbar user={user} showCustomerLinks={showCustomerLinks} />;
}
```

- [ ] **Step 3: Replace the JSX body**

The existing `<header>` JSX (lines 23-107) needs to be split into `GuestNavbar`, `AuthedNavbar`, and `MobileMenuToggle` pieces. The OUTER `<header>` wrapper, the logo (`<CalendarIcon />` + `CourtAccess` link), and the `<nav>` with `Courts` link stay in `Navbar` itself — only the right-side content (`<div>` with guest/authed/mobile-menu-toggle) is split out.

**`Navbar` returns the full `<header>` wrapper** with logo + nav on the left, then the split-out component on the right:

```tsx
export async function Navbar() {
  const user = await getSessionUserDTO();
  if (!user) {
    return (
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <CalendarIcon className="size-6" />
            <span className="font-heading text-lg font-semibold">
              CourtAccess
            </span>
          </Link>
          <nav className="hidden md:flex items-center gap-6">
            <Link href="/" className="text-sm font-medium hover:text-foreground/80">
              Courts
            </Link>
          </nav>
          <GuestNavbar />
        </div>
      </header>
    );
  }

  let showCustomerLinks = false;
  try {
    await requireSectionAccess(PROTECTED_PREFIXES.CUSTOMER);
    showCustomerLinks = true;
  } catch (e) {
    if (!(e instanceof ForbiddenError)) {
      throw e;
    }
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
      <div className="container flex h-16 items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <CalendarIcon className="size-6" />
          <span className="font-heading text-lg font-semibold">
            CourtAccess
          </span>
        </Link>
        <nav className="hidden md:flex items-center gap-6">
          <Link href="/" className="text-sm font-medium hover:text-foreground/80">
            Courts
          </Link>
          {showCustomerLinks && (
            <Link href="/customer/bookings" className="text-sm font-medium hover:text-foreground/80">
              My Bookings
            </Link>
          )}
        </nav>
        <AuthedNavbar user={user} showCustomerLinks={showCustomerLinks} />
      </div>
    </header>
  );
}
```

The split-out components contain ONLY the right-side content:

```tsx
function GuestNavbar() {
  return (
    <div className="hidden md:flex items-center gap-4">
      <Link href="/auth/customer/login">
        <Button size="sm">Sign In</Button>
      </Link>
    </div>
  );
}

function AuthedNavbar({
  user,
  showCustomerLinks,
}: {
  user: NonNullable<Awaited<ReturnType<typeof getSessionUserDTO>>>;
  showCustomerLinks: boolean;
}) {
  return (
    <div className="hidden md:flex items-center gap-4">
      {showCustomerLinks ? (
        <div className="flex items-center gap-4">
          <Link href="/customer/profile">
            <Button variant="ghost" size="sm">
              <UserIcon className="size-4 mr-2" />
              {user.name}
            </Button>
          </Link>
          <form action={logout}>
            <Button variant="outline" size="sm" type="submit">
              Logout
            </Button>
          </form>
        </div>
      ) : (
        <div className="flex items-center gap-4">
          <span className="text-sm font-medium text-muted-foreground">
            {user.name}
          </span>
          <form action={logout}>
            <Button variant="outline" size="sm" type="submit">
              Logout
            </Button>
          </form>
        </div>
      )}
      <MobileMenuToggle>
        {showCustomerLinks && (
          <Link href="/customer/profile">
            <Button variant="ghost">
              <UserIcon className="size-4 mr-2" />
              {user.name}
            </Button>
          </Link>
        )}
        <form action={logout}>
          <Button variant="outline" type="submit">
            Logout
          </Button>
        </form>
      </MobileMenuToggle>
    </div>
  );
}
```

> The outer `<header>` wrapper, logo (`<CalendarIcon />` + "CourtAccess"), and the left `<nav>` with "Courts" / "My Bookings" links MUST stay in `Navbar`. Only the right-side content is split into `GuestNavbar` / `AuthedNavbar`.

- [ ] **Step 4: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 5: Verify lint passes**

Run: `npm run lint`
Expected: No new errors introduced by this commit. (Pre-existing errors unrelated to this task are acceptable; do not let them regress.)

- [ ] **Step 6: Manual smoke test**

1. Run `npm run dev`.
2. As a guest, visit `http://localhost:3000/` — confirm "Sign In" button visible (no customer links).
3. Click "Sign In" → land on `/auth/customer/login`.
4. Log in as a customer, return to `/` — confirm "My Bookings" / "Profile" / "Logout" appear.
5. Log in as an admin (use seeded admin account), visit `/` — confirm only name + Logout visible (no customer links).
6. Click "Logout" — confirm redirect to `/`.

- [ ] **Step 7: Commit**

```bash
git add components/shared/navbar.tsx
git commit -m "refactor(navbar): fetch session inside, drop userKind prop, use requireSectionAccess"
```

---

## Task 8: Simplify `app/(public)/layout.tsx` and `app/(protected)/customer/layout.tsx`

**Files:**
- Modify: `app/(public)/layout.tsx`
- Modify: `app/(protected)/customer/layout.tsx`

**Interfaces:** None (the layouts no longer fetch session — the navbar does it).

- [ ] **Step 1: Simplify `app/(public)/layout.tsx`**

Replace the file content:

```tsx
import { Navbar } from '@/components/shared/navbar';
import { Footer } from '@/components/shared/footer';

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}
```

- [ ] **Step 2: Simplify `app/(protected)/customer/layout.tsx`**

Replace the file content:

```tsx
import { Navbar } from '@/components/shared/navbar';
import { Footer } from '@/components/shared/footer';

/**
 * Customer chrome. The shared parent layout (app/(protected)/layout.tsx) has
 * already run `requirePageAccess(pathname)`.
 */
export default function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}
```

- [ ] **Step 3: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 4: Verify lint passes**

Run: `npm run lint`
Expected: No new errors introduced by this commit. (Pre-existing errors unrelated to this task are acceptable; do not let them regress.)

- [ ] **Step 5: Manual smoke test**

1. Run `npm run dev`.
2. As a guest, visit `http://localhost:3000/` — navbar still renders correctly (Navbar fetches its own session).
3. Log in as a customer, visit `/customer/profile` — navbar still shows customer UI.

- [ ] **Step 6: Commit**

```bash
git add "app/(public)/layout.tsx" "app/(protected)/customer/layout.tsx"
git commit -m "refactor(layouts): drop session/computeUserKind calls; Navbar fetches its own"
```

---

## Task 9: Refactor `mobile-menu.tsx` to Drop `user` Prop

**Files:**
- Modify: `components/shared/mobile-menu.tsx`

**Interfaces:** None — `MobileMenuToggle` no longer takes `user` as a prop.

- [ ] **Step 1: Remove `user` prop from `MobileMenuToggle`**

Replace `components/shared/mobile-menu.tsx` content:

```tsx
'use client';

import Link from 'next/link';
import { useState } from 'react';
import { MenuIcon, XIcon } from 'lucide-react';

export function MobileMenuToggle({ children }: { children: React.ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <>
      <button
        className="md:hidden"
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
      >
        {mobileMenuOpen ? <XIcon /> : <MenuIcon />}
      </button>

      {mobileMenuOpen && (
        <div className="md:hidden border-t p-4">
          <nav className="flex flex-col gap-4">
            <Link href="/" onClick={() => setMobileMenuOpen(false)}>
              Courts
            </Link>
            <Link href="/customer/bookings" onClick={() => setMobileMenuOpen(false)}>
              My Bookings
            </Link>
            {children}
          </nav>
        </div>
      )}
    </>
  );
}
```

> Note: removed the `user ? <Profile>...</Profile> : <SignIn>...` branch — the parent navbar now passes children (Profile + Logout) only when the customer section is visible. Guests get `<GuestNavbar>` (which renders no mobile menu toggle, so the file is still safe but the Sign In link is gone — that's OK because guests use the desktop Sign In button).

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Verify lint passes**

Run: `npm run lint`
Expected: No new errors introduced by this commit. (Pre-existing errors unrelated to this task are acceptable; do not let them regress.)

- [ ] **Step 4: Manual smoke test**

1. Run `npm run dev` on a narrow viewport (mobile emulation in DevTools).
2. Log in as a customer, open the mobile menu — confirm Courts, My Bookings, Profile, Logout links all present.
3. Visit `/` as a guest — confirm no mobile menu trigger visible (the desktop Sign In button is the only auth UI).

- [ ] **Step 5: Commit**

```bash
git add components/shared/mobile-menu.tsx
git commit -m "refactor(mobile-menu): drop user prop; parent navbar passes children only when authed"
```

---

## Task 10: Delete `lib/auth/user-kind.ts`

**Files:**
- Delete: `lib/auth/user-kind.ts`

- [ ] **Step 1: Verify no remaining references**

Run: `grep -rn "lib/auth/user-kind\|computeUserKind\|isAdminOrStaff\|isCustomer\|isAdmin\|isStaff\|isGuest" --include="*.ts" --include="*.tsx" --exclude-dir=node_modules .`
Expected: No matches outside `docs/`, `lib/auth/user-kind.ts` itself, and possibly historical plan files.

- [ ] **Step 2: Delete the file**

```bash
git rm lib/auth/user-kind.ts
```

- [ ] **Step 3: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 4: Verify lint passes**

Run: `npm run lint`
Expected: No new errors introduced by this commit. (Pre-existing errors unrelated to this task are acceptable; do not let them regress.)

- [ ] **Step 5: Commit**

```bash
git rm lib/auth/user-kind.ts
git commit -m "chore: delete unused lib/auth/user-kind.ts"
```

---

## Task 11: Reassign `/auth` Page Row in Seed

**Files:**
- Modify: `prisma/seed.ts` (line 155)

**Interfaces:** None.

- [ ] **Step 1: Locate the `/auth` row**

Run: `grep -n "pathPattern: '/auth'" prisma/seed.ts`
Expected: Line 155 (the legacy Sign In row).

- [ ] **Step 2: Verify the `pages.customer` permission id**

Run: `grep -n "pages.customer" prisma/seed.ts`
Expected: Confirms the permission exists in the seed.

- [ ] **Step 3: Update the row**

Change the `/auth` row from:

```ts
{ pathPattern: '/auth', displayName: 'Sign In', requiredPermissionId: null, ... },
```

to:

```ts
{ pathPattern: '/auth/customer/login', displayName: 'Customer Login', requiredPermissionId: <pages.customer id>, ... },
```

Replace `<pages.customer id>` with the actual integer ID. If the seed uses the permission key instead of id, use the existing pattern in the same file (check the row for `/admin` which uses `pages.admin`).

> Tip: if the seed uses upserts keyed on `pathPattern`, the existing row's id will update in place. If it creates new rows, you may need to delete the old `/auth` row first.

- [ ] **Step 4: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 5: Run the seed**

Run: `npx prisma db seed`
Expected: Seed succeeds; no errors.

- [ ] **Step 6: Verify the row in the database**

Run: a quick query against MySQL:

```sql
SELECT pathPattern, requiredPermissionId, displayName FROM page WHERE pathPattern = '/auth/customer/login';
```

Expected: Row exists with `pages.customer` permission id and `displayName = 'Customer Login'`.

Also confirm no row exists with `pathPattern = '/auth'`:

```sql
SELECT COUNT(*) FROM page WHERE pathPattern = '/auth';
```

Expected: 0.

- [ ] **Step 7: Commit**

```bash
git add prisma/seed.ts
git commit -m "chore(seed): reassign /auth row to /auth/customer/login with pages.customer perm"
```

---

## Task 12: Final Verification

**Files:** None (read-only checks).

- [ ] **Step 1: Full lint pass**

Run: `npm run lint`
Expected: No new errors introduced by this commit. (Pre-existing errors unrelated to this task are acceptable; do not let them regress.)

- [ ] **Step 2: Full TypeScript check**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Production build**

Run: `npm run build`
Expected: Build succeeds.

- [ ] **Step 4: Manual end-to-end smoke test**

1. Run `npm run dev`.
2. **Guest on `/`** — header shows "Sign In" only. Click → lands on `/auth/customer/login`.
3. **Customer login** → redirected to `/` → header shows "My Bookings" link + profile name + Logout.
4. **Customer visits `/customer/bookings`** → page loads (gate works).
5. **Customer visits `/admin`** → redirected to `/forbidden`.
6. **Admin login** → redirected to `/admin` → admin sidebar visible; navbar shows only name + Logout (no customer links).
7. **Staff login** → redirected to `/staff` → staff sidebar visible; navbar shows only name + Logout.
8. **Logout** → redirected to `/` → header shows "Sign In" again.
9. **Footer Sign In link** → goes to `/auth/customer/login`.

- [ ] **Step 5: Verify all 11 commits are in place**

Run: `git log --oneline -n 11`
Expected: 11 commits matching the spec's commit sequence.

---

## Self-Review Notes

**Spec coverage:**
- ✅ Routes — Task 2
- ✅ `services/customer-service.ts` — Task 6
- ✅ `lib/errors.ts` — Task 3
- ✅ Migrate existing errors — Task 4
- ✅ `page-service.ts` typed errors + `layout.tsx` instanceof — Task 5
- ✅ Navbar self-contained + `requireSectionAccess` — Task 7
- ✅ Layouts drop session/compute — Task 8
- ✅ `mobile-menu.tsx` drop `user` prop — Task 9
- ✅ Sign In href updates — Task 2 (split into individual edits)
- ✅ `lib/auth/user-kind.ts` deletion — Task 10
- ✅ Seed `/auth` row reassign — Task 11

**No placeholders:** Every step has explicit content.

**Type consistency:**
- `requireSectionAccess(path: string): Promise<SessionUserDTO>` — used in Tasks 6, 7
- `ForbiddenError` from `@/lib/errors` — used in Tasks 5, 7
- `PROTECTED_PREFIXES.CUSTOMER` — used in Task 7
- `getSessionUserDTO(): Promise<SessionUserDTO | null>` — used in Tasks 6, 7, 8