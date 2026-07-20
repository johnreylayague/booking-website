# useDebounce Hook — Move to lib/hooks.ts

**Goal:** Extract the inline `useDebounce` hook from `courts-search.tsx` into a shared `lib/hooks.ts` file and update the import.

**Architecture:** Single-file shared hooks module under `lib/hooks.ts`. The hook uses React's `useState` and `useEffect` for debouncing.

**Tech Stack:** React hooks

---

### Task 1: Create lib/hooks.ts with useDebounce

**Files:**
- Create: `lib/hooks.ts`

- [ ] **Step 1: Create lib/hooks.ts**

```typescript
import { useState, useEffect } from 'react';

export function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debouncedValue;
}
```

- [ ] **Step 2: Commit**

```bash
git add lib/hooks.ts
git commit -m "feat(hooks): add useDebounce hook"
```

---

### Task 2: Update courts-search.tsx import

**Files:**
- Modify: `app/admin/courts/_components/courts-search.tsx`

- [ ] **Step 1: Replace inline hook with import**

In `app/admin/courts/_components/courts-search.tsx`, remove the inline `useDebounce` function definition and add the import at the top of the file:

```typescript
import { useDebounce } from '@/lib/hooks';
```

- [ ] **Step 2: Verify usage unchanged**

The existing call on line 27 should remain unchanged:
```typescript
const debouncedSearch = useDebounce(searchValue, 500);
```

- [ ] **Step 3: Commit**

```bash
git add app/admin/courts/_components/courts-search.tsx
git commit -m "refactor(courts-search): import useDebounce from shared hooks"
```

---

**Plan complete.** Two execution options:

**1. Subagent-Driven (recommended)** - I dispatch a fresh subagent per task, review between tasks, fast iteration

**2. Inline Execution** - Execute tasks in this session using executing-plans, batch execution with checkpoints

**Which approach?**
