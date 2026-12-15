// Chain Reaction sounds. Every sound has a built-in (synthesized) version, so the game works
// with no files. To use your own, put the mp3 in public/sounds/chain/ and add it to
// games/chain/config.json -> "sounds", e.g. "correct": "/sounds/chain/correct.mp3"
// One file can hold several sounds: add #t=START,END (in seconds) to play just that part,
// e.g. "correct": "/sounds/chain/sound-effects.mp3#t=0.3,0.95"
//
// One-shot sounds: roundStart (a round begins), correct, wrong, hint, finish (a team finishes its
//                  chain), timeUp (a team's clock runs out), tick (each second of the last 10),
//                  roundWin (round results), bonusWin (bonus chain solved), winner (end of the game; only
//                  used when there's no round music, because the winner screen plays the round music
//                  with the crowd cheer and fireworks)
// Music (files only, silent without one): intro (the theme song, once, on round 1's start
//                  screen), think (loops while a chain is being played)
import { isMuted, tone } from '../../shared/sounds.js';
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

// "/file.mp3#t=1.5,2.25" → { url: '/file.mp3', start: 1.5, end: 2.25 }; no #t → the whole file.
export function parseSound(spec) {
  const [url, frag = ''] = String(spec).split('#');
  const m = /(?:^|&)t=([\d.]*)(?:,([\d.]+))?/.exec(frag);
  const start = m && m[1] ? Number(m[1]) : 0;
  const end = m && m[2] ? Number(m[2]) : null;
  return { url, start, end: end != null && end > start ? end : null };
}

// A sound file (or a slice of one) ready to play. onDone runs when it ends or is cut short.
function makeAudio(spec, onDone = () => {}) {
  const { url, start, end } = parseSound(spec);
  const audio = new Audio(url);
  let timer = null;
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    onDone();
  };
  if (start) {
    const seek = () => {
      audio.currentTime = start;
    };
    if (audio.readyState >= 1) seek();
    else audio.addEventListener('loadedmetadata', seek, { once: true });
  }
  if (end != null) {
    // Stop at the end of the slice (timed from where it actually starts playing).
    audio.addEventListener('playing', () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        audio.pause();
        finish();
      }, Math.max(0, (end - audio.currentTime) * 1000));
    });
  }
  audio.addEventListener('ended', finish);
  audio.addEventListener('error', finish);
  return {
    audio,
    stop: () => {
      audio.pause();
      finish();
    },
  };
}

let current = null; // { name, audio, stop }: the one-shot sound file playing now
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
  if (OVER.has(name)) {
    const { audio } = makeAudio(url);
    audio.play().catch(() => synth[name]?.());
    return;
  }
  stopChain();
  const entry = { name };
  const sound = makeAudio(url, () => finished(entry));
  entry.audio = sound.audio;
  entry.stop = sound.stop;
  current = entry;
  sound.audio.play().catch(() => {
    finished(entry);
    synth[name]?.();
  });
}

export function stopChain(name) {
  if (!current || (name && current.name !== name)) return;
  current.stop();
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
