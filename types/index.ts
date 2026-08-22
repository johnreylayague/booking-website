// =============================================================================
// Shared types — no `import 'server-only'`, safe for client + server.
// Sourced from data/availability.ts, data/rbac.ts, data/page.ts,
// data/pagination.ts, data/booking.ts (all deleted).
// =============================================================================

import type {
  BookingStatus,
  PaymentMethod,
} from '@/prisma/generated/prisma/enums';
import type { CustomerBookingDTO } from '@/data/booking-dto';

// =============================================================================
// availability
// =============================================================================

export interface CourtDTO {
  id: number;
  uuid: string;
  name: string;
  venueName: string;
}

export interface BlockedSlotDTO {
  id: number;
  courtId: number;
  date: string; // yyyy-MM-dd
  time: string; // HH:mm
  reason: string | null;
}

// =============================================================================
// rbac
// =============================================================================

export interface PermissionDTO {
  id: number;
  resource: string;
  action: string;
  key: string;
  createdAt: string;
  roleCount: number;
}

export interface PermissionOption {
  id: number;
  resource: string;
  action: string;
  key: string;
}

export interface RoleListDTO {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  createdAt: string;
  permissionCount: number;
  userCount: number;
  groupCount: number;
}

export interface RoleDetailDTO extends RoleListDTO {
  permissionIds: number[];
}

export interface RoleOption {
  id: number;
  slug: string;
  name: string;
}

export interface GroupListDTO {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  createdAt: string;
  userCount: number;
  roleCount: number;
}

export interface GroupDetailDTO extends GroupListDTO {
  roleIds: number[];
  userIds: string[];
}

export interface GroupOption {
  id: number;
  slug: string;
  name: string;
}

export interface UserLookupDTO {
  id: string;
  email: string;
  name: string;
}

export interface UserAssignmentsDTO {
  id: string;
  email: string;
  name: string;
  /**
   * Direct role IDs — userRoles (bypasses groups).
   */
  directRoleIds: number[];
  /**
   * Direct group IDs — userGroups.
   */
  directGroupIds: number[];
  /**
   * Roles reachable through group membership (deduplicated).
   * Read-only projection — not editable.
   */
  inheritedRoleIds: number[];
  /**
   * Total effective permission count (display only).
   */
  effectivePermissionCount: number;
}

export interface RbacCapabilities {
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}

// =============================================================================
// page
// =============================================================================

export type PageRouteTypeDTO = 'UI' | 'API';

export interface PageDTO {
  id: number;
  pathPattern: string;
  displayName: string;
  description: string | null;
  /**
   * FK to auth_permission.id. Use this for joins, predicates, and server-side
   * authorization decisions. Null when no permission gate is configured.
   */
  requiredPermissionId: number | null;
  /**
   * Hydrated permission key (e.g. "pages.rbac"). The human-readable value
   * displayed in the admin UI and accepted by the form. Null when the FK
   * is null or the related permission no longer exists.
   */
  requiredPermissionKey: string | null;
  routeType: PageRouteTypeDTO;
  parentId: number | null;
  sortOrder: number;
  isActive: boolean;
  /**
   * Lucide-react icon key (e.g. "dashboard", "shield"). Resolved to a
   * React component by `lib/utils/page-icons.ts`. Null falls back to
   * `LayoutDashboard` in the sidebar.
   */
  icon: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Slim DTO for sidebar/menu rendering. No description, no timestamps.
 */
export interface PageNavDTO {
  id: number;
  pathPattern: string;
  displayName: string;
  requiredPermissionId: number | null;
  requiredPermissionKey: string | null;
  routeType: PageRouteTypeDTO;
  sortOrder: number;
  icon: string | null;
}

export interface PageRbacCapabilities {
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}

/**
 * Map of `pathPattern` → nav entry, for O(1) sidebar lookups by path.
 * Plain object (not `Map`) so it's JSON-serializable for client
 * components / `useState` payloads.
 */
export type PageNavByPath = Record<string, PageNavDTO>;

// =============================================================================
// pagination
// =============================================================================

/**
 * Shared pagination primitives — used by every `getXxxPaginated` / `findXxxPaginated`
 * DTO across `data/*` and consumed by the admin list services.
 */

export interface PaginationParams {
  page: number;
  pageSize: number;
  search?: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// =============================================================================
// booking
// =============================================================================

export type BookingStatusDTO =
  'upcoming' | 'pending' | 'completed' | 'cancelled' | 'refunded';

export interface AdminBookingDTO {
  uuid: string;
  referenceNumber: string;
  courtName: string;
  date: string; // yyyy-MM-dd
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  total: number;
  status: BookingStatusDTO;
}

export interface AdminBookingDetailDTO {
  uuid: string;
  referenceNumber: string;
  userName: string;
  userPhone: string | null;
  courtName: string;
  courtVenue: string;
  date: string; // yyyy-MM-dd
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  subtotal: number;
  convenienceFee: number;
  total: number;
  status: BookingStatusDTO;
  createdAt: string; // ISO string for formatting in UI
}

export interface DashboardDataDTO {
  todaysBookings: number;
  todaysRevenue: number;
  totalCourts: number;
  upcomingBookings: number;
  recentBookings: AdminBookingDTO[];
}

/**
 * Result of `data/booking-dto.ts:findOperatingHoursForDay`.
 * Internal building block for the slot-availability computation —
 * consumed only by `services/booking-service.ts:getAvailableSlotsForDate`.
 * Kept as `Date` (matches the Prisma row) because the service reads
 * `.getHours()` directly; converting to strings would force a re-parse.
 */
export interface OperatingHoursDTO {
  closed: boolean;
  openTime: Date;
  closeTime: Date;
  hours: number[]; // configured hours for the day, sorted asc
}

/**
 * Result of `data/booking-dto.ts:findConfirmedBookingsForCourtDate`.
 * The DTO selects only `startTime` + `endTime` from `prisma.booking`
 * (slot-overlap detection doesn't need court/user/status).
 */
export interface ConfirmedBookingSlotDTO {
  startTime: Date;
  endTime: Date;
}

/**
 * Result of `data/booking-dto.ts:findBlockedSlotsForCourt`.
 * Returns all blocked slots for a court; the service filters to the
 * requested date in code. Named `BlockedTimeDTO` (not `BlockedSlotDTO`)
 * to avoid colliding with `lib/dto/availability.ts:BlockedSlotDTO`,
 * which has a wider shape (id, courtId, reason).
 */
export interface BlockedTimeDTO {
  date: Date;
  time: Date;
}

/**
 * UI-level row status. Mirrors BookingStatus 1:1 except for `upcoming`,
 * which is a derived state (status === CONFIRMED && startAt > now).
 * Stored as BookingStatus.CONFIRMED in the DB; resolved at the DTO layer.
 */
export type CashierRowStatus = BookingStatus | 'upcoming';

/** How the customer arrived — derived from profile.user + profile.group.slug. */
export type CashierChannel = 'online' | 'walkin';

/**
 * A court that a customer has at least one COMPLETED booking for — used by the
 * customer dashboard to power the "Review now" CTA. Derived from
 * `data/booking-dto.ts:findCustomerPendingReviewCourts`.
 */
export interface PendingReviewCourtDTO {
  courtId: number;
  courtName: string;
}

/**
 * Bundle of data for the customer dashboard page: next booking summary,
 * pending review count, and the first court awaiting a review.
 *
 * Exported here so other pages / future services can reuse the shape
 * without importing from the service module.
 */
export interface NextBookingData {
  nextBooking: CustomerBookingDTO | null;
  pendingReviewCount: number;
  firstCourt: PendingReviewCourtDTO | null;
  firstName: string;
  userFullName: string | null;
}

export interface CashierBookingRowDTO {
  uuid: string;
  referenceNumber: string;
  date: string; // yyyy-MM-dd (venue TZ)
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  duration: number; // hours
  customerName: string;
  customerPhone: string | null;
  customerEmail: string | null;
  courtName: string;
  courtVenue: string;
  subtotal: number;
  convenienceFee: number;
  total: number;
  paymentMethod: PaymentMethod | null;
  status: BookingStatus;
  rowStatus: CashierRowStatus;
  /** Channel the booking came through — same definition as the Channel filter. */
  channel: CashierChannel;
  checkedInAt: string | null; // ISO UTC; null if not checked in
  startAt: string; // ISO UTC — date+T+startTime in venue TZ
  endAt: string; // ISO UTC — date+T+endTime in venue TZ
}
