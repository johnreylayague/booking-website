# Court Form RHF + Zod Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor `AddCourtForm` and `EditCourtDialog` to use React Hook Form + Zod with shared schema, replacing manual `useState` form management.

**Architecture:** Create `lib/schemas/court-schema.ts` as single Zod schema source. Add shadcn `Form` components. Refactor both forms to use `FormProvider` + `FormField` + `useController`. Add schema validation to server actions.

**Tech Stack:** react-hook-form, @hookform/resolvers, zod, shadcn/ui form components

---

## File Map

| File | Action |
|------|--------|
| `components/ui/form.tsx` | Create — shadcn Form component |
| `lib/schemas/court-schema.ts` | Create — shared Zod schema |
| `lib/actions/court-actions.ts` | Modify — add schema validation |
| `app/admin/courts/_components/add-court-form.tsx` | Modify — refactor to RHF + Zod |
| `app/admin/courts/_components/edit-court-dialog.tsx` | Modify — refactor to RHF + Zod |

---

## Task 1: Add shadcn Form component

**Files:**
- Create: `components/ui/form.tsx`

- [ ] **Step 1: Check existing shadcn form component**

Read `components/ui/field.tsx` to understand if a custom form pattern already exists in this project.

```bash
cat components/ui/field.tsx
```

- [ ] **Step 2: Add shadcn form component**

Run the shadcn add command for form:

```bash
npx shadcn@latest add form -y
```

This creates `components/ui/form.tsx` with `Form`, `FormControl`, `FormDescription`, `FormField`, `FormItem`, `FormLabel`, `FormMessage`.

- [ ] **Step 3: Verify form.tsx was created**

```bash
ls components/ui/form.tsx
```

Expected: file exists

---

## Task 2: Create shared Zod schema

**Files:**
- Create: `lib/schemas/court-schema.ts`

- [ ] **Step 1: Create `lib/schemas/` directory**

```bash
mkdir -p lib/schemas
```

- [ ] **Step 2: Write the shared Zod schema**

Create `lib/schemas/court-schema.ts`:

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

- [ ] **Step 3: Verify file compiles**

```bash
npx tsc --noEmit lib/schemas/court-schema.ts
```

Expected: no errors (may need tsconfig context — if errors about module resolution, run from project root with `npx tsc --noEmit`)

---

## Task 3: Add schema validation to server actions

**Files:**
- Modify: `lib/actions/court-actions.ts`

- [ ] **Step 1: Read current court-actions.ts**

Confirm current implementation at lines 36-93 (addCourt) and 95-131 (updateCourt).

- [ ] **Step 2: Update imports and add schema validation to `addCourt`**

Add import at top of file:
```typescript
import { courtFormSchema } from "@/lib/schemas/court-schema";
```

Replace the `addCourt` function body (lines 36-93) with schema validation:

```typescript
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

  const sportTypeId = parseInt(data.sportTypeId, 10);
  const venueId = parseInt(data.venueId, 10);
  const pricePerHour = parseFloat(data.pricePerHour);
  const images = data.images ? data.images.split(",").map((s) => s.trim()) : [];
  const amenities = data.amenities
    ? data.amenities.split(",").map((s) => s.trim())
    : [];
  const rules = data.rules ? data.rules.split(",").map((s) => s.trim()) : [];

  // Default operating hours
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
}
```

- [ ] **Step 3: Update `updateCourt` with schema validation**

Replace the `updateCourt` function body (lines 95-131) with schema validation:

```typescript
export async function updateCourt(courtUuid: string, formData: FormData) {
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

  const sportTypeId = parseInt(data.sportTypeId, 10);
  const venueId = parseInt(data.venueId, 10);
  const pricePerHour = parseFloat(data.pricePerHour);
  const images = data.images ? data.images.split(",").map((s) => s.trim()) : [];
  const amenities = data.amenities
    ? data.amenities.split(",").map((s) => s.trim())
    : [];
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
}
```

- [ ] **Step 4: Verify server actions compile**

```bash
npx tsc --noEmit
```

Expected: no errors

---

## Task 4: Refactor AddCourtForm

**Files:**
- Modify: `app/admin/courts/_components/add-court-form.tsx`

- [ ] **Step 1: Read current implementation**

Confirm imports and structure at lines 1-192.

- [ ] **Step 2: Replace all imports**

Replace the import block (lines 1-16) with:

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
import type { VenueOption, SportTypeOption } from "@/lib/queries/court";
```

- [ ] **Step 3: Replace `useState` with `useForm` + `FormProvider`**

Replace the component body (lines 24-191) with:

```typescript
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
    // Auto-set location from selected venue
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

        <FormField
          name="sportTypeId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Sport</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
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

        <FormField
          name="venueId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Venue</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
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

        <FormField
          name="images"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Images URL</FormLabel>
              <FormControl>
                <Input
                  placeholder="https://example.com/image1.jpg, https://example.com/image2.jpg"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          name="amenities"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Amenities</FormLabel>
              <FormControl>
                <Input
                  placeholder="Parking, Restroom, Lighting (comma-separated)"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          name="rules"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Rules</FormLabel>
              <FormControl>
                <Input
                  placeholder="No food, No smoking (comma-separated)"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end gap-2 pt-4">
          <SubmitButton label="Add Court" />
        </div>
      </form>
    </FormProvider>
  );
}
```

- [ ] **Step 4: Verify compiles and dev server starts**

```bash
npx tsc --noEmit
```

Expected: no TypeScript errors

---

## Task 5: Refactor EditCourtDialog

**Files:**
- Modify: `app/admin/courts/_components/edit-court-dialog.tsx`

- [ ] **Step 1: Read current implementation**

Confirm structure at lines 1-216.

- [ ] **Step 2: Replace all imports**

Replace the import block (lines 1-24) with:

```typescript
"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm } from "react-hook-form";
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
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { updateCourt } from "@/lib/actions/court-actions";
import { SubmitButton } from "./submit-button";
import type { Court } from "@/lib/types";
import type { VenueOption, SportTypeOption } from "@/lib/queries/court";
import { courtFormSchema, type CourtFormData } from "@/lib/schemas/court-schema";
```

- [ ] **Step 3: Replace component body**

Replace lines 34-215 with the form refactored to shadcn Form pattern. The structure mirrors `AddCourtForm` with these differences:

```typescript
export function EditCourtDialog({
  court,
  venues,
  sportTypes,
  open,
  onOpenChange,
}: EditCourtDialogProps) {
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Court</DialogTitle>
        </DialogHeader>
        <FormProvider {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {/* Same FormField pattern as AddCourtForm — name, sportTypeId, venueId,
                description, pricePerHour, images, amenities, rules */}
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
        </FormProvider>
      </DialogContent>
    </Dialog>
  );
}
```

Each field uses the same `FormField` pattern as `AddCourtForm`.

- [ ] **Step 4: Verify compiles**

```bash
npx tsc --noEmit
```

Expected: no TypeScript errors

---

## Task 6: Final verification

- [ ] **Step 1: Start dev server and test manually**

```bash
npm run dev
```

Navigate to `/admin/courts`:
- Add Court dialog opens and validates on blur
- Form submission works (court appears in list)
- Edit Court dialog opens with pre-populated data
- Edit submission works

