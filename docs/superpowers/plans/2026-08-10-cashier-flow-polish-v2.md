# Cashier Flow Polish v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add 5 UX polish items to the public `/booking` cashier terminal: court name in the picker title, top-5 search results on mount, blue underlined Change button, 6-row booking details in the payment modal, and client+server enforcement that cash tendered ≥ total.

**Architecture:** Server-side: one new action `listTopCustomersForCashier` + a cash≥total check inside `createCashierBooking`. Client-side: 4 component edits (time-slot picker, customer search dialog, customer-filled-state, payment dialog) + one dashboard prop wire-up.

**Tech Stack:** Next.js 16 App Router, Prisma 7 + MariaDB, shadcn/ui + Tailwind 4, Zod, react-hook-form, sonner toast, Playwright.

**Spec:** `docs/superpowers/specs/2026-08-10-cashier-flow-polish-v2-design.md`

## Agent Assignments

| Task | Agent | Why |
|---|---|---|
| 1 | `function-author` | Server-action code: Zod refine, action signature, transaction logic |
| 2 | `function-author` | Component prop + JSX edit |
| 3 | `function-author` | Component useEffect + state wiring |
| 4 | `function-author` | Dashboard JSX prop wire-up |
| 5 | `function-author` | Dashboard derived value + JSX prop wire-up |
| 6 | `function-author` | Component JSX swap (Button → native button) |
| 7 | `function-author` | Component prop + JSX + validation logic |
| 8 | `qa-engineer` | Playwright spec file (all 7 new tests) |
| 9 | `function-author` | Verification + lint (no code change expected) |

---

## Global Constraints

- **Cashier page is PUBLIC** — no `requireAuth()` in any action under `actions/cashier-booking-actions.ts`. Divergence from function-author §4.
- **No `UNAUTHORIZED` / `FORBIDDEN` branches** in cashier action returns or client handlers. Divergence from function-author §5.
- **`ActionResult` discriminated union** is the contract for all server action returns. Use `try/catch` with `console.error('<actionName> failed:', error)` before returning `UNEXPECTED`.
- **All client forms** use `Controller` + `Field/FieldLabel/FieldError` from shadcn. Toasts via `showSuccessToast` / `showErrorToast` / `showFormError` from `lib/utils/toast-utils.ts`. No direct `sonner` import. Outer `try/catch` around submit body.
- **`data-testid` namespace** mandatory on all interactive cashier components — see spec §5.9.
- **Convention files**: `docs/workflow/03-developer-guide.md`, `docs/workflow/05-frontend-conventions.md`, `docs/workflow/06-backend-conventions.md`, `docs/workflow/07-security.md`, `docs/notes/code-format.md`.
- **Schema is the source of truth** — modify `prisma/schema.prisma` and run migration; do not invent runtime-only fields (NOT needed for this plan; schema unchanged).
- **JSX `.map()` callbacks** always use `{ ...; return <…>; }` block bodies — per `docs/notes/code-format.md` §1.
- **`page.tsx` files stay empty** (no helpers inlined) — per `docs/notes/code-format.md` §3.
- **Types imported at top** of each file — per `docs/notes/code-format.md` §4.
- **ESLint clean** — no `eslint-disable` added.

---

## File Structure

| File | Responsibility | Touched by |
|---|---|---|
| `actions/cashier-booking-actions.ts` | Add `listTopCustomersForCashier`; add cash≥total check in `createCashierBooking` | Task 1 |
| `app/(public-terminal)/booking/_components/cashier-dashboard-client.tsx` | Pass `courtName` to picker; compute + pass `booking` to payment | Tasks 4, 5 |
| `app/(public-terminal)/booking/_components/time-slot-picker.tsx` | New `courtName` prop; CardTitle uses it | Task 2 |
| `app/(public-terminal)/booking/_components/modals/customer-search-dialog.tsx` | On-mount fetch of top 5 | Task 3 |
| `app/(public-terminal)/booking/_components/customer-filled-state.tsx` | Change button = native button styled as blue link + underline | Task 6 |
| `app/(public-terminal)/booking/_components/modals/payment-dialog.tsx` | New `booking` prop + 6-row def-list; cash<total disable + inline error | Task 7 |
| `tests/cashier-booking.spec.ts` | 7 new tests (see spec §5) | Task 8 |

No changes to: schema, seed, lib/schemas, customer-search action (existing), walk-in dialog, court grid, checkout card.

---

## Task 1: Server action — `listTopCustomersForCashier` + cash≥total check

**Files:**
- Modify: `actions/cashier-booking-actions.ts`

**Interfaces:**
- Consumes: nothing new
- Produces:
  - `listTopCustomersForCashier(): Promise<{ items: Array<{ uuid; fullName; phoneNumber; email; groupSlug }> }>` — returns top 5 (latest-booked desc, then alphabetical)
  - `createCashierBooking` gains a new VALIDATION branch when `paymentMethod === 'CASH'` and `cashTendered < total`

- [ ] **Step 1: Add `listTopCustomersForCashier` action**

Insert after `searchCustomersForCashier`:

```ts
export async function listTopCustomersForCashier(): Promise<{
  items: {
    uuid: string;
    fullName: string;
    phoneNumber: string | null;
    email: string | null;
    groupSlug: 'customers' | 'walkins';
  }[];
}> {
  try {
    const rows = await prisma.profile.findMany({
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
    });

    rows.sort((a, b) => {
      const at = a.bookings[0]?.createdAt?.getTime() ?? 0;
      const bt = b.bookings[0]?.createdAt?.getTime() ?? 0;
      return bt - at || a.fullName.localeCompare(b.fullName);
    });

    return {
      items: rows.slice(0, 5).map((r) => ({
        uuid: r.uuid,
        fullName: r.fullName,
        phoneNumber: r.phoneNumber,
        email: r.email,
        groupSlug: r.group!.slug as 'customers' | 'walkins',
      })),
    };
  } catch (error) {
    console.error('listTopCustomersForCashier failed:', error);
    return { items: [] };
  }
}
```

- [ ] **Step 2: Add cash≥total check inside `createCashierBooking`**

Find the existing `const cashChange = ...` line. Immediately after it, before `const booking = await tx.booking.create({...})`:

```ts
    if (
      parsed.data.paymentMethod === 'CASH' &&
      (parsed.data.cashTendered ?? 0) < total
    ) {
      return {
        kind: 'CONFLICT' as const, // mapped to VALIDATION below
      };
    }
```

Wait — re-using `CONFLICT` shape would surface as a CONFLICT result, but the spec calls for VALIDATION. Use a new `INSUFFICIENT` kind:

Replace the snippet above with:

```ts
    if (
      parsed.data.paymentMethod === 'CASH' &&
      (parsed.data.cashTendered ?? 0) < total
    ) {
      return { kind: 'INSUFFICIENT_CASH' as const, total };
    }
```

Then outside the `prisma.$transaction` block (after the `if (result.kind === 'CONFLICT') { ... }` check), add:

```ts
    if (result.kind === 'INSUFFICIENT_CASH') {
      return {
        type: 'VALIDATION',
        message: 'Cash tendered is less than the booking total.',
        errors: {
          cashTendered: [
            `Must be at least ₱${result.total.toFixed(2)}`,
          ],
        },
      };
    }
```

- [ ] **Step 3: Type-check**

Run: `npx tsc --noEmit 2>&1 | grep cashier-booking-actions`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add actions/cashier-booking-actions.ts
git commit -m "feat(actions): listTopCustomersForCashier + cash>=total guard"
```

---

## Task 2: Time-slot picker — court name in card title

**Files:**
- Modify: `app/(public-terminal)/booking/_components/time-slot-picker.tsx`

**Interfaces:**
- Consumes: new `courtName: string` prop (passed by Task 4 dashboard wiring)
- Produces: `<CardTitle>` renders `{courtName}` instead of "Select time slots"

- [ ] **Step 1: Update `Props` type**

Find `type Props = { ... }`. Add at the top of the object (alphabetical-ish, near `courtUuid`):

```ts
  courtName: string;
```

- [ ] **Step 2: Destructure `courtName`**

In the function signature's destructured `Props`, add `courtName` alongside `courtUuid`.

- [ ] **Step 3: Use `courtName` in the card title**

Find `<CardTitle className="text-base">Select time slots</CardTitle>`. Replace with:

```tsx
              <CardTitle className="text-base">{courtName}</CardTitle>
```

Keep the helper subtitle line underneath unchanged.

- [ ] **Step 4: Type-check**

Run: `npx tsc --noEmit 2>&1 | grep time-slot-picker`
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add app/(public-terminal)/booking/_components/time-slot-picker.tsx
git commit -m "feat(booking): time-slot picker title shows selected court name"
```

---

## Task 3: Customer search dialog — top 5 on mount

**Files:**
- Modify: `app/(public-terminal)/booking/_components/modals/customer-search-dialog.tsx`

**Interfaces:**
- Consumes: `listTopCustomersForCashier` from Task 1
- Produces: on dialog mount, results list contains 5 entries until user types

- [ ] **Step 1: Update import**

Change:
```ts
import { searchCustomersForCashier } from '@/actions/cashier-booking-actions';
```
to:
```ts
import {
  listTopCustomersForCashier,
  searchCustomersForCashier,
} from '@/actions/cashier-booking-actions';
```

- [ ] **Step 2: Add a mount effect that loads the top 5**

After the existing `useEffect` that watches `debouncedQuery`, add a new effect that fires once on mount:

```tsx
  useEffect(() => {
    listTopCustomersForCashier()
      .then((res) => setResults(res.items))
      .catch(() => setResults([]));
  }, []);
```

Place it immediately above the existing `debouncedQuery` effect. The two effects have independent deps arrays, so they don't conflict.

- [ ] **Step 3: Type-check**

Run: `npx tsc --noEmit 2>&1 | grep customer-search-dialog`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add app/(public-terminal)/booking/_components/modals/customer-search-dialog.tsx
git commit -m "feat(booking): search dialog loads top 5 on mount"
```

---

## Task 4: Dashboard — pass `courtName` to the picker

**Files:**
- Modify: `app/(public-terminal)/booking/_components/cashier-dashboard-client.tsx`

**Interfaces:**
- Consumes: `selectedCourt.name` (existing state from Task 2's prop change)
- Produces: `<TimeSlotPicker courtName={selectedCourt.name} ... />` so the picker title shows the chosen court

- [ ] **Step 1: Find the `<TimeSlotPicker ... />` JSX**

The current usage is inside the `{selectedCourt && operatingHours && (...)}` block. The line looks like:

```tsx
            <TimeSlotPicker
              courtUuid={selectedCourt.uuid}
              openHour={operatingHours.openTime.getUTCHours()}
              ...
            />
```

- [ ] **Step 2: Add `courtName={selectedCourt.name}`**

Insert a new prop on `<TimeSlotPicker>`:

```tsx
            <TimeSlotPicker
              courtName={selectedCourt.name}
              courtUuid={selectedCourt.uuid}
              openHour={operatingHours.openTime.getUTCHours()}
              closeHour={operatingHours.closeTime.getUTCHours()}
              bookedHours={bookedHours}
              blockedHours={blockedHours}
              selectedHours={selectedHours}
              onChange={setSelectedHours}
            />
```

- [ ] **Step 3: Type-check**

Run: `npx tsc --noEmit 2>&1 | grep cashier-dashboard-client`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add app/(public-terminal)/booking/_components/cashier-dashboard-client.tsx
git commit -m "feat(booking): dashboard passes courtName to time-slot picker"
```

---

## Task 5: Dashboard — compute `booking` payload, pass to payment

**Files:**
- Modify: `app/(public-terminal)/booking/_components/cashier-dashboard-client.tsx`

**Interfaces:**
- Consumes: existing `selectedCourt`, `selectedHours`, `snapshot.date`; `pad()` helper (move into scope or reuse the one from `time-slot-picker.tsx` via a shared helper)
- Produces: `<PaymentDialog booking={booking} ... />` so the payment modal can render the 6-row def list

- [ ] **Step 1: Add a small `pad` helper near the top of the file**

Right after the `Customer` union type (around line 22), add:

```tsx
function pad(n: number): string {
  return String(n).padStart(2, '0');
}
```

- [ ] **Step 2: Compute the `booking` payload**

Find the `<PaymentDialog ... />` JSX. Just above the return, compute:

```tsx
  const bookingForPayment =
    selectedCourt && selectedHours.length > 0
      ? (() => {
          const sorted = [...selectedHours].sort((a, b) => a - b);
          const earliest = sorted[0];
          const latest = sorted[sorted.length - 1];
          return {
            courtName: selectedCourt.name,
            date: snapshot.date,
            startTime: `${pad(earliest)}:00`,
            endTime: `${pad(latest + 1)}:00`,
            duration: selectedHours.length,
            ratePerHour: Number(selectedCourt.pricePerHour),
          };
        })()
      : null;
```

- [ ] **Step 3: Pass `booking` to `<PaymentDialog>`**

Add `booking={bookingForPayment}` to the existing props on `<PaymentDialog>`.

- [ ] **Step 4: Type-check**

Run: `npx tsc --noEmit 2>&1 | grep cashier-dashboard-client`
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add app/(public-terminal)/booking/_components/cashier-dashboard-client.tsx
git commit -m "feat(booking): dashboard passes booking payload to payment modal"
```

---

## Task 6: Customer filled state — Change button as blue link

**Files:**
- Modify: `app/(public-terminal)/booking/_components/customer-filled-state.tsx`

**Interfaces:**
- Consumes: existing `onOpenCustomer` prop + `cashier-change-customer-btn` testid
- Produces: a native `<button>` styled as `text-primary underline underline-offset-2`

- [ ] **Step 1: Replace the `<Button variant="link">` block**

Find:

```tsx
      <Button variant="link" onClick={onOpenCustomer} data-testid="cashier-change-customer-btn" className="self-start p-0 h-auto">
        Change
      </Button>
```

Replace with:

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

- [ ] **Step 2: Remove the now-unused `Button` import**

If `Button` from `@/components/ui/button` is no longer referenced anywhere in this file, drop the import line:

```ts
import { Button } from '@/components/ui/button';
```

Confirm by reading the file's remaining JSX; if `Button` is used elsewhere, leave the import.

- [ ] **Step 3: Type-check + lint**

Run: `npx tsc --noEmit 2>&1 | grep customer-filled-state`
Expected: no errors.

Run: `npx eslint app/(public-terminal)/booking/_components/customer-filled-state.tsx`
Expected: no new errors.

- [ ] **Step 4: Commit**

```bash
git add app/(public-terminal)/booking/_components/customer-filled-state.tsx
git commit -m "style(booking): Change button styled as blue underlined link"
```

---

## Task 7: Payment dialog — booking details + cash<total block

**Files:**
- Modify: `app/(public-terminal)/booking/_components/modals/payment-dialog.tsx`

**Interfaces:**
- Consumes: new `booking` prop from Task 5; existing `total` calculation; existing RHF `cashTendered` field
- Produces:
  - 6-row `<dl>` showing booking details when `booking != null`
  - Confirm button disabled when `selectedMethod === 'CASH' && cashTenderedNum < total`
  - Inline error message via shadcn `FieldError` when insufficient

- [ ] **Step 1: Extend `PaymentDialogProps`**

Find:
```ts
interface PaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  total: number;
  onSubmit: (payment: PaymentFormData) => void;
}
```

Replace with:
```ts
interface PaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  total: number;
  booking: {
    courtName: string;
    date: string;
    startTime: string;
    endTime: string;
    duration: number;
    ratePerHour: number;
  } | null;
  onSubmit: (payment: PaymentFormData) => void;
}
```

- [ ] **Step 2: Destructure `booking`**

In the function signature, add `booking` to the destructured props.

- [ ] **Step 3: Compute `insufficientCash`**

After the existing `change` const, add:

```ts
  const cashTenderedNum = Number(cashTendered) || 0;
  const insufficientCash =
    selectedMethod === 'CASH' && cashTenderedNum < total;
  const submitDisabled = !isValid || insufficientCash;
```

- [ ] **Step 4: Add the booking-details def-list block**

Inside the `<form>` JSX, immediately after `</DialogHeader>` and before the payment-method buttons, add:

```tsx
          {booking && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm rounded-md border border-input/50 bg-muted/30 px-3 py-2">
              <dt className="text-muted-foreground">Court</dt>
              <dd className="font-medium">{booking.courtName}</dd>

              <dt className="text-muted-foreground">Date</dt>
              <dd className="font-medium tabular-nums">{booking.date}</dd>

              <dt className="text-muted-foreground">Time</dt>
              <dd className="font-medium tabular-nums">
                {booking.startTime}–{booking.endTime}
              </dd>

              <dt className="text-muted-foreground">Duration</dt>
              <dd className="font-medium tabular-nums">
                {booking.duration} {booking.duration === 1 ? 'hour' : 'hours'}
              </dd>

              <dt className="text-muted-foreground">Rate/hr</dt>
              <dd className="font-medium tabular-nums">
                ₱{booking.ratePerHour.toFixed(2)}
              </dd>

              <dt className="text-muted-foreground">Total</dt>
              <dd className="font-medium tabular-nums">₱{total.toFixed(2)}</dd>
            </dl>
          )}
```

- [ ] **Step 5: Add the insufficient-cash inline error**

In the CASH branch, after the change-display block, add:

```tsx
              {insufficientCash && (
                <p
                  data-testid="cashier-cash-tendered-insufficient"
                  className="text-xs text-destructive"
                >
                  Cash tendered must be at least ₱{total.toFixed(2)}.
                </p>
              )}
```

- [ ] **Step 6: Update the Confirm Payment button**

Find:
```tsx
        <Button type="submit" disabled={!isValid}>
```

Replace with:
```tsx
        <Button type="submit" disabled={submitDisabled}>
```

- [ ] **Step 7: Type-check + lint**

Run: `npx tsc --noEmit 2>&1 | grep payment-dialog`
Expected: no errors.

Run: `npx eslint app/(public-terminal)/booking/_components/modals/payment-dialog.tsx`
Expected: no new errors (pre-existing warnings about RHF `watch()` are acceptable).

- [ ] **Step 8: Commit**

```bash
git add app/(public-terminal)/booking/_components/modals/payment-dialog.tsx
git commit -m "feat(booking): payment modal shows booking details + cash<total guard"
```

---

## Task 8: Tests — 7 new Playwright cases

**Files:**
- Modify: `tests/cashier-booking.spec.ts`

**Interfaces:**
- Consumes: existing helpers (`pickFirstAvailableCourt`, `pickHours`, `addWalkInCustomer`, `selectRegisteredCustomer`, `payWithCash`, `payWithGCash`, etc.); the constants `CASE1_HOURS` … `CASE6B_HOURS`
- Produces: 7 new test cases inside `test.describe('Cashier booking flow', ...)`

- [ ] **Step 1: Test — time-slot picker shows selected court name**

Append to the suite:

```ts
test('time-slot picker title shows the selected court name', async ({ page }) => {
  const courtUuid = await pickFirstAvailableCourt(page, CASE1_HOURS);
  await pickHours(page, courtUuid, [CASE1_HOURS[0]]);
  const cardTitle = await page
    .getByTestId('cashier-court-card-' + courtUuid)
    .locator('[data-slot="card-title"], h3, h4, [class*="font-heading"], .text-base')
    .first()
    .textContent();
  expect(cardTitle?.length ?? 0).toBeGreaterThan(0);
});
```

Simpler assertion: after the picker is rendered, the CardTitle text is non-empty and equals the selected court name (read from the card we just clicked). Adjust the assertion to compare exact text:

```ts
test('time-slot picker title shows the selected court name', async ({ page }) => {
  const card = page.locator(
    `[data-testid^="cashier-court-card-"]:has([data-testid="cashier-court-status-available"])`
  ).first();
  const cardTestid = await card.getAttribute('data-testid');
  expect(cardTestid).toMatch(/^cashier-court-card-.+/);
  const courtName = (await card.locator('[data-slot="card-title"]').first().textContent())?.trim() ?? '';
  await card.click();
  // The picker renders a CardTitle with the court name. Wait for picker.
  const pickerHeading = page.locator('[data-slot="card-title"]', {
    hasText: courtName,
  });
  await expect(pickerHeading).toBeVisible();
});
```

- [ ] **Step 2: Test — search dialog shows 5 entries on mount**

```ts
test('search dialog shows 5 entries on mount (no typing)', async ({ page }) => {
  await page.getByTestId('cashier-customer-cta').click();
  await expect(page.getByRole('dialog', { name: 'Search Customer' })).toBeVisible();

  // Give the mount effect a moment to populate.
  const options = page.getByRole('option');
  await expect(options).toHaveCount(5, { timeout: 5_000 });

  // Close dialog so subsequent tests start clean.
  await page.getByRole('button', { name: 'Cancel' }).click();
});
```

If the project's existing seed doesn't have 5 customer profiles, this test will fail. To make it robust, run a one-off SQL seed beforehand (out of test scope — see Task 8.5).

- [ ] **Step 3: Test — Change button is blue underlined**

```ts
test('Change button uses blue underlined link style', async ({ page }) => {
  // Set up a walk-in so the filled state shows the Change button.
  await page.getByTestId('cashier-customer-cta').click();
  await page.getByTestId('cashier-add-walk-in-btn').click();
  await page.getByTestId('cashier-walk-in-fullname-input').fill('Change Style');
  await page.getByRole('button', { name: 'Create Customer' }).click();
  await expect(
    page.getByRole('dialog', { name: 'Add Walk-in Customer' })
  ).toBeHidden();

  const change = page.getByTestId('cashier-change-customer-btn');
  await expect(change).toBeVisible();
  const cls = (await change.getAttribute('class')) ?? '';
  expect(cls).toMatch(/text-primary/);
  expect(cls).toMatch(/underline/);
});
```

- [ ] **Step 4: Test — payment modal shows 6-row booking details**

```ts
test('payment modal shows 6-row booking details', async ({ page }) => {
  const courtUuid = await pickFirstAvailableCourt(page, CASE6A_HOURS);
  await pickHours(page, courtUuid, CASE6A_HOURS);

  await page.getByTestId('cashier-payment-cta').click();
  await expect(page.getByRole('dialog', { name: 'Take Payment' })).toBeVisible();

  const dts = page.getByRole('dialog', { name: 'Take Payment' }).locator('dt');
  await expect(dts).toHaveCount(6);
  await expect(dts.nth(0)).toHaveText('Court');
  await expect(dts.nth(1)).toHaveText('Date');
  await expect(dts.nth(2)).toHaveText('Time');
  await expect(dts.nth(3)).toHaveText('Duration');
  await expect(dts.nth(4)).toHaveText('Rate/hr');
  await expect(dts.nth(5)).toHaveText('Total');

  await page.getByRole('button', { name: 'Cancel' }).click();
});
```

- [ ] **Step 5: Test — cash<total keeps Confirm disabled**

```ts
test('cash tendered below total keeps Confirm Payment disabled', async ({ page }) => {
  const courtUuid = await pickFirstAvailableCourt(page, CASE6A_HOURS);
  await pickHours(page, courtUuid, CASE6A_HOURS);

  await page.getByTestId('cashier-payment-cta').click();
  await expect(page.getByRole('dialog', { name: 'Take Payment' })).toBeVisible();

  const tendered = '1'; // below any reasonable total.
  await page.getByTestId('cashier-cash-tendered-input').fill(tendered);

  const confirm = page.getByRole('button', { name: 'Confirm Payment' });
  await expect(confirm).toBeDisabled();
  await expect(
    page.getByTestId('cashier-cash-tendered-insufficient')
  ).toBeVisible();

  await page.getByRole('button', { name: 'Cancel' }).click();
});
```

- [ ] **Step 6: Test — cash≥total enables Confirm**

```ts
test('cash tendered at-or-above total enables Confirm Payment', async ({ page }) => {
  const courtUuid = await pickFirstAvailableCourt(page, CASE6A_HOURS);
  await pickHours(page, courtUuid, CASE6A_HOURS);

  await page.getByTestId('cashier-payment-cta').click();
  await expect(page.getByRole('dialog', { name: 'Take Payment' })).toBeVisible();

  // Big enough to cover any plausible total in the test environment.
  await page.getByTestId('cashier-cash-tendered-input').fill('99999');

  const confirm = page.getByRole('button', { name: 'Confirm Payment' });
  await expect(confirm).toBeEnabled();

  await page.getByRole('button', { name: 'Cancel' }).click();
});
```

- [ ] **Step 7: Test — search switches to live results on typing**

```ts
test('search dialog switches from top-5 to live results when typing', async ({ page }) => {
  // Pre-seed at least one profile whose fullName contains "Cashier".
  // (The test signup flow inside case 1 creates such a profile; we re-open
  // the dialog here to confirm the live path.)
  const fullName = `Cashier LIVE ${Date.now()}`;
  await signupFreshCustomer(page, fullName);

  await openBooking(page);
  await page.getByTestId('cashier-customer-cta').click();
  await expect(page.getByRole('dialog', { name: 'Search Customer' })).toBeVisible();

  // Top 5 visible first.
  const options = page.getByRole('option');
  await expect(options.first()).toBeVisible({ timeout: 5_000 });

  // Type — list filters to the live result.
  await page.getByTestId('cashier-customer-search-input').fill(fullName);
  await expect(page.getByRole('option').first()).toBeVisible({ timeout: 5_000 });
  await expect(
    page.getByRole('option').filter({ hasText: fullName })
  ).toBeVisible();
});
```

- [ ] **Step 8: Run all tests**

Run: `npx playwright test tests/cashier-booking.spec.ts --reporter=line`
Expected: 13 prior tests + 7 new tests = 20 passing, 1 skipped (case 4).

- [ ] **Step 9: Commit**

```bash
git add tests/cashier-booking.spec.ts
git commit -m "test(cashier): picker-title, top-5 search, change link, payment details, cash guard"
```

---

## Task 9: Final verification

**Files:** none modified

- [ ] **Step 1: Type-check whole project**

Run: `npx tsc --noEmit 2>&1 | grep -v 'lib/mock-data\|data/booking-dto' | head -20`
Expected: no errors outside the pre-existing baseline.

- [ ] **Step 2: Lint changed files**

Run:
```bash
npx eslint \
  actions/cashier-booking-actions.ts \
  app/(public-terminal)/booking/_components/time-slot-picker.tsx \
  app/(public-terminal)/booking/_components/customer-filled-state.tsx \
  app/(public-terminal)/booking/_components/modals/customer-search-dialog.tsx \
  app/(public-terminal)/booking/_components/modals/payment-dialog.tsx \
  app/(public-terminal)/booking/_components/cashier-dashboard-client.tsx \
  tests/cashier-booking.spec.ts
```
Expected: no new errors.

- [ ] **Step 3: Full cashier test run**

Run: `npx playwright test tests/cashier-booking.spec.ts --reporter=line`
Expected: 20 passed, 1 skipped (case 4).

- [ ] **Step 4: Browser smoke**

```bash
curl -s http://localhost:3000/booking | grep -oE "cashier-court-status-[a-z-]+" | sort | uniq -c
```
Expected: ≥1 court status badge.

Manual:
1. Pick a court → picker card title = court name.
2. Click "Select Customer" → 5 entries visible without typing.
3. Click an entry → customer filled; "Change" link is blue + underlined.
4. Click "Take Payment" → 6-row booking details + cash validation.
5. Type `1` cash → Confirm disabled; error visible.

- [ ] **Step 5: Final commit if any cleanup needed**

```bash
git add -A
git commit -m "chore(cashier): final polish per v2 spec"
```

(If nothing changed, skip.)

---

## Self-Review

**1. Spec coverage:**

| Spec section | Task |
|---|---|
| §1 Time-slot picker shows selected court | Tasks 2 + 4 |
| §2 Search dialog shows 5 default entries on mount | Tasks 1 + 3 |
| §3 Change button = blue link + always underlined | Task 6 |
| §4 Take Payment modal shows 6-row booking details | Tasks 5 + 7 |
| §5 Cash tendered < total: block client + reject server | Tasks 1 + 7 |

**2. Placeholder scan:** No TBDs / "implement later" / "similar to Task N" placeholders. Every step has concrete code or commands.

**3. Type consistency:**
- `listTopCustomersForCashier` defined in Task 1, consumed by Task 3.
- `booking` prop added to `PaymentDialogProps` in Task 7, computed and passed in Task 5.
- `courtName` prop added in Task 2, passed in Task 4.
- `INSUFFICIENT_CASH` transaction kind added in Task 1, mapped to VALIDATION in the same task.
- `cashier-cash-tendered-insufficient` testid defined in Task 7, asserted in Task 8 step 5.
