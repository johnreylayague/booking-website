# Fix Idempotency Key Reset on New Booking

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reset `idempotencyKey` after a successful booking so the user can re-book on the same page without triggering a duplicate-insert guard.

**Problem:** Currently `useRef` initializes once on component mount. After booking successfully, trying to book again on the same court without navigating away reuses the old key → returns existing booking instead of creating a new one.

**Solution:** Reset `idempotencyKeyRef.current = crypto.randomUUID()` after a successful booking inside `handleBook`.

---

## Task 1: Reset idempotencyKey After Successful Booking

**Files:**
- Modify: `components/shared/booking-panel-client.tsx`

- [ ] **Step 1: Reset idempotency key after successful booking**

Find the `handleBook` async function. Right after `setStep('confirmation')` (the successful booking path), add:

```typescript
// Generate fresh idempotency key for next booking attempt
// This prevents duplicate inserts if user re-books without navigating away
idempotencyKeyRef.current = crypto.randomUUID();
```

This goes after `setReferenceNumber(result.referenceNumber)` and `setStep('confirmation')` inside the `try` block.

- [ ] **Step 2: Verify no ESLint errors**

```bash
npx eslint components/shared/booking-panel-client.tsx --quiet
```

Expected: no errors

- [ ] **Step 3: Commit**

```bash
git add components/shared/booking-panel-client.tsx
git commit -m "fix(booking): reset idempotencyKey after successful booking

idempotencyKey now refreshes after each successful booking, allowing
the user to re-book on the same page without triggering the
idempotency duplicate-insert guard.

Co-Authored-By: Claude <noreply@anthropic.com>"
```
