'use client';

import { useState, useTransition } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { addCourt } from '@/actions/court-actions';
import { showErrorToast, showSuccessToast } from '@/utils/toast-utils';
import { ActionResult } from '@/utils/action-result';
import {
  courtFormSchema,
  type CourtFormData,
} from '@/lib/schemas/court-schema';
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
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Loader2 } from 'lucide-react';
import type { VenueOption } from '@/data/venue-dto';
import type { SportTypeOption } from '@/data/sport-type-dto';
import { ImageUploadField } from './image-upload-field';

interface AddCourtFormProps {
  venues: VenueOption[];
  sportTypes: SportTypeOption[];
  onSuccess?: () => void;
}

export function AddCourtForm({
  venues,
  sportTypes,
  onSuccess,
}: AddCourtFormProps) {
  const { handleSubmit, control, setError, formState } = useForm<CourtFormData>(
    {
      resolver: zodResolver(courtFormSchema),
      defaultValues: {
        name: 'Court 1 - Basketball',
        sportTypeUuid: sportTypes[0]?.uuid ?? '',
        venueUuid: venues[0]?.uuid ?? '',
        description: 'Full-court basketball court with indoor lighting',
        pricePerHour: '50',
        images: '',
        amenities: 'Parking, Restroom, Lighting, Water Fountain',
        rules: 'No food, No smoking, Wear athletic shoes',
        location: '',
      },
    }
  );

  const [formState.isSubmitting, startTransition] = useTransition();
  // Track selected images so the form can append them to FormData on submit
  const [selectedImages, setSelectedImages] = useState<{
    kept: string[];
    new: File[];
  }>({
    kept: [],
    new: [],
  });

  const onSubmit = handleSubmit(async (data: CourtFormData) => {
    try {
      startTransition(async () => {
        const formData = new FormData();
        // Set non-image fields
        Object.entries(data).forEach(([key, value]) => {
          if (value !== undefined) formData.set(key, value);
        });

        if (data.venueUuid) {
          const selectedVenue = venues.find((v) => v.uuid === data.venueUuid);
          if (selectedVenue) formData.set('location', selectedVenue.address);
        }

        // Append kept existing URLs and new file uploads — server reads them via
        // formData.getAll('existingImages') (strings) and formData.getAll('images') (Files)
        for (const url of selectedImages.kept) {
          formData.append('existingImages', url);
        }
        for (const file of selectedImages.new) {
          formData.append('images', file);
        }

        const result = await addCourt(formData);

        if (result.type === ActionResult.SUCCESS) {
          showSuccessToast(`Court ${result.court.name} created`);
          setSelectedImages({ kept: [], new: [] });
          onSuccess?.();
          return;
        }

        if (result.type === ActionResult.VALIDATION) {
          Object.entries(result.errors).forEach(([field, messages]) => {
            if (Array.isArray(messages)) {
              messages.forEach((message) => {
                setError(field as keyof CourtFormData, {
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
        (error as Error)?.message ?? 'Action failed. Please try again.'
      );
    }
  });

  return (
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
              placeholder="Court 1 - Basketball"
              aria-invalid={fieldState.invalid}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      {/* Sport */}
      <Controller
        name="sportTypeUuid"
        control={control}
        render={({ field, fieldState }) => {
          const selectedSport = sportTypes.find((s) => s.uuid === field.value);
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
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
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
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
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
              placeholder="Court description..."
              aria-invalid={fieldState.invalid}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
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
              type="text"
              inputMode="decimal"
              placeholder="50.00"
              aria-invalid={fieldState.invalid}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      {/* Images */}
      <Field orientation="vertical">
        <FieldLabel>Images</FieldLabel>
        <ImageUploadField
          name="images"
          maxFiles={8}
          onChange={(kept, newFiles) => {
            setSelectedImages({ kept, new: newFiles });
          }}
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
              placeholder="Parking, Restroom, Lighting (comma-separated)"
              aria-invalid={fieldState.invalid}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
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
              placeholder="No food, No smoking (comma-separated)"
              aria-invalid={fieldState.invalid}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      <div className="flex justify-end gap-2 pt-4">
        <Button type="submit" disabled={formState.isSubmitting || formState.isSubmitting}>
          {formState.isSubmitting || formState.isSubmitting ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Adding...
            </>
          ) : (
            'Add Court'
          )}
        </Button>
      </div>
    </form>
  );
}
