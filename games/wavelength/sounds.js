// Wavelength sounds. Every sound has a built-in (synthesized) version, so the game works with no
// files. To use your own, put the mp3 in public/sounds/wavelength/ and add it to
// games/wavelength/config.json -> "sounds", e.g. "bullseye": "/sounds/wavelength/bullseye.mp3"
// One file can hold several sounds: add #t=START,END (in seconds) to play just that part.
//
// One-shot sounds: deal (a new card), clue (the hinter gave the clue), lock (the dial locks in),
//                  tick (each second of the last 10), reveal (the shutter opens), bullseye (4 points),
//                  good (3), ok (2), miss (0), bonusCard (a bullseye earned an extra card),
//                  winner (the end of the game)
// Music (files only, silent without one): intro (the setup/start screen, once), think (loops for
//                  the whole game). config.json -> "musicVolume" sets how loud each is: 0 to 1
// winner: files only. The winner screen always plays the shared crowd cheer (shared/config.json
// \"fanfare\"); a \"winner\" song plays along with it.
import { isMuted, tone } from '../../shared/sounds.js';
import { config } from './content.js';

const synth = {
  deal: () => {
    tone({ freq: 300, dur: 0.25, type: 'sine', gain: 0.12, slideTo: 900 });
  },
  clue: () => {
    tone({ midi: 72, dur: 0.15, type: 'triangle', gain: 0.15 });
    tone({ midi: 79, start: 0.13, dur: 0.3, type: 'triangle', gain: 0.15 });
  },
  lock: () => {
    tone({ freq: 220, dur: 0.12, type: 'square', gain: 0.08 });
    tone({ freq: 165, start: 0.1, dur: 0.2, type: 'square', gain: 0.08 });
  },
  tick: () => tone({ freq: 1300, dur: 0.04, type: 'square', gain: 0.04 }),
  reveal: () => {
    for (let i = 0; i < 14; i++) tone({ freq: 140 + i * 4, start: i * 0.07, dur: 0.06, type: 'triangle', gain: 0.12 });
    tone({ freq: 200, start: 1.0, dur: 0.5, type: 'sine', gain: 0.1, slideTo: 1200 });
  },
  bullseye: () => {
    const notes = [[72, 0], [76, 0.1], [79, 0.2], [84, 0.3], [88, 0.5], [91, 0.62], [96, 0.8]];
    notes.forEach(([m, s], i) => tone({ midi: m, start: s, dur: i === notes.length - 1 ? 1.1 : 0.22, type: 'square', gain: 0.07 }));
  },
  good: () => [67, 72, 76, 79].forEach((m, i) => tone({ midi: m, start: i * 0.1, dur: 0.4, type: 'triangle', gain: 0.15 })),
  ok: () => [67, 72, 76].forEach((m, i) => tone({ midi: m, start: i * 0.12, dur: 0.35, type: 'triangle', gain: 0.13 })),
  miss: () => {
    tone({ freq: 300, dur: 0.3, type: 'sawtooth', gain: 0.07, slideTo: 200 });
    tone({ freq: 200, start: 0.3, dur: 0.5, type: 'sawtooth', gain: 0.07, slideTo: 120 });
  },
  bonusCard: () => [84, 88, 91, 96].forEach((m, i) => tone({ midi: m, start: i * 0.08, dur: 0.2, type: 'sine', gain: 0.14 })),
};

// Little sounds that play over whatever is on.
const OVER = new Set(['tick', 'lock', 'clue', 'deal', 'bonusCard']);

// "/file.mp3#t=1.5,2.25" → { url: '/file.mp3', start: 1.5, end: 2.25 }; no #t → the whole file.
function parseSound(spec) {
  const [url, frag = ''] = String(spec).split('#');
  const m = /(?:^|&)t=([\d.]*)(?:,([\d.]+))?/.exec(frag);
  const start = m && m[1] ? Number(m[1]) : 0;
  const end = m && m[2] ? Number(m[2]) : null;
  return { url, start, end: end != null && end > start ? end : null };
}

function makeAudio(spec) {
  const { url, start, end } = parseSound(spec);
  const audio = new Audio(url);
  if (start) {
    const seek = () => (audio.currentTime = start);
    if (audio.readyState >= 1) seek();
    else audio.addEventListener('loadedmetadata', seek, { once: true });
  }
  if (end != null) {
    audio.addEventListener('playing', () => setTimeout(() => audio.pause(), Math.max(0, (end - audio.currentTime) * 1000)));
  }
  return audio;
}

let current = null;
export function playWave(name, delay = 0) {
  if (isMuted()) return;
  if (delay) {
    setTimeout(() => playWave(name), delay);
    return;
  }
  const url = config.sounds?.[name];
  if (!url) {
    synth[name]?.();
    return;
  }
  const audio = makeAudio(url);
  if (!OVER.has(name)) {
    current?.pause();
    current = audio;
  }
  audio.play().catch(() => synth[name]?.());
}

// Music from a file, on a loop (or once). Returns a stop function. Does nothing without a file.
export function loopWave(name, { once = false } = {}) {
  const url = config.sounds?.[name];
  if (!url || isMuted()) return () => {};
  let stopped = false;
  const audio = new Audio(url);
  audio.loop = !once;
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
