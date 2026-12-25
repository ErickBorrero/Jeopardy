// Wallflowers sounds. Every sound has a built-in (synthesized) version, so the game works with no
// files. To use your own, put the mp3 in public/sounds/wallflowers/ and add it to
// games/wallflowers/config.json -> "sounds", e.g. "whistle": "/sounds/wallflowers/whistle.mp3"
// One file can hold several sounds: add #t=START,END (in seconds) to play just that part.
// Music (intro, hide, hunt, reveal, winner) can have a list of songs, which take turns: ["…1.mp3", "…2.mp3"].
// The README lists every slot and when it plays.
import { getCtx, isMuted, tone } from '../../shared/sounds.js';
import config from './config.json';

const run = (notes, step, opts) => notes.forEach((m, i) => tone({ midi: m, start: i * step, dur: step * 1.8, type: 'triangle', gain: 0.14, ...opts }));

// A two-note whistle; everybody's is a little higher or lower. pan: -1 left to 1 right.
function whistle({ volume = 1, pan = 0, voice = 0 } = {}) {
  const c = getCtx();
  const out = c.createGain();
  out.gain.value = Math.max(0.02, volume);
  let end = out;
  if (c.createStereoPanner) {
    end = c.createStereoPanner();
    end.pan.value = Math.max(-1, Math.min(1, pan));
    out.connect(end);
  }
  end.connect(c.destination);
  const base = 1250 * 2 ** (((voice * 5) % 12) / 24);
  tone({ freq: base, dur: 0.22, gain: 0.3, slideTo: base * 1.35, dest: out });
  tone({ freq: base * 1.5, start: 0.24, dur: 0.38, gain: 0.3, slideTo: base * 1.05, dest: out });
}
function hiss() {
  const c = getCtx();
  const len = 0.28;
  const buf = c.createBuffer(1, c.sampleRate * len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 1.5;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = 2600;
  const g = c.createGain();
  g.gain.value = 0.22;
  src.connect(f).connect(g).connect(c.destination);
  src.start();
}
const synth = {
  count: () => tone({ freq: 520, dur: 0.16, type: 'square', gain: 0.08 }),
  go: () => run([67, 72, 79], 0.11, { gain: 0.16 }),
  ready: () => run([76, 83], 0.09),
  whistle,
  spray: hiss,
  found: () => {
    tone({ freq: 700, dur: 0.35, type: 'sine', gain: 0.18, slideTo: 170 });
    run([72, 76, 79, 84], 0.07, { gain: 0.1 });
  },
  hurry: () => run([79, 76, 79, 76, 79], 0.12, { type: 'square', gain: 0.07 }),
  tick: () => tone({ freq: 2100, dur: 0.05, type: 'square', gain: 0.12 }), // over the hunt songs
  hidersWin: () => run([60, 64, 67, 72, 71, 72], 0.14),
  seekersWin: () => run([72, 67, 72, 76, 79], 0.13, { type: 'square', gain: 0.08 }),
  pick: () => tone({ midi: 88, dur: 0.08, type: 'sine', gain: 0.1 }),
};

// "/file.mp3#t=1.5,2.25" → { url: '/file.mp3', start: 1.5, end: 2.25 }; no #t → the whole file.
function parseSound(spec) {
  const [url, frag = ''] = String(spec).split('#');
  const m = /(?:^|&)t=([\d.]*)(?:,([\d.]+))?/.exec(frag);
  const start = m && m[1] ? Number(m[1]) : 0;
  const end = m && m[2] ? Number(m[2]) : null;
  return { url, start, end: end != null && end > start ? end : null };
}

// opt (whistle only): { volume, pan, voice }
export function play(name, opt = {}) {
  if (isMuted()) return;
  if (name === 'whistle') dip();
  const spec = config.sounds?.[name];
  if (!spec) {
    try {
      synth[name]?.(opt);
    } catch {
      /* no sound on this device */
    }
    return;
  }
  const { url, start, end } = parseSound(spec);
  const audio = new Audio(url);
  if (start) audio.addEventListener('loadedmetadata', () => (audio.currentTime = start), { once: true });
  if (end != null) audio.addEventListener('playing', () => setTimeout(() => audio.pause(), Math.max(0, (end - audio.currentTime) * 1000)));
  audio.volume = Math.max(0, Math.min(1, opt.volume ?? 1));
  if (opt.pan != null) {
    try {
      const c = getCtx();
      const p = c.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, opt.pan));
      c.createMediaElementSource(audio).connect(p).connect(c.destination);
    } catch {
      /* plays without a side */
    }
  }
  audio.play().catch(() => synth[name]?.(opt));
}

// Phones may only make noise after a tap: call this from one.
export const wakeSound = () => {
  try {
    getCtx();
  } catch {
    /* no sound on this device */
  }
};

// ---------------------------------------------------------------- music

export const volumeOf = (name) => Math.min(1, Math.max(0, config.musicVolume?.[name] ?? 1));

// One player for all the music. Phones only let music start from a tap, but a player that has been started that way may
// go on to the next song by itself.
let player = null;
let on = {}; // what to do when the player says that something happened
function getPlayer() {
  if (!player) {
    player = new Audio();
    ['loadedmetadata', 'timeupdate', 'ended'].forEach((e) => player.addEventListener(e, () => on[e]?.()));
  }
  return player;
}

let song = null; // the last one that was on. at: how far in it was stopped (null: play it from the top)
const upNext = {}; // for each slot, which song of its list is next

// Music from files, over and over (or once). Returns a stop function. Does nothing without a file.
// when: which round it's for. Every round starts with the next song of the list, from the top. Asked again for the same
// round, because the sound was off for a bit or the phone was put away, it carries on where it was.
// wait: how many ms to hold back a new song, so the sound that starts a round isn't played over.
export function loop(name, when = '', { wait = 0, once = false } = {}) {
  const list = [config.sounds?.[name]].flat().filter(Boolean).map(parseSound);
  if (!list.length || isMuted()) return () => {};
  const again = song?.name === name && song.when === when;
  if (!again) song = { name, when, i: (upNext[name] ?? 0) % list.length, at: null, over: false };
  const mine = song;
  if (mine.over) return () => {};

  const audio = getPlayer();
  let begun = false;
  let stopped = false;
  // Browsers block sound until somebody clicks, taps or types: try again then.
  const events = ['pointerdown', 'touchend', 'keydown'];
  const detach = () => events.forEach((e) => window.removeEventListener(e, retry));
  const retry = () => !stopped && audio.play().then(detach, () => {});
  const start = () => {
    begun = true;
    detach();
    audio.play().catch(() => !stopped && events.forEach((e) => window.addEventListener(e, retry)));
  };
  const load = () => {
    const { url, start: from, end } = list[mine.i];
    upNext[name] = mine.i + 1;
    audio.src = url;
    audio.loop = !once && list.length === 1 && !from && end == null; // the smoothest way around
    setVolume();
    start();
  };
  const finished = () => {
    mine.at = null;
    if (once) {
      mine.over = true;
      audio.pause();
    } else if (list.length === 1) {
      audio.currentTime = list[0].start;
      start();
    } else {
      mine.i = (mine.i + 1) % list.length;
      load();
    }
  };
  on = {
    loadedmetadata: () => {
      const from = mine.at ?? list[mine.i].start;
      if (from) audio.currentTime = from;
    },
    timeupdate: () => begun && list[mine.i].end != null && audio.currentTime >= list[mine.i].end && finished(),
    ended: () => begun && finished(),
  };
  const timer = wait && !again ? setTimeout(load, wait) : load();
  return () => {
    stopped = true;
    clearTimeout(timer);
    detach();
    on = {};
    if (begun && audio.readyState) mine.at = audio.currentTime;
    audio.pause();
  };
}

// When somebody whistles, the music steps back for a moment. (Not on an iPhone: there a page can't change the volume.)
let level = 1;
let fading = null;
let whistled = null;
const setVolume = () => player && song && (player.volume = volumeOf(song.name) * level);
function fade(to, steps) {
  clearInterval(fading);
  const step = (to - level) / steps;
  fading = setInterval(() => {
    level = Math.abs(to - level) <= Math.abs(step) * 1.01 ? to : level + step;
    setVolume();
    if (level === to) clearInterval(fading);
  }, 40);
}
function dip() {
  if (!player || player.paused) return;
  fade(0.3, 3);
  clearTimeout(whistled);
  whistled = setTimeout(() => fade(1, 10), 800);
}
