# Cashier Bookings Tab — Refresh Button Visibility + Check-in Tooltip

## Goal

Two small UI polish changes on `/cashier/bookings`:

1. **Move the Refresh button** from the page heading to the row next to the tab triggers (Online / Today's / Upcoming) so cashiers can actually find it.
2. **Add a visible tooltip** on the disabled Check-in button explaining why it is disabled (before-start vs after-end vs pending).

## Context

The cashier Today-tab flow was just shipped across several commits:

- `40e3f85` — `sweepExpiredBookingsToNoShow` runs on every fetch
- `32253f0` — `TimeLeftCell` only shows countdown for `CHECKED_IN`
- `595b77a` — added a Refresh button (next to the page heading)
- `521e876` — fixed a Prisma `DateTime` validation error in the sweep helper

Manual cashier-side testing exposed two UX gaps:

- The Refresh button is hard to spot in the heading area. The cashier could not find it without being told.
- The Check-in button has a native `title` HTML tooltip (browser-default slow tooltip), but on hover it's not visually obvious why the button is greyed out. The cashier asked for a clear UI tooltip.

Out of scope: the user's third statement in the original message — *"why there is still no show"* — was a clarification question, not a behavior change request. Past-dated bookings correctly display a `No Show` badge after the sweep (intentional — it's how the cashier sees who never showed today). The `StatusBadge` for `BookingStatus.NO_SHOW` at `bookings-tabs-client.tsx:33-48` already renders as `<Badge variant="destructive">No Show</Badge>` and stays as-is.

## Approach

### 1. Refresh button placement

Move the button out of the heading area and into a flex row with `<TabsList>`, on the right side. Wire it in a shadcn `Tooltip` so the cashier sees what it does on hover.

**File:** `app/(protected)/cashier/bookings/_components/bookings-tabs-client.tsx`

Layout target:

```
+--------------------------------------------------+
| Bookings                                         |
| Monitor arrivals and on-site status               |
|                                                  |
| [Today's] [Upcoming] [Online]    [🔄 Refresh]   |
+--------------------------------------------------+
| (table)                                          |
+--------------------------------------------------+
```

- Use `<TooltipProvider>` already mounted globally in `app/layout.tsx` — don't add another provider.
- Use shadcn Tooltip with `TooltipTrigger render={<Button .../>}` pattern. Match the convention used in `app/(protected)/cashier/pos/_components/time-slot-picker.tsx` (button rendered as the trigger element via the `render` prop).
- Tooltip text: **"Reload data and auto-mark expired bookings"**
- Keep `isRefreshing` state, `handleRefresh`, `RefreshCwIcon` with `animate-spin` while pending, `aria-label="Refresh bookings data"`.
- Revert the heading area to plain `<h1>` + subtitle (drop the wrapping `flex justify-between`).

### 2. Check-in button tooltip

Wrap the existing `<Button>` (which already has the `disabled` and `reason` logic) with a shadcn `Tooltip`. Show the existing `reason` text only when `reason !== null`.

**File:** `app/(protected)/cashier/bookings/_components/check-in-button.tsx`

Existing logic (untouched):

```ts
const beforeStart = now < new Date(startAt).getTime();
const afterEnd = now >= new Date(endAt).getTime();
const reason = beforeStart
  ? 'Check-in opens at the booked start time'
  : afterEnd
    ? 'Booking has ended'
    : null;
```

Tooltip text:

| State | Tooltip | Notes |
| --- | --- | --- |
| Active booking window | none | button enabled, no need |
| `beforeStart` | "Check-in opens at the booked start time" | |
| `afterEnd` | "Booking has ended" | |
| Pending (transition) | none | transient, no need to explain |

Keep the native `title={reason ?? undefined}` + `aria-label` as fallback so screen readers and non-JS clients still get the message.

**Implementation outline:**

```tsx
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

// inside CheckInButton:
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
            aria-label={reason ? `Check-in disabled: ${reason}` : 'Check in customer'}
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

### Files Modified

- `app/(protected)/cashier/bookings/_components/bookings-tabs-client.tsx`
- `app/(protected)/cashier/bookings/_components/check-in-button.tsx`

### Files Read-only (referenced)

- `components/ui/tooltip.tsx` — shadcn Tooltip wrapper around `@base-ui/react/tooltip`
- `app/layout.tsx` — global `TooltipProvider` already wraps the tree
- `app/(protected)/cashier/pos/_components/time-slot-picker.tsx` — working example of the `TooltipTrigger render={<Button/>}` pattern

## Verification

1. `npx tsc --noEmit && npm run lint` — both green.
2. `npm run dev -- -p 3000` as a background task.
3. Sign in as `cashier@example.com / Cashier123!`.
4. Visit `/cashier/bookings?tab=today`.
5. **Refresh button** — confirm it is visible to the right of the `Today's / Upcoming / Online` tab triggers, NOT in the page heading.
6. Hover the Refresh button — tooltip **"Reload data and auto-mark expired bookings"** appears (shadcn-styled popup, not the native browser tooltip).
7. Click Refresh — spinner appears, page re-renders, button returns to default label.
8. **Check-in tooltip** — find a CONFIRMED booking with start time in the future. Its Check-in button is disabled. Hover it — tooltip **"Check-in opens at the booked start time"** appears.
9. To verify the after-end branch: temporarily set a booking's status to `CHECKED_IN` with end time in the past via mcp__mysql (the sweep will convert it to `NO_SHOW` on the next render, so this is a transient check). Hover the disabled Check-in button — tooltip **"Booking has ended"** appears.
10. Confirm the rest of the page (sweep, refresh, today's table) still works as it did before this change.

## Out of Scope

- "why there is still no show" — the cashier's display of NO_SHOW badges on past-dated bookings is correct (it's the post-sweep status). No UI change requested.
- A way to undo / reverse a sweep. Not requested.
- Hiding NO_SHOW rows from the Today tab. Not requested.
