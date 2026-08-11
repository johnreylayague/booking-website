'use client';

import { useEffect, useState } from 'react';
import { BookingStatus } from '@/prisma/generated/prisma/enums';

export function TimeLeftCell({
  startAt,
  endAt,
  status,
}: {
  startAt: string;
  endAt: string;
  status: BookingStatus;
}) {
  const compute = () => Math.max(0, new Date(endAt).getTime() - Date.now());

  const [msLeft, setMsLeft] = useState(compute);

  useEffect(() => {
    const id = setInterval(() => setMsLeft(compute()), 1000);
    return () => clearInterval(id);
    // endAt intentionally omitted — interval closure captures the latest compute via closure
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endAt]);

  if (status !== BookingStatus.CONFIRMED) {
    return <span className="text-muted-foreground text-sm">—</span>;
  }

  const totalSeconds = Math.floor(msLeft / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const finished = msLeft === 0;

  return (
    <span
      className={`font-mono text-sm ${finished ? 'text-destructive' : ''}`}
      aria-label={finished ? 'Time up' : `${minutes}m ${seconds}s remaining`}
    >
      {finished ? "Time's up" : `${minutes}:${seconds.toString().padStart(2, '0')}`}
    </span>
  );
}
