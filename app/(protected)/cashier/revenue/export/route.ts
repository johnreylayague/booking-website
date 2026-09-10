import type { NextRequest } from 'next/server';
import { requirePageAccess } from '@/services/page-service';
import { getRevenueTotals } from '@/services/cashier-revenue-service';
import { findAllBookingsForExport } from '@/actions/revenue-actions';
import { isISODate } from '@/app/(protected)/cashier/bookings/_lib/cashier-filters';
import { parseCashierFilterParams } from '@/app/(protected)/cashier/revenue/_lib/revenue-params';
import {
  buildRevenueWorkbook,
  revenueExportFilename,
} from '@/app/(protected)/cashier/revenue/_lib/revenue-export';
import { todayYmdPht, monthAgoYmdPht } from '@/utils/date-format';
import { ActionResult } from '@/utils/action-result';

// GET /cashier/revenue/export?from=YYYY-MM-DD&to=YYYY-MM-DD[&channel=...&status=...&court=...]
//
// Streams an .xlsx file containing every booking that matches the same
// filter as the on-page table. The auth gate is invoked explicitly here
// because route handlers are NOT wrapped by (protected)/layout.tsx — the
// page UI gets a redirect on a missing session, but a raw GET would
// otherwise leak data to anonymous requests.
//
// Runtime: Node.js (default under cacheComponents — explicit
// `export const runtime = 'nodejs'` is removed because it conflicts
// with the cacheComponents flag; ExcelJS continues to work since the
// default runtime is Node). `xlsx.writeBuffer` needs Buffer / fs.

export async function GET(req: NextRequest) {
  // Auth gate — same shape as the protected layout uses. The route is
  // mounted under (protected) but route.ts files are siblings of pages in
  // the App Router's mental model and do NOT inherit layouts, so we run
  // the gate inline.
  try {
    await requirePageAccess('/cashier/revenue');
  } catch {
    return new Response('Unauthorized', { status: 401 });
  }

  const sp = req.nextUrl.searchParams;
  const fromRaw = sp.get('from');
  const toRaw = sp.get('to');
  const from = fromRaw && isISODate(fromRaw) ? fromRaw : monthAgoYmdPht();
  const to = toRaw && isISODate(toRaw) ? toRaw : todayYmdPht();
  if (from > to) {
    return new Response('Invalid date range', { status: 400 });
  }

  const { channel, statuses, courtIds } = parseCashierFilterParams({
    channel: sp.get('channel') ?? undefined,
    status: sp.get('status') ?? undefined,
    court: sp.get('court') ?? undefined,
  });

  // Pull all rows that match the filter (no pagination — export respects
  // filters, never the table's page window). Cap at 50k to keep memory
  // reasonable; a typical month is well under 2k bookings.
  const exportArgs = {
    from,
    to,
    channel: channel ?? undefined,
    statuses: statuses.length > 0 ? statuses : undefined,
    courtIds: courtIds.length > 0 ? courtIds : undefined,
  };
  const [rows, totalsResult] = await Promise.all([
    findAllBookingsForExport(exportArgs),
    getRevenueTotals({
      from,
      to,
      channel: exportArgs.channel,
      statuses: exportArgs.statuses,
      courtIds: exportArgs.courtIds,
    }),
  ]);
  if (totalsResult.type !== ActionResult.SUCCESS) {
    return new Response('Failed to load totals', { status: 500 });
  }
  const totals = totalsResult.data;

  const wb = buildRevenueWorkbook(rows, totals, {
    from,
    to,
    generatedAt: new Date(),
  });

  const buffer = await wb.xlsx.writeBuffer();
  // `writeBuffer` returns a Node Buffer; ensure we hand a clean Uint8Array
  // to the Response constructor so the runtime doesn't error on edge types.
  const body = new Uint8Array(buffer as ArrayBuffer);
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${revenueExportFilename(from, to)}"`,
      'Cache-Control': 'no-store',
      'Content-Length': String(body.byteLength),
    },
  });
}
