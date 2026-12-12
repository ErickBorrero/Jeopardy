// Family Feud sounds. All synthesized (no files needed). To use your own file
// instead, put it in public/sounds/ and add it to game/feud/config.json, e.g.
//   "sounds": { "ding": "/sounds/feud-ding.mp3" }
// Names: intro, ding, strike, roundWin, timeUp, tick, fanfare
// (The face-off buzz is the same "buzz" sound as Jeopardy's phone buzzers.)
import { isMuted, tone } from '../sounds.js';
import { config } from './content.js';

const synth = {
  // Answer flips over: a bright two-note bell.
  ding: () => {
    tone({ freq: 1318, dur: 0.5, type: 'sine', gain: 0.25 });
    tone({ freq: 2637, dur: 0.35, type: 'sine', gain: 0.06 });
    tone({ freq: 1760, start: 0.09, dur: 0.9, type: 'sine', gain: 0.25 });
    tone({ freq: 3520, start: 0.09, dur: 0.5, type: 'sine', gain: 0.05 });
  },
  // The big red X: a harsh, low buzzer.
  strike: () => {
    tone({ freq: 98, dur: 0.85, type: 'sawtooth', gain: 0.22 });
    tone({ freq: 104, dur: 0.85, type: 'square', gain: 0.1 });
    tone({ freq: 196, dur: 0.85, type: 'sawtooth', gain: 0.05 });
  },
  // A team banks the round's points.
  roundWin: () => {
    [67, 72, 76, 79, 84].forEach((m, i) => tone({ midi: m, start: i * 0.09, dur: 0.3, type: 'square', gain: 0.08 }));
    tone({ midi: 84, start: 0.45, dur: 0.8, type: 'triangle', gain: 0.22 });
    tone({ midi: 88, start: 0.45, dur: 0.8, type: 'triangle', gain: 0.12 });
  },
  timeUp: () => {
    tone({ freq: 220, dur: 0.25, type: 'square', gain: 0.15 });
    tone({ freq: 220, start: 0.3, dur: 0.25, type: 'square', gain: 0.15 });
    tone({ freq: 220, start: 0.6, dur: 0.6, type: 'square', gain: 0.15 });
  },
  tick: () => tone({ freq: 1800, dur: 0.04, type: 'square', gain: 0.05 }),
  // Winner music (an original tune).
  fanfare: () => {
    const notes = [
      [67, 0, 0.15], [72, 0.16, 0.15], [76, 0.32, 0.15], [79, 0.48, 0.45],
      [76, 0.96, 0.15], [79, 1.12, 0.6], [81, 1.8, 0.15], [79, 1.96, 0.15], [84, 2.12, 1.2],
    ];
    notes.forEach(([m, s, d]) => {
      tone({ midi: m, start: s, dur: d, type: 'square', gain: 0.09 });
      tone({ midi: m - 12, start: s, dur: d, type: 'triangle', gain: 0.15 });
    });
  },
};

export function playFeud(name) {
  if (isMuted()) return;
  const url = config.sounds?.[name];
  if (url) {
    new Audio(url).play().catch(() => synth[name]?.());
    return;
  }
  synth[name]?.();
}

// Optional intro music file, looped on the setup screen. Returns a stop function.
export function playFeudIntro() {
  const url = config.sounds?.intro;
  if (!url || isMuted()) return () => {};
  const audio = new Audio(url);
  audio.loop = true;
  const retry = () => audio.play().then(detach, () => {});
  const detach = () => window.removeEventListener('pointerdown', retry);
  audio.play().catch(() => window.addEventListener('pointerdown', retry));
  return () => {
    detach();
    audio.pause();
  };
}
