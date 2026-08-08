'use client';

import { useState, useRef } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { showFormError, showEditSuccess, showErrorToast } from '@/lib/utils/toast-utils';
import { ActionResult } from '@/lib/utils/action-result';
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
  const { handleSubmit, control, getValues } = useForm<CourtFormData>({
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
  // Track selected images via state (drives JSX thumbnails) and a ref (read in onSubmit)
  const [selectedImages, _setSelectedImages] = useState<{ kept: string[]; new: File[] }>({
    kept: court.images,
    new: [],
  });
  const selectedImagesRef = useRef(selectedImages);
  selectedImagesRef.current = selectedImages;

  const setSelectedImages = (updater: { kept: string[]; new: File[] } | ((prev: { kept: string[]; new: File[] }) => { kept: string[]; new: File[] })) => {
    _setSelectedImages((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      selectedImagesRef.current = next;
      return next;
    });
  };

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
      // Append kept existing URLs and new files from state
      // NOTE: do NOT delete 'images' — formData.get('images') returns null after delete,
      // which fails Zod validation. The empty-string from defaultValues passes harmlessly.
      for (const url of selectedImagesRef.current.kept) {
        formData.append('existingImages', url);
      }
      for (const file of selectedImagesRef.current.new) {
        formData.append('images', file);
      }

      const result = await updateCourt(court.uuid, formData);

      if (result && 'type' in result) {
        if (result.type === ActionResult.FORBIDDEN || result.type === ActionResult.UNAUTHORIZED) {
          showErrorToast(result.message);
          return;
        }
        if (result.type === ActionResult.UNEXPECTED) {
          showErrorToast(result.message);
          return;
        }
      }

      if (result && 'success' in result && result.success) {
        showEditSuccess(data.name);
        setSelectedImages({ kept: court.images, new: [] });
        onOpenChange(false);
        return;
      }

      if (result && 'errors' in result && result.errors?.form) {
        showFormError(result.errors.form.join(' '));
        return;
      }
      if (result?.errors && !result.success) {
        const flatErrors = Object.entries(result.errors)
          .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
          .join('; ');
        showFormError(flatErrors || 'Update failed. Please try again.');
        return;
      }
      if (!result?.success) {
        showFormError('Unexpected error. Please try again.');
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
              defaultUrls={court.images}
              maxFiles={8}
              onChange={(kept, newFiles) => setSelectedImages({ kept, new: newFiles })}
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
            <Button
              type="submit"
              disabled={isPending}
            >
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
