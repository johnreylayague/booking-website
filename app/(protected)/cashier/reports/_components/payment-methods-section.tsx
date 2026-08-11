'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import type { PaymentMethodRow } from '@/data/report-dto';

const METHOD_COLORS: Record<string, string> = {
  CASH: '#16a34a',
  GCASH: '#2563eb',
  MAYA: '#d97706',
  CARD: '#7c3aed',
};

const METHOD_LABELS: Record<string, string> = {
  CASH: 'Cash',
  GCASH: 'GCash',
  MAYA: 'Maya',
  CARD: 'Card',
};

export function PaymentMethodsSection({ rows }: { rows: PaymentMethodRow[] }) {
  const fmt = (n: number) => `₱${n.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`;
  const totalRevenue = rows.reduce((sum, r) => sum + r.revenue, 0);

  return (
    <div>
      <h2 className="text-lg font-semibold mb-3">Payment Methods</h2>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Revenue by Payment Method</CardTitle>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <p className="text-muted-foreground text-sm py-8 text-center">No payment data for this period.</p>
          ) : (
            <div className="space-y-6">
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={rows}
                      dataKey="revenue"
                      nameKey="method"
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      label={({ method, percent }: { method?: string; percent?: number }) =>
                        `${METHOD_LABELS[method ?? ''] ?? method ?? ''} ${((percent ?? 0) * 100).toFixed(0)}%`
                      }
                    >
                      {rows.map((r) => {
  return (
                        <Cell
                          key={r.method}
                          fill={METHOD_COLORS[r.method] ?? '#94a3b8'}
                        />
                      );
})}
                    </Pie>
                    <Tooltip formatter={(v: unknown) => fmt(Number(v))} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="rounded-md border overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted">
                    <tr>
                      <th className="px-4 py-2 text-left font-medium">Method</th>
                      <th className="px-4 py-2 text-right font-medium">Transactions</th>
                      <th className="px-4 py-2 text-right font-medium">Revenue</th>
                      <th className="px-4 py-2 text-right font-medium">% of Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => {
  return (
                      <tr key={r.method} className="border-t">
                        <td className="px-4 py-2">
                          <span
                            className="inline-block w-3 h-3 rounded-full mr-2"
                            style={{ backgroundColor: METHOD_COLORS[r.method] ?? '#94a3b8' }}
                          />
                          {METHOD_LABELS[r.method] ?? r.method}
                        </td>
                        <td className="px-4 py-2 text-right">{r.count}</td>
                        <td className="px-4 py-2 text-right font-medium">{fmt(r.revenue)}</td>
                        <td className="px-4 py-2 text-right">
                          {totalRevenue > 0
                            ? `${((r.revenue / totalRevenue) * 100).toFixed(1)}%`
                            : '—'}
                        </td>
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
