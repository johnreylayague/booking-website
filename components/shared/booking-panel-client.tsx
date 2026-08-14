'use client';

import { useRef, useState } from 'react';
import { useForm, FormProvider } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { Court } from '@/lib/types';

// BookingPanelClient requires courtDbId (used for slot fetching + booking).
// The Court type allows it to be optional for mock-data compatibility.
interface CourtWithDbId extends Court {
  courtDbId: number;
}
import { getAvailableSlots, bookCourt } from '@/actions/booking-actions';
import { TimeSlot } from '@/lib/types';
import {
  bookingFormSchema,
  type BookingFormData,
  type BookingFieldErrorEntries,
} from '@/lib/schemas/booking-schema';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Calendar } from '@/components/ui/calendar';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { format } from 'date-fns';
import { formatPeso } from '@/lib/utils/date-format';
import { enUS } from 'date-fns/locale';
import { getYmdPht } from '@/lib/operating-hours';
import {
  Dialog,
  DialogContent,
} from '@/components/ui/dialog';
import { CONVENIENCE_FEE_RATE } from '@/constants/booking';
import { showErrorToast, showFormError } from '@/lib/utils/toast-utils';
import { authClient } from '@/lib/auth-client';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useRouter } from 'next/navigation';
import { CheckoutFormContent } from './booking-checkout-form';
import { BookingConfirmation } from './booking-confirmation';
import { getEndTime } from '@/lib/utils/time-utils';

export function BookingPanelClient({ court }: { court: CourtWithDbId }) {
  // ── Local state ──────────────────────────────────────────────────────────
  const [modalOpen, setModalOpen] = useState(false);
  const [step, setStep] = useState<'checkout' | 'confirmation'>('checkout');
  const [referenceNumber, setReferenceNumber] = useState<string | null>(null);
  const [loginRequiredOpen, setLoginRequiredOpen] = useState(false);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [selectedSlots, setSelectedSlots] = useState<TimeSlot[]>([]);

  // ── Refs ─────────────────────────────────────────────────────────────────
  const idempotencyKeyRef = useRef<string>(crypto.randomUUID());

  // ── React Hooks ───────────────────────────────────────────────────────────
  const router = useRouter();
  const { data: session, isPending: isSessionPending } = authClient.useSession();

  const methods = useForm<BookingFormData>({
    resolver: zodResolver(bookingFormSchema),
    defaultValues: {
      date: undefined,
      slot: undefined,
      paymentMethod: undefined,
    },
  });

  const {
    watch,
    setValue,
    setError,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = methods;

  // ── Derived values ────────────────────────────────────────────────────────
  const selectedDate = watch('date');
  const paymentMethod = watch('paymentMethod');

  // Toggle-and-build-range slot selection (mirrors cashier time-slot-picker).
  // Click adjacent slots to extend the range; non-adjacent clicks reset.
  const selectedSlotTimes = new Set(selectedSlots.map((s) => s.time));

  // Build startTime/endTime/duration from the selected range. Empty
  // selection → empty string sent to the action (server rejects).
  const selectedSorted = [...selectedSlots].sort((a, b) =>
    a.time.localeCompare(b.time),
  );
  const selectedStartTime = selectedSorted[0]?.time ?? '';
  const selectedEndTime =
    selectedSorted.length > 0
      ? (() => {
          const last = selectedSorted[selectedSorted.length - 1].time;
          const [h] = last.split(':').map(Number);
          return `${String(h + 1).padStart(2, '0')}:00`;
        })()
      : '';
  const selectedDuration = selectedSorted.length;
  const subtotal = selectedDuration * court.pricePerHour;
  const convenienceFee = Math.round(subtotal * CONVENIENCE_FEE_RATE);
  const total = subtotal + convenienceFee;

  // ── Handlers ─────────────────────────────────────────────────────────────
  const handleDateSelect = async (date: Date | undefined) => {
    setValue('date', date, { shouldValidate: true });
    setValue('slot', undefined, { shouldValidate: true });
    setSelectedSlots([]);
    if (date) {
      // Use PHT-anchored date so the slot lookup matches the cashier's
      // PHT-anchored booking creation (PHT server midnight = UTC 16:00
      // the previous day for legacy rows).
      const dateStr = getYmdPht(date);
      const generatedSlots = await getAvailableSlots(court.courtDbId, dateStr);
      setSlots(generatedSlots);
    } else {
      setSlots([]);
    }
  };

  // Mirror of cashier time-slot-picker toggleHour: click unselected slot to
  // start/extend the range (adjacent), non-adjacent click resets to one slot,
  // clicking a selected slot removes it.
  const handleSlotToggle = (slot: TimeSlot) => {
    if (!slot.available) return;

    setSelectedSlots((prev) => {
      const times = prev.map((s) => s.time);
      const isSelected = times.includes(slot.time);

      if (isSelected) {
        return prev.filter((s) => s.time !== slot.time);
      }

      if (prev.length === 0) return [slot];

      const min = Math.min(
        ...prev.map((s) => Number(s.time.split(':')[0])),
      );
      const max = Math.max(
        ...prev.map((s) => Number(s.time.split(':')[0])),
      );
      const slotHour = Number(slot.time.split(':')[0]);

      // Adjacent downward
      if (slotHour === min - 1) return [...prev, slot].sort((a, b) =>
        a.time.localeCompare(b.time),
      );
      // Adjacent upward
      if (slotHour === max + 1) return [...prev, slot].sort((a, b) =>
        a.time.localeCompare(b.time),
      );
      // Non-adjacent → reset to single slot
      return [slot];
    });
  };

  function handleCancelLoginDialog() {
    setLoginRequiredOpen(false);
  }

  function handleNavigateToLogin() {
    router.push('/auth/customer?tab=login');
  }

  const resetBookingState = () => {
    reset();
    setSlots([]);
    setSelectedSlots([]);
    setModalOpen(false);
    setStep('checkout');
    setReferenceNumber(null);
  };

  const handleBookNowClick = () => {
    if (isSessionPending) {
      showErrorToast('Please wait, still loading...');
      return;
    };
    if (session?.user) {
      setModalOpen(true);
    } else {
      setLoginRequiredOpen(true);
    }
  };

  const onSubmit = handleSubmit(async (data: BookingFormData) => {
    if (!data.date || selectedSlots.length === 0 || !data.paymentMethod) {
      if (!data.date) showErrorToast('Date is required');
      if (selectedSlots.length === 0) showErrorToast('Time slot is required');
      if (!data.paymentMethod) setError('paymentMethod', { message: 'Payment method is required', type: 'required' });
      return;
    }
    try {
      const result = await bookCourt({
        courtDbId: court.courtDbId,
        date: format(data.date!, 'yyyy-MM-dd'),
        startTime: selectedStartTime,
        endTime: selectedEndTime,
        subtotal,
        convenienceFee,
        total,
        paymentMethod: data.paymentMethod,
        idempotencyKey: idempotencyKeyRef.current,
      });

      if (result.type === 'success') {
        setReferenceNumber(result.booking.referenceNumber);
        setStep('confirmation');
        idempotencyKeyRef.current = crypto.randomUUID();
        return;
      }
      if (result.type === 'validation') {
        showFormError(result.message);
        (Object.entries(result.errors) as BookingFieldErrorEntries).forEach(
          ([field, messages]) => {
            if (messages.length === 0) return;
            const joined = messages.join(' ');
            if (field === 'paymentMethod') {
              setError('paymentMethod', { message: joined, type: 'server' });
            } else if (field === 'date') {
              showErrorToast(`Date: ${joined}`);
            } else if (field === 'slot') {
              showErrorToast(`Time slot: ${joined}`);
            } else {
              showErrorToast(joined);
            }
          }
        );
        return;
      }
      if (result.type === 'unauthorized') {
        setLoginRequiredOpen(true);
        return;
      }
      if (result.type === 'forbidden') {
        showErrorToast(result.message);
        return;
      }
      if (result.type === 'unexpected') {
        showErrorToast(result.message);
        return;
      }
    } catch (error) {
      // Last-resort — bookCourt catches auth errors and the `unexpected` branch handles unknowns.
      // Reaches here only for client-side failures (network, browser issue).
      showErrorToast(error instanceof Error ? error.message : 'Booking failed. Please try again.');
    }
  });

  const pastDate = (date: Date) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return date < today;
  };

  return (
    <Card className="sticky top-20">
      <CardHeader>
        <div className="flex items-baseline gap-1">
          <span className="font-heading text-2xl font-bold">
            ₱{formatPeso(court.pricePerHour)}
          </span>
          <span className="text-muted-foreground">/hour</span>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Calendar
          mode="single"
          selected={selectedDate}
          onSelect={handleDateSelect}
          disabled={pastDate}
          locale={enUS}
          className="w-full"
        />

        {selectedDate && slots.length > 0 && (
          <> 
            <div className="space-y-2"> 
              <h4 className="text-sm font-medium">Available Time Slots</h4>
              <div className="grid grid-cols-3 gap-2"> 
                {slots.map((slot) => {
                  return (
                    <Button
                      key={slot.time}
                      variant={
                        selectedSlotTimes.has(slot.time) ? 'default' : 'outline'
                      }
                      size="sm"
                      disabled={!slot.available}
                      className={
                        !slot.available
                          ? 'border-border/50 bg-muted/50 text-muted-foreground line-through cursor-not-allowed'
                          : ''
                      }
                      onClick={handleSlotToggle.bind(null, slot)}
                    >
                      {slot.time}
                    </Button>
                  );
                })}
              </div>
              <p className="text-xs text-muted-foreground">
                Click consecutive hours to build a booking range.
              </p>
            </div>

            {selectedSlots.length > 0 && (
              <>
                <Separator />
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Date</span>
                    <span>{format(selectedDate, 'MMM d, yyyy')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Time</span>
                    <span>
                      {selectedStartTime} - {selectedEndTime}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Duration
                    </span>
                    <span>
                      {selectedDuration} hour{selectedDuration === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span>₱{formatPeso(subtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Convenience Fee (5%)
                    </span>
                    <span>₱{formatPeso(convenienceFee)}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between font-semibold">
                    <span>Total</span>
                    <span>₱{formatPeso(total)}</span>
                  </div>
                </div>
                <Dialog
                  open={modalOpen}
                  onOpenChange={(open) => {
                    if (!open) resetBookingState();
                    setModalOpen(open);
                  }}
                >
                  <Button className="w-full" onClick={handleBookNowClick}>
                    Book Now
                  </Button>
                  <DialogContent>
                    <FormProvider {...methods}>
                      {step === 'confirmation' ? (
                        <BookingConfirmation
                          courtName={court.name}
                          courtVenue={court.venue}
                          referenceNumber={referenceNumber ?? ''}
                          selectedDate={selectedDate}
                          startTime={selectedStartTime}
                          endTime={selectedEndTime}
                          paymentMethod={paymentMethod}
                          total={total}
                          onDone={resetBookingState}
                        />
                      ) : (
                        <CheckoutFormContent
                          courtName={court.name}
                          courtVenue={court.venue}
                          selectedDate={selectedDate}
                          startTime={selectedStartTime}
                          endTime={selectedEndTime}
                          subtotal={subtotal}
                          convenienceFee={convenienceFee}
                          total={total}
                          isBooking={isSubmitting}
                          onCancel={() => setModalOpen(false)}
                          onBook={onSubmit}
                        />
                      )}
                    </FormProvider>
                  </DialogContent>
                </Dialog>
                <AlertDialog
                  open={loginRequiredOpen}
                  onOpenChange={setLoginRequiredOpen}
                >
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Login Required</AlertDialogTitle>
                      <AlertDialogDescription>
                        Please log in to book a court.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel onClick={handleCancelLoginDialog}>
                        Cancel
                      </AlertDialogCancel>
                      <AlertDialogAction onClick={handleNavigateToLogin}>
                        Log In
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </>
            )}
          </>
        )}

        {selectedDate && slots.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-4">
            No available slots for this date.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
