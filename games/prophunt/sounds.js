// Prop Hunt sounds. Every sound has a built-in (synthesized) version, so the game works with no files. To use your own,
// put the mp3 in public/sounds/prophunt/ and add it to games/prophunt/config.json -> "sounds",
// e.g. "zap": "/sounds/prophunt/zap.mp3"
// One file can hold several sounds: add #t=START,END (in seconds) to play just that part.
// Every slot can have a list, which takes turns: ["…1.mp3", "…2.mp3"].
// The README lists every slot and when it plays.
import { getCtx, tone } from '../../shared/sounds.js';
import { soundbox } from '../../shared/soundbox.js';
import whistle from '../../shared/hideseek/whistle.js';
import config from './config.json';

const run = (notes, step, opts) => notes.forEach((m, i) => tone({ midi: m, start: i * step, dur: step * 1.8, type: 'triangle', gain: 0.14, ...opts }));

// A puff of noise, from bright to dull. volume, long (seconds), from and to (Hz).
function puff(volume, long, from, to) {
  const c = getCtx();
  const buf = c.createBuffer(1, c.sampleRate * long, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(from, c.currentTime);
  f.frequency.exponentialRampToValueAtTime(to, c.currentTime + long);
  const g = c.createGain();
  g.gain.value = volume;
  src.connect(f).connect(g).connect(c.destination);
  src.start();
}

const synth = {
  voted: () => run([72, 79], 0.07, { gain: 0.1 }),
  voteTick: () => tone({ freq: 660, dur: 0.1, type: 'triangle', gain: 0.12 }),
  mapPicked: () => run([60, 64, 67, 72, 76], 0.09, { gain: 0.16 }),
  count: () => tone({ freq: 520, dur: 0.16, type: 'square', gain: 0.08 }),
  go: () => run([60, 67, 72, 79], 0.09, { type: 'square', gain: 0.09 }),
  huntStart: () => run([58, 58, 62, 65, 70], 0.13, { type: 'sawtooth', gain: 0.07 }),
  ready: () => run([76, 83], 0.09),
  change: () => {
    puff(0.3, 0.35, 4000, 400);
    tone({ freq: 320, dur: 0.22, gain: 0.16, slideTo: 900 });
  },
  zap: ({ volume = 1 } = {}) => {
    tone({ freq: 2300, dur: 0.28, type: 'sawtooth', gain: 0.13 * volume, slideTo: 130 });
    tone({ freq: 3400, dur: 0.16, type: 'square', gain: 0.06 * volume, slideTo: 300 });
  },
  miss: () => puff(0.16, 0.3, 1800, 200),
  loaded: () => run([72, 84], 0.07, { type: 'square', gain: 0.07 }),
  hit: () => {
    [0, 0.07, 0.14, 0.21].forEach((start, i) => tone({ freq: i % 2 ? 190 : 260, start, dur: 0.09, type: 'sawtooth', gain: 0.16 }));
    run([79, 84], 0.09, { gain: 0.1 });
  },
  found: () => {
    tone({ freq: 700, dur: 0.45, type: 'sawtooth', gain: 0.12, slideTo: 90 });
    run([72, 76, 79, 84], 0.07, { gain: 0.1 });
  },
  whistle,
  hurry: () => run([79, 76, 79, 76, 79], 0.12, { type: 'square', gain: 0.07 }),
  tick: () => tone({ freq: 2100, dur: 0.05, type: 'square', gain: 0.12 }), // over the hunt songs
  hidersWin: () => run([60, 64, 67, 72, 71, 72], 0.14),
  seekersWin: () => run([72, 67, 72, 76, 79], 0.13, { type: 'square', gain: 0.08 }),
};

// The music steps back for a moment when somebody whistles.
export const { play, loop, volumeOf, wakeSound } = soundbox(config, synth, { over: { whistle: 800 } });
