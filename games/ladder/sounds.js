// Word Ladder sounds. Every sound has a built-in (synthesized) version, so the game works with no
// files. To use your own, put the mp3 in public/sounds/ladder/ and add it to
// games/ladder/config.json -> "sounds":
//   "/sounds/ladder/pass.mp3"            one file
//   "/sounds/ladder/pass.mp3#t=1.5,2.2"  just that part of it (START,END in seconds)
//   ["…1.mp3", "…2.mp3"]                 a list. Songs play one after the other. "step" climbs its list, one
//                                        file for each step up the ladder (then it stays on the last one), and
//                                        "star" has one for each star. Any other list takes turns.
// config.json -> "musicVolume" sets how loud any of them is: 0 to 1 (1 if it isn't there).
//
// Sounds: roundStart (two new words), count (each of 3, 2, 1), go (the ladder starts), step (a good step),
//         oneAway (just one letter to go), wrong (not a word, more than one letter...), pass, hint, back (a step
//         taken back), tick (each second of the last 10), timeUp (a turn or a race runs out), overtime (it
//         begins), roundWin (somebody lands on the last word), noWinner (a ladder nobody finished), star (solo:
//         each star of a finished ladder)
// Music (files only, silent without one):
//         intro (the setup and how-to-play screens, once), think (while a ladder is being played; the next ladder
//         carries on where it left off), raceMusic and overtimeMusic (instead of "think" in a race and in
//         overtime), winner (the end of the game)
// The winner screen always plays the shared crowd cheer and fireworks (shared/config.json) too. "musicVolume"
// has a "cheer" and a "fireworks" for those, so they don't drown out the winner song.
import { getCtx, isMuted, onMute, tone } from '../../shared/sounds.js';
import config from './config.json';

// Each good step sounds a little higher than the last, like climbing a ladder.
const SCALE = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84];
const synth = {
  roundStart: () => [60, 64, 67, 72].forEach((m, i) => tone({ midi: m, start: i * 0.09, dur: 0.3, type: 'triangle', gain: 0.15 })),
  count: () => tone({ midi: 67, dur: 0.15, type: 'triangle', gain: 0.17 }),
  go: () => [72, 76, 79].forEach((m) => tone({ midi: m, dur: 0.5, type: 'triangle', gain: 0.1 })),
  step: (n = 1) => {
    const m = SCALE[Math.min(SCALE.length - 1, Math.max(0, n - 1))];
    tone({ midi: m, dur: 0.1, type: 'triangle', gain: 0.2 });
    tone({ midi: m + 7, start: 0.08, dur: 0.22, type: 'triangle', gain: 0.16 });
  },
  oneAway: () => [71, 74, 77, 79].forEach((m, i) => tone({ midi: m, start: i * 0.13, dur: 0.3, type: 'sine', gain: 0.1 })),
  wrong: () => tone({ freq: 190, dur: 0.3, type: 'sawtooth', gain: 0.08, slideTo: 120 }),
  pass: () => tone({ freq: 520, dur: 0.25, type: 'sine', gain: 0.13, slideTo: 330 }),
  hint: () => [79, 84].forEach((m, i) => tone({ midi: m, start: i * 0.12, dur: 0.22, type: 'sine', gain: 0.14 })),
  back: () => tone({ freq: 440, dur: 0.16, type: 'triangle', gain: 0.13, slideTo: 290 }),
  tick: () => tone({ freq: 1300, dur: 0.04, type: 'square', gain: 0.04 }),
  timeUp: () => {
    tone({ freq: 440, dur: 0.22, type: 'square', gain: 0.07 });
    tone({ freq: 330, start: 0.24, dur: 0.4, type: 'square', gain: 0.07 });
  },
  overtime: () => [0, 0.2, 0.4].forEach((start) => tone({ freq: 880, start, dur: 0.6, type: 'triangle', gain: 0.13 })),
  roundWin: () => {
    [67, 72, 76, 79, 84].forEach((m, i) => tone({ midi: m, start: i * 0.09, dur: 0.4, type: 'triangle', gain: 0.16 }));
    tone({ midi: 91, start: 0.45, dur: 0.8, type: 'sine', gain: 0.1 });
  },
  noWinner: () => [67, 64, 60].forEach((m, i) => tone({ midi: m, start: i * 0.22, dur: 0.4, type: 'triangle', gain: 0.13 })),
  star: (n = 1) => tone({ midi: [84, 88, 91][Math.min(3, n) - 1], dur: 0.6, type: 'sine', gain: 0.14 }),
};

const MUSIC = new Set(['intro', 'think', 'raceMusic', 'overtimeMusic', 'winner']);
// Little sounds that play over whatever is on. The others cut each other off.
const OVER = new Set(['count', 'go', 'step', 'wrong', 'pass', 'hint', 'back', 'tick', 'overtime', 'star']);
// Lists with a file for each step or star.
const NUMBERED = new Set(['step', 'star']);

const filesFor = (name) => [config.sounds?.[name]].flat().filter(Boolean);
export const volumeOf = (name) => Math.min(1, Math.max(0, config.musicVolume?.[name] ?? 1));

const turns = {};
function pickFile(name, n = 1) {
  const list = filesFor(name);
  if (NUMBERED.has(name)) return list[Math.min(list.length, Math.max(1, n)) - 1];
  turns[name] = (turns[name] ?? -1) + 1;
  return list[turns[name] % list.length];
}

// "/file.mp3#t=1.5,2.25" → { url: '/file.mp3', start: 1.5, end: 2.25 }; no #t → the whole file.
export function parseSound(spec) {
  const [url, frag = ''] = String(spec).split('#');
  const m = /(?:^|&)t=([\d.]*)(?:,([\d.]+))?/.exec(frag);
  const start = m && m[1] ? Number(m[1]) : 0;
  const end = m && m[2] ? Number(m[2]) : null;
  return { url, start, end: end != null && end > start ? end : null };
}

// ---------------------------------------------------------------- sounds

// The short sounds are fetched when the game opens, so a step is heard the moment it's played. It also lets
// phones play the ones that come by themselves (3, 2, 1 and the ticks), which they block in an <audio>.
// Anything that isn't ready yet, or is too long for this, plays from an <audio> all the same.
const clips = new Map();
const LONGEST = 500000; // bytes: about half a minute
export async function loadLadder() {
  if (!window.OfflineAudioContext) return;
  // An iPhone on silent only lets an <audio> be heard, unless the page says that it plays sound on purpose (iOS 17).
  if (navigator.audioSession) navigator.audioSession.type = 'playback';
  const decoder = new window.OfflineAudioContext(2, 1, 44100);
  const urls = new Set(Object.keys(config.sounds ?? {}).filter((name) => !MUSIC.has(name)).flatMap((name) => filesFor(name).map((s) => parseSound(s).url)));
  await Promise.all(
    [...urls].map(async (url) => {
      try {
        const res = await fetch(url);
        const data = res.ok ? await res.arrayBuffer() : null;
        if (data && data.byteLength < LONGEST) clips.set(url, await decoder.decodeAudioData(data));
      } catch {
        /* the <audio> has another go at it */
      }
    })
  );
}

function playClip(clip, { start, end }, volume) {
  const ctx = getCtx();
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  source.buffer = clip;
  gain.gain.value = volume;
  source.connect(gain).connect(ctx.destination);
  const asked = performance.now();
  let on = false;
  let stopped = false;
  const begin = () => {
    // Until somebody clicks, a page can't make a sound. Don't save them all up for that first click.
    if (stopped || performance.now() - asked > 500) return;
    on = true;
    source.start(0, start, Math.max(0, (end ?? clip.duration) - start));
  };
  if (ctx.state === 'running') begin();
  else ctx.resume().then(begin, () => {});
  return {
    pause() {
      stopped = true;
      if (!on) return;
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
      source.stop(ctx.currentTime + 0.1);
    },
  };
}

function playAudio({ url, start, end }, volume, fallback) {
  const audio = new Audio(url);
  audio.volume = volume;
  if (start) {
    const seek = () => (audio.currentTime = start);
    if (audio.readyState >= 1) seek();
    else audio.addEventListener('loadedmetadata', seek, { once: true });
  }
  if (end != null) {
    let timer = null;
    audio.addEventListener('playing', () => {
      clearTimeout(timer);
      timer = setTimeout(() => audio.pause(), Math.max(0, (end - audio.currentTime) * 1000));
    });
    audio.addEventListener('pause', () => clearTimeout(timer));
  }
  let stopped = false;
  audio.play().catch(() => !stopped && fallback());
  return {
    pause() {
      stopped = true;
      audio.pause();
    },
  };
}

let current = null;
let waiting = [];
// n: for step, how many steps up the ladder it is; for star, which star. wait: play it that many ms from now.
export function playLadder(name, n, wait = 0) {
  if (wait) return void waiting.push(setTimeout(() => playLadder(name, n), wait));
  if (isMuted()) return;
  const file = pickFile(name, n);
  if (!file) return void synth[name]?.(n);
  const part = parseSound(file);
  const clip = clips.get(part.url);
  const sound = clip ? playClip(clip, part, volumeOf(name)) : playAudio(part, volumeOf(name), () => synth[name]?.(n));
  if (OVER.has(name)) return;
  current?.pause();
  current = sound;
}

// Stops the last long sound (e.g. the round-win music when the next ladder starts) and any still to come.
export function stopLadder() {
  waiting.forEach(clearTimeout);
  waiting = [];
  current?.pause();
  current = null;
}
// The winner song goes on for minutes: turning the sound off has to stop it.
onMute((muted) => muted && stopLadder());

// ---------------------------------------------------------------- music

// Which music to play: "think" when there's nothing special for a race or overtime.
export const songFor = (name) => (filesFor(name).length ? name : 'think');

// One player for all the music. Phones only let music start from a tap, but a player that has been
// started that way may go on to the next song by itself.
let player = null;
const places = {}; // where each one was when it stopped: { i: which file, at: seconds into it }

// Music from files, over and over (or once). It carries on from where it was stopped. Returns a stop function.
// Does nothing without a file.
export function loopLadder(name, { once = false } = {}) {
  const list = filesFor(name).map(parseSound);
  if (!list.length || isMuted()) return () => {};
  const audio = (player ??= new Audio());
  let { i, at } = places[name] ?? { i: 0, at: null };
  let stopped = false;
  let timer = null;
  // Browsers block sound until somebody clicks or types: try again then.
  const events = ['pointerdown', 'keydown'];
  const detach = () => events.forEach((e) => window.removeEventListener(e, retry));
  const retry = () => !stopped && audio.play().then(detach, () => {});

  const play = () => {
    const { url, start, end } = list[i];
    const from = at ?? start;
    at = from;
    audio.src = url;
    audio.volume = volumeOf(name);
    audio.loop = !once && list.length === 1 && !start && end == null; // the smoothest way around
    audio.onloadedmetadata = () => {
      if (from) audio.currentTime = from;
    };
    audio.onplaying = () => {
      clearTimeout(timer);
      if (end != null) timer = setTimeout(next, Math.max(0, (end - audio.currentTime) * 1000));
    };
    audio.onended = next;
    detach();
    audio.play().catch(() => !stopped && events.forEach((e) => window.addEventListener(e, retry)));
  };
  const next = () => {
    clearTimeout(timer);
    if (stopped) return;
    if (once && i === list.length - 1) return audio.pause();
    i = (i + 1) % list.length;
    at = null;
    play();
  };
  play();

  return () => {
    stopped = true;
    clearTimeout(timer);
    detach();
    places[name] = { i, at: audio.readyState ? audio.currentTime : at };
    audio.pause();
  };
}

// A new ladder: its music starts from the top, except "think", which carries on.
export function rewindLadder() {
  Object.keys(places).forEach((name) => name !== 'think' && delete places[name]);
}
