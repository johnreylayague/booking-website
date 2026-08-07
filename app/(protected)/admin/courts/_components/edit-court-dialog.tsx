'use client';

import { useRef } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { showFormError, showEditSuccess } from '@/lib/utils/toast-utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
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
import { updateCourt } from '@/actions/court-actions';
import {
  courtFormSchema,
  type CourtFormData,
} from '@/lib/schemas/court-schema';
import type { Court } from '@/lib/types';
import type { VenueOption } from '@/lib/queries/venue';
import type { SportTypeOption } from '@/lib/queries/sport-type';
import { ImageUploadField } from './image-upload-field';

interface EditCourtDialogProps {
  court: Court;
  venues: VenueOption[];
  sportTypes: SportTypeOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditCourtDialog({
  court,
  venues,
  sportTypes,
  open,
  onOpenChange,
}: EditCourtDialogProps) {
  const { handleSubmit, control } = useForm<CourtFormData>({
    resolver: zodResolver(courtFormSchema),
    defaultValues: {
      name: court.name,
      sportTypeUuid: court.sportTypeUuid,
      venueUuid: court.venueUuid,
      description: court.description,
      pricePerHour: court.pricePerHour.toString(),
      images: '',
      amenities: court.amenities.join(', '),
      rules: court.rules.join(', '),
      location: court.location,
    },
  });

  const [isPending, startTransition] = useTransition();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // eslint-disable-next-line react-hooks/refs -- fileInputRef is only dereferenced in the event handler, not during render
  const onSubmit = handleSubmit(async (data: CourtFormData) => {
    startTransition(async () => {
      const formData = new FormData();
      Object.entries(data).forEach(([key, value]) => {
        if (value !== undefined) formData.set(key, value);
      });
      if (data.venueUuid) {
        const selectedVenue = venues.find((v) => v.uuid === data.venueUuid);
        if (selectedVenue) formData.set('location', selectedVenue.address);
      }

      // Append actual new files from the hidden file input
      const files = fileInputRef.current?.files;
      if (files) {
        for (let i = 0; i < files.length; i++) {
          formData.append('images', files[i]);
        }
      }

      // Append existing kept URLs (court.images) — one per URL so server's getAll works
      for (const url of court.images) {
        formData.append('existingImages', url);
      }

      const result = await updateCourt(court.uuid, formData);
      if (result?.success) {
        showEditSuccess(data.name);
        if (fileInputRef.current) fileInputRef.current.value = '';
        onOpenChange(false);
        return;
      }
      if (result?.errors?.form) {
        showFormError(result.errors.form.join(' '));
        return;
      }
    });
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Court</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          {/* Court Name */}
          <Controller
            name="name"
            control={control}
            render={({ field, fieldState }) => (
              <Field orientation="vertical" data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>Court Name</FieldLabel>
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

          {/* Sport */}
          <Controller
            name="sportTypeUuid"
            control={control}
            render={({ field, fieldState }) => {
              const selectedSport = sportTypes.find(
                (s) => s.uuid === field.value
              );
              return (
                <Field orientation="vertical" data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name}>Sport</FieldLabel>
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
                        {selectedSport?.name || 'Select sport'}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {sportTypes.map((sport) => {
  return (
                        <SelectItem key={sport.uuid} value={sport.uuid}>
                          {sport.name}
                        </SelectItem>
                      );
})}
                    </SelectContent>
                  </Select>
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              );
            }}
          />

          {/* Venue */}
          <Controller
            name="venueUuid"
            control={control}
            render={({ field, fieldState }) => {
              const selectedVenue = venues.find((v) => v.uuid === field.value);
              return (
                <Field orientation="vertical" data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name}>Venue</FieldLabel>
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
                        {selectedVenue?.name || 'Select venue'}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {venues.map((venue) => {
  return (
                        <SelectItem key={venue.uuid} value={venue.uuid}>
                          {venue.name}
                        </SelectItem>
                      );
})}
                    </SelectContent>
                  </Select>
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              );
            }}
          />

          {/* Description */}
          <Controller
            name="description"
            control={control}
            render={({ field, fieldState }) => (
              <Field orientation="vertical" data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>Description</FieldLabel>
                <Textarea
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

          {/* Price per Hour */}
          <Controller
            name="pricePerHour"
            control={control}
            render={({ field, fieldState }) => (
              <Field orientation="vertical" data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>Price per Hour ($)</FieldLabel>
                <Input
                  {...field}
                  id={field.name}
                  type="number"
                  min="0"
                  step="0.01"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {/* Images */}
          <Field orientation="vertical">
            <FieldLabel>Images</FieldLabel>
            <ImageUploadField
              name="images"
              fileInputRef={fileInputRef}
              defaultUrls={court.images}
              maxFiles={8}
            />
          </Field>

          {/* Amenities */}
          <Controller
            name="amenities"
            control={control}
            render={({ field, fieldState }) => (
              <Field orientation="vertical" data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>Amenities</FieldLabel>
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

          {/* Rules */}
          <Controller
            name="rules"
            control={control}
            render={({ field, fieldState }) => (
              <Field orientation="vertical" data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>Rules</FieldLabel>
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
