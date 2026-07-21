# AI Implementation Prompt

> **NOTE:** This is a desired-state implementation guide. The Profile model, queries, actions, and schemas do not yet exist — they need to be created following the patterns below.

You are a senior Full Stack Engineer specializing in Next.js 16, React 19, TypeScript, Prisma, MariaDB, and shadcn/ui.

# Objective

Implement the Profile page located at:

`app/(main)/profile`

Follow the existing project architecture and coding conventions. The implementation must be production-ready, reusable, type-safe, and maintainable.

---

# Dev Server

The dev server is running on port 3000:

```bash
npm run dev -- -p 3000
```

---

# Project Stack

- **Framework:** Next.js 16.2.10 (App Router)
- **Language:** TypeScript
- **Database:** Prisma ORM using `@prisma/adapter-mariadb`
- **Database Engine:** MariaDB
- **UI:** shadcn/ui + Radix UI
- **Styling:** Tailwind CSS v4
- **Forms:** React Hook Form + Zod validation
- **Testing:** Playwright E2E
- **Fonts:** Geist, Geist Mono, Syne

Utilities:

- `lib/prisma.ts`
- `lib/queries/*`
- `lib/actions/*`
- `lib/schemas/*`
- `lib/types.ts`
- `lib/utils.ts`

---

# Existing Architecture

## Routes

```text
app/
  (main)/
    profile/
```

## Data Layer

```text
lib/
  prisma.ts
  queries/
  actions/
  schemas/
  types.ts
  utils/
```

Always follow the existing architecture.

- Database access belongs inside `lib/queries`.
- Mutations belong inside `lib/actions`.
- Validation belongs inside `lib/schemas`.
- Keep components focused on rendering.
- Reuse existing utilities whenever possible.
- Follow the existing coding style.

---

# Authentication

There is currently **NO authentication**.

Do **NOT** implement:

- NextAuth
- Better Auth
- Clerk
- JWT
- Sessions
- Cookies

For now:

- Assume only a single `Profile` record exists.
- If no record exists, create one automatically or insert the initial record when appropriate.
- Structure the implementation so authentication can easily be added later.

---

# Database

There is currently **NO Profile table**.

Before implementing the page:

1. Inspect the existing Prisma schema.
2. Create a new `Profile` model following the project's conventions.
3. Generate the Prisma migration.
4. Apply the migration.
5. Regenerate the Prisma client.
6. Keep the schema clean and normalized.

Suggested fields:

- id
- fullName
- email
- phoneNumber
- createdAt
- updatedAt

Do not create unnecessary tables or relationships.

---

# Requirements

Implement:

`app/(main)/profile`

Display the Profile information inside a shadcn/ui Table.

Fields:

- Full Name
- Email
- Phone Number

Allow editing.

When the user clicks **Save Changes**:

1. Validate the form.
2. Update the Profile record.
3. Refresh the displayed data.
4. Handle errors gracefully.
5. Display a success toast.

Do not reload the page unnecessarily.

---

# Toast Notifications

Reuse existing helpers in:

`lib/utils/toast-utils.ts`

Current helpers:

- `showFormError()`
- `showDeleteSuccess()`
- `showEditSuccess()`

Rules:

- Reuse existing helpers whenever possible.
- If needed, create a new helper such as `showProfileUpdateSuccess()`.
- Follow the same implementation style.
- Do **NOT** call `toast.success()` or `toast.error()` directly inside components unless absolutely necessary.

---

# Forms

Use React Hook Form with Zod validation:

- `useForm` with `zodResolver` from `@hookform/resolvers/zod`
- `Controller` component for controlled inputs
- `useTransition` for async operations
- `handleSubmit` callback receives typed form data
- Convert to FormData for Server Actions
- Display field errors via `FieldError` component
- Loading state via `disabled={isPending}` on submit button

---

# MCP Usage

Read `.mcp.json` first.

Use:

- MySQL MCP
- Prisma MCP
- shadcn MCP
- Next.js MCP
- MiniMax MCP

---

# Uncertainty & Research Policy

When uncertain or less than **95% confident**:

1. Never guess.
2. Use the MiniMax MCP to search the web.
3. Verify with official documentation.
4. Prefer official docs for Next.js, React, Prisma, MariaDB, shadcn/ui, Tailwind CSS, Radix UI, TypeScript, and Zod.
5. If MCP tools are incomplete or fail, use MiniMax MCP before proceeding.
6. Cite reasons for non-obvious implementation decisions.

**General Rule:** *When in doubt, search first. Never guess.*

---

# Code Quality

- Follow SOLID principles.
- Production-ready.
- Modular.
- Reusable.
- Strict TypeScript.
- Avoid duplication.
- Match the existing folder structure.

---

# Deliverables

For every modified file:

- Explain why it was changed.
- Explain how it integrates with the project.

Summarize:

- Database changes
- Prisma migration
- Prisma model
- Queries
- Server Actions
- Validation schema
- Components
- Toast helpers
- Assumptions
- Recommendations

Never invent database fields, APIs, or framework behavior. Always inspect first using the available MCP tools.

---

# Code Pattern References

Use these exact files as templates. Do not deviate from the established patterns.

## Zod Schema Pattern

**File:** `lib/schemas/court-schema.ts`

```typescript
import { z } from "zod";

export const courtFormSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  // ... other fields with validation
});

export type CourtFormData = z.infer<typeof courtFormSchema>;

export type CourtFormState = {
  errors?: Record<string, string[]>;
  message?: string;
  success?: boolean;
} | null;
```

**For Profile, follow this same pattern** with fields: `fullName`, `email`, `phoneNumber`. Use `z.string().email()` for email, `z.string().min(1)` for required strings.

## Profile Page Form Pattern

**File:** `app/(main)/profile/page.tsx`

**NOTE:** Follow the same React Hook Form pattern as `app/admin/courts/_components/add-court-form.tsx`.

Key patterns:
- `"use client"` directive
- `useForm` with `zodResolver` from `@hookform/resolvers/zod`
- `Controller` component for each field
- `useTransition` for async: `const [isPending, startTransition] = useTransition()`
- `handleSubmit` callback receives typed form data
- Convert to FormData: `Object.entries(data).forEach(([key, value]) => formData.set(key, value))`
- Server errors via `setError(field, { message, type: 'server' })`
- Use `Field`, `FieldLabel`, `FieldError` from `components/ui/field.tsx`
- Loading state via `disabled={isPending}` on submit button

Example:
```typescript
"use client";

import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTransition } from "react";
import { updateProfile } from "@/lib/actions/profile-actions";
import { profileFormSchema, type ProfileFormData } from "@/lib/schemas/profile-schema";
import { Field, FieldLabel, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { showEditSuccess } from "@/lib/utils/toast-utils";

export function ProfileForm({ profile }) {
  const {
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<ProfileFormData>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      fullName: profile.fullName,
      email: profile.email,
      phoneNumber: profile.phoneNumber || "",
    },
  });
  const [isPending, startTransition] = useTransition();

  const onSubmit = handleSubmit(async (data: ProfileFormData) => {
    startTransition(async () => {
      const formData = new FormData();
      Object.entries(data).forEach(([key, value]) => {
        if (value !== undefined) formData.set(key, value);
      });

      const result = await updateProfile(formData);

      if (result?.errors) {
        Object.entries(result.errors).forEach(([field, messages]) => {
          if (Array.isArray(messages)) {
            messages.forEach((message) => {
              setError(field as keyof ProfileFormData, { message, type: "server" });
            });
          }
        });
        return;
      }

      showEditSuccess();
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Controller
        name="fullName"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Full Name</FieldLabel>
            <Input {...field} id={field.name} placeholder="John Doe" />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />
      {/* ... email and phoneNumber fields ... */}
      <Button type="submit" disabled={isPending}>
        {isPending ? "Saving..." : "Save Changes"}
      </Button>
    </form>
  );
}
```

## Server Action Pattern

**File:** `lib/actions/profile-actions.ts`

Key patterns:
- `"use server"` directive at top
- Function receives `FormData` directly (no `_prevState`)
- Return state object with `errors`, `message`, or `success` properties
- Use `prisma` client from `lib/prisma.ts`
- Call `revalidatePath('/profile')` after mutation
- Use Zod validation with `z.flattenError()`

Example:
```typescript
"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { profileFormSchema } from "@/lib/schemas/profile-schema";

export async function updateProfile(formData: FormData): Promise<ProfileFormState> {
  const rawData = {
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    phoneNumber: formData.get("phoneNumber"),
  };

  const result = profileFormSchema.safeParse(rawData);
  if (!result.success) {
    return { errors: z.flattenError(result.error).fieldErrors };
  }

  // ... prisma update

  revalidatePath("/profile");
  return { message: "Profile updated", success: true };
}
```

## Toast Helper Pattern

**File:** `lib/utils/toast-utils.ts`

```typescript
export function showProfileUpdateSuccess() {
  toast.success('Profile updated', {
    position: 'top-right',
    richColors: true,
    duration: 4000,
    closeButton: true,
    className: 'bg-green-600 border-green-600 text-white',
  });
}
```

Reuse existing `showFormError(message)` for validation errors.

## Prisma Schema Pattern

**File:** `prisma/schema.prisma`

Follow existing model conventions. Profile model should use:
- `id` Int (auto-increment, primary key)
- `uuid` String (unique, for external reference)
- `fullName` String
- `email` String (unique)
- `phoneNumber` String?
- `createdAt` DateTime (default: now)
- `updatedAt` DateTime (updatedAt)

## Playwright Test Pattern

The Playwright server runs on port 3000 (`http://localhost:3000`).

**File:** `tests/customer-flow.spec.ts`

**Profile page:** `app/(main)/profile/page.tsx`

Profile form fields:
| Field | Input Name |
|-------|------------|
| Full Name | `fullName` |
| Email | `email` |
| Phone Number | `phoneNumber` |

**Test to implement:**
```typescript
test('Profile page - edit and save profile', async ({ page }) => {
  await page.goto('/profile');

  // Fill in the form fields using name attribute
  await page.locator('input[name="fullName"]').fill('John Doe');
  await page.locator('input[name="email"]').fill('john@example.com');
  await page.locator('input[name="phoneNumber"]').fill('09123456789');

  // Click Save Changes
  await page.locator('button:has-text("Save Changes")').click();

  // Wait for success message
  await expect(page.locator('text=Profile updated')).toBeVisible({ timeout: 5000 });
});
```

**Existing test pattern** for reference (lines 97-116 in `tests/customer-flow.spec.ts`):
```typescript
test('Profile page - loads with form fields', async ({ page }) => {
  await page.goto('/profile');
  const heading = page.locator('h1:has-text("Profile")').first();
  await expect(heading).toBeVisible();
  // ... field checks by name attribute
});
```