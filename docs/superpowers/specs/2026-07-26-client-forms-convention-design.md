# Client Forms Convention Design

**Date:** 2026-07-26
**Status:** Approved

## Overview

Standardize the pattern for `'use client'` forms across the admin section. Every form follows the same structure: Zod schema, server action, and client component with react-hook-form + `useTransition`.

## File Locations

| Purpose | Path |
|---------|------|
| Schema + types + FormState | `lib/schemas/<feature>-schema.ts` |
| Server actions | `lib/actions/<feature>-actions.ts` |
| Client form component | `app/(protected)/admin/<feature>/_components/<feature>-form.tsx` |

Schemas **always** live in `lib/schemas/` — never next to components.

## Schema (`lib/schemas/<feature>-schema.ts`)

```ts
import { z } from 'zod';

export const <feature>FormSchema = z.object({
  field1: z.string().min(1, 'Required'),
});

export type <Feature>FormData = z.infer<typeof <feature>FormSchema>;

export type <Feature>FormState = {
  errors?: Record<string, string[]>;
  message?: string;
  success?: boolean;
} | null;
```

## Server Action (`lib/actions/<feature>-actions.ts`)

- `'use server'` directive
- Accepts `FormData`
- Validates with `schema.safeParse` → returns `fieldErrors` on failure
- DB operation in try/catch → returns `{ errors: { form: ['...'] } }` on failure
- `revalidatePath('/admin/<feature>')` on success
- Returns `Feature>FormState`

## Client Form Component

- `'use client'`
- `useForm` with `zodResolver(schema)` and `defaultValues`
- `useTransition` → `isPending` + `startTransition` wrapping async submit
- `handleSubmit` converts data to `FormData`, calls server action
- **Form-level error:** `showFormError(result.errors.form.join(' '))`
- **Per-field error:** `setError(field, { message, type: 'server' })`
- **Success:** `onSuccess?.()` callback
- shadcn `Field` + `FieldLabel` + `FieldError` per field
- `aria-invalid={fieldState.invalid}` on inputs
- Submit button: `disabled={isPending}` + spinner during pending

## Error Handling Rules

| Scenario | Approach |
|----------|----------|
| Client validation | shadcn `FieldError` via `fieldState.invalid` |
| Form-level server error | `showFormError()` toast |
| Per-field server error | `setError(field, { type: 'server' })` |
| DB/uncaught error | `catch` → return `{ errors: { form: ['An error occurred'] } }` |
