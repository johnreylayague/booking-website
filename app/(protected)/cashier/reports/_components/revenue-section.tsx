'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DollarSignIcon } from 'lucide-react';
import type { RevenueSummary } from '@/data/report-dto';

function SectionCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export function RevenueSection({ summary }: { summary: RevenueSummary }) {
  const fmt = (n: number) => `₱${n.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`;

  return (
    <div>
      <h2 className="text-lg font-semibold mb-3">Revenue</h2>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <SectionCard title="Total Revenue">
          <div className="text-3xl font-bold">{fmt(summary.total)}</div>
          <p className="text-sm text-muted-foreground mt-1">
            {summary.count} booking{summary.count !== 1 ? 's' : ''}
          </p>
        </SectionCard>
        <SectionCard title="Online">
          <div className="text-3xl font-bold">{fmt(summary.online)}</div>
          <p className="text-sm text-muted-foreground mt-1">Via app / website</p>
        </SectionCard>
        <SectionCard title="Walk-in">
          <div className="text-3xl font-bold">{fmt(summary.walkin)}</div>
          <p className="text-sm text-muted-foreground mt-1">POS terminal</p>
        </SectionCard>
      </div>
    </div>
  );
}
