# Architecture Design

**Date:** 2026-07-25

---

## System Overview

Court booking platform — customers browse courts by sport type, select time slots, and complete bookings. Admins manage courts, availability, and bookings.

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js 16 (App Router) — server components, server actions |
| Database | Prisma ORM + MariaDB (via `@prisma/adapter-mariadb`) |
| Auth | better-auth with Prisma adapter (email/password, sessions) |
| UI | shadcn/ui + Radix UI + Tailwind CSS 4 |
| Forms | React Hook Form + Zod validation |
| Testing | Playwright E2E |

---

## Route Structure

```
app/(main)/           # Customer-facing
  auth/               # Login, signup
  courts/             # Court listing
  booking/            # Booking flow → confirmation
  checkout/           # Payment
  profile/            # User profile
  bookings/           # My bookings

app/admin/            # Admin dashboard
  courts/             # Court CRUD
  availability/       # Manage slots
  bookings/           # All bookings
```

---

## Data Model

```
SportType ──1:M── Court ──1:M── OperatingHours
                  │
                  └──1:M── BlockedSlot
Venue ──1:M── Court

better-auth: User, Session, Account, Verification (managed externally)
Profile (custom user profile: fullName, email, phoneNumber, profileStatus)
```

### Profiles vs Users

better-auth manages `User`, `Session`, `Account`, and `Verification` tables as implementation details. The application layer uses `Profile` (`lib/schemas/profile-schema.ts`) for user identity — `Profile.email` is the application-level identifier.

On signup, both records are created: `User` (via better-auth) and `Profile` (via `profile-actions.ts`).

---

## Component Architecture

```
components/ui/        # shadcn primitives (Button, Dialog, Table...)
components/shared/    # Navbar, Footer, CourtCard
components/admin/     # admin-sidebar, admin-specific components
```

### Custom Hooks

- `useMobile()` — detect mobile viewport
- `useDebounce<T>()` — debounce values (located in `lib/hooks.ts`)

---

## Auth Flow

- better-auth handles session cookies via `nextCookies()` plugin
- `authClient` (`lib/auth-client.ts`) — used by client components
- `auth` (`lib/auth.ts`) — used by server actions and route handlers
- Signup creates both `User` (better-auth) and `Profile` (app-specific)

### Key Auth Files

| File | Purpose |
|------|---------|
| `lib/auth.ts` | Server-side better-auth instance with Prisma adapter |
| `lib/auth-client.ts` | Client-side auth client (`createAuthClient`) |
| `lib/actions/auth-actions.ts` | Server actions: signup, login, logout, etc. |
| `lib/schemas/auth-schema.ts` | Zod schemas for auth form validation |

---

## Data Layer (`lib/`)

```
lib/
  prisma.ts           # Prisma client with MariaDB adapter
  auth.ts             # better-auth server instance
  auth-client.ts      # better-auth client instance
  hooks.ts            # Shared hooks (useDebounce, useMobile)
  utils.ts            # Utility functions (cn for Tailwind)
  types.ts            # TypeScript interfaces
  queries/            # Database read queries (court, venue, profile, etc.)
  actions/            # Server actions (court-actions, auth-actions, profile-actions)
  schemas/            # Zod validation schemas
  utils/              # toast-utils.ts
```

---

## External Integrations

None currently — all data is self-contained in MariaDB.

---

## Future Extensibility Points

- OAuth providers via better-auth plugins
- Payment gateway (Stripe) for checkout flow
- Email notifications via better-auth email plugin
- Image upload for court photos (currently stored as JSON URLs)

---

## Decisions Record

| Decision | Rationale |
|----------|-----------|
| better-auth over NextAuth | Lighter, framework-agnostic, better Prisma integration |
| Prisma adapter pattern | All auth tables managed in same schema as app data |
| Server actions for mutations | Co-located with schema validation, easy to call from forms |
| shadcn/ui + Tailwind | Fast UI development with consistent design system |
