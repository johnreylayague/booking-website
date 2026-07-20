# Court Form Loading States — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `useTransition`-based loading spinners to delete/edit/add court actions so buttons show visual feedback during async operations.

**Architecture:** Each form/action wraps its async operation in `startTransition`. During pending state, the button icon swaps to a spinning `Loader2` and label changes to "Saving..." / "Deleting...". This matches the existing `court-actions-cell.tsx` pattern where `isPending` already exists but the spinner was never wired up.

**Tech Stack:** React `useTransition`, lucide-react `Loader2`, shadcn/ui `Button`

---

## File Map

| File | Change |
|------|--------|
| `app/admin/courts/_components/court-actions-cell.tsx` | Swap `Trash2Icon` → conditional `Loader2` spinner when `isPending` |
| `app/admin/courts/_components/add-court-form.tsx` | Add `useTransition`, wrap submit in `startTransition`, add spinner to "Add Court" button |
| `app/admin/courts/_components/edit-court-dialog.tsx` | Add `useTransition`, wrap submit in `startTransition`, add spinner to "Save Changes" button |

---

## Task 1: `court-actions-cell.tsx` — Wire spinner to delete button

**Files:** Modify: `app/admin/courts/_components/court-actions-cell.tsx`

- [ ] **Step 1: Add Loader2 import**

Add `Loader2` to the existing lucide-react import on line 4.

```tsx
// Before
import { PencilIcon, Trash2Icon } from 'lucide-react';
// After
import { PencilIcon, Trash2Icon, Loader2 } from 'lucide-react';
```

- [ ] **Step 2: Swap Trash2Icon for conditional spinner in delete Button**

Lines 41-48 currently show:
```tsx
<Button
  variant="ghost"
  size="icon-sm"
  onClick={handleDelete}
  disabled={isPending}
>
  <Trash2Icon className="size-4" />
</Button>
```

Replace the icon render with:
```tsx
<Button
  variant="ghost"
  size="icon-sm"
  onClick={handleDelete}
  disabled={isPending}
>
  {isPending ? (
    <Loader2 className="size-4 animate-spin" />
  ) : (
    <Trash2Icon className="size-4" />
  )}
</Button>
```

- [ ] **Step 3: Commit**

```bash
git add app/admin/courts/_components/court-actions-cell.tsx
git commit -m "feat(court-actions): add spinner to delete button during pending state"
```

---

## Task 2: `add-court-form.tsx` — Add loading state to Add Court button

**Files:** Modify: `app/admin/courts/_components/add-court-form.tsx`

- [ ] **Step 1: Add imports**

Add `useTransition` to the react import on line 3, and add `Loader2` to the lucide-react import (add a new import line or append to an existing lucide import if one exists). Currently there is no lucide import, so add it:

```tsx
import { useTransition } from 'react';
import { Loader2 } from 'lucide-react';
```

- [ ] **Step 2: Add useTransition hook inside component**

After line 35 (inside `AddCourtForm`), add:
```tsx
const [isPending, startTransition] = useTransition();
```

- [ ] **Step 3: Wrap onSubmit in startTransition**

Wrap the existing `handleSubmit` callback body (lines 51-84) in `startTransition`. The `onSubmit` callback should become:

```tsx
const onSubmit = handleSubmit(async (data: CourtFormData) => {
  startTransition(async () => {
    const formData = new FormData();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined) formData.set(key, value);
    });

    if (data.venueUuid) {
      const selectedVenue = venues.find((v) => v.uuid === data.venueUuid);
      if (selectedVenue) formData.set('location', selectedVenue.address);
    }

    const result = await addCourt(formData);

    if (result?.errors?.form) {
      showFormError(result.errors.form.join(' '));
      return;
    }

    if (result?.errors) {
      Object.entries(result.errors).forEach(([field, messages]) => {
        if (Array.isArray(messages)) {
          messages.forEach((message) => {
            setError(field as keyof CourtFormData, {
              message,
              type: 'server',
            });
          });
        }
      });
      return;
    }

    onSuccess?.();
  });
});
```

- [ ] **Step 4: Replace button with conditional spinner**

Line 272 currently:
```tsx
<Button type="submit">Add Court</Button>
```

Replace with:
```tsx
<Button type="submit" disabled={isPending}>
  {isPending ? (
    <>
      <Loader2 className="mr-2 size-4 animate-spin" />
      Adding...
    </>
  ) : (
    'Add Court'
  )}
</Button>
```

- [ ] **Step 5: Commit**

```bash
git add app/admin/courts/_components/add-court-form.tsx
git commit -m "feat(add-court-form): add useTransition loading state to submit button"
```

---

## Task 3: `edit-court-dialog.tsx` — Add loading state to Save Changes button

**Files:** Modify: `app/admin/courts/_components/edit-court-dialog.tsx`

- [ ] **Step 1: Add imports**

Add `useTransition` to the react import on line 3, and add `Loader2` to lucide-react:

```tsx
import { useForm, Controller, useTransition } from 'react-hook-form';
import { Loader2 } from 'lucide-react';
```

- [ ] **Step 2: Add useTransition hook inside component**

After line 46 (inside `EditCourtDialog`), add:
```tsx
const [isPending, startTransition] = useTransition();
```

- [ ] **Step 3: Wrap onSubmit in startTransition**

Wrap lines 62-81 in `startTransition`. The `onSubmit` callback should become:

```tsx
const onSubmit = handleSubmit(async (data: CourtFormData) => {
  startTransition(async () => {
    const formData = new FormData();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined) formData.set(key, value);
    });
    if (data.venueUuid) {
      const selectedVenue = venues.find((v) => v.uuid === data.venueUuid);
      if (selectedVenue) formData.set('location', selectedVenue.address);
    }
    const result = await updateCourt(court.uuid, formData);
    if (result?.success) {
      showEditSuccess(data.name);
      onOpenChange(false);
      return;
    }
    if (result?.errors?.form) {
      showFormError(result.errors.form.join(' '));
      return;
    }
  });
});
```

- [ ] **Step 4: Replace Save Changes button with conditional spinner**

Lines 286-293 currently:
```tsx
<div className="flex justify-end gap-2 pt-4">
  <Button
    type="button"
    variant="outline"
    onClick={() => onOpenChange(false)}
  >
    Cancel
  </Button>
  <Button type="submit">Save Changes</Button>
</div>
```

Replace the submit button:
```tsx
<div className="flex justify-end gap-2 pt-4">
  <Button
    type="button"
    variant="outline"
    onClick={() => onOpenChange(false)}
  >
    Cancel
  </Button>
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
</div>
```

- [ ] **Step 5: Commit**

```bash
git add app/admin/courts/_components/edit-court-dialog.tsx
git commit -m "feat(edit-court-dialog): add useTransition loading state to save button"
```

---

## Verification

After all tasks, run the app and verify:
1. Delete button in the courts table shows spinning `Loader2` during deletion
2. Add Court form shows spinner + "Adding..." text during submission
3. Edit Court dialog shows spinner + "Saving..." text during update
4. Buttons remain disabled during pending state
