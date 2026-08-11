'use client';

import { useState, useTransition } from 'react';
import { LogInIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { checkInBookingAction } from '@/actions/cashier-booking-actions';
import { ActionResult } from '@/lib/utils/action-result';
import { showSuccessToast, showFormError } from '@/lib/utils/toast-utils';

export function CheckInButton({
  referenceNumber,
  startAt,
  endAt,
}: {
  referenceNumber: string;
  startAt: string;
  endAt: string;
}) {
  const [pending, startTransition] = useTransition();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [localError, setLocalError] = useState<string | null>(null);

  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();
  const beforeStart = now < new Date(startAt).getTime();
  const afterEnd = now >= new Date(endAt).getTime();
  const disabled = beforeStart || afterEnd || pending;

  const reason = beforeStart
    ? 'Check-in opens at the booked start time'
    : afterEnd
      ? 'Booking has ended'
      : null;

  function onClick() {
    setLocalError(null);
    startTransition(async () => {
      const result = await checkInBookingAction({
        referenceNumber,
        userId: 'self',
      });
      switch (result.type) {
        case ActionResult.SUCCESS:
          showSuccessToast(`Checked in ${referenceNumber}`);
          break;
        case ActionResult.FORBIDDEN:
        case ActionResult.UNAUTHORIZED:
        case ActionResult.UNEXPECTED:
          setLocalError(result.message);
          showFormError(result.message);
          break;
      }
    });
  }

  return (
    <Button
      size="sm"
      onClick={onClick}
      disabled={disabled}
      title={reason ?? undefined}
      aria-label={reason ? `Check-in disabled: ${reason}` : 'Check in customer'}
    >
      <LogInIcon className="size-3.5 mr-1" />
      Check-in
    </Button>
  );
}
