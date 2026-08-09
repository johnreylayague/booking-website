'use client';

import { useForm, Controller } from 'react-hook-form';
import { useState, useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { showErrorToast, showFormError, showEditSuccess } from '@/lib/utils/toast-utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Loader2 } from 'lucide-react';
import { updateOperatingHours } from '@/actions/operating-hours-actions';
import {
  operatingHoursFormSchema,
  type OperatingHoursFormData,
} from '@/lib/schemas/operating-hours-schema';
import { ActionResult } from '@/lib/utils/action-result';
import { DAYS } from '@/constants/booking';

interface EditOperatingHoursDialogProps {
  operatingHour: {
    uuid: string;
    courtUuid: string;
    courtName: string;
    dayOfWeek: number;
    openTime: string;
    closeTime: string;
    closed: boolean;
  };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditOperatingHoursDialog({
  operatingHour,
  open,
  onOpenChange,
}: EditOperatingHoursDialogProps) {
  const toTimeString = (v: string | Date): string => {
    const pad = (n: number) => String(n).padStart(2, '0');
    if (typeof v === 'string') {
      if (/^\d{2}:\d{2}$/.test(v)) return v;
      const d = new Date(v);
      if (!isNaN(d.getTime())) {
        return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
      }
      return '00:00';
    }
    if (v instanceof Date) {
      return `${pad(v.getHours())}:${pad(v.getMinutes())}`;
    }
    return '00:00';
  };

  const { handleSubmit, control, watch, setValue, setError } =
    useForm<OperatingHoursFormData>({
      resolver: zodResolver(operatingHoursFormSchema),
      defaultValues: {
        courtUuid: operatingHour.courtUuid,
        dayOfWeek: operatingHour.dayOfWeek,
        openTime: toTimeString(operatingHour.openTime),
        closeTime: toTimeString(operatingHour.closeTime),
        closed: operatingHour.closed,
      },
    });

  const closed = watch('closed');

  const [isPending, startTransition] = useTransition();
  const [loginOpen, setLoginOpen] = useState(false);
  const router = useRouter();

  const onSubmit = handleSubmit(async (data: OperatingHoursFormData) => {
    startTransition(async () => {
      const formData = new FormData();
      formData.set('courtUuid', data.courtUuid);
      formData.set('dayOfWeek', String(data.dayOfWeek));
      formData.set('openTime', data.openTime);
      formData.set('closeTime', data.closeTime);
      formData.set('closed', String(data.closed));

      const result = await updateOperatingHours(operatingHour.uuid, formData);

      if (result.type === ActionResult.SUCCESS) {
        showEditSuccess(operatingHour.courtName);
        onOpenChange(false);
        return;
      }

      if (result.type === ActionResult.UNAUTHORIZED) {
        setLoginOpen(true);
        return;
      }

      if (result.type === ActionResult.FORBIDDEN) {
        showErrorToast(result.message);
        router.push('/forbidden');
        return;
      }

      if (result.type === ActionResult.VALIDATION) {
        const formError = result.errors?.form;
        if (formError && formError.length > 0) {
          showFormError(formError.join(' '));
          return;
        }
        Object.entries(result.errors).forEach(([field, messages]) => {
          if (field === 'form') return;
          if (Array.isArray(messages)) {
            messages.forEach((message) => {
              setError(field as keyof OperatingHoursFormData, {
                message,
                type: 'server',
              });
            });
          }
        });
        return;
      }

      if (result.type === ActionResult.UNEXPECTED) {
        showErrorToast(result.message);
      }
    });
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Edit {operatingHour.courtName} — {DAYS[operatingHour.dayOfWeek]} hours
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <input
            type="hidden"
            name="courtUuid"
            value={operatingHour.courtUuid}
          />
          <input
            type="hidden"
            name="dayOfWeek"
            value={String(operatingHour.dayOfWeek)}
          />

          {/* Closed */}
          <Controller
            name="closed"
            control={control}
            render={({ field, fieldState }) => (
              <Field orientation="vertical" data-invalid={fieldState.invalid}>
                <div className="flex items-center gap-2">
                  <Switch
                    id={field.name}
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                  <FieldLabel htmlFor={field.name} className="!mb-0">
                    Closed
                  </FieldLabel>
                </div>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {/* Open Time */}
          <Controller
            name="openTime"
            control={control}
            render={({ field, fieldState }) => (
              <Field orientation="vertical" data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>Open Time</FieldLabel>
                <Input
                  {...field}
                  id={field.name}
                  type="time"
                  disabled={closed}
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {/* Close Time */}
          <Controller
            name="closeTime"
            control={control}
            render={({ field, fieldState }) => (
              <Field orientation="vertical" data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>Close Time</FieldLabel>
                <Input
                  {...field}
                  id={field.name}
                  type="time"
                  disabled={closed}
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <div className="flex justify-end gap-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Saving...
                </>
              ) : (
                'Save Changes'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
      <AlertDialog open={loginOpen} onOpenChange={setLoginOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Login Required</AlertDialogTitle>
            <AlertDialogDescription>
              Please log in to continue.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => router.push('/login')}>
              Log In
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}
