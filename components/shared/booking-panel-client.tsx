'use client';

import { useRef, useState } from 'react';
import { useForm, FormProvider } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CourtDTO } from '@/data/dto-types';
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
import {
  Dialog,
  DialogContent,
} from '@/components/ui/dialog';
import { CONVENIENCE_FEE_RATE } from '@/constants/booking';
import { toast } from 'sonner';
import { showFormError } from '@/lib/utils/toast-utils';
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

export function BookingPanelClient({ court }: { court: CourtDTO }) {
  // ── Local state ──────────────────────────────────────────────────────────
  const [modalOpen, setModalOpen] = useState(false);
  const [step, setStep] = useState<'checkout' | 'confirmation'>('checkout');
  const [referenceNumber, setReferenceNumber] = useState<string | null>(null);
  const [loginRequiredOpen, setLoginRequiredOpen] = useState(false);
  const [slots, setSlots] = useState<TimeSlot[]>([]);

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
  const selectedSlot = watch('slot');
  const paymentMethod = watch('paymentMethod');
  const subtotal = selectedSlot ? court.pricePerHour : 0;
  const convenienceFee = Math.round(subtotal * CONVENIENCE_FEE_RATE);
  const total = subtotal + convenienceFee;

  // ── Handlers ─────────────────────────────────────────────────────────────
  const handleDateSelect = async (date: Date | undefined) => {
    setValue('date', date, { shouldValidate: true });
    setValue('slot', undefined, { shouldValidate: true });
    if (date) {
      const dateStr = format(date, 'yyyy-MM-dd');
      const generatedSlots = await getAvailableSlots(court.courtDbId, dateStr);
      setSlots(generatedSlots);
    } else {
      setSlots([]);
    }
  };

  const handleSlotSelect = (slot: TimeSlot) => {
    if (slot.available) {
      setValue('slot', slot, { shouldValidate: true });
    }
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
    setModalOpen(false);
    setStep('checkout');
    setReferenceNumber(null);
  };

  const handleBookNowClick = () => {
    if (isSessionPending) {
      toast.error('Please wait, still loading...');
      return;
    };
    if (session?.user) {
      setModalOpen(true);
    } else {
      setLoginRequiredOpen(true);
    }
  };

  const onSubmit = handleSubmit(async (data: BookingFormData) => {
    if (!data.date || !data.slot || !data.paymentMethod) {
      if (!data.date) toast.error('Date is required');
      if (!data.slot) toast.error('Time slot is required');
      if (!data.paymentMethod) setError('paymentMethod', { message: 'Payment method is required', type: 'required' });
      return;
    }
    const endTime = getEndTime(data.slot!.time);
    try {
      const result = await bookCourt({
        courtDbId: court.courtDbId,
        date: format(data.date!, 'yyyy-MM-dd'),
        startTime: data.slot!.time,
        endTime,
        subtotal,
        convenienceFee,
        total,
        paymentMethod: data.paymentMethod,
        idempotencyKey: idempotencyKeyRef.current,
      });

      switch (result.type) {
        case 'success':
          setReferenceNumber(result.booking.referenceNumber);
          setStep('confirmation');
          idempotencyKeyRef.current = crypto.randomUUID();
          break;
        case 'validation': {
          showFormError(result.message);
          (Object.entries(result.errors) as BookingFieldErrorEntries).forEach(
            ([field, messages]) => {
              if (messages.length === 0) return;
              const joined = messages.join(' ');
              switch (field) {
                case 'paymentMethod':
                  setError('paymentMethod', { message: joined, type: 'server' });
                  break;
                case 'date':
                  toast.error(`Date: ${joined}`);
                  break;
                case 'slot':
                  toast.error(`Time slot: ${joined}`);
                  break;
                default:
                  toast.error(joined);
              }
            }
          );
          break;
        }
        case 'unauthorized':
          setLoginRequiredOpen(true);
          break;
        case 'forbidden':
          toast.error(result.message);
          router.push('/forbidden');
          break;
        case 'unexpected':
          toast.error(result.message);
          break;
      }
    } catch (error) {
      // Last-resort — bookCourt catches auth errors and the `unexpected` branch handles unknowns.
      // Reaches here only for client-side failures (network, browser issue).
      toast.error(error instanceof Error ? error.message : 'Booking failed. Please try again.');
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
            ₱{court.pricePerHour.toLocaleString()}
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
                        selectedSlot?.time === slot.time ? 'default' : 'outline'
                      }
                      size="sm"
                      disabled={!slot.available}
                      className={!slot.available ? 'opacity-50' : ''}
                      onClick={handleSlotSelect.bind(null, slot)}
                    >
                      {slot.time}
                    </Button>
                  ); 
                })} 
              </div> 
            </div> 
            
            {selectedSlot && (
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
                      {selectedSlot.time} - {getEndTime(selectedSlot.time)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span>₱{subtotal.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Convenience Fee (5%)
                    </span>
                    <span>₱{convenienceFee.toLocaleString()}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between font-semibold">
                    <span>Total</span>
                    <span>₱{total.toLocaleString()}</span>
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
                          startTime={selectedSlot.time}
                          endTime={getEndTime(selectedSlot.time)}
                          paymentMethod={paymentMethod}
                          total={total}
                          onDone={resetBookingState}
                        />
                      ) : (
                        <CheckoutFormContent
                          courtName={court.name}
                          courtVenue={court.venue}
                          selectedDate={selectedDate}
                          startTime={selectedSlot.time}
                          endTime={getEndTime(selectedSlot.time)}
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
