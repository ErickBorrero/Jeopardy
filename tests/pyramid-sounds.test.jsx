// Pyramid's songs: the intro plays from the setup screen until the clock starts, every right answer gets the ding,
// and the outro plays along with the crowd cheer and the fireworks, until somebody starts a new game.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import config from '../games/pyramid/config.json';

// The pretend browser has no canvas. All that matters here is how much noise the fireworks are told to make.
const fireworks = vi.hoisted(() => []);
vi.mock('../shared/components/Celebration.jsx', () => ({
  default: ({ sound, volume }) => {
    fireworks.push(sound ? volume : 0);
    return null;
  },
}));

let played;
let t; // the helpers in play.jsx, fresh for every test, like the game itself
const RealAudio = globalThis.Audio;
beforeEach(() => {
  played = [];
  fireworks.length = 0;
  globalThis.Audio = window.Audio = class extends EventTarget {
    loop = false;
    constructor(url) {
      super();
      this.file = String(url).split('/').pop();
      this.on = false;
    }
    play() {
      if (!played.includes(this)) played.push(this);
      this.on = true;
      return Promise.resolve();
    }
    pause() {
      this.on = false;
    }
  };
});
afterEach(async () => {
  await t.closeAll();
  globalThis.Audio = window.Audio = RealAudio;
});

const INTRO = 'intro-music.mp3';
const OUTRO = 'outro-music.mp3';
const CHEER = 'crowd-cheer-and-applause.mp3';
const volume = config.musicVolume;
const all = (file) => played.filter((a) => a.file === file);
const music = () => played.filter((a) => a.on && a.file.endsWith('-music.mp3')).map((a) => a.file);

async function open(address, file, before) {
  vi.resetModules();
  window.history.replaceState(null, '', address);
  t = await import('./play.jsx');
  await before?.();
  await (await import('../games/pyramid/content.js')).loadPyramid();
  const { default: App } = await (file === 'Solo' ? import('../games/pyramid/Solo.jsx') : import('../games/pyramid/PyramidApp.jsx'));
  return t.show(<App />);
}
const right = async (n) => {
  for (let i = 0; i < n; i++) await t.key('ArrowRight');
};

describe('Pyramid sounds', () => {
  it('a whole game: the intro until the clock starts, the ding, and the outro with the cheer and the fireworks', async () => {
    localStorage.setItem('pyramid-settings-v1', JSON.stringify({ timer: 30, circleTime: 60, rounds: 1 }));
    const tv = await open('/?game=pyramid', 'PyramidApp', () => t.phonesOn());
    await t.phone('Ava');
    await t.phone('Ben');
    expect(music()).toEqual([INTRO]);
    await tv.tap('Next: how to play');
    await tv.tap('Show the pyramid');
    await tv.see('Ava & Ben');
    await tv.tap('.py-box');
    await tv.see('Start the clock');
    // The same song all along: never stopped, never started over.
    expect(all(INTRO).map((a) => [a.on, a.loop])).toEqual([[true, true]]);

    await t.key('Enter');
    expect(music()).toEqual(['round-music.mp3']);
    await right(7);
    await tv.see('Perfect!');
    expect(all('correct-answer.mp3').map((a) => a.volume)).toEqual(Array(7).fill(volume.right));
    expect(music()).toEqual([]);

    await t.key('Enter');
    await tv.see('name all six categories');
    expect(music()).toEqual([INTRO]);
    await t.key('Enter');
    expect(music()).toEqual(['winners-circle-music.mp3']);
    await right(6);
    await tv.see('All six!');
    expect(all('correct-answer.mp3')).toHaveLength(13);
    await t.until('the win sound', () => all('winners-circle-win.mp3').length);
    expect(all('winners-circle-lost.mp3')).toEqual([]);
    expect([music(), all(CHEER)]).toEqual([[], []]);

    fireworks.length = 0;
    await t.key('Enter');
    await tv.see('Play again');
    expect(music()).toEqual([OUTRO]);
    expect(all(OUTRO)[0].loop).toBe(false);
    // All three at once. At full volume the cheer and the fireworks drown out the outro.
    expect(all(CHEER).map((a) => a.volume)).toEqual([volume.cheer]);
    expect(Math.max(...fireworks), 'the TV (the phones have silent confetti)').toBe(volume.fireworks);
    expect(Math.max(volume.cheer, volume.fireworks)).toBeLessThan(volume.winner);
    await tv.tap('Play again');
    expect(music(), 'the outro stops for the next game').toEqual([INTRO]);
  });

  it("the Winner's Circle without all six: the wawa", async () => {
    const tv = await open('/?game=pyramid&demo=circle');
    await right(2);
    await t.key('x');
    await tv.see('5 of 6 boxes');
    await t.until('the wawa', () => all('winners-circle-lost.mp3').length);
    expect(all('winners-circle-win.mp3')).toEqual([]);
  });

  it('the outro stops when the sound is turned off', async () => {
    const tv = await open('/?game=pyramid&demo=circlewin');
    await t.key('Enter');
    await tv.see('Play again');
    expect(music()).toEqual([OUTRO]);
    await tv.tap('Sound on');
    expect(music()).toEqual([]);
  });

  it("last time's winner screen stays quiet", async () => {
    const tv = await open('/?game=pyramid&demo=over');
    await tv.see('Play again');
    expect(all(OUTRO)).toEqual([]);
  });

  it('playing alone on a phone: the outro with the cheer for all six boxes', async () => {
    const phone = await open('/?game=pyramid&play=phone', 'Solo');
    expect(music()).toEqual([INTRO]);
    await phone.tap('▶ Play');
    expect(music()).toEqual(['winners-circle-music.mp3']);
    await phone.tap('Got it!');
    for (let i = 0; i < 6; i++) {
      const { run } = JSON.parse(localStorage.getItem('pyramid-solo-v1')).g;
      await phone.type('input', run.items[run.queue[0]]);
      phone.box.querySelector('.solo-form').requestSubmit();
      await t.wait(20);
    }
    await phone.see('All six!');
    expect(music()).toEqual([OUTRO]);
    expect(all(CHEER)).toHaveLength(1);
    await phone.tap('Play again');
    expect(music()).toEqual(['winners-circle-music.mp3']);
  });
});
