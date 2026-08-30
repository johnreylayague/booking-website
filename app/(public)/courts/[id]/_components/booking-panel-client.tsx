'use client';

import { useRef, useState } from 'react';
import { useForm, FormProvider } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { CourtDTO } from '@/data/court-dto';
import type { TimeSlot } from '@/services/booking-service';
import { getAvailableSlots, bookCourt } from '@/actions/booking-actions';
import {
  bookingFormSchema,
  type BookingFormData,
  type BookingFieldErrorEntries,
} from '@/app/(public)/courts/[id]/_schemas/booking-schema';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Calendar } from '@/components/ui/calendar';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { format } from 'date-fns';
import { formatPeso } from '@/utils/date-format';
import { nowPht } from '@/utils/date-format';
import { enUS } from 'date-fns/locale';
import { formatYmdPht } from '@/utils/date-format';
import { todayYmdPht } from '@/utils/date-format';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { CONVENIENCE_FEE_RATE } from '@/constants/booking';
import { showErrorToast, showFormError } from '@/utils/toast-utils';
import { ActionResult } from '@/utils/action-result';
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
import { getEndTimeFromSelection, isSlotPastPht } from '../_lib/slot-helpers';

interface CourtWithId extends CourtDTO {
  courtId: number;
}

export function BookingPanelClient({ court }: { court: CourtWithId }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [step, setStep] = useState<'checkout' | 'confirmation'>('checkout');
  const [referenceNumber, setReferenceNumber] = useState<string | null>(null);
  const [loginRequiredOpen, setLoginRequiredOpen] = useState(false);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [selectedSlots, setSelectedSlots] = useState<TimeSlot[]>([]);

  const idempotencyKeyRef = useRef<string>(crypto.randomUUID());

  const router = useRouter();
  const { data: session, isPending: isSessionPending } =
    authClient.useSession();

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
    resetField,
    handleSubmit,
    reset,
    formState: { isSubmitting, errors },
  } = methods;

  const selectedDate = watch('date');
  // One "now" per render so every slot in this pass is judged against the
  // same instant. Resolved in PHT inside `isSlotPastPht`, never host-local.
  const now = nowPht();
  const paymentMethod = watch('paymentMethod');

  const selectedSlotTimes = new Set(selectedSlots.map((s) => s.time));

  const selectedSorted = [...selectedSlots].sort((a, b) =>
    a.time.localeCompare(b.time)
  );
  const selectedStartTime = selectedSorted[0]?.time ?? '';
  const selectedEndTime = getEndTimeFromSelection(selectedSorted);
  const selectedDuration = selectedSorted.length;
  const subtotal = selectedDuration * court.pricePerHour;
  const convenienceFee = Math.round(subtotal * CONVENIENCE_FEE_RATE);
  const total = subtotal + convenienceFee;

  const handleDateSelect = async (date: Date | undefined) => {
    // Deselecting clears the field back to its (empty) default rather than
    // writing `undefined` into a now-required field.
    if (date) {
      setValue('date', date, { shouldValidate: true });
    } else {
      resetField('date');
    }
    setValue('slot', undefined, { shouldValidate: true });
    setSelectedSlots([]);
    if (date) {
      const dateStr = formatYmdPht(date);
      const generatedSlots = await getAvailableSlots(court.courtId, dateStr);
      setSlots(generatedSlots);
    } else {
      setSlots([]);
    }
  };

  const handleSlotToggle = (slot: TimeSlot) => {
    if (!slot.available) {
      return;
    }
    if (selectedDate && isSlotPastPht(selectedDate, slot.time, now)) {
      return;
    }

    const slotHour = Number(slot.time.split(':')[0]);

    setSelectedSlots((prev) => {
      const times = prev.map((s) => s.time);
      const isSelected = times.includes(slot.time);

      if (isSelected) {
        return prev.filter((s) => s.time !== slot.time);
      }

      if (prev.length === 0) {
        return [slot];
      }

      const min = Math.min(...prev.map((s) => Number(s.time.split(':')[0])));
      const max = Math.max(...prev.map((s) => Number(s.time.split(':')[0])));

      if (slotHour === min - 1) {
        return [...prev, slot].sort((a, b) => a.time.localeCompare(b.time));
      }
      if (slotHour === max + 1) {
        return [...prev, slot].sort((a, b) => a.time.localeCompare(b.time));
      }
      return [slot];
    });
  };

  const handleCancelLoginDialog = () => {
    setLoginRequiredOpen(false);
  };

  const handleNavigateToLogin = () => {
    router.push('/auth/customer?tab=login');
  };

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
    }
    if (session?.user) {
      setModalOpen(true);
    } else {
      setLoginRequiredOpen(true);
    }
  };

  const onSubmit = handleSubmit(async (data: BookingFormData) => {
    // `date` and `paymentMethod` are gated by the resolver — handleSubmit only
    // runs once both are present. Slots live outside the form (see
    // `selectedSlots`), so they still need an explicit check here.
    if (selectedSlots.length === 0) {
      showErrorToast('Time slot is required');
      return;
    }
    try {
      const result = await bookCourt({
        courtId: court.courtId,
        date: format(data.date, 'yyyy-MM-dd'),
        startTime: selectedStartTime,
        endTime: selectedEndTime,
        subtotal,
        convenienceFee,
        total,
        paymentMethod: data.paymentMethod,
        idempotencyKey: idempotencyKeyRef.current,
      });

      if (result.type === ActionResult.SUCCESS) {
        setReferenceNumber(result.data.referenceNumber);
        setStep('confirmation');
        idempotencyKeyRef.current = crypto.randomUUID();
        return;
      }
      if (result.type === ActionResult.VALIDATION) {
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
      if (result.type === ActionResult.UNAUTHORIZED) {
        setLoginRequiredOpen(true);
        return;
      }
      if (result.type === ActionResult.FORBIDDEN) {
        showErrorToast(result.message);
        return;
      }
      if (result.type === ActionResult.UNEXPECTED) {
        showErrorToast(result.message);
        return;
      }
    } catch (error) {
      showErrorToast(
        error instanceof Error
          ? error.message
          : 'Booking failed. Please try again.'
      );
    }
  });

  const pastDate = (date: Date) => formatYmdPht(date) < todayYmdPht();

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
          aria-invalid={!!errors.date}
        />
        {errors.date && (
          <p role="alert" className="text-destructive text-sm">
            {errors.date.message}
          </p>
        )}

        {selectedDate && slots.length > 0 && (
          <>
            <div className="space-y-3">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#C9A24A]">
                    Available
                  </p>
                  <h4 className="font-mono text-base font-bold tracking-tight text-[#1E2A22]">
                    Time Slots
                  </h4>
                </div>
                <span className="font-mono text-[10px] text-[#737370]">
                  {slots.filter((s) => s.available).length} / {slots.length}{' '}
                  open
                </span>
              </div>

              <div
                role="group"
                aria-label="Available time slots"
                className="grid grid-cols-3 gap-2 md:grid-cols-4 lg:grid-cols-6"
              >
                {slots.map((slot) => {
                  const isPast =
                    !!selectedDate &&
                    isSlotPastPht(selectedDate, slot.time, now);
                  const isBooked = !slot.available;
                  const isSelected = selectedSlotTimes.has(slot.time);
                  const isDisabled = isBooked || isPast;

                  let stateStyles: string;
                  let statusLabel: string | null = null;

                  if (isBooked) {
                    stateStyles =
                      'bg-[#1E2A22]/[0.08] border-[#1E2A22]/15 text-[#737370] line-through';
                    statusLabel = 'Booked';
                  } else if (isPast) {
                    stateStyles =
                      'bg-[#EFEBE0] border-[#1E2A22]/10 text-[#737370]/80 line-through';
                    statusLabel = 'Past';
                  } else if (isSelected) {
                    stateStyles =
                      'bg-[#C9A24A] border-[#C9A24A] text-[#1E2A22] shadow-sm';
                  } else {
                    stateStyles =
                      'bg-[#FAF8F3] border-[#1E2A22]/15 text-[#1E2A22] hover:border-[#C9A24A] hover:shadow-sm';
                  }

                  return (
                    <Button
                      key={slot.time}
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isDisabled}
                      aria-pressed={isSelected}
                      className={[
                        'h-auto min-h-[64px] flex-col gap-0.5 rounded-md px-2 py-2',
                        'font-mono transition-all duration-150',
                        'focus-visible:ring-2 focus-visible:ring-[#C9A24A]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF8F3]',
                        stateStyles,
                      ].join(' ')}
                      onClick={handleSlotToggle.bind(null, slot)}
                    >
                      <span className="text-[15px] font-bold leading-none tracking-tight">
                        {slot.time}
                      </span>
                      {statusLabel && (
                        <span className="text-[9px] font-semibold uppercase tracking-[0.12em] opacity-90">
                          {statusLabel}
                        </span>
                      )}
                    </Button>
                  );
                })}
              </div>

              <p className="text-xs text-[#737370]">
                Pick consecutive hours to build a booking range.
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
                    <span className="text-muted-foreground">Duration</span>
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
