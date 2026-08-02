# Extract DTO Helpers and Types

## Objective

Move all non-DTO-query code out of `data/*-dto.ts` files into two general-purpose files inside `data/`:

- **`data/dto-helpers.ts`** — reusable format, map, and pattern functions used by DTOs
- **`data/dto-types.ts`** — internal types (Prisma row shapes, mapper input types)

After this refactor, every DTO file contains only DTO query functions — its actual responsibility per the DTO pattern.

The two helper files are **domain-agnostic** — they hold cross-DTO helpers (formatters, glob matchers, row mappers). A future DTO file imports from them, not from a sibling DTO file.

## Current Behavior

Two DTO files contain non-DTO-query code:

| File | Non-DTO functions | Internal types |
|---|---|---|
| `data/booking-dto.ts` | `mapStatusToUI` (149), `mapBookingToDetailDTO` (164), `formatDate` (196), `formatTime` (204) | inline Prisma row type in `mapBookingToDetailDTO` |
| `data/page-dto.ts` | `toDTO` (32), `toNavDTO` (64), `scoreSpecificity` (237), `matchGlob` (248) | inline Prisma row types in `toDTO`/`toNavDTO` |

The other DTO files (`availability-dto.ts`, `court-dto.ts`, `review-dto.ts`) are already clean — only queries.

## Approach

### File structure after the refactor

```
data/
├── auth.ts                       ← session DTO
├── dto-helpers.ts                ← NEW: format / map / pattern functions
├── dto-types.ts                  ← NEW: internal Prisma row types, mapper inputs
├── booking-dto.ts                ← only queries
├── availability-dto.ts            ← only queries
├── court-dto.ts                  ← only queries
├── page-dto.ts                   ← only queries
├── permissions-dto.ts            ← permission helpers (already DTO-pattern)
├── review-dto.ts                 ← only queries
└── user-dto.ts                   ← comment file
```

### `data/dto-types.ts` — internal types

Holds the **private** Prisma-row-shape types that the mappers take as input. These are NOT the DTOs (those live in `lib/dto/`). These are the inline types that the mappers need to declare their parameter shape.

```ts
// Prisma row shape returned by prisma.booking.findMany({ include: ... })
export type PrismaBookingWithCourtAndUser = {
  id: string;
  referenceNumber: string;
  date: Date;
  // ... (current inline type from mapBookingToDetailDTO)
  court: { name: string; location: string };
  user: { profile: { fullName: string; phoneNumber: string | null } | null };
};

// Prisma row shapes for page findMany
export type PrismaPageRow = {
  id: number;
  pathPattern: string;
  displayName: string;
  // ... (current inline type from toDTO)
};

export type PrismaPageNavRow = {
  id: number;
  pathPattern: string;
  displayName: string;
  // ... (current inline type from toNavDTO)
};
```

Names prefixed with `Prisma` to make their origin clear. Not exported from `lib/dto/` (those are user-facing DTOs).

### `data/dto-helpers.ts` — reusable functions

Holds the format, map, and pattern functions.

```ts
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import type { AdminBookingDTO, AdminBookingDetailDTO } from '@/lib/dto/booking';
import type { PageDTO, PageNavDTO } from '@/lib/dto/page';
import type { PrismaBookingWithCourtAndUser, PrismaPageRow, PrismaPageNavRow } from './dto-types';

// === date/time formatters ===
export function formatDate(date: Date): string { ... }
export function formatTime(time: Date): string { ... }

// === status mapper ===
export function mapStatusToUI(status: BookingStatus): AdminBookingDTO['status'] { ... }

// === booking row → DTO mapper ===
export function mapBookingToDetailDTO(booking: PrismaBookingWithCourtAndUser): AdminBookingDetailDTO { ... }

// === page row → DTO mappers ===
export function toDTO(row: PrismaPageRow): PageDTO { ... }
export function toNavDTO(row: PrismaPageNavRow): PageNavDTO { ... }

// === pattern matchers ===
export function scoreSpecificity(pattern: string): number { ... }
export function matchGlob(pattern: string, pathname: string): boolean { ... }
```

### DTO files become query-only

After the move, `data/booking-dto.ts` and `data/page-dto.ts` contain only DTO query functions. They import from `data/dto-helpers` and `data/dto-types` as needed.

```ts
// data/booking-dto.ts (after)
import {
  formatDate,
  formatTime,
  mapStatusToUI,
  mapBookingToDetailDTO,
} from './dto-helpers';

export async function getAdminBookingsDTO(...) {
  // uses mapBookingToDetailDTO + formatDate + formatTime
}
```

```ts
// data/page-dto.ts (after)
import {
  matchGlob,
  scoreSpecificity,
  toDTO,
  toNavDTO,
} from './dto-helpers';
import type { PrismaPageRow, PrismaPageNavRow } from './dto-types';

export async function matchPage(pathname: string) {
  // uses scoreSpecificity + matchGlob
}

export const getAllPages = cache(async () => {
  await requirePermission(PAGE_KEYS.adminAll);
  const rows = await prisma.page.findMany(...);
  return rows.map(toDTO);
});
```

## Affected Files

| File | Change |
|---|---|
| `data/dto-types.ts` | **new** — 3 internal Prisma row types |
| `data/dto-helpers.ts` | **new** — 8 reusable functions (formatters, mappers, matchers) |
| `data/booking-dto.ts` | Remove 4 functions + 1 inline type; add 1 import from `./dto-helpers` |
| `data/page-dto.ts` | Remove 4 functions + 2 inline types; add 2 imports from `./dto-helpers` and `./dto-types` |

## Steps

- [ ] 1. Create `data/dto-types.ts` with the 3 internal Prisma row types extracted from `data/booking-dto.ts` and `data/page-dto.ts`.
- [ ] 2. Create `data/dto-helpers.ts` with the 8 reusable functions, importing the types from `./dto-types`.
- [ ] 3. In `data/booking-dto.ts`, remove the 4 functions + the inline type; add `import { formatDate, formatTime, mapStatusToUI, mapBookingToDetailDTO } from './dto-helpers';`.
- [ ] 4. In `data/page-dto.ts`, remove the 4 functions + the 2 inline types; add the helpers import and the types import.
- [ ] 5. Verify with `npx tsc --noEmit` and `npm run lint` (filtered for refactored files).
- [ ] 6. Run MCP error gate (`get_errors` + `test_connection` + `SELECT 1`).
- [ ] 7. Live smoke: log in as admin → `/admin/bookings` renders; `/admin/pages` renders; `/admin/availability` renders — formatting and mappers still work.

## Risks

- **Pure refactor.** No behavior change. All callers stay the same; only the import paths change. If tsc passes, the refactor is correct.

- **Type name changes from inline to exported.** The current inline types in `mapBookingToDetailDTO`, `toDTO`, `toNavDTO` are not exported (used only within their file). After the refactor, they're exported via `data/dto-types.ts`. No new external consumers, but the file exposes more of the data layer.

- **No `lib/dto/` changes.** The user-facing DTO types (`AdminBookingDTO`, `PageDTO`, `PageNavDTO`, `AdminBookingDetailDTO`) stay in `lib/dto/`. Only the private Prisma row types move to `data/dto-types.ts`. No breaking change for any consumer of `lib/dto/`.

- **Out of scope: `lib/queries/` (8 files) and `lib/queries/rbac.ts`** still have DTO-like functions in `lib/queries/`. The pattern says "Avoid `lib/queries/` — Use `data/` instead." This is a separate refactor. Flag in Deviations for follow-up.

## Verification Strategy

1. **Type check** — `npx tsc --noEmit` returns 0 errors in refactored files.
2. **Lint** — `npm run lint` returns 0 new warnings in refactored files.
3. **Strict grep**:
   - `grep -n "mapStatusToUI\|mapBookingToDetailDTO\|formatDate\|formatTime" data/booking-dto.ts` shows only the import.
   - `grep -n "toDTO\|toNavDTO\|scoreSpecificity\|matchGlob" data/page-dto.ts` shows only the imports.
   - All 8 function definitions and 3 type definitions are in `data/dto-helpers.ts` and `data/dto-types.ts` respectively.
4. **MCP error gate** — `get_errors` empty, `test_connection` healthy, `SELECT 1` returns 1.
5. **Live smoke**:
   - Logged in as admin → `/admin/bookings` → renders the bookings table with formatted dates, times, status labels.
   - Logged in as admin → `/admin/pages` → renders the pages tab.
   - Logged in as admin → `/admin/availability` → renders the availability page (uses `matchPage` and `getAllActivePages` from page-dto).
6. **Behavior parity** — no visible change; same output, different file location.

## Deviations

- **Step 1 originally named the Prisma types `PrismaBookingWithCourtAndUser`**, but if a clearer name comes to mind during implementation (e.g., `BookingWithIncludes`), it can be adjusted.
