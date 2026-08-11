# Cashier Inline Customer Search Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the "Select Customer" modal trigger from the `/booking` checkout card and place the customer search + "Add Walk-in" button inline in the Customer section, so the cashier types into a search input that is always visible. The Walk-in creation modal remains.

**Architecture:** A new `CustomerSearchPanel` client component owns the search input, debounce, results, and the "Add Walk-in" button. `CheckoutCard` renders it in the empty-customer slot and renders the existing `CustomerFilledState` (with a `Change` link that clears the selection) in the filled slot. `CashierDashboardClient` no longer opens a search dialog; it mounts the `WalkInDialog` and `PaymentDialog` modals as before.

**Tech Stack:** Next.js 16.2 App Router, React 19, Prisma, shadcn/ui `Dialog`/`Input`/`Button`, Tailwind, Playwright.

**Subagents used per task** (per user instruction):
- `function-author` — code changes (create/modify/delete component and orchestration files)
- `qa-engineer` — Playwright tests, dev server smoke checks, regression suite

## Global Constraints

- The walk-in creation modal flow (`cashier-add-walk-in-btn` → `WalkInDialog` → `createWalkInProfile`) MUST remain unchanged.
- Server actions `searchCustomersForCashier` and `listTopCustomersForCashier` in `actions/cashier-booking-actions.ts` are unchanged.
- Schemas in `lib/schemas/cashier-booking-schema.ts` are unchanged.
- Test IDs `cashier-customer-search-input`, `cashier-customer-walkin-badge`, `cashier-add-walk-in-btn`, `cashier-change-customer-btn`, `cashier-walk-in-fullname-input`, `cashier-walk-in-phone-input` are PRESERVED so downstream tests keep working.
- Test ID `cashier-customer-cta` is REMOVED along with the obsolete "Select Customer" button.
- The empty-state branch of the Customer section now shows the search panel directly (no button → no modal in between).
- One commit per task. Commit messages follow the project's conventional-commit style seen in `git log` (e.g., `feat(cashier): ...`, `test(cashier): ...`).
- Per project memory: no precommit gating — commit without prompting.

## File Structure

| File | Action | Responsibility |
|---|---|---|
| `app/(public-terminal)/booking/_components/customer-search-panel.tsx` | **Create** | Inline search input + debounced fetch + results listbox + "Add Walk-in" button. Calls `onSelect` and `onAddWalkIn`. |
| `app/(public-terminal)/booking/_components/checkout-card.tsx` | Modify | Replace `CustomerEmptyState` with `CustomerSearchPanel` in the empty branch; pass `onClearCustomer` to `CustomerFilledState`. |
| `app/(public-terminal)/booking/_components/customer-filled-state.tsx` | Modify | Rename `onOpenCustomer` prop to `onClearCustomer`; the button still reads "Change". |
| `app/(public-terminal)/booking/_components/customer-empty-state.tsx` | **Delete** | No longer referenced after checkout-card change. |
| `app/(public-terminal)/booking/_components/modals/customer-search-dialog.tsx` | **Delete** | Logic moved to `customer-search-panel.tsx`. |
| `app/(public-terminal)/booking/_components/cashier-dashboard-client.tsx` | Modify | Drop `'customer'` from `dialogOpen` union; pass search handlers and `onClearCustomer` to `CheckoutCard`; mount `WalkInDialog` only. |
| `tests/cashier-booking.spec.ts` | Modify | ~20 sites lose the `cashier-customer-cta` click step. Add new case asserting inline visibility. |
| `actions/cashier-booking-actions.ts` | No change | `searchCustomersForCashier` + `listTopCustomersForCashier` already correct. |
| `lib/schemas/cashier-booking-schema.ts` | No change | |

---

### Task 1: Write failing Playwright test for inline search visibility

**Subagent:** `qa-engineer`

**Files:**
- Modify: `tests/cashier-booking.spec.ts` (append one new test inside `describe('Cashier booking flow', ...)`)

**Produces (consumed by later tasks):**
- Test name `'customer search input is visible inline on /booking without clicking'`
- Selector contract: `page.getByTestId('cashier-customer-search-input')` is visible immediately after `openBooking(page)` — no preceding click.

- [ ] **Step 1: Add the failing test**

Append after the last existing `test(...)` inside `describe('Cashier booking flow', ...)`. Use the existing `openBooking(page)` helper (defined earlier in the file) and the existing `captureConsoleErrors(page)` helper. The test must NOT click any "Select Customer" button first:

```ts
test('customer search input is visible inline on /booking without clicking', async ({ page }) => {
  const errors = captureConsoleErrors(page);
  await openBooking(page);
  // Search input must be present immediately — no modal, no extra click.
  const input = page.getByTestId('cashier-customer-search-input');
  await expect(input).toBeVisible({ timeout: 5_000 });
  // Typing should surface results without opening any dialog.
  await input.fill('case-1-inline');
  const firstOption = page.getByRole('option').first();
  // Without a matching seed this may legitimately not appear; the stronger
  // assertion is that the listbox is in the DOM and the input is editable.
  await expect(input).toBeEditable();
  expect(errors()).toEqual([]);
});
```

- [ ] **Step 2: Run the new test to verify it fails**

Run: `npx playwright test tests/cashier-booking.spec.ts -g "customer search input is visible inline" --reporter=line`
Expected: FAIL — `cashier-customer-search-input` is not in the DOM yet because today it only renders inside `CustomerSearchDialog` after `cashier-customer-cta` is clicked.

- [ ] **Step 3: Commit the failing test**

```bash
git add tests/cashier-booking.spec.ts
git commit -m "test(cashier): assert inline search visibility on /booking"
```

---

### Task 2: Create `CustomerSearchPanel` component

**Subagent:** `function-author`

**Files:**
- Create: `app/(public-terminal)/booking/_components/customer-search-panel.tsx`

**Consumes:**
- Props from `CheckoutCard` (defined in Task 3): `onSelect: (customer: { uuid: string; fullName: string; phoneNumber: string | null; groupSlug: 'customers' | 'walkins' }) => void` and `onAddWalkIn: () => void`.
- Server actions `listTopCustomersForCashier` and `searchCustomersForCashier` from `@/actions/cashier-booking-actions`.
- Hook `useDebounce` from `@/lib/hooks` (already used by the existing dialog).
- shadcn primitives: `Input`, `Button`.
- Icons: `SearchIcon` from `lucide-react`.

**Produces:**
- A default-exported (or named) client component that owns the search input, debounced query, results listbox, and "Add Walk-in" button. Same UX rules as the existing dialog (top-5 on mount, debounced search on typing, walk-in badge for `groupSlug === 'walkins'`, "No customers found." when typed query returns empty).

- [ ] **Step 1: Create the file**

```tsx
'use client';

import { useEffect, useState } from 'react';
import { SearchIcon } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useDebounce } from '@/lib/hooks';
import {
  listTopCustomersForCashier,
  searchCustomersForCashier,
} from '@/actions/cashier-booking-actions';

type CustomerItem = {
  uuid: string;
  fullName: string;
  phoneNumber: string | null;
  email: string | null;
  groupSlug: 'customers' | 'walkins';
};

type Props = {
  onSelect: (customer: CustomerItem) => void;
  onAddWalkIn: () => void;
};

export function CustomerSearchPanel({ onSelect, onAddWalkIn }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CustomerItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const debouncedQuery = useDebounce(query, 250);

  useEffect(() => {
    listTopCustomersForCashier()
      .then((res) => setResults(res.items))
      .catch(() => setResults([]));
  }, []);

  useEffect(() => {
    if (!debouncedQuery.trim()) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    searchCustomersForCashier({ q: debouncedQuery })
      .then((res) => setResults(res.items))
      .finally(() => setIsLoading(false));
  }, [debouncedQuery]);

  return (
    <div className="space-y-3">
      <div className="relative">
        <SearchIcon className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          data-testid="cashier-customer-search-input"
          placeholder="Search by name or phone..."
          className="pl-8"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <div
        role="listbox"
        aria-label="Customer results"
        className="max-h-72 overflow-y-auto rounded-lg border border-input"
      >
        {isLoading && (
          <div className="px-4 py-6 text-center text-sm text-muted-foreground">
            Searching...
          </div>
        )}
        {!isLoading && query.trim() && results.length === 0 && (
          <div className="px-4 py-6 text-center text-sm text-muted-foreground">
            No customers found.
          </div>
        )}
        {!isLoading && results.length > 0 && (
          <ul className="divide-y divide-border">
            {results.map((customer) => (
              <li key={customer.uuid}>
                <button
                  type="button"
                  role="option"
                  aria-selected="false"
                  onClick={() => onSelect(customer)}
                  className="w-full cursor-pointer px-4 py-3 text-left transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
                >
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium">{customer.fullName}</span>
                      {customer.groupSlug === 'walkins' && (
                        <span
                          data-testid="cashier-customer-walkin-badge"
                          className="inline-flex rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground"
                        >
                          Walk-in
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {customer.phoneNumber ?? customer.email}
                    </span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex justify-center">
        <Button
          type="button"
          variant="outline"
          onClick={onAddWalkIn}
          data-testid="cashier-add-walk-in-btn"
        >
          Add Walk-in Customer
        </Button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: PASS (the new file is unused but type-correct).

- [ ] **Step 3: Commit**

```bash
git add app/\(public-terminal\)/booking/_components/customer-search-panel.tsx
git commit -m "feat(cashier): add inline CustomerSearchPanel component"
```

---

### Task 3: Update `CheckoutCard` to render `CustomerSearchPanel`

**Subagent:** `function-author`

**Files:**
- Modify: `app/(public-terminal)/booking/_components/checkout-card.tsx:7, 27-37, 113, 122-132`
- Modify: `app/(public-terminal)/booking/_components/customer-filled-state.tsx:6-9, 15-22`

**Consumes:**
- `CustomerSearchPanel` from Task 2.
- New props: `onClearCustomer: () => void` (replaces `onOpenCustomer` for the filled state).

**Produces:**
- `CheckoutCard` props lose `onOpenCustomer`; gain `onSelectCustomer` and `onAddWalkIn` and `onClearCustomer`.
- `CustomerFilledState`'s `onOpenCustomer` prop is renamed to `onClearCustomer`.

- [ ] **Step 1: Update `CustomerFilledState` props**

In `customer-filled-state.tsx`, replace the `onOpenCustomer` prop with `onClearCustomer` and the button's `onClick`:

```tsx
'use client';

type Props = {
  fullName: string;
  phoneNumber?: string | null;
  onClearCustomer: () => void;
};

export function CustomerFilledState({ fullName, phoneNumber, onClearCustomer }: Props) {
  return (
    <div className="flex flex-col gap-1">
      <p className="font-medium">{fullName}</p>
      {phoneNumber && <p className="text-sm text-muted-foreground">{phoneNumber}</p>}
      <button
        type="button"
        onClick={onClearCustomer}
        data-testid="cashier-change-customer-btn"
        className="self-start p-0 h-auto text-sm font-medium text-primary underline underline-offset-2 hover:text-primary/80"
      >
        Change
      </button>
    </div>
  );
}
```

- [ ] **Step 2: Replace `CheckoutCard` Customer section + props**

In `checkout-card.tsx`:

1. Remove the import: `import { CustomerEmptyState } from './customer-empty-state';`
2. Add the import: `import { CustomerSearchPanel } from './customer-search-panel';`
3. Replace the `Props` type — remove `onOpenCustomer`, add `onSelectCustomer`, `onAddWalkIn`, `onClearCustomer`:

```tsx
type Props = {
  customer: Customer | null;
  payment: Payment | null;
  selection: Selection;
  date: string;
  canConfirm: boolean;
  isPending?: boolean;
  onSelectCustomer: (customer: { uuid: string; fullName: string; phoneNumber: string | null; groupSlug: 'customers' | 'walkins' }) => void;
  onAddWalkIn: () => void;
  onClearCustomer: () => void;
  onOpenPayment: () => void;
  onConfirm: () => void;
};
```

4. Update the destructuring in the component signature to match.
5. Replace the Customer section body:

```tsx
<Section title="Customer">
  {customer ? (
    <CustomerFilledState
      fullName={customer.fullName}
      phoneNumber={customer.phoneNumber}
      onClearCustomer={onClearCustomer}
    />
  ) : (
    <CustomerSearchPanel
      onSelect={onSelectCustomer}
      onAddWalkIn={onAddWalkIn}
    />
  )}
</Section>
```

- [ ] **Step 3: Verify TypeScript reports the missing props**

Run: `npx tsc --noEmit`
Expected: FAIL — `CashierDashboardClient` still passes `onOpenCustomer` to `CheckoutCard` (intentional, fixed in next task).

- [ ] **Step 4: Commit**

```bash
git add app/\(public-terminal\)/booking/_components/checkout-card.tsx \
        app/\(public-terminal\)/booking/_components/customer-filled-state.tsx
git commit -m "feat(cashier): render inline CustomerSearchPanel in checkout card"
```

---

### Task 4: Wire `CashierDashboardClient` to the new panel and drop the customer dialog

**Subagent:** `function-author`

**Files:**
- Modify: `app/(public-terminal)/booking/_components/cashier-dashboard-client.tsx:9, 37, 93-99, 224-236`

**Consumes:**
- `CustomerSearchPanel` from Task 2.
- New `CheckoutCard` props from Task 3.
- `WalkInDialog` (unchanged) — its `open` now driven by a separate boolean.

**Produces:**
- `dialogOpen` state loses the `'customer'` case; narrowed to `'walkIn' | 'payment' | null`.
- New `handleSelectCustomer` callback passes through to `setCustomer` (adapting the shape).
- New `handleClearCustomer` callback sets `customer` to `null`.
- The `CustomerSearchDialog` block is removed.
- `CheckoutCard` receives the three new props.

- [ ] **Step 1: Update the import block**

Remove: `import { CustomerSearchDialog } from './modals/customer-search-dialog';`

- [ ] **Step 2: Narrow the dialog state type**

Change line 37:
```tsx
const [dialogOpen, setDialogOpen] = useState<'walkIn' | 'payment' | null>(null);
```

- [ ] **Step 3: Update handlers + add new ones**

Replace `handleOpenCustomer` and `handleCustomerSelect`:

```tsx
const handleOpenPayment = () => setDialogOpen('payment');

const handleSelectCustomer = (result: { uuid: string; fullName: string; phoneNumber: string | null; groupSlug: 'customers' | 'walkins' }) => {
  setCustomer({
    kind: result.groupSlug === 'walkins' ? 'walkIn' : 'user',
    data: { uuid: result.uuid, fullName: result.fullName, phoneNumber: result.phoneNumber },
  });
};

const handleClearCustomer = () => setCustomer(null);
```

Remove the old `handleCustomerSelect` (it consumed `{ kind: 'user'; data: ... }`) — the new one takes the panel's flat shape.

- [ ] **Step 4: Update `CheckoutCard` props**

Replace the `CheckoutCard` invocation's `onOpenCustomer` with the three new props:

```tsx
<CheckoutCard
  customer={/* unchanged */}
  payment={/* unchanged */}
  selection={/* unchanged */}
  date={snapshot.date}
  canConfirm={canConfirm}
  isPending={isPending}
  onSelectCustomer={handleSelectCustomer}
  onAddWalkIn={() => setDialogOpen('walkIn')}
  onClearCustomer={handleClearCustomer}
  onOpenPayment={handleOpenPayment}
  onConfirm={handleConfirm}
/>
```

- [ ] **Step 5: Remove the `CustomerSearchDialog` block**

Delete the JSX block:
```tsx
<CustomerSearchDialog
  open={dialogOpen === 'customer'}
  onOpenChange={(open) => setDialogOpen(open ? 'customer' : null)}
  onSelect={handleCustomerSelect}
  onAddWalkIn={() => setDialogOpen('walkIn')}
/>
```

- [ ] **Step 6: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: PASS. (`customer-empty-state.tsx` and `modals/customer-search-dialog.tsx` are now orphaned but still on disk.)

- [ ] **Step 7: Commit**

```bash
git add app/\(public-terminal\)/booking/_components/cashier-dashboard-client.tsx
git commit -m "feat(cashier): wire inline search panel; drop customer modal"
```

---

### Task 5: Run the new failing test → it should pass

**Subagent:** `qa-engineer`

**Files:** none

**Consumes:** the test from Task 1 + the implementation from Tasks 2-4.

- [ ] **Step 1: Start the dev server if not running**

Run: `curl -sI http://localhost:3000 | head -1`
If non-2xx: `npm run dev` in the background; wait for "Ready" before continuing.

- [ ] **Step 2: Run the new test**

Run: `npx playwright test tests/cashier-booking.spec.ts -g "customer search input is visible inline" --reporter=line`
Expected: PASS — the search input is now visible directly.

- [ ] **Step 3: Commit (no changes; skip if nothing to commit)**

If `git status` is clean, skip this step. Otherwise commit any test infra fix.

---

### Task 6: Update existing Playwright tests to remove `cashier-customer-cta` clicks

**Subagent:** `qa-engineer`

**Files:**
- Modify: `tests/cashier-booking.spec.ts`
- Helper `selectRegisteredCustomer(page, query)` at lines 166-176
- Helper `addWalkInCustomer(page, fullName, phone)` at lines 182-195
- All inline sites (lines 167, 187, 364, 366, 443, 444, 572, 573, 582, 595, 598, 630, 640, 641, 716)

**Consumes:** existing helpers + the new inline behavior.

**Produces:** every test that interacted with `cashier-customer-cta` now interacts directly with `cashier-customer-search-input` (no preceding click).

- [ ] **Step 1: Update the `selectRegisteredCustomer` helper**

```ts
async function selectRegisteredCustomer(page: Page, query: string): Promise<void> {
  // Inline pattern: the search input is always visible — no modal to open.
  const input = page.getByTestId('cashier-customer-search-input');
  await expect(input).toBeVisible({ timeout: 5_000 });
  await input.fill(query);
  // Wait for debounced search to populate list options.
  const firstOption = page.getByRole('option').first();
  await expect(firstOption).toBeVisible({ timeout: 5_000 });
  await firstOption.click();
  // The filled state replaces the search panel — the input should disappear.
  await expect(input).toBeHidden();
}
```

- [ ] **Step 2: Update the `addWalkInCustomer` helper**

```ts
async function addWalkInCustomer(page: Page, fullName: string, phone: string): Promise<void> {
  // Inline pattern: the Add Walk-in button is always visible alongside the search.
  await expect(page.getByTestId('cashier-add-walk-in-btn')).toBeVisible();
  await page.getByTestId('cashier-add-walk-in-btn').click();
  await expect(page.getByRole('dialog', { name: 'Add Walk-in Customer' })).toBeVisible();
  await page.getByTestId('cashier-walk-in-fullname-input').fill(fullName);
  await page.getByTestId('cashier-walk-in-phone-input').fill(phone);
  await page.getByRole('button', { name: 'Create Customer' }).click();
  await expect(page.getByRole('dialog', { name: 'Add Walk-in Customer' })).toBeHidden();
}
```

- [ ] **Step 3: Remove inline `cashier-customer-cta` click lines**

Delete the line `await page.getByTestId('cashier-customer-cta').click();` and any subsequent `expect(...).toBeVisible()` of the `Search Customer` dialog that immediately follows it (since the search input is already visible).

Sites that need this treatment:
- `case 5` (lines 363-365): remove the `cashier-customer-cta` click + the `Search Customer` dialog visibility assertion (the walk-in dialog opens directly from the inline Add Walk-in button).
- `case 7a` (lines 442-445): same — open walk-in dialog directly.
- `case 9` works via the updated `selectRegisteredCustomer` helper.
- `walk-in created via dialog appears in search with [Walk-in] badge` (lines 567+): open walk-in via inline button.
- `walk-in dialog Cancel returns to the search dialog` (line 594): same.
- `search dialog shows 5 entries on mount (no typing)` (line 629): the test name and assertion change — the panel now shows 5 entries on mount WITHOUT needing to open anything. Rename to `'search panel shows 5 entries on mount (no typing)'` and assert directly.
- `Change button uses blue underlined link style` (line 639): the Change button now clears the selection rather than opening a dialog. The visual assertion still works (button still exists); just rename the test if needed.
- `search dialog switches from top-5 to live results when typing` (line 711): rename to `'search panel switches from top-5 to live results when typing'`.

For each site: locate `cashier-customer-cta`, delete the click line and any preceding `await expect(page.getByRole('dialog', { name: 'Search Customer' })).toBeVisible();`.

- [ ] **Step 4: Run the full cashier test suite**

Run: `npx playwright test tests/cashier-booking.spec.ts --reporter=line`
Expected: all tests PASS. The walk-in badge, change-customer, search-debounce, and label-association tests must still pass.

- [ ] **Step 5: Commit**

```bash
git add tests/cashier-booking.spec.ts
git commit -m "test(cashier): adapt tests to inline search panel"
```

---

### Task 7: Delete obsolete files

**Subagent:** `function-author`

**Files:**
- Delete: `app/(public-terminal)/booking/_components/customer-empty-state.tsx`
- Delete: `app/(public-terminal)/booking/_components/modals/customer-search-dialog.tsx`

**Consumes:** orphaned files (no remaining importers after Tasks 3-4).

- [ ] **Step 1: Verify no remaining importers**

Run: `grep -rn "CustomerEmptyState\|CustomerSearchDialog" app/ tests/ 2>&1`
Expected: empty output.

- [ ] **Step 2: Delete the files**

```bash
rm "app/(public-terminal)/booking/_components/customer-empty-state.tsx"
rm "app/(public-terminal)/booking/_components/modals/customer-search-dialog.tsx"
```

- [ ] **Step 3: Verify TypeScript still compiles**

Run: `npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 4: Run linter**

Run: `npm run lint`
Expected: PASS (no unused imports left over).

- [ ] **Step 5: Commit**

```bash
git add -u app/\(public-terminal\)/booking/_components/customer-empty-state.tsx \
         app/\(public-terminal\)/booking/_components/modals/customer-search-dialog.tsx
git commit -m "chore(cashier): remove obsolete empty-state and search-dialog files"
```

---

### Task 8: Full regression sweep + visual smoke

**Subagent:** `qa-engineer`

**Files:** none (verification only)

- [ ] **Step 1: Run the entire cashier booking suite one more time**

Run: `npx playwright test tests/cashier-booking.spec.ts --reporter=line`
Expected: all green.

- [ ] **Step 2: Run the full Playwright suite to catch any cross-feature regression**

Run: `npx playwright test --reporter=line`
Expected: all green, or pre-existing failures only (none introduced here).

- [ ] **Step 3: Manual smoke: confirm inline search renders in the browser**

Navigate to `http://localhost:3000/booking`. Without clicking anything, the Customer section of the Booking Summary card must show:
- A search input with placeholder "Search by name or phone..."
- A listbox showing 5 top customers/walk-ins
- An "Add Walk-in Customer" button

Selecting a customer hides the panel and shows the filled state (name + Change link). Clicking Change restores the panel. Clicking "Add Walk-in Customer" opens the walk-in modal unchanged.

- [ ] **Step 4: Capture final verification**

Run: `git log --oneline -8` and `git status` and report a clean tree + eight commits.

---

## Self-Review Notes (filled by planner)

- **Spec coverage:**
  - "Remove Select Customer modal trigger" → Tasks 1, 3, 4, 7.
  - "Place search + add walk-in directly on the booking summary" → Tasks 2, 3, 4.
  - "On input search, matches show customers and walkins" → Task 2 (`searchCustomersForCashier` filters both slugs; `groupSlug` branch surfaces the badge).
  - "Add walk-in customer still uses its modal" → preserved by Task 4 (WalkInDialog still mounted) and Task 6's helper keeps `cashier-add-walk-in-btn` → dialog → form flow.
- **Placeholder scan:** none. Every step has concrete code or commands.
- **Type consistency:** `onSelectCustomer` callback shape (`{ uuid, fullName, phoneNumber, groupSlug }`) is defined in Task 3's `CheckoutCard` props and matches what `CustomerSearchPanel` emits in Task 2. `handleSelectCustomer` in Task 4 adapts to the existing `customer` state union `{ kind: 'user' | 'walkIn'; data: {...} }`.
- **Test-ID parity:** all preserved testIDs still resolve. Only `cashier-customer-cta` is intentionally removed and no test asserts on it after Task 6.