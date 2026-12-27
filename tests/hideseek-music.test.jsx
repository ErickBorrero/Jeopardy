// The music of Wallflowers and Prop Hunt, through whole games: every part of a round has its own songs, they take turns,
// and nobody's whistle gets lost in them.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import wallflowers from '../games/wallflowers/config.json';
import prophunt from '../games/prophunt/config.json';

// rules: what's on the screen with the rules. hiding: what the TV says while they hide.
const GAMES = {
  wallflowers: { config: wallflowers, load: () => import('../games/wallflowers/WallflowersApp.jsx'), rules: 'Strike a pose', hiding: 'Hiders are painting' },
  prophunt: { config: prophunt, load: () => import('../games/prophunt/PropHuntApp.jsx'), rules: 'Hiders turn into things', hiding: 'Pick a thing!' },
};

// The pretend browser has no canvas. All that matters here is how much noise the fireworks are told to make.
const fireworks = vi.hoisted(() => []);
vi.mock('../shared/components/Celebration.jsx', () => ({
  default: ({ sound, volume = 1 }) => {
    fireworks.push(sound ? volume : 0);
    return null;
  },
}));

const short = (url) => String(url).split('/').pop().replace('.mp3', '');
let t; // the helpers in play.jsx, fresh for every test, like the game itself
let players; // every <audio> the game has made
let allowed; // may a page make noise? Not until somebody taps it
const RealAudio = globalThis.Audio;
beforeEach(() => {
  players = [];
  allowed = true;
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
      this.readyState = 0;
    }
    async play() {
      if (!allowed) throw new Error('NotAllowedError');
      if (!this.readyState) {
        this.readyState = 4;
        this.dispatchEvent(new Event('loadedmetadata'));
      }
      if (!this.on) this.since = Date.now();
      this.on = true;
    }
    pause() {
      this.on = false;
    }
    // The song is over.
    finish() {
      if (this.loop) {
        this.currentTime = 0;
        return;
      }
      this.on = false;
      this.dispatchEvent(new Event('ended'));
    }
  };
});
afterEach(async () => {
  await t.closeAll();
  globalThis.Audio = window.Audio = RealAudio;
  delete document.hidden;
  vi.useRealTimers();
});

const isMusic = (a) => /-music(-\d)?$/.test(a.file);
const song = () => players.find((a) => a.on && isMusic(a));
const music = () => players.filter((a) => a.on && isMusic(a)).map((a) => a.file).join(' + ');
// Put all the clocks forward.
const later = async (ms) => {
  await t.pass(ms);
  await t.wait(20);
};

describe.each(Object.entries(GAMES))('%s', (game, { config, load, rules, hiding }) => {
  const files = (slot) => [config.sounds[slot]].flat().map(short);
  // Some songs may only be used by a game that says whose they are.
  const credited = (screen) => {
    const lines = [config.musicCredit].flat().filter(Boolean);
    expect(lines.filter((line) => !screen.text().includes(line))).toEqual([]);
  };
  async function open(more = '', before) {
    vi.resetModules();
    window.history.replaceState(null, '', `/?game=${game}${more}`);
    t = await import('./play.jsx');
    await before?.();
    const { default: App } = await load();
    const screen = t.show(<App />);
    await t.wait(30);
    return screen;
  }
  const settings = (more) => localStorage.setItem(`${game}-settings-v1`, JSON.stringify({ map: 'house', seekers: 1, rounds: 1, hide: 180, seek: 300, whistle: 'normal', ...more }));

  it('a whole game on the TV: each part of a round has its own songs, and every round starts with the next one', async () => {
    settings({ rounds: 3 });
    const tv = await open('', () => t.phonesOn());
    await t.phone('Ava');
    await tv.tap('Add a computer player');
    await tv.tap('Add a computer player');
    expect(music()).toBe(files('intro')[0]);
    expect(song().volume).toBe(config.musicVolume.intro);
    credited(tv);
    song().currentTime = 33;
    await tv.tap('Next: how to play');
    await tv.see(rules);
    expect([music(), song().currentTime], 'the rules don’t start the song over').toEqual([files('intro')[0], 33]);

    const [hide, hunt] = [files('hide'), files('hunt')];
    expect(hide.length, 'more than one song to hide to').toBeGreaterThan(1);
    expect(hunt.length, 'more than one song to hunt to').toBeGreaterThan(1);
    // Tap a button that starts or ends a part of the round. That has a sound of its own, which comes first.
    const next = async (button, words) => {
      const tapped = Date.now();
      await tv.tap(button);
      await tv.see(words);
      await later(1300);
      expect(song().since - tapped, `the music after "${button}"`).toBeGreaterThan(500);
    };
    for (let round = 0; round < 3; round++) {
      // First the vote on the map, with a song of its own from the top.
      await tv.tap(round ? 'Next round' : 'Start round 1');
      await tv.see('Vote for a map!');
      expect([round, music(), song().currentTime]).toEqual([round, files('vote')[round % files('vote').length], 0]);
      expect(song().volume).toBe(config.musicVolume.vote);
      song().currentTime = 7;
      await tv.tap('Count the votes now');
      expect([music(), song().currentTime], 'it goes on while the winner is up').toEqual([files('vote')[round % files('vote').length], 7]);
      await next('Go now', hiding);
      expect([round, music(), song().currentTime]).toEqual([round, hide[round % hide.length], 0]);
      expect(song().volume).toBe(config.musicVolume.hide);
      song().currentTime = 50;
      await next('Start the hunt now', 'End round');
      expect([round, music(), song().currentTime]).toEqual([round, hunt[round % hunt.length], 0]);
      await next('End round', 'Next spot');
      expect(music()).toBe(files('reveal')[round % files('reveal').length]);
    }

    fireworks.length = 0;
    await tv.tap('Final results');
    await tv.see('Play again');
    expect(music()).toBe(files('winner')[0]);
    expect(song().volume).toBe(config.musicVolume.winner);
    // All three at once. At full volume the cheer and the fireworks drown out the song.
    expect(players.filter((a) => a.file === 'crowd-cheer-and-applause').map((a) => a.volume)).toEqual([config.musicVolume.cheer]);
    expect(Math.max(...fireworks)).toBe(config.musicVolume.fireworks);
    expect(Math.max(config.musicVolume.cheer, config.musicVolume.fireworks)).toBeLessThan(config.musicVolume.winner);

    // The winner song used to go on over the next game, and the sound button didn't stop it.
    await tv.tap('Sound on');
    expect(music()).toBe('');
    await tv.tap('Sound off');
    expect(music()).toBe(files('winner')[0]);
    await t.startRound(tv, 'Play again');
    await later(1300);
    expect(music()).toBe(hide[3 % hide.length]);
  });

  it('the winner song plays once', async () => {
    settings();
    const tv = await open('', () => t.phonesOn());
    await t.phone('Ava');
    await tv.tap('Add a computer player');
    for (const button of ['Next: how to play', 'Start round 1', 'Count the votes now', 'Go now', 'Start the hunt now', 'End round', 'Final results']) await tv.tap(button);
    expect(music()).toBe(files('winner')[0]);
    song().finish();
    await later(3000);
    expect(music()).toBe('');
    await tv.tap('Sound on');
    await tv.tap('Sound off');
    await later(3000);
    expect(music(), 'not again when the sound comes back on').toBe('');
  });

  it('the hunt: one song after the other, quieter for a moment when somebody whistles', async () => {
    settings();
    const tv = await open('', () => t.phonesOn());
    await t.phone('Ava');
    await tv.tap('Add a computer player');
    await tv.tap('Next: how to play');
    // Ava seeks. A computer player would find somebody who doesn't move, and that ends the hunt.
    const dice = vi.spyOn(Math, 'random').mockReturnValue(0);
    await t.startRound(tv, 'Start round 1');
    dice.mockRestore();
    await tv.tap('Start the hunt now');
    await later(700);
    const hunt = files('hunt');
    for (const name of [...hunt.slice(1), ...hunt]) {
      song().finish();
      expect([music(), song().currentTime]).toEqual([name, 0]);
    }
    const full = config.musicVolume.hunt;
    const volumes = [];
    // One hider, so one whistle every 20 to 30 seconds.
    for (let i = 0; i < 310; i++) {
      await vi.advanceTimersByTimeAsync(100);
      if (song()) volumes.push(song().volume);
    }
    const soft = volumes.filter((v) => v < full * 0.4).length / 10;
    expect(volumes[0]).toBe(full);
    expect(Math.min(...volumes)).toBeCloseTo(full * 0.3);
    expect(soft, 'seconds that it’s quiet').toBeGreaterThan(0.5);
    expect(soft, 'seconds that it’s quiet').toBeLessThan(2.5);
    await later(1500);
    expect(song().volume, 'back to normal').toBeCloseTo(full);
  });

  it('on a phone: blocked music starts with the first tap, and carries on after the phone was put away', async () => {
    allowed = false;
    localStorage.setItem(`${game}-rules-seen`, '1');
    localStorage.setItem(`${game}-phone-choices`, JSON.stringify({ role: 'h', bots: 2, map: 'house', hide: 180, rounds: 1 }));
    const phone = await open('&play=phone');
    await t.wait(20);
    expect(music()).toBe('');
    allowed = true;
    window.dispatchEvent(new Event('touchend'));
    await t.wait(20);
    expect(music()).toBe(files('intro')[0]);

    credited(phone);

    await phone.tap('Play');
    await later(700);
    expect(music()).toBe(files('hide')[0]);
    song().currentTime = 41;
    const look = async (hidden) => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
      document.dispatchEvent(new Event('visibilitychange'));
      await t.wait(30);
    };
    await look(true);
    expect(music()).toBe('');
    await look(false);
    expect([music(), song().currentTime]).toEqual([files('hide')[0], 41]);
    // An iPhone only lets a player go on by itself if a tap started it: there has to be just one.
    expect(players.filter((a) => a.file && isMusic(a)).length).toBe(1);
    phone.box.querySelector('.here-leave')?.click();
    await t.wait(50);
  });
});
