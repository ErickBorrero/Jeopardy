// Sound engine shared by every game: mute, synthesized tones, and the sounds more than one game
// uses (winner fanfare, fireworks pop, a phone buzzing in). The home screen's prize wheel has its two
// here as well: a tick for every slice, and where it stops. So does the join screen: a game piece lands on the shelf, and
// somebody changes its color. Each game's own sounds are in its folder's sounds.js. A file path in shared/config.json ->
// "sounds" overrides a shared sound.
import config from './config.json';

let ctx = null;
let muted = localStorage.getItem('jeopardy-muted') === '1';
const muteListeners = new Set();

export function getCtx() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export const isMuted = () => muted;
export function setMuted(value) {
  muted = value;
  localStorage.setItem('jeopardy-muted', value ? '1' : '0');
  if (muted && window.speechSynthesis) window.speechSynthesis.cancel();
  muteListeners.forEach((l) => l(muted));
}
// Hear about mute being switched on or off (e.g. to pause looping music).
export const onMute = (callback) => muteListeners.add(callback);

export const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

export function tone({ midi, freq, start = 0, dur = 0.2, type = 'sine', gain = 0.2, slideTo, dest }) {
  const c = getCtx();
  const t = c.currentTime + start;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq ?? hz(midi), t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(dest ?? c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

export const synth = {
  buzz: () => {
    tone({ midi: 81, dur: 0.12, type: 'square', gain: 0.12 });
    tone({ midi: 88, start: 0.1, dur: 0.35, type: 'square', gain: 0.12 });
  },
  pop: () => {
    tone({ freq: 160, dur: 0.35, type: 'sawtooth', gain: 0.07, slideTo: 45 });
    tone({ freq: 900, start: 0.05, dur: 0.25, type: 'triangle', gain: 0.03, slideTo: 300 });
  },
  fanfare: () => {
    const notes = [
      [60, 0, 0.18], [60, 0.2, 0.18], [60, 0.4, 0.18], [64, 0.6, 0.5],
      [67, 1.2, 0.18], [64, 1.4, 0.18], [67, 1.6, 0.18], [72, 1.8, 1.2],
    ];
    notes.forEach(([m, s, d]) => {
      tone({ midi: m, start: s, dur: d, type: 'square', gain: 0.1 });
      tone({ midi: m - 12, start: s, dur: d, type: 'triangle', gain: 0.15 });
    });
  },
  wheelTick: () => tone({ freq: 1900, dur: 0.045, type: 'triangle', gain: 0.22, slideTo: 800 }),
  joinIn: () => tone({ freq: 420, dur: 0.12, type: 'sine', gain: 0.25, slideTo: 900 }),
  pickColor: () => tone({ freq: 760, dur: 0.06, type: 'sine', gain: 0.12, slideTo: 1100 }),
  wheelStop: () => {
    const notes = [[67, 0, 0.14], [72, 0.13, 0.14], [76, 0.26, 0.14], [79, 0.39, 0.7]];
    notes.forEach(([m, s, d]) => {
      tone({ midi: m, start: s, dur: d, type: 'square', gain: 0.07 });
      tone({ midi: m - 12, start: s, dur: d, type: 'triangle', gain: 0.16 });
    });
  },
};

// An <audio> for a file. loop: music, which starts over when it ends, until it's paused. So does a part of a song
// ("song.mp3#t=START,END"): left to a browser, that would play once and stop, loop or not.
export function playFile(spec, loop = false) {
  if (!loop) return new Audio(spec);
  const [url, part] = spec.split('#t=');
  const audio = new Audio(url);
  audio.loop = true;
  if (part) {
    const [start, end] = part.split(',').map(Number);
    const toStart = () => (audio.currentTime = start);
    audio.addEventListener('loadedmetadata', toStart, { once: true });
    // Past the end of the part, or back at the top of the file (with a second to spare: a browser may land just before
    // the spot it was sent to).
    audio.addEventListener('timeupdate', () => (audio.currentTime >= end || audio.currentTime < start - 1) && toStart());
  }
  return audio;
}

// Makes playSound / playSoundAndWait for a list of sounds. files: { name: url } (empty or missing:
// use the built-in one). builtIn: { name: function that plays it }.
export function soundPlayer(files, builtIn) {
  // Plays a named sound (synth, or a custom file if configured). volume: for a file, 0 to 1.
  function playSound(name, volume = 1) {
    if (muted) return;
    const url = files[name];
    if (url) {
      const audio = playFile(url);
      audio.volume = volume;
      audio.play().catch(() => builtIn[name]?.());
      return;
    }
    builtIn[name]?.();
  }

  // Plays a named sound and tells you when it has finished:
  //   const { done, stop } = playSoundAndWait('fanfare'); done.then(...)
  // Built-in (synthesized) sounds count as finished after `synthMs`; a file after it
  // ends. Gives up waiting after `maxMs`, in case a file never reports its end.
  function playSoundAndWait(name, { synthMs = 3200, maxMs = 15000 } = {}) {
    let audio = null;
    let finish;
    const done = new Promise((resolve) => (finish = resolve));
    const timer = setTimeout(() => finish(), maxMs);
    done.then(() => clearTimeout(timer));
    let fellBack = false;
    let stopped = false;
    const fallback = () => {
      // Stopping the file early also makes play() fail; that's not a reason to play the built-in sound.
      if (fellBack || stopped) return;
      fellBack = true;
      builtIn[name]?.();
      setTimeout(() => finish(), synthMs);
    };
    const url = files[name];
    if (muted) finish();
    else if (url) {
      audio = playFile(url);
      audio.addEventListener('ended', () => finish());
      audio.addEventListener('error', fallback);
      audio.play().catch(fallback);
    } else fallback();
    return {
      done,
      stop: () => {
        stopped = true;
        audio?.pause();
        finish();
      },
    };
  }

  return { playSound, playSoundAndWait };
}

export const { playSound } = soundPlayer(config.sounds ?? {}, synth);
