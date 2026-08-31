'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { cancelBooking } from '@/actions/booking-actions';
import {
  cancelBookingFormSchema,
  type CancelBookingFormData,
} from '@/app/(protected)/customer/_schemas/cancel-booking-schema';
import { showErrorToast, showSuccessToast } from '@/utils/toast-utils';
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
import { ActionResult } from '@/utils/action-result';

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
  // ── React Hooks ───────────────────────────────────────────────────────────
  const router = useRouter();

  // ── Local state ──────────────────────────────────────────────────────────
  const [open, setOpen] = useState(false);

  // RHF form — single hidden field driven by the prop. The resolver exists
  // for parity with the contract (other cancel-like forms use it) and would
  // catch a future client-side refactor that exposes user-typed input.
  const {
    handleSubmit,
    setError,
    reset,
    formState: { isSubmitting },
  } = useForm<CancelBookingFormData>({
    resolver: zodResolver(cancelBookingFormSchema),
    defaultValues: { referenceNumber },
  });

  // ── Handlers ─────────────────────────────────────────────────────────────
  const onConfirm = handleSubmit(async () => {
    try {
      const result = await cancelBooking({ referenceNumber });

      if (result.type === ActionResult.SUCCESS) {
        showSuccessToast('Booking cancelled');
        setOpen(false);
        reset({ referenceNumber });
        return;
      }

      if (result.type === ActionResult.VALIDATION) {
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

      if (result.type === ActionResult.UNAUTHORIZED) {
        showErrorToast(result.message);
        return;
      }

      if (result.type === ActionResult.FORBIDDEN) {
        showErrorToast(result.message);
        router.push(FORBIDDEN_PATH);
        return;
      }

      if (result.type === ActionResult.UNEXPECTED) {
        showErrorToast(result.message);
        return;
      }
    } catch (error) {
      // Last-resort — cancelBooking catches auth/permission errors server-side.
      showErrorToast(
        error instanceof Error
          ? error.message
          : 'Action failed. Please try again.'
      );
    }
  });

  const handleActionClick = (e: React.MouseEvent) => {
    e.preventDefault();
    onConfirm();
  };

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            type="button"
            disabled={disabled}
          />
        }
      >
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
          <AlertDialogCancel disabled={isSubmitting}>
            Keep booking
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={isSubmitting}
            onClick={handleActionClick}
          >
            {isSubmitting ? (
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
