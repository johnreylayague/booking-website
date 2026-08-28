'use client';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import type { OnlineVsWalkinRow } from '@/data/report-dto';
import { Figure } from './_primitives/figure';
import { EmptyNote } from './_primitives/empty-note';
import { Swatch } from './_primitives/swatch';
import { money } from '../_lib/report-formatters';

const CHANNEL = {
  // Online → scoreboard-blue (digital/remote). Walk-in → court-grass
  // (real-world, in-person, on-foot — the green of a clay/grass court).
  online: {
    label: 'Online',
    color: 'var(--scoreboard-blue)',
    note: 'App and website',
  },
  walkin: {
    label: 'Walk-in',
    color: 'var(--court-grass)',
    note: 'POS terminal',
  },
} as const;

export function OnlineVsWalkinSection({ rows }: { rows: OnlineVsWalkinRow[] }) {
  const total = rows.reduce((sum, r) => sum + r.revenue, 0);

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Channel mix</CardTitle>
        <CardDescription>Where the money came from</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {rows.length === 0 || total === 0 ? (
          <EmptyNote>No bookings in this range.</EmptyNote>
        ) : (
          <>
            <div className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full">
              {rows.map((r) => {
                return (
                  <div
                    key={r.channel}
                    className="h-full first:rounded-l-full last:rounded-r-full"
                    style={{
                      width: `${(r.revenue / total) * 100}%`,
                      backgroundColor: CHANNEL[r.channel].color,
                    }}
                  />
                );
              })}
            </div>

            <ul className="divide-y">
              {rows.map((r) => {
                return (
                  <li
                    key={r.channel}
                    className="flex items-baseline gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <Swatch color={CHANNEL[r.channel].color} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">
                        {CHANNEL[r.channel].label}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {CHANNEL[r.channel].note} · {r.count} booking
                        {r.count === 1 ? '' : 's'}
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
          </>
        )}
      </CardContent>
    </Card>
  );
}
