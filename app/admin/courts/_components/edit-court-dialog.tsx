"use client";

import { useActionState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel, FieldError } from "@/components/ui/field";
import { updateCourt } from "@/lib/actions/court-actions";
import type { Court } from "@/lib/types";
import type { VenueOption, SportTypeOption } from "@/lib/queries/court";

interface EditCourtDialogProps {
  court: Court;
  venues: VenueOption[];
  sportTypes: SportTypeOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const initialState = {
  errors: {} as Record<string, string[]>,
  message: "",
  success: false,
};

export function EditCourtDialog({
  court,
  venues,
  sportTypes,
  open,
  onOpenChange,
}: EditCourtDialogProps) {
  const updateWithId = updateCourt.bind(null, court.id);
  const [state, formAction, pending] = useActionState(updateWithId, {
    ...initialState,
    errors: {},
  });

  useEffect(() => {
    if (state?.success) {
      onOpenChange(false);
    }
  }, [state?.success, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Court</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="space-y-4">
          {/* Court Name */}
          <Field orientation="vertical" data-invalid={!!state?.errors?.name}>
            <FieldLabel htmlFor="name">Court Name</FieldLabel>
            <Input
              id="name"
              name="name"
              defaultValue={court.name}
              aria-invalid={!!state?.errors?.name}
            />
            {state?.errors?.name && (
              <FieldError errors={state.errors.name.map(message => ({ message }))} />
            )}
          </Field>

          {/* Sport */}
          <Field orientation="vertical" data-invalid={!!state?.errors?.sportTypeUuid}>
            <FieldLabel htmlFor="sportTypeUuid">Sport</FieldLabel>
            <Select name="sportTypeUuid" defaultValue={court.sportTypeUuid}>
              <SelectTrigger id="sportTypeUuid" aria-invalid={!!state?.errors?.sportTypeUuid}>
                <SelectValue>{sportTypes.find(s => s.uuid === court.sportTypeUuid)?.name || 'Select sport'}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {sportTypes.map((sport) => (
                  <SelectItem key={sport.uuid} value={sport.uuid}>
                    {sport.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {state?.errors?.sportTypeUuid && (
              <FieldError errors={state.errors.sportTypeUuid.map(message => ({ message }))} />
            )}
          </Field>

          {/* Venue */}
          <Field orientation="vertical" data-invalid={!!state?.errors?.venueUuid}>
            <FieldLabel htmlFor="venueUuid">Venue</FieldLabel>
            <Select name="venueUuid" defaultValue={court.venueUuid}>
              <SelectTrigger id="venueUuid" aria-invalid={!!state?.errors?.venueUuid}>
                <SelectValue>{venues.find(v => v.uuid === court.venueUuid)?.name || 'Select venue'}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {venues.map((venue) => (
                  <SelectItem key={venue.uuid} value={venue.uuid}>
                    {venue.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {state?.errors?.venueUuid && (
              <FieldError errors={state.errors.venueUuid.map(message => ({ message }))} />
            )}
          </Field>

          {/* Description */}
          <Field orientation="vertical" data-invalid={!!state?.errors?.description}>
            <FieldLabel htmlFor="description">Description</FieldLabel>
            <Textarea
              id="description"
              name="description"
              defaultValue={court.description}
              aria-invalid={!!state?.errors?.description}
            />
            {state?.errors?.description && (
              <FieldError errors={state.errors.description.map(message => ({ message }))} />
            )}
          </Field>

          {/* Price per Hour */}
          <Field orientation="vertical" data-invalid={!!state?.errors?.pricePerHour}>
            <FieldLabel htmlFor="pricePerHour">Price per Hour ($)</FieldLabel>
            <Input
              id="pricePerHour"
              name="pricePerHour"
              type="number"
              min="0"
              step="0.01"
              defaultValue={court.pricePerHour.toString()}
              aria-invalid={!!state?.errors?.pricePerHour}
            />
            {state?.errors?.pricePerHour && (
              <FieldError errors={state.errors.pricePerHour.map(message => ({ message }))} />
            )}
          </Field>

          {/* Images */}
          <Field orientation="vertical" data-invalid={!!state?.errors?.images}>
            <FieldLabel htmlFor="images">Images URL</FieldLabel>
            <Input
              id="images"
              name="images"
              defaultValue={court.images.join(", ")}
              aria-invalid={!!state?.errors?.images}
            />
            {state?.errors?.images && (
              <FieldError errors={state.errors.images.map(message => ({ message }))} />
            )}
          </Field>

          {/* Amenities */}
          <Field orientation="vertical" data-invalid={!!state?.errors?.amenities}>
            <FieldLabel htmlFor="amenities">Amenities</FieldLabel>
            <Input
              id="amenities"
              name="amenities"
              defaultValue={court.amenities.join(", ")}
              aria-invalid={!!state?.errors?.amenities}
            />
            {state?.errors?.amenities && (
              <FieldError errors={state.errors.amenities.map(message => ({ message }))} />
            )}
          </Field>

          {/* Rules */}
          <Field orientation="vertical" data-invalid={!!state?.errors?.rules}>
            <FieldLabel htmlFor="rules">Rules</FieldLabel>
            <Input
              id="rules"
              name="rules"
              defaultValue={court.rules.join(", ")}
              aria-invalid={!!state?.errors?.rules}
            />
            {state?.errors?.rules && (
              <FieldError errors={state.errors.rules.map(message => ({ message }))} />
            )}
          </Field>

          {/* Location - hidden, auto-set from venue */}
          <input type="hidden" name="location" value={court.location} />

          <div className="flex justify-end gap-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving..." : "Save Changes"}
            </Button>
          </div>

          {state?.message && (
            <p aria-live="polite" className="text-sm text-muted-foreground">
              {state.message}
            </p>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}