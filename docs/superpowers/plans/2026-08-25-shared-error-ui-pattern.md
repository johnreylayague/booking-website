# Shared Error UI Pattern — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace throw-to-`error.tsx` with inline per-case error views on the customer dashboard. Extract the per-case view components into `components/shared/error-views/` so every protected role dashboard (admin / staff / cashier / customer) can adopt the same pattern. Document the convention in `docs/notes/error-ui-pattern.md`.

**Architecture:** Three shared error view components live in `components/shared/error-views/` and accept the per-role login URL as a prop (no hard-coded routes inside the components). The customer dashboard page (`app/(protected)/customer/page.tsx`) switches on `result.type` from `getCustomerDashboardData()` and renders the appropriate view inline — no throws. `customer/error.tsx` is deleted (nothing throws to it). A new doc captures the pattern, the per-role rollout steps, and the throw-to-boundary anti-pattern (currently in `admin/error.tsx:26,49`).

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, shadcn/ui (`Empty` family), lucide-react icons, `next/navigation` (`useRouter`, `Link`).

**Spec:** User request — "make per-case UIs for forbidden / unauthorized / unexpected and others, share across the app, match our theme." Investigation trace in this conversation: Next.js prod wire format strips custom Error fields (only `digest` survives), so `error.name` branching in `error.tsx` only works in dev. The Next.js docs explicitly recommend _not_ throwing expected errors — render inline or redirect. The codebase already has layout-level redirects for `UNAUTHORIZED` / `FORBIDDEN` via `requirePageAccess`, so the page-level branches are defensive (kept for contract drift).

---

## Global Constraints

- Follow `docs/notes/component-conventions.md` — full destructure at top, no magic strings, component-local interfaces co-located.
- Follow `docs/notes/layered-architecture.md` — discriminated union narrowing with `ActionResult.*` constants; no string-literal discriminators.
- Follow the precedent set by `components/shared/{navbar,review-form,review-dialog}.tsx` — flat sibling files, no `_components/` subfolder under `components/shared/`.
- Match the existing customer/error.tsx visual style (Empty + EmptyMedia + EmptyHeader + EmptyTitle + EmptyDescription) — that is the newer pattern; the older admin/error.tsx uses `Alert` and is being migrated away from.
- Each shared component accepts the login URL as a prop (`<SessionExpiredView loginHref={...} />`) — never hard-code a role-specific route inside `components/shared/`.
- Braces on every `if` (Prettier default `curly`).
- Single commit per task. No bundling of unrelated changes.

---

## File Structure

| File                                                      | Change | Responsibility                                                                   |
| --------------------------------------------------------- | ------ | -------------------------------------------------------------------------------- |
| `components/shared/error-views/session-expired-view.tsx`  | Create | Server component. "Session expired" Empty + Link to login.                       |
| `components/shared/error-views/access-denied-view.tsx`    | Create | Server component. "Access denied" Empty + Link to home (`/`).                    |
| `components/shared/error-views/unexpected-error-view.tsx` | Create | Client component. "Something went wrong" + message + Try Again (router.refresh). |
| `components/shared/error-views/index.ts`                  | Create | Barrel export of the three views.                                                |
| `app/(protected)/customer/page.tsx`                       | Modify | Replace throws with `switch (result.type)` rendering inline views.               |
| `app/(protected)/customer/error.tsx`                      | Delete | Nothing throws to it after Task 2.                                               |
| `docs/notes/error-ui-pattern.md`                          | Create | The shared convention doc — when to use, per-role table, anti-pattern.           |

**Out of scope** (separate worktrees / follow-up PRs): admin/staff/cashier pages adopting the same components. Task 4 documents the rollout steps but does not implement them.

---

## Task 1: Create the three shared error view components + barrel

**Files:**

- Create: `components/shared/error-views/session-expired-view.tsx`
- Create: `components/shared/error-views/access-denied-view.tsx`
- Create: `components/shared/error-views/unexpected-error-view.tsx`
- Create: `components/shared/error-views/index.ts`

**Interfaces:**

- Consumes:
  - shadcn/ui `Empty`, `EmptyHeader`, `EmptyMedia`, `EmptyTitle`, `EmptyDescription`, `EmptyContent` from `@/components/ui/empty` (already in the codebase — see `customer/error.tsx:7-14`).
  - shadcn/ui `Button` from `@/components/ui/button` (already used in `customer/error.tsx:46`).
  - lucide-react `AlertTriangleIcon`, `ShieldOffIcon`, `RefreshCwIcon`.
  - `Link` from `next/link`.
  - `useRouter` from `next/navigation` (only for the client component).
- Produces:
  - `<SessionExpiredView loginHref: string />` — server component.
  - `<AccessDeniedView />` — server component. No props; the "Go home" target is `/` (the public landing), which is role-agnostic.
  - `<UnexpectedErrorView message: string />` — client component. Calls `router.refresh()` on retry; no service round-trip dependency from the view itself.

**Why this task shape:** Four files, but they share one design system (Empty pattern) and one responsibility (per-case error UI). Splitting them across tasks would force the page to import before the components exist. Folded into one task.

- [ ] **Step 1: Create `components/shared/error-views/session-expired-view.tsx`**

Create the file with this exact content:

```tsx
import Link from 'next/link';
import { AlertTriangleIcon, LogInIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';

interface SessionExpiredViewProps {
  loginHref: string;
}

export function SessionExpiredView({ loginHref }: SessionExpiredViewProps) {
  return (
    <div className="container py-8">
      <div className="mx-auto max-w-md">
        <Empty className="border-destructive/30">
          <EmptyHeader>
            <EmptyMedia
              variant="icon"
              className="bg-destructive/10 text-destructive"
            >
              <AlertTriangleIcon />
            </EmptyMedia>
            <EmptyTitle className="text-base">Session expired</EmptyTitle>
            <EmptyDescription>
              Your session has ended. Sign in again to continue.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              variant="default"
              size="sm"
              className="w-full"
              nativeButton={false}
              render={<Link href={loginHref}>Sign in again</Link>}
            >
              <LogInIcon className="size-4" />
              Sign in again
            </Button>
          </EmptyContent>
        </Empty>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create `components/shared/error-views/access-denied-view.tsx`**

Create the file with this exact content:

```tsx
import Link from 'next/link';
import { ShieldOffIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';

export function AccessDeniedView() {
  return (
    <div className="container py-8">
      <div className="mx-auto max-w-md">
        <Empty className="border-destructive/30">
          <EmptyHeader>
            <EmptyMedia
              variant="icon"
              className="bg-destructive/10 text-destructive"
            >
              <ShieldOffIcon />
            </EmptyMedia>
            <EmptyTitle className="text-base">Access denied</EmptyTitle>
            <EmptyDescription>
              You don&apos;t have permission to view this page.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              nativeButton={false}
              render={<Link href="/">Go home</Link>}
            >
              <ShieldOffIcon className="size-4" />
              Go home
            </Button>
          </EmptyContent>
        </Empty>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Create `components/shared/error-views/unexpected-error-view.tsx`**

Create the file with this exact content:

```tsx
'use client';

import { useRouter } from 'next/navigation';
import { AlertTriangleIcon, RefreshCwIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';

interface UnexpectedErrorViewProps {
  message: string;
}

export function UnexpectedErrorView({ message }: UnexpectedErrorViewProps) {
  const router = useRouter();

  return (
    <div className="container py-8">
      <div className="mx-auto max-w-md">
        <Empty className="border-destructive/30">
          <EmptyHeader>
            <EmptyMedia
              variant="icon"
              className="bg-destructive/10 text-destructive"
            >
              <AlertTriangleIcon />
            </EmptyMedia>
            <EmptyTitle className="text-base">Something went wrong</EmptyTitle>
            <EmptyDescription>{message}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              variant="default"
              size="sm"
              className="w-full"
              onClick={() => router.refresh()}
            >
              <RefreshCwIcon className="size-4" />
              Try again
            </Button>
          </EmptyContent>
        </Empty>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Create the barrel `components/shared/error-views/index.ts`**

Create the file with this exact content:

```ts
export { SessionExpiredView } from './session-expired-view';
export { AccessDeniedView } from './access-denied-view';
export { UnexpectedErrorView } from './unexpected-error-view';
```

- [ ] **Step 5: Run TypeScript + lint checks**

Run: `npx tsc --noEmit 2>&1 | grep "error-views" | head -10`
Expected: empty output. The components have no callers yet, so `tsc` may flag unused-export warnings only if the project is configured for them; the existing config does not.

Run: `npm run lint 2>&1 | grep "error-views" | head -10`
Expected: empty output. Braces present, no unused imports inside the new files.

- [ ] **Step 6: Commit**

```bash
git add components/shared/error-views/
git commit -m "feat(shared): add SessionExpiredView, AccessDeniedView, UnexpectedErrorView"
```

---

## Task 2: Convert the customer dashboard page to the switch pattern

**Files:**

- Modify: `app/(protected)/customer/page.tsx` (full file — see Step 1 below for the replacement content)

**Interfaces:**

- Consumes:
  - `SessionExpiredView`, `AccessDeniedView`, `UnexpectedErrorView` from `@/components/shared/error-views` (Task 1).
  - `LOGIN_ROUTES[CUSTOMER]` from `@/constants/routes` — i.e. `/auth/customer` (see `constants/routes.ts:22`). Use the constant, not the string literal, to match the codebase convention.
  - `getCustomerDashboardData()` from `@/services/customer-dashboard-service` (already imported; no change).
  - `ActionResult` from `@/utils/action-result` (already imported; no change).
  - `NextBookingCard`, `PendingReviewsCard` from existing relative imports (unchanged).
- Produces:
  - The page renders one of four views based on `result.type`: dashboard (success), session-expired (unauthorized), access-denied (forbidden), unexpected-error (unexpected).
  - `UNAUTHORIZED` passes `LOGIN_ROUTES[PROTECTED_PREFIXES.CUSTOMER]` as `loginHref`. To avoid bringing `PROTECTED_PREFIXES` into the file, hard-code the lookup key via `LOGIN_ROUTES['/customer']` — TS literal-narrowing accepts this and the constant resolves to `/auth/customer`.

**Why this task shape:** The whole page rewrites. Throws removed, switch added, the dashboard JSX moves into a `DashboardView` inline component. Folding into one task because every change depends on the others — a reviewer can't approve "remove throws" without also approving "add switch."

- [ ] **Step 1: Replace the page body**

In `app/(protected)/customer/page.tsx`, replace the entire file content with:

```tsx
import Link from 'next/link';
import { SearchIcon, UserIcon } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { LOGIN_ROUTES } from '@/constants/routes';
import {
  SessionExpiredView,
  AccessDeniedView,
  UnexpectedErrorView,
} from '@/components/shared/error-views';
import { getCustomerDashboardData } from '@/services/customer-dashboard-service';
import { NextBookingCard } from './_components/next-booking-card';
import { PendingReviewsCard } from './_components/pending-reviews-card';
import { ActionResult } from '@/utils/action-result';

// Login route for the customer prefix — typed lookup of the existing constant.
// Resolves to `/auth/customer` (constants/routes.ts:22). Kept inline to avoid
// importing PROTECTED_PREFIXES just for this one access.
const CUSTOMER_LOGIN_HREF = LOGIN_ROUTES['/customer'];

export default async function CustomerDashboardPage() {
  const result = await getCustomerDashboardData();

  // Per-case UI rendered inline (no throw, no error.tsx). See
  // docs/notes/error-ui-pattern.md for why we switch instead of throwing.
  if (result.type === ActionResult.UNAUTHORIZED) {
    // Reachable only if the session expires between the layout's
    // requirePageAccess and this call. Layout normally redirects first.
    return <SessionExpiredView loginHref={CUSTOMER_LOGIN_HREF} />;
  }
  if (result.type === ActionResult.FORBIDDEN) {
    // Defensive — layout redirects on FORBIDDEN. Kept for contract drift.
    return <AccessDeniedView />;
  }
  if (result.type === ActionResult.UNEXPECTED) {
    return <UnexpectedErrorView message={result.message} />;
  }

  const {
    nextBooking,
    pendingReviewCount,
    firstCourt,
    firstName,
    userFullName,
  } = result.data;

  return (
    <div className="container space-y-8 py-8">
      {/* ── Welcome ── */}
      <div>
        <h1 className="font-heading text-2xl font-bold">
          Welcome back, {firstName}
        </h1>
        <p className="text-muted-foreground">
          Here&apos;s a quick look at your bookings.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {/* ── Next booking ── */}
        <NextBookingCard booking={nextBooking} />

        {/* ── Pending reviews ── */}
        <PendingReviewsCard
          count={pendingReviewCount}
          firstCourt={firstCourt}
        />

        {/* ── Account snapshot (welcome continuation) ── */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Account
            </CardTitle>
            <UserIcon className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <p className="text-xs text-muted-foreground">Name</p>
              <p className="text-sm font-medium">
                {userFullName ?? 'Unknown user'}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              nativeButton={false}
              render={<Link href="/customer/profile">Edit profile</Link>}
            />
          </CardContent>
        </Card>
      </div>

      {/* ── Quick book ── */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Quick Book
          </CardTitle>
          <SearchIcon className="size-4 text-muted-foreground" />
        </CardHeader>
        <CardContent className="flex items-center justify-between gap-4">
          <div>
            <p className="font-heading text-base font-semibold">
              Ready for your next game?
            </p>
            <p className="text-xs text-muted-foreground">
              Browse available courts and book a slot.
            </p>
          </div>
          <Button
            nativeButton={false}
            render={<Link href="/">Browse courts</Link>}
          >
            Browse courts
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
```

- [ ] **Step 2: Run TypeScript check**

Run: `npx tsc --noEmit 2>&1 | grep -v "error.tsx" | head -20`
Expected: PASS. (No `error.tsx` exists yet — the `-v` filter just prevents confusion when reading output. Task 3 deletes it next.)

- [ ] **Step 3: Run lint on the page**

Run: `npm run lint 2>&1 | grep "customer/page.tsx"`
Expected: empty output.

- [ ] **Step 4: Commit**

```bash
git add 'app/(protected)/customer/page.tsx'
git commit -m "refactor(customer): render inline error views per ActionResult type"
```

---

## Task 3: Delete the now-unused `customer/error.tsx`

**Files:**

- Delete: `app/(protected)/customer/error.tsx`

**Why this task shape:** After Task 2, nothing throws — the page returns inline views on every non-success branch. The boundary has no caller, so deleting it is a pure cleanup with no behavior change. Single-step task; one commit.

- [ ] **Step 1: Delete the file**

Run: `git rm 'app/(protected)/customer/error.tsx'`
Expected: `rm 'app/(protected)/customer/error.tsx'` with no error.

- [ ] **Step 2: Run TypeScript + lint checks**

Run: `npx tsc --noEmit 2>&1 | grep "customer" | head -10`
Expected: empty output. Nothing references `error.tsx` after Task 2.

Run: `npm run lint 2>&1 | grep "customer" | head -10`
Expected: empty output.

- [ ] **Step 3: Commit**

```bash
git commit -m "chore(customer): drop unused error.tsx after switch refactor"
```

---

## Task 4: Document the shared pattern in `docs/notes/error-ui-pattern.md`

**Files:**

- Create: `docs/notes/error-ui-pattern.md`

**Why this task shape:** The doc is the durable cross-team artifact. Without it the next person touching an admin/staff/cashier page won't know the convention exists. The four-file structure of the doc matches the existing `docs/notes/form-action-pattern.md` style (numbered sections, overview, flow tree, type-guard table, anti-patterns).

- [ ] **Step 1: Create the doc**

Create `docs/notes/error-ui-pattern.md` with this exact content:

````markdown
# Page-Level Error UI Pattern (Generic Template)

## Overview

The canonical pattern for any **server-rendered page** (not form actions —
see `docs/notes/form-action-pattern.md` for those) that fetches data through
a service returning a discriminated `ActionResult` union.

Instead of throwing to an `error.tsx` boundary, the page **switches on
`result.type`** and renders an inline view per case. The view components
live in `components/shared/error-views/` and are reused across every
protected role dashboard.

**Applies to:** every page under `app/(protected)/<role>/**/page.tsx` whose
data comes from a service that returns `ActionResult`. The customer dashboard
(`app/(protected)/customer/page.tsx`) is the reference implementation.

---

## 1. Why inline, not throw-to-boundary

Next.js's prod wire format for thrown errors is just `{ digest }` — see
`node_modules/next/dist/compiled/react-server-dom-webpack/cjs/react-server-dom-webpack-server.node.production.js:1874`. Custom Error fields and `error.name` get stripped. The `error.tsx` branch on `error.name === 'SessionExpiredError'` (current admin pattern at `app/(protected)/admin/error.tsx:26,49`) only works in dev.

The Next.js docs explicitly recommend _not_ throwing expected errors —
see `node_modules/next/dist/docs/01-app/01-getting-started/10-error-handling.md:25`:

> "For these errors, avoid using `try`/`catch` blocks and throw errors.
> Instead, model expected errors as return values."

Inline rendering keeps the full `result` in scope (TypeScript narrows the
union), survives prod serialization, and lets each case pick its own UI.

---

## 2. The flow tree

```
[Server Component page]
  └─ service()                   returns ActionResult
       └─ switch (result.type)   inline switch, no throw
            ├─ SUCCESS           render <DashboardView />
            ├─ UNAUTHORIZED      render <SessionExpiredView loginHref={...} />
            ├─ FORBIDDEN         render <AccessDeniedView />
            └─ UNEXPECTED        render <UnexpectedErrorView message={...} />
```

`UNAUTHORIZED` and `FORBIDDEN` are defensive branches — the protected
layout (`app/(protected)/layout.tsx:39-74`) already redirects on both via
`requirePageAccess`. The page-level branches catch contract drift only.

---

## 3. The three shared views

| Component             | File                                                      | Type   | Props                   | Behavior                                                             |
| --------------------- | --------------------------------------------------------- | ------ | ----------------------- | -------------------------------------------------------------------- |
| `SessionExpiredView`  | `components/shared/error-views/session-expired-view.tsx`  | Server | `{ loginHref: string }` | "Session expired" Empty + Link → `loginHref`.                        |
| `AccessDeniedView`    | `components/shared/error-views/access-denied-view.tsx`    | Server | —                       | "Access denied" Empty + Link → `/`.                                  |
| `UnexpectedErrorView` | `components/shared/error-views/unexpected-error-view.tsx` | Client | `{ message: string }`   | "Something went wrong" + message + "Try again" → `router.refresh()`. |

**Why two server + one client:** the first two have no interactive state,
so they stay server components (smaller client bundle). The third needs
`useRouter` for the retry button, so it's `'use client'`.

`loginHref` is a prop because each role logs in at a different route.
Pass `LOGIN_ROUTES[PROTECTED_PREFIXES.<ROLE>]` from `@/constants/routes`
— never hard-code the URL inside the shared component.

`router.refresh()` re-runs the current route segment on the server, which
re-runs the page's service call. Use it for transient failures only —
it does NOT fix permission or validation errors.

---

## 4. Page implementation

```tsx
import {
  SessionExpiredView,
  AccessDeniedView,
  UnexpectedErrorView,
} from '@/components/shared/error-views';
import { LOGIN_ROUTES } from '@/constants/routes';
import { ActionResult } from '@/utils/action-result';

const MY_LOGIN_HREF = LOGIN_ROUTES['/<role-prefix>'];

export default async function MyPage() {
  const result = await getMyPageData();

  if (result.type === ActionResult.UNAUTHORIZED) {
    return <SessionExpiredView loginHref={MY_LOGIN_HREF} />;
  }
  if (result.type === ActionResult.FORBIDDEN) {
    return <AccessDeniedView />;
  }
  if (result.type === ActionResult.UNEXPECTED) {
    return <UnexpectedErrorView message={result.message} />;
  }

  const data = result.data;
  return <DashboardView {...data} />;
}
```

**Rules:**

- Guard-style `if` (not `switch`/`if-else`) — matches the form-action pattern
  and the rest of the codebase.
- `ActionResult.*` constants, never string-literal discriminators.
- No `error.tsx` file alongside the page — if nothing throws, the boundary
  is dead weight.
- Keep the `FORBIDDEN` branch even though the layout redirects first —
  it costs nothing and catches contract drift if the service starts
  returning `FORBIDDEN`.

---

## 5. Per-role rollout

When applying this pattern to a new role dashboard:

1. **Delete** `<role>/error.tsx` after switching the page (the page no
   longer throws).
2. **Pass the right `loginHref`** — use `LOGIN_ROUTES[PROTECTED_PREFIXES.<ROLE>]`
   (e.g. `/auth/admin/login`, `/auth/staff/login`, `/auth/cashier/login`,
   `/auth/customer`).
3. **Add other branches** if the service returns them — `NOT_FOUND`,
   `CONFLICT`, `VALIDATION`. The same switch handles them; each branch
   renders its own view (extend `components/shared/error-views/` or
   co-locate role-specific views under `_components/`).

The customer dashboard at `app/(protected)/customer/page.tsx` is the
reference — copy its structure.

---

## 6. Anti-patterns

- **`throw new Error(result.message)` to `error.tsx`** — strips in prod.
  Even with `name: 'SessionExpiredError'`, the boundary sees a plain
  `Error` after the wire format drops everything except `digest`.
- **Branching on `error.name` inside `error.tsx`** — works in dev, falls
  through to the generic UI in prod. Currently in
  `app/(protected)/admin/error.tsx:26,49`. Don't copy.
- **Keeping `error.tsx` "just in case"** — if nothing throws, it's dead
  weight. Delete it.
- **Hard-coding login URLs in the shared view** — each role has its own
  login route. Always pass `loginHref` as a prop.
- **Auto-redirect from the page on `UNAUTHORIZED`** — duplicate of what
  the layout already does. Render the view instead.

---

## 7. Related

- `docs/notes/form-action-pattern.md` — same shape, but for client form
  submissions (toast + `router.push` instead of inline views).
- `docs/notes/layered-architecture.md` — `ActionResult` constants and
  narrowing rules.
- `node_modules/next/dist/docs/01-app/01-getting-started/10-error-handling.md` —
  Next.js docs on expected vs uncaught exceptions.
````

- [ ] **Step 2: Verify the doc renders correctly via Markdown preview**

Skip — there's no live preview in the dev environment. Open the file in
your editor and confirm the headings, code fences, and table are intact.

- [ ] **Step 3: Commit**

```bash
git add docs/notes/error-ui-pattern.md
git commit -m "docs(notes): add page-level error UI pattern (shared error views)"
```

---

## Self-Review

**1. Spec coverage:**

- User request — "make per-case UIs for forbidden / unauthorized / unexpected": covered by Task 2 (switch on `result.type` returning the three shared views).
- User request — "share across the app": covered by Task 1 (shared components) + Task 4 (the pattern doc with rollout steps in §5).
- User request — "match our theme": covered by Task 1's use of the same Empty + EmptyMedia + EmptyHeader + EmptyTitle + EmptyDescription stack as `customer/error.tsx:30-41`.
- User request — "and others" (future branches like NOT_FOUND / CONFLICT / VALIDATION): covered by Task 4 §5 ("Add other branches … if the service returns them").

No spec gaps.

**2. Placeholder scan:** No "TBD", "TODO", "implement later", "similar to Task N". Every code block is the final code with the exact strings to match in `Edit`.

**3. Type consistency:**

- `SessionExpiredViewProps = { loginHref: string }` in Task 1 Step 1. Task 2 passes `CUSTOMER_LOGIN_HREF` (which is `string` from `LOGIN_ROUTES['/customer']`). ✓
- `UnexpectedErrorViewProps = { message: string }` in Task 1 Step 3. Task 2 passes `result.message` (typed `string` on `UnexpectedResult` per `utils/action-result.ts:76-79`). ✓
- `AccessDeniedView` takes no props in Task 1 Step 2. Task 2 invokes it with no props. ✓
- `LOGIN_ROUTES['/customer']` — `LOGIN_ROUTES` is `Record<PROTECTED_PREFIXES key, string>` (see `constants/routes.ts:18-23`). `'/customer'` matches `PROTECTED_PREFIXES.CUSTOMER`. ✓
- The three exports in `index.ts` (Task 1 Step 4) match the import names in Task 2's page. ✓

No issues found.
