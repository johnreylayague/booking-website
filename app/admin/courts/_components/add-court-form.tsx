"use client";

import { useActionState, useEffect } from "react";
import { addCourt } from "@/lib/actions/court-actions";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Field, FieldLabel, FieldError } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import type { VenueOption, SportTypeOption } from "@/lib/queries/court";

interface AddCourtFormProps {
  venues: VenueOption[];
  sportTypes: SportTypeOption[];
  onSuccess?: () => void;
}

const initialState = {
  errors: {} as Record<string, string[]>,
  message: "",
  success: false,
};

export function AddCourtForm({
  venues,
  sportTypes,
  onSuccess,
}: AddCourtFormProps) {
  const [state, formAction, pending] = useActionState(addCourt, initialState);

  useEffect(() => {
    if (state?.success) {
      onSuccess?.();
    }
  }, [state?.success, onSuccess]);

  return (
    <form action={formAction} className="space-y-4">
      {/* Court Name */}
      <Field orientation="vertical" data-invalid={!!state?.errors?.name}>
        <FieldLabel htmlFor="name">Court Name</FieldLabel>
        <Input
          id="name"
          name="name"
          placeholder="Court 1 - Basketball"
          aria-invalid={!!state?.errors?.name}
        />
        {state?.errors?.name && (
          <FieldError errors={state.errors.name.map(message => ({ message }))} />
        )}
      </Field>

      {/* Sport */}
      <Field orientation="vertical" data-invalid={!!state?.errors?.sportTypeUuid}>
        <FieldLabel htmlFor="sportTypeUuid">Sport</FieldLabel>
        <Select name="sportTypeUuid" defaultValue="">
          <SelectTrigger id="sportTypeUuid" aria-invalid={!!state?.errors?.sportTypeUuid}>
            <SelectValue placeholder="Select sport" />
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
        <Select name="venueUuid" defaultValue="">
          <SelectTrigger id="venueUuid" aria-invalid={!!state?.errors?.venueUuid}>
            <SelectValue placeholder="Select venue" />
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
          placeholder="Court description..."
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
          placeholder="50.00"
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
          placeholder="https://example.com/image1.jpg, https://example.com/image2.jpg"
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
          placeholder="Parking, Restroom, Lighting (comma-separated)"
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
          placeholder="No food, No smoking (comma-separated)"
          aria-invalid={!!state?.errors?.rules}
        />
        {state?.errors?.rules && (
          <FieldError errors={state.errors.rules.map(message => ({ message }))} />
        )}
      </Field>

      {/* Location - hidden, auto-set from venue */}
      <input type="hidden" name="location" value="" />

      <div className="flex justify-end gap-2 pt-4">
        <Button type="submit" disabled={pending}>
          {pending ? "Adding..." : "Add Court"}
        </Button>
      </div>

      {state?.message && (
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {state.message}
        </p>
      )}
    </form>
  );
}
