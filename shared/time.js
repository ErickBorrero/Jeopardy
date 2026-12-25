// Clock helpers for countdowns, used by the TV, the phones and the host remotes.
import { useEffect, useRef, useState } from 'react';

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

// A second tap, or a key that's still held down, right after the screen changed was meant for the one before.
// key: what's on the screen now. Returns a function that says whether that has only just come up.
export function useTooSoon(key, ms = 500) {
  const last = useRef(null);
  if (last.current?.key !== key) last.current = { key, at: Date.now() };
  return () => Date.now() - last.current.at < ms;
}

export const secs = (ms) => {
  const s = Math.ceil(Math.max(0, ms) / 1000);
  return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}`;
};
