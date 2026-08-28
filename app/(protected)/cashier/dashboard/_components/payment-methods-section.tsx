'use client';

import { Cell, Label, Pie, PieChart } from 'recharts';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import type { PaymentMethodRow } from '@/data/report-dto';
import { cn } from '@/lib/utils';

function Figure({
  children,
  className,
  style,
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <span
      className={cn('font-mono tabular-nums tracking-tight', className)}
      style={style}
    >
      {children}
    </span>
  );
}

function EmptyNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-32 items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground">
      {children}
    </div>
  );
}

function Swatch({ color }: { color: string }) {
  return (
    <span
      aria-hidden
      className="inline-block size-2.5 shrink-0 rounded-[3px]"
      style={{ backgroundColor: color }}
    />
  );
}
import { money } from '../_lib/report-formatters';

// Cash → chalk-amber (the warm counter money). GCash → scoreboard-blue
// (the brand-evocative digital register). Maya → maya-teal. Card →
// court-purple (premium plastic). Other → oxblood.
const METHODS: Record<string, { label: string; color: string }> = {
  CASH: { label: 'Cash', color: 'var(--chalk-amber)' },
  GCASH: { label: 'GCash', color: 'var(--scoreboard-blue)' },
  MAYA: { label: 'Maya', color: 'var(--maya-teal)' },
  CARD: { label: 'Card', color: 'var(--court-purple)' },
};

const FALLBACK = { label: 'Other', color: 'var(--oxblood)' };

const chartConfig = {
  revenue: { label: 'Revenue' },
  ...Object.fromEntries(
    Object.entries(METHODS).map(([k, v]) => [
      k,
      { label: v.label, color: v.color },
    ])
  ),
} satisfies ChartConfig;

export function PaymentMethodsSection({ rows }: { rows: PaymentMethodRow[] }) {
  const total = rows.reduce((sum, r) => sum + r.revenue, 0);
  const meta = (m: string) => METHODS[m] ?? FALLBACK;

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Payment methods</CardTitle>
        <CardDescription>How customers paid</CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 || total === 0 ? (
          <EmptyNote>No payments in this range.</EmptyNote>
        ) : (
          <div className="grid items-center gap-6 sm:grid-cols-[minmax(0,180px)_1fr]">
            <ChartContainer
              config={chartConfig}
              className="mx-auto aspect-square w-full max-w-[180px]"
            >
              <PieChart>
                <ChartTooltip
                  cursor={false}
                  content={
                    <ChartTooltipContent
                      nameKey="method"
                      formatter={(value) => money(Number(value))}
                    />
                  }
                />
                <Pie
                  data={rows}
                  dataKey="revenue"
                  nameKey="method"
                  innerRadius="62%"
                  outerRadius="95%"
                  paddingAngle={2}
                  strokeWidth={0}
                >
                  {rows.map((r) => {
                    return <Cell key={r.method} fill={meta(r.method).color} />;
                  })}
                  <Label
                    content={({ viewBox }) => {
                      if (!viewBox || !('cx' in viewBox)) return null;
                      return (
                        <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle">
                          <tspan
                            x={viewBox.cx}
                            y={(viewBox.cy ?? 0) - 6}
                            className="fill-foreground font-mono text-sm font-semibold"
                          >
                            {money(total, 0)}
                          </tspan>
                          <tspan
                            x={viewBox.cx}
                            y={(viewBox.cy ?? 0) + 12}
                            className="fill-muted-foreground text-[10px]"
                          >
                            collected
                          </tspan>
                        </text>
                      );
                    }}
                  />
                </Pie>
              </PieChart>
            </ChartContainer>

            <ul className="divide-y">
              {rows.map((r) => {
                return (
                  <li
                    key={r.method}
                    className="flex items-baseline gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <Swatch color={meta(r.method).color} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">
                        {meta(r.method).label}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {r.count} transaction{r.count === 1 ? '' : 's'}
                      </p>
                    </div>
                    <div className="text-right">
                      <Figure className="text-sm font-medium">
                        {money(r.revenue)}
                      </Figure>
                      <p className="text-xs text-muted-foreground">
                        {((r.revenue / total) * 100).toFixed(1)}%
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
