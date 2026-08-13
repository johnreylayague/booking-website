'use client';

import { cn } from '@/lib/utils';

/** Peso amount. Monospace + tabular figures so every column aligns down the page. */
export function money(n: number, decimals = 2): string {
  return `₱${n.toLocaleString('en-PH', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

/** Compact peso for axis ticks: ₱12.4k */
export function moneyShort(n: number): string {
  if (Math.abs(n) >= 1000) return `₱${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k`;
  return `₱${n}`;
}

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
