import { useEffect, useState } from "react";

/** Ticks often enough that a displayed clock never drifts by a minute. */
export function useClock(intervalMs = 15_000): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);

  return now;
}
