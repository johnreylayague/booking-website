"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { getCourtById } from "@/lib/mock-data";
import { PendingBooking, Court } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { format } from "date-fns";
import { Loader2Icon, CreditCardIcon } from "lucide-react";

type PaymentMethod = "gcash" | "maya" | "card";

export default function CheckoutPage() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const [court, setCourt] = useState<Court | null>(null);
  const [pendingBooking, setPendingBooking] = useState<PendingBooking | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("gcash");
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      router.push("/auth?redirect=/checkout");
      return;
    }

    const stored = sessionStorage.getItem("pendingBooking");
    if (!stored) {
      router.push("/");
      return;
    }

    const booking = JSON.parse(stored) as PendingBooking;
    setPendingBooking(booking);

    const courtData = getCourtById(booking.courtId);
    if (!courtData) {
      router.push("/");
      return;
    }
    setCourt(courtData);
  }, [user, authLoading, router]);

  const handlePayment = async () => {
    if (!pendingBooking) return;

    setIsProcessing(true);

    // Simulate payment processing
    await new Promise((resolve) => setTimeout(resolve, 2000));

    // Generate reference number
    const refNumber = `CA-${new Date().getFullYear()}-${Math.floor(Math.random() * 999999)
      .toString()
      .padStart(6, "0")}`;

    const lastBooking = {
      ...pendingBooking,
      refNumber,
      courtName: court?.name,
      venueName: court?.venue,
    };

    sessionStorage.setItem("lastBooking", JSON.stringify(lastBooking));
    sessionStorage.removeItem("pendingBooking");

    router.push("/booking/confirmation");
  };

  if (!court || !pendingBooking) {
    return (
      <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center">
        <Loader2Icon className="size-8 animate-spin text-muted-foreground" />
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
              onValueChange={(v) => setPaymentMethod(v as PaymentMethod)}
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
                <p className="font-medium">{court.name}</p>
                <p className="text-sm text-muted-foreground">{court.venue}</p>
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
