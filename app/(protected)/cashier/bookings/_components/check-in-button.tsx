'use client';

import { useTransition } from 'react';
import { LogInIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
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

  // Captured at render time to determine if button should be disabled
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
          showFormError(result.message);
          break;
      }
    });
  }

  return (
    <TooltipProvider>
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
        {reason && (
          <TooltipContent>
            <p>{reason}</p>
          </TooltipContent>
        )}
      </Tooltip>
    </TooltipProvider>
  );
}
