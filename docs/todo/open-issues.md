# Open Issues

Pending tasks translated and consolidated from `todo.txt`. Each item lists the page/area, the problem, and the desired fix.

---

## 1. Enforce per-page and per-button permission checks (drop wildcard targets)

- **Branch**: `fix/enforce-permission-checks-remove-wildcards`
- Verify each group's page access one by one
- On button click, check whether the user has the required permission
- Remove `permission.*` wildcard targets — every permission must be specific, no `*` all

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

## 6. Block venue deletion when linked courts still exist

- **Branch**: `fix/prevent-venue-delete-with-courts`
- Deleting a venue that still has courts removes the courts too
- **Expected**: show an error — require deleting all courts linked to the venue first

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

## 11. Fix logout redirect so expired sessions route to role landing, not back to the page

- **Branch**: `fix/logout-redirect-on-session-expiry`
- Logging out from this page does not redirect properly
- Session expired screen appears without proper handling
- Should redirect to customer home, not back to this page
- Check other pages for the same logout behavior

## 12. Decide whether admin keeps its own bookings view or reuses cashier's

- **Branch**: `chore/decide-admin-bookings-view`
- Admin already has dashboard + bookings
- Cashier also has bookings
- Decide: keep admin view or remove and rely on cashier

## 13. Add group filter to admin page list to show which group each page belongs to

- **Branch**: `feat/admin-pages-group-filter`
- Add a filter showing which group a page belongs to

## 14. Restore customer group's access to its own customer pages after RBAC change

- **Branch**: `fix/restore-customer-rbac-access`
- Removed customer group's access to admin pages
- Customer account can no longer access its own pages
- Fix: customer group must still reach its own customer pages

## 15. Auto-refresh RBAC permission key after save so UI reflects the new value

- **Branch**: `fix/rbac-permission-key-auto-refresh`
- After updating a permission key, the UI does not show the new value
- Requires a manual page refresh to see the change
- Fix: live update or auto-refresh after save
- **Status**: ✅ Done

## 16. Sweep stale checked-in bookings on `/customer/bookings` like cashier does

- **Branch**: `fix/sweep-stale-checked-in-bookings`
- Once checked in, time is consumed but the booking stays forever
- Should match `/cashier/bookings` behavior with stale-booking sweep / auto-refresh
- **Status**: ✅ Done

## 17. Wire up email service so booking confirmation receipt is actually delivered

- **Branch**: `feat/booking-confirmation-email-service`
- UI message: `A confirmation receipt has been sent to your email.`
- No email is sent
- Wire up the email service
- **Status**: ✅ Done

## 18. Replace wildcard `*` permissions with specific permission keys

- **Branch**: `refactor/replace-wildcard-permissions`
- Remove all `*` wildcard permissions
- Use specific permissions only

## 19. Build in-app AI chat feature

- **Branch**: `feat/in-app-ai-chat`
- New feature: in-app AI chat

## 20. Show download size limit error on court page

- **Branch**: `fix/court-download-size-error`
- Display a user-facing error when the download exceeds the MB size limit
- Note: distinct from #8 (which is upload body size, not download response size)
- **Status**: ✅ Done

## 21. /cashier/pos walkin booking payment pag input og time 23:00 – 00:00, dli ma tag as booked, og sa /cashier/bookings d ma checkin bisan within sa time range ra 11:37 ako current time

- **Branch**: `tbd`
- tbd

## 22. Restrict login portals by user type (prevent cross-portal login)

- **Branch**: `fix/restrict-login-roles`
- **Pages/Routes**: `/auth/admin/login`, `/auth/cashier/login`, `/auth/customer`
- **Problem**: Users of one role (e.g., admin, cashier, customer) can authenticate through portals intended for different user types.
- **Expected**: Each portal must strictly validate and allow only its designated user type:
  - `/auth/admin/login` allows only admin accounts.
  - `/auth/cashier/login` allows only cashier accounts.
  - `/auth/customer` allows only customer accounts.
- Prevent cross-portal login with a clear error message when a mismatched role attempts to sign in.

---

## Suggested priority order

| Priority | Item                              | Reason                                                  |
| -------- | --------------------------------- | ------------------------------------------------------- |
| High     | #6                                | Data loss bug — venue delete cascades                   |
| High     | #17                               | User-facing lie about email delivery                    |
| High     | #11                               | Logout / session flow breaks user experience            |
| High     | #16                               | Stale bookings accumulate                               |
| Medium   | #1, #18, #22                      | Security — wildcard permissions & portal user isolation |
| Medium   | #14                               | RBAC regression blocking customer access                |
| Medium   | #15                               | Admin workflow friction                                 |
| Medium   | #4, #9, #10                       | UX polish                                               |
| Low      | #2, #3, #5, #7, #8, #12, #13, #19 | Cleanup / features                                      |
