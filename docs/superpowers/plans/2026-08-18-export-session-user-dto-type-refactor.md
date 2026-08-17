# Session User DTO Type Annotation Refactor

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the redundant `Awaited<ReturnType<typeof getSessionUserDTO>>` type annotation in `services/customer-dashboard-service.ts` with the already-exported `SessionUserDTO | null` type.

**Architecture:** Direct import of an existing exported interface from `data/auth.ts`. No new types, no runtime changes.

**Tech Stack:** TypeScript, Next.js, Prisma, better-auth (unchanged)

**Spec:** This plan (no separate spec doc)

---

## Context

`data/auth.ts:19-23` already exports `SessionUserDTO` as a public interface:

```ts
export interface SessionUserDTO {
  id: string;
  email: string;
  name: string;
}
```

`getSessionUserDTO()` is declared as `Promise<SessionUserDTO | null>` at `data/auth.ts:25`.

`services/customer-dashboard-service.ts:24` redundantly types a local `user` variable as:

```ts
let user: Awaited<ReturnType<typeof getSessionUserDTO>>;
```

This:
1. Bypasses the already-exported `SessionUserDTO` type
2. Couples the local variable's type to the function's *implementation* rather than its declared return type
3. Is harder to read and breaks IDE "Go to Definition" navigation

---

## File Structure

### Files modified

- `services/customer-dashboard-service.ts` — replace the redundant annotation with `SessionUserDTO | null`; add `type` import.

### Files unchanged

- `data/auth.ts` — `SessionUserDTO` is already exported
- `app/(protected)/customer/page.tsx` — calls `getCustomerDashboardData()`; uses inferred return type; no change needed
- `docs/notes/server-action-client-flow.md` — unrelated (covers server actions, not service-layer queries)

---

## Doc Compliance Finding — `getCustomerDashboardData`

**`docs/notes/server-action-client-flow.md` does NOT apply to `getCustomerDashboardData`.**

The doc covers **server actions** — files in `actions/*-actions.ts` that:
- Use `'use server'` directive
- Take user input via `safeParse`
- Return an `ActionResult` discriminated union (`success | validation | unauthorized | forbidden | unexpected`)
- Use `revalidatePath` on success

`getCustomerDashboardData` is a **service-layer query function** in `services/customer-dashboard-service.ts`:
- Read-only (no `safeParse`, no `revalidatePath`, no `'use server'`)
- Returns a plain typed interface (`NextBookingData`), not an `ActionResult` discriminated union
- Composes existing DTOs from `data/` and `services/booking-service`

**Action: No change.** The function correctly follows the service-layer pattern (`'server-only'` import, throws `QueryError`, returns a typed DTO).

---

## Global Constraints

- No runtime behavior changes
- No new types introduced
- No tests to update (no test file references `customer-dashboard-service.ts` or `Awaited<ReturnType<typeof getSessionUserDTO>>`)
- TypeScript strict mode must remain clean

---

### Task 1: Replace redundant type annotation in customer dashboard service

**Files:**
- Modify: `services/customer-dashboard-service.ts:4` (import line)
- Modify: `services/customer-dashboard-service.ts:24` (type annotation line)

**Interfaces:**
- Consumes: `SessionUserDTO` (exported from `data/auth.ts:19`)
- Produces: local `user` variable typed as `SessionUserDTO | null`

- [ ] **Step 1: Update the import line**

Replace line 4 of `services/customer-dashboard-service.ts`:

```ts
import { getSessionUserDTO } from '@/data/auth';
```

with:

```ts
import { getSessionUserDTO, type SessionUserDTO } from '@/data/auth';
```

This follows the project's existing import convention — see `actions/auth-actions.ts:23`:
```ts
import { getSessionUserDTO, type SessionUserDTO } from '@/data/auth';
```

- [ ] **Step 2: Replace the type annotation**

Replace line 24 of `services/customer-dashboard-service.ts`:

```ts
  let user: Awaited<ReturnType<typeof getSessionUserDTO>>;
```

with:

```ts
  let user: SessionUserDTO | null;
```

The destructured assignment on line 28 (`[user, allBookings] = await Promise.all([...])`) still works — `user` will be inferred as `SessionUserDTO | null` from the awaited promise tuple.

- [ ] **Step 3: Verify TypeScript compiles**

Run:
```bash
npx tsc --noEmit
```

Expected: No errors. The local `user` variable retains its `SessionUserDTO | null` type. Subsequent usage at line 67 (`user?.name?.split(' ')[0]`) and line 69 (`user?.name`) still type-checks correctly with optional chaining.

- [ ] **Step 4: Run lint**

Run:
```bash
npm run lint
```

Expected: No new lint errors. No unused imports (`SessionUserDTO` is now used).

- [ ] **Step 5: Commit**

Run:
```bash
git add services/customer-dashboard-service.ts
git commit -m "refactor(services): use exported SessionUserDTO instead of Awaited<ReturnType<>>"
```

---

## Self-Review

**1. Spec coverage:** Both concerns addressed — (a) doc-compliance check documented as a non-issue, (b) type refactor in Task 1.

**2. Placeholder scan:** No TBDs, no "implement later", all code shown verbatim.

**3. Type consistency:**
- `SessionUserDTO` shape used here matches `data/auth.ts:19-23` (id, email, name) — confirmed by import
- `user: SessionUserDTO | null` matches `getSessionUserDTO()` return type `Promise<SessionUserDTO | null>` — confirmed
- No other consumers depend on the old annotation (grep verified: only one occurrence in live code, one in `docs/superpowers/plans/2026-08-03-auth-routing-refactor-plan.md:757` which is a historical plan doc, not live code)

---

Plan complete and saved to `docs/superpowers/plans/2026-08-18-export-session-user-dto-type-refactor.md`.

**Two execution options:**

1. **Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks, fast iteration
2. **Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints

**Which approach?**
