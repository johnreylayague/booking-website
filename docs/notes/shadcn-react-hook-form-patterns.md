# shadcn/ui + React Hook Form Patterns

## Overview

Combine **React Hook Form** with **shadcn/ui's Field components** for accessible form building.

**Reference:** https://ui.shadcn.com/docs/forms/react-hook-form

## Installation

```bash
npm install react-hook-form @hookform/resolvers zod
npx shadcn@latest add field
```

## Core Components

This project uses `components/ui/field.tsx`:

| Component | Purpose |
|-----------|---------|
| `Field` | Wrapper — add `data-invalid` for error styling |
| `FieldLabel` | Accessible label via `htmlFor` |
| `FieldError` | Displays validation errors |
| `FieldDescription` | Helper text |
| `FieldGroup` | Groups fields horizontally |
| `FieldSet` | Fieldset for related fields |
| `FieldLegend` | Legend for fieldset |
| `FieldContent` | Content wrapper for responsive layouts |

## Basic Pattern

```typescript
"use client";

import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Field,
  FieldLabel,
  FieldError,
} from "@/components/ui/field";

// 1. Define Zod schema
const formSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email"),
});

type FormData = z.infer<typeof formSchema>;

// 2. Use useForm with zodResolver
export function MyForm() {
  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "", email: "" },
    mode: "onBlur",
  });

  function onSubmit(data: FormData) {
    console.log(data);
  }

  // 3. Use Controller — NOT form.register()
  return (
    <form onSubmit={form.handleSubmit(onSubmit)}>
      <Controller
        name="name"
        control={form.control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Name</FieldLabel>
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
      <Button type="submit">Submit</Button>
    </form>
  );
}
```

**Key points:**
- `Controller` from react-hook-form wraps every field
- `control={form.control}` connects to the form state
- `render` receives `field` (value + handlers) and `fieldState` (errors)
- `data-invalid={fieldState.invalid}` on `<Field>` for styling
- `aria-invalid={fieldState.invalid}` on the input for accessibility
- `field.name` used as `htmlFor`/`id` keeps them in sync

## Select Field Pattern

```typescript
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

<Controller
  name="sportTypeId"
  control={form.control}
  render={({ field, fieldState }) => (
    <Field orientation="vertical" data-invalid={fieldState.invalid}>
      <FieldLabel htmlFor={field.name}>Sport</FieldLabel>
      <Select
        name={field.name}
        value={field.value}
        onValueChange={field.onChange}
      >
        <SelectTrigger id={field.name} aria-invalid={fieldState.invalid}>
          <SelectValue placeholder="Select sport" />
        </SelectTrigger>
        <SelectContent>
          {sportTypes.map((sport) => (
            <SelectItem key={sport.id} value={sport.id.toString()}>
              {sport.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {fieldState.invalid && (
        <FieldError errors={[fieldState.error]} />
      )}
    </Field>
  )}
/>
```

**Key points:**
- Pass `field.value`, `field.onChange`, `field.name` directly to Select
- Do NOT use `watch()` + `setValue()` — this bypasses Controller

## Validation Modes

```typescript
mode: "onBlur"      // Validate when field loses focus (recommended)
mode: "onChange"    // Validate on every change
mode: "onSubmit"    // Validate only on submit
mode: "onTouched"   // Validate after touched
mode: "all"         // All of the above
```

## Zod Schema Patterns

```typescript
// Required string with min length
name: z.string().min(2, "Name must be at least 2 characters")

// String with email validation
email: z.string().email("Invalid email address")

// Number from string input
price: z.string()
  .min(1, "Price is required")
  .refine((v) => !isNaN(parseFloat(v)) && parseFloat(v) >= 0, {
    message: "Must be a positive number",
  })

// Enum
status: z.enum(["active", "inactive", "pending"])

// Optional field
notes: z.string().optional()
```

## Checkbox / Array Fields

```typescript
<Controller
  name="tasks"
  control={form.control}
  render={({ field, fieldState }) => (
    <FieldSet>
      <FieldLegend variant="label">Tasks</FieldLegend>
      <FieldGroup data-slot="checkbox-group">
        {tasks.map((task) => (
          <Field
            key={task.id}
            orientation="horizontal"
            data-invalid={fieldState.invalid}
          >
            <Checkbox
              id={`form-rhf-checkbox-${task.id}`}
              checked={field.value.includes(task.id)}
              onCheckedChange={(checked) => {
                const newValue = checked
                  ? [...field.value, task.id]
                  : field.value.filter((v) => v !== task.id);
                field.onChange(newValue);
              }}
            />
            <FieldLabel htmlFor={`form-rhf-checkbox-${task.id}`} className="font-normal">
              {task.label}
            </FieldLabel>
          </Field>
        ))}
      </FieldGroup>
      {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
    </FieldSet>
  )}
/>
```

## Server Action Validation

```typescript
// lib/actions/my-action.ts
"use server";
import { mySchema } from "@/lib/schemas/my-schema";

export async function submitAction(formData: FormData) {
  const rawData = {
    name: formData.get("name"),
    email: formData.get("email"),
  };

  const result = mySchema.safeParse(rawData);

  if (!result.success) {
    return {
      success: false,
      errors: result.error.flatten().fieldErrors,
    };
  }

  const data = result.data;
  // ... proceed with action
}
```

## Common Mistakes

| Wrong | Correct |
|-------|---------|
| `form.register("name")` | `Controller` with `render(({ field }) => ...)` |
| `form.watch("field")` + `form.setValue()` | Pass `field.value` + `field.onChange` directly |
| `{errors.name && <p>}` | `{fieldState.invalid && <FieldError />}` |
| No `aria-invalid` | `aria-invalid={fieldState.invalid}` |
