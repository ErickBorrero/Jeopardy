// Family Feud sounds. All synthesized (no files needed). To use your own file
// instead, put it in public/sounds/feud/ and add it to games/feud/config.json, e.g.
//   "sounds": { "ding": "/sounds/feud/feud-ding.mp3" }
// Names: intro, buzz, ding, strike, roundWin, youSaid, duplicate, timeUp, tick, fanfare
// (Without a "buzz" file here, the face-off buzz uses Jeopardy's buzz sound.)
import { isMuted, playFile, playSound, tone } from '../../shared/sounds.js';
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
  // Fast Money: a player's answer is shown, before its points.
  youSaid: () => {
    tone({ freq: 440, dur: 0.25, type: 'triangle', gain: 0.15, slideTo: 880 });
    tone({ freq: 880, start: 0.2, dur: 0.3, type: 'sine', gain: 0.12 });
  },
  // Fast Money: player 2 repeats player 1's answer.
  duplicate: () => {
    tone({ freq: 98, dur: 0.25, type: 'sawtooth', gain: 0.2 });
    tone({ freq: 98, start: 0.32, dur: 0.25, type: 'sawtooth', gain: 0.2 });
  },
  tick: () => tone({ freq: 1800, dur: 0.04, type: 'square', gain: 0.05 }),
  // A phone buzzes in during the face-off: Jeopardy's buzz sound (its file or the built-in one).
  buzz: () => playSound('buzz'),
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

// Background music under a round (face-off through the steal), quiet so the host can be heard.
// Uses the "roundMusic" file, or the intro song if there isn't one. "roundMusicVolume" (0–1)
// sets how loud; "roundMusic": "off" turns it off. Returns a stop function.
export function playFeudBed() {
  const url = config.sounds?.roundMusic === 'off' ? '' : config.sounds?.roundMusic || config.sounds?.intro;
  if (!url || isMuted()) return () => {};
  const audio = playFile(url, true);
  audio.volume = Math.max(0, Math.min(1, Number(config.roundMusicVolume ?? 0.2)));
  audio.play().catch(() => {});
  return () => {
    // A quick fade out rather than a hard cut.
    const start = audio.volume;
    let k = 0;
    const t = setInterval(() => {
      k += 1;
      audio.volume = Math.max(0, start * (1 - k / 10));
      if (k >= 10) {
        clearInterval(t);
        audio.pause();
      }
    }, 40);
  };
}

// Optional intro music file, looped (setup screen, Fast Money win, winner screen).
// Returns a stop function. If the song is already playing (e.g. going from the
// Fast Money win straight to the winner screen), it keeps playing instead of restarting.
let intro = null; // { audio, users, pauseTimer }
export const feudIntroPlaying = () => intro != null;
export function playFeudIntro() {
  const url = config.sounds?.intro;
  if (!url || isMuted()) return () => {};
  if (!intro) {
    const audio = playFile(url, true);
    intro = { audio, users: 0, pauseTimer: null };
    // Browsers block music until the first click or keypress on the page, so if
    // it's blocked it starts on the first one instead.
    const events = ['pointerdown', 'keydown'];
    const me = intro;
    const detach = () => events.forEach((e) => window.removeEventListener(e, retry));
    const retry = () => (intro !== me ? detach() : audio.play().then(detach, () => {}));
    audio.play().catch(() => intro === me && events.forEach((e) => window.addEventListener(e, retry)));
  }
  const mine = intro;
  clearTimeout(mine.pauseTimer);
  mine.users += 1;
  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    mine.users -= 1;
    // Wait a moment: the next screen may want the same song.
    mine.pauseTimer = setTimeout(() => {
      if (mine.users > 0) return;
      mine.audio.pause();
      if (intro === mine) intro = null;
    }, 50);
  };
}

// Winning: the fanfare (cheering) and the intro song start together, and the song
// loops until the screen is left. If the song is already going (from a Fast Money
// win), it just keeps going, with no second fanfare. Returns a stop function.
export function celebrate() {
  if (!config.sounds?.intro) {
    playFeud('fanfare');
    return () => {};
  }
  const fresh = !feudIntroPlaying();
  const stop = playFeudIntro();
  if (fresh) playFeud('fanfare');
  return stop;
}
