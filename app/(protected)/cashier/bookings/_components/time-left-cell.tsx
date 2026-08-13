'use client';

import { useEffect, useState } from 'react';
import { BookingStatus } from '@/prisma/generated/prisma/enums';

// Only CHECKED_IN rows are "actively consuming time". CONFIRMED rows have
// not yet arrived (countdown is meaningless), and any past-endAt row will
// get auto-swept to NO_SHOW on the next server render anyway.
function isActivePlayStatus(status: BookingStatus): boolean {
  return status === BookingStatus.CHECKED_IN;
}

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

  const [msLeft, setMsLeft] = useState<number | null>(null);

  useEffect(() => {
    setMsLeft(compute());
    const id = setInterval(() => setMsLeft(compute()), 1000);
    return () => clearInterval(id);
    // endAt intentionally omitted — interval closure captures the latest compute via closure
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endAt]);

  if (!isActivePlayStatus(status)) {
    return <span className="text-muted-foreground text-sm">—</span>;
  }

  if (msLeft === null) {
    // SSR + first client render use the same placeholder, avoiding hydration
    // mismatch from Date.now() drift between server and client.
    return <span className="font-mono text-sm text-muted-foreground">—</span>;
  }

  const totalSeconds = Math.floor(msLeft / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const finished = msLeft === 0;

  const formatted =
    minutes >= 60
      ? `${Math.floor(minutes / 60)}h ${minutes % 60}m`
      : `${minutes}:${seconds.toString().padStart(2, '0')}`;

  const ariaLabel =
    minutes >= 60
      ? `${Math.floor(minutes / 60)} hours ${minutes % 60} minutes remaining`
      : `${minutes}m ${seconds}s remaining`;

  return (
    <span
      className={`font-mono text-sm ${finished ? 'text-destructive' : ''}`}
      aria-label={finished ? 'Time up' : ariaLabel}
    >
      {finished ? "Time's up" : formatted}
    </span>
  );
}
