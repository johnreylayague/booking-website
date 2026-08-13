'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { format } from 'date-fns';
import type { DailySalesRow } from '@/data/report-dto';

export function DailySalesSection({ rows }: { rows: DailySalesRow[] }) {
  const fmt = (n: number) => `₱${n.toLocaleString('en-PH', { minimumFractionDigits: 0 })}`;

  const chartData = rows.map((r) => {
  return ({
    date: format(new Date(r.date), 'MMM d'),
    revenue: r.revenue,
    count: r.count,
  });
});

  return (
    <div>
      <h2 className="text-lg font-semibold mb-3">Daily Sales</h2>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Revenue per Day</CardTitle>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <p className="text-muted-foreground text-sm py-8 text-center">No daily data for this period.</p>
          ) : (
            <div>
              <div className="h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11 }}
                      interval="preserveStartEnd"
                    />
                    <YAxis tickFormatter={(v) => `₱${(v / 1000).toFixed(0)}k`} width={60} />
                    <Tooltip
                      formatter={(v: unknown, name: unknown) =>
                        name === 'revenue' ? fmt(Number(v)) : String(v)
                      }
                    />
                    <Bar dataKey="revenue" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="rounded-md border overflow-hidden mt-4">
                <table className="w-full text-sm">
                  <thead className="bg-muted">
                    <tr>
                      <th className="px-4 py-2 text-left font-medium">Date</th>
                      <th className="px-4 py-2 text-right font-medium">Bookings</th>
                      <th className="px-4 py-2 text-right font-medium">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {chartData.map((d) => {
  return (
                      <tr key={d.date} className="border-t">
                        <td className="px-4 py-2">{d.date}</td>
                        <td className="px-4 py-2 text-right">{d.count}</td>
                        <td className="px-4 py-2 text-right font-medium">{fmt(d.revenue)}</td>
                      </tr>
                    );
})}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
