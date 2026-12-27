// A seeker's spray bottle in Wallflowers, and what a spray does to a hider. At game night on 2026-12-24 one seeker seemed to
// spray without end. Nothing came out of the empty bottle, but the phone hissed and shook at every tap.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import config from '../games/wallflowers/config.json';

const noises = vi.hoisted(() => []);
vi.mock('../games/wallflowers/sounds.js', async (original) => ({ ...(await original()), play: (name) => noises.push({ name, at: Date.now() }) }));

// Stands in for the 3D engine, because nothing can be drawn in here. Nobody is in front of the bottle, unless a test puts
// somebody there.
const splashes = vi.hoisted(() => []);
const front = vi.hoisted(() => ({ who: null }));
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
    blend(i, a) {
      this.buds[i].fill([a.x, a.z, 0].map((v) => Math.round(v * 9) % 256)); // another color in every spot
      return true;
    }
    aim() {
      return new Raycaster();
    }
    budUnder(x, y, reach, among) {
      return among.includes(front.who) ? { i: front.who, distance: 1 } : null;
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
  front.who = null;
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

// You seek, on your own phone. The computer players hide first, and then the hunt starts with a full bottle.
async function solo(choose) {
  localStorage.setItem('wallflowers-phone-choices', JSON.stringify({ role: 's', bots: 2, map: 'house' }));
  localStorage.setItem('wallflowers-rules-seen', '1');
  const game = await open('/?game=wallflowers&play=phone');
  await t.until('the start button', () => game.box.querySelector('.phone-start-go'));
  await choose?.(game);
  game.box.querySelector('.phone-start-go').click();
  const button = await t.until('the bottle', () => game.box.querySelector('.spray'));
  for (let i = 0; i < 80 && !game.text().includes('hidden'); i++) await later(1000);
  await game.see('Go find them!');
  return { game, button, bottle: () => button.querySelector('em').textContent };
}

const row = (game) => [...game.box.querySelectorAll('.phone-start-row')].find((o) => o.textContent.startsWith('Your spray bottle'));
const chosen = (game) => row(game).querySelector('[aria-pressed="true"]').textContent;

it('never runs out with unlimited sprays', async () => {
  const { game, button, bottle } = await solo(async (start) => {
    expect(chosen(start), 'how it always was').toBe(`${tank} sprays, then it refills`);
    await start.tap('Unlimited sprays');
    expect(chosen(start)).toContain('Unlimited sprays');
    // It's about your own bottle, so it isn't there when all you do is hide.
    await start.tap('🌱 Hide');
    expect(row(start)).toBeUndefined();
    await start.tap('🔎 Seek');
  });
  expect(bottle()).toBe('∞');
  // Somebody who never stops, for longer than any bottle would last.
  const many = tank * 10;
  for (let i = 0; i < many; i++) {
    if (i % 2) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f' }));
    else tap(button);
    await vi.advanceTimersByTimeAsync(100);
    expect(button.disabled).toBe(false);
  }
  expect([hisses().length, shakes(), splashes.length], 'something came out every time').toEqual([many, many, many]);
  expect(bottle()).toBe('∞');
  expect(game.text()).toContain('hidden');
});

it('is silent when it’s empty, and gets one spray back at a time', async () => {
  const { button, bottle } = await solo();
  const full = '●'.repeat(tank);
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

// A TV and two phones, on slow Wi-Fi. The seeker taps 40 times in 2 seconds. Returns how many sprays came out.
async function fastFinger(setup) {
  const tv = await open('/?game=wallflowers', () => t.phonesOn());
  const { lines } = await import('./fake-peer.js');
  const phones = { Riley: await t.phone('Riley'), Ana: await t.phone('Ana') };
  await setup?.(tv);
  await tv.tap('Next: how to play');
  const rules = tv.text();
  await t.startRound(tv, 'Start round 1');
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
  // Every spray hisses twice: on that phone and on the TV.
  expect([shakes(), hisses().length]).toEqual([came, 2 * came]);
  return { came, rules };
}

const box = (tv) => [...tv.box.querySelectorAll('.wf-option')].find((o) => o.textContent.startsWith('Unlimited sprays for seekers')).querySelector('input');

it('never runs out with unlimited sprays, also when the TV is slow to answer', async () => {
  const { came, rules } = await fastFinger(async (tv) => {
    expect(box(tv).checked, 'off unless somebody turns it on').toBe(false);
    box(tv).click();
    await later(50);
    expect(box(tv).checked).toBe(true);
  });
  expect(JSON.parse(localStorage.getItem('wallflowers-settings-v1')).endless, 'remembered for the next game').toBe(true);
  expect(came).toBe(40);
  expect(rules).toContain('The bottle never runs out!');
  expect(rules).not.toContain('refills');
});

// The phone hears from the TV how many are left, and that's a moment late.
it('is silent when it’s empty, also when the TV is slow to answer', async () => {
  const { came, rules } = await fastFinger();
  expect(came).toBe(tank);
  expect(rules).toContain(`The bottle holds ${tank} and refills slowly`);
  expect(rules).not.toContain('never runs out');
});

// ---- how many sprays it takes to get somebody out is up to setup

// A game with a phone for everybody: { tv, phones, game (what the phones know about it), who (everybody with that role) }.
const names = ['Riley', 'Ana', 'Ben'];
async function together(settings) {
  if (settings) localStorage.setItem('wallflowers-settings-v1', JSON.stringify({ map: 'house', seekers: 1, rounds: 1, hide: 60, seek: 120, ...settings }));
  const tv = await open('/?game=wallflowers', () => t.phonesOn());
  const { lines } = await import('./fake-peer.js');
  const phones = [];
  for (const name of names) phones.push(await t.phone(name));
  const game = () => lines.find((l) => l.log.some((m) => m.me === names[0])).log.findLast((m) => m.type === 'state').extra;
  const who = (role) => names.map((_, i) => i).filter((i) => game().roles[i] === role);
  return { tv, phones, game, who };
}
// Everybody hides right where they start, so the seeker is close enough to all of them.
async function hunt({ tv, phones, who }) {
  await t.startRound(tv, 'Start round 1');
  await t.until('everybody in the house', () => phones.every((p) => p.box.querySelector('.wf-play')));
  for (const i of who('h')) await phones[i].tap('[aria-label="I\'m hidden"]');
  await later(4500);
  await tv.see('2 still hidden');
}
async function spray(phone, i) {
  front.who = i;
  tap(phone.box.querySelector('.spray'));
  await later(150);
}
const count = (name) => noises.filter((n) => n.name === name).length;

it('out after as many sprays as setup says, with a moment to run after each one', { timeout: 60000 }, async () => {
  const all = await together();
  const { tv, phones, game, who } = all;
  const select = [...tv.box.querySelectorAll('.wf-option')].find((o) => o.textContent.startsWith('A hider is out after')).querySelector('select');
  expect(select.selectedOptions[0].textContent, 'how it always was').toBe('1 spray');
  expect([...select.options].map((o) => Number(o.value))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, '3');
  select.dispatchEvent(new Event('change', { bubbles: true }));
  await later(50);
  await tv.tap('Next: how to play');
  await tv.see('3 sprays and you’re out');
  expect(tv.text()).not.toContain('Whoever gets sprayed is out');
  const { default: Remote } = await import('../games/wallflowers/Remote.jsx');
  const host = await t.hostPhone(Remote);
  await hunt(all);

  const [s] = who('s');
  const [h, other] = who('h');
  expect(phones[h].text()).toContain('🌱 ❤️❤️❤️');
  await phones[h].tap('Paint');
  await phones[h].see('Done painting');
  noises.length = 0;
  await spray(phones[s], h);
  await phones[h].see('Sprayed! Run, and hide somewhere else! 2 more and you’re out');
  expect(phones[h].text()).toContain('🌱 ❤️❤️🖤');
  expect(phones[h].text(), 'nobody can run with the paints open').not.toContain('Done painting');
  expect(phones[s].text()).toContain(`You sprayed ${names[h]}! 2 more to go`);
  await tv.see(`💦 ${names[h]} got sprayed! 2 more to go`);
  expect(tv.text()).toContain('💧1/3');
  await host.see('💧1/3');
  expect([game().roles[h], game().found, count('hit'), count('found')]).toEqual(['h', {}, 3, 0]); // both phones and the TV

  // The rest of the bottle right away doesn't count. Only one of them, so there's something left for later.
  await spray(phones[s], h);
  expect(phones[s].text()).toContain(`${names[h]} just got sprayed. Wait a second!`);
  expect(game().hits).toEqual({ [h]: 1 });

  await later(config.spray.shield * 1000);
  await spray(phones[s], h);
  await phones[h].see('One more and you’re out');
  expect(game().hits).toEqual({ [h]: 2 });
  await later(config.spray.shield * 1000);
  await spray(phones[s], h);
  await phones[h].see(`You were found by ${names[s]}`);
  expect(phones[s].text()).toContain(`You got ${names[h]}!`);
  await tv.see(`💦 ${names[h]} is out!`);
  expect([game().roles[h], game().roles[other], game().found[h].by]).toEqual(['x', 'h', s]);

  // Sprayed once, and that's how it stays: never found.
  await later(4000);
  await spray(phones[s], other);
  await later(181000);
  await tv.see('The hiders win!');
  const { find, survived, every } = config.points;
  expect(game().gained[s], 'nothing for somebody who got away').toBe(find);
  expect(game().gained[other]).toBe(180 / every + survived);
});

it('one spray and you’re out, unless setup says something else', async () => {
  const all = await together({ sprays: undefined });
  const { tv, phones, game, who } = all;
  await tv.tap('Next: how to play');
  await tv.see('Whoever gets sprayed is out and watches.');
  await hunt(all);
  const [s] = who('s');
  const [h] = who('h');
  expect(phones[h].text()).toContain('🌱 Hider');
  await spray(phones[s], h);
  await phones[h].see(`You were found by ${names[s]}`);
  expect([game().roles[h], count('hit')]).toEqual(['x', 0]);
  await tv.see('1 still hidden');
});

it('a computer hider who gets sprayed runs, hides somewhere else and paints itself again', async () => {
  localStorage.setItem('wallflowers-phone-choices', JSON.stringify({ role: 's', bots: 2, map: 'house', sprays: 5 }));
  localStorage.setItem('wallflowers-rules-seen', '1');
  const game = await open('/?game=wallflowers&play=phone');
  (await t.until('the start button', () => game.box.querySelector('.phone-start-go'))).click();
  await t.until('the bottle', () => game.box.querySelector('.spray'));
  for (let i = 0; i < 80 && !game.text().includes('hidden'); i++) await later(1000);
  const me = await t.until('me', () => window.__wf?.p && window.__wf);
  const who = await t.until('the hiders', () => Math.max(0, me.far.findIndex((a, i) => i > 0 && a)));
  const at = { ...me.far[who] };
  const skin = me.skins[who];
  // Up to them in a few hops: the TV doesn't believe anybody who's suddenly at the other end of the house.
  for (let far = Infinity; far > 1; await later(400)) {
    far = Math.hypot(at.x - me.p.x, at.z - me.p.z);
    const hop = Math.min(1, 2 / far);
    Object.assign(me.p, { x: me.p.x + (at.x - me.p.x) * hop, z: me.p.z + (at.z - me.p.z) * hop, y: 0, vy: 0 });
  }
  await spray(game, who);
  await game.see('4 more to go');
  await later(400);
  expect(me.far[who].mv, 'on the run').toBe(1);
  for (let i = 0; i < 40 && (me.far[who].mv || me.skins[who] === skin); i++) await later(1000);
  expect(me.far[who].mv).toBe(0);
  expect(me.far[who].pose).not.toBe('stand');
  expect(Math.hypot(me.far[who].x - at.x, me.far[who].z - at.z)).toBeGreaterThan(4);
  expect(me.skins[who], 'the paint from before').not.toBe(skin);
});
