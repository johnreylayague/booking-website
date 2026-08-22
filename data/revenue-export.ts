import 'server-only';
import ExcelJS from 'exceljs';
import type { CashierBookingRowDTO } from '@/types/booking';
import type {
  BookingStatus,
  PaymentMethod,
} from '@/prisma/generated/prisma/enums';
import type { RevenueTotals } from '@/actions/revenue-actions';

/**
 * Pure workbook builder for the /cashier/revenue export. Takes already-
 * shaped DTOs and totals — no I/O, no Prisma, no auth — so it's trivially
 * unit-testable and reusable from any caller (server route, cron, admin
 * tooling). The route handler in `app/(protected)/cashier/revenue/export/
 * route.ts` is the only consumer today.
 */

export const REVENUE_EXPORT_HEADERS = [
  'Ref',
  'Date',
  'Time',
  'Customer',
  'Channel',
  'Court',
  'Hr',
  'Subtotal',
  'Fee',
  'Total',
  'Paid',
  'Status',
] as const;

const PESO_DECIMAL_FORMAT = '#,##0.00';

function channelLabel(
  c: CashierBookingRowDTO['channel']
): 'Online' | 'Walk-in' {
  return c === 'online' ? 'Online' : 'Walk-in';
}

function statusLabel(s: BookingStatus): string {
  // Same vocabulary as the status badges on the page — consistency between
  // UI and download lets a cashier recognise statuses at a glance.
  switch (s) {
    case 'CONFIRMED':
      return 'Confirmed';
    case 'CHECKED_IN':
      return 'Checked In';
    case 'NO_SHOW':
      return 'No Show';
    case 'CANCELLED':
      return 'Cancelled';
    case 'REFUNDED':
      return 'Refunded';
    case 'COMPLETED':
      return 'Completed';
  }
}

function paymentLabel(p: PaymentMethod | null): string {
  // Cashier flow never records a convenience fee (`cashier-booking-actions.ts:275-276`)
  // so card payments show as their method name. Null = no payment captured
  // (cancelled / refunded / no-show rows).
  return p ?? '—';
}

export function buildRevenueWorkbook(
  rows: CashierBookingRowDTO[],
  totals: RevenueTotals,
  meta: { from: string; to: string; generatedAt: Date }
): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'CourtAccess Cashier';
  wb.created = meta.generatedAt;

  const sheet = wb.addWorksheet('Revenue', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  // Header row — bold + light fill so it reads as a header in Excel's
  // default theme. Column widths are generous for ₱ amounts and channel.
  sheet.columns = [
    { header: 'Ref', key: 'ref', width: 16 },
    { header: 'Date', key: 'date', width: 12 },
    { header: 'Time', key: 'time', width: 14 },
    { header: 'Customer', key: 'customer', width: 24 },
    { header: 'Channel', key: 'channel', width: 10 },
    { header: 'Court', key: 'court', width: 20 },
    { header: 'Hr', key: 'hr', width: 6 },
    { header: 'Subtotal', key: 'subtotal', width: 13 },
    { header: 'Fee', key: 'fee', width: 9 },
    { header: 'Total', key: 'total', width: 13 },
    { header: 'Paid', key: 'paid', width: 14 },
    { header: 'Status', key: 'status', width: 14 },
  ];
  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).alignment = { vertical: 'middle' };
  sheet.getRow(1).commit();

  // Use shape-cast for the array — ExcelJS's `addRow` accepts any[] but its
  // own `RowValues` type is finicky around union nullables.
  for (const b of rows) {
    sheet.addRow([
      b.referenceNumber,
      b.date,
      `${b.startTime}–${b.endTime}`,
      b.customerName,
      channelLabel(b.channel),
      b.courtName,
      b.duration,
      Number(b.subtotal.toFixed(2)),
      Number(b.convenienceFee.toFixed(2)),
      Number(b.total.toFixed(2)),
      paymentLabel(b.paymentMethod),
      statusLabel(b.status),
    ]);
  }

  // Number columns: Subtotal, Fee, Total get explicit peso formatting.
  // Indexes line up with the columns above (8,9,10 — 1-based column number
  // of the Subtotal/Fee/Total columns).
  for (const colIdx of [8, 9, 10]) {
    sheet.getColumn(colIdx).numFmt = PESO_DECIMAL_FORMAT;
  }
  // "Hr" column should render as an integer — no decimal point.
  sheet.getColumn(7).numFmt = '0';

  // Footer row — bold, after the last data row.
  // Layout: "Page total (N rows)" pinned right at the appropriate column,
  // then sums in the Subtotal/Fee/Total columns.
  const dataRowCount = rows.length;
  if (dataRowCount > 0) {
    const footerLabel = `Range total (${totals.count} row${totals.count === 1 ? '' : 's'})`;
    const footerRow = sheet.addRow([
      footerLabel,
      null,
      null,
      null,
      null,
      null,
      null,
      Number(totals.subtotal.toFixed(2)),
      Number(totals.convenienceFee.toFixed(2)),
      Number(totals.total.toFixed(2)),
      null,
      null,
    ]);
    // Merge the label across columns 1–7, then style the whole footer.
    sheet.mergeCells(`A${footerRow.number}:G${footerRow.number}`);
    sheet.getCell(`A${footerRow.number}`).alignment = { horizontal: 'right' };
    sheet.getCell(`A${footerRow.number}`).font = { bold: true };
    sheet.getCell(`H${footerRow.number}`).font = { bold: true };
    sheet.getCell(`I${footerRow.number}`).font = { bold: true };
    sheet.getCell(`J${footerRow.number}`).font = { bold: true };
    sheet.getRow(footerRow.number).eachCell((cell) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF1F5F9' },
      };
    });
  }

  // AutoFilter — only spans the data range, not the footer row, so users
  // can still filter in Excel without confusing the totals row.
  if (dataRowCount > 0) {
    sheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: dataRowCount + 1, column: REVENUE_EXPORT_HEADERS.length },
    };
  }

  return wb;
}

export function revenueExportFilename(from: string, to: string): string {
  return `revenue_${from}_to_${to}.xlsx`;
}
