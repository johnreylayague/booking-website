/**
 * Timezone and locale constants for the booking-website app.
 *
 * Single source of truth for "what timezone does this venue live in" and
 * which locale to use when formatting. Everything that needs an IANA TZ
 * or an offset imports from here.
 */

/** IANA timezone identifier for the venue (Philippine Time, UTC+8). */
export const TIME_ZONE = 'Asia/Manila';

/** BCP-47 locale tag used for all user-facing formatting. */
export const LOCALE = 'en-PH';

/**
 * Locale used when `toLocaleDateString` must produce the ISO-style
 * `yyyy-MM-dd` shape regardless of host defaults. Distinct from `LOCALE`
 * (en-PH) which renders Philippine-format dates.
 */
export const DATE_FORMAT_LOCALE = 'en-CA';

/**
 * PHT offset in minutes. Kept as a derived value of `TIME_ZONE` (UTC+8 = 480
 * minutes) for the few places that still need to shift a UTC instant
 * manually — prefer `TZDate` from `@date-fns/tz` instead.
 */
export const TIME_ZONE_OFFSET_MINUTES = 8 * 60;
