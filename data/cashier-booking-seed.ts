/**
 * Cashier Booking Seed — Reference file documenting the seed data.
 *
 * ## Actual inserts (via docker exec mysql)
 *
 * Seed data was inserted directly into the `booking_website_booking_list-mariadb-1`
 * container's `court_booking` database. Prerequisite data was also created:
 *
 * ```sql
 * -- Create venue
 * INSERT INTO venue (id, uuid, name, address, location, createdAt, updatedAt) VALUES
 * (1, 'venue-uuid-001', 'Test Venue', '123 Test St', 'Manila', NOW(), NOW());
 *
 * -- Create sport_type
 * INSERT INTO sport_type (id, uuid, name, description) VALUES
 * (1, 'sport-uuid-001', 'Tennis', 'Tennis court');
 *
 * -- Create court
 * INSERT INTO court (id, uuid, venueId, name, sportTypeId, description, images, pricePerHour, amenities, rules, rating, reviewCount, location, createdAt, updatedAt) VALUES
 * (1, 'court-uuid-001', 1, 'Court 1 - Main', 1, 'Test court', '[]', 500.00, '[]', '[]', 0.00, 0, 'Manila', NOW(), NOW());
 * ```
 *
 * ## Booking seed (8 today + 1 tomorrow)
 *
 * userId = 'XdMEKZ5lnVTry8yHsZJUS1ANaUuKUya4' (admin@example.com)
 * courtId = 1
 *
 * | refNumber         | status     | date       | startTime | endTime | checkedInAt       |
 * |-------------------|------------|------------|-----------|---------|-------------------|
 * | TEST-FUTURE-1211 | CONFIRMED  | 2026-08-10| 14:11:00  | 15:11:00| NULL              |
 * | TEST-ACTIVE-1211 | CONFIRMED  | 2026-08-10| 11:41:00  | 12:41:00| NULL              |
 * | TEST-PAST-1211   | CONFIRMED  | 2026-08-10| 07:11:00  | 08:11:00| NULL              |
 * | TEST-ACTIVE3-1211| CHECKED_IN | 2026-08-10| 11:11:00  | 12:11:00| 2026-08-10 10:41:00|
 * | TEST-NOSHOW-1211 | NO_SHOW    | 2026-08-10| 08:11:00  | 09:11:00| NULL              |
 * | TEST-CANCELLED-1211| CANCELLED| 2026-08-10| 06:11:00  | 07:11:00| NULL              |
 * | TEST-COMPLETED-1211| COMPLETED| 2026-08-10| 04:11:00  | 05:11:00| NULL              |
 * | TEST-TOM-1000    | CONFIRMED  | 2026-08-11| 10:00:00  | 12:00:00| NULL              |
 *
 * NOTE: The date column stores UTC date that +8h = PHT date.
 * - PHT 2026-08-11 is stored as UTC 2026-08-10 16:00:00 (date = '2026-08-10')
 * - PHT 2026-08-12 is stored as UTC 2026-08-11 16:00:00 (date = '2026-08-11')
 *
 * ## Blocker
 *
 * The `signInAsStaff` helper falls back to admin@example.com because this
 * worktree's database has no staff users in auth_user_role.
 */
