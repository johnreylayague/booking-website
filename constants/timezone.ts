/**
 * Venue timezone constants for the booking-website app.
 *
 * Single source of truth for "what timezone does this venue live in".
 * All PHT-aware code imports `VENUE_TZ` instead of hard-coding
 * "Asia/Manila" — so a future multi-venue fork only edits this file.
 */

/** IANA timezone identifier for the venue (Philippine Time, UTC+8). */
export const VENUE_TZ = 'Asia/Manila';
