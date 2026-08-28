'use client';

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { format } from 'date-fns';
import { TZDate } from '@date-fns/tz';
import {
  Card,
  CardAction,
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { DailySalesRow } from '@/data/report-dto';
import { Figure } from './figure';
import { EmptyNote } from './empty-note';
import { money, moneyShort } from '../_lib/report-formatters';
import { TIME_ZONE } from '@/constants/timezone';

// Color appears ONLY on the bar fill (amber→blue gradient) and the
// best-day figure (oxblood). Card chrome and table styling stay neutral.
const chartConfig = {
  revenue: { label: 'Revenue', color: 'var(--chalk-amber)' },
} satisfies ChartConfig;

export function DailySalesSection({ rows }: { rows: DailySalesRow[] }) {
  const data = rows.map((r) => {
    return {
      ...r,
      label: format(new TZDate(r.date, TIME_ZONE), 'MMM d'),
    };
  });

  const best = data.reduce<(typeof data)[number] | null>((top, r) => {
    if (top === null) {
      return r;
    }
    if (r.revenue > top.revenue) {
      return r;
    }
    return top;
  }, null);

  return (
    <Tabs defaultValue="chart">
      <Card>
        <CardHeader>
          <CardTitle>Daily sales</CardTitle>
          <CardDescription>
            {best
              ? `Best day was ${best.label} at ${money(best.revenue, 0)}`
              : 'Revenue per day across the selected range'}
          </CardDescription>
          {data.length > 0 && (
            <CardAction>
              <TabsList>
                <TabsTrigger value="chart">Chart</TabsTrigger>
                <TabsTrigger value="table">Table</TabsTrigger>
              </TabsList>
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          {data.length === 0 ? (
            <EmptyNote>No sales in this range.</EmptyNote>
          ) : (
            <>
              <TabsContent value="chart">
                <ChartContainer
                  config={chartConfig}
                  className="aspect-auto h-65 w-full"
                >
                  <BarChart data={data} margin={{ left: 4, right: 4, top: 8 }}>
                    <defs>
                      <linearGradient id="revGrad" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="var(--chalk-amber)" />
                        <stop
                          offset="100%"
                          stopColor="var(--scoreboard-blue)"
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} strokeDasharray="3 3" />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                      minTickGap={24}
                    />
                    <YAxis
                      tickFormatter={moneyShort}
                      tickLine={false}
                      axisLine={false}
                      width={56}
                    />
                    <ChartTooltip
                      cursor={false}
                      content={
                        <ChartTooltipContent
                          labelKey="label"
                          formatter={(value) => money(Number(value))}
                        />
                      }
                    />
                    <Bar
                      dataKey="revenue"
                      radius={[4, 4, 0, 0]}
                      fill="url(#revGrad)"
                      shape={(props: {
                        x?: number;
                        y?: number;
                        width?: number;
                        height?: number;
                        fill?: string;
                        date?: string;
                      }) => {
                        const {
                          x = 0,
                          y = 0,
                          width = 0,
                          height = 0,
                          date,
                        } = props;
                        return (
                          <rect
                            x={x}
                            y={y}
                            width={width}
                            height={height}
                            fill={
                              best && date === best.date
                                ? 'var(--oxblood)'
                                : 'url(#revGrad)'
                            }
                            rx={4}
                            ry={4}
                          />
                        );
                      }}
                    />
                  </BarChart>
                </ChartContainer>
              </TabsContent>
              <TabsContent value="table">
                <div className="max-h-75 overflow-auto rounded-md border">
                  <Table>
                    <TableHeader className="sticky top-0 bg-muted">
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead className="text-right">Bookings</TableHead>
                        <TableHead className="text-right">Revenue</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.map((d) => {
                        const isBest = best && d.date === best.date;
                        return (
                          <TableRow key={d.date}>
                            <TableCell className="font-medium">
                              {d.label}
                            </TableCell>
                            <TableCell className="text-right">
                              <Figure>{d.count}</Figure>
                            </TableCell>
                            <TableCell className="text-right font-medium">
                              <Figure
                                style={
                                  isBest
                                    ? { color: 'var(--oxblood)' }
                                    : undefined
                                }
                              >
                                {money(d.revenue)}
                              </Figure>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </TabsContent>
            </>
          )}
        </CardContent>
      </Card>
    </Tabs>
  );
}
