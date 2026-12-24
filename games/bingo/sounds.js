// Bingo sounds and the caller's voice. Every sound has a built-in (synthesized) version, so the game
// works with no files. To use your own, put the mp3 in public/sounds/bingo/ and add it to
// games/bingo/config.json -> "sounds", e.g. "bingo": "/sounds/bingo/bingo.mp3"
// One file can hold several sounds: add #t=START,END (in seconds) to play just that part.
//
// One-shot sounds: start (the game begins), call (a new ball), bingo (someone got it),
//                  notYet (a printed card that isn't a bingo), winner (the end of the game)
// Music (files only, silent without one): music (one track that never stops: it starts on the setup
//                  screen and loops through every round). Or, with no "music", two separate ones:
//                  intro (the start screens, once) and think (loops while playing). config.json -> "musicVolume" sets how loud each is: 0 to 1
// winner: files only. It plays along with the cheer.
// cheer: the crowd on the winner screen, files only. With one, Bingo stays calm: it plays instead of the
//                  shared crowd cheer, and the fireworks make no noise. Without one, Bingo gets the shared
//                  cheer (shared/config.json "fanfare") and the firework pops, like the other games.
// Any one-shot sound can be a list of files: they take turns, so a sound that comes up a lot (call)
// isn't the same every time. "musicVolume" works for one-shot sounds too (1 without a number).
import { isMuted, tone } from '../../shared/sounds.js';
import { config } from './content.js';

const synth = {
  start: () => [60, 64, 67, 72].forEach((m, i) => tone({ midi: m, start: i * 0.1, dur: 0.25, type: 'triangle', gain: 0.15 })),
  call: () => {
    // Balls rattling, then one pops out.
    for (let i = 0; i < 5; i++) tone({ freq: 500 + Math.random() * 500, start: i * 0.06, dur: 0.04, type: 'triangle', gain: 0.08 });
    tone({ freq: 320, start: 0.33, dur: 0.16, type: 'sine', gain: 0.2, slideTo: 880 });
  },
  bingo: () => {
    const notes = [[67, 0], [72, 0.12], [76, 0.24], [79, 0.36], [76, 0.5], [79, 0.62], [84, 0.76]];
    notes.forEach(([m, s], i) => {
      const dur = i === notes.length - 1 ? 1.2 : 0.2;
      tone({ midi: m, start: s, dur, type: 'square', gain: 0.07 });
      tone({ midi: m - 12, start: s, dur, type: 'triangle', gain: 0.12 });
    });
  },
  notYet: () => {
    tone({ freq: 300, dur: 0.25, type: 'triangle', gain: 0.15, slideTo: 220 });
    tone({ freq: 220, start: 0.25, dur: 0.4, type: 'triangle', gain: 0.15, slideTo: 150 });
  },
};

// "/file.mp3#t=1.5,2.25" → { url, start: 1.5, end: 2.25 }; no #t → the whole file.
function parseSound(spec) {
  const [url, frag = ''] = String(spec).split('#');
  const m = /(?:^|&)t=([\d.]*)(?:,([\d.]+))?/.exec(frag);
  const start = m && m[1] ? Number(m[1]) : 0;
  const end = m && m[2] ? Number(m[2]) : null;
  return { url, start, end: end != null && end > start ? end : null };
}

const files = (name) => [config.sounds?.[name] ?? []].flat().filter(Boolean);
const volumeOf = (name) => Math.min(1, Math.max(0, config.musicVolume?.[name] ?? 1));
export const hasSound = (name) => files(name).length > 0;

const turn = {}; // which file of a list is next
let playing = []; // so a sound still ringing can be stopped
export function stopBingo() {
  playing.forEach((a) => a.pause());
  playing = [];
}
export function playBingo(name) {
  if (isMuted()) return;
  const list = files(name);
  turn[name] = ((turn[name] ?? -1) + 1) % (list.length || 1);
  const spec = list[turn[name]];
  if (!spec) return void synth[name]?.();
  const { url, start, end } = parseSound(spec);
  const audio = new Audio(url);
  if (start) audio.addEventListener('loadedmetadata', () => (audio.currentTime = start), { once: true });
  if (end != null) audio.addEventListener('playing', () => setTimeout(() => audio.pause(), Math.max(0, (end - audio.currentTime) * 1000)));
  audio.volume = volumeOf(name);
  // A new ball doesn't cut off a sound that's still ringing, and the cheer and the winner song go together.
  if (name === 'cheer') playing.push(audio);
  else if (name !== 'call') {
    stopBingo();
    playing = [audio];
  }
  audio.play().catch(() => synth[name]?.());
}

// ---- music, turned down while the caller talks
let music = null; // { audio, volume }
const duck = (on) => music && (music.audio.volume = music.volume * (on ? 0.35 : 1));

// Where "music" got to, so turning the sound off and on doesn't start it over.
let musicAt = 0;

export function loopBingo(name, { once = false } = {}) {
  const url = config.sounds?.[name];
  if (!url || isMuted()) return () => {};
  let stopped = false;
  const audio = new Audio(url);
  audio.loop = !once;
  const mine = { audio, volume: volumeOf(name) };
  audio.volume = mine.volume;
  if (name === 'music' && musicAt) audio.addEventListener('loadedmetadata', () => (audio.currentTime = musicAt), { once: true });
  music = mine;
  const events = ['pointerdown', 'keydown'];
  const detach = () => events.forEach((e) => window.removeEventListener(e, retry));
  const retry = () => !stopped && audio.play().then(detach, () => {});
  audio.play().catch(() => !stopped && events.forEach((e) => window.addEventListener(e, retry)));
  return () => {
    stopped = true;
    detach();
    audio.pause();
    if (name === 'music' && audio.currentTime) musicAt = audio.currentTime;
    if (music === mine) music = null;
  };
}

// ---- the caller's voice (the browser's own text-to-speech)
const SPEAK_KEY = 'bingo-speak';
let speak = localStorage.getItem(SPEAK_KEY) !== '0';
let pending = null;
export const isCalling = () => speak;
export function setCalling(on) {
  speak = on;
  localStorage.setItem(SPEAK_KEY, on ? '1' : '0');
  if (!on) hush();
}
export function hush() {
  clearTimeout(pending);
  window.speechSynthesis?.cancel();
  duck(false);
}
// delay: wait for the ball sound first.
export function sayCall(text, delay = 0) {
  hush();
  if (!speak || isMuted() || !window.speechSynthesis) return;
  pending = setTimeout(() => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = 0.9;
    u.onstart = () => duck(true);
    u.onend = u.onerror = () => duck(false);
    window.speechSynthesis.speak(u);
  }, delay);
}
