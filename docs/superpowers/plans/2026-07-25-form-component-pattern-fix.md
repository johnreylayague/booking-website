# Form Component Pattern Fix Plan

> **For agentic workers:** Execute this plan inline. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the `onSubmit` skeleton in `03-developer-guide.md` to match the real `add-court-form.tsx` implementation — proper `FormData` construction and two-branch error handling.

**Architecture:** Single doc update to `docs/workflow/03-developer-guide.md`. No code changes to application files.

**Tech Stack:** Markdown only.

---

### Task 1: Fix Form Component Pattern in Developer Guide

**Files:**
- Modify: `docs/workflow/03-developer-guide.md:108-145`

- [ ] **Step 1: Read the current Form Component Pattern section**

Run: Read `docs/workflow/03-developer-guide.md` lines 108-145
Confirm: The `onSubmit` callback passes `data` directly and has no `showFormError` import.

- [ ] **Step 2: Replace the Form Component Pattern with the corrected version**

Replace the entire `### Form Component Pattern` section (lines 108-145) with:

```markdown
### Form Component Pattern

```typescript
// app/[feature]/_components/[name]-form.tsx
'use client';

import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTransition } from 'react';
import { [name]Schema, type [Name]FormData } from '@/lib/schemas/[name]-schema';
import { [name]Action } from '@/lib/actions/[name]-actions';
import { showFormError } from '@/lib/utils/toast-utils';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export function [Name]Form({ onSuccess }: { onSuccess?: () => void }) {
  const { handleSubmit, control, setError } = useForm<[Name]FormData>({
    resolver: zodResolver([name]Schema),
  });
  const [isPending, startTransition] = useTransition();

  const onSubmit = handleSubmit(async (data: [Name]FormData) => {
    startTransition(async () => {
      const formData = new FormData();
      Object.entries(data).forEach(([key, value]) => {
        if (value !== undefined) formData.set(key, value);
      });

      const result = await [name]Action(formData);

      if (result?.errors?.form) {
        showFormError(result.errors.form.join(' '));
        return;
      }

      if (result?.errors) {
        Object.entries(result.errors).forEach(([field, messages]) => {
          if (Array.isArray(messages)) {
            messages.forEach((message) => {
              setError(field as keyof [Name]FormData, {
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

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Controller
        name="fieldName"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Label</FieldLabel>
            <Input {...field} value={field.value ?? ''} id={field.name} />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />
      <Button type="submit" disabled={isPending}>
        {isPending ? 'Loading...' : 'Submit'}
      </Button>
    </form>
  );
}
```

- [ ] **Step 3: Verify the change reads correctly**

Run: Read `docs/workflow/03-developer-guide.md` lines 108-165
Confirm: The `onSubmit` now shows `FormData` construction, `showFormError` import, and the two-branch error handling.

- [ ] **Step 4: Commit**

```bash
git add docs/workflow/03-developer-guide.md
git commit -m "docs: fix form component pattern skeleton to match add-court-form implementation"
```
