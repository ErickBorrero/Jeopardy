// Background music starts over when it ends, for as long as its screen is up, in every game. The songs on the start
// screens used to play only once: Wavelength went quiet after three minutes.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { key, openPage, until, wait } from './play.jsx';

// The pretend browser has no canvas for confetti.
vi.mock('../shared/components/Celebration.jsx', () => ({ default: () => null }));

let players; // every <audio> the games have made
const RealAudio = globalThis.Audio;
beforeEach(() => {
  players = [];
  globalThis.Audio = window.Audio = class extends EventTarget {
    on = false;
    constructor(url) {
      super();
      if (url) this.src = url;
      players.push(this);
    }
    set src(url) {
      const [file, part = ''] = url.split('#t=');
      [this.currentTime, this.end = Infinity] = part.split(',').map(Number);
      this.name = file.replace('/sounds/', '').replace('.mp3', '');
    }
    play() {
      if (!this.on) this.dispatchEvent(new Event('loadedmetadata'));
      this.on = true;
      return Promise.resolve();
    }
    pause() {
      this.on = false;
    }
    // The music gets to this second of the file. Left with a part ("#t=START,END"), a browser stops there, loop or not.
    reach(seconds) {
      this.currentTime = seconds;
      if (seconds >= this.end) return this.pause();
      this.dispatchEvent(new Event('timeupdate'));
    }
    // The file ends. A browser starts it over, or stops for good.
    finish() {
      if (this.loop) return this.reach(0);
      this.on = false;
      this.dispatchEvent(new Event('ended'));
      this.onended?.();
    }
  };
});
afterEach(() => {
  globalThis.Audio = window.Audio = RealAudio;
  delete document.hidden;
});

// Every song, and where it plays: an address, or what the game does to start it. More than one song: they take turns.
const at = (address, ...songs) => [address, () => openPage(address), songs];
const via = (game, what, start, ...songs) => [`${game}: ${what}`, async () => start(await import(`../games/${game}/sounds.js`)), songs];
const PLACES = [
  at('/?game=wavelength', 'wavelength/intro-music'),
  at('/?game=wavelength&play=phone', 'wavelength/intro-music'),
  at('/?game=wavelength&demo=guess', 'wavelength/round-music'),
  at('/?game=labyrinth', 'labyrinth/intro-music'),
  at('/?game=labyrinth&play=phone', 'labyrinth/intro-music'),
  at('/?game=labyrinth&demo=race&style=hedge', 'labyrinth/hedge-maze-music'),
  at('/?game=labyrinth&demo=race&style=stone', 'labyrinth/stone-maze-music'),
  at('/?game=wallflowers', 'wallflowers/intro-music'),
  at('/?game=wallflowers&play=phone', 'wallflowers/intro-music'),
  at('/?game=wallflowers&demo=hide', 'wallflowers/hiding-music-1', 'wallflowers/hiding-music-2'),
  at('/?game=wallflowers&demo=vote', 'wallflowers/intro-music'),
  via('wallflowers', 'the hunt', (s) => s.loop('hunt'), 'wallflowers/hunt-music-1', 'wallflowers/hunt-music-2', 'wallflowers/hunt-music-3'),
  via('wallflowers', 'the hiding spots', (s) => s.loop('reveal'), 'wallflowers/reveal-music'),
  at('/?game=prophunt', 'prophunt/intro-music-1', 'prophunt/intro-music-2'),
  at('/?game=prophunt&play=phone', 'prophunt/intro-music-1', 'prophunt/intro-music-2'),
  at('/?game=prophunt&demo=hide', 'prophunt/hiding-music-1', 'prophunt/hiding-music-2'),
  at('/?game=prophunt&demo=vote', 'prophunt/intro-music-2'),
  via('prophunt', 'the hunt', (s) => s.loop('hunt'), 'prophunt/hunt-music-1', 'prophunt/hunt-music-2', 'prophunt/hunt-music-3'),
  via('prophunt', 'the hiding spots', (s) => s.loop('reveal'), 'prophunt/reveal-music'),
  at('/?game=night', 'night/menu-night-crickets'),
  at('/?game=night&play=phone', 'night/menu-night-crickets'),
  at('/?game=night&demo=hide', 'night/forest-music'),
  at('/?game=bingo', 'bingo/background-music'),
  at('/?game=bingo&demo=play', 'bingo/background-music'),
  at('/?game=ladder', 'ladder/intro-music-1', 'ladder/intro-music-2'),
  at('/?game=ladder&play=phone', 'ladder/intro-music-1', 'ladder/intro-music-2'),
  at('/?game=ladder&demo=turns', 'ladder/round-music-1', 'ladder/round-music-2', 'ladder/round-music-3', 'ladder/round-music-4'),
  at('/?game=ladder&demo=race', 'ladder/race-music'),
  at('/?game=ladder&demo=overtime', 'ladder/overtime-music'),
  at('/?game=battleship', 'battleship/hiding-ships-music'),
  at('/?game=battleship&demo=place', 'battleship/hiding-ships-music'),
  at('/?game=battleship&demo=battle', 'battleship/battle-music'),
  at('/?game=pyramid', 'pyramid/intro-music'),
  at('/?game=pyramid&play=phone', 'pyramid/intro-music'),
  at('/?game=pyramid&demo=play', 'pyramid/round-music'),
  at('/?game=pyramid&demo=circle', 'pyramid/winners-circle-music'),
  at('/?game=codenames', 'codenames/intro-music'),
  at('/?game=codenames&play=phone', 'codenames/intro-music'),
  at('/?game=codenames&demo=howto', 'codenames/intro-music'),
  at('/?game=codenames&demo=clue', 'codenames/round-music'),
  at('/?game=chain&demo=classic', 'chain/speed-chain-music'),
  at('/?game=chain&demo=winner', 'chain/speed-chain-music'),
  at('/?game=feud', 'feud/intro-family-feud'),
  via('feud', 'the face-off players come up', (s) => s.feudMusic('faceoff'), 'feud/intro-family-feud'),
  via('feud', 'a round', (s) => s.feudMusic('round'), 'feud/intro-family-feud'),
  at('/?game=jeopardy&play=phone', 'jeopardy/jeopardy-intro'),
  via('jeopardy', 'a clue', (s) => s.playThink(30), 'jeopardy/jeopardy-theme'),
  at('/?game=millionaire', 'millionaire/Main_Theme'),
  via('millionaire', 'a question', (s) => s.loopMil('think'), 'millionaire/question3_2'),
  via('millionaire', 'a hard question', (s) => s.loopMil('thinkHard'), 'millionaire/125000_250000_music'),
  via('millionaire', 'the last question', (s) => s.loopMil('thinkMillion'), 'millionaire/1000000_music'),
  via('millionaire', 'Fastest Finger', (s) => s.loopMil('fastestFingerMusic'), 'millionaire/fastest-finger-mp3'),
];
const SONGS = PLACES.flatMap(([, , songs]) => songs);
// These come with the end of a game, and end by themselves.
const ENDINGS = ['ladder/winner-music', 'wallflowers/winner-music', 'prophunt/winner-music', 'pyramid/outro-music', 'millionaire/million-win', 'millionaire/walk-away', 'night/children-win-enchanted-journey', 'night/seeker-wins-magic-forest'];

const playing = (name) => players.find((a) => a.on && a.name === name);

describe('Every song starts over when it ends', () => {
  it.each(PLACES)('%s', async (_, start, songs) => {
    vi.resetModules();
    await start();
    await until(songs[0], () => playing(songs[0]));
    for (const name of [...songs, ...songs, songs[0]]) {
      expect(playing(name), name).toBeTruthy();
      playing(name).finish();
    }
  });

  it('no long song is missing from the list above', () => {
    const urls = readdirSync('games')
      .map((g) => `games/${g}/config.json`)
      .filter((p) => existsSync(p))
      .flatMap((p) => Object.values(JSON.parse(readFileSync(p, 'utf8')).sounds ?? {}).flat())
      .filter((s) => s.startsWith?.('/'))
      .map((s) => s.split('#')[0]);
    const long = urls.filter((u) => statSync(`public${u}`).size > 500_000); // about half a minute
    expect(long.length).toBeGreaterThan(20);
    expect(long.map((u) => u.replace('/sounds/', '').replace('.mp3', '')).filter((name) => ![...SONGS, ...ENDINGS].includes(name))).toEqual([]);
  });
});

it.each([['over', 'childrenWin', 'children-win-enchanted-journey', 'seeker-wins-magic-forest'], ['lost', 'seekerWins', 'seeker-wins-magic-forest', 'children-win-enchanted-journey']])('Children of the Night, demo=%s: that side’s own sound and then its song, once', async (demo, slot, song, other) => {
  vi.resetModules();
  // A browser says no until somebody taps. Then the sound has to be heard too, not only the song.
  const { play } = window.Audio.prototype;
  window.Audio.prototype.play = () => Promise.reject(new Error('tap first'));
  await openPage(`/?game=night&demo=${demo}`);
  await wait(400);
  window.Audio.prototype.play = play;
  const opening = JSON.parse(readFileSync('games/night/config.json', 'utf8')).sounds[slot].replace('/sounds/', '').replace('.mp3', '');
  window.dispatchEvent(new Event('pointerdown'));
  await until(opening, () => playing(opening));
  expect(playing(`night/${song}`)).toBeFalsy();
  playing(opening).finish();
  await until(song, () => playing(`night/${song}`));
  expect(playing(`night/${other}`)).toBeFalsy();
  playing(`night/${song}`).finish();
  await wait(300);
  expect(playing(`night/${song}`)).toBeFalsy();
}, 15000);

// Chain Reaction isn't here: its theme song is a 13-second jingle, which plays once.
describe('A new song on the start screens loops, also when it’s just a part of a file', () => {
  const GAMES = ['jeopardy', 'feud', 'millionaire', 'wavelength', 'codenames', 'labyrinth', 'wallflowers', 'prophunt', 'night', 'bingo', 'battleship', 'pyramid'];
  for (const game of GAMES) {
    it.each([['on the TV', ''], ['right on a phone', '&play=phone']])(`${game} %s`, async (where, phone) => {
      const name = `/${game}${phone}`; // a different one every time: the screens of the last test are still there
      const config = JSON.parse(readFileSync(`games/${game}/config.json`, 'utf8'));
      vi.doMock(`../games/${game}/config.json`, () => ({ default: { ...config, sounds: { ...config.sounds, music: '', intro: `${name}.mp3#t=10,20` } } }));
      const root = await openPage(`/?game=${game}${phone}`);
      vi.doUnmock(`../games/${game}/config.json`);
      if (game === 'jeopardy' && !phone) [...root.querySelectorAll('button')].find((b) => b.textContent.includes('Click to start')).click();
      const mine = () => playing(name);
      await until('the song', mine);
      expect(mine().currentTime).toBe(10);
      mine().reach(19);
      expect(mine().currentTime).toBe(19);
      mine().reach(20.2);
      expect(mine().currentTime, 'at the end of the part').toBe(10);
      mine().finish();
      expect(mine().currentTime, 'at the end of the file').toBe(10);

      // A phone would go on playing in somebody's pocket. The TV may do what it likes.
      const putAway = (hidden) => {
        Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
        document.dispatchEvent(new Event('visibilitychange'));
      };
      putAway(true);
      if (phone) await until('quiet, with the phone put away', () => !mine());
      else await wait(80);
      expect(Boolean(mine())).toBe(!phone);
      putAway(false);
      await until('the song again', mine);
    });
  }
});

it('Millionaire: the voting and final answer music goes on until it’s over, and no longer', async () => {
  const { reduce, startGame } = await import('../games/millionaire/game.js');
  const q = { id: 'q', question: 'Which one is a color?', answers: ['Red', 'Dog', 'Car', 'Hat'], correct: 0 };
  localStorage.setItem('millionaire-save-v1', JSON.stringify(reduce(startGame({ names: ['Ava', 'Ben'] }), { type: 'seat', player: 0, q })));
  const root = await openPage('/?game=millionaire');
  const [THINK, VOTE, FINAL] = ['millionaire/question3_2', 'millionaire/phone_2', 'millionaire/final_2_41YMqQj'];
  const music = () => [THINK, VOTE, FINAL].filter(playing).join();
  const lasts = async (name) => {
    await until(name, () => music() === name);
    for (let i = 0; i < 3; i++) playing(name).finish();
    expect(music()).toBe(name);
  };
  const tap = (label) => [...root.querySelectorAll('button')].find((b) => b.textContent.includes(label)).click();
  await lasts(THINK);
  await key('v');
  await lasts(VOTE);
  await key('v');
  await lasts(THINK);
  await key('a');
  await key('Enter');
  await lasts(FINAL);
  await key('u');
  await lasts(THINK);
  await key('Enter');
  await lasts(FINAL);
  tap('Sound on');
  await until('silence', () => !music());
  tap('Sound off');
  await key('u');
  await lasts(THINK);
  await key('Enter');
  await lasts(FINAL);
  await key('Enter');
  await until('the reveal', () => !music());
});
