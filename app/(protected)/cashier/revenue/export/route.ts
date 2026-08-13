import type { NextRequest } from 'next/server';
import { requirePageAccess } from '@/services/page-service';
import {
  findAllBookingsForExport,
  getRevenueTotalsAction,
} from '@/actions/revenue-actions';
import { parseCashierFilterParams } from '@/lib/revenue/params';
import {
  buildRevenueWorkbook,
  revenueExportFilename,
} from '@/lib/excel/revenue-export';
import { isISODate } from '@/lib/parse/cashier-filters';

// GET /cashier/revenue/export?from=YYYY-MM-DD&to=YYYY-MM-DD[&channel=...&status=...&court=...]
//
// Streams an .xlsx file containing every booking that matches the same
// filter as the on-page table. The auth gate is invoked explicitly here
// because route handlers are NOT wrapped by (protected)/layout.tsx — the
// page UI gets a redirect on a missing session, but a raw GET would
// otherwise leak data to anonymous requests.
//
// runForce: `nodejs` — ExcelJS needs Node APIs (Buffer, fs) for
// `xlsx.writeBuffer`; default edge runtime would error out.
export const runtime = 'nodejs';

function defaultFrom(): string {
  const d = new Date();
  d.setMonth(d.getMonth() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function defaultTo(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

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
  const from = fromRaw && isISODate(fromRaw) ? fromRaw : defaultFrom();
  const to = toRaw && isISODate(toRaw) ? toRaw : defaultTo();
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
  const [rows, totals] = await Promise.all([
    findAllBookingsForExport(exportArgs),
    getRevenueTotalsAction(exportArgs),
  ]);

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
