// Millionaire sounds. Every sound has a built-in (synthesized) version, so the game
// works with no files. To use your own, put the mp3 in public/sounds/millionaire/ and add it to
// game/millionaire/config.json -> "sounds", e.g. "correct": "/sounds/millionaire/millionaire-correct.mp3"
//
// One-shot sounds: letsPlay, finalAnswer, correct, wrong, million, walkAway, lifeline,
//                  fastestFinger, fastestFingerWin, phoneClock
// Music that loops (files only, silent without one): intro (setup and between players),
//                  think (while a question is up), thinkHard (questions 11 and up; falls back to think)
import { isMuted, tone } from '../sounds.js';
import { config } from './content.js';

const synth = {
  // A new question: rising, dramatic.
  letsPlay: () => {
    [57, 60, 64, 69].forEach((m, i) => tone({ midi: m, start: i * 0.12, dur: 0.5, type: 'sawtooth', gain: 0.05 }));
    tone({ midi: 45, dur: 1.2, type: 'triangle', gain: 0.25 });
    tone({ midi: 81, start: 0.48, dur: 0.9, type: 'sine', gain: 0.12 });
  },
  // "Final answer": a low heartbeat.
  finalAnswer: () => {
    [0, 0.22, 0.9, 1.12].forEach((s) => tone({ freq: 55, start: s, dur: 0.18, type: 'sine', gain: 0.45 }));
    tone({ freq: 220, start: 0, dur: 1.8, type: 'triangle', gain: 0.04 });
  },
  correct: () => {
    [72, 76, 79].forEach((m) => tone({ midi: m, dur: 1.0, type: 'triangle', gain: 0.14 }));
    tone({ midi: 84, start: 0.15, dur: 1.2, type: 'sine', gain: 0.16 });
  },
  wrong: () => {
    tone({ freq: 196, dur: 0.5, type: 'sawtooth', gain: 0.12, slideTo: 150 });
    tone({ freq: 147, start: 0.45, dur: 1.1, type: 'sawtooth', gain: 0.12, slideTo: 98 });
  },
  million: () => {
    const notes = [[60, 0], [64, 0.15], [67, 0.3], [72, 0.45], [67, 0.75], [72, 0.9], [76, 1.05], [79, 1.2], [84, 1.5]];
    notes.forEach(([m, s], i) => {
      const d = i === notes.length - 1 ? 1.6 : 0.2;
      tone({ midi: m, start: s, dur: d, type: 'square', gain: 0.08 });
      tone({ midi: m - 12, start: s, dur: d, type: 'triangle', gain: 0.15 });
    });
  },
  walkAway: () => {
    [67, 64, 60].forEach((m, i) => tone({ midi: m, start: i * 0.25, dur: 0.6, type: 'triangle', gain: 0.14 }));
  },
  lifeline: () => {
    tone({ freq: 300, dur: 0.45, type: 'sine', gain: 0.15, slideTo: 1200 });
    tone({ freq: 1200, start: 0.4, dur: 0.4, type: 'triangle', gain: 0.08 });
  },
  fastestFinger: () => {
    [64, 67, 71, 76].forEach((m, i) => tone({ midi: m, start: i * 0.08, dur: 0.2, type: 'square', gain: 0.07 }));
  },
  fastestFingerWin: () => {
    [72, 76, 79, 84].forEach((m, i) => tone({ midi: m, start: i * 0.1, dur: 0.4, type: 'triangle', gain: 0.15 }));
  },
  phoneClock: () => tone({ freq: 1500, dur: 0.05, type: 'square', gain: 0.05 }),
};

export function playMil(name) {
  if (isMuted()) return;
  const url = config.sounds?.[name];
  if (url) {
    new Audio(url).play().catch(() => synth[name]?.());
    return;
  }
  synth[name]?.();
}

// Looping music from a file. Returns a stop function. Does nothing without a file.
// Browsers block music until the first click or keypress, so it may start then.
export function loopMil(name) {
  const url = config.sounds?.[name] || (name === 'thinkHard' ? config.sounds?.think : '');
  if (!url || isMuted()) return () => {};
  const audio = new Audio(url);
  audio.loop = true;
  let stopped = false;
  const events = ['pointerdown', 'keydown'];
  const retry = () => !stopped && audio.play().then(detach, () => {});
  const detach = () => events.forEach((e) => window.removeEventListener(e, retry));
  audio.play().catch(() => !stopped && events.forEach((e) => window.addEventListener(e, retry)));
  return () => {
    stopped = true;
    detach();
    audio.pause();
  };
}
