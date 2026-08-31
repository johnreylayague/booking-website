'use client';

import { useState, useTransition } from 'react';
import { LogInIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { checkInBookingAction } from '@/actions/cashier-booking-actions';
import { ActionResult } from '@/utils/action-result';
import { showSuccessToast, showFormError } from '@/utils/toast-utils';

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

  const [mountedAt] = useState(() => Date.now());
  const beforeStart = mountedAt < new Date(startAt).getTime();
  const afterEnd = mountedAt >= new Date(endAt).getTime();
  const disabled = beforeStart || afterEnd || pending;

  const reason = beforeStart
    ? 'Check-in opens at the booked start time'
    : afterEnd
      ? 'Booking has ended'
      : null;

  function onClick() {
    startTransition(async () => {
      const result = await checkInBookingAction({
        referenceNumber,
      });
      if (result.type === ActionResult.SUCCESS) {
        showSuccessToast(`Checked in ${referenceNumber}`);
      } else if (
        result.type === ActionResult.FORBIDDEN ||
        result.type === ActionResult.UNAUTHORIZED ||
        result.type === ActionResult.UNEXPECTED
      ) {
        showFormError(result.message);
      }
    });
  }

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="sm"
            onClick={onClick}
            disabled={disabled}
            title={reason ?? undefined}
            aria-label={
              reason ? `Check-in disabled: ${reason}` : 'Check in customer'
            }
          >
            <LogInIcon className="size-3.5 mr-1" />
            Check-in
          </Button>
        }
      />
      <TooltipContent>
        <p>{reason ?? 'Confirm customer arrival'}</p>
      </TooltipContent>
    </Tooltip>
  );
}
