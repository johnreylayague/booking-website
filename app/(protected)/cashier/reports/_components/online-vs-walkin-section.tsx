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
  Cell,
} from 'recharts';
import type { OnlineVsWalkinRow } from '@/data/report-dto';

const CHANNEL_COLORS: Record<string, string> = {
  online: '#2563eb',
  walkin: '#16a34a',
};

export function OnlineVsWalkinSection({ rows }: { rows: OnlineVsWalkinRow[] }) {
  const fmt = (n: number) => `₱${n.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`;

  return (
    <div>
      <h2 className="text-lg font-semibold mb-3">Online vs Walk-in</h2>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Bookings by Channel</CardTitle>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <p className="text-muted-foreground text-sm py-8 text-center">No data for this period.</p>
          ) : (
            <div className="space-y-6">
              {/* Bar chart */}
              <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={rows} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="channel" tickFormatter={(v) => v === 'online' ? 'Online' : 'Walk-in'} />
                    <YAxis tickFormatter={(v) => `₱${v.toLocaleString()}`} width={80} />
                    <Tooltip formatter={(v: unknown) => fmt(Number(v))} />
                    <Bar dataKey="revenue" radius={[4, 4, 0, 0]}>
                      {rows.map((r) => {
  return (
                        <Cell
                          key={r.channel}
                          fill={CHANNEL_COLORS[r.channel]}
                        />
                      );
})}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Table */}
              <div className="rounded-md border overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted">
                    <tr>
                      <th className="px-4 py-2 text-left font-medium">Channel</th>
                      <th className="px-4 py-2 text-right font-medium">Bookings</th>
                      <th className="px-4 py-2 text-right font-medium">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => {
  return (
                      <tr key={r.channel} className="border-t">
                        <td className="px-4 py-2 capitalize">{r.channel}</td>
                        <td className="px-4 py-2 text-right">{r.count}</td>
                        <td className="px-4 py-2 text-right font-medium">{fmt(r.revenue)}</td>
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
