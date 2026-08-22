'use client';

import { cn } from '@/lib/utils';

import { money, moneyShort } from '../_lib/report-formatters';

export { money, moneyShort };

export function Figure({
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

/** Small uppercase eyebrow that labels a panel without competing with the data. */
export function Eyebrow({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'font-syne text-[10px] font-semibold uppercase tracking-[0.2em]',
        className ?? 'text-muted-foreground'
      )}
    >
      {children}
    </span>
  );
}

/** Legend/table swatch tied to a chart series color. */
export function Swatch({ color }: { color: string }) {
  return (
    <span
      aria-hidden
      className="inline-block size-2.5 shrink-0 rounded-[3px]"
      style={{ backgroundColor: color }}
    />
  );
}

export function EmptyNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-32 items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground">
      {children}
    </div>
  );
}
