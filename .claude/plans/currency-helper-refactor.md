# Plan: Unify currency formatting via `formatPeso` using `Intl.NumberFormat`

## Context

Currency values are currently formatted with three inconsistent patterns across ~65 call sites:

1. `formatPeso(x)` returns digits only — callers manually prepend `₱`
2. `money(n, decimals)` in cashier dashboard prepends `₱` itself
3. Raw `.toFixed(2)` + manual `₱` literal in many admin/POS files

This causes inconsistent output (some sites render `₱1,234.50`, others render `1,234.50`, others use HTML entity `&#8369;`), and the digit-only helper forces every callsite to add the symbol manually — easy to forget, easy to get wrong (we just fixed 9 sites where `$` was used instead of `₱`).

**Goal:** one canonical `formatPeso(value)` helper using `Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" })`, replacing all 65 manual and helper-based sites. Single source of truth for peso display.

## Design

### Updated `formatPeso` — `utils/date-format.ts`

Replace lines 32–35 (`pesoFormatter` with bare digits) and lines 47–53 (`formatPeso`) with two cached currency formatters and a new helper body:

```ts
// Replace the existing `pesoFormatter` (lines 32-35) with:
const pesoFormatter2 = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'PHP',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const pesoFormatter0 = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'PHP',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

// Replace the existing `formatPeso` (lines 47-53) with:
/**
 * Format an amount as Philippine peso: "₱1,234.50".
 * Accepts `number` (typical DTO) or Prisma `Decimal` (auto-converted).
 * Pass `decimals: 0` for whole-peso display (chart heroes).
 */
export function formatPeso(
  amount: number | { toNumber: () => number },
  decimals = 2
): string {
  const value = typeof amount === 'number' ? amount : amount.toNumber();
  return (decimals === 0 ? pesoFormatter0 : pesoFormatter2).format(value);
}
```

**Why stay in `utils/date-format.ts`:** zero import churn — 27 existing files already import `formatPeso` from here. The file's header explicitly covers "date, time, **and money** formatting." Co-located with `LOCALE`.

**Why structural type for Decimal:** avoids importing `@prisma/client/runtime/library` from a utility that may be bundled to the client. The shape `{ toNumber: () => number }` matches Prisma's `DecimalJsLike`.

## Files to Modify

### 1. Core helper — 1 file

- `utils/date-format.ts` — replace `pesoFormatter` + `formatPeso` (lines 32–35, 47–53)

### 2. Delete `money()` helper — 1 file

- `app/(protected)/cashier/dashboard/_lib/report-formatters.ts` — delete `money()` (lines 1–7), keep `moneyShort()` (different concern: compact chart-axis format)

### 3. Pattern A — existing `formatPeso` callers (drop the manual `₱`)

Files: `app/(public)/_components/court-card.tsx`, `app/(public)/courts/[id]/_components/booking-panel-client.tsx`, `booking-confirmation.tsx`, `booking-checkout-form.tsx`, `app/(protected)/cashier/revenue/_components/revenue-row.tsx`, `revenue-client.tsx`, `collected-hero.tsx`, `app/(protected)/cashier/bookings/_components/bookings-tabs-client.tsx`, `app/(protected)/customer/bookings/_components/booking-card.tsx`

Diff:

```diff
- <TableCell>₱{formatPeso(b.subtotal)}</TableCell>
+ <TableCell>{formatPeso(b.subtotal)}</TableCell>
```

For `booking-checkout-form.tsx:133` (button label): `Pay ₱${formatPeso(total)}` → `Pay {formatPeso(total)}`.

### 4. Pattern B — `money()` callers (12 sites)

Files: `app/(protected)/cashier/dashboard/_components/daily-monthly-sales-section.tsx`, `payment-methods-section.tsx`, `online-vs-walkin-section.tsx`, `revenue-section.tsx`, `scoreboard-hero.tsx`

For each: drop `money` from the `report-formatters` import, add `formatPeso` from `@/utils/date-format`, swap `money(x)` → `formatPeso(x)`, `money(x, 0)` → `formatPeso(x, 0)`.

### 5. Pattern C — raw `.toFixed(2)` + manual `₱` (replace with `formatPeso`)

Files:

- `actions/cashier-booking-actions.ts:199` — server-side validation msg; add `formatPeso` to existing `@/utils/date-format` import
- `app/(protected)/admin/page.tsx:68, 115`
- `app/(protected)/admin/bookings/bookings-table.tsx:89, 93, 97, 194`
- `app/(protected)/admin/courts/_components/courts-table.tsx:43`
- `app/(protected)/cashier/pos/_components/checkout-card.tsx:98, 99` (local `rateLabel`/`totalLabel` strings)
- `app/(protected)/cashier/pos/_components/court-grid.tsx:141`
- `app/(protected)/cashier/pos/_components/inline-selection-summary.tsx:25`
- `app/(protected)/cashier/pos/_components/payment-dialog.tsx:128, 132, 207`
- `app/(protected)/cashier/pos/_components/payment-filled-state.tsx:33–34, 38–39` (collapse the split `<span>...₱</span>{n.toFixed(2)}` into a single `{formatPeso(n)}`)

Add `import { formatPeso } from '@/utils/date-format'` to each.

### 6. Pattern D — `&#8369;` HTML entity in `payment-dialog.tsx:198`

```diff
- &#8369;{change >= 0 ? change.toFixed(2) : '0.00'}
+ {formatPeso(change >= 0 ? change : 0)}
```

For lines 167, 192 (labels `Cash Tendered (&#8369;)` / `Change (&#8369;)`): change to literal `₱` to match the rest of the codebase (these are live UI labels, not print/PDF output).

### 7. Out of scope — leave alone

- `app/(protected)/cashier/revenue/_components/revenue-print-template.tsx:98–192` — keeps `&#8369;` (print/PDF context). Still uses `formatPeso` for the digits; just keep the entity.
- `app/(protected)/cashier/revenue/_lib/revenue-export.ts:102–104, 126–128` — `.toFixed(2)` is for Excel cell number coercion, not display.
- `app/(protected)/admin/courts/_components/admin-courts-map.tsx:119` — geo coords.
- `report-formatters.ts`'s `moneyShort()` — different concern (compact chart format), untouched.

## Verification

1. `npm run lint` — flags unused `money` imports and stale `formatPeso` imports.
2. `npx tsc --noEmit` — catches type mismatches and missing imports.
3. `npm run build` — confirms RSC/server bundling is clean (esp. `actions/cashier-booking-actions.ts` server-side use).
4. Spot-check pages: `/courts/[id]`, `/cashier/pos`, `/cashier/revenue`, `/cashier/dashboard`, `/admin`, `/admin/bookings`, `/admin/courts`. Open a booking detail and the POS CASH dialog to confirm the peso symbol appears exactly once per amount.
5. Final grep to catch missed double-symbol sites:
   - `rg '₱\{formatPeso' app/ actions/` → must be empty
   - `rg '\$\{.*formatPeso' app/ actions/` → must be empty

## Critical Files

- `utils/date-format.ts` — replace `pesoFormatter` + `formatPeso`
- `app/(protected)/cashier/dashboard/_lib/report-formatters.ts` — delete `money()`
- `app/(protected)/cashier/pos/_components/payment-dialog.tsx` — highest Pattern C density (4 currency sites + 2 labels + 1 entity)
- `app/(protected)/cashier/revenue/_components/revenue-client.tsx` — highest Pattern A density (10 sites)
- `app/(protected)/admin/bookings/bookings-table.tsx` — canonical Pattern C example
- `actions/cashier-booking-actions.ts` — server-side validation message

## Suggested Commit Order

1. Rewrite the helper in `utils/date-format.ts`. Build/lint must pass (callers temporarily render `₱₱`).
2. Sweep Patterns A, C, D across all files. After this, double-`₱` is gone everywhere.
3. Delete `money()` from `report-formatters.ts` and migrate Pattern B callsites.

(Steps 2 and 3 can be combined if reviewer prefers a single diff.)
