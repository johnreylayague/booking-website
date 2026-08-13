'use client';

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { format } from 'date-fns';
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
import { EmptyNote, Figure, money, moneyShort } from './report-primitives';

const chartConfig = {
  revenue: { label: 'Revenue', color: 'var(--chart-1)' },
} satisfies ChartConfig;

export function DailySalesSection({ rows }: { rows: DailySalesRow[] }) {
  const data = rows.map((r) => {
  return ({
    ...r,
    label: format(new Date(r.date), 'MMM d'),
  });
});

  const best = data.reduce<(typeof data)[number] | null>(
    (top, r) => (top === null || r.revenue > top.revenue ? r : top),
    null
  );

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
                  className="aspect-auto h-[260px] w-full"
                >
                  <BarChart data={data} margin={{ left: 4, right: 4, top: 8 }}>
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
                      fill="var(--color-revenue)"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ChartContainer>
              </TabsContent>

              <TabsContent value="table">
                <div className="max-h-[300px] overflow-auto rounded-md border">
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
  return (
                        <TableRow key={d.date}>
                          <TableCell>{d.label}</TableCell>
                          <TableCell className="text-right">
                            <Figure>{d.count}</Figure>
                          </TableCell>
                          <TableCell className="text-right font-medium">
                            <Figure>{money(d.revenue)}</Figure>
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
