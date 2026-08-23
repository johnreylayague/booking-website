'use client';

import { useState, useRef, useTransition } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { showEditSuccess, showErrorToast } from '@/utils/toast-utils';
import { ActionResult } from '@/utils/action-result';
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
import { Loader2, MapPinIcon, ChevronDownIcon } from 'lucide-react';
import { updateCourt } from '@/actions/court-actions';
import {
  courtFormSchema,
  type CourtFormData,
} from '@/lib/schemas/court-schema';
import type { CourtDTO } from '@/data/court-dto';
import type { VenueOption } from '@/data/venue-dto';
import type { SportTypeOption } from '@/data/sport-type-dto';
import { ImageUploadField } from './image-upload-field';

interface EditCourtDialogProps {
  court: CourtDTO;
  venues: VenueOption[];
  sportTypes: SportTypeOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function buildEmbedSrc(lat: number, lng: number): string {
  return `https://www.google.com/maps?q=${lat},${lng}&z=15&output=embed`;
}

export function EditCourtDialog({
  court,
  venues,
  sportTypes,
  open,
  onOpenChange,
}: EditCourtDialogProps) {
  const [mapOpen, setMapOpen] = useState(false);

  const { handleSubmit, control, watch, setError } = useForm<CourtFormData>({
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
      latitude: court.coordinates?.lat?.toString() ?? '',
      longitude: court.coordinates?.lng?.toString() ?? '',
    },
  });

  const watchedLat = watch('latitude');
  const watchedLng = watch('longitude');
  const parsedLat = parseFloat(watchedLat ?? '');
  const parsedLng = parseFloat(watchedLng ?? '');
  const hasCoords = !isNaN(parsedLat) && !isNaN(parsedLng);

  const [formState.isSubmitting, startTransition] = useTransition();
  // Track selected images via state (drives JSX thumbnails) and a ref (read in onSubmit)
  const [selectedImages, _setSelectedImages] = useState<{
    kept: string[];
    new: File[];
  }>({
    kept: court.images,
    new: [],
  });
  const selectedImagesRef = useRef(selectedImages);
  selectedImagesRef.current = selectedImages;

  const setSelectedImages = (
    updater:
      | { kept: string[]; new: File[] }
      | ((prev: { kept: string[]; new: File[] }) => {
          kept: string[];
          new: File[];
        })
  ) => {
    _setSelectedImages((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      selectedImagesRef.current = next;
      return next;
    });
  };

  const onSubmit = handleSubmit(async (data: CourtFormData) => {
    try {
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

        if (result.type === ActionResult.SUCCESS) {
          showEditSuccess(result.court.name);
          setSelectedImages({ kept: court.images, new: [] });
          onOpenChange(false);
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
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
                  type="text"
                  inputMode="decimal"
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
              onChange={(kept, newFiles) =>
                setSelectedImages({ kept, new: newFiles })
              }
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

          {/* Location — collapsible section */}
          <div className="rounded-md border">
            <button
              type="button"
              onClick={() => setMapOpen((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium hover:bg-muted/50"
            >
              <span className="flex items-center gap-2">
                <MapPinIcon className="size-4" />
                Location
              </span>
              <span className="flex items-center gap-2">
                {hasCoords && (
                  <span className="text-xs text-muted-foreground">
                    {parsedLat.toFixed(4)}, {parsedLng.toFixed(4)}
                  </span>
                )}
                <ChevronDownIcon
                  className={`size-4 transition-transform ${mapOpen ? 'rotate-180' : ''}`}
                />
              </span>
            </button>

            {mapOpen && (
              <div className="border-t px-4 pb-4 pt-3">
                <div className="grid grid-cols-2 gap-3">
                  <Controller
                    name="latitude"
                    control={control}
                    render={({ field }) => (
                      <Field orientation="vertical">
                        <FieldLabel htmlFor={field.name}>Latitude</FieldLabel>
                        <Input
                          {...field}
                          id={field.name}
                          type="text"
                          inputMode="decimal"
                          placeholder="-90 to 90"
                          onChange={(e) => {
                            field.onChange(e);
                          }}
                        />
                      </Field>
                    )}
                  />
                  <Controller
                    name="longitude"
                    control={control}
                    render={({ field }) => (
                      <Field orientation="vertical">
                        <FieldLabel htmlFor={field.name}>Longitude</FieldLabel>
                        <Input
                          {...field}
                          id={field.name}
                          type="text"
                          inputMode="decimal"
                          placeholder="-180 to 180"
                          onChange={(e) => {
                            field.onChange(e);
                          }}
                        />
                      </Field>
                    )}
                  />
                </div>

                {hasCoords && (
                  <div className="mt-3 h-[200px] overflow-hidden rounded-lg">
                    <iframe
                      data-testid="edit-court-map-iframe"
                      src={buildEmbedSrc(parsedLat, parsedLng)}
                      className="h-full w-full"
                      style={{ border: 0 }}
                      loading="lazy"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allowFullScreen
                      title="Court location preview"
                    />
                  </div>
                )}

                {!hasCoords && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Enter valid latitude and longitude to see a map preview.
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={formState.isSubmitting}>
              {formState.isSubmitting ? (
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
