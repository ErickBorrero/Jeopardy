// The built-in whistle of somebody who's hiding: two notes, and everybody's is a little higher or lower.
// volume: 0 to 1. pan: -1 left to 1 right. voice: whose it is.
import { getCtx, tone } from '../sounds.js';

export default function whistle({ volume = 1, pan = 0, voice = 0 } = {}) {
  const c = getCtx();
  const out = c.createGain();
  out.gain.value = Math.max(0.02, volume);
  let end = out;
  if (c.createStereoPanner) {
    end = c.createStereoPanner();
    end.pan.value = Math.max(-1, Math.min(1, pan));
    out.connect(end);
  }
  end.connect(c.destination);
  const base = 1250 * 2 ** (((voice * 5) % 12) / 24);
  tone({ freq: base, dur: 0.22, gain: 0.3, slideTo: base * 1.35, dest: out });
  tone({ freq: base * 1.5, start: 0.24, dur: 0.38, gain: 0.3, slideTo: base * 1.05, dest: out });
}
