// Word Ladder's music and sounds, through whole games: the notes that climb a step at a time, the songs that wait
// for "go", and an end that isn't drowned out by the cheer.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import config from '../games/ladder/config.json';

// The pretend browser has no canvas. All that matters here is how much noise the fireworks are told to make.
const fireworks = vi.hoisted(() => []);
vi.mock('../shared/components/Celebration.jsx', () => ({
  default: ({ sound, volume = 1 }) => {
    fireworks.push(sound ? volume : 0);
    return null;
  },
}));

let t; // the helpers in play.jsx, fresh for every test, like the game itself
let players; // every <audio> the game has made
let heard; // the files that started playing, in order
const short = (url) => String(url).split('/').pop().replace('.mp3', '');
const real = { Audio: globalThis.Audio, AudioContext: window.AudioContext };
beforeEach(() => {
  players = [];
  heard = [];
  fireworks.length = 0;
  // Time passes as usual, but it can also be put forward: see later().
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['Date', 'performance', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  globalThis.Audio = window.Audio = class extends EventTarget {
    on = false;
    constructor(url) {
      super();
      if (url) this.src = url;
      players.push(this);
    }
    set src(url) {
      this.file = short(url);
      this.currentTime = 0;
      this.readyState = 1;
    }
    play() {
      this.onloadedmetadata?.();
      if (!this.on) heard.push(this.file);
      this.on = true;
      return Promise.resolve();
    }
    pause() {
      this.on = false;
    }
    // The song is over.
    finish() {
      this.on = false;
      this.onended?.();
    }
  };
});
afterEach(async () => {
  await t.closeAll();
  globalThis.Audio = window.Audio = real.Audio;
  window.AudioContext = real.AudioContext;
  delete window.OfflineAudioContext;
  vi.useRealTimers();
  vi.doUnmock('../games/ladder/config.json');
});

const isMusic = (file) => /-music(-\d)?$/.test(file);
const song = () => players.find((a) => a.on && isMusic(a.file));
const music = () => players.filter((a) => a.on && isMusic(a.file)).map((a) => a.file);
// The sounds since the last time this was asked, without the music.
const sounds = () => heard.splice(0).filter((f) => !isMusic(f));
// Put all the clocks forward.
const later = async (ms) => {
  await vi.advanceTimersByTimeAsync(ms);
  await t.wait(20);
};
const COUNTDOWN = ['two-new-words', 'countdown', 'countdown', 'countdown', 'go'];
const notes = (n, from = 1) => Array.from({ length: n }, (_, i) => `step-${String(from + i).padStart(2, '0')}`);

async function open(address, before) {
  vi.resetModules();
  window.history.replaceState(null, '', address);
  t = await import('./play.jsx');
  await before?.();
  await (await import('../games/ladder/content.js')).loadPairs();
  const { default: App } = await import('../games/ladder/LadderApp.jsx');
  const screen = t.show(<App />);
  await screen.see('Word Ladder');
  await t.wait(30);
  return screen;
}
const saved = () => JSON.parse(localStorage.getItem('ladder-save-v1'));

// Play words, one after the other, on the TV or on a player's phone: tap the letter, the new one, and Play.
async function play(screen, from, ...words) {
  const tiles = () => [...screen.box.querySelectorAll('.ld-picker:not(.off) .ld-pick .ld-tile')];
  for (const word of words) {
    await t.until(`${from} to change`, () => tiles().map((b) => b.textContent.trim()).join('') === from);
    await t.wait(30);
    const i = [...from].findIndex((ch, k) => ch !== word[k]);
    tiles()[i].click();
    await t.wait(20);
    [...screen.box.querySelectorAll('.ld-key')].find((b) => b.textContent.trim() === word[i]).click();
    await t.wait(20);
    await screen.tap(`Play ${word}`);
    from = word;
  }
}

describe('Word Ladder sounds', () => {
  it('a whole game: the songs wait for "go", every step is a note higher, and the winner song is heard over the cheer', async () => {
    localStorage.setItem('ladder-settings-v1', JSON.stringify({ mode: 'turns', who: 'players', level: '3', goal: 300, turnSecs: 0 }));
    const tv = await open('/?game=ladder');
    expect(music()).toEqual(['intro-music-1']);
    song().finish();
    expect(music()).toEqual(['intro-music-2']);
    song().finish();
    expect(music(), 'after both songs, the first one again').toEqual(['intro-music-1']);
    await tv.tap('Start the game');
    await tv.tap('Show the first two words');
    await later(2800);
    expect(sounds()).toEqual(COUNTDOWN.slice(0, -1));
    expect(music()).toEqual([]);
    await later(300);
    expect(sounds()).toEqual(['go']);
    expect(music()).toEqual(['round-music-1']);
    expect(song().volume).toBe(config.musicVolume.think);

    const { path } = saved().pair;
    await play(tv, path[0], ...path.slice(1, -1));
    await later(400);
    expect(sounds()).toEqual([...notes(path.length - 2), 'one-letter-away']);
    song().currentTime = 42;
    await play(tv, path.at(-2), path.at(-1));
    await tv.see('finished it!');
    expect(sounds()).toEqual(['ladder-finished']);
    expect(music()).toEqual([]);

    fireworks.length = 0;
    await tv.tap('See the winner');
    expect(music()).toEqual(['winner-music']);
    expect(song().volume).toBe(config.musicVolume.winner);
    // All three at once. At full volume the cheer and the fireworks drown out the song.
    expect(players.filter((a) => a.file === 'crowd-cheer-and-applause').map((a) => a.volume)).toEqual([config.musicVolume.cheer]);
    expect(Math.max(...fireworks)).toBe(config.musicVolume.fireworks);
    expect(Math.max(config.musicVolume.cheer, config.musicVolume.fireworks)).toBeLessThan(config.musicVolume.winner);

    // The next ladder: 3, 2, 1, go, and the song carries on where it was. After the last song comes the first one.
    await tv.tap('Keep playing');
    expect(music()).toEqual([]);
    sounds();
    await tv.tap('Next two words');
    await later(3100);
    expect(sounds()).toEqual(COUNTDOWN);
    expect([music(), song().currentTime]).toEqual([['round-music-1'], 42]);
    for (const next of ['round-music-2', 'round-music-3', 'round-music-4', 'round-music-1']) {
      song().finish();
      expect([music(), song().currentTime]).toEqual([[next], 0]);
    }
  });

  it('a race: its own song, a ladder of notes for each team, and an alarm when time runs out', async () => {
    localStorage.setItem('ladder-settings-v1', JSON.stringify({ mode: 'race', who: 'players', level: '1', goal: 1000, raceSecs: 60 }));
    const tv = await open('/?game=ladder', () => t.phonesOn());
    const ava = await t.phone('Ava');
    const ben = await t.phone('Ben');
    await tv.tap('Start the game');
    await tv.tap('Show the first two words');
    await later(3100);
    expect(sounds()).toEqual(COUNTDOWN);
    expect(music()).toEqual(['race-music']);
    const { path } = saved().pair;
    await play(ava, path[0], path[1]);
    await play(ben, path[0], path[1]);
    await play(ava, path[1], ...path.slice(2, -1));
    expect(sounds().filter((f) => f !== 'one-letter-away')).toEqual(['step-01', ...notes(path.length - 2)]);
    song().currentTime = 42;
    await play(ava, ...path.slice(-2));
    await tv.see('Ava got there first!');
    expect(sounds().at(-1)).toBe('ladder-finished');
    expect(music()).toEqual([]);

    await tv.tap('Next two words');
    await later(3100);
    expect([music(), song().currentTime], 'a new race starts the song over').toEqual([['race-music'], 0]);
    sounds();
    await later(49000);
    expect(sounds()).toEqual([]);
    await later(11500);
    await tv.see('Time’s up!');
    expect(sounds()).toEqual([...Array(5).fill(['clock-tick', 'clock-tock']).flat(), 'time-up']);
    expect(music()).toEqual([]);
  });

  it('overtime: a bell, once, and its own song, which waits during a pause', async () => {
    const tv = await open('/?game=ladder&demo=turns'); // COLD CORD CARD so far, on the way to WARM
    expect(music()).toEqual(['round-music-1']);
    await play(tv, 'CARD', 'BARD', 'HARD', 'HART');
    expect(music()).toEqual(['round-music-1']);
    sounds();
    await play(tv, 'HART', 'HARP');
    await tv.see('Overtime');
    expect(music()).toEqual(['overtime-music']);
    await later(400);
    await play(tv, 'HARP', 'HARM');
    await later(400);
    expect(sounds()).toEqual(['step-06', 'overtime-bell', 'step-07', 'one-letter-away']);
    song().currentTime = 21;
    await tv.tap('Pause');
    expect(music()).toEqual([]);
    await tv.tap('Resume');
    expect([music(), song().currentTime]).toEqual([['overtime-music'], 21]);
    await play(tv, 'HARM', 'WARM');
    await tv.see('finished it!');
    expect([music(), sounds()]).toEqual([[], ['ladder-finished']]);
  });

  it('words that don’t count take turns being funny; passing, and a ladder nobody finishes', async () => {
    const tv = await open('/?game=ladder&demo=turns');
    sounds();
    await play(tv, 'CARD', 'ZARD');
    for (let i = 0; i < 3; i++) await tv.tap('Play ZARD');
    await tv.see('isn’t in the word list');
    expect(sounds()).toEqual(['not-a-word-1', 'not-a-word-2', 'not-a-word-3', 'not-a-word-1']);
    await tv.tap('Pass');
    await tv.tap('Skip this ladder');
    await tv.see('Nobody scores this one');
    expect(sounds()).toEqual(['pass', 'nobody-finished']);
    expect(music()).toEqual([]);
  });

  it('solo: a hint, a step back, and a ding for every star', async () => {
    const tv = await open('/?game=ladder&demo=solo'); // COLD CORD so far
    sounds();
    await play(tv, 'CORD', 'CARD', 'WARD');
    await tv.tap('Step back');
    await play(tv, 'CARD', 'WARD', 'WARM');
    await tv.see('The shortest way!');
    await later(3000);
    expect(sounds().filter((f) => f !== 'one-letter-away')).toEqual(['step-02', 'step-03', 'step-back', 'step-03', 'ladder-finished', 'star-1', 'star-2', 'star-3']);

    const again = await open('/?game=ladder&demo=solo');
    await again.tap('Which letter?');
    await play(again, 'CORD', 'CARD', 'WARD', 'WARM');
    await again.see('You made it!');
    await later(3000);
    expect(sounds().filter((f) => /hint|star/.test(f))).toEqual(['hint', 'star-1', 'star-2']);
  });

  it('turning the sound off stops the winner song, and the stars still to come', async () => {
    const tv = await open('/?game=ladder&demo=winner');
    expect(music()).toEqual(['winner-music']);
    await tv.tap('Sound on');
    expect(music()).toEqual([]);
    await tv.tap('Sound off');

    const solo = await open('/?game=ladder&demo=solo');
    await play(solo, 'CORD', 'CARD', 'WARD', 'WARM');
    await solo.see('The shortest way!');
    await solo.tap('Sound on');
    await later(3000);
    expect(heard.filter((f) => /star/.test(f))).toEqual([]);
  });

  it('on a phone: blocked music starts with the first tap, and stops when the phone is put away', async () => {
    const start = window.Audio.prototype.play;
    window.Audio.prototype.play = () => Promise.reject(new Error('NotAllowedError'));
    await open('/?game=ladder&play=phone');
    expect(music()).toEqual([]);
    window.Audio.prototype.play = start;
    window.dispatchEvent(new Event('pointerdown'));
    expect(music()).toEqual(['intro-music-1']);

    song().currentTime = 12;
    const look = async (hidden) => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
      document.dispatchEvent(new Event('visibilitychange'));
      await t.wait(20);
    };
    await look(true);
    expect(music()).toEqual([]);
    await look(false);
    expect([music(), song().currentTime]).toEqual([['intro-music-1'], 12]);

    await open('/?game=ladder&play=phone&demo=winner');
    expect(music()).toContain('winner-music');
    await look(true);
    expect(music()).not.toContain('winner-music');
    delete document.hidden;
  });

  // What the game's sounds are made with when they don't come from an <audio>.
  function pretendSpeakers() {
    const out = { tones: 0, clips: [], state: 'running', wake: null };
    const thing = () => ({ gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} }, frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: (x) => x, stop() {} });
    window.AudioContext = class {
      currentTime = 0;
      get state() {
        return out.state;
      }
      resume = () => new Promise((done) => (out.wake = done));
      createGain = thing;
      createOscillator = () => ({ ...thing(), start: () => (out.tones += 1) });
      createBufferSource = () => ({
        ...thing(),
        start() {
          out.clips.push(this.buffer.file);
        },
      });
    };
    return out;
  }

  it('without files: every sound has a built-in one, and the special songs fall back on "think"', async () => {
    let speakers;
    vi.doMock('../games/ladder/config.json', () => ({ default: { ...config, sounds: Object.fromEntries(Object.keys(config.sounds).map((k) => [k, k === 'think' ? '/my-music.mp3' : ''])) } }));
    await open('/?game=ladder&demo=overtime', () => (speakers = pretendSpeakers()));
    expect(music()).toEqual(['my-music']);
    expect(song().loop).toBe(true);
    const { playLadder, songFor } = await import('../games/ladder/sounds.js');
    expect([songFor('raceMusic'), songFor('overtimeMusic')]).toEqual(['think', 'think']);
    const silent = Object.keys(config.sounds).filter((name) => {
      speakers.tones = 0;
      playLadder(name, 1);
      return !speakers.tones;
    });
    expect(silent).toEqual(['intro', 'think', 'raceMusic', 'overtimeMusic', 'winner']);
  });

  it('the short sounds are ready before they’re needed, and never pile up for the first tap', async () => {
    let speakers;
    const tv = await open('/?game=ladder&demo=turns', () => {
      speakers = pretendSpeakers();
      window.OfflineAudioContext = class {
        decodeAudioData = async ({ file }) => ({ file, duration: 1 });
      };
      globalThis.fetch = window.fetch = async (url) => {
        if (!String(url).startsWith('/sounds/ladder/')) throw new Error('offline');
        return { ok: true, arrayBuffer: async () => ({ byteLength: 9000, file: short(url) }) };
      };
    });
    await t.wait(50);
    await play(tv, 'CARD', 'WARD', 'WARM');
    await tv.see('finished it!');
    expect(speakers.clips).toEqual(['step-03', 'ladder-finished']);
    expect(sounds(), 'nothing left for an <audio> but the music').toEqual([]);

    // Nobody has touched the TV yet: it may not make a sound.
    speakers.clips.length = 0;
    speakers.state = 'suspended';
    const { playLadder } = await import('../games/ladder/sounds.js');
    playLadder('step', 1);
    const first = speakers.wake;
    await later(600);
    playLadder('step', 2);
    first();
    speakers.wake();
    await t.wait(20);
    expect(speakers.clips, 'only the one that was just played').toEqual(['step-02']);
  });
});
