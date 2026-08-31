'use client';

import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { formatPhtDate, formatPhtTime } from '@/utils/date-format';

export function CashierHeader() {
  // The date is deterministic once locale and timezone are pinned, so the
  // server and client agree and it can render during SSR.
  const [today] = useState(() => formatPhtDate(new Date()));

  // The clock is NOT deterministic: the server renders at one instant and
  // the browser hydrates a moment later, which can straddle a minute
  // boundary. Render it only after mount so there is nothing to compare.
  const [time, setTime] = useState<string | null>(null);

  useEffect(() => {
    setTime(formatPhtTime(new Date())); // eslint-disable-line react-hooks/set-state-in-effect -- intentionally seeds clock immediately
    const id = setInterval(() => setTime(formatPhtTime(new Date())), 30_000);
    return () => clearInterval(id);
  }, []);

  return (
    <header
      className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur"
      data-testid="cashier-header"
    >
      <div className="container flex h-14 items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="font-heading text-lg font-semibold">
            CourtAccess
          </span>
          <span className="text-sm text-muted-foreground">/ Cashier</span>
        </div>
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <Badge variant="outline" data-testid="cashier-today-date">
            {today}
          </Badge>
          <span
            className="font-mono tabular-nums"
            data-testid="cashier-now-clock"
            // Reserves the clock's width so the header does not shift when
            // the time appears after mount.
            style={{ minWidth: '5ch' }}
          >
            {time ?? ''}
          </span>
        </div>
      </div>
    </header>
  );
}
