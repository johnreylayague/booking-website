# Zod flattenError Migration Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace deprecated `result.error.flatten().fieldErrors` with `z.flattenError(result.error)` in all server actions.

**Architecture:** Zod v4 deprecates `.flatten()` on ZodError. The replacement is `z.flattenError(error)` which returns `{ formErrors: string[], fieldErrors: Record<string, string[]> }` — same shape, just a static method instead of an instance method.

**Tech Stack:** Zod v4.4.3, TypeScript

---

### Task 1: Replace flatten().fieldErrors in addCourt

**Files:**
- Modify: `lib/actions/court-actions.ts`

- [ ] **Step 1: Replace deprecated flatten call in addCourt**

In `lib/actions/court-actions.ts`, line 56:

Change:
```typescript
return { errors: result.error.flatten().fieldErrors };
```

To:
```typescript
return { errors: z.flattenError(result.error).fieldErrors };
```

Verify TypeScript compiles cleanly.

---

### Task 2: Replace flatten().fieldErrors in updateCourt

**Files:**
- Modify: `lib/actions/court-actions.ts`

- [ ] **Step 1: Replace deprecated flatten call in updateCourt**

In `lib/actions/court-actions.ts`, line 146:

Change:
```typescript
return { errors: result.error.flatten().fieldErrors };
```

To:
```typescript
return { errors: z.flattenError(result.error).fieldErrors };
```

Verify TypeScript compiles cleanly.
