# Profile Feature Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement a production-ready Profile page at `app/(main)/profile` backed by a Prisma Profile model with full CRUD via server actions, using shadcn/ui Table for display and React Hook Form + Controller for editing.

**Architecture:** Profile data is stored in a new `Profile` table (single-row, no auth). The page is a Server Component that fetches initial data, with a Client Component form using `useForm` + `Controller` for editing. All mutations go through server actions.

**Tech Stack:** Next.js 16, Prisma + MariaDB, React Hook Form, Zod, shadcn/ui Table/Field, Sonner toast

---

## File Impact Map

| File | Action |
|------|--------|
| `prisma/schema.prisma` | Add Profile model with `status` field ("active"/"inactive") |
| `lib/schemas/profile-schema.ts` | Create - Zod validation with min/max length for all fields |
| `lib/queries/profile.ts` | Create - Database query functions |
| `lib/actions/profile-actions.ts` | Create - Server actions for mutations |
| `lib/utils/toast-utils.ts` | Modify - Add reusable `showSuccessToast(message, overrides?)` and `showErrorToast(message, overrides?)` |
| `app/(main)/profile/page.tsx` | Modify - Server Component (fetch + Table display) |
| `app/(main)/profile/_components/profile-form.tsx` | Create - Client Component with `useForm` + `Controller` (pattern from `app/admin/courts/_components/add-court-form.tsx:38`) |
| `tests/customer-flow.spec.ts` | Modify - Add profile edit/save test with validation checks (min/max length) |

**Note:** No API route needed - profile page is a Server Component that fetches data directly via Prisma queries.

---

## Task 1: Add Profile Model to Prisma Schema

**Files:**
- Modify: `prisma/schema.prisma` (add ProfileStatus and Profile models before final bracket)

- [ ] **Step 1: Add ProfileStatus table**

Add after the `BlockedSlot` model (before closing bracket):

```prisma
model ProfileStatus {
  id        Int        @id @default(autoincrement())
  uuid      String     @unique @default(uuid())
  name      String     @unique  // e.g. "active", "inactive"
  profiles  Profile[]  // One ProfileStatus → many Profiles (reverse relation)

  @@map("profile_status")
}
```

- [ ] **Step 2: Add Profile model with profileStatusId**

```prisma
model Profile {
  id             Int            @id @default(autoincrement())
  uuid           String         @unique @default(uuid())
  fullName       String
  email          String         @unique
  phoneNumber    String?
  profileStatus  ProfileStatus  @relation(fields: [profileStatusId], references: [id])
  profileStatusId Int
  createdAt      DateTime       @default(now())
  updatedAt      DateTime       @updatedAt

  @@map("profile")
}
```

- [ ] **Step 3: Seed default profile status**

Insert into `prisma/seed.ts` or run manually:
```sql
INSERT INTO profile_status (name) VALUES ('active'), ('inactive');
```

**Return structure for getProfile:**
```typescript
// getProfile() returns:
{
  id: number,
  uuid: string,
  fullName: string,
  email: string,
  phoneNumber: string | null,
  profileStatusId: number,
  profileStatus: { id: number, name: string },  // eager-loaded relation
  createdAt: Date,
  updatedAt: Date
}
```

- [ ] **Step 2: Run Prisma migration**

```bash
cd D:/Github/booking-website/.claude/worktrees/6-user-profile && npx prisma migrate dev --name add_profile_table
```

Expected: Migration created and applied, Prisma client regenerated.

- [ ] **Step 3: Verify migration applied**

```bash
npx prisma migrate status
```

Expected: "No pending migrations"

---

## Task 2: Create Profile Schema with Validations

**Files:**
- Create: `lib/schemas/profile-schema.ts`

- [ ] **Step 1: Write profile schema with min/max validations**

```typescript
import { z } from "zod";

export const profileFormSchema = z.object({
  fullName: z
    .string()
    .min(2, "Full name must be at least 2 characters")
    .max(100, "Full name must be at most 100 characters"),
  email: z
    .string()
    .min(1, "Email is required")
    .email("Invalid email address")
    .max(100, "Email must be at most 100 characters"),
  phoneNumber: z
    .string()
    .min(1, "Phone number is required")
    .max(20, "Phone number must be at most 20 characters"),
});

export type ProfileFormData = z.infer<typeof profileFormSchema>;

export type ProfileFormState = {
  errors?: Record<string, string[]>;
  message?: string;
  success?: boolean;
} | null;
```

- [ ] **Step 2: Run TypeScript check**

```bash
npx tsc --noEmit lib/schemas/profile-schema.ts
```

Expected: No errors

---

## Task 3: Create Profile Query

**Files:**
- Create: `lib/queries/profile.ts`

- [ ] **Step 1: Write profile queries**

```typescript
import { prisma } from '@/lib/prisma';

export async function getProfile() {
  return prisma.profile.findFirst({
    include: { profileStatus: true },
  });
}

export async function createProfile(data: {
  fullName: string;
  email: string;
  phoneNumber: string;
  profileStatusId: number;
}) {
  return prisma.profile.create({ data });
}

export async function updateProfile(
  uuid: string,
  data: {
    fullName: string;
    email: string;
    phoneNumber: string;
    profileStatusId?: number;
  }
) {
  return prisma.profile.update({
    where: { uuid },
    data,
  });
}
```

**Return structure for getProfile:**
```typescript
// Returns: Prisma.ProfileGetPayload<{ include: { profileStatus: true } }> | null
// {
//   id: number,
//   uuid: string,
//   fullName: string,
//   email: string,
//   phoneNumber: string | null,
//   profileStatusId: number,
//   profileStatus: { id: number, name: string },
//   createdAt: Date,
//   updatedAt: Date
// } | null
```

---

## Task 4: Create Profile Server Action

**Files:**
- Create: `lib/actions/profile-actions.ts`

- [ ] **Step 1: Write saveProfile server action**

```typescript
'use server';

import { prisma } from '@/lib/prisma';
import { profileFormSchema, type ProfileFormState } from '@/lib/schemas/profile-schema';
import { getProfile, createProfile, updateProfile } from '@/lib/queries/profile';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

export async function saveProfile(
  _prevState: ProfileFormState,
  formData: FormData
): Promise<ProfileFormState> {
  const rawData = {
    fullName: formData.get('fullName'),
    email: formData.get('email'),
    phoneNumber: formData.get('phoneNumber'),
  };

  const result = profileFormSchema.safeParse(rawData);

  if (!result.success) {
    return { errors: z.flattenError(result.error).fieldErrors };
  }

  const data = result.data;

  try {
    let profile = await getProfile();

    if (!profile) {
      profile = await createProfile(data);
    } else {
      await updateProfile(profile.uuid, data);
    }

    revalidatePath('/profile');
    return { message: 'Profile updated successfully', success: true };
  } catch (error) {
    console.error('Profile operation failed:', error);
    return { errors: { form: ['An error occurred. Please try again.'] } };
  }
}
```

---

## Task 5: Add Reusable Toast Helper

**Files:**
- Modify: `lib/utils/toast-utils.ts`

- [ ] **Step 1: Add reusable toast functions**

Update the entire file to:

```typescript
import { toast } from 'sonner';
import type { ToastOptions } from 'sonner';

const defaultSuccessOptions: ToastOptions = {
  position: 'top-right',
  richColors: true,
  duration: 4000,
  closeButton: true,
  className: 'bg-green-600 border-green-600 text-white',
};

const defaultErrorOptions: ToastOptions = {
  position: 'top-right',
  richColors: true,
  duration: 4000,
  closeButton: true,
  className: 'bg-red-600 border-red-600 text-white',
};

export function showSuccessToast(
  message: string,
  options?: ToastOptions
) {
  toast.success(message, { ...defaultSuccessOptions, ...options });
}

export function showErrorToast(
  message: string,
  options?: ToastOptions
) {
  toast.error(message, { ...defaultErrorOptions, ...options });
}
```

**Usage examples:**
```typescript
// Basic usage - just pass message
showSuccessToast(`Court ${courtName} deleted`);

// Override all options (merges with defaults, then applies your overrides)
showSuccessToast(`Court ${courtName} deleted`, {
  duration: 6000,
  className: 'custom-class'
});

// Override with full object (replaces defaults entirely)
showSuccessToast(`Court ${courtName} deleted`, {
  position: 'bottom-center',
  duration: 10000,
});
```

---

## Task 6: Implement Profile Page (Server Component) + Profile Form (Client Component)

**Files:**
- Modify: `app/(main)/profile/page.tsx` (Server Component - fetch and display)
- Create: `app/(main)/profile/_components/profile-form.tsx` (Client Component - form)

### Part A: Profile Form Client Component

**Files:**
- Create: `app/(main)/profile/_components/profile-form.tsx`

**Reference:** Use `app/admin/courts/_components/add-court-form.tsx:38` as the pattern for `useForm` + `Controller` + `zodResolver` + `useTransition` + `setError` for server errors.

- [ ] **Step 1: Write profile-form.tsx using Controller pattern**

```typescript
'use client';

import { useForm, Controller } from 'react-hook-form';
import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { saveProfile } from '@/lib/actions/profile-actions';
import { showSuccessToast, showFormError } from '@/lib/utils/toast-utils';
import {
  profileFormSchema,
  type ProfileFormData,
} from '@/lib/schemas/profile-schema';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Loader2 } from 'lucide-react';

interface ProfileFormProps {
  initialData: {
    uuid: string;
    fullName: string;
    email: string;
    phoneNumber: string | null;
  } | null;
}

export function ProfileForm({ initialData }: ProfileFormProps) {
  const { handleSubmit, control, setError, reset } = useForm<ProfileFormData>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      fullName: initialData?.fullName ?? '',
      email: initialData?.email ?? '',
      phoneNumber: initialData?.phoneNumber ?? '',
    },
  });

  const [isPending, startTransition] = useTransition();

  const onSubmit = handleSubmit(async (data: ProfileFormData) => {
    const formData = new FormData();
    formData.set('fullName', data.fullName);
    formData.set('email', data.email);
    formData.set('phoneNumber', data.phoneNumber);

    startTransition(async () => {
      const result = await saveProfile(null, formData);

      if (result?.errors?.form) {
        showFormError(result.errors.form[0]);
        return;
      }

      if (result?.errors) {
        Object.entries(result.errors).forEach(([field, messages]) => {
          if (Array.isArray(messages)) {
            messages.forEach((message) => {
              setError(field as keyof ProfileFormData, {
                message,
                type: 'server',
              });
            });
          }
        });
        return;
      }

      if (result?.success) {
        showSuccessToast('Profile updated successfully');
        // Refresh form with latest data
        reset({
          fullName: data.fullName,
          email: data.email,
          phoneNumber: data.phoneNumber,
        });
      }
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
            <Input
              {...field}
              id="fullName"
              placeholder="John Doe"
              aria-invalid={fieldState.invalid}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      <Controller
        name="email"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Email</FieldLabel>
            <Input
              {...field}
              id="email"
              type="email"
              placeholder="john@example.com"
              aria-invalid={fieldState.invalid}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      <Controller
        name="phoneNumber"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>
              Phone Number <span className="text-destructive">*</span>
            </FieldLabel>
            <Input
              {...field}
              id="phoneNumber"
              type="tel"
              placeholder="09123456789"
              aria-invalid={fieldState.invalid}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            <p className="text-xs text-muted-foreground">
              We will use this to contact you about your booking.
            </p>
          </Field>
        )}
      />

      <Button type="submit" disabled={isPending}>
        {isPending ? (
          <>
            <Loader2 className="mr-2 size-4 animate-spin" />
            Saving...
          </>
        ) : (
          'Save Changes'
        )}
      </Button>
    </form>
  );
}
```

### Part B: Profile Page Server Component

**Files:**
- Modify: `app/(main)/profile/page.tsx`

- [ ] **Step 2: Write profile page as Server Component**

```typescript
import { getProfile } from '@/lib/queries/profile';
import { ProfileForm } from './_components/profile-form';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export default async function ProfilePage() {
  const profile = await getProfile();

  return (
    <div className="container py-8">
      <h1 className="font-heading text-2xl font-bold">Profile</h1>

      <div className="mt-8">
        <div className="rounded-lg border bg-card p-6">
          <h2 className="font-heading text-lg font-semibold">Personal Information</h2>

          <Table className="mt-4">
            <TableHeader>
              <TableRow>
                <TableHead className="w-[200px]">Field</TableHead>
                <TableHead>Value</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className="font-medium">Full Name</TableCell>
                <TableCell>{profile?.fullName || '-'}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Email</TableCell>
                <TableCell>{profile?.email || '-'}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Phone Number</TableCell>
                <TableCell>{profile?.phoneNumber || '-'}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Status</TableCell>
                <TableCell>
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${
                      profile?.status === 'active'
                        ? 'bg-green-100 text-green-800'
                        : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {profile?.status === 'active' ? 'Active' : 'Inactive'}
                  </span>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>

        <div className="mt-6 rounded-lg border bg-card p-6">
          <h2 className="font-heading text-lg font-semibold">Edit Profile</h2>
          <div className="mt-4">
            <ProfileForm initialData={profile} />
          </div>
        </div>
      </div>
    </div>
  );
}
```

---

## Task 7: Add Playwright Test with Validation

**Files:**
- Modify: `tests/customer-flow.spec.ts`

- [ ] **Step 1: Add profile edit/save test with validation**

Add after the existing `Profile page - loads with form fields` test (after line 115, before line 117):

```typescript
test('Profile page - edit and save profile', async ({ page }) => {
  await page.goto('/profile');

  // Check the profile table is visible
  const table = page.locator('table').first();
  await expect(table).toBeVisible();

  // Fill in the form fields
  await page.locator('#fullName').fill('John Doe');
  await page.locator('#email').fill('john@example.com');
  await page.locator('#phoneNumber').fill('09123456789');

  // Click Save Changes
  await page.locator('button:has-text("Save Changes")').click();

  // Wait for success toast (from showSuccessToast('Profile updated successfully'))
  await expect(page.locator('text=Profile updated successfully')).toBeVisible({ timeout: 5000 });
});

test('Profile page - validation errors for min/max length', async ({ page }) => {
  await page.goto('/profile');

  // Test min length validation - fullName (min 2 chars)
  await page.locator('#fullName').fill('J'); // less than 2 chars
  await page.locator('#email').fill('john@example.com');
  await page.locator('#phoneNumber').fill('09123456789');
  await page.locator('button:has-text("Save Changes")').click();
  await expect(page.locator('text=Full name must be at least 2 characters')).toBeVisible({ timeout: 3000 });

  // Test email validation - invalid email
  await page.locator('#fullName').fill('John Doe');
  await page.locator('#email').fill('not-an-email');
  await page.locator('#phoneNumber').fill('09123456789');
  await page.locator('button:has-text("Save Changes")').click();
  await expect(page.locator('text=Invalid email address')).toBeVisible({ timeout: 3000 });

  // Test max length validation - email (max 255 chars)
  await page.locator('#fullName').fill('John Doe');
  await page.locator('#email').fill('a'.repeat(250) + '@test.com'); // over 255 chars
  await page.locator('#phoneNumber').fill('09123456789');
  await page.locator('button:has-text("Save Changes")').click();
  await expect(page.locator('text=Email must be at most 255 characters')).toBeVisible({ timeout: 3000 });
});
```

---

## Self-Review Checklist

- [ ] Spec coverage: All fields (fullName, email, phoneNumber, status), Table display, edit form with Controller pattern, validation with min/max, toast on success/error
- [ ] No placeholders: All code is concrete with exact paths and commands
- [ ] Type consistency: `fullName`, `email`, `phoneNumber` match across schema/action/query/page
- [ ] Migration approach: Uses `prisma migrate dev` which creates and applies in one step
- [ ] Auth: Single Profile record assumed per prompt (no auth implementation)
- [ ] Toast: Reusable `showSuccessToast(message, overrides?)` with default styles
- [ ] Server Component: Profile page fetches data directly, form is Client Component with Controller
- [ ] Validation tests: Tests for min length, invalid email, and max length

---

## Changes Summary

| Change | Description |
|--------|-------------|
| Profile model | Added `status` field with default "active" |
| Schema validations | Added `min(2)/max(100)` for fullName, `min(1)/max(100)` for email, `min(1)/max(20)` for phoneNumber |
| Toast helper | Made reusable `showSuccessToast(message, options?)` with full object merge - can override any ToastOptions property |
| Page structure | Server Component fetches data, Client Component (`profile-form.tsx`) handles form with Controller pattern |
| Tests | Added edit/save test + validation tests for min/max length |

---

## Execution Options

**Plan complete and saved to `docs/superpowers/plans/2026-07-20-profile-feature.md`. Two execution options:**

**1. Subagent-Driven (recommended)** - I dispatch a fresh subagent per task, review between tasks, fast iteration

**2. Inline Execution** - Execute tasks in this session using executing-plans, batch execution with checkpoints

**Which approach?**
