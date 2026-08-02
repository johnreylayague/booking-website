/**
 * Reusable DTO helpers: formatters, mappers, pattern matchers, and the
 * permission-check primitives used by DTO gates.
 *
 * Domain-agnostic. Imported by `data/*-dto.ts` files. Companion to
 * `data/dto-types.ts` (the internal Prisma row types these functions take).
 */

import { BookingStatus } from '@/prisma/generated/prisma/enums';
import type { PermissionString } from '@/lib/auth/permissions-seed';
import type { AdminBookingDTO } from '@/lib/dto/booking';

// ─────────────────────────────────────────────────────────────────────────────
// Date / time formatters
// ─────────────────────────────────────────────────────────────────────────────

export function formatDate(date: Date): string {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatTime(time: Date): string {
  return time.toString().slice(0, 5); // e.g. "09:00"
}

// ─────────────────────────────────────────────────────────────────────────────
// String parsers
// ─────────────────────────────────────────────────────────────────────────────

/** Parse a "yyyy-MM-dd" string into a local Date. */
export function parseLocalDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(
    `${String(year)}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  );
}

/** Parse an "HH:mm" string into a UTC Date. */
export function parseTimeOfDay(timeStr: string): Date {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return new Date(Date.UTC(1970, 0, 1, hours, minutes));
}

// ─────────────────────────────────────────────────────────────────────────────
// Status mapper (booking enum → UI string)
// ─────────────────────────────────────────────────────────────────────────────

export function mapStatusToUI(status: BookingStatus): AdminBookingDTO['status'] {
  switch (status) {
    case BookingStatus.CONFIRMED:
      return 'upcoming';
    case BookingStatus.COMPLETED:
      return 'completed';
    case BookingStatus.CANCELLED:
      return 'cancelled';
    case BookingStatus.REFUNDED:
      return 'refunded';
    default:
      return 'upcoming';
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Path matching
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Higher score = more specific = tried first.
 *   /admin/courts/*  →  2 literal + 1 wildcard  =  20 - 1 = 19
 *   /admin/courts    →  2 literal + 0 wildcard  =  20 - 0 = 20
 *   /admin/*         →  1 literal + 1 wildcard  =  10 - 1 =  9
 *   /admin/**        →  1 literal + 2 wildcards =  10 - 2 =  8
 */
export function scoreSpecificity(pattern: string): number {
  const segments = pattern.split('/').filter(Boolean);
  const literal = segments.filter((s) => s !== '*' && s !== '**').length;
  const wildcards = segments.filter((s) => s === '*' || s === '**').length;
  return literal * 10 - wildcards;
}

/**
 * Glob-style match. `*` matches one path segment, `**` matches many.
 * Returns true on a hit.
 */
export function matchGlob(pattern: string, pathname: string): boolean {
  const ps = pattern.split('/').filter(Boolean);
  const xs = pathname.split('/').filter(Boolean);

  let pi = 0;
  let xi = 0;
  while (pi < ps.length) {
    const seg = ps[pi];
    if (seg === '**') {
      // Greedy: consume the rest if we're at the end of the pattern.
      if (pi === ps.length - 1) return true;
      // Otherwise try to match the rest of the pattern at every position.
      for (let j = xi; j <= xs.length; j++) {
        if (matchGlob(ps.slice(pi + 1).join('/'), xs.slice(j).join('/'))) {
          return true;
        }
      }
      return false;
    }
    if (seg === '*') {
      if (xi >= xs.length) return false;
      xi++;
      pi++;
      continue;
    }
    if (xi >= xs.length || seg !== xs[xi]) return false;
    xi++;
    pi++;
  }
  return xi === xs.length;
}

// ─────────────────────────────────────────────────────────────────────────────
// Permission check primitives
//
// `hasPermission` (sync) stays here — it's a pure helper used by both
// `lib/services/permission-service.ts:can` and
// `lib/services/page-service.ts:getVisiblePagesForUser`, plus
// `lib/auth/rbac-policy.ts` and `lib/auth/user-kind.ts`.
// The async `requirePermission` and `can` live in
// `lib/services/permission-service.ts` (they're service-layer auth logic,
// not DTO utilities).
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Synchronous permission check — use when you already have the permission list.
 * Supports wildcards at any depth: "users.*" covers "users.view", and
 * "pages.admin.*" covers "pages.admin.<x>". A grant for `pages.*`
 * (the top-level wildcard) covers everything below it.
 *
 * `prefix.*` covers `prefix` itself (e.g. `pages.customer.*` covers
 * `pages.customer`) — without this, a user with `pages.customer.*`
 * would NOT see the `/customer` Account page (whose gate is
 * `pages.customer`).
 */
export function hasPermission(
  userPerms: PermissionString[],
  needed: PermissionString
): boolean {
  if (userPerms.includes(needed)) return true;

  // Walk every possible prefix and check for a `prefix.*` wildcard.
  // Stops at length because checking `needed.*` would only match a
  // hypothetical `needed.*` grant — but that's harmless to check too.
  const parts = needed.split('.');
  for (let i = 1; i <= parts.length; i++) {
    const wildcard = `${parts.slice(0, i).join('.')}.*` as PermissionString;
    if (userPerms.includes(wildcard)) return true;
  }

  return false;
}

/**
 * Check if a user has ANY of the given permissions.
 * Returns true if at least one permission is satisfied.
 *
 * @example
 * hasAnyPermission(perms, [PERMISSIONS.USERS_VIEW, PERMISSIONS.USERS_UPDATE])
 */
export function hasAnyPermission(
  userPerms: PermissionString[],
  needed: PermissionString[]
): boolean {
  return needed.some((perm) => hasPermission(userPerms, perm));
}

/**
 * Check if a user has ALL of the given permissions.
 * Returns true if every permission is satisfied.
 *
 * @example
 * hasAllPermissions(perms, [PERMISSIONS.BOOKINGS_VIEW, PERMISSIONS.BOOKINGS_UPDATE])
 */
export function hasAllPermissions(
  userPerms: PermissionString[],
  needed: PermissionString[]
): boolean {
  return needed.every((perm) => hasPermission(userPerms, perm));
}