// Chain Reaction sounds. Every sound has a built-in (synthesized) version, so the game works
// with no files. To use your own, put the mp3 in public/sounds/chain/ and add it to
// game/chain/config.json -> "sounds", e.g. "correct": "/sounds/chain/correct.mp3"
//
// One-shot sounds: roundStart (a round begins), correct, wrong, hint, finish (a team finishes its
//                  chain), timeUp (a team's clock runs out), tick (each second of the last 10),
//                  roundWin (round results), bonusWin (bonus chain solved), winner (end of the game)
// Music (files only, silent without one): intro (the theme song, once, on round 1's start
//                  screen), think (loops while a chain is being played)
import { isMuted, tone } from '../sounds.js';
import { config } from './content.js';

const synth = {
  roundStart: () => {
    [60, 64, 67, 72].forEach((m, i) => tone({ midi: m, start: i * 0.1, dur: 0.35, type: 'square', gain: 0.06 }));
    tone({ midi: 48, dur: 0.8, type: 'triangle', gain: 0.2 });
  },
  correct: () => {
    tone({ midi: 76, dur: 0.12, type: 'square', gain: 0.07 });
    tone({ midi: 83, start: 0.1, dur: 0.35, type: 'square', gain: 0.07 });
  },
  wrong: () => tone({ freq: 160, dur: 0.35, type: 'sawtooth', gain: 0.09, slideTo: 110 }),
  hint: () => {
    tone({ midi: 79, dur: 0.12, type: 'triangle', gain: 0.14 });
    tone({ midi: 74, start: 0.12, dur: 0.2, type: 'triangle', gain: 0.14 });
  },
  finish: () => {
    [72, 76, 79, 84].forEach((m, i) => tone({ midi: m, start: i * 0.09, dur: 0.45, type: 'triangle', gain: 0.15 }));
  },
  timeUp: () => {
    tone({ freq: 440, dur: 0.25, type: 'square', gain: 0.07 });
    tone({ freq: 330, start: 0.28, dur: 0.5, type: 'square', gain: 0.07 });
  },
  tick: () => tone({ freq: 1400, dur: 0.04, type: 'square', gain: 0.04 }),
  roundWin: () => {
    [67, 72, 76, 79].forEach((m, i) => tone({ midi: m, start: i * 0.12, dur: 0.6, type: 'triangle', gain: 0.14 }));
    tone({ midi: 84, start: 0.5, dur: 0.9, type: 'sine', gain: 0.14 });
  },
  bonusWin: () => {
    const notes = [[60, 0], [64, 0.12], [67, 0.24], [72, 0.36], [76, 0.6], [79, 0.72], [84, 0.9]];
    notes.forEach(([m, s], i) => tone({ midi: m, start: s, dur: i === notes.length - 1 ? 1.2 : 0.2, type: 'square', gain: 0.07 }));
  },
  winner: () => {
    [60, 64, 67, 72, 67, 72, 76, 79, 84].forEach((m, i) => tone({ midi: m, start: i * 0.15, dur: 0.3, type: 'triangle', gain: 0.14 }));
  },
};

// Little sounds that play over whatever is on instead of cutting it off.
const OVER = new Set(['tick', 'correct', 'wrong', 'hint']);

let current = null; // { name, audio }: the one-shot sound file playing now
const waiting = new Set();
function finished(entry) {
  if (current !== entry) return;
  current = null;
  [...waiting].forEach((start) => start());
}

export function playChain(name) {
  if (isMuted()) return;
  const url = config.sounds?.[name];
  if (!url) {
    synth[name]?.();
    return;
  }
  const audio = new Audio(url);
  if (OVER.has(name)) {
    audio.play().catch(() => synth[name]?.());
    return;
  }
  stopChain();
  const entry = { name, audio };
  current = entry;
  audio.addEventListener('ended', () => finished(entry));
  audio.addEventListener('error', () => finished(entry));
  audio.play().catch(() => {
    finished(entry);
    synth[name]?.();
  });
}

export function stopChain(name) {
  if (!current || (name && current.name !== name)) return;
  const entry = current;
  entry.audio.pause();
  finished(entry);
}

// Music from a file, on a loop (or once with { once: true }). Returns a stop function.
// Does nothing without a file.
export function loopChain(name, { once = false } = {}) {
  const url = config.sounds?.[name];
  if (!url || isMuted()) return () => {};
  let stopped = false;
  let audio = null;
  const events = ['pointerdown', 'keydown'];
  const retry = () => !stopped && audio?.play().then(detach, () => {});
  const detach = () => events.forEach((e) => window.removeEventListener(e, retry));
  const start = () => {
    waiting.delete(start);
    if (stopped || audio) return;
    audio = new Audio(url);
    audio.loop = !once;
    audio.play().catch(() => !stopped && events.forEach((e) => window.addEventListener(e, retry)));
  };
  if (current) waiting.add(start);
  else start();
  return () => {
    stopped = true;
    waiting.delete(start);
    detach();
    audio?.pause();
  };
}
