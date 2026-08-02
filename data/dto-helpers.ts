/**
 * Reusable DTO helpers: formatters, mappers, and pattern matchers.
 *
 * Domain-agnostic. Imported by `data/*-dto.ts` files. Companion to
 * `data/dto-types.ts` (the internal Prisma row types these functions take).
 */

import { BookingStatus } from '@/prisma/generated/prisma/enums';
import type { AdminBookingDTO, AdminBookingDetailDTO } from '@/lib/dto/booking';
import type { PageDTO, PageNavDTO, PageRouteTypeDTO } from '@/lib/dto/page';
import type {
  PrismaBookingWithCourtAndUser,
  PrismaPageNavRow,
  PrismaPageRow,
} from './dto-types';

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
// Booking row → DTO mappers
// ─────────────────────────────────────────────────────────────────────────────

export function mapBookingToDetailDTO(
  booking: PrismaBookingWithCourtAndUser
): AdminBookingDetailDTO {
  return {
    id: booking.id,
    referenceNumber: booking.referenceNumber,
    userName: booking.user.profile?.fullName ?? 'Unknown',
    userPhone: booking.user.profile?.phoneNumber ?? null,
    courtName: booking.court.name,
    courtVenue: booking.court.location,
    date: formatDate(booking.date),
    startTime: formatTime(booking.startTime),
    endTime: formatTime(booking.endTime),
    subtotal: Number(booking.subtotal),
    convenienceFee: Number(booking.convenienceFee),
    total: Number(booking.total),
    status: mapStatusToUI(booking.status),
    createdAt: booking.createdAt.toISOString(),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Page row → DTO mappers
// ─────────────────────────────────────────────────────────────────────────────

export function toDTO(row: PrismaPageRow): PageDTO {
  return {
    id: row.id,
    pathPattern: row.pathPattern,
    displayName: row.displayName,
    description: row.description,
    requiredPermissionId: row.requiredPermissionId,
    requiredPermissionKey: row.requiredPerm?.key ?? null,
    routeType: row.routeType as PageRouteTypeDTO,
    parentId: row.parentId,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    icon: row.icon,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toNavDTO(row: PrismaPageNavRow): PageNavDTO {
  return {
    id: row.id,
    pathPattern: row.pathPattern,
    displayName: row.displayName,
    requiredPermissionId: row.requiredPermissionId,
    requiredPermissionKey: row.requiredPerm?.key ?? null,
    routeType: row.routeType as PageRouteTypeDTO,
    sortOrder: row.sortOrder,
    icon: row.icon,
  };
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
