import { format, parseISO } from 'date-fns';
import { Card, CardContent } from '@/components/ui/card';
import { formatPeso } from '@/utils/date-format';

// Top-of-page summary tile. Mirrors the scoreboard-hero vocabulary from
// `app/(protected)/cashier/dashboard/_components/reports-content.tsx:51-96`
// so the two revenue-adjacent pages look like one product.
export function CollectedHero({
  from,
  to,
  total,
  count,
}: {
  from: string;
  to: string;
  total: number;
  count: number;
}) {
  const fmt = (d: string) => format(parseISO(d), 'MMM d');
  const sameYear = parseISO(from).getFullYear() === parseISO(to).getFullYear();
  const lastLabel = format(parseISO(to), sameYear ? 'MMM d' : 'MMM d, yyyy');
  return (
    <Card className="gap-0 py-0">
      <CardContent className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 px-6 py-5">
        <div className="space-y-1.5">
          <span className="font-syne text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Period
          </span>
          <span className="block text-2xl font-bold tracking-tight text-foreground">
            {fmt(from)}
            <span className="mx-2 text-muted-foreground">→</span>
            {lastLabel}
          </span>
          <p className="font-syne text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            {count} booking{count === 1 ? '' : 's'} in range
          </p>
        </div>
        <div className="space-y-1.5 text-right">
          <span className="font-syne text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Collected
          </span>
          <span
            className="block text-4xl font-bold leading-none"
            style={{ color: 'var(--chalk-amber)' }}
          >
            ₱{formatPeso(total)}
          </span>
          <p className="font-syne text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            total revenue
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
