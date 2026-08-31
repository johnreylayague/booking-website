# Page-Level Error UI Pattern (Generic Template)

## Overview

The canonical pattern for any **server-rendered page** (not form actions —
see `docs/notes/form-action-pattern.md` for those) that fetches data through
a service returning a discriminated `ActionResult` union.

Instead of throwing to an `error.tsx` boundary, the page **switches on
`result.type`** and renders an inline component per case. The components
live in `components/shared/error/` and are reused across every protected
role dashboard.

**Applies to:** every page under `app/(protected)/<role>/**/page.tsx` whose
data comes from a service that returns `ActionResult`. The customer dashboard
(`app/(protected)/customer/page.tsx`) is the reference implementation.

---

## 1. Why inline, not throw-to-boundary

Next.js's prod wire format for thrown errors is just `{ digest }` — see
`node_modules/next/dist/compiled/react-server-dom-webpack/cjs/react-server-dom-webpack-server.node.production.js`. Custom Error fields and `error.name` get stripped. The `error.tsx` branch on `error.name === 'SessionExpiredError'` (the prior admin pattern, removed when pages were converted to inline views — see commit 4f92045) only works in dev.

The Next.js docs explicitly recommend _not_ throwing expected errors —
see `node_modules/next/dist/docs/01-app/01-getting-started/10-error-handling.md`:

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
            ├─ SUCCESS           render <Dashboard />
            ├─ UNAUTHORIZED      render <SessionExpired loginHref={...} />
            ├─ FORBIDDEN         render <AccessDenied />
            └─ UNEXPECTED        render <UnexpectedError message={...} />
```

`UNAUTHORIZED` and `FORBIDDEN` are defensive branches — the protected
layout (`app/(protected)/layout.tsx`) already redirects on both via
`requirePageAccess`. The page-level branches catch contract drift only.

---

## 3. The three shared components

| Component         | File                                           | Type   | Props                   | Behavior                                                             |
| ----------------- | ---------------------------------------------- | ------ | ----------------------- | -------------------------------------------------------------------- |
| `SessionExpired`  | `components/shared/error/session-expired.tsx`  | Server | `{ loginHref: string }` | "Session expired" Empty + Link → `loginHref`.                        |
| `AccessDenied`    | `components/shared/error/access-denied.tsx`    | Server | —                       | "Access denied" Empty + Link → `/`.                                  |
| `UnexpectedError` | `components/shared/error/unexpected-error.tsx` | Client | `{ message: string }`   | "Something went wrong" + message + "Try again" → `router.refresh()`. |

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
import { SessionExpired } from '@/components/shared/error/session-expired';
import { AccessDenied } from '@/components/shared/error/access-denied';
import { UnexpectedError } from '@/components/shared/error/unexpected-error';
import { LOGIN_ROUTES } from '@/constants/routes';
import { ActionResult } from '@/utils/action-result';

const MY_LOGIN_HREF = LOGIN_ROUTES['/<role-prefix>'];

export default async function MyPage() {
  const result = await getMyPageData();

  if (result.type === ActionResult.UNAUTHORIZED) {
    return <SessionExpired loginHref={MY_LOGIN_HREF} />;
  }
  if (result.type === ActionResult.FORBIDDEN) {
    return <AccessDenied />;
  }
  if (result.type === ActionResult.UNEXPECTED) {
    return <UnexpectedError message={result.message} />;
  }

  const data = result.data;
  return <Dashboard {...data} />;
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

The pattern is now applied to every protected page that fetches through an
`ActionResult`-returning service:

- `app/(protected)/customer/page.tsx` (dashboard) — `LOGIN_ROUTES['/customer']`
- `app/(protected)/customer/bookings/page.tsx` — customer role (no UNAUTH branch)
- `app/(protected)/customer/profile/page.tsx` — customer role (UNAUTHORIZED/FORBIDDEN/UNEXPECTED)
- `app/(protected)/admin/page.tsx` (dashboard) — `LOGIN_ROUTES['/admin']`
- `app/(protected)/admin/bookings/page.tsx` — admin role (UNEXPECTED only)
- `app/(protected)/admin/courts/page.tsx` — admin role (UNEXPECTED only)
- `app/(protected)/admin/operating-hours/page.tsx` — admin role (UNEXPECTED only)
- `app/(protected)/admin/pages/page.tsx` — admin role (UNEXPECTED only)
- `app/(protected)/admin/rbac/page.tsx` — admin role (full UNAUTH/FORBIDDEN/UNEXPECTED)
- `app/(protected)/admin/sport-types/page.tsx` — admin role (UNEXPECTED only)
- `app/(protected)/admin/venues/page.tsx` — admin role (UNEXPECTED only)
- `app/(protected)/cashier/pos/page.tsx` — `LOGIN_ROUTES['/cashier']`
- `app/(protected)/cashier/dashboard/page.tsx` — `LOGIN_ROUTES['/cashier']`
- `app/(protected)/cashier/bookings/page.tsx` — `LOGIN_ROUTES['/cashier']`
- `app/(protected)/staff/page.tsx` — `LOGIN_ROUTES['/staff']`

When adding a new role-protected page:

1. **Delete** `<role>/error.tsx` if it exists (the page no longer throws).
2. **Pass the right `loginHref`** — use `LOGIN_ROUTES[PROTECTED_PREFIXES.<ROLE>]`
   (e.g. `/auth/staff/login` for a new staff dashboard; all four are in
   `constants/routes.ts`).
3. **Only add the branches the service actually returns** — most pages
   only return `UNEXPECTED`. Adding `UNAUTH`/`FORBIDDEN` is defensive
   (they don't reach the page because the layout redirects first).
4. **Add other branches** if the service returns them — `NOT_FOUND`,
   `CONFLICT`, `VALIDATION`. The same switch handles them; each branch
   renders its own component (extend `components/shared/error/` or
   co-locate role-specific components under `_components/`).

The customer dashboard at `app/(protected)/customer/page.tsx` remains
the reference implementation.

---

## 6. Anti-patterns

- **`throw new Error(result.message)` to `error.tsx`** — strips in prod.
  Even with `name: 'SessionExpiredError'`, the boundary sees a plain
  `Error` after the wire format drops everything except `digest`.
- **Branching on `error.name` inside `error.tsx`** — works in dev, falls
  through to the generic UI in prod. Was previously in
  `app/(protected)/admin/error.tsx` (deleted in commit 4f92045 when the admin
  dashboard converted to inline views). The page-level throw + boundary branch
  on `error.name` pattern is gone — don't reintroduce it elsewhere.
- **Keeping `error.tsx` "just in case"** — if nothing throws, it's dead
  weight. Delete it.
- **Hard-coding login URLs in the shared component** — each role has its own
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
