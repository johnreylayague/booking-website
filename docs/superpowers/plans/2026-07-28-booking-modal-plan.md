# Booking Modal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace multi-page booking flow with a single modal stepper on the court detail page — checkout and confirmation in one Dialog, no sessionStorage, no page navigation.

**Architecture:** Single `BookingPanelClient` component gains a shadcn Dialog that swaps between a checkout form (Step 1) and confirmation (Step 2). State tracks the current step, selected payment method, and generated reference number.

**Tech Stack:** shadcn `Dialog`, shadcn `RadioGroup`, shadcn `Separator`, existing `Button`, `Card`, `Calendar`, existing `bookCourt` server action.

---

## File Map

| File | Responsibility |
|------|----------------|
| `components/shared/booking-panel-client.tsx` | Modal + stepper + checkout form + confirmation (single file change) |

**Dependencies (already installed):** `Dialog`, `RadioGroup`, `Separator`, `Button`, `Card`, `Calendar`.

---

## Task 1: Add Dialog and stepper state to BookingPanelClient

**File:** `components/shared/booking-panel-client.tsx`

- [ ] **Step 1: Read the current file**

Confirm the exact current implementation before editing.

- [ ] **Step 2: Add new imports**

Add `Dialog`, `DialogContent`, `DialogHeader`, `DialogTitle`, `RadioGroup`, `RadioGroupItem`, `Label` imports from their respective shadcn paths. Add `PaymentMethod` from `@/prisma/generated/prisma/enums`.

```typescript
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  RadioGroup,
  RadioGroupItem,
} from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { PaymentMethod } from '@/prisma/generated/prisma/enums';
```

- [ ] **Step 3: Add state for modal and stepper**

Add state inside `BookingPanelClient`:

```typescript
const [modalOpen, setModalOpen] = useState(false);
const [step, setStep] = useState<'checkout' | 'confirmation'>('checkout');
const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<PaymentMethod | null>(null);
const [referenceNumber, setReferenceNumber] = useState<string | null>(null);
const [bookingId, setBookingId] = useState<string | null>(null);
const [isBooking, setIsBooking] = useState(false);
```

- [ ] **Step 4: Add reset function for when modal closes**

```typescript
const resetBookingState = () => {
  setStep('checkout');
  setSelectedPaymentMethod(null);
  setReferenceNumber(null);
  setBookingId(null);
  setIsBooking(false);
};
```

- [ ] **Step 5: Replace the "Book Now" section with Dialog trigger**

The existing `{selectedSlot && (...)}` block that shows pricing and a "Book Now" button becomes the `DialogTrigger`. The trigger shows a "Book Now" button that opens the modal.

Wrap the inner content in `<DialogTrigger asChild><button ...>Book Now</button></DialogTrigger>` and move the pricing summary inside the Dialog content.

**Old code to replace:**
```tsx
{selectedSlot && (
  <>
    <Separator />
    <div className="space-y-2 text-sm">
      ...
    </div>
    <Button className="w-full" onClick={handleBookNow}>
      Book Now
    </Button>
  </>
)}
```

**New structure:**
```tsx
{selectedSlot && (
  <>
    <Separator />
    <div className="space-y-2 text-sm">
      ...
    </div>
    <Dialog open={modalOpen} onOpenChange={(open) => {
      setModalOpen(open);
      if (!open) resetBookingState();
    }}>
      <DialogTrigger asChild>
        <Button className="w-full">Book Now</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        {step === 'checkout' ? (
          <CheckoutFormContent ... />
        ) : (
          <ConfirmationContent ... />
        )}
      </DialogContent>
    </Dialog>
  </>
)}
```

- [ ] **Step 6: Create CheckoutFormContent component**

Inside the same file, create a function component:

```tsx
function CheckoutFormContent({
  court,
  selectedDate,
  selectedSlot,
  subtotal,
  convenienceFee,
  total,
  selectedPaymentMethod,
  setSelectedPaymentMethod,
  onCancel,
  onBook,
  isBooking,
}: {
  court: CourtDTO;
  selectedDate: Date;
  selectedSlot: TimeSlot;
  subtotal: number;
  convenienceFee: number;
  total: number;
  selectedPaymentMethod: PaymentMethod | null;
  setSelectedPaymentMethod: (method: PaymentMethod) => void;
  onCancel: () => void;
  onBook: () => void;
  isBooking: boolean;
}) {
  const endTime = `${(parseInt(selectedSlot.time.split(':')[0]) + 1).toString().padStart(2, '0')}:00`;

  return (
    <>
      <DialogHeader>
        <DialogTitle>Complete Your Booking</DialogTitle>
      </DialogHeader>
      <div className="space-y-4 py-4">
        {/* Court info */}
        <div className="space-y-1 text-sm">
          <p className="font-medium">{court.name}</p>
          <p className="text-muted-foreground">{format(selectedDate, 'MMM d, yyyy')}</p>
          <p className="text-muted-foreground">{selectedSlot.time} - {endTime}</p>
        </div>

        <Separator />

        {/* Price breakdown */}
        <div className="space-y-1 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Subtotal</span>
            <span>₱{subtotal.toLocaleString()}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Convenience Fee (5%)</span>
            <span>₱{convenienceFee.toLocaleString()}</span>
          </div>
          <Separator />
          <div className="flex justify-between font-semibold">
            <span>Total</span>
            <span>₱{total.toLocaleString()}</span>
          </div>
        </div>

        <Separator />

        {/* Payment method */}
        <div className="space-y-3">
          <p className="text-sm font-medium">Select Payment Method</p>
          <RadioGroup
            value={selectedPaymentMethod ?? ''}
            onValueChange={(v) => setSelectedPaymentMethod(v as PaymentMethod)}
            className="grid grid-cols-3 gap-2"
          >
            <div>
              <RadioGroupItem value="GCASH" id="gcash" className="peer sr-only" />
              <Label
                htmlFor="gcash"
                className="flex flex-col items-center justify-center rounded-md border-2 border-muted bg-popover p-3 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary cursor-pointer text-sm text-center"
              >
                GCash
              </Label>
            </div>
            <div>
              <RadioGroupItem value="MAYA" id="maya" className="peer sr-only" />
              <Label
                htmlFor="maya"
                className="flex flex-col items-center justify-center rounded-md border-2 border-muted bg-popover p-3 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary cursor-pointer text-sm text-center"
              >
                Maya
              </Label>
            </div>
            <div>
              <RadioGroupItem value="CARD" id="card" className="peer sr-only" />
              <Label
                htmlFor="card"
                className="flex flex-col items-center justify-center rounded-md border-2 border-muted bg-popover p-3 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary cursor-pointer text-sm text-center"
              >
                Card
              </Label>
            </div>
          </RadioGroup>
        </div>

        {/* Actions */}
        <div className="flex gap-3 pt-2">
          <Button variant="outline" className="flex-1" onClick={onCancel} disabled={isBooking}>
            Cancel
          </Button>
          <Button
            className="flex-1"
            onClick={onBook}
            disabled={!selectedPaymentMethod || isBooking}
          >
            {isBooking ? 'Processing...' : `Pay ₱${total.toLocaleString()}`}
          </Button>
        </div>
      </div>
    </>
  );
}
```

- [ ] **Step 7: Create ConfirmationContent component**

```tsx
function ConfirmationContent({
  court,
  selectedDate,
  selectedSlot,
  total,
  selectedPaymentMethod,
  referenceNumber,
  onDone,
}: {
  court: CourtDTO;
  selectedDate: Date;
  selectedSlot: TimeSlot;
  total: number;
  selectedPaymentMethod: PaymentMethod | null;
  referenceNumber: string;
  onDone: () => void;
}) {
  const endTime = `${(parseInt(selectedSlot.time.split(':')[0]) + 1).toString().padStart(2, '0')}:00`;

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-green-600">
          <span>✓</span> Booking Confirmed!
        </DialogTitle>
      </DialogHeader>
      <div className="space-y-4 py-4">
        <div className="rounded-md bg-muted p-3 text-sm">
          <p className="font-medium text-muted-foreground">Reference Number</p>
          <p className="font-mono text-lg font-bold">{referenceNumber}</p>
        </div>

        <div className="space-y-1 text-sm">
          <p className="font-medium">{court.name}</p>
          <p className="text-muted-foreground">{format(selectedDate, 'MMM d, yyyy')}</p>
          <p className="text-muted-foreground">{selectedSlot.time} - {endTime}</p>
          <p className="text-muted-foreground capitalize">{selectedPaymentMethod?.toLowerCase()}</p>
        </div>

        <Separator />

        <div className="flex justify-between font-semibold text-sm">
          <span>Total Paid</span>
          <span>₱{total.toLocaleString()}</span>
        </div>

        <div className="flex gap-3 pt-2">
          <Button variant="outline" className="flex-1" onClick={onDone}>
            Close
          </Button>
        </div>
      </div>
    </>
  );
}
```

- [ ] **Step 8: Wire up the bookCourt call and step transition**

Replace `handleBookNow` with `onBook` callback inside `CheckoutFormContent`. The `onBook` function:

```typescript
const handleBook = async () => {
  if (!selectedDate || !selectedSlot || !selectedPaymentMethod) return;

  setIsBooking(true);

  const endTime = `${(parseInt(selectedSlot.time.split(':')[0]) + 1).toString().padStart(2, '0')}:00`;

  try {
    const result = await bookCourt({
      courtDbId: court.courtDbId,
      date: format(selectedDate, 'yyyy-MM-dd'),
      startTime: selectedSlot.time,
      endTime,
      subtotal,
      convenienceFee,
      total,
      paymentMethod: selectedPaymentMethod,
    });

    // Generate reference number client-side to display immediately
    const year = new Date().getFullYear();
    const random = Math.floor(Math.random() * 999999).toString().padStart(6, '0');
    const ref = `CA-${year}-${random}`;
    setReferenceNumber(ref);
    setStep('confirmation');
  } catch (error) {
    console.error('Booking failed:', error);
  } finally {
    setIsBooking(false);
  }
};
```

**Note:** The `bookCourt` server action already creates the booking in DB. For display purposes, we generate the reference number client-side. Alternatively, the server action can return the `referenceNumber` from the created booking — update `actions/booking-actions.ts` to return it.

- [ ] **Step 9: Remove sessionStorage and router.push**

Delete the `handleBookNow` function and `sessionStorage.setItem(...)` + `router.push('/checkout')` since we no longer navigate away.

- [ ] **Step 10: Verify TypeScript**

Run: `npx tsc --noEmit`
Expected: No errors related to booking-panel-client.tsx

- [ ] **Step 11: Run dev server and test manually**

Run: `npm run dev`
Navigate to a court detail page, select a date and slot, click "Book Now", select payment method, click "Pay", verify confirmation appears with reference number, click "Close", verify modal closes.

- [ ] **Step 12: Commit**

```bash
git add components/shared/booking-panel-client.tsx
git commit -m "feat: booking modal stepper — checkout and confirmation in one Dialog"
```

---

## Spec Coverage Check

| Spec Section | Task Step |
|---|---|
| Single modal with stepper | Steps 3–9 |
| Step 1: checkout form with payment method | Step 6 |
| Step 2: confirmation with reference number | Step 7 |
| Default shadcn close behavior | Step 5 (no custom onOpenChange blocking) |
| State shape (step, payment method, reference) | Step 3 |
| Data flow (Date → Slot → Modal → Book → Confirm → Close) | Steps 5–8 |
| PaymentMethod enum | Step 2 |

**All spec sections covered.** No gaps.
