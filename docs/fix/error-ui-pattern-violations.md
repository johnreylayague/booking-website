# Error UI Pattern Violations — Before/After Fixes

## 1. `staff/page.tsx` — lines 18-26

Uses `redirect()` instead of inline error components. Anti-pattern per doc §6.

**BEFORE:**

```tsx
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

**AFTER:**

```tsx
import { SessionExpired } from '@/components/shared/error/session-expired';
import { AccessDenied } from '@/components/shared/error/access-denied';
import { UnexpectedError } from '@/components/shared/error/unexpected-error';
import { LOGIN_ROUTES } from '@/constants/routes';

const STAFF_LOGIN_HREF = LOGIN_ROUTES['/staff'];

// ...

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

## 2. `cashier/bookings/page.tsx` — lines 111, 136

Uses string literal `'success'` instead of `ActionResult.SUCCESS` constant.

**BEFORE (line ~111):**

```tsx
facetsResult.type === 'success';
```

**AFTER:**

```tsx
import { ActionResult } from '@/utils/action-result';
// ...
facetsResult.type === ActionResult.SUCCESS;
```

**BEFORE (line ~136):**

```tsx
res.type === 'success' ? res.data : 0;
```

**AFTER:**

```tsx
res.type === ActionResult.SUCCESS ? res.data : 0;
```

---

## 3. `cashier/bookings/page.tsx` — missing UNAUTH/FORBIDDEN/UNEXPECTED guards

No guards on `getCashierFilterFacets` and `getOutOfRangeUpcomingCount` results. Permission errors silently fall through to blank data.

**BEFORE:**

```tsx
const facetsResult = await getCashierFilterFacets(params);
const filterFacets: CashierFilterFacets =
  facetsResult.type === 'success' // no guard for UNAUTH/FORBIDDEN/UNEXPECTED
    ? facetsResult.data
    : { channel: { online: 0, walkin: 0 }, statuses: [], venues: [] };
```

**AFTER:**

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

Same pattern for `getOutOfRangeUpcomingCount` result.

---

## 4. `services/page-service.ts` — `getPageRbacCapabilities`

Root cause: service returns `PageRbacCapabilities | RequirePermissionResult` (plain object union). This forces the page to use `'type' in` discrimination — a page-level workaround for a service-layer design problem.

**Fix at the service level so pages get a consistent `SuccessResult<T> | ErrorResult` union.**

**BEFORE (`services/page-service.ts`):**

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

**AFTER (`services/page-service.ts`):**

```ts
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

**`admin/pages/page.tsx` — AFTER (clean `=== ActionResult.X` guards, no `'type' in`):**

```tsx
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

Also remove `throw new Error('Unreachable')` on line ~27 — no longer reachable once guards are in place.

Rule: discrimination logic belongs in the service layer. Pages should receive a consistent `SuccessResult<T> | ErrorResult` union.

---

## 5. `cashier/dashboard/page.tsx` — line 46

Uses `as` cast for data access after guards. TypeScript can't narrow `ReportOverviewResult | RequirePermissionResult` because both have `type: ActionResult.SUCCESS` on the success branch.

**BEFORE (line ~46):**

```tsx
const data = (result as ReportOverviewResult).data;
```

**AFTER:**
Refactor `getReportOverview` to return `SuccessResult<ReportOverview> | RequirePermissionResult` so the return type union becomes unambiguous.

```ts
// services/report-service.ts
export type ReportOverviewResult = SuccessResult<ReportOverview>;
```

With this change, the union `ReportOverviewResult | RequirePermissionResult` has distinct `type` values on all branches — TypeScript can narrow after guards without the `as` cast.

---

## 6. `cashier/dashboard/page.tsx` — FORBIDDEN uses `ReportsError` instead of `AccessDenied`

**BEFORE (line ~33):**

```tsx
if (result.type === ActionResult.FORBIDDEN) {
  return <ReportsError message="You do not have permission to view reports." />;
}
```

**AFTER:**

```tsx
if (result.type === ActionResult.FORBIDDEN) {
  return <AccessDenied />;
}
```

---

## 7. Doc: `docs/notes/error-ui-pattern.md` — section 5 rollout list

Add missing pages and update section 5 to include:

```markdown
- `app/(protected)/staff/page.tsx` — `LOGIN_ROUTES['/staff']`
- `app/(protected)/cashier/bookings/page.tsx` — `LOGIN_ROUTES['/cashier']`
```

Note: `cashier/revenue/page.tsx` intentionally omits ActionResult guards — its services swallow errors internally and return empty defaults. Either refactor services to return `ActionResult` or document as out-of-scope.
