'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CourtDTO } from '@/data/court-dto';
import { getAvailableSlots } from '@/actions/booking-actions';
import { TimeSlot, PendingBookingDTO } from '@/lib/types';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Calendar } from '@/components/ui/calendar';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { format } from 'date-fns';

export function BookingPanelClient({ court }: { court: CourtDTO }) {
  const router = useRouter();
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);
  const [slots, setSlots] = useState<TimeSlot[]>([]);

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
  const convenienceFee = Math.round(subtotal * 0.05);
  const total = subtotal + convenienceFee;

  const handleBookNow = () => {
    if (!selectedDate || !selectedSlot) return;

    const pendingBooking: PendingBookingDTO = {
      courtDbId: court.courtDbId,
      courtUuid: court.uuid,
      courtName: court.name,
      venue: court.venue,
      date: format(selectedDate, 'yyyy-MM-dd'),
      startTime: selectedSlot.time,
      endTime: `${(parseInt(selectedSlot.time.split(':')[0]) + 1).toString().padStart(2, '0')}:00`,
      duration: 1,
      subtotal,
      convenienceFee,
      total,
    };

    sessionStorage.setItem('pendingBooking', JSON.stringify(pendingBooking));
    router.push('/checkout');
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
                {slots.map((slot) => (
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
                ))}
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
                      {selectedSlot.time} -{' '}
                      {`${(parseInt(selectedSlot.time.split(':')[0]) + 1).toString().padStart(2, '0')}:00`}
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
                <Button className="w-full" onClick={handleBookNow}>
                  Book Now
                </Button>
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
