---
description: DAL and DTO pattern for data access
---

## DAL & DTO Pattern

```
page.tsx (Server Component)
  └─ action (lib/actions/[name]-actions.ts)
       └─ DAL (data/[name]-dto.ts)
            └─ DTO types (lib/dto/[name].ts)
                 └─ Prisma → MySQL
```

### Layers

| Layer | Location | Purpose |
|-------|----------|---------|
| **DTO types** | `lib/dto/[name].ts` | Pure type definitions. No logic |
| **DAL** | `data/[name]-dto.ts` | Prisma queries, session check, business logic |
| **Action** | `lib/actions/[name]-actions.ts` | Thin `'use server'` wrapper |

### Rules

- **`data/`** — DAL files. Named `[name]-dto.ts`. Contains Prisma queries and auth checks
- **`lib/dto/`** — Types only. Named `[name].ts` (e.g. `booking.ts`)
- **`lib/actions/`** — Thin wrapper. Calls DAL, returns DTO, catches errors. No business logic
- **Avoid `lib/queries/`** — Use `data/` instead
- **Use Prisma enums** — e.g. `BookingStatus.CONFIRMED` not `'CONFIRMED'`
- **Session check** — In DAL via `getCurrentSession()` from `@/data/auth`
- **Error handling** — Action returns empty safe defaults on error
