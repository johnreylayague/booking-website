'use client';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

type Props = {
  courtName: string;
  hours: number[];
  ratePerHour: number;
};

function hasGap(hours: number[]): boolean {
  if (hours.length < 2) return false;
  const sorted = [...hours].sort((a, b) => a - b);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] !== sorted[i - 1] + 1) return true;
  }
  return false;
}

export function InlineSelectionSummary({ courtName, hours, ratePerHour }: Props) {
  const sorted = [...hours].sort((a, b) => a - b);
  const start = sorted[0];
  const end = sorted[sorted.length - 1] + 1; // exclusive end
  const duration = hours.length;
  const total = Number(ratePerHour) * duration;

  const timeRange = `${pad(start)}:00–${pad(end)}:00`;
  const hasGapWarning = hasGap(hours);

  return (
    <div className="space-y-1">
      <p className="text-sm text-muted-foreground" data-testid="cashier-inline-summary">
        {courtName} · {timeRange} · {duration}h · ₱{total.toFixed(2)}
      </p>
      {hasGapWarning && (
        <p className="text-xs text-destructive">
          Selection has a gap — pick a single range or reset
        </p>
      )}
    </div>
  );
}
