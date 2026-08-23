'use client';

import { useForm, Controller } from 'react-hook-form';
import { useState, useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { showErrorToast, showEditSuccess } from '@/utils/toast-utils';
import { Button } from '@/components/ui/button';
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
import { cn } from '@/lib/utils';
import { updateOperatingHours } from '@/actions/operating-hours-actions';
import {
  operatingHoursFormSchema,
  type OperatingHoursFormData,
} from '@/lib/schemas/operating-hours-schema';
import { ActionResult } from '@/utils/action-result';
import { DAYS } from '@/constants/booking';

interface EditOperatingHoursDialogProps {
  operatingHour: {
    uuid: string;
    courtUuid: string;
    courtName: string;
    dayOfWeek: number;
    hours: number[];
    closed: boolean;
  };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const pad = (n: number) => String(n).padStart(2, '0');

export function EditOperatingHoursDialog({
  operatingHour,
  open,
  onOpenChange,
}: EditOperatingHoursDialogProps) {
  const { handleSubmit, control, watch, setError } =
    useForm<OperatingHoursFormData>({
      resolver: zodResolver(operatingHoursFormSchema),
      defaultValues: {
        courtUuid: operatingHour.courtUuid,
        dayOfWeek: operatingHour.dayOfWeek,
        hours: operatingHour.hours,
        closed: operatingHour.closed,
      },
    });

  const closed = watch('closed');
  const hours = watch('hours') ?? [];

  const [isPending, startTransition] = useTransition();
  const [loginOpen, setLoginOpen] = useState(false);
  const router = useRouter();

  const onSubmit = handleSubmit(async (data) => {
    startTransition(async () => {
      try {
        const formData = new FormData();
        formData.set('courtUuid', data.courtUuid);
        formData.set('dayOfWeek', String(data.dayOfWeek));
        data.hours.forEach((h) => formData.append('hours', String(h)));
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
          return;
        }

        if (result.type === ActionResult.UNEXPECTED) {
          showErrorToast(result.message);
        }
      } catch (err) {
        showErrorToast(err instanceof Error ? err.message : 'Network error');
      }
    });
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Edit {operatingHour.courtName} — {DAYS[operatingHour.dayOfWeek]}{' '}
            hours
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
                    Closed all day
                  </FieldLabel>
                </div>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {/* Warning banner */}
          {!closed && hours.length === 0 && (
            <div
              role="status"
              className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-100 dark:border-amber-800"
            >
              ⚠ No hours selected — this day will show as &quot;Closed all
              day&quot; until you pick at least one.
            </div>
          )}

          {/* Hour grid */}
          <Controller
            name="hours"
            control={control}
            render={({ field, fieldState }) => {
              const selected = new Set<number>(field.value ?? []);
              const toggle = (h: number) => {
                const next = new Set(selected);
                if (next.has(h)) next.delete(h);
                else next.add(h);
                field.onChange([...next].sort((a: number, b: number) => a - b));
              };
              return (
                <Field orientation="vertical" data-invalid={fieldState.invalid}>
                  <FieldLabel>Available hours</FieldLabel>
                  <div
                    role="group"
                    aria-label="Available hours"
                    className={cn(
                      'grid grid-cols-6 gap-2',
                      closed && 'opacity-50 pointer-events-none'
                    )}
                  >
                    {HOURS.map((h) => {
                      return (
                        <label
                          key={h}
                          className={cn(
                            'flex h-12 cursor-pointer items-center justify-center rounded-md border text-sm tabular-nums select-none transition-colors',
                            selected.has(h)
                              ? 'border-primary bg-primary text-primary-foreground hover:bg-primary/90'
                              : 'border-border bg-background hover:bg-accent'
                          )}
                        >
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={selected.has(h)}
                            onChange={() => toggle(h)}
                            disabled={closed}
                            aria-label={`${pad(h)}:00`}
                          />
                          {pad(h)}:00
                        </label>
                      );
                    })}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {hours.length} hour{hours.length === 1 ? '' : 's'} selected
                  </p>
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              );
            }}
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
