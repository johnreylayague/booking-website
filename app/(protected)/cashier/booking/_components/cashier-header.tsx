'use client';

import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';

function formatToday() {
  return new Date().toLocaleDateString(undefined, {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function CashierHeader() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  const time = now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

  return (
    <header
      className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur"
      data-testid="cashier-header"
    >
      <div className="container flex h-14 items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="font-heading text-lg font-semibold">CourtAccess</span>
          <span className="text-sm text-muted-foreground">/ Cashier</span>
        </div>
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <Badge variant="outline" data-testid="cashier-today-date">
            {formatToday()}
          </Badge>
          <span className="font-mono tabular-nums" data-testid="cashier-now-clock">{time}</span>
        </div>
      </div>
    </header>
  );
}
