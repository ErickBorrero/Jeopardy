// Wallflowers sounds. Every sound has a built-in (synthesized) version, so the game works with no
// files. To use your own, put the mp3 in public/sounds/wallflowers/ and add it to
// games/wallflowers/config.json -> "sounds", e.g. "whistle": "/sounds/wallflowers/whistle.mp3"
// One file can hold several sounds: add #t=START,END (in seconds) to play just that part.
// Music (intro, hide, hunt, reveal, winner) can have a list of songs, which take turns: ["…1.mp3", "…2.mp3"].
// The README lists every slot and when it plays.
import { getCtx, tone } from '../../shared/sounds.js';
import { soundbox } from '../../shared/soundbox.js';
import config from './config.json';

const run = (notes, step, opts) => notes.forEach((m, i) => tone({ midi: m, start: i * step, dur: step * 1.8, type: 'triangle', gain: 0.14, ...opts }));

// A two-note whistle; everybody's is a little higher or lower. pan: -1 left to 1 right.
function whistle({ volume = 1, pan = 0, voice = 0 } = {}) {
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
function hiss() {
  const c = getCtx();
  const len = 0.28;
  const buf = c.createBuffer(1, c.sampleRate * len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 1.5;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = 2600;
  const g = c.createGain();
  g.gain.value = 0.22;
  src.connect(f).connect(g).connect(c.destination);
  src.start();
}
const synth = {
  count: () => tone({ freq: 520, dur: 0.16, type: 'square', gain: 0.08 }),
  go: () => run([67, 72, 79], 0.11, { gain: 0.16 }),
  ready: () => run([76, 83], 0.09),
  whistle,
  spray: hiss,
  found: () => {
    tone({ freq: 700, dur: 0.35, type: 'sine', gain: 0.18, slideTo: 170 });
    run([72, 76, 79, 84], 0.07, { gain: 0.1 });
  },
  hurry: () => run([79, 76, 79, 76, 79], 0.12, { type: 'square', gain: 0.07 }),
  tick: () => tone({ freq: 2100, dur: 0.05, type: 'square', gain: 0.12 }), // over the hunt songs
  hidersWin: () => run([60, 64, 67, 72, 71, 72], 0.14),
  seekersWin: () => run([72, 67, 72, 76, 79], 0.13, { type: 'square', gain: 0.08 }),
  pick: () => tone({ midi: 88, dur: 0.08, type: 'sine', gain: 0.1 }),
};

// The music steps back for a moment when somebody whistles.
export const { play, loop, volumeOf, wakeSound } = soundbox(config, synth, { over: ['whistle'] });
