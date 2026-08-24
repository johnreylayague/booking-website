# Codebase Overview

A booking platform for sports courts. This document is the entry point for the codebase —
what it is, how it is shaped, and where to look next.

For folder layout, see [`folder-structure.md`](./folder-structure.md). For the strict
layer rule that every new feature must follow, see
[`docs/notes/layered-architecture.md`](../notes/layered-architecture.md).

## Tech Stack

| Layer         | Choice                                                                                                                       |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Framework     | Next.js 16 (App Router) — note: breaking changes from older majors; read `node_modules/next/dist/docs/` before writing code. |
| Language      | TypeScript (strict), React 19                                                                                                |
| Database      | MariaDB via Prisma 7 (`@prisma/adapter-mariadb`)                                                                             |
| Auth          | better-auth 1.6 + Prisma adapter                                                                                             |
| Authorization | Custom RBAC layer (roles, permissions, policies)                                                                             |
| UI            | shadcn/ui (Base UI under the hood) + Tailwind 4                                                                              |
| Forms         | React Hook Form + Zod resolvers                                                                                              |
| Dates / Time  | date-fns + `@date-fns/tz`; all court times in PHT                                                                            |
| Validation    | Zod 4                                                                                                                        |
| Storage       | Cloudinary (image uploads via `services/upload.ts`)                                                                          |
| Reporting     | ExcelJS for revenue exports, Recharts for dashboards                                                                         |
| Testing       | Playwright (E2E + component), ESLint, Prettier                                                                               |
| Container     | Docker Compose for MariaDB                                                                                                   |

## Architecture

### Layered (strict one-way)

```
page.tsx  →  services/  →  data/  →  Prisma
   ↑            ↑
   └── actions/ ┘   (Server Actions call services, not data)
```

- **Pages** call `services/` only.
- **Services** call `data/` only, perform filtering/arithmetic inline, and never reach
  into another service's internals.
- **Data** is the only layer that talks to Prisma; it returns DTOs, not raw entities.
- **Server Actions** live in `actions/` and delegate to services.

Full rule with examples: `docs/notes/layered-architecture.md`.

### Server Action Pattern

Every action returns a discriminated `ActionResult` envelope (success/error/unauthorized)
defined in `utils/action-result.ts`. Forms use the `form-action-pattern` helper described
in `docs/notes/form-action-pattern.md`.

### Route Groups

`(public)` vs `(protected)` — the protected layout is the auth gate. Inside it, each role
(`admin`, `cashier`, `customer`, `staff`) has its own layout and feature folders.

## Domain Modules

The codebase is organized around these domains. Each maps to a service + data pair.

| Domain          | Service                                                        | Notes                                                  |
| --------------- | -------------------------------------------------------------- | ------------------------------------------------------ |
| Booking         | `services/booking-service.ts`                                  | Core entity — customer + admin + cashier flows         |
| Court           | `services/court-detail-service.ts`                             | Public court browse; admin CRUD via admin-*            |
| Operating hours | `services/availability-service.ts`                             | Per-venue/court hours + slot generation (PHT timezone) |
| RBAC            | `services/rbac-policy.ts`, `admin-rbac-service.ts`             | Roles, permissions, policies                           |
| Page content    | `services/page-service.ts`, `admin-page-service.ts`            | CMS for landing and marketing pages                    |
| Review          | `services/review-service.ts`                                   | Customer reviews on completed bookings                 |
| Revenue         | `services/report-service.ts`, `cashier-revenue-service.ts`     | Reports + ExcelJS export                               |
| POS / Cashier   | `services/cashier-pos-service.ts`, `cashier-sweep-service.ts`  | Walk-in booking + end-of-day sweep                     |
| Customer        | `services/customer-booking-service.ts`, `dashboard`, `profile` | End-user scope (dashboard, profile, bookings)          |
| Admin           | `services/admin-*-service.ts`                                  | Admin-only operations per domain                       |
| Auth            | `services/auth-service.ts`                                     | Session + role gating                                  |
| Upload          | `services/upload.ts`                                           | Cloudinary signing + helpers                           |

DTO shaping lives next to queries in `data/<domain>-dto.ts`. Constants live in
`constants/` (permissions, route paths, icons, timezones, display labels).

## Authentication & Authorization

- **Auth**: better-auth is wired in `lib/auth.ts` (server) and `lib/auth-client.ts` (client).
  The `api/auth/[...betterauth]` route handler exposes the auth endpoints.
- **RBAC**: roles and permissions are stored in Prisma and seeded by `prisma/seed.ts`
  (`admin`, `super-admin`, `customer`, `cashier`, `staff`, etc.). `services/rbac-policy.ts`
  is the read path; `services/admin-rbac-service.ts` is the admin write path.
  Enforcement points: `(protected)/layout.tsx` (gate), role layouts (role gate), and
  per-action checks inside services and server actions.
- **Proxy**: `proxy.ts` runs at the request layer (Next.js 16 middleware). Use it for
  request-level redirects/headers, not for authorization decisions.

## Dev Commands

From `package.json` and `CLAUDE.md`:

```bash
npm run dev                 # Next.js dev server at http://localhost:3000
npm run build               # Production build
npm run start               # Production server
npm run lint                # ESLint
npm run format              # Prettier write
npm run db:seed             # Prisma seed + court seed
npm run db:seed:catalog     # Court catalog seed only

npx playwright test                       # E2E suite
npx playwright test tests/<file>          # Single spec
```

Database is started via `docker-compose.yaml`. `.env.example` shows the required variables.

## Code Conventions

- **Server Actions** return `ActionResult`; never throw across the boundary.
- **DTOs** in `data/` shape what the UI receives; never pass Prisma entities up.
- **Time** is stored UTC and rendered in PHT (`utils/date-pht.ts`,
  `utils/operating-hours-pht.ts`).
- **Money** uses cents (integers); format only at the edge (`utils/number-format.ts`).
- **Money/date** formatting and array helpers are in `utils/`; layer-specific logic
  stays inline in services (see layered-architecture.md).

## Where to Go Next

- New to the project? Read `docs/notes/layered-architecture.md` first.
- Adding a feature? Follow the `services → data` rule and reuse the action pattern.
- Schema changes? Read `docs/prisma/commands-reference.md` and use `mcp__Prisma__*` before
  running migrations.
- Debugging? `docs/fix/` is reserved for capture-on-the-fly bug notes.
