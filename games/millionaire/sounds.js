// Millionaire sounds. Every sound has a built-in (synthesized) version, so the game
// works with no files. To use your own, put the mp3 in public/sounds/millionaire/ and add it to
// games/millionaire/config.json -> "sounds", e.g. "correct": "/sounds/millionaire/millionaire-correct.mp3"
//
// One-shot sounds: letsPlay, finalAnswer, correct, wrong, million, walkAway, fifty (50:50), askAudience,
//                  fastestFinger (Fastest Finger starts; file only), fastestFingerWin, winner (end-of-game winner screen), phoneAFriend (file only:
//                  plays while the Phone a Friend clock runs), phoneClock (ticks in the last 10 seconds
//                  when there's no phoneAFriend file)
// Music that loops (files only, silent without one): intro (setup and between players),
//                  think (while a question is up), thinkHard (questions 11 and up; falls back to think),
//                  thinkMillion (the last question, for the million; falls back to thinkHard),
//                  fastestFingerMusic (while players answer Fastest Finger)
//
// Only one sound file plays at a time: a new one cuts off the last one (so the "final answer"
// bed stops at the reveal), and looping music waits until it has finished.
import { isMuted, onMute, playFile, tone } from '../../shared/sounds.js';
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
  // 50:50: two answers zap away.
  fifty: () => {
    tone({ freq: 900, dur: 0.18, type: 'square', gain: 0.08, slideTo: 200 });
    tone({ freq: 900, start: 0.22, dur: 0.18, type: 'square', gain: 0.08, slideTo: 200 });
    tone({ midi: 64, start: 0.45, dur: 0.5, type: 'triangle', gain: 0.14 });
  },
  // Ask the Audience: a hopeful rising chord while the votes come in.
  askAudience: () => {
    [55, 59, 62, 67].forEach((m, i) => tone({ midi: m, start: i * 0.15, dur: 1.2 - i * 0.15, type: 'triangle', gain: 0.1 }));
    tone({ midi: 74, start: 0.6, dur: 0.8, type: 'sine', gain: 0.1 });
  },
  // Phone a Friend without a file: a phone-ring trill.
  phoneAFriend: () => {
    [0, 0.5].forEach((s) => {
      for (let i = 0; i < 8; i++) tone({ freq: i % 2 ? 1300 : 1050, start: s + i * 0.04, dur: 0.04, type: 'square', gain: 0.05 });
    });
  },
  fastestFinger: () => {
    [64, 67, 71, 76].forEach((m, i) => tone({ midi: m, start: i * 0.08, dur: 0.2, type: 'square', gain: 0.07 }));
  },
  fastestFingerWin: () => {
    [72, 76, 79, 84].forEach((m, i) => tone({ midi: m, start: i * 0.1, dur: 0.4, type: 'triangle', gain: 0.15 }));
  },
  phoneClock: () => tone({ freq: 1500, dur: 0.05, type: 'square', gain: 0.05 }),
};

export const hasMilFile = (name) => Boolean(config.sounds?.[name]);

// These start over when they end: they go on until the reveal, the votes are in, or the call is over.
const LASTING = new Set(['finalAnswer', 'askAudience', 'phoneAFriend']);

// The one-shot sound file playing right now, and music waiting for it to finish.
let current = null; // { name, audio }
const waiting = new Set();
function finished(entry) {
  if (current !== entry) return;
  current = null;
  [...waiting].forEach((start) => start());
}

export function playMil(name) {
  if (isMuted()) return;
  const url = config.sounds?.[name];
  // Little ticks play over whatever is on; everything else replaces it.
  if (name !== 'phoneClock') stopMil();
  if (!url) {
    synth[name]?.();
    return;
  }
  const audio = playFile(url, LASTING.has(name));
  const entry = { name, audio };
  current = entry;
  audio.addEventListener('ended', () => finished(entry));
  audio.addEventListener('error', () => finished(entry));
  audio.play().catch(() => {
    finished(entry);
    synth[name]?.();
  });
}

// Stop the one-shot file that's playing (only if it's `name`, when given).
export function stopMil(name) {
  if (!current || (name && current.name !== name)) return;
  const entry = current;
  entry.audio.pause();
  finished(entry);
}
onMute((muted) => muted && stopMil());

// Looping music from a file. Returns a stop function. Does nothing without a file.
// Waits for a one-shot file that's still playing. Browsers block music until the
// first click or keypress, so it may start then.
export function loopMil(name) {
  const s = config.sounds ?? {};
  const fallbacks = { thinkMillion: ['thinkHard', 'think'], thinkHard: ['think'] };
  const url = [name, ...(fallbacks[name] ?? [])].map((n) => s[n]).find(Boolean);
  if (!url || isMuted()) return () => {};
  let stopped = false;
  let audio = null;
  const events = ['pointerdown', 'keydown'];
  const retry = () => !stopped && audio?.play().then(detach, () => {});
  const detach = () => events.forEach((e) => window.removeEventListener(e, retry));
  const start = () => {
    waiting.delete(start);
    if (stopped || audio || isMuted()) return;
    audio = playFile(url, true);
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
