# Court Form: React Hook Form + Zod

## Context

The courts admin pages (`AddCourtForm`, `EditCourtDialog`) use manual `useState` for form state with no client-side validation beyond HTML `required` attributes. Server actions (`addCourt`, `updateCourt`) parse `FormData` without schema validation.

## Goal

Refactor courts CRUD forms to use React Hook Form + Zod with shared validation schema between client and server, using shadcn's `Form` component pattern.

---

## 1. Schema Location

**File**: `lib/schemas/court-schema.ts`

Single Zod schema shared by:
- Client-side RHF validation
- Server-side action validation

---

## 2. Zod Schema

```typescript
import { z } from "zod";

export const courtFormSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  sportTypeId: z.string().min(1, "Sport is required"),
  venueId: z.string().min(1, "Venue is required"),
  description: z.string().min(10, "Description must be at least 10 characters"),
  pricePerHour: z
    .string()
    .min(1, "Price is required")
    .refine((v) => !isNaN(parseFloat(v)) && parseFloat(v) >= 0, {
      message: "Price must be a positive number",
    }),
  images: z.string().optional().default(""),
  amenities: z.string().optional().default(""),
  rules: z.string().optional().default(""),
  location: z.string().optional().default(""),
});

export type CourtFormData = z.infer<typeof courtFormSchema>;
```

**Validation notes**:
- `sportTypeId` and `venueId` are strings in form (from Select component) but convert to `number` on submit
- `images`, `amenities`, `rules` kept as comma-separated strings in form, parsed to array on server
- `location` auto-filled from selected venue but user can override

---

## 3. Form Component Architecture

### Pattern: `FormProvider` + `useForm` + `useController`

All forms wrap content in `FormProvider` and use shadcn's `Form` components:
- `Form` — wrapper that connects RHF to shadcn components
- `FormField` — connects a form field to RHF state
- `FormItem` / `FormLabel` / `FormControl` / `FormMessage` — semantic wrapping
- Select components use `useController` via `FormField.render`

### Imports

```typescript
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm } from "react-hook-form";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
```

---

## 4. `AddCourtForm`

```typescript
"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm } from "react-hook-form";
import { courtFormSchema, type CourtFormData } from "@/lib/schemas/court-schema";
import { addCourt } from "@/lib/actions/court-actions";
import { SubmitButton } from "./submit-button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface AddCourtFormProps {
  venues: VenueOption[];
  sportTypes: SportTypeOption[];
  onSuccess?: () => void;
}

export function AddCourtForm({ venues, sportTypes, onSuccess }: AddCourtFormProps) {
  const form = useForm<CourtFormData>({
    resolver: zodResolver(courtFormSchema),
    defaultValues: {
      name: "",
      sportTypeId: sportTypes[0]?.id.toString() || "",
      venueId: venues[0]?.dbId.toString() || "",
      description: "",
      pricePerHour: "",
      images: "",
      amenities: "",
      rules: "",
      location: "",
    },
    mode: "onBlur",
  });

  const onSubmit = async (data: CourtFormData) => {
    const formData = new FormData();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined) formData.set(key, value);
    });
    // Auto-set location from venue
    if (data.venueId) {
      const selectedVenue = venues.find(
        (v) => v.dbId.toString() === data.venueId
      );
      if (selectedVenue) formData.set("location", selectedVenue.address);
    }
    await addCourt(formData);
    onSuccess?.();
  };

  return (
    <FormProvider {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {/* Text Input Field */}
        <FormField
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Court Name</FormLabel>
              <FormControl>
                <Input placeholder="Court 1 - Basketball" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Select Field (sportTypeId) */}
        <FormField
          name="sportTypeId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Sport</FormLabel>
              <Select
                onValueChange={field.onChange}
                defaultValue={field.value}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select sport" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {sportTypes.map((sport) => (
                    <SelectItem key={sport.id} value={sport.id.toString()}>
                      {sport.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Select Field (venueId) */}
        <FormField
          name="venueId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Venue</FormLabel>
              <Select
                onValueChange={field.onChange}
                defaultValue={field.value}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select venue" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {venues.map((venue) => (
                    <SelectItem key={venue.id} value={venue.dbId.toString()}>
                      {venue.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Textarea Field */}
        <FormField
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description</FormLabel>
              <FormControl>
                <Textarea placeholder="Court description..." {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Number Input Field */}
        <FormField
          name="pricePerHour"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Price per Hour ($)</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="50.00"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Optional text fields (images, amenities, rules) follow same pattern */}

        <div className="flex justify-end gap-2 pt-4">
          <SubmitButton label="Add Court" />
        </div>
      </form>
    </FormProvider>
  );
}
```

---

## 5. `EditCourtDialog`

Same shadcn `Form` pattern as `AddCourtForm` with these differences:
- Wrapped in shadcn `Dialog` component
- `defaultValues` pre-populated from `court` prop (including `court.id` for the update call)
- Calls `updateCourt(court.id, formData)` on submit
- Cancel button triggers `onOpenChange(false)`

```typescript
// Key differences from AddCourtForm:

const form = useForm<CourtFormData>({
  resolver: zodResolver(courtFormSchema),
  defaultValues: {
    name: court.name,
    sportTypeId: court.sportTypeDbId?.toString() || "",
    venueId: court.venueDbId?.toString() || "",
    description: court.description,
    pricePerHour: court.pricePerHour.toString(),
    images: court.images.join(", "),
    amenities: court.amenities.join(", "),
    rules: court.rules.join(", "),
    location: court.location,
  },
  mode: "onBlur",
});

const onSubmit = async (data: CourtFormData) => {
  const formData = new FormData();
  Object.entries(data).forEach(([key, value]) => {
    if (value !== undefined) formData.set(key, value);
  });
  if (data.venueId) {
    const selectedVenue = venues.find(
      (v) => v.dbId.toString() === data.venueId
    );
    if (selectedVenue) formData.set("location", selectedVenue.address);
  }
  await updateCourt(court.id, formData);
  onOpenChange(false);
};
```

---

## 6. `FormField` Render Props for Select Fields

Each Select field uses `useController` via `FormField.render`:

```typescript
<FormField
  name="fieldName"
  render={({ field }) => (
    <FormItem>
      <FormLabel>Label</FormLabel>
      <Select onValueChange={field.onChange} defaultValue={field.value}>
        <FormControl>
          <SelectTrigger>
            <SelectValue placeholder="Placeholder" />
          </SelectTrigger>
        </FormControl>
        <SelectContent>
          {options.map((opt) => (
            <SelectItem key={opt.key} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <FormMessage />
    </FormItem>
  )}
/>
```

Key points:
- `field.onChange` — passed to `Select`'s `onValueChange`
- `field.value` — passed to `Select`'s `defaultValue` (not `value`, avoids controlled/uncontrolled warning)
- `FormMessage` — automatically displays validation error from RHF

---

## 7. Server Action Changes

**File**: `lib/actions/court-actions.ts`

```typescript
import { courtFormSchema } from "@/lib/schemas/court-schema";

export async function addCourt(formData: FormData) {
  const rawData = {
    name: formData.get("name"),
    sportTypeId: formData.get("sportTypeId"),
    venueId: formData.get("venueId"),
    description: formData.get("description"),
    pricePerHour: formData.get("pricePerHour"),
    images: formData.get("images"),
    amenities: formData.get("amenities"),
    rules: formData.get("rules"),
    location: formData.get("location"),
  };

  const result = courtFormSchema.safeParse(rawData);

  if (!result.success) {
    const fieldErrors = result.error.flatten().fieldErrors;
    return { success: false, errors: fieldErrors };
  }

  const data = result.data;
  // ... proceed with Prisma create
}
```

Same pattern applied to `updateCourt`.

---

## 8. Error Display

Shadcn `FormMessage` component handles error display:

```tsx
<FormField
  name="name"
  render={({ field }) => (
    <FormItem>
      <FormLabel>Court Name</FormLabel>
      <FormControl>
        <Input {...field} />
      </FormControl>
      <FormMessage />  {/* renders red error text if validation fails */}
    </FormItem>
  )}
/>
```

No global error banner needed for field-level validation. Server errors (e.g., Prisma unique constraint) can use a toast or alert.

---

## 9. Form Flow

```
User fills form
  → onBlur triggers field validation (mode: "onBlur")
  → Submit calls handleSubmit
  → RHF validates all fields via Zod schema
  → If invalid: FormMessage shows inline errors, no server call
  → If valid: create FormData, call server action
  → Server re-validates with same schema
  → Prisma create/update or return errors
```

---

## 10. Files to Change

| File | Change |
|------|--------|
| `lib/schemas/court-schema.ts` | New — shared Zod schema |
| `lib/actions/court-actions.ts` | Add schema validation to `addCourt`, `updateCourt` |
| `app/admin/courts/_components/add-court-form.tsx` | Refactor to shadcn Form + RHF + Zod |
| `app/admin/courts/_components/edit-court-dialog.tsx` | Refactor to shadcn Form + RHF + Zod |
| `app/admin/courts/_components/submit-button.tsx` | No changes needed |

---

## 11. Out of Scope

- Extracting field components to separate files (YAGNI for now)
- Changing Prisma schema or data model
- `operatingHours` input in the form (server sets defaults)
- Adding `useActionState` for server error handling (add later if needed)
