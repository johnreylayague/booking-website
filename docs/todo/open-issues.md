# Open Issues

Pending tasks translated and consolidated from `todo.txt`. Each item lists the page/area, the problem, and the desired fix.

---

## 1. Permission checks per page

- Verify each group's page access one by one
- On button click, check whether the user has the required permission
- Remove `permission.*` wildcard targets — every permission must be specific, no `*` all

## 2. `createProfileForNewUser` — logic placement

- **Files**: `actions/auth-actions.ts:97`, `data/auth.ts:20`
- Decide: keep logic in actions folder, or move into a service

## 3. Duplicate name fields in tables

- `user` table has `name`
- `profile` table has `fullname`
- Pick one source of truth for display

## 4. Access denied — wrong redirect

- Redirect to the correct session group (staff / admin / cashier)
- Current behavior lands on a generic denied page

## 5. `/admin/venues` — coordinates input

- Edit/add modal: coordinates field format needs improvement
- Current value: `"{\"lat\":14.5995,\"lng\":120.9842}"`
- Match the location input UX used in `/admin/courts?page=1`

## 6. `/admin/venues` — venue delete cascades to courts

- Deleting a venue that still has courts removes the courts too
- **Expected**: show an error — require deleting all courts linked to the venue first

## 7. `/admin/courts` — price currency

- Price per hour shows `$` (dollar)
- Should display `₱` (PHP / Philippine Peso)

## 8. `/admin/courts` — body size limit error

- Error: `Body exceeded 1 MB limit. To configure the body size limit for Server Actions, see: https://nextjs.org/docs/app/api-reference/next-config-js/serverActions#bodysizelimit`
- Add a user-facing error message for this limit

## 9. Global — time format

- Currently 24-hour format
- Change to 12-hour format with AM/PM

## 10. `/cashier/bookings` — booking reference label

- Change ref to `ONLINE` or `WALKIN` so it's readable
- Example ref: `CA-2026-000001`

## 11. `/customer/bookings` — logout redirect

- Logging out from this page does not redirect properly
- Session expired screen appears without proper handling
- Should redirect to customer home, not back to this page
- Check other pages for the same logout behavior

## 12. `/admin` & `/admin/bookings` — duplicate of cashier?

- Admin already has dashboard + bookings
- Cashier also has bookings
- Decide: keep admin view or remove and rely on cashier

## 13. Admin pages — group filter missing

- Add a filter showing which group a page belongs to

## 14. `/customer` — access broken after RBAC change

- Removed customer group's access to admin pages
- Customer account can no longer access its own pages
- Fix: customer group must still reach its own customer pages

## 15. `/admin/rbac` — permission key update not reflecting

- After updating a permission key, the UI does not show the new value
- Requires a manual page refresh to see the change
- Fix: live update or auto-refresh after save

## 16. `/customer/bookings` — checked-in bookings never expire

- Once checked in, time is consumed but the booking stays forever
- Should match `/cashier/bookings` behavior with stale-booking sweep / auto-refresh

## 17. Booking confirmation — email not actually sent

- UI message: `A confirmation receipt has been sent to your email.`
- No email is sent
- Wire up the email service

## 18. Wildcard `*` permissions — remove

- Remove all `*` wildcard permissions
- Use specific permissions only

## 19. Build AI chat

- New feature: in-app AI chat

---

## Suggested priority order

| Priority | Item                              | Reason                                       |
| -------- | --------------------------------- | -------------------------------------------- |
| High     | #6                                | Data loss bug — venue delete cascades        |
| High     | #17                               | User-facing lie about email delivery         |
| High     | #11                               | Logout / session flow breaks user experience |
| High     | #16                               | Stale bookings accumulate                    |
| Medium   | #1, #18                           | Security — wildcard permissions              |
| Medium   | #14                               | RBAC regression blocking customer access     |
| Medium   | #15                               | Admin workflow friction                      |
| Medium   | #4, #9, #10                       | UX polish                                    |
| Low      | #2, #3, #5, #7, #8, #12, #13, #19 | Cleanup / features                           |
