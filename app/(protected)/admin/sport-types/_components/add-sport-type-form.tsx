'use client';

import { useForm, Controller } from 'react-hook-form';
import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { showErrorToast, showSuccessToast } from '@/lib/utils/toast-utils';
import { addSportType } from '@/actions/sport-type-actions';
import {
  sportTypeFormSchema,
  type SportTypeFormData,
} from '@/app/(protected)/admin/sport-types/_schema/sport-type-schema';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Loader2 } from 'lucide-react';

interface AddSportTypeFormProps {
  onSuccess?: () => void;
}

export function AddSportTypeForm({ onSuccess }: AddSportTypeFormProps) {
  const { handleSubmit, control, setError } = useForm<SportTypeFormData>({
    resolver: zodResolver(sportTypeFormSchema),
    defaultValues: {
      name: '',
      description: '',
    },
  });

  const [isPending, startTransition] = useTransition();

  const onSubmit = handleSubmit(async (data: SportTypeFormData) => {
    try {
      startTransition(async () => {
        const result = await addSportType(data);

        if (result.type === 'success') {
          showSuccessToast(`Sport type ${result.sportType.name} created`);
          onSuccess?.();
          return;
        }

        if (result.type === 'validation') {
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

        if (result.type === 'unauthorized') {
          showErrorToast(result.message);
          return;
        }

        if (result.type === 'forbidden') {
          showErrorToast(result.message);
          return;
        }

        if (result.type === 'unexpected') {
          showErrorToast(result.message);
          return;
        }
      });
    } catch (error) {
      showErrorToast(
        error instanceof Error ? error.message : 'Action failed. Please try again.'
      );
    }
  });

  return (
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
              placeholder="Basketball"
              aria-invalid={fieldState.invalid}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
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
              <span className="text-muted-foreground text-xs">(optional)</span>
            </FieldLabel>
            <Input
              {...field}
              id={field.name}
              placeholder="Outdoor basketball court"
              aria-invalid={fieldState.invalid}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      <div className="flex justify-end gap-2 pt-4">
        <Button type="submit" disabled={isPending}>
          {isPending ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Adding...
            </>
          ) : (
            'Add Sport Type'
          )}
        </Button>
      </div>
    </form>
  );
}
