# Auth Signed-In Guard — Layout-Based Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redirect signed-in users away from `app/(public)/auth/*` login pages to `/` using a shared auth layout — no per-page edits, no middleware changes.

**Architecture:** A new `services/auth-service.ts` exports `isSignedIn()` — pure logic, returns `boolean`, calls no `redirect`. A new `app/(public)/auth/layout.tsx` calls `isSignedIn()` and owns the `redirect()` call itself. Mirrors `app/(protected)/layout.tsx`'s gate-then-render pattern. All three auth pages become children of the layout automatically.

**Tech Stack:** Next.js 16 App Router (Server Component layout), better-auth session, `redirect` from `next/navigation`.

---

## File Structure

| File | Action | Responsibility |
|---|---|---|
| `services/auth-service.ts` | **Create** | `isSignedIn()` — pure logic, returns `boolean`, no `redirect` |
| `app/(public)/auth/layout.tsx` | **Create** | Owns `redirect('/')` — calls service, renders children |
| `app/(public)/auth/customer/page.tsx` | Untouched | Becomes child of new layout automatically |
| `app/(public)/auth/admin/login/page.tsx` | Untouched | Becomes child of new layout automatically |
| `app/(public)/auth/staff/login/page.tsx` | Untouched | Becomes child of new layout automatically |
| `proxy.ts` | Untouched | No changes — `/auth/*` stays outside its matcher |
| `data/auth.ts` | Untouched | `getSessionUserDTO()` already exists |

**Why no page edits:** Next.js route-group layouts wrap all pages within the group. `app/(public)/auth/layout.tsx` is a sibling of `page.tsx`, `admin/login/page.tsx`, and `staff/login/page.tsx` within the `(auth)` folder — it applies to all three without any import or prop changes.

---

## Global Constraints

- `import 'server-only'` must be the first line of `services/auth-service.ts`.
- `services/auth-service.ts` contains **logic only** — no `redirect` from `next/navigation`. The layout owns all redirect calls.
- `redirect()` from `next/navigation` throws `NEXT_REDIRECT` — it must be called directly in the layout, not inside a `try/catch` that would swallow the throw.
- `isSignedIn` must live in `services/` (not `data/`), matching the DTO-vs-service split established by `data/page-dto.ts` / `services/page-service.ts`.

---

## Task 1: Create `services/auth-service.ts`

**Files:**
- Create: `services/auth-service.ts`

**Implementation:**

```ts
// services/auth-service.ts
import 'server-only';

import { getSessionUserDTO } from '@/data/auth';

/**
 * Page-access guard for public auth routes.
 *
 * Returns `true` if the user has an active session, `false` otherwise.
 * Logic-only — the caller decides what to do with the result. The layout
 * (not this service) calls `redirect()`.
 *
 * Mirrors `requirePageAccess` in `services/page-service.ts` but inverted:
 * that one throws on deny; this one returns a boolean.
 */
export async function isSignedIn(): Promise<boolean> {
  const user = await getSessionUserDTO();
  return !!user;
}
```

**Commit:**
```bash
git add services/auth-service.ts
git commit -m "feat(auth): add isSignedIn guard helper in services/auth-service"
```

---

## Task 2: Create `app/(public)/auth/layout.tsx`

**Files:**
- Create: `app/(public)/auth/layout.tsx`

**Note:** The layout owns the `redirect()` call. The service is pure logic.

**Implementation:**

```tsx
// app/(public)/auth/layout.tsx
import { redirect } from 'next/navigation';
import { isSignedIn } from '@/services/auth-service';

/**
 * Shared layout for all auth pages under `app/(public)/auth/**`.
 *
 * Mirrors `app/(protected)/layout.tsx`'s gate-then-render pattern: if the
 * user is already signed in, redirect to '/' so the login form is never
 * shown. The middleware (`proxy.ts`) deliberately does not cover `/auth/*`,
 * so this layout is the only line of defense.
 *
 * `redirect()` throws NEXT_REDIRECT — must be called BEFORE the JSX return,
 * exactly like the protected layout's deny redirect.
 */
export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const signedIn = await isSignedIn();
  if (signedIn) {
    redirect('/');
  }
  return <>{children}</>;
}
```

**Commit:**
```bash
git add app/(public)/auth/layout.tsx
git commit -m "feat(auth): add shared auth layout that redirects signed-in users to /"
```

---

## Manual Testing Commands

```bash
# 1. Start dev server
npm run dev

# 2. Create the service file (paste the content from Task 1)
# 3. Create the layout file (paste the content from Task 2)

# 4. Run linter to verify no TypeScript errors
npm run lint

# 5. Run type check
npx tsc --noEmit
```

**Browser manual checks:**

1. Open `http://localhost:3000/auth/customer` while **signed out** — form renders normally.
2. Sign in as a customer. After redirect to `/`, manually navigate to `/auth/customer` — should redirect immediately to `/`.
3. Sign in as admin. After redirect to `/admin`, manually navigate to `/auth/admin/login` — should redirect immediately to `/`.
4. Sign in as staff. After redirect to `/staff`, manually navigate to `/auth/staff/login` — should redirect immediately to `/`.
5. Cross-role check: while signed in as customer, visit `/auth/admin/login` and `/auth/staff/login` — both should redirect to `/`.

---

## Self-Review Checklist

- [ ] `import 'server-only'` is the first line of `services/auth-service.ts`.
- [ ] `services/auth-service.ts` has **no** `redirect` import from `next/navigation` — pure logic only.
- [ ] `redirect()` lives only in `app/(public)/auth/layout.tsx`.
- [ ] `isSignedIn` is in `services/`, not `data/`, matching the established DTO/service split.
- [ ] All three page files are **untouched** — layout-based coverage means no edits.
- [ ] `proxy.ts` matcher is unchanged.
- [ ] `services/auth-service.ts` exports exactly one function (`isSignedIn`) — focused, single-responsibility.
- [ ] Commit messages use `feat(auth):` prefix.
