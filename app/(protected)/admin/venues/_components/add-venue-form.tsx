'use client';

import { useForm, Controller } from 'react-hook-form';
import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { addVenue } from '@/actions/venue-actions';
import { showFormError } from '@/lib/utils/toast-utils';
import {
  venueFormSchema,
  type VenueFormData,
} from '@/lib/schemas/venue-schema';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Loader2 } from 'lucide-react';

interface AddVenueFormProps {
  onSuccess?: () => void;
}

export function AddVenueForm({ onSuccess }: AddVenueFormProps) {
  const { handleSubmit, control, setError } = useForm<VenueFormData>({
    resolver: zodResolver(venueFormSchema),
    defaultValues: {
      name: '',
      address: '',
      location: '',
      coordinates: '',
    },
  });

  const [isPending, startTransition] = useTransition();

  const onSubmit = handleSubmit(async (data: VenueFormData) => {
    startTransition(async () => {
      const formData = new FormData();
      Object.entries(data).forEach(([key, value]) => {
        if (value !== undefined) formData.set(key, value);
      });

      const result = await addVenue(formData);

      if (result?.errors?.form) {
        showFormError(result.errors.form.join(' '));
        return;
      }

      if (result?.errors) {
        Object.entries(result.errors).forEach(([field, messages]) => {
          if (Array.isArray(messages)) {
            messages.forEach((message) => {
              setError(field as keyof VenueFormData, {
                message,
                type: 'server',
              });
            });
          }
        });
        return;
      }

      onSuccess?.();
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {/* Venue Name */}
      <Controller
        name="name"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Venue Name</FieldLabel>
            <Input
              {...field}
              id={field.name}
              placeholder="Downtown Sports Complex"
              aria-invalid={fieldState.invalid}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      {/* Address */}
      <Controller
        name="address"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Address</FieldLabel>
            <Input
              {...field}
              id={field.name}
              placeholder="123 Sports Ave, City"
              aria-invalid={fieldState.invalid}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      {/* Location */}
      <Controller
        name="location"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Location</FieldLabel>
            <Input
              {...field}
              id={field.name}
              placeholder="Metro Manila"
              aria-invalid={fieldState.invalid}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      {/* Coordinates (optional) */}
      <Controller
        name="coordinates"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>
              Coordinates{' '}
              <span className="text-muted-foreground text-xs">(optional)</span>
            </FieldLabel>
            <Input
              {...field}
              id={field.name}
              placeholder='{"lat":14.5995,"lng":120.9842}'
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
            'Add Venue'
          )}
        </Button>
      </div>
    </form>
  );
}
