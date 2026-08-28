'use client';

interface SwatchProps {
  color: string;
}

export function Swatch({ color }: SwatchProps) {
  return (
    <span
      aria-hidden
      className="inline-block size-2.5 shrink-0 rounded-[3px]"
      style={{ backgroundColor: color }}
    />
  );
}
