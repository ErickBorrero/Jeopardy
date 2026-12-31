// Wallflowers sounds. Every sound has a built-in (synthesized) version, so the game works with no
// files. To use your own, put the mp3 in public/sounds/wallflowers/ and add it to
// games/wallflowers/config.json -> "sounds", e.g. "whistle": "/sounds/wallflowers/whistle.mp3"
// One file can hold several sounds: add #t=START,END (in seconds) to play just that part.
// Music (intro, hide, hunt, reveal, winner) can have a list of songs, which take turns: ["…1.mp3", "…2.mp3"].
// The README lists every slot and when it plays.
import { getCtx, tone } from '../../shared/sounds.js';
import { soundbox } from '../../shared/soundbox.js';
import whistle from '../../shared/hideseek/whistle.js';
import config from './config.json';

const run = (notes, step, opts) => notes.forEach((m, i) => tone({ midi: m, start: i * step, dur: step * 1.8, type: 'triangle', gain: 0.14, ...opts }));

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
  voted: () => run([72, 79], 0.07, { gain: 0.1 }),
  voteTick: () => tone({ freq: 660, dur: 0.1, type: 'triangle', gain: 0.12 }),
  mapPicked: () => run([60, 64, 67, 72, 76], 0.09, { gain: 0.16 }),
  count: () => tone({ freq: 520, dur: 0.16, type: 'square', gain: 0.08 }),
  go: () => run([67, 72, 79], 0.11, { gain: 0.16 }),
  ready: () => run([76, 83], 0.09),
  whistle,
  spray: hiss,
  hit: () => {
    tone({ freq: 420, dur: 0.16, type: 'sine', gain: 0.2, slideTo: 900 });
    tone({ freq: 900, start: 0.15, dur: 0.22, type: 'sine', gain: 0.18, slideTo: 300 });
    run([79, 75], 0.1, { gain: 0.1 });
  },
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
export const { play, loop, volumeOf, wakeSound } = soundbox(config, synth, { over: { whistle: 800 } });
