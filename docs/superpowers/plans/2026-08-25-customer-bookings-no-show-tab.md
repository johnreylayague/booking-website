# Customer Bookings — No-Show Tab + Completed Rename — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Surface `NO_SHOW` bookings on `/customer/bookings` via a fourth "No-show" tab, rename the "Past" tab to "Completed", and drop `REFUNDED` from the customer-side cancelled bucket (cashier/admin flows keep using `REFUNDED`).

**Architecture:** Two files change. The DTO (`data/booking-dto.ts`) gets the new bucket shape (`completed` instead of `past`, plus a new `noShow`) and a new bucketing branch that drops `REFUNDED` from `cancelled` and routes `NO_SHOW` to the new bucket. The page (`app/(protected)/customer/bookings/page.tsx`) re-renders the tabs: destructure rename, tab-value + label rename, and a new `<TabsTrigger>` + `<TabsContent>` pair for "No-show". The service (`services/customer-booking-service.ts:16`) is a pure type alias and updates for free. `bookings-client.tsx` filters internally on `status === 'COMPLETED'` and is unaffected by the rename.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, Prisma, shadcn/ui tabs.

**Spec:** `tmp/todo/notes.md` (Task 2 — auto no-show; the user-requested extension is the tab rename + new no-show tab + REFUNDED drop).

## Global Constraints

- Follow the precedent in `docs/superpowers/plans/2026-08-25-customer-pages-no-show-and-forbidden.md` — atomic per-file modifications, no new files, no new dependencies.
- Follow `docs/notes/layered-architecture.md` — DTO returns typed shape; service orchestrates; page renders.
- `BookingStatus.REFUNDED` MUST remain in the Prisma enum (`prisma/schema.prisma:396`) — cashier/admin flows still use it (filter strips, revenue reports, etc.). We only drop it from the customer-side bucketing loop.
- `BookingsClient` (`app/(protected)/customer/bookings/_components/bookings-client.tsx:36-38`) does its own `status === 'COMPLETED'` filter on `allBookings`, so the `past` → `completed` rename of the data key is independent of the prop the client receives. No client-component change.
- Tab values (`value="upcoming"`, etc.) and labels are paired — rename both together so the URL doesn't drift from the user-visible label.
- Use the existing shadcn/ui tabs (`<Tabs>`, `<TabsList>`, `<TabsTrigger>`, `<TabsContent>`) and `<Empty>` components already imported in `page.tsx`.
- Braces on every `if` (Prettier default `curly`).

---

## File Structure

| File                                         | Change | Responsibility                                                                                    |
| -------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------- |
| `data/booking-dto.ts`                        | Modify | Rename `past` → `completed` in `CustomerBookingsByGroupDTO`; add `noShow`; update bucketing loop. |
| `app/(protected)/customer/bookings/page.tsx` | Modify | Destructure rename; rename tab value + label; add new "No-show" tab + content.                    |
| _(no new files)_                             | —      | No new files.                                                                                     |

Single commit per file. The DTO change can stand on its own (the page breaks at `tsc --noEmit` until updated, but that's the next task).

---

## Task 1: Update `CustomerBookingsByGroupDTO` + bucketing in `data/booking-dto.ts`

**Files:**

- Modify: `data/booking-dto.ts:387-435` (interface at 387-391, bucketing loop at 420-435)

**Interfaces:**

- Consumes:
  - `BookingStatus.CONFIRMED | COMPLETED | CANCELLED | REFUNDED | CHECKED_IN | NO_SHOW` from `@/prisma/generated/prisma/enums` (already imported at line 3).
  - `CustomerBookingDTO` interface (lines 364-379 of the same file).
- Produces:
  - `CustomerBookingsByGroupDTO` with the new shape:
    ```ts
    export interface CustomerBookingsByGroupDTO {
      upcoming: CustomerBookingDTO[];
      completed: CustomerBookingDTO[];
      cancelled: CustomerBookingDTO[];
      noShow: CustomerBookingDTO[];
    }
    ```
  - `findCustomerBookings` returns this shape. `cancelled` contains ONLY `BookingStatus.CANCELLED` rows. `noShow` contains `BookingStatus.NO_SHOW` rows. `completed` unchanged from the old `past` (still `BookingStatus.COMPLETED`).

**Why this task shape:** Interface + bucketing are the same file, the same logical change, and a reviewer can't sensibly reject one without the other. Folded into one task.

- [ ] **Step 1: Rename `past` → `completed` and add `noShow` in the interface**

Open `data/booking-dto.ts` and replace lines 387-391:

```ts
export interface CustomerBookingsByGroupDTO {
  upcoming: CustomerBookingDTO[];
  past: CustomerBookingDTO[];
  cancelled: CustomerBookingDTO[];
}
```

with:

```ts
export interface CustomerBookingsByGroupDTO {
  upcoming: CustomerBookingDTO[];
  completed: CustomerBookingDTO[];
  cancelled: CustomerBookingDTO[];
  noShow: CustomerBookingDTO[];
}
```

- [ ] **Step 2: Update the bucketing loop**

In the same file, replace the bucketing loop at lines 420-435:

```ts
  const upcoming: CustomerBookingDTO[] = [];
  const past: CustomerBookingDTO[] = [];
  const cancelled: CustomerBookingDTO[] = [];
  for (const b of bookings) {
    if (b.status === BookingStatus.CONFIRMED) {
      upcoming.push(b);
    } else if (b.status === BookingStatus.COMPLETED) {
      past.push(b);
    } else if (
      b.status === BookingStatus.CANCELLED ||
      b.status === BookingStatus.REFUNDED
    ) {
      cancelled.push(b);
    }
  }
  return { upcoming, past, cancelled };
}
```

with:

```ts
  const upcoming: CustomerBookingDTO[] = [];
  const completed: CustomerBookingDTO[] = [];
  const cancelled: CustomerBookingDTO[] = [];
  const noShow: CustomerBookingDTO[] = [];
  for (const b of bookings) {
    if (b.status === BookingStatus.CONFIRMED) {
      upcoming.push(b);
    } else if (b.status === BookingStatus.COMPLETED) {
      completed.push(b);
    } else if (b.status === BookingStatus.CANCELLED) {
      cancelled.push(b);
    } else if (b.status === BookingStatus.NO_SHOW) {
      noShow.push(b);
    }
  }
  return { upcoming, completed, cancelled, noShow };
}
```

The dropped `BookingStatus.REFUNDED` branch is intentional — refunds don't apply to the customer-side flow; cashier/admin still use it (see `data/booking-dto.ts:430` and `data/cashier-filters.ts:12`).

- [ ] **Step 3: Run TypeScript check**

Run: `npx tsc --noEmit 2>&1 | grep -v "customer/bookings/page.tsx" | head -20`
Expected: PASS for `data/booking-dto.ts`. Errors in `customer/bookings/page.tsx` are expected at this point — Task 2 fixes them.

- [ ] **Step 4: Commit**

```bash
git add data/booking-dto.ts
git commit -m "refactor(dto): rename past->completed, add noShow bucket, drop REFUNDED from customer-side cancelled"
```

---

## Task 2: Update `/customer/bookings` page — rename tab + add No-show tab

**Files:**

- Modify: `app/(protected)/customer/bookings/page.tsx` (destructure at line 15; tabs at lines 21-79)

**Interfaces:**

- Consumes:
  - `result.data` from `await getCustomerBookingsPageData()` — now has `{ upcoming, completed, cancelled, noShow }` after Task 1.
  - `<Tabs>`, `<TabsList>`, `<TabsTrigger>`, `<TabsContent>` from `@/components/ui/tabs` (already imported line 5).
  - `<Empty>`, `<EmptyTitle>`, `<EmptyDescription>` from `@/components/ui/empty` (already imported line 6).
- Produces:
  - Four `<TabsTrigger>` rows: Upcoming, Completed, Cancelled, No-show — each with its count in parens.
  - Four matching `<TabsContent>` blocks rendering `<BookingCard>` rows inside, or `<Empty>` when the bucket is empty.
  - The Completed tab still wraps `<BookingsClient allBookings={completed} />` because that component owns the review CTA — the other tabs render `<BookingCard>` directly (matching the existing pattern).

**Why this task shape:** The destructure + tab-value + tab-label changes are inseparable — the destructured variable name has to match the tab content's data binding, and the TabsTrigger `value` has to match the TabsContent `value` for the tab system to work. Folded into one task.

- [ ] **Step 1: Update the destructure**

Open `app/(protected)/customer/bookings/page.tsx` and replace line 15:

```ts
const { upcoming, past, cancelled } = result.data;
```

with:

```ts
const { upcoming, completed, cancelled, noShow } = result.data;
```

- [ ] **Step 2: Rename the "Past" tab — value + label + content binding**

In the same file, replace the entire "Past" tab block (lines 26 `<TabsTrigger value="past">`, 49-62 `<TabsContent value="past">`) with the "Completed" version. Specifically, replace:

```tsx
<TabsTrigger value="past">Past ({past.length})</TabsTrigger>
```

with:

```tsx
<TabsTrigger value="completed">Completed ({completed.length})</TabsTrigger>
```

Then replace the matching content block:

```tsx
<TabsContent value="past" className="mt-4">
  {past.length === 0 ? (
    <Empty>
      <EmptyTitle>No past bookings</EmptyTitle>
      <EmptyDescription>
        Your completed bookings will appear here.
      </EmptyDescription>
    </Empty>
  ) : (
    <div className="space-y-4">
      <BookingsClient allBookings={past} />
    </div>
  )}
</TabsContent>
```

with:

```tsx
<TabsContent value="completed" className="mt-4">
  {completed.length === 0 ? (
    <Empty>
      <EmptyTitle>No completed bookings</EmptyTitle>
      <EmptyDescription>
        Your completed bookings will appear here.
      </EmptyDescription>
    </Empty>
  ) : (
    <div className="space-y-4">
      <BookingsClient allBookings={completed} />
    </div>
  )}
</TabsContent>
```

- [ ] **Step 3: Add the "No-show" tab**

In the same file, insert the new "No-show" tab between the "Cancelled" and the closing `</TabsList>`. Replace:

```tsx
        <TabsTrigger value="cancelled">
          Cancelled ({cancelled.length})
        </TabsTrigger>
      </TabsList>
```

with:

```tsx
        <TabsTrigger value="cancelled">
          Cancelled ({cancelled.length})
        </TabsTrigger>
        <TabsTrigger value="no-show">
          No-show ({noShow.length})
        </TabsTrigger>
      </TabsList>
```

Then insert the matching `<TabsContent>` block AFTER the existing "Cancelled" `<TabsContent>` (after line 79 of the original layout, before the closing `</Tabs>`). Replace the closing `</Tabs>` block (last `</TabsContent>` plus `</Tabs>`) with the new "No-show" content + the unchanged closing tags. Specifically, find:

```tsx
        <TabsContent value="cancelled" className="mt-4">
          {cancelled.length === 0 ? (
            <Empty>
              <EmptyTitle>No cancelled bookings</EmptyTitle>
              <EmptyDescription>
                Any cancelled or refunded bookings will appear here.
              </EmptyDescription>
            </Empty>
          ) : (
            <div className="space-y-4">
              {cancelled.map((booking) => {
                return <BookingCard key={booking.uuid} booking={booking} />;
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
```

Replace the cancelled `<TabsContent>`'s empty-state description (line 70-72) — drop "or refunded" since REFUNDED no longer lives here:

```tsx
<EmptyDescription>
  Any cancelled or refunded bookings will appear here.
</EmptyDescription>
```

with:

```tsx
<EmptyDescription>Any cancelled bookings will appear here.</EmptyDescription>
```

Then add the No-show `<TabsContent>` immediately after the cancelled `</TabsContent>` and before the closing `</Tabs>`:

```tsx
        <TabsContent value="no-show" className="mt-4">
          {noShow.length === 0 ? (
            <Empty>
              <EmptyTitle>No no-show bookings</EmptyTitle>
              <EmptyDescription>
                Bookings you didn&apos;t check in for will appear here.
              </EmptyDescription>
            </Empty>
          ) : (
            <div className="space-y-4">
              {noShow.map((booking) => {
                return <BookingCard key={booking.uuid} booking={booking} />;
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
```

- [ ] **Step 4: Run TypeScript check**

Run: `npx tsc --noEmit`
Expected: PASS. The page now matches the DTO shape; `BookingsClient` still receives its `allBookings` prop with the renamed local variable.

- [ ] **Step 5: Run lint**

Run: `npm run lint 2>&1 | grep "customer/bookings/page.tsx"`
Expected: empty output. Braces are present, the new `<TabsContent>` mirrors the cancelled block's structure.

- [ ] **Step 6: Commit**

```bash
git add app/\(protected\)/customer/bookings/page.tsx
git commit -m "feat(customer): rename Past->Completed tab, add No-show tab"
```

---

## Self-Review

**1. Spec coverage:**

- User request — "add tab" (No-show): covered by Task 2 Step 3.
- User request — "rename past to completed": covered by Task 2 Step 2 (tab value + label + content) and Task 1 Step 1 (DTO key) + Task 1 Step 2 (local variable).
- User request — "we dont have any refund": covered by Task 1 Step 2 (drop REFUNDED branch from bucketing) + Task 2 Step 3 (update empty-state copy).
- User request — "add no show" bucket at the DTO: covered by Task 1 Step 1 (`noShow: CustomerBookingDTO[]`) + Task 1 Step 2 (NO_SHOW branch).

No spec gaps.

**2. Placeholder scan:** No "TBD", "TODO", "implement later", "similar to Task N". Every code block is the final code with the exact strings to match in `Edit`.

**3. Type consistency:**

- `CustomerBookingsByGroupDTO` defined in Task 1 Step 1 with keys `{ upcoming, completed, cancelled, noShow }`. Task 2 Step 1 destructures exactly those names. ✓
- `findCustomerBookings` returns `{ upcoming, completed, cancelled, noShow }` in Task 1 Step 2. ✓
- `BookingStatus.NO_SHOW` referenced in Task 1 Step 2 — same constant the existing branches use for `CONFIRMED` / `COMPLETED` / `CANCELLED` in the same loop. ✓
- `<TabsTrigger value="no-show">` matches `<TabsContent value="no-show">` in Task 2 Step 3. ✓
- `<BookingsClient allBookings={completed} />` — the renamed local variable, prop name unchanged (the client filters internally, see `bookings-client.tsx:36-38`). ✓

No issues found.
