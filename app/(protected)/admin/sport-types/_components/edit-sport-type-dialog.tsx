'use client';

import { useForm, Controller } from 'react-hook-form';
import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { showErrorToast, showSportTypeEditSuccess } from '@/utils/toast-utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Loader2 } from 'lucide-react';
import { updateSportType } from '@/actions/sport-type-actions';
import {
  sportTypeFormSchema,
  type SportTypeFormData,
} from '@/lib/schemas/sport-type-schema';
import type { SportType } from '@/data/sport-type-dto';
import { ActionResult } from '@/utils/action-result';

interface EditSportTypeDialogProps {
  sportType: SportType;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditSportTypeDialog({
  sportType,
  open,
  onOpenChange,
}: EditSportTypeDialogProps) {
  const { handleSubmit, control, setError } = useForm<SportTypeFormData>({
    resolver: zodResolver(sportTypeFormSchema),
    defaultValues: {
      name: sportType.name,
      description: sportType.description ?? '',
    },
  });

  const [isPending, startTransition] = useTransition();

  const onSubmit = handleSubmit(async (data: SportTypeFormData) => {
    try {
      startTransition(async () => {
        const result = await updateSportType(sportType.uuid, data);

        if (result.type === ActionResult.SUCCESS) {
          showSportTypeEditSuccess(data.name);
          onOpenChange(false);
          return;
        }

        if (result.type === ActionResult.VALIDATION) {
          Object.entries(result.errors).forEach(([field, messages]) => {
            if (Array.isArray(messages)) {
              messages.forEach((message) => {
                setError(field as keyof SportTypeFormData, {
                  message,
                  type: 'server',
                });
              });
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
          return;
        }

        if (result.type === ActionResult.UNEXPECTED) {
          showErrorToast(result.message);
          return;
        }
      });
    } catch (error) {
      showErrorToast(
        error instanceof Error
          ? error.message
          : 'Action failed. Please try again.'
      );
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Sport Type</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <Controller
            name="name"
            control={control}
            render={({ field, fieldState }) => (
              <Field orientation="vertical" data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>Name</FieldLabel>
                <Input
                  {...field}
                  id={field.name}
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="description"
            control={control}
            render={({ field, fieldState }) => (
              <Field orientation="vertical" data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>
                  Description{' '}
                  <span className="text-muted-foreground text-xs">
                    (optional)
                  </span>
                </FieldLabel>
                <Input
                  {...field}
                  id={field.name}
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
