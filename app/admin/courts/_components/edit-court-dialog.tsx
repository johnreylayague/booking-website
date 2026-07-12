'use client';

import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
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
import { updateCourt } from '@/lib/actions/court-actions';
import {
  courtFormSchema,
  type CourtFormData,
} from '@/lib/schemas/court-schema';
import { SubmitButton } from './submit-button';
import type { Court } from '@/lib/types';
import type { VenueOption, SportTypeOption } from '@/lib/queries/court';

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
      images: court.images.join(', '),
      amenities: court.amenities.join(', '),
      rules: court.rules.join(', '),
      location: court.location,
    },
  });

  const onSubmit = handleSubmit(async (data: CourtFormData) => {
    const formData = new FormData();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined) formData.set(key, value);
    });
    if (data.venueUuid) {
      const selectedVenue = venues.find((v) => v.uuid === data.venueUuid);
      if (selectedVenue) formData.set('location', selectedVenue.address);
    }
    await updateCourt(court.id, formData);
    onOpenChange(false);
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
              const selectedSport = sportTypes.find(s => s.uuid === field.value);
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
                      <SelectValue>{selectedSport?.name || 'Select sport'}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {sportTypes.map((sport) => (
                        <SelectItem key={sport.uuid} value={sport.uuid}>
                          {sport.name}
                        </SelectItem>
                      ))}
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
              const selectedVenue = venues.find(v => v.uuid === field.value);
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
                      <SelectValue>{selectedVenue?.name || 'Select venue'}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {venues.map((venue) => (
                        <SelectItem key={venue.uuid} value={venue.uuid}>
                          {venue.name}
                        </SelectItem>
                      ))}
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
          <Controller
            name="images"
            control={control}
            render={({ field, fieldState }) => (
              <Field orientation="vertical" data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>Images URL</FieldLabel>
                <Input
                  {...field}
                  id={field.name}
                  placeholder="https://example.com/image1.jpg, https://example.com/image2.jpg"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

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
                  placeholder="No food, No smoking (comma-separated)"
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
            <SubmitButton label="Save Changes" />
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
