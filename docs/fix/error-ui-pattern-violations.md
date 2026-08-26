# Error UI Pattern Violations — Before/After Fixes

Generated: 2026-08-26
Status: PENDING — fixes not yet applied

---

## 1. `app/(protected)/staff/page.tsx` — lines 18-26

**Issue:** Uses `redirect()` instead of inline error components. Anti-pattern per doc §6.

**VS Code:** `vscode://file/D:\Github\booking-website\.claude\worktrees\refactor-customer\app\(protected)\staff\page.tsx:18`

### BEFORE

```tsx
// app/(protected)/staff/page.tsx:17-26
const perm = await requirePermission(AUTH_PERMISSIONS.STAFF_ACCESS);
if (perm.type === ActionResult.UNAUTHORIZED) {
  redirect(ROUTES.AUTH_LOGIN);
}
if (perm.type === ActionResult.FORBIDDEN) {
  redirect(FORBIDDEN_PATH);
}
if (perm.type === ActionResult.UNEXPECTED) {
  redirect(FORBIDDEN_PATH);
}
```

### AFTER

```tsx
// Add imports
import { SessionExpired } from '@/components/shared/error/session-expired';
import { AccessDenied } from '@/components/shared/error/access-denied';
import { UnexpectedError } from '@/components/shared/error/unexpected-error';
import { LOGIN_ROUTES } from '@/constants/routes';

const STAFF_LOGIN_HREF = LOGIN_ROUTES['/staff'];

// Replace redirect() calls (lines 18-26)
if (perm.type === ActionResult.UNAUTHORIZED) {
  return <SessionExpired loginHref={STAFF_LOGIN_HREF} />;
}
if (perm.type === ActionResult.FORBIDDEN) {
  return <AccessDenied />;
}
if (perm.type === ActionResult.UNEXPECTED) {
  return <UnexpectedError message={perm.message} />;
}
```

---

## 2. `app/(protected)/cashier/bookings/page.tsx` — lines 111, 136

**Issue:** Uses string literal `'success'` instead of `ActionResult.SUCCESS` constant.

**VS Code:** `vscode://file/D:\Github\booking-website\.claude\worktrees\refactor-customer\app\(protected)\cashier\bookings\page.tsx:111`

### BEFORE (line ~111)

```tsx
facetsResult.type === 'success';
```

### AFTER (line ~111)

```tsx
// Add import at top of file
import { ActionResult } from '@/utils/action-result';
// ...
facetsResult.type === ActionResult.SUCCESS;
```

### BEFORE (line ~136)

```tsx
res.type === 'success' ? res.data : 0;
```

### AFTER (line ~136)

```tsx
res.type === ActionResult.SUCCESS ? res.data : 0;
```

---

## 3. `app/(protected)/cashier/bookings/page.tsx` — missing UNAUTH/FORBIDDEN/UNEXPECTED guards

**Issue:** No guards on `getCashierFilterFacets` and `getOutOfRangeUpcomingCount` results. Permission errors silently fall through to blank data.

**VS Code:** `vscode://file/D:\Github\booking-website\.claude\worktrees\refactor-customer\app\(protected)\cashier\bookings\page.tsx:111`

### BEFORE (around line ~111)

```tsx
const facetsResult = await getCashierFilterFacets(params);
const filterFacets: CashierFilterFacets =
  facetsResult.type === ActionResult.SUCCESS
    ? facetsResult.data
    : { channel: { online: 0, walkin: 0 }, statuses: [], venues: [] };
```

### AFTER (around line ~111)

```tsx
const facetsResult = await getCashierFilterFacets(params);
if (facetsResult.type === ActionResult.UNAUTHORIZED) {
  return <SessionExpired loginHref={CASHIER_LOGIN_HREF} />;
}
if (facetsResult.type === ActionResult.FORBIDDEN) {
  return <AccessDenied />;
}
if (facetsResult.type === ActionResult.UNEXPECTED) {
  return <UnexpectedError message={facetsResult.message} />;
}
const filterFacets = facetsResult.data;
```

Same pattern for `getOutOfRangeUpcomingCount` result (around line ~136).

---

## 4. `services/page-service.ts` — `getPageRbacCapabilities`

**Issue:** Service returns `PageRbacCapabilities | RequirePermissionResult` (plain object union). Forces pages to use `'type' in` discrimination — a page-level workaround for a service-layer design problem.

**VS Code:** `vscode://file/D:\Github\booking-website\.claude\worktrees\refactor-customer\services\page-service.ts`

### BEFORE (`services/page-service.ts` — around line ~231)

```ts
export async function getPageRbacCapabilities(
  userId: string
): Promise<PageRbacCapabilities | RequirePermissionResult> {
  const perm = await requirePermission(PERMISSIONS.RBAC_MANAGE);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
  }
  // ...
  return capabilities; // plain object, no type tag
}
```

### AFTER (`services/page-service.ts` — around line ~231)

```ts
import { type SuccessResult } from '@/utils/action-result';

export type GetPageRbacCapabilitiesResult =
  SuccessResult<PageRbacCapabilities> | RequirePermissionResult;

export async function getPageRbacCapabilities(
  userId: string
): Promise<GetPageRbacCapabilitiesResult> {
  const perm = await requirePermission(PERMISSIONS.RBAC_MANAGE);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
  }
  // ...
  return {
    type: ActionResult.SUCCESS,
    data: capabilities,
    message: 'Capabilities loaded.',
  };
}
```

---

## 5. `app/(protected)/admin/pages/page.tsx` — lines 27, 51

**Issue:** Uses `'type' in` discrimination on secondary result. Also has `throw new Error('Unreachable')`.

**VS Code:** `vscode://file/D:\Github\booking-website\.claude\worktrees\refactor-customer\app\(protected)\admin\pages\page.tsx:51`

### BEFORE (line ~27)

```tsx
throw new Error('Unreachable');
```

### AFTER (line ~27)

```tsx
// Remove — no longer reachable once proper guards are in place
```

### BEFORE (line ~51)

```tsx
if ('type' in capabilitiesResult) {
  capabilities = { canCreate: false, canUpdate: false, canDelete: false };
} else {
  capabilities = capabilitiesResult;
}
```

### AFTER (line ~51)

```tsx
// Requires service fix first (see section 4 above)
const capabilitiesResult = await getPageRbacCapabilities(user.id);
if (capabilitiesResult.type === ActionResult.UNAUTHORIZED) {
  return <SessionExpired loginHref={ADMIN_LOGIN_HREF} />;
}
if (capabilitiesResult.type === ActionResult.FORBIDDEN) {
  return <AccessDenied />;
}
if (capabilitiesResult.type === ActionResult.UNEXPECTED) {
  return <UnexpectedError message={capabilitiesResult.message} />;
}
const capabilities = capabilitiesResult.data;
```

---

## 6. `docs/notes/error-ui-pattern.md` — section 5 rollout list

**Issue:** Missing pages from rollout list.

**VS Code:** `vscode://file/D:\Github\booking-website\.claude\worktrees\refactor-customer\docs\notes\error-ui-pattern.md:134`

### BEFORE (around line ~134)

```markdown
- `app/(protected)/cashier/pos/page.tsx` — `LOGIN_ROUTES['/cashier']`
```

### AFTER (around line ~134)

```markdown
- `app/(protected)/cashier/pos/page.tsx` — `LOGIN_ROUTES['/cashier']`
- `app/(protected)/cashier/dashboard/page.tsx` — `LOGIN_ROUTES['/cashier']`
- `app/(protected)/staff/page.tsx` — `LOGIN_ROUTES['/staff']`
```

Note: `cashier/revenue/page.tsx` intentionally omits ActionResult guards — its services swallow errors internally and return empty defaults. Either refactor services to return `ActionResult` or document as out-of-scope.

---

## Summary

| #   | File                                        | Lines    | Fix                                                                         |
| --- | ------------------------------------------- | -------- | --------------------------------------------------------------------------- |
| 1   | `app/(protected)/staff/page.tsx`            | 18-26    | Replace `redirect()` with `SessionExpired`/`AccessDenied`/`UnexpectedError` |
| 2   | `app/(protected)/cashier/bookings/page.tsx` | 111, 136 | `'success'` → `ActionResult.SUCCESS`                                        |
| 3   | `app/(protected)/cashier/bookings/page.tsx` | ~111     | Add UNAUTH/FORBIDDEN/UNEXPECTED guards                                      |
| 4   | `services/page-service.ts`                  | ~231     | Wrap success in `SuccessResult<PageRbacCapabilities>`                       |
| 5   | `app/(protected)/admin/pages/page.tsx`      | 27, 51   | Use `=== ActionResult.X` guards after service fix                           |
| 6   | `docs/notes/error-ui-pattern.md`            | ~134     | Add missing pages to rollout list                                           |
