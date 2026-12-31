// How Wallflowers and Prop Hunt make noise (shared/soundbox.js). The small sounds are played from memory, so a laser is
// heard the moment it's fired, and from far away it's quiet on an iPhone too. The songs wait for them.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

let heard; // everything played from memory: { file, from, long, rate, volume, pan, at, stopped }
let players; // every <audio>
let tapped; // may this page make noise?
let gone; // files that aren't there

const node = (more) => ({ ...more, connect: function (to) { return (this.to = to); } });
class Context {
  destination = node();
  get state() {
    return tapped ? 'running' : 'suspended';
  }
  resume() {}
  createGain() {
    return node({ gain: { value: 1 } });
  }
  createStereoPanner() {
    return node({ pan: { value: 0 } });
  }
  createBufferSource() {
    return node({
      playbackRate: { value: 1 },
      start(when, from, long) {
        this.sound = { file: this.buffer.file, from, long, rate: this.playbackRate.value, volume: 1, pan: 0, at: performance.now() };
        for (let n = this.to; n; n = n.to) {
          if (n.gain) this.sound.volume *= n.gain.value;
          if (n.pan) this.sound.pan = n.pan.value;
        }
        heard.push(this.sound);
      },
      stop() {
        this.sound.stopped = true;
      },
    });
  }
}
const real = { AudioContext: window.AudioContext, Audio: globalThis.Audio };
beforeEach(() => {
  heard = [];
  players = [];
  tapped = true;
  gone = [];
  vi.resetModules();
  vi.useFakeTimers({ toFake: ['Date', 'performance', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  window.AudioContext = Context;
  // "/start-3.2.mp3" takes 3.2 seconds. The others take one.
  window.OfflineAudioContext = class {
    decodeAudioData = async (file) => ({ file, duration: Number(/-([\d.]+)\.mp3/.exec(file)?.[1] ?? 1) });
  };
  globalThis.fetch = window.fetch = async (file) => ({ ok: !gone.includes(file), status: 404, arrayBuffer: async () => file });
  globalThis.Audio = window.Audio = class extends EventTarget {
    constructor(file) {
      super();
      Object.assign(this, { src: file, on: false });
      players.push(this);
    }
    async play() {
      if (!tapped || gone.includes(this.src)) throw new Error('no');
      this.on = true;
    }
    pause() {
      this.on = false;
    }
  };
});
afterEach(() => {
  vi.useRealTimers();
  Object.assign(window, real);
  globalThis.Audio = real.Audio;
  delete window.OfflineAudioContext;
});

const built = vi.fn(); // the built-in sound, the same for every slot
const slots = ['zap', 'whistle', 'start'];
async function open(sounds, more) {
  built.mockClear();
  const { soundbox } = await import('../shared/soundbox.js');
  const box = soundbox({ sounds, ...more }, Object.fromEntries(slots.map((s) => [s, built])));
  await vi.advanceTimersByTimeAsync(10); // everything gets loaded
  return box;
}

it('plays the right part of a file, as loud as it should be, and from the right side', async () => {
  const box = await open({ zap: '/zap.mp3#t=0.25,0.75' }, { soundVolume: { zap: 0.5 } });
  box.play('zap', { volume: 0.8, pan: -0.6 });
  expect(heard).toEqual([expect.objectContaining({ file: '/zap.mp3', from: 0.25, long: 0.5, volume: 0.4, pan: -0.6, rate: 1 })]);
  expect(players, 'an iPhone plays these at full volume').toEqual([]);
});
it('takes turns when a sound has a list of files', async () => {
  const box = await open({ zap: ['/a.mp3', '/b.mp3'] });
  for (let i = 0; i < 3; i++) box.play('zap');
  expect(heard.map((s) => s.file)).toEqual(['/a.mp3', '/b.mp3', '/a.mp3']);
});
it('plays everybody’s whistle a bit higher or lower than the others’', async () => {
  const box = await open({ whistle: '/whistle.mp3' });
  for (let voice = 0; voice < 10; voice++) box.play('whistle', { voice });
  const rates = heard.map((s) => s.rate);
  expect(new Set(rates).size).toBe(10);
  expect(Math.min(...rates)).toBeGreaterThan(0.8);
  expect(Math.max(...rates)).toBeLessThan(1.25);
});
it('plays the built-in sound for an empty slot, and for a file that isn’t there', async () => {
  gone = ['/gone.mp3'];
  const box = await open({ zap: '', whistle: '/gone.mp3' });
  box.play('zap', { volume: 0.3 });
  expect(built).toHaveBeenCalledWith({ volume: 0.3 });
  box.play('whistle', { volume: 0.6 });
  await vi.advanceTimersByTimeAsync(10);
  expect(built).toHaveBeenLastCalledWith({ volume: 0.6 });
  expect(heard).toEqual([]);
});
it('says nothing on a page nobody has tapped yet, also not when somebody taps it later', async () => {
  const box = await open({ zap: '/zap-5.mp3' });
  box.play('zap');
  await vi.advanceTimersByTimeAsync(1100);
  expect(heard[0].stopped).toBe(undefined);
  tapped = false;
  box.play('zap');
  await vi.advanceTimersByTimeAsync(1100);
  tapped = true;
  expect(heard[1].stopped).toBe(true);
});

const music = () => players.filter((p) => p.on).map((p) => p.src);
// How long until the song is on, in ms.
async function songAfter(box, round, opt) {
  const stop = box.loop('song', round, opt);
  let ms = 0;
  for (; !music().length && ms < 20000; ms += 50) await vi.advanceTimersByTimeAsync(50);
  stop();
  return ms;
}
it('a song waits for the sound that starts its part of the round', async () => {
  const box = await open({ start: '/start-3.2.mp3', whistle: '/start-60.mp3', song: '/song.mp3' });
  const opt = { wait: 600, after: ['start', 'whistle'] };
  expect(await songAfter(box, 1, opt)).toBe(600);
  box.play('start');
  expect(await songAfter(box, 2, opt)).toBe(3200);
  expect(await songAfter(box, 3, opt), 'that one’s over now').toBe(600);
  box.play('whistle');
  expect(await songAfter(box, 4, opt), 'but not forever').toBe(8000);
});

it('the sound that opens a song comes first, by the same player, and a missing one doesn’t hold up the song', async () => {
  const box = await open({ ice: '/ice.mp3', song: '/song.mp3' }, { musicVolume: { song: 0.5 } });
  const say = (what) => players.forEach((p) => p.dispatchEvent(new Event(what)));
  for (const over of ['ended', 'error']) {
    const stop = box.loop('song', over, { wait: 600, lead: 'ice', once: true });
    await vi.advanceTimersByTimeAsync(20);
    expect(music()).toEqual(['/ice.mp3']);
    expect(players.find((p) => p.on).volume).toBe(1);
    say(over);
    await vi.advanceTimersByTimeAsync(20);
    expect(music()).toEqual(['/song.mp3']);
    expect(players.find((p) => p.on).volume).toBe(0.5);
    stop();
  }
  // Without that sound, the song only waits
  box.loop('song', 'none', { wait: 600, lead: 'nothing', once: true });
  expect(music()).toEqual([]);
  await vi.advanceTimersByTimeAsync(620);
  expect(music()).toEqual(['/song.mp3']);
});

it('the music stays back for as long as a slot says, and longer when it’s played again', async () => {
  vi.resetModules();
  const { soundbox } = await import('../shared/soundbox.js');
  const box = soundbox({ sounds: { step: '/step.mp3', song: '/song.mp3' } }, { step: built }, { over: { step: 1250 } });
  await vi.advanceTimersByTimeAsync(10);
  box.loop('song');
  const loud = () => players.find((p) => p.on).volume;
  for (let k = 0; k < 4; k++) {
    box.play('step');
    await vi.advanceTimersByTimeAsync(200);
    expect(loud()).toBeCloseTo(0.3);
    await vi.advanceTimersByTimeAsync(750);
    expect(loud(), 'until the next step').toBeCloseTo(0.3);
  }
  await vi.advanceTimersByTimeAsync(1500);
  expect(loud()).toBeCloseTo(1);
});
