# Fix Idempotency Key Reset on New Booking

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reset `idempotencyKey` when the user starts a new booking flow (opens modal / selects new slot), so each booking attempt gets a fresh key.

**Problem:** Currently `useRef` initializes once on component mount. After booking successfully, trying to book again on the same court without navigating away reuses the old key → returns existing booking instead of creating a new one.

**Solution:** Reset `idempotencyKeyRef.current = crypto.randomUUID()` when the user initiates a new booking — either when the modal opens or when the user selects a new date/slot for a fresh booking.

---

## Task 1: Reset idempotencyKey on New Booking Flow

**Files:**
- Modify: `components/shared/booking-panel-client.tsx`

- [ ] **Step 1: Update `handleDateSelect` to reset idempotency key**

Find the `handleDateSelect` function. At the start of the function (before doing anything else), add:

```typescript
const handleDateSelect = async (date: Date | undefined) => {
  // Start fresh booking flow — new date means new idempotency key
  idempotencyKeyRef.current = crypto.randomUUID();
  // ... rest of existing code
};
```

- [ ] **Step 2: Update `setModalOpen` handler to reset idempotency key**

Find where `setModalOpen` is called (the Dialog `onOpenChange`). Change from:

```tsx
onOpenChange={(open) => {
  if (!open) resetBookingState();
  setModalOpen(open);
}}
```

To:

```tsx
onOpenChange={(open) => {
  if (!open) {
    resetBookingState();
    // Reset idempotency key when modal closes — next booking is fresh
    idempotencyKeyRef.current = crypto.randomUUID();
  }
  setModalOpen(open);
}}
```

- [ ] **Step 3: Verify no ESLint errors**

```bash
npx eslint components/shared/booking-panel-client.tsx --quiet
```

Expected: no errors

- [ ] **Step 4: Commit**

```bash
git add components/shared/booking-panel-client.tsx
git commit -m "fix(booking): reset idempotencyKey on new booking flow

idempotencyKey now resets when user picks a new date or closes
the booking modal. Each distinct booking attempt gets a fresh key.

Co-Authored-By: Claude <noreply@anthropic.com>"
```
