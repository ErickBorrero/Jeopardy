// Word Ladder sounds. Every sound has a built-in (synthesized) version, so the game works with no
// files. To use your own, put the mp3 in public/sounds/ladder/ and add it to
// games/ladder/config.json -> "sounds", e.g. "step": "/sounds/ladder/step.mp3"
// One file can hold several sounds: add #t=START,END (in seconds) to play just that part.
//
// One-shot sounds: roundStart (two new words), step (a good step), wrong (not a word, more than one
//                  letter...), pass, hint, back (a step taken back), tick (each second of the last
//                  10), timeUp (a turn or a race runs out), roundWin (somebody lands on the last word),
//                  noWinner (a ladder nobody finished), winner (the end of the game)
// Music (files only, silent without one): intro (the setup and how-to-play screens, once), think
//                  (loops while a ladder is being played). Both can be a part of a file too.
//                  config.json -> "musicVolume" sets how loud each is: 0 to 1
// winner: files only. The winner screen always plays the shared crowd cheer (shared/config.json
// "fanfare"); a "winner" song plays along with it.
import { isMuted, tone } from '../../shared/sounds.js';
import config from './config.json';

// Each good step sounds a little higher than the last, like climbing a ladder.
const SCALE = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84];
const synth = {
  roundStart: () => [60, 64, 67, 72].forEach((m, i) => tone({ midi: m, start: i * 0.09, dur: 0.3, type: 'triangle', gain: 0.15 })),
  step: (n = 1) => {
    const m = SCALE[Math.min(SCALE.length - 1, Math.max(0, n - 1))];
    tone({ midi: m, dur: 0.1, type: 'triangle', gain: 0.2 });
    tone({ midi: m + 7, start: 0.08, dur: 0.22, type: 'triangle', gain: 0.16 });
  },
  wrong: () => tone({ freq: 190, dur: 0.3, type: 'sawtooth', gain: 0.08, slideTo: 120 }),
  pass: () => tone({ freq: 520, dur: 0.25, type: 'sine', gain: 0.13, slideTo: 330 }),
  hint: () => [79, 84].forEach((m, i) => tone({ midi: m, start: i * 0.12, dur: 0.22, type: 'sine', gain: 0.14 })),
  back: () => tone({ freq: 440, dur: 0.16, type: 'triangle', gain: 0.13, slideTo: 290 }),
  tick: () => tone({ freq: 1300, dur: 0.04, type: 'square', gain: 0.04 }),
  timeUp: () => {
    tone({ freq: 440, dur: 0.22, type: 'square', gain: 0.07 });
    tone({ freq: 330, start: 0.24, dur: 0.4, type: 'square', gain: 0.07 });
  },
  roundWin: () => {
    [67, 72, 76, 79, 84].forEach((m, i) => tone({ midi: m, start: i * 0.09, dur: 0.4, type: 'triangle', gain: 0.16 }));
    tone({ midi: 91, start: 0.45, dur: 0.8, type: 'sine', gain: 0.1 });
  },
  noWinner: () => [67, 64, 60].forEach((m, i) => tone({ midi: m, start: i * 0.22, dur: 0.4, type: 'triangle', gain: 0.13 })),
};

// Little sounds that play over whatever is on. The others cut each other off.
const OVER = new Set(['tick', 'step', 'wrong', 'pass', 'hint', 'back']);

// "/file.mp3#t=1.5,2.25" → { url: '/file.mp3', start: 1.5, end: 2.25 }; no #t → the whole file.
export function parseSound(spec) {
  const [url, frag = ''] = String(spec).split('#');
  const m = /(?:^|&)t=([\d.]*)(?:,([\d.]+))?/.exec(frag);
  const start = m && m[1] ? Number(m[1]) : 0;
  const end = m && m[2] ? Number(m[2]) : null;
  return { url, start, end: end != null && end > start ? end : null };
}

function makeAudio(spec, loop = false) {
  const { url, start, end } = parseSound(spec);
  const audio = new Audio(url);
  const sliced = start > 0 || end != null;
  audio.loop = loop && !sliced;
  if (start) {
    const seek = () => (audio.currentTime = start);
    if (audio.readyState >= 1) seek();
    else audio.addEventListener('loadedmetadata', seek, { once: true });
  }
  let timer = null;
  // The end of the part: stop, or go around again.
  const atEnd = () => {
    if (!loop) return audio.pause();
    audio.currentTime = start;
    audio.play().catch(() => {});
  };
  if (end != null) {
    audio.addEventListener('playing', () => {
      clearTimeout(timer);
      timer = setTimeout(() => !audio.paused && atEnd(), Math.max(0, (end - audio.currentTime) * 1000));
    });
    audio.addEventListener('pause', () => clearTimeout(timer));
  } else if (loop && sliced) audio.addEventListener('ended', atEnd);
  return audio;
}

let current = null;
// arg: for step, how many steps up the ladder it is.
export function playLadder(name, arg) {
  if (isMuted()) return;
  const url = config.sounds?.[name];
  if (!url) return void synth[name]?.(arg);
  const audio = makeAudio(url);
  if (!OVER.has(name)) {
    current?.pause();
    current = audio;
  }
  audio.play().catch(() => synth[name]?.(arg));
}

// Stops the last long sound (e.g. the round-win music when the next ladder starts).
export function stopLadder() {
  current?.pause();
  current = null;
}

// Music from a file, on a loop (or once). Returns a stop function. Does nothing without a file.
export function loopLadder(name, { once = false } = {}) {
  const url = config.sounds?.[name];
  if (!url || isMuted()) return () => {};
  let stopped = false;
  const audio = makeAudio(url, !once);
  audio.volume = Math.min(1, Math.max(0, config.musicVolume?.[name] ?? 1));
  // Browsers block sound until somebody clicks or types: try again then.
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
