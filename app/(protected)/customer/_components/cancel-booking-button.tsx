'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { cancelBooking } from '@/actions/booking-actions';
import {
  cancelBookingFormSchema,
  type CancelBookingFormData,
} from '@/app/(protected)/customer/_schema/cancel-booking-schema';
import { showErrorToast, showSuccessToast } from '@/lib/utils/toast-utils';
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
import { FORBIDDEN_PATH } from '@/constants/routes';
import { Loader2 } from 'lucide-react';

interface CancelBookingButtonProps {
  referenceNumber: string;
  courtName: string;
  disabled?: boolean;
}

/**
 * Confirm-on-the-spot cancel flow. Opens a shadcn `AlertDialog`, then calls
 * the `cancelBooking` server action. Handles every `ActionResult` branch
 * with guard-style `if` (not switch) per the project contract.
 */
export function CancelBookingButton({
  referenceNumber,
  courtName,
  disabled,
}: CancelBookingButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  // RHF form — single hidden field driven by the prop. The resolver exists
  // for parity with the contract (other cancel-like forms use it) and would
  // catch a future client-side refactor that exposes user-typed input.
  const { handleSubmit, setError, reset } = useForm<CancelBookingFormData>({
    resolver: zodResolver(cancelBookingFormSchema),
    defaultValues: { referenceNumber },
  });

  const onConfirm = handleSubmit(async () => {
    try {
      startTransition(async () => {
        const result = await cancelBooking({ referenceNumber });

        if (result.type === 'success') {
          showSuccessToast('Booking cancelled');
          setOpen(false);
          reset({ referenceNumber });
          return;
        }

        if (result.type === 'validation') {
          Object.entries(result.errors).forEach(([field, messages]) => {
            if (field === 'referenceNumber' && Array.isArray(messages)) {
              messages.forEach((message) => {
                setError('referenceNumber', {
                  message,
                  type: 'server',
                });
              });
            } else if (Array.isArray(messages)) {
              showErrorToast(messages.join(' '));
            }
          });
          return;
        }

        if (result.type === 'unauthorized') {
          showErrorToast(result.message);
          return;
        }

        if (result.type === 'forbidden') {
          showErrorToast(result.message);
          router.push(FORBIDDEN_PATH);
          return;
        }

        if (result.type === 'unexpected') {
          showErrorToast(result.message);
          return;
        }
      });
    } catch (error) {
      // Last-resort — cancelBooking catches auth/permission errors server-side.
      showErrorToast(
        error instanceof Error ? error.message : 'Action failed. Please try again.'
      );
    }
  });

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger render={<Button variant="outline" size="sm" type="button" disabled={disabled} />} >
        Cancel
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Cancel booking?</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to cancel your booking for{' '}
            <strong>{courtName}</strong>? This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Keep booking</AlertDialogCancel>
          <AlertDialogAction
            disabled={isPending}
            onClick={(e) => {
              e.preventDefault();
              onConfirm();
            }}
          >
            {isPending ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Cancelling...
              </>
            ) : (
              'Cancel booking'
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
