'use client';

import { useState, useTransition } from 'react';
import { UserXIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { markBookingNoShowAction } from '@/actions/cashier-booking-actions';
import { ActionResult } from '@/lib/utils/action-result';
import { showSuccessToast, showFormError } from '@/lib/utils/toast-utils';

export function NoShowButton({
  referenceNumber,
  className,
}: {
  referenceNumber: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function onConfirm() {
    startTransition(async () => {
      const result = await markBookingNoShowAction({
        referenceNumber,
        userId: 'self',
      });
      switch (result.type) {
        case ActionResult.SUCCESS:
          showSuccessToast(`Marked ${referenceNumber} as no-show`);
          setOpen(false);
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
    <Tooltip>
      <TooltipTrigger
        render={
          <AlertDialog open={open} onOpenChange={setOpen}>
            <AlertDialogTrigger
              render={
                <Button variant="destructive" size="sm" className={className}>
                  <UserXIcon className="size-3.5 mr-1" />
                  No Show
                </Button>
              }
            />
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Mark as No Show?</AlertDialogTitle>
                <AlertDialogDescription>
                  This locks the row and makes the payment non-refundable.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={onConfirm} disabled={pending}>
                  {pending ? 'Marking…' : 'Mark as No Show'}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        }
      />
      <TooltipContent>
        <p>Mark customer as no-show</p>
      </TooltipContent>
    </Tooltip>
  );
}
