// A seeker's spray bottle in Wallflowers. At game night on 2026-12-24 one seeker seemed to spray without end. Nothing
// came out of the empty bottle, but the phone hissed and shook at every tap.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import config from '../games/wallflowers/config.json';

const noises = vi.hoisted(() => []);
vi.mock('../games/wallflowers/sounds.js', async (original) => ({ ...(await original()), play: (name) => noises.push({ name, at: Date.now() }) }));

// Stands in for the 3D engine, because nothing can be drawn in here. Nobody is ever in front of the bottle.
const splashes = vi.hoisted(() => []);
vi.mock('../games/wallflowers/world.js', async (original) => {
  const { Raycaster } = await import('three');
  const { Bud } = await import('../shared/hideseek/bud.js');
  class Stage {
    buds = [];
    house = [];
    constructor(canvas) {
      this.canvas = canvas;
    }
    setPlayers(players) {
      this.buds = players.map((p) => new Bud(p));
    }
    blend() {
      return true;
    }
    aim() {
      return new Raycaster();
    }
    budUnder() {
      return null;
    }
    splash(...at) {
      splashes.push(at);
    }
    loadMap() {}
    tick() {}
    draw() {}
    dispose() {}
  }
  return { ...(await original()), Stage };
});

const { tank, refill } = config.spray;
const buzzes = [];
let t; // the helpers in play.jsx, fresh for every test, like the game itself
beforeEach(() => {
  noises.length = splashes.length = buzzes.length = 0;
  // Time passes as usual, but it can also be put forward: see later().
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['Date', 'performance', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  navigator.vibrate = (ms) => buzzes.push(ms);
});
afterEach(async () => {
  await t.closeAll();
  delete navigator.vibrate;
  vi.useRealTimers();
});
const later = async (ms) => {
  await t.pass(ms);
  await t.wait(5);
};

async function open(address, before) {
  vi.resetModules();
  window.history.replaceState(null, '', address);
  t = await import('./play.jsx');
  await before?.();
  const { default: App } = await import('../games/wallflowers/WallflowersApp.jsx');
  return t.show(<App />);
}

const hisses = () => noises.filter((n) => n.name === 'spray');
const shakes = () => buzzes.filter((ms) => ms === 20).length;
// The button is off when the bottle is empty, but in a browser a finger still gets through to it.
const tap = (button) => button.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));

it('is silent when it’s empty, and gets one spray back at a time', async () => {
  localStorage.setItem('wallflowers-phone-choices', JSON.stringify({ role: 's', bots: 2, map: 'house' }));
  localStorage.setItem('wallflowers-rules-seen', '1');
  const game = await open('/?game=wallflowers&play=phone');
  (await t.until('the start button', () => game.box.querySelector('.phone-start-go'))).click();
  const button = await t.until('the bottle', () => game.box.querySelector('.spray'));
  const bottle = () => button.querySelector('em').textContent;
  const full = '●'.repeat(tank);
  // The computer players hide first. The hunt starts with a full bottle.
  for (let i = 0; i < 80 && !game.text().includes('hidden'); i++) await later(1000);
  await game.see('Go find them!');
  expect(bottle()).toBe(full);

  // Somebody who never stops, with a finger or on a keyboard, for as long as it takes to fill the whole bottle.
  const start = Date.now();
  for (let i = 0; Date.now() < start + (tank * refill + 1) * 1000; i++) {
    if (i % 2) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f' }));
    else tap(button);
    await vi.advanceTimersByTimeAsync(100);
  }
  const at = hisses().map((n) => (n.at - start) / 1000);
  expect(at.slice(0, tank).at(-1), 'all of them right away').toBeLessThan(1);
  // From then on every spray is used the moment it's back.
  const back = at.slice(tank).map((s, i) => s - (i + 1) * refill);
  expect(back.length).toBe(tank);
  expect(Math.min(...back)).toBeGreaterThan(-0.1);
  expect(Math.max(...back)).toBeLessThan(0.4);
  expect([shakes(), splashes.length], 'something came out every time').toEqual([at.length, at.length]);

  // Left alone, it fills up again.
  await later(hisses().at(-1).at + (tank * refill - 1.5) * 1000 - Date.now());
  expect(bottle()).toBe(`${full.slice(1)}○`);
  await later(2000);
  expect(bottle()).toBe(full);
});

// The phone hears from the TV how many are left, and that's a moment late.
it('is silent when it’s empty, also when the TV is slow to answer', async () => {
  const tv = await open('/?game=wallflowers', () => t.phonesOn());
  const { lines } = await import('./fake-peer.js');
  const phones = { Riley: await t.phone('Riley'), Ana: await t.phone('Ana') };
  await tv.tap('Next: how to play');
  await tv.tap('Start round 1');
  const now = (line) => line.log.findLast((m) => m.type === 'state');
  const line = await t.until('the seeker', () => lines.find((l) => now(l)?.extra?.roles?.[now(l).you] === 's' && now(l).extra.phase === 'hide'));
  const { me, you } = now(line);
  const button = await t.until('the bottle', () => phones[me].box.querySelector('.spray'));
  await later(500);
  for (const end of [line, line.other]) {
    const send = end.send.bind(end);
    end.send = (msg) => setTimeout(send, 250, msg);
  }

  for (let i = 0; i < 40; i++) {
    tap(button);
    await later(40);
  }
  await later(600);
  const came = line.log.filter((m) => m.data?.e === 'splash' && m.data.by === you).length;
  expect(came).toBe(tank);
  // Every spray hisses twice: on that phone and on the TV.
  expect([shakes(), hisses().length]).toEqual([came, 2 * came]);
});
