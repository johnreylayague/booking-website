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
`node_modules/next/dist/compiled/react-server-dom-webpack/cjs/react-server-dom-webpack-server.node.production.js`. Custom Error fields and `error.name` get stripped. The `error.tsx` branch on `error.name === 'SessionExpiredError'` (current admin pattern at `app/(protected)/admin/error.tsx`) only works in dev.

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
            ├─ SUCCESS           render <DashboardView />
            ├─ UNAUTHORIZED      render <SessionExpiredView loginHref={...} />
            ├─ FORBIDDEN         render <AccessDeniedView />
            └─ UNEXPECTED        render <UnexpectedErrorView message={...} />
```

`UNAUTHORIZED` and `FORBIDDEN` are defensive branches — the protected
layout (`app/(protected)/layout.tsx`) already redirects on both via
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
  `app/(protected)/admin/error.tsx`. Don't copy.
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
