'use client';

import { useEffect, useState } from 'react';

export function TimeLeftCell({
  endAt,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  checkedInAt: _checkedInAt,
}: {
  endAt: string;
  checkedInAt: string;
}) {
  const compute = () =>
    Math.max(0, new Date(endAt).getTime() - Date.now());

  const [msLeft, setMsLeft] = useState(compute);

  useEffect(() => {
    const id = setInterval(() => setMsLeft(compute()), 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endAt]);

  const totalSeconds = Math.floor(msLeft / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const finished = msLeft === 0;

  return (
    <span
      className={`font-mono text-sm ${finished ? 'text-destructive' : ''}`}
      aria-label={finished ? 'Time up' : `${minutes} minutes ${seconds} seconds remaining`}
    >
      {finished ? "Time's up" : `${minutes}:${seconds.toString().padStart(2, '0')}`}
    </span>
  );
}
