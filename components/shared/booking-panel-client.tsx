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
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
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
  const { data: session } = authClient.useSession();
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

  function CheckoutFormContent() {
    return (
      <div className="space-y-6">
        <DialogHeader>
          <DialogTitle>Complete Your Booking</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Court</span>
            <span className="font-medium">{court.name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Venue</span>
            <span className="font-medium">{court.venue}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Date</span>
            <span className="font-medium">
              {format(selectedDate!, 'MMM d, yyyy')}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Time</span>
            <span className="font-medium">
              {selectedSlot!.time} - {getEndTime(selectedSlot!.time)}
            </span>
          </div>
          <Separator />
          <div className="flex justify-between">
            <span className="text-muted-foreground">Subtotal</span>
            <span>₱{subtotal.toLocaleString()}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Convenience Fee (5%)</span>
            <span>₱{convenienceFee.toLocaleString()}</span>
          </div>
          <Separator />
          <div className="flex justify-between font-semibold text-base">
            <span>Total</span>
            <span>₱{total.toLocaleString()}</span>
          </div>
        </div>

        <Separator />

        <div className="space-y-3">
          <Label className="text-sm font-medium">Select Payment Method</Label>
          <RadioGroup
            value={selectedPaymentMethod ?? ''}
            onValueChange={(value) =>
              setSelectedPaymentMethod(value as PaymentMethod)
            }
            className="space-y-2"
          >
            <div className="flex items-center space-x-2 border rounded-md p-3">
              <RadioGroupItem value="GCASH" id="gcash" />
              <Label htmlFor="gcash" className="flex-1 cursor-pointer">
                GCash
              </Label>
            </div>
            <div className="flex items-center space-x-2 border rounded-md p-3">
              <RadioGroupItem value="MAYA" id="maya" />
              <Label htmlFor="maya" className="flex-1 cursor-pointer">
                Maya
              </Label>
            </div>
            <div className="flex items-center space-x-2 border rounded-md p-3">
              <RadioGroupItem value="CARD" id="card" />
              <Label htmlFor="card" className="flex-1 cursor-pointer">
                Card
              </Label>
            </div>
          </RadioGroup>
        </div>

        <div className="flex gap-2">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => setModalOpen(false)}
          >
            Cancel
          </Button>
          <Button
            className="flex-1"
            disabled={!selectedPaymentMethod || isBooking}
            onClick={handleBook}
          >
            {isBooking ? 'Processing...' : `Pay ₱${total.toLocaleString()}`}
          </Button>
        </div>
      </div>
    );
  }

  function ConfirmationContent() {
    return (
      <div className="space-y-6 text-center py-4">
        <DialogHeader>
          <DialogTitle className="text-center text-xl">
            Booking Confirmed!
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex justify-center">
            <div className="h-16 w-16 rounded-full bg-green-100 flex items-center justify-center">
              <svg
                className="h-8 w-8 text-green-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </div>
          </div>

          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Reference Number</span>
              <span className="font-mono font-semibold">{referenceNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Court</span>
              <span className="font-medium">{court.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Venue</span>
              <span className="font-medium">{court.venue}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Date</span>
              <span className="font-medium">
                {format(selectedDate!, 'MMM d, yyyy')}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Time</span>
              <span className="font-medium">
                {selectedSlot!.time} - {getEndTime(selectedSlot!.time)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Payment Method</span>
              <span className="text-muted-foreground capitalize">
                {selectedPaymentMethod?.toLowerCase()}
              </span>
            </div>
            <Separator />
            <div className="flex justify-between font-semibold text-base">
              <span>Total Paid</span>
              <span>₱{total.toLocaleString()}</span>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            A confirmation receipt has been sent to your email.
          </p>
          <Button
            className="w-full"
            onClick={() => {
              resetBookingState();
              setModalOpen(false);
            }}
          >
            Done
          </Button>
        </div>
      </div>
    );
  }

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
                  <DialogTrigger
                    render={
                      <Button
                        className="w-full"
                        onClick={() => {
                          if (session?.user) {
                            setModalOpen(true);
                          } else {
                            setLoginRequiredOpen(true);
                          }
                        }}
                      >
                        Book Now
                      </Button>
                    }
                  />
                  <DialogContent>
                    {step === 'confirmation' ? (
                      <ConfirmationContent />
                    ) : (
                      <CheckoutFormContent />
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
