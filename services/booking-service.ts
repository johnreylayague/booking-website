import 'server-only';

import {
  getCurrentPhtHour,
  getDayOfWeekPht,
  isPastHour,
} from '@/utils/operating-hours-pht';
import { todayYmdPht, nowPht } from '@/utils/date-format';
import { logBlock } from '@/utils/log';
import { TZDate } from '@date-fns/tz';
import { TIME_ZONE } from '@/constants/timezone';
import { translateCashierStatusFilter } from '@/utils/cashier-filter';
import { sweepExpiredBookingsToNoShow } from '@/services/cashier-sweep-service';
import {
  ActionResult,
  SuccessResult,
  UnauthorizedResult,
  ForbiddenResult,
  NotFoundResult,
  UnexpectedResult,
} from '@/utils/action-result';
import { addDays, format, parseISO } from 'date-fns';
import {
  aggregateRevenueInRange,
  countAdminBookings,
  countBookingsInRange,
  countCashierBookingsForDate,
  countCashierFilterFacets,
  countTotalCourts,
  findAdminBookings,
  findBlockedSlotsForCourt,
  findBookingByRef,
  findCashierBookingByRef,
  findCashierBookingsForDate,
  findConfirmedBookingsForCourtDate,
  findCustomerBookingByRef,
  findLatestBookingForEmail,
  findOperatingHoursForDay,
  findRecentBookings,
  markBookingCheckedIn,
  markBookingNoShow,
  updateBookingStatus,
  countOutOfRangeUpcomingBookings,
  findProfileIdByUserId,
  findOverlappingBookings,
  createBooking,
} from '@/data/booking-dto';
import type { BookingConfirmationDTO, BookingDTO } from '@/data/booking-dto';
import type { CustomerBookingDTO } from '@/data/booking-dto';
import type { CashierFilterFacets } from '@/types/cashier';
import { getAvailableHoursForPhtDay } from '@/data/availability-dto';
import { requirePermission } from '@/services/permission-service';
import { sendMail } from '@/lib/mailer';
import { renderBookingConfirmationEmail } from '@/lib/templates/booking-confirmation-email';
import type {
  AdminBookingDetailDTO,
  CashierBookingRowDTO,
  CashierRowStatus,
  DashboardDataDTO,
} from '@/types/booking';
import { PERMISSIONS } from '@/constants/permissions';

/**
 * Re-exports for the cashier booking action layer — keeps `actions/`
 * from reaching into `data/`.
 */
export { getAvailableHoursForPhtDay, type CashierFilterFacets };
import { AUTH_PERMISSIONS } from '@/constants/auth-permissions';
import { BookingStatus, PaymentMethod } from '@/prisma/generated/prisma/enums';

/**
 * Booking service — auth + orchestration layer.
 *
 * The DTO (`data/booking-dto.ts`) is the data-transfer layer: its public
 * functions return typed DTOs. This service is the auth + orchestration
 * layer: it adds `requirePermission` (or session check) and orchestrates
 * multiple DTO calls.
 */
// Permission keys come from @/constants/permissions — see PERMISSIONS.BOOKINGS_*. AUTH_PERMISSIONS.ADMIN_ACCESS for admin.access.

// ─────────────────────────────────────────────────────────────────────────────
// Read use-cases (one-liner: auth + delegate to DTO)
// ─────────────────────────────────────────────────────────────────────────────

/** Result union for `getBookingForView` — auth-gated booking lookup. */
export type GetBookingForViewResult =
  | SuccessResult<BookingConfirmationDTO>
  | UnauthorizedResult
  | ForbiddenResult
  | NotFoundResult
  | UnexpectedResult;

/** Customer views their own booking by reference. */
export async function getBookingForView(
  ref: string
): Promise<GetBookingForViewResult> {
  const perm = await requirePermission(PERMISSIONS.BOOKINGS_VIEW);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    return {
      type: ActionResult.UNAUTHORIZED,
      data: null,
      message: perm.message,
    };
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    return { type: ActionResult.FORBIDDEN, data: null, message: perm.message };
  }
  try {
    const booking = await findBookingByRef(ref);
    if (!booking) {
      return {
        type: ActionResult.NOT_FOUND,
        data: null,
        message: `Booking ${ref} not found.`,
      };
    }
    return {
      type: ActionResult.SUCCESS,
      data: booking,
      message: 'Booking loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}

/** Result union for the admin dashboard — composed from per-branch types. */
export type GetAdminDashboardResult =
  | SuccessResult<DashboardDataDTO>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

/** Admin dashboard — orchestrates 5 DTO queries and composes the result. */
export async function getAdminDashboardData(): Promise<GetAdminDashboardResult> {
  const perm = await requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
  }

  try {
    // DB column stores @db.Date as UTC-midnight DateTime matching the PHT
    // calendar day. Build today/tomorrow from todayYmdPht() so the server's
    // host TZ (which may not be UTC) cannot shift the range by a day.
    const todayYmd = todayYmdPht();
    const today = parseISO(`${todayYmd}T00:00:00.000Z`);
    const todayEndExclusive = addDays(today, 1);
    const todayRange = { date: { gte: today, lt: todayEndExclusive } };

    const [
      todaysBookingsCount,
      todaysRevenueSum,
      totalCourts,
      upcomingCount,
      recentBookings,
    ] = await Promise.all([
      countBookingsInRange(todayRange),
      aggregateRevenueInRange(todayRange),
      countTotalCourts(),
      countBookingsInRange({
        status: 'CONFIRMED' as const,
        date: { gte: today },
      }),
      findRecentBookings(5), // already returns AdminBookingDTO[]
    ]);

    return {
      type: ActionResult.SUCCESS,
      data: {
        todaysBookings: todaysBookingsCount,
        todaysRevenue: todaysRevenueSum._sum.total
          ? Number(todaysRevenueSum._sum.total)
          : 0,
        totalCourts,
        upcomingBookings: upcomingCount,
        recentBookings, // pass through; DTO already mapped
      },
      message: 'Admin dashboard loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}

/** Paginated admin bookings list. */
export type AdminBookingsPageData = {
  items: AdminBookingDetailDTO[];
  total: number;
  totalPages: number;
};

export type GetAdminBookingsPageResult =
  | SuccessResult<AdminBookingsPageData>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

export async function getAdminBookingsPage(params: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<GetAdminBookingsPageResult> {
  const perm = await requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    return {
      type: ActionResult.UNAUTHORIZED,
      data: null,
      message: perm.message,
    };
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    return { type: ActionResult.FORBIDDEN, data: null, message: perm.message };
  }

  try {
    const { page, pageSize, search } = params;
    const skip = (page - 1) * pageSize;

    const where = search
      ? {
          OR: [
            { referenceNumber: { contains: search } },
            { user: { profile: { fullName: { contains: search } } } },
            { user: { profile: { phoneNumber: { contains: search } } } },
          ],
        }
      : {};

    const [items, total] = await Promise.all([
      findAdminBookings({ where, skip, take: pageSize }), // already returns AdminBookingDetailDTO[]
      countAdminBookings(where),
    ]);

    const totalPages = Math.ceil(total / pageSize);

    return {
      type: ActionResult.SUCCESS,
      data: { items, total, totalPages },
      message: 'Admin bookings loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Orchestration (multi-call — body stays in the service)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Available-slot row shape produced by `getAvailableSlotsForDate`.
 * Mirrors the data shape consumed by the booking panel's slot toggle UI.
 */
export interface TimeSlot {
  time: string;
  available: boolean;
}

/** List available booking slots for a court on a date. Public. */
export async function getAvailableSlotsForDate(
  courtId: number,
  dateStr: string
): Promise<TimeSlot[]> {
  const date = new Date(`${dateStr}T00:00:00.000Z`);
  const dayOfWeek = getDayOfWeekPht(date);

  const operatingHours = await findOperatingHoursForDay(courtId, dayOfWeek);
  if (!operatingHours || operatingHours.closed) {
    return [];
  }

  const [bookings, blockedSlots] = await Promise.all([
    findConfirmedBookingsForCourtDate(courtId, date),
    findBlockedSlotsForCourt(courtId),
  ]);

  const dateOnly = date.toISOString().split('T')[0];
  const blockedTimes = blockedSlots
    .filter((slot) => slot.date.toISOString().split('T')[0] === dateOnly)
    .map((slot) => slot.time.toISOString().slice(11, 16));

  const slots: TimeSlot[] = operatingHours.hours.map((h) => {
    const timeStr = `${h.toString().padStart(2, '0')}:00`;

    // @db.Time(0) values are stored at UTC midnight; on a PHT server
    // `.getHours()` returns the local hour (UTC + 8), which silently shifts
    // any slot hour < 8 into the wrong range. Use `.getUTCHours()` so the
    // value matches the PHT-anchored hour convention used elsewhere
    // (e.g. `getHourPht` in lib/operating-hours).
    const isBlocked = blockedTimes.includes(timeStr);
    const isBooked = bookings.some((booking) => {
      // @db.Time(0) stores HH:MM:SS at UTC midnight. `getUTCHours()` returns
      // the PHT-anchored hour (UTC hour + 8 wraps to 0-23). A booking that
      // ends at midnight (00:00) is stored as `endTime = 00:00:00 UTC = 24:00`.
      // Handle `endH === 0` as 24 so the range check covers hour 23.
      const bookingStart = booking.startTime.getUTCHours();
      const bookingEnd = booking.endTime.getUTCHours();
      const endH = bookingEnd === 0 ? 24 : bookingEnd;
      return h >= bookingStart && h < endH;
    });

    return { time: timeStr, available: !isBooked && !isBlocked };
  });

  return slots;
}

// ─────────────────────────────────────────────────────────────────────────────
// Cashier read use-case
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Cashier bookings list — paginated by date with search, channel, status,
 * and court filters. Requires bookings.view permission.
 *
 * The 'status' param is the tab context (single value: 'upcoming' to derive
 * the startAt filter, or 'all' for no status filter). The 'statuses' param
 * is the user's multi-select filter from the filter strip. When both are
 * present, the user filter wins: the tab's `status` only sets the startAt
 * filter for 'upcoming' tabs.
 */
export type CashierBookingsListData = {
  items: Awaited<ReturnType<typeof findCashierBookingsForDate>>;
  total: number;
  totalPages: number;
};

export type GetCashierBookingsPageResult =
  | SuccessResult<CashierBookingsListData>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

export interface CashierBookingsPageData {
  items: CashierBookingRowDTO[];
  total: number;
  totalPages: number;
  facets: CashierFilterFacets;
  outOfRangeCount: number;
}

export type GetCashierBookingsPageDataResult =
  | SuccessResult<CashierBookingsPageData>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

export async function getCashierBookingsPage(params: {
  date: string;
  dateFrom?: string;
  search?: string;
  status: CashierRowStatus | 'all';
  statuses?: BookingStatus[];
  channel?: 'online' | 'walkin';
  courtIds?: number[];
  page: number;
  pageSize: number;
}): Promise<GetCashierBookingsPageResult> {
  const perm = await requirePermission(PERMISSIONS.BOOKINGS_VIEW);
  if (perm.type !== ActionResult.SUCCESS) return perm;

  try {
    const { startAtFilter } = translateCashierStatusFilter(params.status);
    // User-provided statuses[] wins over the tab's translation. When the
    // user hasn't picked any, the tab's translation still applies (empty
    // array for 'all', [CONFIRMED] for 'upcoming').
    const statuses: BookingStatus[] =
      params.statuses && params.statuses.length > 0
        ? params.statuses
        : translateCashierStatusFilter(params.status).statuses;

    const whereWithDate = {
      date: params.date,
      dateFrom: params.dateFrom,
      search: params.search,
      statuses,
      channel: params.channel,
      courtIds: params.courtIds,
      skip: (params.page - 1) * params.pageSize,
      take: params.pageSize,
    };

    // The 'upcoming' extra filter must be applied after the base query
    // because it is not expressible via the existing where-clause shape.
    if (startAtFilter !== null) {
      const baseItems = await findCashierBookingsForDate(whereWithDate);
      const filtered = baseItems.filter((row) => {
        return new Date(row.startAt).getTime() > startAtFilter.getTime();
      });
      // Pagination is post-filter for upcoming; total reflects filtered count.
      const start = (params.page - 1) * params.pageSize;
      const paged = filtered.slice(start, start + params.pageSize);
      return {
        type: ActionResult.SUCCESS,
        data: {
          items: paged,
          total: filtered.length,
          totalPages: Math.max(1, Math.ceil(filtered.length / params.pageSize)),
        },
        message: 'Cashier bookings loaded.',
      };
    }

    const [items, total] = await Promise.all([
      findCashierBookingsForDate(whereWithDate),
      countCashierBookingsForDate({
        date: params.date,
        dateFrom: params.dateFrom,
        search: params.search,
        statuses,
        channel: params.channel,
        courtIds: params.courtIds,
      }),
    ]);

    return {
      type: ActionResult.SUCCESS,
      data: {
        items,
        total,
        totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
      },
      message: 'Cashier bookings loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}

/**
 * Cashier filter counts — the per-pill counts shown in the filter strip.
 * Reads the BASE date range (today or upcoming) but ignores the user's
 * currently-selected CHANNEL/STATUS/COURT filters, so the count badges stay
 * stable as the cashier toggles options.
 */
export type GetCashierFilterFacetsResult =
  | SuccessResult<CashierFilterFacets>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

export async function getCashierFilterFacets(params: {
  date: string;
  dateFrom?: string;
  dateTo?: string;
  status: CashierRowStatus | 'all';
}): Promise<GetCashierFilterFacetsResult> {
  const perm = await requirePermission(PERMISSIONS.BOOKINGS_VIEW);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    return {
      type: ActionResult.UNAUTHORIZED,
      data: null,
      message: perm.message,
    };
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    return { type: ActionResult.FORBIDDEN, data: null, message: perm.message };
  }

  try {
    const { statuses } = translateCashierStatusFilter(params.status);
    const facets = await countCashierFilterFacets({
      date: params.date,
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
      statuses,
    });
    return {
      type: ActionResult.SUCCESS,
      data: facets,
      message: 'Filter facets loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}

/**
 * Cashier out-of-range count — how many CONFIRMED bookings exist on/after
 * today that fall OUTSIDE the cashier's current [dateFrom, dateTo] window.
 * Drives the "N bookings just outside this range" banner so cashiers never
 * wonder where a freshly-created booking went when the default window
 * doesn't cover it.
 *
 * Reads only the date + status dimensions — ignores channel/status/court
 * filters the cashier may have toggled — so the banner reflects "is there
 * anything you should be seeing that's not showing?", not "is there
 * anything matching your current filter outside the window?".
 */
export type GetOutOfRangeUpcomingCountResult =
  | SuccessResult<number>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

export async function getOutOfRangeUpcomingCount(params: {
  today: string;
  dateFrom: string;
  dateTo: string;
}): Promise<GetOutOfRangeUpcomingCountResult> {
  const perm = await requirePermission(PERMISSIONS.BOOKINGS_VIEW);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    return {
      type: ActionResult.UNAUTHORIZED,
      data: null,
      message: perm.message,
    };
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    return { type: ActionResult.FORBIDDEN, data: null, message: perm.message };
  }

  try {
    const count = await countOutOfRangeUpcomingBookings(params);
    return {
      type: ActionResult.SUCCESS,
      data: count,
      message: 'Out-of-range count loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}

/**
 * Combined cashier bookings page data — runs the expired-booking sweep as a
 * side effect, then fetches the bookings list, filter facets, and (for the
 * Upcoming tab) the out-of-range count in parallel via Promise.all.
 *
 * Replaces the previous pattern of three separate calls from the page:
 *   fetchTabRows()         → sweep + getCashierBookingsPage
 *   getCashierFilterFacets()
 *   getOutOfRangeUpcomingCount()
 */
export async function getCashierBookingsPageData(params: {
  tab: 'upcoming' | 'all';
  date: string;
  dateFrom?: string;
  dateTo?: string;
  statuses?: BookingStatus[];
  channel?: 'online' | 'walkin';
  courtIds?: number[];
}): Promise<GetCashierBookingsPageDataResult> {
  const perm = await requirePermission(PERMISSIONS.BOOKINGS_VIEW);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
  }

  try {
    // Run sweep before fetching — its errors are returned as UnexpectedResult
    // but swallowed here so the page still loads.
    await sweepExpiredBookingsToNoShow();

    const isUpcoming = params.tab === 'upcoming';

    const [bookingsResult, facetsResult, outOfRangeResult] = await Promise.all([
      getCashierBookingsPage({
        date: params.date,
        dateFrom: params.dateFrom,
        statuses: params.statuses ?? [],
        channel: params.channel,
        courtIds: params.courtIds,
        page: 1,
        pageSize: 200,
        status: params.tab,
      }),
      getCashierFilterFacets({
        date: params.date,
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
        status: params.tab,
      }),
      isUpcoming
        ? getOutOfRangeUpcomingCount({
            today: params.date,
            dateFrom: params.dateFrom!,
            dateTo: params.dateTo!,
          })
        : Promise.resolve({
            type: ActionResult.SUCCESS,
            data: 0,
            message: 'N/A',
          } as SuccessResult<number>),
    ]);

    // Propagate error branches.
    if (bookingsResult.type !== ActionResult.SUCCESS) return bookingsResult;
    if (facetsResult.type !== ActionResult.SUCCESS) return facetsResult;
    if (isUpcoming && outOfRangeResult.type !== ActionResult.SUCCESS)
      return outOfRangeResult;

    return {
      type: ActionResult.SUCCESS,
      data: {
        items: bookingsResult.data.items,
        total: bookingsResult.data.total,
        totalPages: bookingsResult.data.totalPages,
        facets: facetsResult.data,
        outOfRangeCount: isUpcoming ? (outOfRangeResult.data ?? 0) : 0,
      },
      message: 'Cashier bookings page data loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Write use-cases
// ─────────────────────────────────────────────────────────────────────────────

/** Result union for `createBookingForUser` — auth-gated booking creation. */
export type CreateBookingResult =
  | SuccessResult<BookingDTO>
  | UnauthorizedResult
  | ForbiddenResult
  | NotFoundResult
  | UnexpectedResult;

/** Customer creates a booking. Auth is handled inline — no @/services/ imports. */
export async function createBookingForUser(data: {
  permissionKey: string;
  courtId: number;
  date: string;
  startTime: string;
  endTime: string;
  subtotal: number;
  convenienceFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  idempotencyKey: string;
}): Promise<CreateBookingResult> {
  try {
    const perm = await requirePermission(data.permissionKey);
    if (perm.type !== ActionResult.SUCCESS) {
      if (perm.type === ActionResult.UNAUTHORIZED) {
        return {
          type: ActionResult.UNAUTHORIZED,
          data: null,
          message: 'Please log in to book a court.',
        };
      }
      return perm;
    }
    const session = perm.data;

    // Resolve profile id — null means the user record exists but has no
    // linked Profile row, which is a deterministic "no row" condition, not
    // an unexpected runtime failure. Surface as NOT_FOUND.
    const profileId = await findProfileIdByUserId(session.id);
    if (profileId === null) {
      return {
        type: ActionResult.NOT_FOUND,
        data: null,
        message: 'No profile linked to your account.',
      };
    }

    // ── Parse booking time fields (PHT-verbatim) ──────────────────────────────
    const newStart = parseISO(`1970-01-01T${data.startTime}:00.000Z`);
    const newEnd = parseISO(`1970-01-01T${data.endTime}:00.000Z`);
    const date = parseISO(`${data.date}T00:00:00.000Z`);

    // ── Past-time guard ───────────────────────────────────────────────────────
    // Mirrors the UI rule in booking-panel-client.tsx: a slot is unbookable
    // once its start hour has already passed today PHT. The server enforces
    // this so a stale or modified client can't bypass the disabled buttons.
    const todayYmd = todayYmdPht();
    if (data.date < todayYmd) {
      return {
        type: ActionResult.FORBIDDEN,
        data: null,
        message: 'Cannot book a date in the past.',
      };
    }
    if (
      data.date === todayYmd &&
      isPastHour(newStart.getUTCHours(), getCurrentPhtHour())
    ) {
      return {
        type: ActionResult.FORBIDDEN,
        data: null,
        message: `Cannot book a time slot that has already started (${data.startTime}). Please pick a future time.`,
      };
    }

    // ── Overlap detection ──────────────────────────────────────────────────────
    const overlapping = await findOverlappingBookings({
      courtId: data.courtId,
      date,
      startTime: newStart,
      endTime: newEnd,
    });

    if (overlapping.length > 0) {
      const conflictHours = overlapping.flatMap((o) => {
        const s = o.startTime.getUTCHours();
        const e = o.endTime.getUTCHours();
        return Array.from({ length: e - s }, (_, i) => `${s + i}:00`);
      });
      // Slot conflict — surface as FORBIDDEN with the conflicting hours in
      // the message. The user can re-pick; we don't lose the conflict detail.
      return {
        type: ActionResult.FORBIDDEN,
        data: null,
        message: `Some hours were just booked (${conflictHours.join(', ')}). Please pick a different time.`,
      };
    }
    // ─────────────────────────────────────────────────────────────────────────

    const booking = await createBooking({
      profileId,
      idempotencyKey: data.idempotencyKey,
      courtId: data.courtId,
      date,
      startTime: newStart,
      endTime: newEnd,
      subtotal: data.subtotal,
      convenienceFee: data.convenienceFee,
      total: data.total,
      paymentMethod: data.paymentMethod,
    });

    // Fire-and-forget confirmation email. The service swallows its own
    // failures (logs + returns), so a Gmail outage cannot fail the
    // booking from the UI's perspective.
    let emailSent = false;
    {
      const emailBooking = await findLatestBookingForEmail(profileId);
      if (emailBooking?.userEmail) {
        const startH = emailBooking.startTime.getUTCHours();
        const endH =
          emailBooking.endTime.getUTCHours() === 0
            ? 24
            : emailBooking.endTime.getUTCHours();
        const startTime = `${String(startH).padStart(2, '0')}:00`;
        const endTime = `${String(endH).padStart(2, '0')}:00`;
        const durationHours = endH - startH;
        try {
          await sendMail({
            to: emailBooking.userEmail,
            subject: `Booking confirmed — ${emailBooking.referenceNumber}`,
            html: renderBookingConfirmationEmail({
              referenceNumber: emailBooking.referenceNumber,
              fullName: emailBooking.userName ?? 'Customer',
              courtName: emailBooking.courtName,
              venueName: emailBooking.venueName,
              dateLabel: format(emailBooking.date, 'MMM d, yyyy'),
              startTime,
              endTime,
              durationHours,
              totalLabel: `₱${emailBooking.total.toLocaleString('en-PH')}`,
            }),
          });
          emailSent = true;
        } catch (err) {
          console.error('[booking-email] failed to send confirmation:', err);
        }
      }
    }

    return {
      type: ActionResult.SUCCESS,
      data: { referenceNumber: booking.referenceNumber, emailSent },
      message: emailSent
        ? 'Booking created. Confirmation email sent.'
        : 'Booking created.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}

/**
 * Customer cancels their own booking. Requires `bookings.update` permission
 * (granted to the `customer` and `staff` roles via the permission seed).
 *
 * Ownership is enforced in two layers:
 *   1. `findCustomerBookingByRef(referenceNumber, userId)` — returns null for
 *      references that don't exist OR belong to someone else. We surface this
 *      as a NOT_FOUND branch so we don't leak existence.
 *   2. The status + startTime guard enforces the cancel rule:
 *        status === CONFIRMED && startTime > now
 *      Anything else returns `FORBIDDEN` with a human-readable message.
 */
export type CancelBookingResult =
  | SuccessResult<CustomerBookingDTO>
  | UnauthorizedResult
  | ForbiddenResult
  | NotFoundResult
  | UnexpectedResult;

export async function cancelBookingForUser(input: {
  referenceNumber: string;
}): Promise<CancelBookingResult> {
  const perm = await requirePermission(PERMISSIONS.BOOKINGS_UPDATE);
  if (perm.type !== ActionResult.SUCCESS) return perm;

  try {
    const userId = perm.data.id;
    const booking = await findCustomerBookingByRef(
      input.referenceNumber,
      userId
    );
    if (!booking) {
      return {
        type: ActionResult.NOT_FOUND,
        data: null,
        message: 'Booking not found.',
      };
    }

    if (booking.status !== BookingStatus.CONFIRMED) {
      return {
        type: ActionResult.FORBIDDEN,
        data: null,
        message: 'Only confirmed bookings can be cancelled.',
      };
    }

    const startAt = new TZDate(
      `${booking.date}T${booking.startTime}`,
      TIME_ZONE
    );
    if (Number.isNaN(startAt.getTime()) || startAt <= nowPht()) {
      return {
        type: ActionResult.FORBIDDEN,
        data: null,
        message: 'Only future bookings can be cancelled.',
      };
    }

    const updated = await updateBookingStatus(
      input.referenceNumber,
      userId,
      BookingStatus.CANCELLED
    );

    return {
      type: ActionResult.SUCCESS,
      data: updated,
      message: 'Booking cancelled.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}

/**
 * Cashier checks a customer in. Validates:
 *   1. The caller has bookings.update permission.
 *   2. The booking is currently CONFIRMED.
 *   3. now >= startAt (the play window has opened).
 *   4. now < endAt (the play window has not yet closed).
 * Returns FORBIDDEN with a human-readable message on any rule failure.
 */
export type CheckInBookingResult =
  | SuccessResult<CashierBookingRowDTO>
  | UnauthorizedResult
  | ForbiddenResult
  | NotFoundResult
  | UnexpectedResult;

export async function checkInBooking(input: {
  referenceNumber: string;
}): Promise<CheckInBookingResult> {
  const perm = await requirePermission(PERMISSIONS.BOOKINGS_UPDATE);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    return {
      type: ActionResult.UNAUTHORIZED,
      data: null,
      message: perm.message,
    };
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    return { type: ActionResult.FORBIDDEN, data: null, message: perm.message };
  }

  try {
    const booking = await findCashierBookingByRef(input.referenceNumber);
    if (!booking) {
      return {
        type: ActionResult.NOT_FOUND,
        data: null,
        message: `Booking ${input.referenceNumber} not found.`,
      };
    }

    if (booking.status !== BookingStatus.CONFIRMED) {
      return {
        type: ActionResult.FORBIDDEN,
        data: null,
        message: `Cannot check in a booking with status ${booking.status}.`,
      };
    }

    const now = nowPht();
    const startAt = new Date(booking.startAt);
    const endAt = new Date(booking.endAt);

    if (now < startAt) {
      return {
        type: ActionResult.FORBIDDEN,
        data: null,
        message: `Check-in opens at ${booking.startTime}. Please wait.`,
      };
    }
    if (now >= endAt) {
      return {
        type: ActionResult.FORBIDDEN,
        data: null,
        message: `Booking ended at ${booking.endTime}. Mark as No Show instead.`,
      };
    }

    const updated = await markBookingCheckedIn(input.referenceNumber);

    return {
      type: ActionResult.SUCCESS,
      data: updated,
      message: `Checked in ${input.referenceNumber}.`,
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}

/**
 * Cashier marks a confirmed booking as no-show.
 * Validates:
 *   1. The caller has bookings.update permission.
 *   2. The booking is currently CONFIRMED.
 * Returns FORBIDDEN with a human-readable message on rule failure.
 */
export type MarkNoShowResult =
  | SuccessResult<CashierBookingRowDTO>
  | UnauthorizedResult
  | ForbiddenResult
  | NotFoundResult
  | UnexpectedResult;

export async function markNoShow(input: {
  referenceNumber: string;
}): Promise<MarkNoShowResult> {
  const perm = await requirePermission(PERMISSIONS.BOOKINGS_UPDATE);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    return {
      type: ActionResult.UNAUTHORIZED,
      data: null,
      message: perm.message,
    };
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    return { type: ActionResult.FORBIDDEN, data: null, message: perm.message };
  }

  try {
    const booking = await findCashierBookingByRef(input.referenceNumber);
    if (!booking) {
      return {
        type: ActionResult.NOT_FOUND,
        data: null,
        message: `Booking ${input.referenceNumber} not found.`,
      };
    }

    if (booking.status !== BookingStatus.CONFIRMED) {
      return {
        type: ActionResult.FORBIDDEN,
        data: null,
        message: `Cannot mark as No Show a booking with status ${booking.status}.`,
      };
    }

    const updated = await markBookingNoShow(input.referenceNumber);

    return {
      type: ActionResult.SUCCESS,
      data: updated,
      message: `Marked ${input.referenceNumber} as no-show.`,
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}
