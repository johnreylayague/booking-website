# Cashier Flow Polish v2 — Design

**Date:** 2026-08-10
**Status:** Draft
**Branch:** `20-auth-add-user-type-admincustomer-role`

---

## Overview

Five small UX polish items on the public `/booking` cashier terminal:
1. Time-slot picker shows the selected court name in its title.
2. Customer search dialog shows 5 default entries on mount (before any typing).
3. "Change" button on the filled customer state is a clearly-clickable link.
4. Take Payment modal shows the 6-row booking-details block above the method picker.
5. Cash tendered cannot be less than the booking total (client + server).

No schema changes. No new dependencies. Five UI files + one new server action + one existing-action check + one test file.

---

## 1. Time-slot picker — court name in card title

### 1.1 Component change

`app/(public-terminal)/booking/_components/time-slot-picker.tsx`:

- New prop `courtName: string`.
- `CardTitle` renders `{courtName}` instead of "Select time slots".
- Helper copy ("Click consecutive hours to build a booking range.") stays as the
  subtitle underneath.

### 1.2 Parent wiring

`cashier-dashboard-client.tsx` passes `selectedCourt.name` down. When no court
is selected the picker isn't rendered (existing condition), so the prop is
always defined at the call site.

### 1.3 Test

`time-slot picker shows selected court name` — after `pickFirstAvailableCourt`,
the picker's `CardTitle` text matches the chosen `court.name`.

---

## 2. Search dialog — 5 default entries on mount

### 2.1 New server action

`actions/cashier-booking-actions.ts`:

```ts
export async function listTopCustomersForCashier(): Promise<{
  items: {
    uuid: string;
    fullName: string;
    phoneNumber: string | null;
    email: string | null;
    groupSlug: 'customers' | 'walkins';
  }[];
}>
```

### 2.2 Query

```ts
prisma.profile.findMany({
  where: { group: { slug: { in: ['customers', 'walkins'] } } },
  include: {
    group: { select: { slug: true } },
    bookings: {
      orderBy: { createdAt: 'desc' },
      take: 1,
      select: { createdAt: true },
    },
  },
  orderBy: { fullName: 'asc' },
  take: 25,
})
```

After the query, sort rows by `bookings[0]?.createdAt ?? 0` desc, then
`fullName.localeCompare`. Take the first 5. Return the same `items` shape
as `searchCustomersForCashier` so the UI consumer doesn't branch.

### 2.3 UI flow

`customer-search-dialog.tsx`:

```tsx
useEffect(() => {
  // On mount: load 5 default entries (no query).
  listTopCustomersForCashier().then((res) => setResults(res.items));
}, []);

useEffect(() => {
  // Existing debounced search, only when query has content.
  if (!debouncedQuery.trim()) return;
  searchCustomersForCashier({ q: debouncedQuery }).then(...);
}, [debouncedQuery]);
```

Behavior:
- Dialog opens → 5 entries visible immediately.
- Cashier types → debounced search replaces the list.
- Cashier clears input → 5 default entries come back.

### 2.4 Tests

- `search shows 5 entries on mount` — open dialog without typing; assert
  exactly 5 `<button role="option">` elements visible, ordered by latest
  booking desc.
- `search switches to live results on typing` — type "juan", wait for debounce;
  results list updates.

---

## 3. Change button — blue link + always underlined

### 3.1 Component change

`customer-filled-state.tsx`:

```tsx
<button
  type="button"
  onClick={onOpenCustomer}
  data-testid="cashier-change-customer-btn"
  className="self-start p-0 h-auto text-sm font-medium text-primary underline underline-offset-2 hover:text-primary/80"
>
  Change
</button>
```

Swaps `<Button variant="link">` for a native `<button>` styled like a link.
Keeps the same `data-testid`, role, and click handler.

### 3.2 Tests

- `change button is blue underlined` — assert computed class contains
  `text-primary` and `underline`.

---

## 4. Take Payment modal — booking-details block

### 4.1 New prop

`payment-dialog.tsx` accepts:

```ts
type PaymentDialogProps = {
  ...
  booking: {
    courtName: string;
    date: string;        // YYYY-MM-DD
    startTime: string;   // "HH:00"
    endTime: string;     // "HH:00"
    duration: number;
    ratePerHour: number;
  } | null;
};
```

`null` disables the modal (button stays disabled in the parent — existing
behavior when `selectedHours.length === 0`).

### 4.2 Reuse the def-list shape

The booking-details block in `payment-dialog.tsx` mirrors the same 6-row
`<dl>` used in `checkout-card.tsx`'s `BookingDetails`. Extracting the JSX
into a shared component is out of scope for this polish; the two are short
and the spec calls for parallel maintenance.

### 4.3 Parent wiring

`cashier-dashboard-client.tsx` computes the booking payload from existing
state:

```ts
const booking = selectedCourt && selectedHours.length > 0
  ? {
      courtName: selectedCourt.name,
      date: snapshot.date,
      startTime: `${pad(earliest)}:00`,
      endTime: `${pad(latest + 1)}:00`,
      duration: selectedHours.length,
      ratePerHour: Number(selectedCourt.pricePerHour),
    }
  : null;
```

Pass it as `<PaymentDialog booking={booking} ... />`.

### 4.4 Tests

- `payment modal shows 6-row booking details` — open payment with a court +
  hours picked; assert 6 `<dt>` / `<dd>` pairs with the expected labels
  and content.

---

## 5. Cash tendered < total — block client + reject server

### 5.1 Client (payment-dialog.tsx)

```ts
const cashTenderedNum = Number(cashTendered) || 0;
const insufficientCash =
  selectedMethod === 'CASH' && cashTenderedNum < total;

// Form-level validation: also block the existing RHF `isValid`.
const confirmDisabled = !isValid || insufficientCash;

// New inline error using shadcn FieldError (Controller pattern per
// docs/workflow/05-frontend-conventions.md).
{insufficientCash && (
  <p
    data-testid="cashier-cash-tendered-insufficient"
    className="text-xs text-destructive"
  >
    Cash tendered must be at least ₱{total.toFixed(2)}.
  </p>
)}
```

`<Button type="submit" disabled={confirmDisabled}>` for Confirm Payment.

### 5.2 Server (cashier-booking-actions.ts)

```ts
// After `total = subtotal + convenienceFee`:
if (
  parsed.data.paymentMethod === 'CASH' &&
  (parsed.data.cashTendered ?? 0) < total
) {
  return {
    type: 'VALIDATION',
    message: 'Cash tendered is less than the booking total.',
    errors: {
      cashTendered: [`Must be at least ₱${total.toFixed(2)}`],
    },
  };
}
```

Inserted between the existing `cashChange` derivation and the `tx.booking.create`.

### 5.3 Schema

No schema change. The existing Zod refine stays as-is (cashTendered is
required for CASH). The `< total` check is action-level because `total` is
server-derived (court.pricePerHour × duration).

### 5.4 Tests

- `cash < total keeps Confirm disabled` — CASH + tendered `800` against
  total `1200` → Confirm button disabled, inline error visible.
- `cash ≥ total enables Confirm` — tendered `1500` → Confirm enabled.
- `cash < total is rejected by server` — covered indirectly via the
  client test above (the client block is the observable path through the
  UI). The server check exists as a defense-in-depth guard; a follow-up
  can add a direct action-call test once the project standardizes a
  server-action test harness.

---

## 6. File map

| File | Touch |
|---|---|
| `actions/cashier-booking-actions.ts` | New `listTopCustomersForCashier`; new cash≥total check inside `createCashierBooking` |
| `app/(public-terminal)/booking/_components/time-slot-picker.tsx` | New `courtName` prop; CardTitle uses it |
| `app/(public-terminal)/booking/_components/modals/customer-search-dialog.tsx` | Mount effect fetches top 5 |
| `app/(public-terminal)/booking/_components/customer-filled-state.tsx` | Change button = native `<button>` styled as link |
| `app/(public-terminal)/booking/_components/modals/payment-dialog.tsx` | New `booking` prop; def-list section; cash < total disable + inline error |
| `app/(public-terminal)/booking/_components/cashier-dashboard-client.tsx` | Pass `courtName` to picker; pass `booking` to payment |
| `tests/cashier-booking.spec.ts` | 7 new tests |

No changes to: schema, seed, action schemas, customer-search action, walk-in
dialog, court grid, checkout card.

---

## 7. Out of scope (explicit)

- Sharing the booking-details def-list as a single component across
  checkout-card and payment-dialog. Two short copies now; refactor when a
  third consumer appears.
- Persisting the "top 5" list across dialog opens — each open re-fetches.
- A "recently booked" customer badge (e.g. "Booked today") — top-5 ordering
  already encodes recency via `bookings[0]?.createdAt desc`.

---

## 8. Documented divergences from existing function-author rules

None. This change preserves the cashier flow's existing public-page,
`ActionResult`, and no-`UNAUTHORIZED`/`FORBIDDEN` rules.

---

## 9. Code-format guardrails (per `docs/notes/code-format.md`)

- `page.tsx` files stay empty.
- JSX `.map()` callbacks always `{ ...; return <…>; }`.
- Types imported at top of each file.
- All interactive cashier elements get a `data-testid` (namespace from
  spec §5.9 of the original cashier design).
- shadcn `Controller` + `Field/FieldLabel/FieldError` for form fields.
- No direct `sonner` import — use `showErrorToast` / `showSuccessToast`
  from `lib/utils/toast-utils`.
- ESLint clean; no `eslint-disable` added.
