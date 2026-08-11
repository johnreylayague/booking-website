# Cashier Booking List Page

## Title
Add Bookings page for cashier viewing of booked list online

## Description
Cashiers need an online bookings view to monitor arrivals and on-site status for the day. From a single screen, the cashier must be able to tell:

- **When the customer is scheduled to arrive** — the booked date and start time.
- **Whether they have actually arrived on time** — if the customer's play time has begun and they are not yet checked in, the row should still allow a check-in.
- **If the customer has cancelled** — cancelled rows must be clearly tagged so the cashier does not expect the customer to show up.
- **If the customer is a no-show** — after marking no-show, the payment is non-refundable and the row is locked.
- **Time remaining after check-in** — once a customer is checked in, the cashier needs a live countdown of how much play time is left so they can prompt wrap-up before the court slot expires.

The page must also support **filtering by a specific date** (date picker — any past or future date) and a **search input** so the cashier can quickly jump to a specific customer, plus a **status filter** so they can isolate, for example, only "checked in" rows during a busy hour.

## User Flow
1. Cashier navigates to the Bookings page at `/bookings/list`.
2. Cashier picks a date with the date filter, narrows the list with the search input (customer name or booking reference number), and/or filters by status.
3. For each row, the cashier either:
   - Clicks **Check-in** if the customer has arrived and is on time, **or**
   - Clicks **No Show** if the customer has not arrived and the slot has lapsed (cancels their refund eligibility).

## Expected Behavior
- Cashier can search by **date**, **status**, **customer name**, or **booking reference number** (search and filters can be combined).
- Cashier can tag a customer as **Checked In**.
- Cashier can tag a customer as **No Show** (locks the row, payment marked non-refundable).
- The booking appears in the booking list.
- Each row exposes a clear **status** of the customer: `Checked In`, `No Show`, or `Upcoming` (booked time has not yet arrived).
- After check-in, a **time-left indicator** shows how much of the booked play window remains.
- Each row in the booking list displays: **booking reference**, **date**, **time**, **slot(s) occupied**, **customer name**, **contact**, **email**, **court**, **hours**, **amount**, **payment status**, **booking status**.

## Validation
- **Prevent checking in a customer before their booked start time** — the Check-in button must be disabled (or the action rejected) until the booked play time has been reached.
- **Do not check in after the booking has ended** — once the booked end time has passed, check-in is no longer allowed (the booking should be treated as completed/no-show according to policy).

## Acceptance Criteria
- [ ] Cashier role can navigate to the cashier bookings page; non-cashier roles are redirected/blocked.
- [ ] List renders with the columns: reference, date, time, slot(s), customer name, contact, email, court, hours, amount, payment, status.
- [ ] Date filter selects a single date (any past or future date); defaults to today. Selecting a date refilters the list to bookings on that day only.
- [ ] Search input filters by customer name **or** reference number (case-insensitive, debounced).
- [ ] Status filter exposes: All, Upcoming, Checked In, No Show, Cancelled, Completed, Refunded.
- [ ] Check-in button is disabled before `startAt` and after `endAt`.
- [ ] Successful check-in shows `Checked In` badge and starts the time-left countdown.
- [ ] No-show action sets the booking to `No Show`; row locks and payment is marked non-refundable.
- [ ] Page auto-refreshes after every action so newly-created bookings appear.
