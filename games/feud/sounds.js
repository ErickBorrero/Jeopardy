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

// ---- music: one song at a time ----

// Which song, and how loud (0 to 1). A round has the intro song, unless config.json has another one ("off": no music).
const own = (name) => (config.sounds?.[name] === 'off' ? '' : config.sounds?.[name] || config.sounds?.intro);
const MUSIC = {
  intro: () => [config.sounds?.intro, 1], // the setup screen
  faceoff: () => [own('faceoffMusic'), config.faceoffMusicVolume ?? 1], // every round, while the two players come up
  round: () => [own('roundMusic'), config.roundMusicVolume ?? 0.2], // from the question on: quiet, so the host can be heard
  win: () => [config.sounds?.intro, 1], // a win in Fast Money, and the winner screen
};

let music = null; // the song that's on: { url, audio, fading }

// The music for this part of the game, until it asks for something else (null: no music). If that's the song that's
// already on, it plays on and only gets louder or quieter. A win always starts it from the top.
export function feudMusic(name) {
  const [url, level] = (!isMuted() && MUSIC[name]?.()) || [];
  const volume = Math.max(0, Math.min(1, Number(level)));
  if (url && url === music?.url && name !== 'win') return fade(music, volume);
  if (music) end(music);
  music = url ? begin(url, volume) : null;
}

function begin(url, volume) {
  const audio = playFile(url, true);
  audio.volume = volume;
  const song = { url, audio };
  // Browsers block music until the first click or keypress on the page. Then it starts on that one instead.
  const events = ['pointerdown', 'keydown'];
  const detach = () => events.forEach((e) => window.removeEventListener(e, retry));
  const retry = () => (music === song ? audio.play().then(detach, () => {}) : detach());
  audio.play().catch(() => music === song && events.forEach((e) => window.addEventListener(e, retry)));
  return song;
}

// Fades out rather than a hard cut, except on a phone that's put away: there it has to be quiet at once.
function end(song) {
  if (document.hidden) song.audio.pause();
  else fade(song, 0, () => song.audio.pause());
}

function fade(song, to, then) {
  const from = song.audio.volume;
  const since = Date.now();
  clearInterval(song.fading);
  song.fading = setInterval(() => {
    const part = (Date.now() - since) / 400;
    song.audio.volume = part < 1 ? from + (to - from) * part : to;
    if (part < 1) return;
    clearInterval(song.fading);
    then?.();
  }, 40);
}
