// Labyrinth sounds. Every sound has a built-in (synthesized) version, so the game works with no
// files. To use your own, put the mp3 in public/sounds/labyrinth/ and add it to
// games/labyrinth/config.json -> "sounds", e.g. "go": "/sounds/labyrinth/go.mp3"
// One file can hold several sounds: add #t=START,END (in seconds) to play just that part.
//
// One-shot sounds: count (3, 2, 1), go, blackout, shift (walls moving), peek (map on the TV), hint,
//                  finish (someone made it), hurry (the last-chance clock), tick (last 10 seconds),
//                  roundOver, winner
// Music (files only, silent without one): intro (setup / how to play, once), raceHedge, raceStone, raceIce,
//                  raceDesert, raceCandy, raceLava (loop during a race in that world). A world without its own
//                  song borrows the hedges' (by day) or the stone maze's (by night); race is the last resort.
//                  config.json -> "musicVolume" sets how loud each is: 0 to 1
// winner: files only. The winner screen always plays the shared crowd cheer (shared/config.json
// \"fanfare\"); a \"winner\" song plays along with it.
import { isMuted, tone } from '../../shared/sounds.js';
import config from './config.json';

const run = (notes, step, opts) => notes.forEach((m, i) => tone({ midi: m, start: i * step, dur: step * 1.8, type: 'triangle', gain: 0.14, ...opts }));
const synth = {
  count: () => tone({ freq: 440, dur: 0.18, type: 'square', gain: 0.09 }),
  go: () => tone({ freq: 880, dur: 0.6, type: 'square', gain: 0.1 }),
  blackout: () => {
    tone({ freq: 420, dur: 1.1, type: 'sawtooth', gain: 0.08, slideTo: 50 });
    tone({ freq: 60, start: 0.7, dur: 1.2, type: 'sine', gain: 0.22, slideTo: 38 });
  },
  shift: () => {
    for (let i = 0; i < 9; i++) tone({ freq: 48 + (i % 3) * 9, start: i * 0.16, dur: 0.24, type: 'sawtooth', gain: 0.12, slideTo: 36 });
  },
  peek: () => run([76, 79, 83, 88], 0.09),
  hint: () => run([84, 91], 0.1, { type: 'sine' }),
  finish: () => run([67, 72, 76, 79, 84], 0.09),
  hurry: () => run([81, 76, 81, 76, 81], 0.12, { type: 'square', gain: 0.07 }),
  tick: () => tone({ freq: 1300, dur: 0.04, type: 'square', gain: 0.04 }),
  roundOver: () => run([72, 67, 64, 72], 0.16),
};

// Little sounds that play over whatever is on.
const OVER = new Set(['tick', 'count', 'go', 'hint', 'finish', 'peek']);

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
export function playLab(name, delay = 0) {
  if (isMuted()) return;
  if (delay) {
    setTimeout(() => playLab(name), delay);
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

// The song for a race, by world.
const SONGS = { hedge: ['raceHedge'], stone: ['raceStone'], ice: ['raceIce', 'raceStone'], desert: ['raceDesert', 'raceHedge'], candy: ['raceCandy', 'raceHedge'], lava: ['raceLava', 'raceStone'] };
export const raceMusic = (style) => (SONGS[style] ?? []).find((k) => config.sounds?.[k]) ?? 'race';

// Music from a file, on a loop (or once). Returns a stop function. Does nothing without a file.
export function loopLab(name, { once = false } = {}) {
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
