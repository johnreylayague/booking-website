# Court Forms: useActionState Refactor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor `add-court-form.tsx` and `edit-court-dialog.tsx` to use React's `useActionState` with server-side Zod validation, replacing `react-hook-form`.

**Architecture:** Server actions accept `prevState` as first parameter and return `CourtFormState`. Client components use native `<form action>` with `useActionState` hook. Server-side Zod validation provides errors, client displays them inline.

**Tech Stack:** React `useActionState`, Next.js Server Actions, Zod validation (existing), Prisma (existing)

---

## File Map

| File | Action | Purpose |
|------|--------|---------|
| `lib/actions/court-actions.ts` | Modify | Update signatures to `(prevState, formData)` |
| `lib/schemas/court-schema.ts` | Modify | Export `CourtFormState` type |
| `app/admin/courts/_components/add-court-form.tsx` | Modify | Replace RHF with `useActionState` |
| `app/admin/courts/_components/edit-court-dialog.tsx` | Modify | Same refactor, use `bind` for UUID |
| `app/admin/courts/_components/submit-button.tsx` | Delete | Replaced by `pending` from `useActionState` |

---

## Tasks

### Task 1: Export CourtFormState type and update server action signatures

**Files:**
- Modify: `lib/schemas/court-schema.ts`
- Modify: `lib/actions/court-actions.ts`

- [ ] **Step 1: Add CourtFormState type to schema file**

Add to `lib/schemas/court-schema.ts`:

```ts
export type CourtFormState = {
  errors?: Record<string, string[]>;
  message?: string;
  success?: boolean;
} | null;
```

- [ ] **Step 2: Update addCourt signature and return types**

Modify `lib/actions/court-actions.ts` - replace the `addCourt` function:

```ts
import { courtFormSchema, type CourtFormState } from "@/lib/schemas/court-schema";

export async function addCourt(
  prevState: CourtFormState,
  formData: FormData
): Promise<CourtFormState> {
  const rawData = {
    name: formData.get("name"),
    sportTypeUuid: formData.get("sportTypeUuid"),
    venueUuid: formData.get("venueUuid"),
    description: formData.get("description"),
    pricePerHour: formData.get("pricePerHour"),
    images: formData.get("images"),
    amenities: formData.get("amenities"),
    rules: formData.get("rules"),
    location: formData.get("location"),
  };

  const result = courtFormSchema.safeParse(rawData);

  if (!result.success) {
    return { errors: result.error.flatten().fieldErrors };
  }

  const data = result.data;

  const sportTypeDbRecord = await prisma.sportType.findUnique({ where: { uuid: data.sportTypeUuid } });
  if (!sportTypeDbRecord) return { errors: { sportTypeUuid: ['Sport type not found'] } };
  const sportTypeId = sportTypeDbRecord.id;

  const venueDbRecord = await prisma.venue.findUnique({ where: { uuid: data.venueUuid } });
  if (!venueDbRecord) return { errors: { venueUuid: ['Venue not found'] } };
  const venueId = venueDbRecord.id;

  const pricePerHour = parseFloat(data.pricePerHour);
  const images = data.images ? data.images.split(",").map((s) => s.trim()) : [];
  const amenities = data.amenities ? data.amenities.split(",").map((s) => s.trim()) : [];
  const rules = data.rules ? data.rules.split(",").map((s) => s.trim()) : [];

  const operatingHours = [
    { dayOfWeek: 0, openTime: "08:00", closeTime: "20:00", closed: true },
    { dayOfWeek: 1, openTime: "06:00", closeTime: "22:00", closed: false },
    { dayOfWeek: 2, openTime: "06:00", closeTime: "22:00", closed: false },
    { dayOfWeek: 3, openTime: "06:00", closeTime: "22:00", closed: false },
    { dayOfWeek: 4, openTime: "06:00", closeTime: "22:00", closed: false },
    { dayOfWeek: 5, openTime: "06:00", closeTime: "22:00", closed: false },
    { dayOfWeek: 6, openTime: "06:00", closeTime: "22:00", closed: false },
  ];

  await prisma.court.create({
    data: {
      name: data.name,
      sportTypeId,
      venueId,
      description: data.description,
      pricePerHour,
      images,
      amenities,
      rules,
      location: data.location,
      operatingHours: {
        create: operatingHours.map((oh) => ({
          dayOfWeek: oh.dayOfWeek,
          openTime: new Date(`1970-01-01T${oh.openTime}:00`),
          closeTime: new Date(`1970-01-01T${oh.closeTime}:00`),
          closed: oh.closed,
        })),
      },
    },
  });

  revalidatePath("/admin/courts");
  revalidatePath("/");

  return { message: "Court created successfully", success: true };
}
```

- [ ] **Step 3: Update updateCourt signature and return types**

Modify the `updateCourt` function in the same file:

```ts
export async function updateCourt(
  courtUuid: string,
  prevState: CourtFormState,
  formData: FormData
): Promise<CourtFormState> {
  const rawData = {
    name: formData.get("name"),
    sportTypeUuid: formData.get("sportTypeUuid"),
    venueUuid: formData.get("venueUuid"),
    description: formData.get("description"),
    pricePerHour: formData.get("pricePerHour"),
    images: formData.get("images"),
    amenities: formData.get("amenities"),
    rules: formData.get("rules"),
    location: formData.get("location"),
  };

  const result = courtFormSchema.safeParse(rawData);

  if (!result.success) {
    return { errors: result.error.flatten().fieldErrors };
  }

  const data = result.data;

  const sportTypeDbRecord = await prisma.sportType.findUnique({ where: { uuid: data.sportTypeUuid } });
  if (!sportTypeDbRecord) return { errors: { sportTypeUuid: ['Sport type not found'] } };
  const sportTypeId = sportTypeDbRecord.id;

  const venueDbRecord = await prisma.venue.findUnique({ where: { uuid: data.venueUuid } });
  if (!venueDbRecord) return { errors: { venueUuid: ['Venue not found'] } };
  const venueId = venueDbRecord.id;

  const pricePerHour = parseFloat(data.pricePerHour);
  const images = data.images ? data.images.split(",").map((s) => s.trim()) : [];
  const amenities = data.amenities ? data.amenities.split(",").map((s) => s.trim()) : [];
  const rules = data.rules ? data.rules.split(",").map((s) => s.trim()) : [];

  await prisma.court.update({
    where: { uuid: courtUuid },
    data: {
      name: data.name,
      sportTypeId,
      venueId,
      description: data.description,
      pricePerHour,
      images,
      amenities,
      rules,
      location: data.location,
    },
  });

  revalidatePath("/admin/courts");
  revalidatePath("/");

  return { message: "Court updated successfully", success: true };
}
```

- [ ] **Step 4: Commit**

```bash
git add lib/schemas/court-schema.ts lib/actions/court-actions.ts
git commit -m "feat(court-actions): update signatures for useActionState with prevState

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

### Task 2: Refactor add-court-form.tsx to useActionState

**Files:**
- Modify: `app/admin/courts/_components/add-court-form.tsx`

- [ ] **Step 1: Replace the entire add-court-form.tsx content**

```tsx
"use client";

import { useActionState } from "react";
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

  const handleSuccess = state?.success;
  if (handleSuccess) {
    onSuccess?.();
  }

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
          <FieldError errors={state.errors.name} />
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
          <FieldError errors={state.errors.sportTypeUuid} />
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
          <FieldError errors={state.errors.venueUuid} />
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
          <FieldError errors={state.errors.description} />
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
          <FieldError errors={state.errors.pricePerHour} />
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
          <FieldError errors={state.errors.images} />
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
          <FieldError errors={state.errors.amenities} />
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
          <FieldError errors={state.errors.rules} />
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
```

- [ ] **Step 2: Verify dev server shows form renders correctly**

Visit http://localhost:3000/admin/courts and verify the Add Court form renders without errors.

- [ ] **Step 3: Commit**

```bash
git add app/admin/courts/_components/add-court-form.tsx
git commit -m "feat(court-forms): refactor add-court-form to useActionState

- Remove react-hook-form dependency
- Use native form action with useActionState
- Server-side Zod validation

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

### Task 3: Refactor edit-court-dialog.tsx to useActionState with bind

**Files:**
- Modify: `app/admin/courts/_components/edit-court-dialog.tsx`

- [ ] **Step 1: Replace the entire edit-court-dialog.tsx content**

```tsx
"use client";

import { useActionState } from "react";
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
  const updateWithId = updateCourt.bind(null, court.uuid);
  const [state, formAction, pending] = useActionState(updateWithId, {
    ...initialState,
    errors: {},
  });

  const handleSuccess = state?.success;
  if (handleSuccess) {
    onOpenChange(false);
  }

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
              <FieldError errors={state.errors.name} />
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
              <FieldError errors={state.errors.sportTypeUuid} />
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
              <FieldError errors={state.errors.venueUuid} />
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
              <FieldError errors={state.errors.description} />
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
              <FieldError errors={state.errors.pricePerHour} />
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
              <FieldError errors={state.errors.images} />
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
              <FieldError errors={state.errors.amenities} />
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
              <FieldError errors={state.errors.rules} />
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
```

- [ ] **Step 2: Verify dev server shows edit dialog renders correctly**

Visit http://localhost:3000/admin/courts, click Edit on a court, verify dialog opens without errors.

- [ ] **Step 3: Commit**

```bash
git add app/admin/courts/_components/edit-court-dialog.tsx
git commit -m "feat(court-forms): refactor edit-court-dialog to useActionState

- Use bind to pass courtUuid to updateCourt
- Native form action pattern
- Close dialog on success

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

### Task 4: Delete submit-button.tsx

**Files:**
- Delete: `app/admin/courts/_components/submit-button.tsx`

- [ ] **Step 1: Delete the file**

```bash
rm app/admin/courts/_components/submit-button.tsx
```

- [ ] **Step 2: Commit**

```bash
git add app/admin/courts/_components/submit-button.tsx
git commit -m "chore(court-forms): remove submit-button no longer needed

useActionState pending state replaces useFormStatus pattern

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

### Task 5: Verify end-to-end

- [ ] **Step 1: Test add court flow**

Visit http://localhost:3000/admin/courts, click "Add Court", fill form, submit. Verify:
- Button shows "Adding..." during submission
- Success message appears
- Form closes
- New court appears in list

- [ ] **Step 2: Test edit court flow**

Visit http://localhost:3000/admin/courts, click Edit on a court, modify fields, submit. Verify:
- Button shows "Saving..." during submission
- Success message appears
- Dialog closes
- Changes reflected in list

- [ ] **Step 3: Test validation errors**

Submit empty form or invalid data. Verify:
- Errors display inline per field
- No console errors

- [ ] **Step 4: Final commit for any last changes**

---

## Spec Self-Review Checklist

- [ ] CourtFormState type is exported from schema file
- [ ] addCourt signature is `(prevState, formData) => Promise<CourtFormState>`
- [ ] updateCourt signature is `(courtUuid, prevState, formData) => Promise<CourtFormState>`
- [ ] useActionState used in both form components
- [ ] Native `<form action={formAction}>` used (no onSubmit)
- [ ] `bind` used for edit form to pass courtUuid
- [ ] Error display uses `state.errors?.fieldName`
- [ ] Pending state used for button disabled
- [ ] Success closes dialog/calls onSuccess
- [ ] submit-button.tsx deleted
