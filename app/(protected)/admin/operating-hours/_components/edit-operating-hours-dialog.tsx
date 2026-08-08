'use client';

import { useForm, Controller } from 'react-hook-form';
import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { showFormError, showEditSuccess } from '@/lib/utils/toast-utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Loader2 } from 'lucide-react';
import { updateOperatingHours } from '@/actions/operating-hours-actions';
import {
  operatingHoursFormSchema,
  type OperatingHoursFormData,
} from '@/lib/schemas/operating-hours-schema';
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
  courts: { uuid: string; name: string }[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditOperatingHoursDialog({
  operatingHour,
  courts,
  open,
  onOpenChange,
}: EditOperatingHoursDialogProps) {
  // Defensively format times to HH:mm strings. Handles:
  // - Plain "HH:mm" strings: returned as-is (DTO format from formatTimeOfDay).
  // - ISO strings from Next.js RSC serialization (e.g. "1970-01-01T06:00:00.000Z"):
  //   parsed as UTC so the Z-suffix does not shift the hour.
  // - Raw Date objects: extracted via getHours/getMinutes (local TZ, harmless fallback).
  const toTimeString = (v: string | Date): string => {
    const pad = (n: number) => String(n).padStart(2, '0');

    // DTO already returns "HH:mm" strings via formatTimeOfDay.
    if (typeof v === 'string') {
      if (/^\d{2}:\d{2}$/.test(v)) return v;
      // ISO string fallback (e.g. "1970-01-01T06:00:00.000Z" from RSC).
      const d = new Date(v);
      if (!isNaN(d.getTime())) {
        return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
      }
      return '00:00';
    }

    // Raw Date object (defensive — not currently exercised, but harmless).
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

  const onSubmit = handleSubmit(async (data: OperatingHoursFormData) => {
    startTransition(async () => {
      const formData = new FormData();
      formData.set('courtUuid', data.courtUuid);
      formData.set('dayOfWeek', String(data.dayOfWeek));
      formData.set('openTime', data.openTime);
      formData.set('closeTime', data.closeTime);
      formData.set('closed', String(data.closed));

      const result = await updateOperatingHours(operatingHour.uuid, formData);

      if (result?.success) {
        showEditSuccess(operatingHour.courtName);
        onOpenChange(false);
        return;
      }

      if (result?.errors?.form) {
        showFormError(result.errors.form.join(' '));
        return;
      }

      if (result?.errors) {
        Object.entries(result.errors).forEach(([field, messages]) => {
          if (Array.isArray(messages)) {
            messages.forEach((message) => {
              setError(field as keyof OperatingHoursFormData, {
                message,
                type: 'server',
              });
            });
          }
        });
      }
    });
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Operating Hours</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          {/* Court */}
          <Controller
            name="courtUuid"
            control={control}
            render={({ field, fieldState }) => (
              <Field orientation="vertical" data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>Court</FieldLabel>
                <Select
                  name={field.name}
                  value={field.value}
                  onValueChange={field.onChange}
                >
                  <SelectTrigger
                    id={field.name}
                    aria-invalid={fieldState.invalid}
                  >
                    <SelectValue>
                      {courts.find((c) => c.uuid === field.value)?.name ||
                        'Select court'}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {courts.map((court) => {
  return (
                      <SelectItem key={court.uuid} value={court.uuid}>
                        {court.name}
                      </SelectItem>
                    );
})}
                  </SelectContent>
                </Select>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {/* Day of Week */}
          <Controller
            name="dayOfWeek"
            control={control}
            render={({ field, fieldState }) => (
              <Field orientation="vertical" data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>Day of Week</FieldLabel>
                <Select
                  name={field.name}
                  value={String(field.value)}
                  onValueChange={(v) => field.onChange(Number(v))}
                >
                  <SelectTrigger
                    id={field.name}
                    aria-invalid={fieldState.invalid}
                  >
                    <SelectValue>
                      {DAYS[field.value] ?? 'Select day'}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {DAYS.map((day, index) => {
  return (
                      <SelectItem key={index} value={String(index)}>
                        {day}
                      </SelectItem>
                    );
})}
                  </SelectContent>
                </Select>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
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
    </Dialog>
  );
}
