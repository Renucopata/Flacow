import { useEffect, useState } from 'react';
import { formatDuration } from '../../lib/units.ts';

/** The current time, refreshed every second while on screen. */
export function useNow(): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

export const Elapsed = ({ since }: { since: string }) => <>{formatDuration((useNow() - Date.parse(since)) / 1000)}</>;
