// Pyramid sounds. Every sound has a built-in (synthesized) version, so the game works with no files. To
// use your own, put the mp3 in public/sounds/pyramid/ and add it to games/pyramid/config.json -> "sounds",
// e.g. "right": "/sounds/pyramid/ding.mp3". Add #t=START,END (in seconds) to play just that part.
//
// When each one plays is listed in README.md. Music (intro, pickMusic, think, circleMusic, winner) is silent
// without a file, and all but winner starts over when it ends. config.json -> "musicVolume" sets how loud each
// file is, 0 to 1. winner is the outro: it plays along with the shared crowd cheer and fireworks. At full volume
// those drown it out, so "musicVolume" has a "cheer" and a "fireworks" too.
import { isMuted, playFile, tone } from '../../shared/sounds.js';
import { config } from './content.js';

const notes = (list, gap, opts) => list.forEach((midi, i) => tone({ midi, start: i * gap, ...opts }));

// Loud enough to hear over the songs. pick and circleIntro play over the intro song, so they're in its key (A flat).
const synth = {
  pick: () => notes([60, 63, 68, 72], 0.07, { dur: 0.2, type: 'triangle', gain: 0.4 }),
  start: () => {
    tone({ midi: 72, dur: 0.12, type: 'square', gain: 0.2 });
    tone({ midi: 79, start: 0.14, dur: 0.3, type: 'square', gain: 0.2 });
  },
  right: () => {
    tone({ midi: 84, dur: 0.12, type: 'triangle', gain: 0.2 });
    tone({ midi: 91, start: 0.09, dur: 0.35, type: 'triangle', gain: 0.2 });
  },
  pass: () => tone({ freq: 420, dur: 0.18, type: 'sine', gain: 0.4, slideTo: 260 }),
  foul: () => {
    // The show's cuckoo.
    tone({ midi: 79, dur: 0.18, type: 'sine', gain: 0.45 });
    tone({ midi: 75, start: 0.22, dur: 0.35, type: 'sine', gain: 0.45 });
  },
  tick: () => tone({ freq: 1200, dur: 0.04, type: 'square', gain: 0.12 }),
  timeUp: () => [0, 0.22, 0.44].forEach((start) => tone({ freq: 196, start, dur: 0.18, type: 'sawtooth', gain: 0.4 })),
  perfect: () => notes([72, 76, 79, 84, 88, 91], 0.09, { dur: 0.35, type: 'triangle', gain: 0.35 }),
  tie: () => notes([60, 63, 66, 69], 0.16, { dur: 0.3, type: 'square', gain: 0.18 }),
  circleIntro: () => {
    notes([56, 60, 63, 68, 72], 0.14, { dur: 0.5, type: 'triangle', gain: 0.35 });
    tone({ midi: 44, start: 0.7, dur: 1, type: 'sawtooth', gain: 0.12 });
  },
  circleRight: () => notes([76, 83, 88], 0.08, { dur: 0.35, type: 'triangle', gain: 0.18 }),
  circleWin: () => {
    notes([60, 64, 67, 72, 76, 79, 84], 0.11, { dur: 0.5, type: 'square', gain: 0.07 });
    [72, 76, 79, 84].forEach((midi) => tone({ midi, start: 0.85, dur: 1.4, type: 'triangle', gain: 0.12 }));
  },
  circleLost: () => notes([67, 64, 60], 0.24, { dur: 0.4, type: 'triangle', gain: 0.13 }),
};

export const volumeOf = (name) => Math.min(1, Math.max(0, config.musicVolume?.[name] ?? 1));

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
  if (end != null) audio.addEventListener('timeupdate', () => audio.currentTime >= end && audio.pause());
  return audio;
}

export function playPyramid(name, delay = 0) {
  if (isMuted()) return;
  if (delay) {
    setTimeout(() => playPyramid(name), delay);
    return;
  }
  const spec = config.sounds?.[name];
  if (!spec) return void synth[name]?.();
  const audio = makeAudio(spec);
  audio.volume = volumeOf(name);
  audio.play().catch(() => synth[name]?.());
}

// Do these two have the same song? Then it can play on from one to the other.
export const sameSong = (a, b) => Boolean(config.sounds?.[a]) && config.sounds[a] === config.sounds?.[b];

// Music from a file, on a loop (or once). Returns a stop function. Does nothing without a file.
export function loopPyramid(name, { once = false } = {}) {
  const spec = config.sounds?.[name];
  if (!spec || isMuted()) return () => {};
  let stopped = false;
  const audio = once ? makeAudio(spec) : playFile(spec, true);
  audio.volume = volumeOf(name);
  // Browsers only allow sound after a click or a key, so try again then.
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
