# Move Session Fetch to PublicLayout — Design

## Summary

Move `getSession()` from `Navbar` to `app\(public)\layout.tsx`, passing `user` as a prop. Navbar becomes a pure presentational Server Component.

## Architecture

```
app\(public)\layout.tsx   (Server Component - fetches session)
    └─ <Navbar user={session?.user ?? null} />
```

## Changes

### `app\(public)\layout.tsx`

- Import `getSession` from `@/lib/actions/auth-actions`
- Fetch session, extract user, pass to `<Navbar user={user} />`

### `components/shared/navbar.tsx`

- Remove `getSession` import and call
- Change signature: `Navbar({ user }: { user: User | null })`
- Remove `console.log`
- Remove `const user = session?.user ?? null`

### `components/shared/mobile-menu.tsx`

- Update prop type if `user` is passed as prop

## Data Flow

```
getSession() → layout.tsx → Navbar(user) → MobileMenuToggle(user)
```

## Constraints

- Navbar stays a Server Component (no `"use client"` added)
- `logout` action continues to work via server actions
- No UI or behavior changes
