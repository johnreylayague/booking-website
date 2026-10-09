# Open Issues

Pending tasks translated and consolidated from `todo.txt`. Each item lists the page/area, the problem, and the desired fix.

---

## 1. Enforce per-page and per-button permission checks (drop wildcard targets)

- **Branch**: `fix/enforce-permission-checks-remove-wildcards`
- Verify each group's page access one by one
- On button click, check whether the user has the required permission
- Remove `permission.*` wildcard targets — every permission must be specific, no `*` all
- **Status**: ✅ Done

## 2. Decide placement of `createProfileForNewUser` (actions vs service)

- **Branch**: `refactor/relocate-create-profile-for-new-user`
- **Files**: `actions/auth-actions.ts:97`, `data/auth.ts:20`
- Decide: keep logic in actions folder, or move into a service

## 3. Consolidate duplicate user name fields (`user.name` vs `profile.fullname`)

- **Branch**: `refactor/consolidate-user-name-fields`
- `user` table has `name`
- `profile` table has `fullname`
- Pick one source of truth for display

## 4. Fix access-denied redirect to land on the correct role landing page

- **Branch**: `fix/access-denied-redirect-role-landing`
- Redirect to the correct session group (staff / admin / cashier)
- Current behavior lands on a generic denied page

## 5. Improve coordinates input in `/admin/venues` to match `/admin/courts` UX

- **Branch**: `fix/venues-coordinates-input-ux`
- Edit/add modal: coordinates field format needs improvement
- Current value: `"{\"lat\":14.5995,\"lng\":120.9842}"`
- Match the location input UX used in `/admin/courts?page=1`

## 6. Block venue/court deletion when linked records still exist

- **Branch**: `fix/block-venue-court-delete`
- **Venue delete**: if the venue still has courts, block the delete and show an error — user must delete all courts first.
- **Court delete**: if the court has existing bookings, the DB will throw a foreign key error (no `onDelete` set on `Booking.courtId`). Handle this gracefully — catch the constraint error and return a user-friendly message telling the user bookings exist and must be resolved before the court can be deleted.
- **Status**: ✅ Done

## 7. Display price-per-hour in PHP (₱) instead of `$`

- **Branch**: `fix/display-price-in-php`
- Price per hour shows `$` (dollar)
- Should display `₱` (PHP / Philippine Peso)

## 8. Show user-friendly error when server action body exceeds 1 MB

- **Branch**: `fix/server-action-body-limit-error-message`
- Error: `Body exceeded 1 MB limit. To configure the body size limit for Server Actions, see: https://nextjs.org/docs/app/api-reference/next-config-js/serverActions#bodysizelimit`
- Add a user-facing error message for this limit

## 9. Switch global time format from 24-hour to 12-hour with AM/PM

- **Branch**: `feat/12-hour-time-format`
- Currently 24-hour format
- Change to 12-hour format with AM/PM

## 10. Prefix booking references with `ONLINE` or `WALKIN` for readability

- **Branch**: `feat/booking-reference-prefix-online-walkin`
- Change ref to `ONLINE` or `WALKIN` so it's readable
- Example ref: `CA-2026-000001`

## 11. Decide whether admin keeps its own bookings view or reuses cashier's

- **Branch**: `chore/decide-admin-bookings-view`
- Admin already has dashboard + bookings
- Cashier also has bookings
- Decide: keep admin view or remove and rely on cashier

## 12. Add group filter to admin page list to show which group each page belongs to

- **Branch**: `feat/admin-pages-group-filter`
- Add a filter showing which group a page belongs to

## 13. Restore customer group's access to its own customer pages after RBAC change

- **Branch**: `fix/restore-customer-rbac-access`
- Removed customer group's access to admin pages
- Customer account can no longer access its own pages
- Fix: customer group must still reach its own customer pages

## 14. Auto-refresh RBAC permission key after save so UI reflects the new value

- **Branch**: `fix/rbac-permission-key-auto-refresh`
- After updating a permission key, the UI does not show the new value
- Requires a manual page refresh to see the change
- Fix: live update or auto-refresh after save
- **Status**: ✅ Done

## 15. Sweep stale checked-in bookings on `/customer/bookings` like cashier does

- **Branch**: `fix/sweep-stale-checked-in-bookings`
- Once checked in, time is consumed but the booking stays forever
- Should match `/cashier/bookings` behavior with stale-booking sweep / auto-refresh
- **Status**: ✅ Done

## 16. Wire up email service so booking confirmation receipt is actually delivered

- **Branch**: `feat/booking-confirmation-email-service`
- UI message: `A confirmation receipt has been sent to your email.`
- No email is sent
- Wire up the email service
- **Status**: ✅ Done

## 17. Replace wildcard `*` permissions with specific permission keys

- **Branch**: `refactor/replace-wildcard-permissions`
- Remove all `*` wildcard permissions
- Use specific permissions only
- **Status**: ✅ Done

## 18. Build in-app AI chat feature

- **Branch**: `feat/in-app-ai-chat`
- New feature: in-app AI chat

## 19. Show download size limit error on court page

- **Branch**: `fix/court-download-size-error`
- Display a user-facing error when the download exceeds the MB size limit
- Note: distinct from #8 (which is upload body size, not download response size)
- **Status**: ✅ Done

## 20. Fix walk-in booking status and check-in eligibility for midnight slots (23:00 – 00:00)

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

## 21. Restrict login portals by user type (prevent cross-portal login)

- **Branch**: `fix/restrict-login-roles`
- **Pages/Routes**: `/auth/admin/login`, `/auth/cashier/login`, `/auth/customer`
- **Problem**: Users of one role (e.g., admin, cashier, customer) can authenticate through portals intended for different user types.
- **Expected**: Each portal must strictly validate and allow only its designated user type:
  - `/auth/admin/login` allows only admin accounts.
  - `/auth/cashier/login` allows only cashier accounts.
  - `/auth/customer` allows only customer accounts.
- Prevent cross-portal login with a clear error message when a mismatched role attempts to sign in.
- **Status**: ✅ Done

## 22. Redirect to public route on customer bookings logout

- **Branch**: `fix/customer-logout-redirect`
- **Pages/Routes**: `/customer/bookings`
- **Problem**: Clicking logout while on `/customer/bookings` leaves the user on the private route instead of redirecting to a public route, resulting in an unhandled "Session Expired" error screen.
- **Expected**: Invalidate session and immediately redirect to a public route (e.g. `/` or `/auth/customer`) without displaying a session-expired error.
- **Status**: ✅ Done

## 23. Add Printable Receipt on Cashier POS Payment

- **Branch**: `feature/cashier-printable-receipt`
- **Pages/Routes**: `/cashier/pos`
- **Problem**: Cashier POS payments do not currently provide a printable receipt after completing a payment.
- **Expected**: Add an option to generate and print a receipt after payment is completed.
- **Status**: ⬜ Not Done

## 24. Add Permission Check Component for Data Tables

- **Branch**: `feature/permission-check-component`
- **Pages/Routes**: Data tables using permission-based access
- **Problem**: Data-fetching tables currently need to verify the user's `.view` permission before loading data. Users without the required permission should not be able to access the table data.
- **Expected**: Create a reusable component for tables that checks the required `.view` permission. If the user does not have permission, display a message telling them that they need to obtain the required permission first.
- **Status**: ⬜ Not Done

## 25. Review and update permission requirements across all server actions

- **Branch**: `refactor/audit-action-permissions`
- **Pages/Routes**: `actions/*`
- **Problem**: Server actions currently have inconsistent permission checks (some check generic access like `admin.access`, while others double-check service permissions or omit action-specific keys).
- **Expected**: Audit all server actions, review the permissions being checked, and enforce exact, appropriate permission keys across all action functions.
- **Status**: ⬜ Not Done

## 26. Refactor server actions to call DTOs directly and inline logic instead of service wrappers

- **Branch**: `refactor/inline-action-dto-calls`
- **Pages/Routes**: `actions/*`
- **Problem**: Several server actions delegate directly to thin service wrappers that simply re-verify permissions or pass through DTO calls, creating unnecessary layers and multiple redundant permission checks.
- **Expected**: Refactor actions to call data layer (DTO) functions directly and perform business logic and single-location permission checks inline within the action functions.
- **Status**: ⬜ Not Done

---

## Suggested priority order

| Priority  | Item                              | Reason                                                         |
| --------- | --------------------------------- | -------------------------------------------------------------- |
| High      | #20                               | POS booking status & midnight check-in time range bug          |
| High      | #13                               | RBAC regression blocking customer access                       |
| Medium    | #25                               | Security — audit and standardize action permission checks       |
| Medium    | #24                               | Security/UX — permission check component for data tables       |
| Medium    | #23                               | Cashier — printable receipt after POS payment                  |
| Medium    | #4, #9, #10                       | UX polish (access-denied redirect, 12h time format, ref prefix)|
| Low       | #26                               | Code architecture — inline DTO calls in server actions         |
| Low       | #2, #3, #5, #7, #8, #11, #12, #18 | Code cleanup, admin UX, currency symbol, AI chat feature       |
| Completed | #1, #6, #14, #15, #16, #17, #19, #21, #22 | Resolved tasks                                         |
