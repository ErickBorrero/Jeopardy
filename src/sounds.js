// Sound engine. Every sound is synthesized with the Web Audio API, so no audio
// files are required. A file path in game/config.json -> "sounds" overrides a sound.
import { config } from './content.js';

let ctx = null;
let muted = localStorage.getItem('jeopardy-muted') === '1';
let intro = null; // currently active intro (team setup) audio element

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
  if (intro) {
    if (muted) intro.pause();
    else intro.play().catch(() => {});
  }
}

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

const synth = {
  select: () => {
    tone({ midi: 76, dur: 0.12, type: 'triangle' });
    tone({ midi: 83, start: 0.08, dur: 0.18, type: 'triangle' });
  },
  dailyDouble: () => {
    [60, 64, 67, 72, 67, 72, 76, 79].forEach((m, i) =>
      tone({ midi: m, start: i * 0.11, dur: 0.25, type: 'square', gain: 0.1 })
    );
    tone({ midi: 84, start: 0.9, dur: 0.9, type: 'triangle', gain: 0.2 });
  },
  buzz: () => {
    tone({ midi: 81, dur: 0.12, type: 'square', gain: 0.12 });
    tone({ midi: 88, start: 0.1, dur: 0.35, type: 'square', gain: 0.12 });
  },
  pop: () => {
    tone({ freq: 160, dur: 0.35, type: 'sawtooth', gain: 0.07, slideTo: 45 });
    tone({ freq: 900, start: 0.05, dur: 0.25, type: 'triangle', gain: 0.03, slideTo: 300 });
  },
  correct: () => {
    tone({ midi: 79, dur: 0.18, type: 'triangle', gain: 0.25 });
    tone({ midi: 86, start: 0.14, dur: 0.7, type: 'triangle', gain: 0.25 });
    tone({ midi: 91, start: 0.14, dur: 0.7, type: 'sine', gain: 0.08 });
  },
  wrong: () => {
    tone({ freq: 150, dur: 0.6, type: 'sawtooth', gain: 0.18, slideTo: 90 });
    tone({ freq: 155, dur: 0.6, type: 'square', gain: 0.08, slideTo: 95 });
  },
  timeUp: () => {
    tone({ freq: 110, dur: 0.35, type: 'sawtooth', gain: 0.2 });
    tone({ freq: 110, start: 0.45, dur: 0.35, type: 'sawtooth', gain: 0.2 });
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
};

function playFile(url, loop = false) {
  const audio = new Audio(url);
  audio.loop = loop;
  return audio;
}

// Plays a named sound (synth, or a custom file if configured).
export function playSound(name) {
  if (muted) return;
  const url = config.sounds?.[name];
  if (url) {
    playFile(url).play().catch(() => synth[name]?.());
    return;
  }
  synth[name]?.();
}

// Plays a named sound and tells you when it has finished:
//   const { done, stop } = playSoundAndWait('fanfare'); done.then(...)
// Built-in (synthesized) sounds count as finished after `synthMs`; a file after it
// ends. Gives up waiting after `maxMs`, in case a file never reports its end.
export function playSoundAndWait(name, { synthMs = 3200, maxMs = 15000 } = {}) {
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
    synth[name]?.();
    setTimeout(() => finish(), synthMs);
  };
  const url = config.sounds?.[name];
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

// Intro music for the team setup screen. Loops until the returned function is called.
// Browsers block audio before the first click/keypress, so if autoplay is refused
// it starts on the first interaction instead.
export function playIntro() {
  const url = config.sounds?.intro;
  if (!url) return () => {};
  const audio = playFile(url, true);
  intro = audio;

  let stopped = false;
  const events = ['pointerdown', 'keydown'];
  const detach = () => events.forEach((e) => window.removeEventListener(e, retry));
  const tryPlay = () => (muted ? Promise.resolve() : audio.play());
  function retry() {
    if (stopped) return detach();
    tryPlay().then(detach, () => {});
  }
  tryPlay().catch(() => {
    // The play attempt can be rejected after the intro was already stopped
    // (e.g. leaving the setup screen), so never re-arm in that case.
    if (!stopped) events.forEach((e) => window.addEventListener(e, retry));
  });

  return () => {
    stopped = true;
    detach();
    audio.pause();
    if (intro === audio) intro = null;
  };
}

// "Think" music for Final Jeopardy. Returns a function that stops it.
export function playThink(seconds) {
  if (muted) return () => {};
  const url = config.sounds?.think;
  if (url) {
    const audio = playFile(url, true);
    audio.play().catch(() => {});
    return () => audio.pause();
  }

  const c = getCtx();
  const master = c.createGain();
  master.gain.value = 1;
  master.connect(c.destination);

  // A bouncy, suspenseful "waiting for an answer" loop (original tune, 4/4 at 120 bpm).
  const eighth = 0.25;
  const chords = [
    { bass: 48, notes: [60, 64, 67] }, // C
    { bass: 45, notes: [57, 60, 64] }, // Am
    { bass: 53, notes: [60, 65, 69] }, // F
    { bass: 55, notes: [59, 62, 67] }, // G
  ];
  // Arpeggio shapes (indexes into chord notes, 3 = octave up) for the A and B halves.
  const shapeA = [0, 1, 2, 3, 2, 1, 2, 3];
  const shapeB = [2, 3, 2, 3, 1, 2, 1, 2];
  const end = Math.max(1, seconds);
  const bars = Math.ceil(end / (eighth * 8));

  for (let bar = 0; bar < bars; bar++) {
    const chord = chords[bar % chords.length];
    const shape = Math.floor(bar / chords.length) % 2 === 0 ? shapeA : shapeB;
    const t0 = bar * eighth * 8;
    // bass on beats 1 and 3
    tone({ midi: chord.bass, start: t0, dur: eighth * 1.8, type: 'triangle', gain: 0.25, dest: master });
    tone({ midi: chord.bass + 7, start: t0 + eighth * 4, dur: eighth * 1.8, type: 'triangle', gain: 0.2, dest: master });
    // bouncing arpeggio
    shape.forEach((idx, i) => {
      const midi = idx === 3 ? chord.notes[0] + 12 : chord.notes[idx];
      tone({ midi: midi + 12, start: t0 + i * eighth, dur: eighth * 0.7, type: 'square', gain: 0.045, dest: master });
      tone({ midi: midi + 12, start: t0 + i * eighth, dur: eighth * 0.8, type: 'sine', gain: 0.09, dest: master });
    });
    // clock tick on every beat
    for (let b = 0; b < 4; b++) {
      tone({ freq: 2200, start: t0 + b * eighth * 2, dur: 0.025, type: 'square', gain: 0.025, dest: master });
    }
  }

  // Fade out when the time is up.
  master.gain.setValueAtTime(1, c.currentTime + end - 0.3);
  master.gain.linearRampToValueAtTime(0, c.currentTime + end);

  return () => {
    master.gain.cancelScheduledValues(c.currentTime);
    master.gain.setValueAtTime(master.gain.value, c.currentTime);
    master.gain.linearRampToValueAtTime(0, c.currentTime + 0.08);
    setTimeout(() => master.disconnect(), 400);
  };
}

// Optional text-to-speech for reading clues aloud.
let speak = localStorage.getItem('jeopardy-speak')
  ? localStorage.getItem('jeopardy-speak') === '1'
  : Boolean(config.readCluesAloud);

export const isSpeaking = () => speak;
export function setSpeaking(value) {
  speak = value;
  localStorage.setItem('jeopardy-speak', value ? '1' : '0');
  if (!value && window.speechSynthesis) window.speechSynthesis.cancel();
}
export function speakText(text) {
  if (!speak || muted || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}
export function stopSpeaking() {
  if (window.speechSynthesis) window.speechSynthesis.cancel();
}
