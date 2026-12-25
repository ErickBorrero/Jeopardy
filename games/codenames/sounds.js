// Codenames sounds. Every sound has a built-in (synthesized) version, so the game works with no
// files. To use your own, put the mp3 in public/sounds/codenames/ and add it to
// games/codenames/config.json -> "sounds", e.g. "assassin": "/sounds/codenames/assassin.mp3"
// One file can hold several sounds: add #t=START,END (in seconds) to play just that part.
//
// One-shot sounds: deal (a new board), clue (the spymaster gave a clue), right (a team's own word),
//                  bystander (a bystander), wrong (the other team's word), assassin, turn (the other
//                  team is up), tick (each second of the last 10), timeUp (the clock ran out, for a
//                  clue or for guessing), winner, lost (co-op loss)
// Music (files only, silent without one; it starts over when it ends): intro (the setup/how-to-play screens),
//                  think (the whole round: clues and guessing).
//                  config.json -> "musicVolume" sets how loud each is: 0 to 1
// winner: files only. The winner screen always plays the shared crowd cheer (shared/config.json
// \"fanfare\"); a \"winner\" song plays along with it.
import { isMuted, playFile, tone } from '../../shared/sounds.js';
import { config } from './content.js';

const synth = {
  deal: () => {
    for (let i = 0; i < 8; i++) tone({ freq: 500 + i * 60, start: i * 0.04, dur: 0.05, type: 'triangle', gain: 0.08 });
  },
  clue: () => {
    tone({ midi: 67, dur: 0.12, type: 'square', gain: 0.07 });
    tone({ midi: 74, start: 0.12, dur: 0.12, type: 'square', gain: 0.07 });
    tone({ midi: 79, start: 0.24, dur: 0.25, type: 'square', gain: 0.07 });
  },
  right: () => [72, 76, 79, 84].forEach((m, i) => tone({ midi: m, start: i * 0.07, dur: 0.25, type: 'triangle', gain: 0.15 })),
  bystander: () => {
    tone({ midi: 64, dur: 0.18, type: 'sine', gain: 0.15 });
    tone({ midi: 60, start: 0.16, dur: 0.35, type: 'sine', gain: 0.15 });
  },
  wrong: () => {
    tone({ freq: 330, dur: 0.25, type: 'sawtooth', gain: 0.07, slideTo: 220 });
    tone({ freq: 220, start: 0.25, dur: 0.4, type: 'sawtooth', gain: 0.07, slideTo: 140 });
  },
  assassin: () => {
    tone({ freq: 90, dur: 1.4, type: 'sawtooth', gain: 0.12, slideTo: 40 });
    [55, 54, 53].forEach((m, i) => tone({ midi: m, start: 0.1 + i * 0.35, dur: 0.4, type: 'square', gain: 0.07 }));
  },
  turn: () => tone({ freq: 440, dur: 0.3, type: 'sine', gain: 0.1, slideTo: 660 }),
  tick: () => tone({ freq: 1300, dur: 0.04, type: 'square', gain: 0.04 }),
  timeUp: () => [0, 0.2, 0.4].forEach((s) => tone({ freq: 880, start: s, dur: 0.12, type: 'square', gain: 0.08 })),
  lost: () => [67, 63, 60, 55].forEach((m, i) => tone({ midi: m, start: i * 0.3, dur: 0.45, type: 'triangle', gain: 0.13 })),
};

// Little sounds that play over whatever is on.
const OVER = new Set(['tick', 'clue', 'deal', 'turn', 'timeUp']);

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
export function playCode(name, delay = 0) {
  if (isMuted()) return;
  if (delay) {
    setTimeout(() => playCode(name), delay);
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

// Music from a file, on a loop. Returns a stop function. Does nothing without a file.
export function loopCode(name) {
  const url = config.sounds?.[name];
  if (!url || isMuted()) return () => {};
  let stopped = false;
  const audio = playFile(url, true);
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
