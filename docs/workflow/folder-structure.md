# Folder Structure

Annotated map of the project root. Pair with `docs/notes/layered-architecture.md` for the
`page.tsx → services/ → data/` rule that governs every folder below.

## Top-Level Folders

| Folder        | Purpose                                                                                        |
| ------------- | ---------------------------------------------------------------------------------------------- |
| `app/`        | Next.js App Router. Route groups, layouts, pages, and route handlers.                          |
| `actions/`    | Server Actions invoked from client components (forms, mutations).                              |
| `components/` | React UI. `shared/` for app-specific, `ui/` for shadcn primitives.                             |
| `constants/`  | Static lookup data — permissions, route paths, icons, timezones, display labels.               |
| `data/`       | Prisma queries and DTO mappings. Called by `services/`, never pages.                           |
| `hooks/`      | Reusable React hooks (debounce, mobile breakpoint).                                            |
| `lib/`        | Cross-cutting infra — Prisma client, better-auth setup, `cn` utility.                          |
| `prisma/`     | `schema.prisma`, migrations, generated client, seed scripts.                                   |
| `public/`     | Static assets served as-is at the site root.                                                   |
| `services/`   | Business logic and orchestration. The only layer pages and actions call.                       |
| `types/`      | Shared type-only declarations. No `import 'server-only'` — safe for both client and server.    |
| `utils/`      | Pure helpers (date math, formatting, action result envelopes). **Reusable functions go here.** |

Supporting files at the project root: `next.config.ts`, `proxy.ts` (request middleware),
`eslint.config.mjs`, `prettier` config, `playwright.config.ts`, `docker-compose.yaml`,
`components.json` (shadcn registry config).

## `app/` — Route Groups

Next.js route groups use `(name)` parentheses. They are layout/URL-segregation tools, not URL segments.

```
app/
├── (public)/              Unauthenticated pages
│   ├── auth/              Sign-in, sign-up, password reset (admin/customer/cashier/staff subfolders)
│   ├── courts/            Public court browsing
│   ├── _components/       Public-only widgets (also nested under `courts/[id]/`, `auth/<role>/`)
│   ├── _schemas/          Public-only form schemas (also nested under `auth/`)
│   ├── layout.tsx         Guest navbar, footer
│   └── page.tsx           Landing
│
├── (protected)/           Authenticated app; gated by the (protected) layout
│   ├── admin/             Admin-only console (RBAC enforced)
│   ├── cashier/           POS + revenue
│   ├── customer/          End-user dashboard, bookings, profile
│   ├── staff/             Staff-only landing
│   └── layout.tsx         Authed navbar, session guard
│
├── api/                   Route handlers (currently `api/auth` for better-auth)
│
├── forbidden/             403 page
├── global-error.tsx       Root error boundary
├── globals.css            Tailwind 4 entry
└── layout.tsx             Root layout (html, body, providers)
```

### Per-Role Subtrees

Each role folder follows the same convention:

```
(role)/
├── _components/           Role-scoped React components
├── _lib/                  Non-reusable helpers scoped to this role (private). Reusable functions go in `utils/`.
├── _schemas/              Zod schemas for forms in this role (or in a feature folder beneath)
├── <feature>/             Feature routes (e.g. bookings/, courts/, rbac/). May also have its own `_components/`, `_lib/`, `_schemas/`.
├── layout.tsx             Role layout (nav, role check)
├── page.tsx               Role landing
└── error.tsx / not-found.tsx  Role-scoped error pages
```

Special: `app/(protected)/admin/[...slug]/` is a catch-all admin route.

## `components/`

```
components/
├── shared/                App-specific composite UI (navbars, dialogs, forms)
└── ui/                    shadcn primitives (button, card, dialog, table, …)
                           Treat as a vendored library — don't add app logic here.
```

Form schemas paired with shared components live in the route folder that uses them
(e.g. `app/(public)/auth/_schemas/`), not under `components/shared/`.

## `services/` and `data/` Pairing

Most domain modules follow this pattern: `services/<domain>-service.ts` paired with
`data/<domain>.ts` (queries) and `data/<domain>-dto.ts` (shaping). Examples:
`services/booking-service.ts` ↔ `data/booking.ts` + `data/booking-dto.ts`;
`services/rbac-policy.ts` ↔ `data/rbac.ts` + `data/permissions-dto.ts`.

The pattern is common but not universal — some `data/` files are scoped helpers
(`cashier-filters.ts`, `revenue-where.ts`, `dto-helpers.ts`) without a matching
`data/<domain>.ts`.

See `docs/notes/layered-architecture.md` for the strict one-way rule and the inline-logic
rule (no extracted helpers for filtering/arithmetic/transformation in services).

## `docs/` Conventions

From `CLAUDE.md`, every `docs/<folder>/<file>.md`. Existing folders:

- `docs/workflow/` — architecture, codebase, developer guide (this file)
- `docs/notes/` — quick-reference patterns (numbered code-block style)
- `docs/prisma/` — Prisma setup and commands
- `docs/better-auth/` — auth setup (folder reserved, not yet populated)
- `docs/context/` — project-specific rules (folder reserved, not yet populated)
- `docs/fix/` — implementation errors and fixes (folder reserved, not yet populated)
