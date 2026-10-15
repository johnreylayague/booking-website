# Open Issues

Pending tasks translated and consolidated from `todo.txt`. Each item lists the page/area, the problem, and the desired fix.

---

## 1. Fix walk-in booking status and check-in eligibility for midnight slots (23:00 – 00:00)

- **Branch**: `fix/midnight-booking-checkin`
- **Pages/Routes**: `/cashier/pos`, `/cashier/bookings`
- **Original Report**:
  > `/cashier/pos walkin booking payment pag input og time 23:00 – 00:00, dli ma tag as booked, og sa /cashier/bookings d ma checkin bisan within sa time range ra 11:37 ako current time`
- **Problem**:
  - On `/cashier/pos`: When creating and paying for a walk-in booking with a midnight end-time (`23:00 – 00:00`), the booking is not properly tagged or marked as `Booked` after payment.
  - On `/cashier/bookings`: The cashier cannot check in the booking even when the current time is within the active slot (e.g., at `11:37 PM` / `23:37`).
  - _Cause_: Midnight (`00:00`) is likely evaluated as the start of the current day rather than the end of the slot / next day, causing inverted time-range checks and failing both the booking status transition and check-in range validations.
- **Expected**:
  - Walk-in bookings with time ranges spanning midnight (such as `23:00 – 00:00`) must correctly transition to `Booked` status upon successful payment.
  - Cashiers must be able to check in bookings whenever the current time falls within the scheduled slot range.
- **Status**: ⬜ Not Done

## 2. Restore customer group's access to its own customer pages after RBAC change

- **Branch**: `fix/restore-customer-rbac-access`
- **Problem**:
  - Removed customer group's access to admin pages
  - Customer account can no longer access its own pages
- **Expected**: Customer group must still reach its own customer pages

## 3. Review and update permission requirements across all server actions

- **Branch**: `refactor/audit-action-permissions`
- **Pages/Routes**: `actions/*`
- **Problem**: Server actions currently have inconsistent permission checks (some check generic access like `admin.access`, while others double-check service permissions or omit action-specific keys).
- **Expected**: Audit all server actions, review the permissions being checked, and enforce exact, appropriate permission keys across all action functions.
- **Status**: ⬜ Not Done

## 4. Add Permission Check Component for Data Tables

- **Branch**: `feature/permission-check-component`
- **Pages/Routes**: Data tables using permission-based access
- **Problem**: Data-fetching tables currently need to verify the user's `.view` permission before loading data. Users without the required permission should not be able to access the table data.
- **Expected**: Create a reusable component for tables that checks the required `.view` permission. If the user does not have permission, display a message telling them that they need to obtain the required permission first.
- **Status**: ⬜ Not Done

## 5. Fix access-denied redirect to land on the correct role landing page

- **Branch**: `fix/access-denied-redirect-role-landing`
- **Problem**: Redirect to the correct session group (staff / admin / cashier)
- **Current behavior**: Lands on a generic denied page

## 6. Switch global time format from 24-hour to 12-hour with AM/PM

- **Branch**: `feat/12-hour-time-format`
- **Problem**: Currently 24-hour format
- **Expected**: Change to 12-hour format with AM/PM

## 7. Prefix booking references with `ONLINE` or `WALKIN` for readability

- **Branch**: `feat/booking-reference-prefix-online-walkin`
- **Problem**: Change ref to `ONLINE` or `WALKIN` so it's readable
- **Example ref**: `CA-2026-000001`

## 8. Decide placement of `createProfileForNewUser` (actions vs service)

- **Branch**: `refactor/relocate-create-profile-for-new-user`
- **Files**: `actions/auth-actions.ts:97`, `data/auth.ts:20`
- **Problem**: Decide: keep logic in actions folder, or move into a service

## 9. Consolidate duplicate user name fields (`user.name` vs `profile.fullname`)

- **Branch**: `refactor/consolidate-user-name-fields`
- **Problem**:
  - `user` table has `name`
  - `profile` table has `fullname`
- **Expected**: Pick one source of truth for display

## 10. Improve coordinates input in `/admin/venues` to match `/admin/courts` UX

- **Branch**: `fix/venues-coordinates-input-ux`
- **Problem**:
  - Edit/add modal: coordinates field format needs improvement
  - Current value: `"{\"lat\":14.5995,\"lng\":120.9842}"`
- **Expected**: Match the location input UX used in `/admin/courts?page=1`

## 11. Display price-per-hour in PHP (₱) instead of `$`

- **Branch**: `fix/display-price-in-php`
- **Problem**: Price per hour shows `$` (dollar)
- **Expected**: Should display `₱` (PHP / Philippine Peso)

## 12. Show user-friendly error when server action body exceeds 1 MB

- **Branch**: `fix/server-action-body-limit-error-message`
- **Problem**: Error: `Body exceeded 1 MB limit. To configure the body size limit for Server Actions, see: https://nextjs.org/docs/app/api-reference/next-config-js/serverActions#bodysizelimit`
- **Expected**: Add a user-facing error message for this limit

## 13. Decide whether admin keeps its own bookings view or reuses cashier's

- **Branch**: `chore/decide-admin-bookings-view`
- **Problem**:
  - Admin already has dashboard + bookings
  - Cashier also has bookings
- **Expected**: Decide: keep admin view or remove and rely on cashier

## 14. Add group filter to admin page list to show which group each page belongs to

- **Branch**: `feat/admin-pages-group-filter`
- **Expected**: Add a filter showing which group a page belongs to

## 15. Refactor server actions to call DTOs directly and inline logic instead of service wrappers

- **Branch**: `refactor/inline-action-dto-calls`
- **Pages/Routes**: `actions/*`
- **Problem**: Several server actions delegate directly to thin service wrappers that simply re-verify permissions or pass through DTO calls, creating unnecessary layers and multiple redundant permission checks.
- **Expected**: Refactor actions to call data layer (DTO) functions directly and perform business logic and single-location permission checks inline within the action functions.
- **Status**: ⬜ Not Done

## 16. Build in-app AI chat feature

- **Branch**: `feat/in-app-ai-chat`
- **Problem**: New feature: in-app AI chat

---

## Suggested priority order

| Priority | Item        | Reason                                                          |
| -------- | ----------- | --------------------------------------------------------------- |
| High     | #1          | POS booking status & midnight check-in time range bug           |
| High     | #2          | RBAC regression blocking customer access                        |
| Medium   | #3          | Security — audit and standardize action permission checks       |
| Medium   | #4          | Security/UX — permission check component for data tables        |
| Medium   | #5, #6, #7  | UX polish (access-denied redirect, 12h time format, ref prefix) |
| Low      | #8, #9      | Code refactoring / source of truth consolidation                |
| Low      | #10, #11, #12 | Admin & UI improvements (coordinates UX, currency, body limit)  |
| Low      | #13, #14    | Admin view decisions & filter improvements                      |
| Low      | #15         | Code architecture — inline DTO calls in server actions          |
| Low      | #16         | New feature — in-app AI chat                                    |
