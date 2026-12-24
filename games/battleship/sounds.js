// Battleship sounds. Every sound has a built-in (synthesized) version, so the game works with no
// files. To use your own, put the mp3 in public/sounds/battleship/ and add it to
// games/battleship/config.json -> "sounds", e.g. "explosion": "/sounds/battleship/explosion.mp3"
// One file can hold several sounds: add #t=START,END (in seconds) to play just that part.
//
// One-shot sounds: fleetReady (a side has hidden its ships), battleStations (everyone is ready: the
//                  battle starts), turn (somebody else's turn to fire), launch (a missile takes off),
//                  bomb (a big bomb takes off), torpedo (one is on its way), radar (a scan), splash
//                  (a miss), explosion (a hit), sunk (a ship goes down), fleetLost (someone's last
//                  ship), scorched (Scorched Earth is on its way), refresh (specials come back after a
//                  fleet went down), tick (each of the last 5 seconds), timeUp, winner (the end of the game)
// Music (files only, silent without one): intro (the setup and how-to-play screens, once), placeMusic
//                  (loops while everyone hides their ships), battle (loops during the battle).
//                  If intro and placeMusic are the same file, it plays on from one screen to the next.
//                  config.json -> "musicVolume" sets how loud each is: 0 to 1
// winner: files only. The winner screen always plays the shared crowd cheer (shared/config.json
// "fanfare"); a "winner" song plays along with it.
import { getCtx, isMuted, tone } from '../../shared/sounds.js';
import config from './config.json';

let hiss = null;
// Filtered noise: the rumble of an explosion, the rush of a missile, the spray of a splash.
function noise({ start = 0, dur = 1, from = 800, to = 100, gain = 0.4, type = 'lowpass', attack = 0.01, q = 0.7 }) {
  const c = getCtx();
  if (!hiss) {
    hiss = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = c.currentTime + start;
  const src = c.createBufferSource();
  const f = c.createBiquadFilter();
  const g = c.createGain();
  src.buffer = hiss;
  src.loop = true;
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(t, Math.random());
  src.stop(t + dur + 0.05);
}

const synth = {
  fleetReady: () => [67, 72].forEach((m, i) => tone({ midi: m, start: i * 0.12, dur: 0.25, type: 'triangle', gain: 0.15 })),
  battleStations: () => {
    // The ship's alarm: three rising whoops.
    for (let i = 0; i < 3; i++) tone({ freq: 380, start: i * 0.42, dur: 0.38, type: 'sawtooth', gain: 0.07, slideTo: 860 });
  },
  turn: () => tone({ freq: 1150, dur: 0.7, type: 'sine', gain: 0.1, slideTo: 1120 }),
  launch: () => {
    noise({ dur: 1.7, from: 500, to: 2600, gain: 0.2, type: 'bandpass', attack: 0.12 });
    tone({ freq: 90, dur: 0.8, type: 'sawtooth', gain: 0.07, slideTo: 210 });
  },
  bomb: () => {
    noise({ dur: 1.9, from: 260, to: 1500, gain: 0.3, type: 'bandpass', attack: 0.15 });
    tone({ freq: 1500, start: 0.7, dur: 1.2, type: 'sine', gain: 0.07, slideTo: 420 });
  },
  torpedo: () => {
    noise({ dur: 1.9, from: 420, to: 300, gain: 0.22, attack: 0.3 });
    for (let i = 0; i < 9; i++) tone({ freq: 95 + (i % 2) * 22, start: i * 0.19, dur: 0.13, type: 'triangle', gain: 0.12 });
  },
  radar: () => [0, 0.75, 1.5].forEach((s, i) => tone({ freq: 1320, start: s, dur: 0.65, type: 'sine', gain: 0.12 / (i + 1), slideTo: 1290 })),
  splash: () => {
    noise({ dur: 0.9, from: 1900, to: 420, gain: 0.26, type: 'bandpass', attack: 0.03 });
    noise({ start: 0.25, dur: 0.9, from: 3200, to: 1200, gain: 0.07, type: 'highpass', attack: 0.1 });
  },
  explosion: () => {
    noise({ dur: 1.9, from: 1500, to: 55, gain: 0.75 });
    tone({ freq: 120, dur: 0.9, type: 'sine', gain: 0.4, slideTo: 32 });
    noise({ start: 0.12, dur: 0.8, from: 3000, to: 500, gain: 0.1, type: 'bandpass' });
  },
  sunk: () => {
    [0, 0.28, 0.5, 0.8].forEach((s, i) => noise({ start: s, dur: 1.5, from: 1200 - i * 180, to: 45, gain: 0.55 }));
    tone({ freq: 95, start: 0.1, dur: 1.5, type: 'sine', gain: 0.35, slideTo: 28 });
    // Metal groaning on the way down
    tone({ freq: 210, start: 1.1, dur: 1.9, type: 'sawtooth', gain: 0.045, slideTo: 62 });
    noise({ start: 1.6, dur: 2.2, from: 700, to: 180, gain: 0.12, attack: 0.5 });
  },
  fleetLost: () => [64, 60, 57, 52].forEach((m, i) => tone({ midi: m, start: i * 0.3, dur: 0.55, type: 'triangle', gain: 0.16 })),
  scorched: () => {
    noise({ dur: 2.2, from: 200, to: 1900, gain: 0.34, type: 'bandpass', attack: 0.3 });
    for (let i = 0; i < 4; i++) tone({ freq: 1700 - i * 130, start: i * 0.28, dur: 1.1, type: 'sine', gain: 0.05, slideTo: 380 });
  },
  refresh: () => [64, 69, 73, 76].forEach((m, i) => tone({ midi: m, start: i * 0.09, dur: 0.28, type: 'triangle', gain: 0.14 })),
  tick: () => tone({ freq: 1300, dur: 0.04, type: 'square', gain: 0.04 }),
  timeUp: () => {
    tone({ freq: 440, dur: 0.22, type: 'square', gain: 0.07 });
    tone({ freq: 330, start: 0.24, dur: 0.4, type: 'square', gain: 0.07 });
  },
};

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

// Battle sounds play over each other, like in a battle.
export function playShip(name, delay = 0) {
  if (delay > 0) return void setTimeout(() => playShip(name), delay);
  if (isMuted()) return;
  const url = config.sounds?.[name];
  if (!url) return void synth[name]?.();
  makeAudio(url).play().catch(() => synth[name]?.());
}

export const sameSong = (a, b) => Boolean(config.sounds?.[a]) && config.sounds[a] === config.sounds?.[b];

// Music from a file, on a loop (or once). Returns a stop function. Does nothing without a file.
export function loopShip(name, { once = false } = {}) {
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
