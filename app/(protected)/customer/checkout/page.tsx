"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { bookCourt } from "@/actions/booking-actions";
import { PaymentMethod } from "@/prisma/generated/prisma/enums";
import { PendingBookingDTO } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { format } from "date-fns";
import { Loader2Icon, CreditCardIcon, CalendarX } from "lucide-react";

type PaymentMethodOption = "gcash" | "maya" | "card";

export default function CheckoutPage() {
  const router = useRouter();
  const [pendingBooking, setPendingBooking] = useState<PendingBookingDTO | null>(null);
  const [hasCheckedStorage, setHasCheckedStorage] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodOption>("gcash");
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    const stored = sessionStorage.getItem("pendingBooking");
    if (!stored) {
      setHasCheckedStorage(true);
      return;
    }

    const booking = JSON.parse(stored) as PendingBookingDTO;
    setPendingBooking(booking);
    setHasCheckedStorage(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const handlePayment = async () => {
    if (!pendingBooking) return;

    setIsProcessing(true);

    // Simulate payment processing
    await new Promise((resolve) => setTimeout(resolve, 2000));

    const booking = await bookCourt({
      courtDbId: pendingBooking.courtDbId,
      date: pendingBooking.date,
      startTime: pendingBooking.startTime,
      endTime: pendingBooking.endTime,
      subtotal: pendingBooking.subtotal,
      convenienceFee: pendingBooking.convenienceFee,
      total: pendingBooking.total,
      paymentMethod: paymentMethod.toUpperCase() as PaymentMethod,
    });

    sessionStorage.setItem("referenceNumber", booking.referenceNumber);
    sessionStorage.removeItem("pendingBooking");

    router.push("/booking/confirmation");
  };

  if (!hasCheckedStorage) {
    return (
      <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center">
        <Loader2Icon className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!pendingBooking) {
    return (
      <div className="flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center gap-6 px-4">
        <div className="rounded-full bg-muted p-6">
          <CalendarX className="size-12 text-muted-foreground" />
        </div>
        <div className="text-center space-y-2">
          <h2 className="text-xl font-semibold">No Booking in Progress</h2>
          <p className="text-muted-foreground max-w-sm">
            You haven&apos;t selected a court and time yet. Browse available courts to start your booking.
          </p>
        </div>
        <Link href="/courts">
          <Button size="lg">Browse Courts</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="container py-8">
      <h1 className="font-heading text-2xl font-bold">Checkout</h1>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          <div className="rounded-lg border bg-card p-6">
            <h2 className="font-heading text-lg font-semibold">Payment Method</h2>
            <RadioGroup
              value={paymentMethod}
              onValueChange={(v) => setPaymentMethod(v as PaymentMethodOption)}
              className="mt-4 space-y-3"
            >
              <div className="flex items-center space-x-3">
                <RadioGroupItem value="gcash" id="gcash" />
                <Label htmlFor="gcash" className="flex-1 cursor-pointer">
                  GCash
                </Label>
              </div>
              <div className="flex items-center space-x-3">
                <RadioGroupItem value="maya" id="maya" />
                <Label htmlFor="maya" className="flex-1 cursor-pointer">
                  Maya
                </Label>
              </div>
              <div className="flex items-center space-x-3">
                <RadioGroupItem value="card" id="card" />
                <Label htmlFor="card" className="flex items-center gap-2 cursor-pointer">
                  <CreditCardIcon className="size-4" />
                  Credit/Debit Card
                </Label>
              </div>
            </RadioGroup>
          </div>

          {paymentMethod === "card" && (
            <div className="rounded-lg border bg-card p-6 space-y-4">
              <h2 className="font-heading text-lg font-semibold">Card Details</h2>
              <div className="space-y-2">
                <Label htmlFor="card-number">Card Number</Label>
                <Input id="card-number" placeholder="1234 5678 9012 3456" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="expiry">Expiry Date</Label>
                  <Input id="expiry" placeholder="MM/YY" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cvc">CVC</Label>
                  <Input id="cvc" placeholder="123" />
                </div>
              </div>
            </div>
          )}
        </div>

        <div>
          <div className="rounded-lg border bg-card p-6">
            <h2 className="font-heading text-lg font-semibold">Order Summary</h2>

            <div className="mt-4 space-y-3">
              <div>
                <p className="font-medium">{pendingBooking.courtName}</p>
                <p className="text-sm text-muted-foreground">{pendingBooking.venue}</p>
              </div>

              <Separator />

              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Date</span>
                  <span>{format(new Date(pendingBooking.date), "MMMM d, yyyy")}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Time</span>
                  <span>
                    {pendingBooking.startTime} - {pendingBooking.endTime}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Duration</span>
                  <span>{pendingBooking.duration} hour(s)</span>
                </div>
              </div>

              <Separator />

              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>₱{pendingBooking.subtotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Convenience Fee (5%)</span>
                  <span>₱{pendingBooking.convenienceFee.toLocaleString()}</span>
                </div>
              </div>

              <Separator />

              <div className="flex justify-between font-semibold">
                <span>Total</span>
                <span>₱{pendingBooking.total.toLocaleString()}</span>
              </div>
            </div>

            <Button
              className="mt-6 w-full"
              size="lg"
              onClick={handlePayment}
              disabled={isProcessing}
            >
              {isProcessing ? (
                <>
                  <Loader2Icon className="mr-2 size-4 animate-spin" />
                  Processing...
                </>
              ) : (
                "Pay & Confirm Booking"
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
