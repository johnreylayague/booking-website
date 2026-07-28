# Booking Modal Implementation

## Overview

Refactor the booking panel to use an inline modal stepper instead of multi-page navigation. Checkout and confirmation happen in a single modal on the court detail page — no sessionStorage, no page navigation.

## Design

### Component Architecture

```
BookingPanelClient
└─ Dialog (shadcn Dialog)
    ├─ Step 1: CheckoutForm
    │   ├─ Booking summary (court, date, time, price)
    │   ├─ Payment method selection (GCash, Maya, Card)
    │   ├─ Total breakdown
    │   └─ Actions: Cancel, Pay Now
    └─ Step 2: Confirmation
        ├─ Success indicator + reference number
        ├─ Booking details recap
        └─ Actions: View Bookings, Close
```

### Modal Behavior

- **Library:** shadcn `Dialog`
- **Close behavior:** Default shadcn (X button, click outside, Escape key)
- **Transition:** Content swaps between Step 1 and Step 2 within the same modal
- **No navigation:** Everything stays on the court detail page

### Step 1: Checkout Form

```
┌─────────────────────────────────┐
│  Complete Your Booking          │
├─────────────────────────────────┤
│  🏟️ Tennis Court 1              │
│  📅 Jul 28, 2026               │
│  🕐 2:00 PM - 3:00 PM          │
│  ─────────────────────────────  │
│  Subtotal:        ₱500.00       │
│  Convenience Fee: ₱25.00       │
│  ─────────────────────────────  │
│  Total:           ₱525.00       │
│                                 │
│  Select Payment Method:         │
│  ┌─────┐ ┌─────┐ ┌─────┐      │
│  │GCash│ │Maya │ │Card │      │
│  └─────┘ └─────┘ └─────┘      │
│                                 │
│  [Cancel]          [Pay Now ₱525]│
└─────────────────────────────────┘
```

**Payment method cards:** Radio group with visual icons. No selection = Pay Now button disabled.

### Step 2: Confirmation

```
┌─────────────────────────────────┐
│  ✓ Booking Confirmed!           │
├─────────────────────────────────┤
│  Reference: CA-2026-834721     │
│                                 │
│  🏟️ Tennis Court 1            │
│  📅 Jul 28, 2026               │
│  🕐 2:00 PM - 3:00 PM          │
│  💳 GCash                      │
│  ─────────────────────────────  │
│  Total Paid:      ₱525.00       │
│                                 │
│  [View Bookings]        [Close] │
└─────────────────────────────────┘
```

**Reference number generation:** `CA-${year}-${6-digit-random}` (existing pattern in booking-actions.ts)

### Data Flow

```
Date Select → fetchAvailableSlots() → Show slots
Slot Select → Enable "Book Now" button
Book Now Click → Open Dialog (Step 1)
Payment Select → Enable "Pay Now" button
Pay Now Click → createBooking() → Switch to Step 2
Close/Done → Close Dialog, reset state, refresh slots
```

### State Shape

```typescript
interface BookingState {
  step: 'checkout' | 'confirmation';
  selectedDate: Date | undefined;
  selectedSlot: TimeSlot | null;
  selectedPaymentMethod: PaymentMethod | null;
  referenceNumber: string | null;
}
```

---

## Files

| File | Change |
|------|--------|
| `components/shared/booking-panel-client.tsx` | Add Dialog, stepper state, checkout form, confirmation view |

---

## Out of Scope

- Real payment gateway integration
- Multi-hour bookings
- Date pre-loading (calendar availability indicators)
- Guest checkout

---

## Implementation Notes

- Use `Dialog` and `DialogContent` from `@/components/ui/dialog`
- Use `RadioGroup` / `RadioGroupItem` from `@/components/ui/radio-group` for payment method
- Use `Button` with loading state during `createBooking()` call
- Payment method enum: `PaymentMethod` from `@/prisma/generated/prisma/enums`
- On successful booking, call `revalidatePath('/bookings')` to refresh booking list
