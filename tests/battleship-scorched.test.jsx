// Scorched Earth in teams (Erick, 2027-01-01: it was there, but somebody couldn't fire it). It used to go to one of the team. For
// a last shot that was always the same one, and the others could only point at a square. When a phone dropped off or came back, it
// went to somebody else in the middle of aiming. Now it's everybody's, and whoever presses FIRE first fires it.
// Here: every way it got stuck, on the screens, and whole battles with phones that come and go. The rest is in
// battleship-teams, battleship-pairs and battleship-last-shot.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BattleshipApp from '../games/battleship/BattleshipApp.jsx';
import BattleshipRemote from '../games/battleship/Remote.jsx';
import { botOrder } from '../games/battleship/bots.js';
import config from '../games/battleship/config.json';
import { mayFire, pairName, publicView, reduce, shares, shipCells, startGame, waitingFor } from '../games/battleship/game.js';
import { closeAll, dice, hostPhone, openPage, phone, phonesOn, show, until } from './play.jsx';

const PAIRS = [['Mom', 'Dad'], ['Leo', 'Zoe'], ['Sam', 'Kim'], ['Tom', 'Amy']];
const pairs = PAIRS.map((members) => ({ name: pairName(members), members }));
const teams = [{ name: 'Blue Fleet', members: ['Mom', 'Dad', 'Ana'] }, { name: 'Red Fleet', members: ['Leo', 'Zoe', 'Sam'] }];
const settings = { level: 'regular', turns: 'all', powers: true, scorched: true, time: 0, size: 'auto', skill: 'normal', seaChoice: 0 };

// Every ship lies in a row of its own (rows 1, 3, 5…). left: { fleet: the only squares that haven't been hit }.
function battle(sides, left = {}, s = {}) {
  const g = startGame({ sides, settings: { ...settings, who: sides === teams ? 'teams' : 'pairs', ...s } });
  return {
    ...g,
    phase: 'aim',
    round: 6,
    turn: 0,
    sides: g.sides.map((side, i) => {
      const ships = g.fleet.map((type, k) => ({ type, x: 0, y: k * 2, v: false }));
      const hits = left[i] ? ships.flatMap((x) => shipCells(x, g.n)).filter((c) => !left[i].includes(c)) : [];
      return { ...side, ships, ready: true, shots: [...side.shots].map((x, c) => (hits.includes(c) ? 'h' : x)).join(''), out: left[i]?.length === 0 ? 4 : null };
    }),
  };
}
// The first fleet is down to one square, and has its Scorched Earth.
const due = (left = {}, sides = pairs, s = {}) => {
  const g = battle(sides, { 0: [0], ...left }, s);
  return { ...g, sides: g.sides.map((x, i) => (i ? x : { ...x, scorched: true, powers: { ...x.powers, scorched: 1 } })) };
};
// Everybody fires, and that's the end of the first fleet, before it got to fire its Scorched Earth.
function sunk(sides = pairs) {
  let g = battle(sides, { 0: [0] });
  for (let k = 0; waitingFor(g).length; k++) {
    const side = waitingFor(g)[0];
    g = reduce(g, { type: 'order', side, to: side ? 0 : 1, by: Object.keys(shares(g, side))[0], cell: k === 2 ? g.n * g.n - 1 : side && g.orders[1]?.length === 1 ? 0 : g.n * g.n - 1 - k });
  }
  g = reduce(reduce(g, { type: 'land' }), { type: 'next', now: Date.now() });
  expect(g).toMatchObject({ phase: 'aim', parting: [0] });
  return g;
}

describe('Scorched Earth in teams: whole battles with phones that come and go', () => {
  afterEach(() => vi.restoreAllMocks());
  it.each([['pairs', pairs], ['teams', teams]])('%s: whoever is there can always fire it', (who, sides) => {
    vi.spyOn(Math, 'random').mockImplementation(dice(who.length));
    const seen = { due: 0, parting: 0, asleep: 0 };
    for (let k = 0; k < 12; k++) {
      let g = battle(sides, {}, { turns: k % 3 ? 'all' : 'one' });
      while (g.phase !== 'over') {
        if (g.phase !== 'aim') {
          g = reduce(reduce(g, { type: 'land' }), { type: 'next', now: 0 });
          continue;
        }
        const i = waitingFor(g)[0];
        const { members } = g.sides[i];
        const online = g.sides.flatMap((s) => s.members.map((m) => m.toLowerCase())).filter(() => Math.random() < 0.6);
        const here = members.filter((m) => online.includes(m.toLowerCase()));
        const view = publicView(g, online).sides[i];
        if (view.due) {
          seen[g.parting.length ? 'parting' : 'due']++;
          if (here.length && !here.includes(members[0])) seen.asleep++;
          for (const m of here) expect([mayFire(g, i, m, 'scorched', online), mayFire(g, i, m, 'shot', online)], `${m} in round ${g.round}, with ${here} there`).toEqual([true, false]);
        }
        // One of the people who are there fires, and when nobody is, the host does it for them.
        const order = botOrder(g, i);
        const able = here.filter((m) => mayFire(g, i, m, order.kind, online));
        if (here.length) expect(able, `somebody of ${here} can fire in round ${g.round}`).not.toEqual([]);
        const next = able.length ? reduce(g, { type: 'order', side: i, ...order, by: able[Math.floor(Math.random() * able.length)] }) : reduce(g, { type: 'auto', side: i });
        expect(next).not.toBe(g);
        g = next;
      }
    }
    for (const [what, times] of Object.entries(seen)) expect(times, what).toBeGreaterThan(2);
  });
});

// ---------------------------------------------------------------- on the screens

const SAVE = 'battleship-save-v1';
const saved = () => JSON.parse(localStorage.getItem(SAVE));
// A canvas that can be painted on (the flat board), so a tap on a phone lands somewhere.
const paper = (canvas) => {
  const own = { canvas, createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), measureText: () => ({ width: 10 }), createPattern: () => ({}) };
  own.createRadialGradient = own.createLinearGradient = own.createConicGradient = () => ({ addColorStop() {} });
  return new Proxy(own, { get: (t, k) => t[k] ?? (() => {}) });
};
const words = (screen) => {
  screen.text = () => screen.box.textContent.replace(/\s+/g, ' ');
  screen.see = (t) => until(`"${t}"`, () => screen.text().includes(t));
  return screen;
};
async function tvWith(g) {
  localStorage.setItem(SAVE, JSON.stringify(g));
  await phonesOn();
  return words(show(<BattleshipApp />));
}
async function join(name, side = 'Mom & Dad') {
  const p = words(await phone(name, { late: true }));
  await p.tap(side);
  await until(`${name} to be in the battle`, () => p.box.querySelector('.bs-play'));
  return p;
}
const label = (cell) => `${'ABCDEFGHIJKLMNOP'[cell % saved().n]}${Math.floor(cell / saved().n) + 1}`;
const fireButton = (p) => p.box.querySelector('.bs-fire').textContent;
// A finger on this square, and off the phone again.
async function aimAt(p, cell) {
  const { n } = saved();
  await until(`the aim on ${label(cell)}`, () => {
    if (fireButton(p)?.endsWith(` ${label(cell)}`)) return true;
    const canvas = p.box.querySelector('.bs-canvas');
    if (!canvas?.stage) return false;
    canvas.stage.pick = () => ({ cell, x: cell % n, y: Math.floor(cell / n) });
    canvas.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, buttons: 1 }));
    return false;
  });
  p.box.querySelector('.bs-canvas').dispatchEvent(new MouseEvent('pointerup', { bubbles: true, button: 0 }));
}
async function fireAt(p, cell) {
  await aimAt(p, cell);
  await p.tap('FIRE');
}
const ordersIn = (count) => until(`${count} shots to be in`, () => saved().orders[0]?.length === count && saved().orders[0]);

const before = HTMLCanvasElement.prototype.getContext;
const { flySeconds, scorchedSeconds } = config;
const seconds = { ...config.showSeconds };
beforeEach(() => {
  HTMLCanvasElement.prototype.getContext = function (kind) {
    return kind === '2d' ? (this.paper ??= paper(this)) : null;
  };
  const box = { left: 0, top: 0, width: 400, height: 700, right: 400, bottom: 700 };
  Object.defineProperties(HTMLCanvasElement.prototype, { clientWidth: { configurable: true, value: box.width }, clientHeight: { configurable: true, value: box.height }, getBoundingClientRect: { configurable: true, value: () => box } });
  Object.assign(config.showSeconds, { miss: 0.3, hit: 0.3, sunk: 0.3, radar: 0.3 });
  Object.assign(config, { flySeconds: 0.05, scorchedSeconds: 0.05 });
});
afterEach(async () => {
  vi.restoreAllMocks();
  await closeAll();
  Object.assign(config.showSeconds, seconds);
  Object.assign(config, { flySeconds, scorchedSeconds });
  HTMLCanvasElement.prototype.getContext = before;
  ['clientWidth', 'clientHeight', 'getBoundingClientRect'].forEach((k) => delete HTMLCanvasElement.prototype[k]);
});

describe('Scorched Earth in teams: on the screens', () => {
  it.each(['Mom', 'Dad'])('a pair that’s been sunk: %s can fire their last shot, with both of them there', async (who) => {
    const tv = await tvWith(sunk());
    const phones = { Mom: await join('Mom'), Dad: await join('Dad') };
    await tv.see('Mom & Dad: one last shot!');
    for (const p of Object.values(phones)) {
      await p.see('One last shot!');
      await p.see('Whoever presses FIRE first fires it.');
    }
    await fireAt(phones[who], 57);
    const shot = await until('it to go off', () => saved().volley?.shots);
    expect(shot).toMatchObject([{ by: who, kind: 'scorched', cell: 57 }]);
    for (const p of Object.values(phones)) await p.see('Your fleet is gone');
  });

  // In round 5 it was the one's, and in round 6 the other one's.
  it.each([5, 6])('a phone that comes back or goes dark doesn’t take it away from whoever is aiming (round %i)', async (round) => {
    const tv = await tvWith({ ...due(), round });
    const dad = await join('Dad');
    await dad.see('You’ve got Scorched Earth!');
    await aimAt(dad, 57);
    const mom = await join('Mom');
    await mom.see('You’ve got Scorched Earth!');
    await aimAt(mom, 80);
    await dad.see('You’ve got Scorched Earth!');
    expect(fireButton(dad)).toBe(`FIRE ${label(57)}`);
    mom.sleep();
    await tv.see('Phones (1)');
    await dad.see('You’ve got Scorched Earth!');
    expect(fireButton(dad)).toBe(`FIRE ${label(57)}`);
    await dad.tap('FIRE');
    expect(await ordersIn(1)).toMatchObject([{ by: 'Dad', kind: 'scorched', cell: 57 }]);
  });

  // The TV only takes the first one. The other phone used to say "Locked on!" for two and a half seconds before it gave up: here
  // that would never end.
  const atOnce = async (...phones) => {
    const own = globalThis.setTimeout;
    vi.spyOn(globalThis, 'setTimeout').mockImplementation((fn, ms, ...more) => own(ms === 2500 ? () => {} : fn, ms, ...more));
    phones.forEach((p) => p.box.querySelector('.bs-fire').click());
  };
  it('both press FIRE at the same moment: one fires it, and the other one goes on with a missile', async () => {
    await tvWith(due());
    const mom = await join('Mom');
    const dad = await join('Dad');
    await aimAt(mom, 50);
    await aimAt(dad, 80);
    await atOnce(mom, dad);
    await dad.see('Mom fired Scorched Earth!');
    await mom.see('Locked on!');
    // His square was for Scorched Earth, so he isn't one tap away from a missile there.
    await dad.see('Take aim!');
    expect(fireButton(dad).trim()).toBe('FIRE');
    await fireAt(dad, 80);
    expect(await ordersIn(2)).toMatchObject([{ by: 'Mom', kind: 'scorched', cell: 50 }, { by: 'Dad', kind: 'shot', cell: 80 }]);
  });
  it('both fire at the same square at the same moment: the second one hears why, and picks another one', async () => {
    await tvWith(battle(pairs));
    const mom = await join('Mom');
    const dad = await join('Dad');
    await aimAt(mom, 57);
    await aimAt(dad, 57);
    await atOnce(mom, dad);
    await dad.see('A teammate is firing there already.');
    await fireAt(dad, 58);
    expect(await ordersIn(2)).toMatchObject([{ by: 'Mom', cell: 57 }, { by: 'Dad', cell: 58 }]);
  });

  it('the ocean of a fleet that’s been sunk says so, with a way back to aiming', async () => {
    await tvWith(due({ 2: [] }));
    const dad = await join('Dad');
    await aimAt(dad, 57);
    await dad.tap('Sam ☠️');
    await dad.see('This fleet is sunk ☠️');
    expect(dad.text()).not.toMatch(/FIRE|Tap a square/);
    await dad.tap('Back to aiming');
    await dad.see('You’ve got Scorched Earth!');
    expect(fireButton(dad), 'still where he was aiming').toBe(`FIRE ${label(57)}`);
    await dad.tap('My fleet');
    await dad.see('This is your own fleet');
    await dad.tap('Back to aiming');
    await dad.tap('FIRE');
    expect(await ordersIn(1)).toMatchObject([{ by: 'Dad', to: 1, kind: 'scorched', cell: 57 }]);
  });

  it('the host fires for one of them: it stays with the one who’s aiming it', async () => {
    await tvWith(due());
    const mom = await join('Mom');
    await join('Dad');
    const host = words(await hostPhone(BattleshipRemote));
    await aimAt(mom, 57);
    await host.see('shoots at a random square');
    await host.tap('Fire for Dad');
    expect(await ordersIn(1)).toMatchObject([{ by: 'Dad', kind: 'shot' }]);
    // She's the last of the two, so now the host would fire it.
    await host.see('fires Scorched Earth (☄️) somewhere at random');
    await mom.see('You’ve got Scorched Earth!');
    expect(fireButton(mom)).toBe(`FIRE ${label(57)}`);
    await mom.tap('FIRE');
    expect((await ordersIn(2))[1]).toMatchObject({ by: 'Mom', kind: 'scorched', cell: 57 });
  });

  it('a partner who points at another ocean isn’t a “Your team says:” with nothing behind it', async () => {
    await tvWith(battle(pairs, {}, { turns: 'one' }));
    const mom = await join('Mom');
    const dad = await join('Dad');
    await mom.tap('Sam');
    await dad.see('Mom is aiming.');
    await aimAt(dad, 30);
    await dad.tap('Point at');
    await dad.see(`✅ Mom sees ${label(30)}`);
    expect(mom.text()).not.toContain('Your team says:');
    await mom.tap('Leo');
    await mom.see(`Your team says: Dad ${label(30)}`);
  });

  // Nothing has a size in here. In a real browser, the ocean got so small on an iPhone SE that a square was 8 pixels wide.
  it('on a phone that isn’t tall, the locked weapons make room for the ocean', async () => {
    const css = readFileSync('games/battleship/battleship.css', 'utf8');
    const height = css.match(/@media \(max-height: (\d+)em\) \{ \.bs-powers\.locked \{ display: none; \} \}/)?.[1];
    expect(height * 16, 'an iPhone SE is 667 high').toBeGreaterThanOrEqual(667);
    await tvWith(due());
    const mom = await join('Mom');
    await mom.see('You’ve got Scorched Earth!');
    expect(mom.box.querySelector('.bs-powers').className).toContain('locked');
    await fireAt(mom, 50);
    await mom.see('Take aim!');
    expect(mom.box.querySelector('.bs-powers').className).not.toContain('locked');
  });
});

describe('Scorched Earth in teams: alone on a phone', () => {
  it.each([['pairs', ['Dad']], ['teams', ['Dad', 'Ana']]])('&demo=scorched&who=%s: the pretend teammates fire their own shots, and leave it to you', async (who, others) => {
    const root = await openPage(`/?game=battleship&play=phone&demo=scorched&who=${who}`);
    const fired = () => root.querySelector('.bs-ours')?.textContent ?? '';
    await until('Scorched Earth', () => root.textContent.includes('You’ve got Scorched Earth!'));
    await until(`${others} to fire`, () => others.every((m) => fired().includes(m)));
    expect(fired()).not.toContain('☄️');
    expect(root.textContent).toContain('You’ve got Scorched Earth!');
  });
  it('&demo=last: a fleet that’s been sunk, on a phone and on the TV', async () => {
    for (const who of ['pairs', 'teams']) {
      const root = await openPage(`/?game=battleship&play=phone&demo=last&who=${who}`);
      await until('the last shot', () => root.textContent.includes('One last shot!') && root.querySelector('.bs-fire.go'));
    }
    const tv = await openPage('/?game=battleship&demo=last&who=pairs');
    await until('the last shot', () => tv.textContent.includes('Mom & Dad: one last shot!'));
  });
});
