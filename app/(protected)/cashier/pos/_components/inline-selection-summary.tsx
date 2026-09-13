'use client';

import { pad2 } from '@/utils/number-format';
import { hasGap } from '@/utils/array-helpers';
import { formatPeso } from '@/utils/date-format';

type Props = {
  courtName: string;
  hours: number[];
  ratePerHour: number;
};

export function InlineSelectionSummary({
  courtName,
  hours,
  ratePerHour,
}: Props) {
  const sorted = [...hours].sort((a, b) => a - b);
  const start = sorted[0];
  const end = sorted[sorted.length - 1] + 1; // exclusive end
  const duration = hours.length;
  const total = Number(ratePerHour) * duration;

  const timeRange = `${pad2(start)}:00–${pad2(end)}:00`;
  const hasGapWarning = hasGap(hours);

  return (
    <div className="space-y-1">
      <p
        className="text-sm text-muted-foreground"
        data-testid="cashier-inline-summary"
      >
        {courtName} · {timeRange} · {duration}h · {formatPeso(total)}
      </p>
      {hasGapWarning && (
        <p className="text-xs text-destructive">
          Selection has a gap — pick a single range or reset
        </p>
      )}
    </div>
  );
}
