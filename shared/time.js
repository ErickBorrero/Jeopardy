// Clock helpers for countdowns, used by the TV, the phones and the host remotes.
import { useEffect, useState } from 'react';

// Re-render every `ms` while `on`, and return the current time.
export function useNow(ms = 200, on = true, clock = Date.now) {
  const [now, setNow] = useState(clock);
  useEffect(() => {
    if (!on) return undefined;
    const id = setInterval(() => setNow(clock()), ms);
    return () => clearInterval(id);
  }, [ms, on, clock]);
  return on ? now : clock();
}

export const secs = (ms) => {
  const s = Math.ceil(Math.max(0, ms) / 1000);
  return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}`;
};
