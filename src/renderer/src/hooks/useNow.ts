import { useEffect, useState } from 'react';

/**
 * The current time, refreshed a few times a second while `enabled`.
 * Clocks and countdowns derive from this and a fixed start/end timestamp, so they
 * tick smoothly between the once-a-second status updates from the main process.
 */
export function useNow(enabled: boolean, intervalMs = 250): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!enabled) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [enabled, intervalMs]);

  return now;
}
