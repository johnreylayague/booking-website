'use client';

import { Card, CardContent } from '@/components/ui/card';
import { money } from '../../_lib/report-formatters';
import { Eyebrow } from './eyebrow';
import { Figure } from './figure';

type MeasureColor = 'amber' | 'blue' | 'grass' | 'oxblood';

const MEASURE: Record<MeasureColor, string> = {
  amber: 'var(--chalk-amber)',
  blue: 'var(--scoreboard-blue)',
  grass: 'var(--court-grass)',
  oxblood: 'var(--oxblood)',
};

interface TileProps {
  label: string;
  value: string;
  caption: string;
  share?: number;
  color: MeasureColor;
}

export function Tile({ label, value, caption, share, color }: TileProps) {
  return (
    <Card className="gap-0 py-0">
      <CardContent className="flex flex-col gap-3 px-5 py-5">
        <Eyebrow>{label}</Eyebrow>
        <Figure
          className="text-3xl font-bold leading-none"
          style={{ color: MEASURE[color] }}
        >
          {value}
        </Figure>
        <div className="space-y-2">
          {share !== undefined && (
            <div className="h-1 w-full overflow-hidden rounded-full bg-foreground/10">
              <div
                className="h-full rounded-full transition-[width] duration-500"
                style={{
                  width: `${Math.min(Math.max(share, 0), 100)}%`,
                  backgroundColor: MEASURE[color],
                }}
              />
            </div>
          )}
          <p className="text-xs text-muted-foreground">{caption}</p>
        </div>
      </CardContent>
    </Card>
  );
}
