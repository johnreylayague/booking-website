# Add Court Form Server Error Handling Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Handle server action errors in `AddCourtForm` by calling `setError` on each field that has errors, instead of always calling `onSuccess`.

**Architecture:** Store the `addCourt` response, check for `errors`, use `setError` to map `Record<string, string[]>` errors to fields, only call `onSuccess?.()` if no server errors.

**Tech Stack:** React Hook Form, TypeScript

---

### Task 1: Handle server errors in AddCourtForm

**Files:**
- Modify: `app/admin/courts/_components/add-court-form.tsx`

- [ ] **Step 1: Update onSubmit to handle server action response**

Replace the `onSubmit` function (lines 49-63) with:

```typescript
const onSubmit = handleSubmit(async (data: CourtFormData) => {
  const formData = new FormData();
  Object.entries(data).forEach(([key, value]) => {
    if (value !== undefined) formData.set(key, value);
  });

  if (data.venueUuid) {
    const selectedVenue = venues.find((v) => v.uuid === data.venueUuid);
    if (selectedVenue) formData.set('location', selectedVenue.address);
  }

  const result = await addCourt(formData);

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
```

Note: `setError` comes from `useForm()` — add it to the destructured values: `const { handleSubmit, control, setError } = useForm<CourtFormData>(...)`. Use it directly as `setError(...)` not `form.setError(...)`.
