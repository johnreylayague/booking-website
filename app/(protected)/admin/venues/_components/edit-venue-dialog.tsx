'use client';

import { useForm, Controller } from 'react-hook-form';
import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { showErrorToast, showVenueEditSuccess } from '@/utils/toast-utils';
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
import { updateVenue } from '@/actions/venue-actions';
import {
  venueFormSchema,
  type VenueFormData,
} from '@/lib/schemas/venue-schema';
import type { Venue } from '@/data/venue-dto';
import { ActionResult } from '@/utils/action-result';

interface EditVenueDialogProps {
  venue: Venue;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditVenueDialog({
  venue,
  open,
  onOpenChange,
}: EditVenueDialogProps) {
  const { handleSubmit, control, setError } = useForm<VenueFormData>({
    resolver: zodResolver(venueFormSchema),
    defaultValues: {
      name: venue.name,
      address: venue.address,
      location: venue.location,
      coordinates: venue.coordinates ? JSON.stringify(venue.coordinates) : '',
    },
  });

  const [isPending, startTransition] = useTransition();

  const onSubmit = handleSubmit(async (data: VenueFormData) => {
    try {
      startTransition(async () => {
        const result = await updateVenue(venue.uuid, data);

        if (result.type === ActionResult.SUCCESS) {
          showVenueEditSuccess(data.name);
          onOpenChange(false);
          return;
        }

        if (result.type === ActionResult.VALIDATION) {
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
          <DialogTitle>Edit Venue</DialogTitle>
        </DialogHeader>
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
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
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
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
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
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {/* Coordinates */}
          <Controller
            name="coordinates"
            control={control}
            render={({ field, fieldState }) => (
              <Field orientation="vertical" data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>
                  Coordinates{' '}
                  <span className="text-muted-foreground text-xs">
                    (optional)
                  </span>
                </FieldLabel>
                <Input
                  {...field}
                  id={field.name}
                  placeholder='{"lat":14.5995,"lng":120.9842}'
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
