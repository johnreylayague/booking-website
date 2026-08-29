import { Card, CardContent } from '@/components/ui/card';
import { formatPeso, formatPhtMonthDayOrMonthYear } from '@/utils/date-format';

// Top-of-page summary tile. Mirrors the scoreboard-hero vocabulary from
// `app/(protected)/cashier/dashboard/_components/scoreboard-hero.tsx`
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
  const { first, last } = formatPhtMonthDayOrMonthYear(from, to);
  return (
    <Card className="gap-0 py-0">
      <CardContent className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 px-6 py-5">
        <div className="space-y-1.5">
          <span className="font-syne text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Period
          </span>
          <span className="block text-2xl font-bold tracking-tight text-foreground">
            {first}
            <span className="mx-2 text-muted-foreground">→</span>
            {last}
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
