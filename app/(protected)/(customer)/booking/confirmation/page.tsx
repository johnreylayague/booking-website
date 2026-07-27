"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { CircleCheckIcon, CalendarIcon } from "lucide-react";

interface LastBooking {
  courtId: string;
  courtName?: string;
  venueName?: string;
  date: string;
  startTime: string;
  endTime: string;
  total: number;
  refNumber: string;
}

export default function ConfirmationPage() {
  const router = useRouter();
  const [booking, setBooking] = useState<LastBooking | null>(null);

  useEffect(() => {
    const stored = sessionStorage.getItem("lastBooking");
    if (!stored) {
      router.push("/");
      return;
    }
    setBooking(JSON.parse(stored));

    // Clear after render
    return () => {
      sessionStorage.removeItem("lastBooking");
    };
  }, [router]);

  if (!booking) {
    return null;
  }

  const calendarUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
    `Court Booking: ${booking.courtName}`
  )}&dates=${new Date(booking.date).toISOString().replace(/[-:]/g, "").split(".")[0]}Z/${new Date(booking.date).toISOString().replace(/[-:]/g, "").split(".")[0]}Z&details=${encodeURIComponent(
    `Booking at ${booking.venueName}`
  )}`;

  return (
    <div className="container py-12">
      <div className="mx-auto max-w-md text-center">
        <div className="mx-auto mb-6 flex size-20 items-center justify-center rounded-full bg-primary/10">
          <CircleCheckIcon className="size-10 text-primary" />
        </div>

        <h1 className="font-heading text-2xl font-bold">Booking Confirmed!</h1>
        <p className="mt-2 text-muted-foreground">
          Your court has been successfully booked.
        </p>

        <div className="mt-8 rounded-lg border bg-card p-6">
          <div className="mb-4">
            <p className="text-sm text-muted-foreground">Reference Number</p>
            <p className="font-heading text-2xl font-bold">{booking.refNumber}</p>
          </div>

          <div className="space-y-2 text-left">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Court</span>
              <span className="font-medium">{booking.courtName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Venue</span>
              <span className="font-medium">{booking.venueName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Date</span>
              <span className="font-medium">
                {format(new Date(booking.date), "MMMM d, yyyy")}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Time</span>
              <span className="font-medium">
                {booking.startTime} - {booking.endTime}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total Paid</span>
              <span className="font-medium">₱{booking.total.toLocaleString()}</span>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3">
          <Button
            variant="outline"
            onClick={() => window.open(calendarUrl, "_blank")}
          >
            <CalendarIcon className="mr-2 size-4" />
            Add to Calendar
          </Button>
          <Link href="/bookings">
            <Button className="w-full">View My Bookings</Button>
          </Link>
          <Link href="/">
            <Button variant="ghost" className="w-full">
              Back to Home
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
