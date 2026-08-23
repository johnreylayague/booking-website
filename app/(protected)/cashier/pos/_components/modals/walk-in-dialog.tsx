'use client';

import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { showErrorToast } from '@/utils/toast-utils';
import { ActionResult } from '@/utils/action-result';
import {
  createWalkInProfileSchema,
  type CreateWalkInProfileInput,
} from '@/app/(protected)/cashier/pos/_schemas/cashier-booking-schema';
import { createWalkInProfile } from '@/actions/cashier-booking-actions';

interface WalkInDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (customer: {
    id: number;
    uuid: string;
    fullName: string;
    phoneNumber: string | null;
  }) => void;
  onCancel?: () => void;
}

export function WalkInDialog({
  open,
  onOpenChange,
  onCreated,
  onCancel,
}: WalkInDialogProps) {
  const {
    handleSubmit,
    control,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreateWalkInProfileInput>({
    resolver: zodResolver(createWalkInProfileSchema),
    defaultValues: {
      fullName: '',
      phoneNumber: '',
    },
  });

  const onSubmit = handleSubmit(async (data: CreateWalkInProfileInput) => {
    try {
      const result = await createWalkInProfile(data);
      if (result.type === ActionResult.SUCCESS) {
        reset();
        onCreated(result.data);
      }
      if (result.type === ActionResult.VALIDATION) {
        Object.entries(result.errors).forEach(([field, msgs]) => {
          if (Array.isArray(msgs)) {
            msgs.forEach((m) =>
              setError(field as keyof CreateWalkInProfileInput, {
                message: m,
                type: 'server',
              })
            );
          }
        });
      }
      if (
        result.type !== ActionResult.SUCCESS &&
        result.type !== ActionResult.VALIDATION
      ) {
        showErrorToast(result.message);
      }
    } catch (error) {
      showErrorToast(
        (error as Error)?.message ?? 'An error occurred. Please try again.'
      );
    }
  });

  const handleOpenChange = (o: boolean) => {
    if (!o) {
      reset();
    }
    onOpenChange(o);
  };

  const handleCancel = () => {
    if (onCancel) {
      onCancel();
    } else {
      handleOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Add Walk-in Customer</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <Controller
            name="fullName"
            control={control}
            render={({ field, fieldState }) => (
              <Field orientation="vertical" data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>Full Name</FieldLabel>
                <Input
                  {...field}
                  id={field.name}
                  placeholder="Enter customer name"
                  aria-invalid={fieldState.invalid}
                  data-testid="cashier-walk-in-fullname-input"
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
                {errors.fullName && !fieldState.invalid && (
                  <FieldError errors={[{ message: errors.fullName.message }]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="phoneNumber"
            control={control}
            render={({ field, fieldState }) => (
              <Field orientation="vertical" data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>
                  Phone Number (optional)
                </FieldLabel>
                <Input
                  {...field}
                  id={field.name}
                  placeholder="+639170000000"
                  aria-invalid={fieldState.invalid}
                  data-testid="cashier-walk-in-phone-input"
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
                {errors.phoneNumber && !fieldState.invalid && (
                  <FieldError
                    errors={[{ message: errors.phoneNumber.message }]}
                  />
                )}
              </Field>
            )}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleCancel}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Creating...
                </>
              ) : (
                'Create Customer'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
