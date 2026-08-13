# Drop the `public.` Prefix from the Two Remaining DTO Files

## Objective

`data/public.court-dto.ts` and `data/public.review-dto.ts` still carry the `public.` prefix from the earlier `split-dtos-by-audience-plan.md` refactor (renamed for naming consistency, but the service-layer refactor that followed reverted the `protected.*` half of that split). The `public.*` half was deferred as a separate follow-up. **This plan removes the `public.` prefix so the data folder is consistent** — all DTOs unprefixed.

The broader "move `actions`, `components`, `data` into `lib`" request from the user is acknowledged but **out of scope for this plan** — that is a larger refactor (the `data → lib` move alone touches the same 4 importers plus more). The user is addressing the prefix first; we can do the `lib` move as a separate plan.

## Current Behavior

Two DTOs still have the `public.` prefix:

```
data/
├── public.court-dto.ts         ← rename → court-dto.ts
├── public.review-dto.ts        ← rename → review-dto.ts
├── availability-dto.ts         (already unprefixed)
├── booking-dto.ts              (already unprefixed)
├── page-dto.ts                 (already unprefixed)
├── permissions-dto.ts          (always unprefixed)
├── dto-helpers.ts              (always unprefixed)
├── dto-types.ts                (always unprefixed)
├── auth.ts                     (always unprefixed)
└── user-dto.ts                 (always unprefixed)
```

### Importers (4 total)

`data/public.court-dto.ts` is imported by:
- `app/(public)/courts/[id]/page.tsx:2` — `import { getCourtDTO } from '@/data/public.court-dto';`
- `components/shared/booking-panel-client.tsx:4` — `import { CourtDTO } from '@/data/public.court-dto';`
- `components/shared/booking-panel.tsx:1` — `import { CourtDTO } from '@/data/public.court-dto';`

`data/public.review-dto.ts` is imported by:
- `app/(public)/courts/[id]/page.tsx:3` — `import { getReviewsDTO } from '@/data/public.review-dto';`

## Approach

1. **`git mv`** `data/public.court-dto.ts` → `data/court-dto.ts`. **`git mv`** `data/public.review-dto.ts` → `data/review-dto.ts`. Both renames preserve file history.
2. **Update the 4 importers** — switch the path from `@/data/public.court-dto` → `@/data/court-dto` (and the same for `public.review-dto` → `review-dto`).
3. **Verify** — `npx tsc --noEmit`, `npm run lint`, MCP error gate, final grep.

The DTO file **content does not change** — the function names (`getCourtDTO`, `getReviewsDTO`), the `CourtDTO` type, and the public-consumer shape are all preserved. The DTO is already a pure-data function (no auth calls) — the prefix was a relic of the `split-dtos-by-audience-plan.md` that the service-layer refactor superseded.

## Affected Files

| File | Change |
|---|---|
| `data/public.court-dto.ts` | **`git mv` → `data/court-dto.ts`**. Content unchanged. |
| `data/public.review-dto.ts` | **`git mv` → `data/review-dto.ts`**. Content unchanged. |
| `app/(public)/courts/[id]/page.tsx` | Update imports: `@/data/public.court-dto` → `@/data/court-dto`; `@/data/public.review-dto` → `@/data/review-dto`. |
| `components/shared/booking-panel-client.tsx` | Update import: `@/data/public.court-dto` → `@/data/court-dto`. |
| `components/shared/booking-panel.tsx` | Update import: `@/data/public.court-dto` → `@/data/court-dto`. |
| (other) | No change. The 8 unprefixed DTOs and the 3 service files are untouched. |

## Code Changes

### Before / after — `data/public.court-dto.ts` (rename only)

```ts
// before — file path
// data/public.court-dto.ts

// after — file path
// data/court-dto.ts
//   ↑ filename only; the function getCourtDTO and the CourtDTO type are unchanged.
```

The file body is identical — same `import 'server-only';`, same `prisma.court.findUnique({...})` query, same `CourtDTO` mapper, same `getCourtDTO` export.

### Before / after — `data/public.review-dto.ts` (rename only)

```ts
// before — file path
// data/public.review-dto.ts

// after — file path
// data/review-dto.ts
//   ↑ filename only; the function getReviewsDTO and the Review[] type are unchanged.
```

The file body is identical.

### Before / after — `app/(public)/courts/[id]/page.tsx` (2 import lines)

```ts
// before
import { getCourtDTO } from '@/data/public.court-dto';
import { getReviewsDTO } from '@/data/public.review-dto';
```

```ts
// after
import { getCourtDTO } from '@/data/court-dto';
import { getReviewsDTO } from '@/data/review-dto';
```

### Before / after — `components/shared/booking-panel-client.tsx` and `components/shared/booking-panel.tsx`

```ts
// before (both files)
import { CourtDTO } from '@/data/public.court-dto';
```

```ts
// after (both files)
import { CourtDTO } from '@/data/court-dto';
```

## Steps

- [ ] 1. **`git mv`** `data/public.court-dto.ts` → `data/court-dto.ts` and `data/public.review-dto.ts` → `data/review-dto.ts`. Both renames preserve file history.
- [ ] 2. **Update** `app/(public)/courts/[id]/page.tsx` — 2 import lines (`getCourtDTO` + `getReviewsDTO`).
- [ ] 3. **Update** `components/shared/booking-panel-client.tsx` — 1 import line.
- [ ] 4. **Update** `components/shared/booking-panel.tsx` — 1 import line.
- [ ] 5. **Verify** — `npx tsc --noEmit` (expect 0 new errors), `npm run lint` (expect 0 new warnings), MCP error gate (nextjs_index + get_errors + test_connection + SELECT 1). Final grep: no remaining `public.court-dto` or `public.review-dto` paths.

## Risks

- **Tiny change** — 2 file renames + 4 import-line updates. tsc catches every missed import.
- **Public consumers are documented** — `data/court-dto.ts` is called from the **public** court detail page (`app/(public)/courts/[id]/page.tsx`) and from a public **shared component** (`components/shared/booking-panel.tsx` + `booking-panel-client.tsx`). Removing the prefix doesn't change the audience; the file's audience is still "public callers" but the filename doesn't need to advertise it (the call sites in `app/(public)/...` already advertise it).
- **No service-layer wrapper for these two DTOs** — these DTOs are public consumers, so they have no auth/business logic to extract. The DTO is already the right shape (a pure query that returns a typed DTO). A service wrapper for "no auth + one query + return DTO" would just be `return dtoFn(...)` — adding indirection without value. (For consistency with the other 3 service-layer DTOs, we could add a no-op service wrapper, but the user previously agreed the public DTOs are "out of scope" for the service layer.)
- **Pre-existing errors** — 11 tsc errors and 37 lint problems in unrelated files are out of scope. The plan does not introduce any new ones.

## Verification Strategy

1. **Type check** — `npx tsc --noEmit` returns 0 new errors. The 11 pre-existing errors in `.next/dev/types/validator.ts`, `app/(protected)/customer/bookings/page.tsx`, and `lib/mock-data.ts` are out of scope.
2. **Lint** — `npm run lint` returns 0 new warnings. The 37 pre-existing problems in unrelated files are out of scope.
3. **Final grep** — `git grep -nE "from ['\"]@?/data/(public\\.court-dto|public\\.review-dto)['\"]" -- "*.ts" "*.tsx"` returns **no matches**.
4. **MCP error gate** — `get_errors` returns `{"configErrors":[],"sessionErrors":[]}`; `mysql test_connection` healthy; `SELECT 1 AS ok` returns 1.
5. **Live smoke (optional)** — visit `/courts/[id]` (public court detail page). The page should render with the court data and the booking modal (which uses `getCourtDTO` for the `CourtDTO` type). No regression expected.

## Deviations

(empty until implementation begins)
