// Pyramid sounds. Every sound has a built-in (synthesized) version, so the game works with no files. To
// use your own, put the mp3 in public/sounds/pyramid/ and add it to games/pyramid/config.json -> "sounds",
// e.g. "right": "/sounds/pyramid/ding.mp3". Add #t=START,END (in seconds) to play just that part.
//
// When each one plays is listed in README.md. Music (intro, think, circleMusic) is silent without a file;
// config.json -> "musicVolume" sets how loud each is, 0 to 1. winner is silent without a file too: the
// winner screen always has the shared crowd cheer, and a "winner" song plays along with it.
import { isMuted, tone } from '../../shared/sounds.js';
import { config } from './content.js';

const notes = (list, gap, opts) => list.forEach((midi, i) => tone({ midi, start: i * gap, ...opts }));

const synth = {
  pick: () => notes([60, 64, 67, 72], 0.07, { dur: 0.2, type: 'triangle', gain: 0.14 }),
  start: () => {
    tone({ midi: 72, dur: 0.12, type: 'square', gain: 0.07 });
    tone({ midi: 79, start: 0.14, dur: 0.3, type: 'square', gain: 0.07 });
  },
  right: () => {
    tone({ midi: 84, dur: 0.12, type: 'triangle', gain: 0.2 });
    tone({ midi: 91, start: 0.09, dur: 0.35, type: 'triangle', gain: 0.2 });
  },
  pass: () => tone({ freq: 420, dur: 0.18, type: 'sine', gain: 0.12, slideTo: 260 }),
  foul: () => {
    // The show's cuckoo.
    tone({ midi: 79, dur: 0.18, type: 'sine', gain: 0.22 });
    tone({ midi: 75, start: 0.22, dur: 0.35, type: 'sine', gain: 0.22 });
  },
  tick: () => tone({ freq: 1200, dur: 0.04, type: 'square', gain: 0.04 }),
  timeUp: () => [0, 0.22, 0.44].forEach((start) => tone({ freq: 196, start, dur: 0.18, type: 'sawtooth', gain: 0.1 })),
  perfect: () => notes([72, 76, 79, 84, 88, 91], 0.09, { dur: 0.35, type: 'triangle', gain: 0.17 }),
  tie: () => notes([60, 63, 66, 69], 0.16, { dur: 0.3, type: 'square', gain: 0.06 }),
  circleIntro: () => {
    notes([55, 60, 64, 67, 72], 0.14, { dur: 0.5, type: 'triangle', gain: 0.14 });
    tone({ midi: 48, start: 0.7, dur: 1, type: 'sawtooth', gain: 0.05 });
  },
  circleRight: () => notes([76, 83, 88], 0.08, { dur: 0.35, type: 'triangle', gain: 0.18 }),
  circleWin: () => {
    notes([60, 64, 67, 72, 76, 79, 84], 0.11, { dur: 0.5, type: 'square', gain: 0.07 });
    [72, 76, 79, 84].forEach((midi) => tone({ midi, start: 0.85, dur: 1.4, type: 'triangle', gain: 0.12 }));
  },
  circleLost: () => notes([67, 64, 60], 0.24, { dur: 0.4, type: 'triangle', gain: 0.13 }),
};

// "/file.mp3#t=1.5,2.25" → { url: '/file.mp3', start: 1.5, end: 2.25 }; no #t → the whole file.
function parseSound(spec) {
  const [url, frag = ''] = String(spec).split('#');
  const m = /(?:^|&)t=([\d.]*)(?:,([\d.]+))?/.exec(frag);
  const start = m && m[1] ? Number(m[1]) : 0;
  const end = m && m[2] ? Number(m[2]) : null;
  return { url, start, end: end != null && end > start ? end : null };
}

// loop: start the part over at its end.
function makeAudio(spec, loop = false) {
  const { url, start, end } = parseSound(spec);
  const audio = new Audio(url);
  const seek = () => (audio.currentTime = start);
  if (start) {
    if (audio.readyState >= 1) seek();
    else audio.addEventListener('loadedmetadata', seek, { once: true });
  }
  const atEnd = () => {
    if (!loop) return audio.pause();
    seek();
    audio.play().catch(() => {});
  };
  if (end != null) audio.addEventListener('timeupdate', () => !audio.paused && audio.currentTime >= end && atEnd());
  if (loop) audio.addEventListener('ended', atEnd);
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
  makeAudio(spec)
    .play()
    .catch(() => synth[name]?.());
}

// Music from a file, on a loop (or once). Returns a stop function. Does nothing without a file.
export function loopPyramid(name, { once = false } = {}) {
  const spec = config.sounds?.[name];
  if (!spec || isMuted()) return () => {};
  let stopped = false;
  const audio = makeAudio(spec, !once);
  audio.volume = Math.min(1, Math.max(0, config.musicVolume?.[name] ?? 1));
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
