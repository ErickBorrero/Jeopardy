// Keeps a phone's screen on. When it goes dark, the phone drops off the TV, and its player's taps stop counting.
import { useEffect } from 'react';

export function useAwake(on = true) {
  useEffect(() => {
    if (!on) return;
    let lock = null;
    let off = false;
    const ask = async () => {
      try {
        if (document.visibilityState === 'visible') lock = await navigator.wakeLock?.request('screen');
        if (off) lock?.release();
      } catch {
        /* not on this phone */
      }
    };
    ask();
    // The phone lets go of it whenever the page is out of sight.
    document.addEventListener('visibilitychange', ask);
    return () => {
      off = true;
      document.removeEventListener('visibilitychange', ask);
      lock?.release().catch(() => {});
    };
  }, [on]);
}
