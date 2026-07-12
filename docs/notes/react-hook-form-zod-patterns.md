# React Hook Form + Zod Patterns

## Overview

Combine **React Hook Form** (RHF) for form state management with **Zod** for schema-based validation and type inference.

## Installation

```bash
npm install react-hook-form @hookform/resolvers zod
```

## Core Concepts

| Concept | Purpose |
|---------|---------|
| `useForm` | Main hook for form state management |
| `FormProvider` | Context provider for nested form components |
| `useFormContext` | Access form methods from nested components |
| `useController` | Controlled input wrapper for UI components |
| `zodResolver` | Zod schema validation adapter for RHF |

## Basic Pattern with Zod

```typescript
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

// 1. Define Zod schema
const schema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  price: z.number().min(0, "Price must be positive"),
});

// 2. Infer TypeScript type from schema
type FormData = z.infer<typeof schema>;

// 3. Use with useForm
const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
  resolver: zodResolver(schema),
});
```

## FormProvider Pattern

Use when form state needs to be shared across multiple components.

```typescript
// parent-form.tsx
"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FormProvider, useForm } from "react-hook-form";

const schema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email"),
});

type FormData = z.infer<typeof schema>;

export function ParentForm() {
  const methods = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "" },
  });

  return (
    <FormProvider {...methods}>
      <form>
        <ChildInput />
        <SubmitButton />
      </form>
    </FormProvider>
  );
}

// child-input.tsx - no props needed!
"use client";

import { useFormContext, Controller } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ChildInput() {
  const { control, formState: { errors } } = useFormContext();

  return (
    <div>
      <Label htmlFor="name">Name</Label>
      <Controller
        name="name"
        control={control}
        render={({ field }) => (
          <Input {...field} id="name" />
        )}
      />
      {errors.name && <span>{errors.name.message}</span>}
    </div>
  );
}
```

## useController Pattern

Use for controlled UI components (like shadcn Select, DatePicker).

```typescript
import { useController, useFormContext } from "react-hook-form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface SelectFieldProps {
  name: string;
  label: string;
  options: { value: string; label: string }[];
}

export function SelectField({ name, label, options }: SelectFieldProps) {
  const { control, formState: { errors } } = useFormContext();
  const {
    field: { value, onChange },
  } = useController({ name, control });

  return (
    <div>
      <Label>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {errors[name] && <span>{errors[name].message as string}</span>}
    </div>
  );
}
```

## Field Component Pattern (Recommended)

shadcn/ui recommends building a reusable `Field` component.

```typescript
// components/ui/form.tsx (shadcn pattern)
"use client";

import * as React from "react";
import { useFormContext } from "react-hook-form";
import { Controller, ControllerProps, FieldPath, FieldValues } from "react-hook-form";

export function Field<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>
>({ ...props }: ControllerProps<TFieldValues, TName>) {
  return <Controller {...props} />;
}

// Usage in form
<Field
  name="name"
  render={({ field }) => (
    <FormItem>
      <FormLabel>Name</FormLabel>
      <FormControl>
        <Input {...field} />
      </FormControl>
      <FormMessage />
    </FormItem>
  )}
/>
```

## Complex Zod Schema Examples

```typescript
import { z } from "zod";

// Nested object
const addressSchema = z.object({
  street: z.string(),
  city: z.string(),
  zip: z.string().regex(/^\d{5}$/, "Invalid ZIP"),
});

const formSchema = z.object({
  name: z.string().min(2),
  address: addressSchema,
  emails: z.array(z.string().email()).min(1),
  status: z.enum(["active", "inactive", "pending"]),
});

// Optional fields
const partialSchema = schema.partial();

// Transform and refine
const transformSchema = z.object({
  price: z.string(),
  quantity: z.number(),
}).transform((data) => ({
  ...data,
  total: parseFloat(data.price) * data.quantity,
}));

// Async validation
const asyncSchema = z.object({
  username: z.string().refine(async (val) => {
    const res = await fetch(`/api/check-username?val=${val}`);
    const data = await res.json();
    return !data.exists;
  }, "Username already taken"),
});
```

## Form Submission

```typescript
const onSubmit = async (data: FormData) => {
  console.log(data); // Fully typed!
  const response = await fetch("/api/submit", {
    method: "POST",
    body: JSON.end(data),
  });
  // handle response
};

<form onSubmit={handleSubmit(onSubmit)}>
  {/* fields */}
</form>
```

## Error Display

```typescript
// Manual error
const { formState: { errors } } = useForm();

{errors.name && (
  <p className="text-sm text-red-500">{errors.name.message}</p>
)}

// Using shadcn FormMessage
<FormMessage>{errors.name && errors.name.message}</FormMessage>
```

## Best Practices

1. **Use `FormProvider`** for forms with multiple components
2. **Use `zodResolver`** for type-safe validation
3. **Define schema once**, infer types from it - don't duplicate
4. **Use `z.infer<typeof schema>`** for FormData types
5. **Keep validation logic in Zod**, not in component code
6. **Use `defaultValues`** for initial form state
7. **Use `mode: "onBlur"`** for validation timing
