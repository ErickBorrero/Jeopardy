// Wallflowers sounds. Every sound has a built-in (synthesized) version, so the game works with no
// files. To use your own, put the mp3 in public/sounds/wallflowers/ and add it to
// games/wallflowers/config.json -> "sounds", e.g. "whistle": "/sounds/wallflowers/whistle.mp3"
// One file can hold several sounds: add #t=START,END (in seconds) to play just that part.
// The README lists every slot and when it plays.
import { getCtx, isMuted, tone } from '../../shared/sounds.js';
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
  tick: () => tone({ freq: 1300, dur: 0.04, type: 'square', gain: 0.04 }),
  hidersWin: () => run([60, 64, 67, 72, 71, 72], 0.14),
  seekersWin: () => run([72, 67, 72, 76, 79], 0.13, { type: 'square', gain: 0.08 }),
  pick: () => tone({ midi: 88, dur: 0.08, type: 'sine', gain: 0.1 }),
};

// "/file.mp3#t=1.5,2.25" → { url: '/file.mp3', start: 1.5, end: 2.25 }; no #t → the whole file.
function parseSound(spec) {
  const [url, frag = ''] = String(spec).split('#');
  const m = /(?:^|&)t=([\d.]*)(?:,([\d.]+))?/.exec(frag);
  const start = m && m[1] ? Number(m[1]) : 0;
  const end = m && m[2] ? Number(m[2]) : null;
  return { url, start, end: end != null && end > start ? end : null };
}

// opt (whistle only): { volume, pan, voice }
export function play(name, opt = {}) {
  if (isMuted()) return;
  const spec = config.sounds?.[name];
  if (!spec) {
    try {
      synth[name]?.(opt);
    } catch {
      /* no sound on this device */
    }
    return;
  }
  const { url, start, end } = parseSound(spec);
  const audio = new Audio(url);
  if (start) audio.addEventListener('loadedmetadata', () => (audio.currentTime = start), { once: true });
  if (end != null) audio.addEventListener('playing', () => setTimeout(() => audio.pause(), Math.max(0, (end - audio.currentTime) * 1000)));
  audio.volume = Math.max(0, Math.min(1, opt.volume ?? 1));
  if (opt.pan != null) {
    try {
      const c = getCtx();
      const p = c.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, opt.pan));
      c.createMediaElementSource(audio).connect(p).connect(c.destination);
    } catch {
      /* plays without a side */
    }
  }
  audio.play().catch(() => synth[name]?.(opt));
}

// Phones may only make noise after a tap: call this from one.
export const wakeSound = () => {
  try {
    getCtx();
  } catch {
    /* no sound on this device */
  }
};

// Music from a file, on a loop. Returns a stop function. Does nothing without a file.
export function loop(name) {
  const url = config.sounds?.[name];
  if (!url || isMuted()) return () => {};
  let stopped = false;
  const { url: file, start } = parseSound(url);
  const audio = new Audio(file);
  if (start) audio.addEventListener('loadedmetadata', () => (audio.currentTime = start), { once: true });
  audio.loop = true;
  audio.volume = Math.min(1, Math.max(0, config.musicVolume?.[name] ?? 1));
  const events = ['pointerdown', 'keydown'];
  const detach = () => events.forEach((e) => window.removeEventListener(e, retry));
  const retry = () => !stopped && audio.play().then(detach, () => {});
  audio.play().catch(() => !stopped && events.forEach((e) => window.addEventListener(e, retry)));
  return () => {
    stopped = true;
    detach();
    audio.pause();
  };
}
