import { format, parseISO } from 'date-fns';
import { formatPeso, formatPhtDate, formatPhtTime } from '@/utils/date-format';
import type { CashierBookingRowDTO } from '@/types/booking';
import type { RevenueTotals } from '@/types/cashier';

// Paper-style report template rendered off-screen and only made visible by
// `revenue-print.css` when the body has the `revenue-printing` class (set
// by the PrintButton before `window.print()`). Pure server-renderable —
// no hooks, no event handlers — so it ships as part of the initial HTML
// and the printer can render without a re-fetch.
//
// Columns mirror the on-screen table EXCEPT the channel/status badges and
// court-venue subline: those don't translate to paper. Channel becomes a
// plain label; status becomes a plain label.

interface RevenuePrintTemplateProps {
  from: string;
  to: string;
  rows: CashierBookingRowDTO[];
  rangeTotals: RevenueTotals;
  generatedAt: Date;
}

function channelName(c: CashierBookingRowDTO['channel']): string {
  return c === 'online' ? 'Online' : 'Walk-in';
}

function statusName(s: CashierBookingRowDTO['status']): string {
  // Same vocabulary as `lib/excel/revenue-export.ts:39-53` and the page's
  // StatusBadge — keeps the three surfaces (screen / Excel / paper) in lockstep.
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
    default:
      return s;
  }
}

function paymentName(p: CashierBookingRowDTO['paymentMethod']): string {
  return p ?? '—';
}

export function RevenuePrintTemplate({
  from,
  to,
  rows,
  rangeTotals,
  generatedAt,
}: RevenuePrintTemplateProps) {
  // Pinned venue locale so the date strings are stable across server/client
  // and across operator machines — same convention as `utils/date-format.ts`.
  const dateFormatter = new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const fromLabel = dateFormatter.format(parseISO(from));
  const toLabel = dateFormatter.format(parseISO(to));

  // Page totals — sums the rows that will actually be on paper. The hero's
  // range total is the wider context; the page total lets the reader verify
  // the visible rows sum correctly.
  const pageSubtotal = rows.reduce((s, r) => s + r.subtotal, 0);
  const pageFee = rows.reduce((s, r) => s + r.convenienceFee, 0);
  const pageTotal = rows.reduce((s, r) => s + r.total, 0);

  return (
    <div className="revenue-print-root print-only" aria-hidden="true">
      <header className="revenue-print-header">
        <div className="revenue-print-venue">CourtAccess</div>
        <h1 className="revenue-print-title">Revenue Report</h1>
        <div className="revenue-print-meta">
          <span>
            Period: {fromLabel} &rarr; {toLabel}
          </span>
          <span>
            Generated: {formatPhtDate(generatedAt)} &middot;{' '}
            {formatPhtTime(generatedAt)}
          </span>
        </div>
      </header>

      <section className="revenue-print-summary">
        <div className="revenue-print-summary-item">
          <span className="revenue-print-summary-label">Total collected</span>
          <span className="revenue-print-summary-value">
            &#8369;{formatPeso(rangeTotals.total)}
          </span>
        </div>
        <div className="revenue-print-summary-item revenue-print-summary-meta">
          <span>
            {rangeTotals.count} booking{rangeTotals.count === 1 ? '' : 's'} in
            range
          </span>
        </div>
      </section>

      <table className="revenue-print-table">
        <thead>
          <tr>
            <th>Ref</th>
            <th>Date</th>
            <th>Time</th>
            <th>Customer</th>
            <th>Channel</th>
            <th>Court</th>
            <th className="revenue-print-num">Hr</th>
            <th className="revenue-print-num">Subtotal</th>
            <th className="revenue-print-num">Fee</th>
            <th className="revenue-print-num">Total</th>
            <th>Paid</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={12} className="revenue-print-empty">
                No bookings in this range.
              </td>
            </tr>
          ) : (
            rows.map((b) => {
              return (
                <tr key={b.uuid}>
                  <td>{b.referenceNumber}</td>
                  <td>{format(parseISO(b.date), 'MMM d')}</td>
                  <td>
                    {b.startTime}&ndash;{b.endTime}
                  </td>
                  <td>{b.customerName}</td>
                  <td>{channelName(b.channel)}</td>
                  <td>{b.courtName}</td>
                  <td className="revenue-print-num">{b.duration}</td>
                  <td className="revenue-print-num">
                    &#8369;{formatPeso(b.subtotal)}
                  </td>
                  <td className="revenue-print-num">
                    &#8369;{formatPeso(b.convenienceFee)}
                  </td>
                  <td className="revenue-print-num">
                    &#8369;{formatPeso(b.total)}
                  </td>
                  <td>{paymentName(b.paymentMethod)}</td>
                  <td>{statusName(b.status)}</td>
                </tr>
              );
            })
          )}
        </tbody>
        <tfoot>
          {rows.length > 0 && (
            <tr>
              <td colSpan={7} className="revenue-print-total-label">
                Page total ({rows.length} row{rows.length === 1 ? '' : 's'})
              </td>
              <td className="revenue-print-num">
                &#8369;{formatPeso(pageSubtotal)}
              </td>
              <td className="revenue-print-num">
                &#8369;{formatPeso(pageFee)}
              </td>
              <td className="revenue-print-num revenue-print-total-strong">
                &#8369;{formatPeso(pageTotal)}
              </td>
              <td colSpan={2} />
            </tr>
          )}
          <tr>
            <td colSpan={7} className="revenue-print-total-label">
              Range total ({rangeTotals.count} row
              {rangeTotals.count === 1 ? '' : 's'})
            </td>
            <td className="revenue-print-num">
              &#8369;{formatPeso(rangeTotals.subtotal)}
            </td>
            <td className="revenue-print-num">
              &#8369;{formatPeso(rangeTotals.convenienceFee)}
            </td>
            <td className="revenue-print-num revenue-print-total-strong">
              &#8369;{formatPeso(rangeTotals.total)}
            </td>
            <td colSpan={2} />
          </tr>
        </tfoot>
      </table>

      <footer className="revenue-print-footer">
        <span>CourtAccess &middot; cashier revenue report</span>
      </footer>
    </div>
  );
}
