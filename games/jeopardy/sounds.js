// Jeopardy's sounds. Every sound is synthesized with the Web Audio API, so no audio files are
// required. A file path in games/jeopardy/config.json -> "sounds" overrides a sound.
import sharedConfig from '../../shared/config.json';
import { getCtx, isMuted, onMute, playFile, setMuted, soundPlayer, synth as sharedSynth, tone } from '../../shared/sounds.js';
import { config } from './content.js';

export { isMuted, setMuted };

const synth = {
  ...sharedSynth,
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
};

export const { playSound, playSoundAndWait } = soundPlayer({ ...sharedConfig.sounds, ...config.sounds }, synth);

let intro = null; // currently active intro (team setup) audio element
onMute((muted) => {
  if (!intro) return;
  if (muted) intro.pause();
  else intro.play().catch(() => {});
});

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
  const tryPlay = () => (isMuted() ? Promise.resolve() : audio.play());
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
  if (isMuted()) return () => {};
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
  if (!speak || isMuted() || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}
export function stopSpeaking() {
  if (window.speechSynthesis) window.speechSynthesis.cancel();
}
