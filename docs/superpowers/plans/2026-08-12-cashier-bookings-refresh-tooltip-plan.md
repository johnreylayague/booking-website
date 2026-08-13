# Cashier Bookings Refresh Visibility + Check-in Tooltip — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the Refresh button next to the tab triggers and add a shadcn Tooltip on the disabled Check-in button explaining why it is disabled. One commit covers both files.

**Architecture:** Pure presentational change. The Refresh button's `handleRefresh`/`isRefreshing` state and the Check-in button's `reason` logic already exist — only wrap / relocate them in shadcn `Tooltip` and `<TabsList>` sibling rows. No server code touched.

**Tech Stack:** Next.js 16 App Router, shadcn/ui (base-ui tooltip), lucide-react.

## Global Constraints

- Project root: `D:\Github\booking-website\.claude\worktrees\20-auth-add-user-type-admincustomer-role`
- Branch: `20-auth-add-user-type-admincustomer-role`
- Spec: `docs/superpowers/specs/2026-08-12-cashier-bookings-refresh-tooltip-design.md`
- Tooltip primitive: `components/ui/tooltip.tsx` — exports `Tooltip, TooltipTrigger, TooltipContent, TooltipProvider`. A global `<TooltipProvider>` is already mounted in `app/layout.tsx`, so child usages do NOT need their own `TooltipProvider`. **Exception:** the cashier time-slot picker wraps each tip in its own `TooltipProvider`. Both patterns are valid; this plan mirrors `pos/_components/time-slot-picker.tsx`'s local-provider pattern because the trigger is inside a per-row table cell — keeping providers local keeps the markup self-contained and avoids depending on whichever ancestor is mounted.
- Refresh button behavior (state, handler, animated icon) is already correct at `bookings-tabs-client.tsx:106-115`. Do not change the click handler — only relocate the button JSX.
- Existing Check-in reason strings (`'Check-in opens at the booked start time'`, `'Booking has ended'`) — reuse verbatim as tooltip text.
- No new test files. UI visual fixes are verified manually in the dev server (per spec §Verification). tsc + lint are the only automated gates.
- Conventional commit with `Co-Authored-By: Claude <noreply@anthropic.com>` trailer.

---

## Task 1: Move the Refresh button next to the tabs and add its tooltip

**Files:**
- Modify: `app/(protected)/cashier/bookings/_components/bookings-tabs-client.tsx`

**Interfaces:**
- Consumes: existing `handleRefresh`, `isRefreshing`, `RefreshCwIcon` from same file
- Produces: a `<TooltipProvider><Tooltip><TooltipTrigger render={...Button}/>...</Tooltip></TooltipProvider>` block placed in a flex row alongside `<TabsList>` so the button is visually adjacent to the tab triggers

- [ ] **Step 1: Add the Tooltip import**

In `bookings-tabs-client.tsx`, alongside the other shadcn imports near the top, add:

```ts
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
```

- [ ] **Step 2: Replace the heading block and the `<Tabs>` so they sit in a flex row**

Replace lines 126-162 of the JSX (the `<div className="space-y-6">` body up through `<TabsList>` and its closing `</Tabs>`) with the layout below. Keep the imports and `switchTab`/`handleRefresh` functions untouched.

```tsx
return (
  <div className="space-y-6">
    <div>
      <h1 className="text-2xl font-bold">Bookings</h1>
      <p className="text-muted-foreground">
        Monitor arrivals and on-site status
      </p>
    </div>

    <div className="flex items-center justify-between gap-4">
      <Tabs
        value={activeTab}
        onValueChange={(v) => switchTab(v as Tab)}
      >
        <TabsList>
          {(Object.keys(TAB_LABELS) as Tab[]).map((tab) => (
            <TabsTrigger key={tab} value={tab}>
              {TAB_LABELS[tab]}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="outline"
                size="sm"
                onClick={handleRefresh}
                disabled={isRefreshing}
                aria-label="Refresh bookings data"
              >
                <RefreshCwIcon
                  className={`size-3.5 mr-1 ${isRefreshing ? 'animate-spin' : ''}`}
                />
                {isRefreshing ? 'Refreshing…' : 'Refresh'}
              </Button>
            }
          />
          <TooltipContent>
            <p>Reload data and auto-mark expired bookings</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>

    <div className="border rounded-md">
      {/* Table — unchanged */}
```

Note: the closing `<div className="border rounded-md">` and below stay identical to the existing file (lines 164-194). The opening `</div>` for `space-y-6` at the bottom of the file stays where it is.

The original header block looked like this (lines 117-122) before being moved into the flex row at line 116:

```tsx
<div className="flex items-start justify-between gap-4">
  <div>
    <h1 ...>Bookings</h1>
    <p ...>Monitor arrivals and on-site status</p>
  </div>
  <Button ... Refresh ...>
    ...
  </Button>
</div>
```

Replace it with the plain version (no flex):

```tsx
<div>
  <h1 className="text-2xl font-bold">Bookings</h1>
  <p className="text-muted-foreground">
    Monitor arrivals and on-site status
  </p>
</div>
```

- [ ] **Step 3: Type-check**

Run: `npx tsc --noEmit`
Expected: exit 0.

- [ ] **Step 4: Commit (do NOT commit yet — wait for Task 2 so both changes ship together)**

Leave the change working-tree-only. Task 2 will stack on the same commit.

---

## Task 2: Wrap the Check-in button in a Tooltip showing the disabled reason

**Files:**
- Modify: `app/(protected)/cashier/bookings/_components/check-in-button.tsx`

**Interfaces:**
- Consumes: existing `beforeStart`, `afterEnd`, `reason` derivations (lines 22-29 of current file)
- Produces: a `<TooltipProvider><Tooltip><TooltipTrigger render={<Button/>}/>...</Tooltip></TooltipProvider>` that renders the existing `<Button>` as the trigger and shows the existing `reason` text only when `reason !== null`

- [ ] **Step 1: Add the Tooltip import**

In `check-in-button.tsx`, after the `Button` import, add:

```ts
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
```

- [ ] **Step 2: Wrap the existing `<Button>` return value with the Tooltip structure**

Replace the current `return (` block at the bottom of the file (the `<Button size="sm" ...>...Check-in</Button>` return) with:

```tsx
return (
  <TooltipProvider>
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="sm"
            onClick={onClick}
            disabled={disabled}
            title={reason ?? undefined}
            aria-label={
              reason ? `Check-in disabled: ${reason}` : 'Check in customer'
            }
          >
            <LogInIcon className="size-3.5 mr-1" />
            Check-in
          </Button>
        }
      />
      {reason && (
        <TooltipContent>
          <p>{reason}</p>
        </TooltipContent>
      )}
    </Tooltip>
  </TooltipProvider>
);
```

Keep all the existing logic above this return (`pending`, `startTransition`, `now`, `beforeStart`, `afterEnd`, `disabled`, `reason`, `onClick`) untouched.

- [ ] **Step 3: Type-check + lint**

Run: `npx tsc --noEmit && npm run lint`
Expected: exit 0.

- [ ] **Step 4: Commit both Task 1 and Task 2 changes together**

```bash
git add 'app/(protected)/cashier/bookings/_components/bookings-tabs-client.tsx' 'app/(protected)/cashier/bookings/_components/check-in-button.tsx'
git commit -m "feat(cashier): show refresh button next to tabs; tooltip on disabled check-in

Move the Refresh button from the page heading into the row next to the
TabsList so cashiers can spot it. Wrap it in a shadcn Tooltip. Add a
shadcn Tooltip to the disabled Check-in button explaining why the
button is disabled (before-start vs after-end). The shadcn Tooltip is
wired in the same way as the cashier POS time-slot picker.

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 3: Manual browser verification

**Files:** Read-only.

- [ ] **Step 1: Start the dev server**

Run in the background: `npm run dev -- -p 3000`

- [ ] **Step 2: Verify the Refresh button placement**

1. Sign in as `cashier@example.com / Cashier123!`.
2. Visit `http://localhost:3000/cashier/bookings?tab=today`.
3. Confirm the Refresh button is visible to the right of `Today's / Upcoming / Online` (in the same horizontal row as the tab triggers), **not** in the page heading area.

- [ ] **Step 3: Verify the Refresh button tooltip**

Hover the Refresh button. Confirm the shadcn-styled popup **"Reload data and auto-mark expired bookings"** appears (not the slow native browser tooltip). Click it — spinner visible briefly, table re-renders.

- [ ] **Step 4: Verify the Check-in tooltip (before-start branch)**

1. Find a CONFIRMED row whose `startTime` is later today (visible on the Today tab as a future-hour booking).
2. Hover its disabled Check-in button.
3. Confirm the tooltip **"Check-in opens at the booked start time"** appears.

- [ ] **Step 5: Verify the Check-in tooltip (after-end branch)**

The after-end branch is transient (the sweep converts it to NO_SHOW on the next render). To force-test:

1. Via mcp__mysql, update an arbitrary CHECKED_IN booking: set its endTime to 5 minutes ago and confirm date==today.
2. Within ~one page render, hover its disabled Check-in button.
3. Confirm the tooltip **"Booking has ended"** appears.
4. Restore the row afterward (no DB commit needed for the test).

- [ ] **Step 6: No commit**

Verification only.

---

## Verification (end-to-end)

After Task 2 commits:

1. `npx tsc --noEmit && npm run lint` — clean
2. `npm run dev` + manual checks per Task 3 — Refresh button visible next to tabs with hover tooltip; Check-in button shows reason-specific tooltip

## Critical Files for Implementation

- `app/(protected)/cashier/bookings/_components/bookings-tabs-client.tsx` — Task 1
- `app/(protected)/cashier/bookings/_components/check-in-button.tsx` — Task 2

## Reusable utilities referenced

- shadcn `Tooltip`/`TooltipTrigger`/`TooltipContent`/`TooltipProvider` from `@/components/ui/tooltip` — already used in `app/(protected)/cashier/pos/_components/time-slot-picker.tsx`
- `RefreshCwIcon` from `lucide-react` — already imported in `bookings-tabs-client.tsx`
- `LogInIcon` from `lucide-react` — already imported in `check-in-button.tsx`
- `BookingStatus` enum from `@/prisma/generated/prisma/enums` — already imported where needed
