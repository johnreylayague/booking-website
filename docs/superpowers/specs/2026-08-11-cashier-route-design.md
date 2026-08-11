# Cashier Route + Sidebar Design

**Date:** 2026-08-11
**Branch:** `20-booking-list`
**Predecessor spec:** `docs/superpowers/specs/2026-08-11-bookings-list-cashier-view-design.md` (the cashier booking list feature itself)

## Goal

Move the existing cashier booking list from the placeholder `(public-terminal)` route group into a proper `(protected)/cashier/*` route group with a sidebar layout (matching the admin pattern), add two related sidebar pages (Today's arrivals, History), and introduce a cashier-specific permission key + role so cashiers are distinct from generic staff.

## Scope

In scope:

- New route group `app/(protected)/cashier/` with sidebar + content layout
- New `CashierSidebar` component (mirrors `AdminSidebar`)
- Move existing `app/(public-terminal)/booking/list/` into `app/(protected)/cashier/booking/`
- Three sidebar pages: Bookings, Today's arrivals, History
- New permission key `cashier.access`
- New role `cashier` (added to existing `staff-team` group)
- New page-table entries for `/cashier`, `/cashier/booking`, `/cashier/today`, `/cashier/history`
- New login route `app/(public)/auth/cashier/login/`
- Drop inline `requireAuth()` from `getCashierBookingsAction` (shared layout handles it)
- Update Playwright helpers + spec selectors

Out of scope:

- Manager dashboard, refunds, no-show reporting, staff messaging
- Custom per-page theming
- Breadcrumbs within the cashier section
- Renaming or removing the existing `/staff` page (staff role still works there)
- Touching the admin or customer routes

## Decisions locked during brainstorming

| Decision | Value |
|---|---|
| Route prefix | `/cashier` parent, `/cashier/booking` sub-page (matches admin's `/admin/courts` shape) |
| Sidebar scope | 3 pages: Bookings, Today's arrivals, History |
| Login route | `/auth/cashier/login` (cashier-specific; not `/auth/staff/login`) |
| History page actions | Read-only — no check-in / no-show buttons |
| Cashier permission | `cashier.access` (distinct from `staff.access`) |
| Cashier group | Reuse `staff-team`; add `cashier` role to it |

## File structure

```
app/(protected)/cashier/
├── layout.tsx                              (NEW — server, sidebar + content)
├── booking/
│   ├── page.tsx                            (MOVED from app/(public-terminal)/booking/list/)
│   ├── loading.tsx                         (MOVED)
│   └── _components/
│       ├── cashier-bookings-filters.tsx    (MOVED)
│       ├── cashier-bookings-table.tsx      (MOVED)
│       ├── cashier-bookings-table-skeleton.tsx (MOVED)
│       ├── cashier-bookings-pagination.tsx (MOVED)
│       ├── check-in-button.tsx             (MOVED)
│       ├── no-show-button.tsx              (MOVED)
│       └── time-left-cell.tsx              (MOVED)
├── today/
│   ├── page.tsx                            (NEW — same table, date locked to today, status=upcoming)
└── history/
    ├── page.tsx                            (NEW — read-only, accepts ?date=YYYY-MM-DD)

app/(public)/auth/cashier/login/
├── page.tsx                                (NEW — mirrors auth/staff/login)
└── _components/cashier-login-form.tsx      (NEW)

components/cashier/
└── cashier-sidebar.tsx                     (NEW — mirrors AdminSidebar)

app/(public-terminal)/                      (DELETED — no other pages live there)
```

## Data flow

```
Cashier opens browser
   → /auth/cashier/login
   → POST login (better-auth)
   → router.push('/cashier')
   → (protected)/layout.tsx: requirePageAccess('/cashier')
     → page table lookup → /cashier row exists with cashier.access permission
     → user has cashier.access (via staff-team → cashier role)
     → renders <CashierLayout>
       → (protected)/cashier/layout.tsx fetches visible cashier pages
       → renders <CashierSidebar> + {children}
       → /cashier page.tsx renders (redirects to /cashier/booking)
   → /cashier/booking renders table
     → page calls getCashierBookingsAction({ date, status, ... })
       → action no longer calls requireAuth() (shared layout did it)
       → service.getCashierBookingsPage → requirePermission(cashier.access key)
         → DTO returns paginated rows
     → page renders <CashierBookingsTable>
       → CONFIRMED rows show <CheckInButton> + <NoShowButton>
       → CHECKED_IN rows show <TimeLeftCell>
       → terminal rows show status badge only
```

## Component design

### `components/cashier/cashier-sidebar.tsx`

Mirrors `components/admin/admin-sidebar.tsx`:

```ts
interface CashierSidebarProps {
  visibleHrefs?: string[];                              // permission-filtered cashier pages
  pages?: Array<{                                       // display labels + icon keys from DB
    pathPattern: string;
    displayName: string;
    icon: string | null;
  }>;
  userName?: string;
  userEmail?: string;
}
```

Differences from `AdminSidebar`:
- Brand badge: `<Badge>Cashier</Badge>` instead of `Admin`
- Logout redirects to `/auth/cashier/login` instead of `/auth/admin/login`
- Icon resolution: use `lib/icons/page-icons.ts`'s lookup (existing `'briefcase'` covers the cashier home page; new `'calendar-check'` for today's arrivals, `'history'` for history — added to `lib/icons/page-icons.ts` if missing)
- `isActive` logic mirrors admin: `/cashier` only active on exact match; `/cashier/booking`, `/cashier/today`, `/cashier/history` active on `pathname.startsWith(href)`

### `app/(protected)/cashier/layout.tsx`

Server component, mirrors `app/(protected)/admin/layout.tsx`:

```tsx
import { CashierSidebar } from '@/components/cashier/cashier-sidebar';
import { getSessionUserDTO } from '@/data/auth';
import { getVisiblePagesForUser } from '@/services/page-service';

export default async function CashierLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUserDTO();
  const visiblePages = user ? await getVisiblePagesForUser(user.id) : [];
  const cashierPages = visiblePages.filter((p) =>
    p.pathPattern.startsWith('/cashier')
  );
  const visibleHrefs = cashierPages.map((p) => p.pathPattern);

  return (
    <div className="flex min-h-screen">
      <CashierSidebar
        visibleHrefs={visibleHrefs}
        pages={cashierPages}
        userName={user?.name}
        userEmail={user?.email}
      />
      <div className="flex-1 p-8 overflow-auto">{children}</div>
    </div>
  );
}
```

The shared `(protected)/layout.tsx` already runs `requirePageAccess(pathname)` for every page under this group — auth is automatic.

### `/cashier/today/page.tsx`

Reuses `CashierBookingsTable` + `CashierBookingsFilters` (the filter bar's date input is locked to today; status defaults to `'upcoming'`). Same component composition as `/cashier/booking`, but with hardcoded `searchParams` defaults. Action buttons (check-in / no-show) work identically.

### `/cashier/history/page.tsx`

Same table + filters but **read-only**: a new `<CashierBookingsHistoryTable>` component (or a prop `readOnly?: boolean` on the existing table) suppresses the action cell when true. Status filter remains — the cashier can still narrow by past CHECKED_IN, NO_SHOW, etc. Accepts `?date=YYYY-MM-DD` (default: any past date, no date lock).

**Note:** the simplest implementation is to add a `readOnly` prop to `CashierBookingsTable`. When true, the action cell renders the status badge instead of buttons. No new component file.

## Page table additions

`prisma/seed.ts` `pageSeeds` array — add four rows:

| pathPattern | displayName | requiredPermissionId | icon |
|---|---|---|---|
| `/cashier` | Cashier Home | `cashier.access` | `briefcase` |
| `/cashier/booking` | Bookings | `cashier.access` | `list-ordered` |
| `/cashier/today` | Today's Arrivals | `cashier.access` | `calendar-check` |
| `/cashier/history` | History | `cashier.access` | `history` |

Re-run `npx prisma db seed` to apply (seed is idempotent).

## Permission + role changes

### `lib/auth/permissions-seed.ts`

Add to `PERMISSION_DEFINITIONS`:

```ts
{
  resource: 'cashier',
  action: 'access',
  key: 'cashier.access',
}
```

Add to `ROLE_PERMISSION_KEYS` for the new `cashier` role:

```ts
cashier: [
  'cashier.access',
  'bookings.view',
  'bookings.update',
  'profile.view',
  'profile.update',
],
```

### `prisma/seed.ts`

Add a `cashier` role alongside the existing `admin`, `super-admin`, `staff`, `customer` roles:

```ts
const cashierRole = await tx.role.upsert({
  where: { slug: 'cashier' },
  update: {},
  create: { slug: 'cashier', name: 'Cashier' },
});
```

Attach the new `cashier` role to the existing `staff-team` group (so users in `staff-team` inherit both `staff` and `cashier` role permissions). The existing `staff` role remains attached to `staff-team` — no disruption to staff-role-only users.

Update the `rolePermissionSeeds` array to include `['cashier', cashierRole.id]`.

## Login route

### `app/(public)/auth/cashier/login/page.tsx` + `cashier-login-form.tsx`

Mirrors `app/(public)/auth/staff/login/`:

```tsx
// cashier-login-form.tsx (key lines)
const result = await login(formData);
// ...handle errors...
router.push('/cashier');           // post-login landing
router.refresh();
```

`/cashier` page redirects to `/cashier/booking` via `redirect('/cashier/booking')` on its server component.

## Action layer changes

### `actions/cashier-booking-actions.ts`

Drop the `await requireAuth()` call from `getCashierBookingsAction` only:

```ts
export async function getCashierBookingsAction(params: {...}): Promise<...> {
  // requireAuth() removed — shared (protected)/layout.tsx handles it
  try {
    return await getCashierBookingsPage(params);
  } catch (error) {
    console.error('Failed to fetch cashier bookings:', error);
    return { items: [], total: 0, totalPages: 0 };
  }
}
```

Write actions (`checkInBookingAction`, `markBookingNoShowAction`) unchanged — they keep their `ForbiddenError` mapping. The shared layout's `requirePageAccess('/cashier/booking')` ensures the user is signed in before these actions run.

## Test updates

### `tests/helpers/auth.ts`

Rename `signInAsStaff` → `signInAsCashier`. Update:

- Navigate to `${base}/auth/cashier/login`
- Use credentials `cashier@example.com` / `Cashier123!`
- Click button labeled "Login as Cashier" (matches the new login form)
- Wait for URL change off `/auth/`

### `tests/cashier-bookings-list.spec.ts`

Update `page.goto('/booking/list')` → `page.goto('/cashier/booking')`. Test seed data references (`TEST-1` through `TEST-9`) stay the same — already in the DB.

## Acceptance criteria mapping

| Criterion | Where satisfied |
|---|---|
| Cashier can navigate to `/cashier/booking` | `app/(protected)/cashier/booking/page.tsx` |
| Cashier sees sidebar with 3 entries | `app/(protected)/cashier/layout.tsx` + `<CashierSidebar>` |
| Cashier signs in at `/auth/cashier/login` | New login form |
| Non-cashier roles blocked | Shared `(protected)/layout.tsx` `requirePageAccess` against page table |
| Cashier-specific permission gate | New `cashier.access` permission + page table |
| History page is read-only | `readOnly` prop on `CashierBookingsTable` |
| Today's arrivals shows only today | `/cashier/today` page locks `date` to today |
| Existing `/booking/list` URL is removed | `(public-terminal)` route group deleted |

## Risks + open questions

- **Old `/booking/list` URL:** deleting the `(public-terminal)` route group means any bookmarked or shared URL breaks. If this is a concern, add a Next.js redirect from `/booking/list` to `/cashier/booking` in `next.config.ts`. Recommend: just delete and rely on the spec having no public users yet.
- **`/staff` route coexists with `/cashier`:** cashiers can access both because the staff-team group carries both roles. Intentional — gives managers a path to staff-only pages later without restructuring. If undesired, narrow the staff-team to only carry the staff role going forward.
- **Sidebar's `cashier` icon key:** `lib/icons/page-icons.ts` may not have a `cashier` icon key. The plan uses `briefcase` for `/cashier` (which exists for the staff section) — this is fine. `calendar-check` and `history` may need to be added.
- **Cashier home page (`/cashier`) is empty:** the page itself just redirects to `/cashier/booking`. If you want a real landing dashboard, add it as a future task.

## Implementation strategy

`/sub-agent` dispatch:

| Task | Sub-agent |
|---|---|
| Add `cashier.access` permission + `cashier` role to `lib/auth/permissions-seed.ts` and `prisma/seed.ts`; re-seed DB | `function-author` |
| Create `components/cashier/cashier-sidebar.tsx` | `function-author` |
| Create `app/(protected)/cashier/layout.tsx` + relocate the moved files | `function-author` |
| Create `/cashier/today` and `/cashier/history` pages | `function-author` |
| Create `app/(public)/auth/cashier/login/page.tsx` + form | `function-author` |
| Update `actions/cashier-booking-actions.ts` (drop `requireAuth()`) | `function-author` |
| Update `tests/helpers/auth.ts` + `tests/cashier-bookings-list.spec.ts` | `qa-engineer` (Playwright) |
| Lint + build verification | `function-author` |
