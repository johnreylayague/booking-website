'use client';

import { useState, useRef } from 'react';
import { CourtDTO } from '@/data/dto-types';
import { getAvailableSlots, bookCourt } from '@/actions/booking-actions';
import { TimeSlot } from '@/lib/types';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Calendar } from '@/components/ui/calendar';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { format } from 'date-fns';
import {
  Dialog,
  DialogContent,
} from '@/components/ui/dialog';
import { PaymentMethod } from '@/prisma/generated/prisma/enums';
import { CONVENIENCE_FEE_RATE } from '@/constants/booking';
import { UnauthorizedError } from '@/lib/errors';
import { toast } from 'sonner';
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

const getEndTime = (startTime: string) => {
  const hour = parseInt(startTime.split(':')[0]) + 1;
  return `${hour.toString().padStart(2, '0')}:00`;
};

export function BookingPanelClient({ court }: { court: CourtDTO }) {
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);
  const [slots, setSlots] = useState<TimeSlot[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [step, setStep] = useState<'checkout' | 'confirmation'>('checkout');
  const [selectedPaymentMethod, setSelectedPaymentMethod] =
    useState<PaymentMethod | null>(null);
  const [referenceNumber, setReferenceNumber] = useState<string | null>(null);
  const [isBooking, setIsBooking] = useState(false);
  const idempotencyKeyRef = useRef<string>(crypto.randomUUID());
  const { data: session, isPending } = authClient.useSession();
  const router = useRouter();
  const [loginRequiredOpen, setLoginRequiredOpen] = useState(false);

  const handleDateSelect = async (date: Date | undefined) => {
    setSelectedDate(date);
    setSelectedSlot(null);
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
      setSelectedSlot(slot);
    }
  };

  const subtotal = selectedSlot ? court.pricePerHour : 0;
  const convenienceFee = Math.round(subtotal * CONVENIENCE_FEE_RATE);
  const total = subtotal + convenienceFee;

  const resetBookingState = () => {
    setStep('checkout');
    setSelectedPaymentMethod(null);
    setReferenceNumber(null);
    setIsBooking(false);
    setSelectedDate(undefined);
    setSelectedSlot(null);
    setSlots([]);
  };

  const handleBookNowClick = () => {
    if (isPending) return;
    if (session?.user) {
      setModalOpen(true);
    } else {
      setLoginRequiredOpen(true);
    }
  };

  const handleBook = async () => {
    if (!selectedDate || !selectedSlot || !selectedPaymentMethod) return;
    setIsBooking(true);
    const endTime = getEndTime(selectedSlot.time);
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
        idempotencyKey: idempotencyKeyRef.current,
      });
      setReferenceNumber(result.referenceNumber);
      setStep('confirmation');
      // Generate fresh idempotency key for next booking attempt
      // This prevents duplicate inserts if user re-books without navigating away
      idempotencyKeyRef.current = crypto.randomUUID();
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        toast.error('Please log in to book a court.', {
          description: 'You need an account to complete bookings.',
        });
      } else {
        toast.error('Booking failed. Please try again.');
      }
    } finally {
      setIsBooking(false);
    }
  };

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
                      onClick={() => handleSlotSelect(slot)}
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
                    {step === 'confirmation' ? (
                      <BookingConfirmation
                        courtName={court.name}
                        courtVenue={court.venue}
                        referenceNumber={referenceNumber ?? ''}
                        selectedDate={selectedDate!}
                        startTime={selectedSlot!.time}
                        endTime={getEndTime(selectedSlot!.time)}
                        paymentMethod={selectedPaymentMethod}
                        total={total}
                        onDone={() => {
                          resetBookingState();
                          setModalOpen(false);
                        }}
                      />
                    ) : (
                      <CheckoutFormContent
                        courtName={court.name}
                        courtVenue={court.venue}
                        selectedDate={selectedDate!}
                        startTime={selectedSlot!.time}
                        endTime={getEndTime(selectedSlot!.time)}
                        subtotal={subtotal}
                        convenienceFee={convenienceFee}
                        total={total}
                        selectedPaymentMethod={selectedPaymentMethod}
                        isBooking={isBooking}
                        onCancel={() => setModalOpen(false)}
                        onBook={handleBook}
                        onPaymentMethodChange={(method) => setSelectedPaymentMethod(method)}
                      />
                    )}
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
                      <AlertDialogCancel onClick={() => setLoginRequiredOpen(false)}>
                        Cancel
                      </AlertDialogCancel>
                      <AlertDialogAction onClick={() => router.push('/auth/customer?tab=login')}>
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
