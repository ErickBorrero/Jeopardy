// Battleship's hidden extra (Erick's idea, 2026-12-27): in a free-for-all, somebody who's ganged up on in a round gets a free
// special to use in the next one. Only their own phone says so.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BattleshipApp from '../games/battleship/BattleshipApp.jsx';
import BattleshipRemote from '../games/battleship/Remote.jsx';
import { botOrder } from '../games/battleship/bots.js';
import config from '../games/battleship/config.json';
import { SPECIALS, canRefill, publicView, reduce, secretFor, shipCells, startGame, waitingFor } from '../games/battleship/game.js';
import { howTo } from '../games/battleship/parts.jsx';
import { closeAll, dice, hostPhone, openPage, phone, phonesOn, show, until } from './play.jsx';

const START = { radar: 2, bomb: 1, torpedo: 1 };
const names = ['Mom', 'Dad', 'Ana', 'Leo', 'Eva', 'Tom'];
// Everybody's ships lie in rows 1, 3, 5…, and nothing is hit yet but what's not in left[i].
function battle(count, s = {}, left = {}) {
  const g = startGame({ sides: names.slice(0, count).map((name) => ({ name })), settings: { who: 'ffa', level: 'regular', powers: true, scorched: false, turns: 'all', time: 0, skill: 'normal', seaChoice: 0, ...s } });
  const sides = g.sides.map((side, i) => {
    const ships = g.fleet.map((type, k) => ({ type, x: 0, y: k * 2, v: false }));
    const hits = left[i] ? ships.flatMap((x) => shipCells(x, g.n)).filter((c) => !left[i].includes(c)) : [];
    return { ...side, ships, ready: true, shots: [...side.shots].map((x, c) => (hits.includes(c) ? 'h' : x)).join('') };
  });
  return { ...g, sides, phase: 'aim', round: 5, turn: 0 };
}
// Open water that nobody has fired at yet.
const water = (g, to) => g.sides[to].shots.lastIndexOf('.');
// One round: at[i] is who side i aims at, or [who, the order].
function fire(g, at) {
  return Object.entries(at).reduce((x, [side, a]) => {
    const [to, o] = Array.isArray(a) ? a : [a, {}];
    const next = reduce(x, { type: 'order', side: Number(side), to, cell: water(x, to), ...o });
    expect(next, `side ${side} fires at ${to}`).not.toBe(x);
    return next;
  }, g);
}
const land = (g, at) => reduce(fire(g, at), { type: 'land' });
const round = (g, at) => reduce(land(g, at), { type: 'next', now: 0 });
const count = (side) => SPECIALS.reduce((n, k) => n + side.powers[k], 0);
const gifted = (g) => g.sides.map((s, i) => (s.gift ? i : -1)).filter((i) => i >= 0);

describe('Battleship: whoever is ganged up on gets a free special', () => {
  it('before the next round, on top of what they have', () => {
    const g = round(battle(4), { 0: 1, 1: 0, 2: 0, 3: 0 });
    expect(g.phase).toBe('aim');
    expect(gifted(g)).toEqual([0]);
    const { gift, powers } = g.sides[0];
    // They haven't used any, so it's one of the two they only have one of.
    expect(['bomb', 'torpedo']).toContain(gift);
    expect(powers).toEqual({ ...START, [gift]: 2 });
    g.sides.slice(1).forEach((s) => expect(s.powers).toEqual(START));
    // And they can fire it right away.
    expect(land(g, { 0: [1, { kind: gift }], 1: 2, 2: 3, 3: 1 }).sides[0]).toMatchObject({ powers: START, gift: null });
  });

  // Erick's rule: five of the others with six fleets, four with five, three with four, and nothing anymore with three.
  it('it takes everybody else who’s still afloat', () => {
    const at0 = (n, k) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, i === 0 ? 1 : i <= k ? 0 : i === 1 ? 2 : 1]));
    for (const n of [4, 5, 6]) for (let k = 1; k < n; k++) expect(gifted(round(battle(n), at0(n, k))).includes(0), `${k} of ${n - 1}`).toBe(k === n - 1);
  });
  it('whoever is out doesn’t have to join in, until only three are left', () => {
    const g = battle(6);
    [4, 5].forEach((i) => (g.sides[i].out = 3));
    expect(gifted(round(g, { 0: 1, 1: 0, 2: 0, 3: 0 }))).toEqual([0]);
    g.sides[3].out = 4;
    let x = g;
    for (let i = 0; i < 4; i++) x = round(x, { 0: 1, 1: 0, 2: 0 });
    expect(gifted(x)).toEqual([]);
    expect(count(x.sides[0])).toBe(4);
    // Nor in a battle that starts with three.
    expect(gifted(round(battle(3), { 0: 1, 1: 0, 2: 0 }))).toEqual([]);
  });
  it('config.json says from how many fleets on, or turns it off', () => {
    const { gangUp } = config;
    const at0 = { 0: 1, 1: 0, 2: 0, 3: 0 };
    try {
      expect(gangUp).toBe(4);
      config.gangUp = 5;
      expect(gifted(round(battle(4), at0))).toEqual([]);
      config.gangUp = 3;
      expect(gifted(round(battle(3), { 0: 1, 1: 0, 2: 0 }))).toEqual([0]);
      config.gangUp = 2;
      const two = battle(3);
      two.sides[2].out = 3;
      expect(gifted(round(two, { 0: 1, 1: 0 })), 'never with two').toEqual([]);
      config.gangUp = false;
      expect(gifted(round(battle(4), at0))).toEqual([]);
    } finally {
      config.gangUp = gangUp;
    }
  });
  it('a radar and a miss count too, not only hits', () => {
    expect(gifted(round(battle(4), { 0: 1, 1: [0, { kind: 'radar' }], 2: [0, { cell: 0 }], 3: 0 }))).toEqual([0]);
  });
  it('again when it happens again, and what isn’t used stays', () => {
    const at0 = { 0: 1, 1: 0, 2: 0, 3: 0 };
    let g = battle(4);
    for (let i = 1; i <= 3; i++) {
      g = round(g, at0);
      expect(count(g.sides[0])).toBe(4 + i);
      expect(gifted(g)).toEqual([0]);
    }
    g = round(g, { 0: 1, 1: 2, 2: 3, 3: 1 });
    expect(g.sides[0]).toMatchObject({ gift: null });
    expect(count(g.sides[0])).toBe(7);
  });
  it('is one they’re short of', () => {
    for (const [powers, kinds] of [[{ radar: 0, bomb: 1, torpedo: 1 }, ['radar']], [{ radar: 1, bomb: 0, torpedo: 1 }, ['bomb']], [{ radar: 0, bomb: 0, torpedo: 0 }, SPECIALS]]) {
      const got = new Set();
      for (let i = 0; i < 60; i++) {
        const g = battle(4);
        g.sides[0].powers = { ...powers };
        got.add(round(g, { 0: 1, 1: 0, 2: 0, 3: 0 }).sides[0].gift);
      }
      expect([...got].sort()).toEqual([...kinds].sort());
    }
  });

  it('when sides take turns, a round is everything between two shots of your own', () => {
    const turns = (g, list) => list.reduce((x, [side, to]) => round({ ...x, turn: side }, { [side]: to }), g);
    let g = turns(battle(4, { turns: 'one' }), [[0, 1], [1, 0], [2, 0]]);
    expect(gifted(g)).toEqual([]);
    g = turns(g, [[3, 0]]);
    expect(gifted(g)).toEqual([0]);
    expect(gifted(turns(battle(4, { turns: 'one' }), [[1, 0], [2, 0], [0, 1], [3, 0]])), 'their own shot starts a new round').toEqual([]);
  });
  it('not one on one, in teams or in Classic', () => {
    const at0 = { 0: 1, 1: 0, 2: 0, 3: 0 };
    expect(gifted(round(battle(4, { powers: false }), at0))).toEqual([]);
    for (const who of ['duel', 'teams']) expect(gifted(round(battle(4, { who }), at0))).toEqual([]);
  });
});

describe('Battleship: a free special and everything else', () => {
  const at0 = { 0: 1, 1: 0, 2: 0, 3: 0 };
  it('somebody who’s sunk in that round gets nothing', () => {
    const g = land(battle(4, {}, { 0: [0] }), { ...at0, 1: [0, { cell: 0 }] });
    expect(g.sides[0]).toMatchObject({ out: 5, gift: null, powers: START });
  });
  it('waits when Scorched Earth has to go first', () => {
    // Down to the last square, with three people firing at it.
    let g = round(battle(4, { scorched: true }, { 0: [0, 1] }), { ...at0, 1: [0, { cell: 1 }] });
    const { gift } = g.sides[0];
    expect(gift).toBeTruthy();
    expect(g.sides[0].powers.scorched).toBe(1);
    expect(reduce(g, { type: 'order', side: 0, to: 1, kind: gift, cell: water(g, 1) }), 'locked').toBe(g);
    g = round(g, { 0: [1, { kind: 'scorched', cell: 0, dir: 'row' }], 1: 2, 2: 3, 3: 1 });
    expect(g.sides[0]).toMatchObject({ gift, powers: { [gift]: 2, scorched: 0 } });
    expect(land(g, { 0: [1, { kind: gift }], 1: 2, 2: 3, 3: 1 }).sides[0]).toMatchObject({ gift: null, powers: { [gift]: 1 } });
  });
  it('a parting shot doesn’t count', () => {
    // Side 4 is sunk while the three others aim at side 0, and then fires its Scorched Earth at side 0 too.
    let g = round(battle(5, { scorched: true }, { 4: [0] }), { 0: [4, { cell: 0 }], 1: 0, 2: 0, 3: 0, 4: 1 });
    expect(g.parting).toEqual([4]);
    expect(gifted(g)).toEqual([]);
    g = round(g, { 4: [0, { kind: 'scorched', cell: 99, dir: 'row' }] });
    expect(gifted(g)).toEqual([]);
  });
  it('takes nothing away from the specials that come back when a fleet goes down', () => {
    // Side 0 has used everything, is ganged up on, and sinks side 1 in the same round.
    const g = battle(5, {}, { 1: [0] });
    g.sides[0].powers = { radar: 0, bomb: 0, torpedo: 0 };
    let x = round(g, { 0: [1, { cell: 0 }], 1: 0, 2: 0, 3: 0, 4: 0 });
    expect(x.sides[0].picks).toBe(2);
    const { gift } = x.sides[0];
    // The one they just got can still be picked too, and nobody is left with something to pick and nothing to pick from.
    expect(SPECIALS.filter((k) => canRefill(x.sides[0], k))).toEqual(SPECIALS);
    expect(canRefill(publicView(x).sides[0], gift), 'on their phone').toBe(true);
    x = reduce(reduce(x, { type: 'refill', side: 0, kind: gift }), { type: 'refill', side: 0, kind: SPECIALS.find((k) => k !== gift) });
    expect(x.sides[0].picks).toBe(0);
    expect(count(x.sides[0])).toBe(3);
  });
  it('the free one is used up first, so their own still counts as there', () => {
    let g = round(battle(4), at0);
    const { gift } = g.sides[0];
    g = round(g, { 0: [1, { kind: gift }], 1: 2, 2: 3, 3: 1 });
    expect(g.sides[0].free[gift]).toBe(0);
    g = { ...g, sides: g.sides.map((s) => ({ ...s, picks: 1 })) };
    expect(SPECIALS.some((k) => canRefill(g.sides[0], k)), 'nothing of their own is gone').toBe(false);
  });
  it('a battle that was saved before there was any of this goes on', () => {
    const old = battle(4);
    old.sides.forEach((s) => ['free', 'gift', 'aimed'].forEach((k) => delete s[k]));
    expect(gifted(round(old, at0))).toEqual([0]);
    expect(secretFor(old, 0).gift).toBe(null);
    expect(publicView(old).sides[0].free).toEqual({});
  });

  afterEach(() => vi.restoreAllMocks());
  it('computer captains get it too, and use it', () => {
    vi.spyOn(Math, 'random').mockImplementation(dice(4));
    let used = 0;
    for (let i = 0; i < 40; i++) {
      const g = round(battle(4), at0);
      used += botOrder(g, 0, 'normal').kind !== 'shot';
    }
    expect(used).toBeGreaterThan(20);
  });
  it('whole battles between computer captains: it happens now and then, and never with three', () => {
    vi.spyOn(Math, 'random').mockImplementation(dice(11));
    let got = 0;
    let rounds = 0;
    for (const n of [3, 4, 4, 5, 6]) {
      let g = reduce(startGame({ sides: names.slice(0, n).map((name) => ({ name, bot: true })), settings: { who: 'ffa', level: 'kids', powers: true, scorched: true, turns: 'all', time: 0 } }), { type: 'begin', now: 0 });
      for (let i = 0; i < 4000 && g.phase !== 'over'; i++) {
        if (g.phase === 'aim') g = reduce(g, { type: 'order', side: waitingFor(g)[0], ...botOrder(g, waitingFor(g)[0]) });
        else if (g.phase === 'land') g = reduce(g, { type: 'next', now: 0 });
        else {
          const before = g.sides.map((s) => s.gift);
          const there = g.sides.filter((s) => s.out == null).length;
          g = reduce(g, { type: 'land' });
          const fresh = g.sides.filter((s, k) => s.gift && s.gift !== before[k]).length;
          if (there < 4) expect(fresh).toBe(0);
          rounds++;
          got += fresh;
        }
        g.sides.forEach((s) => SPECIALS.forEach((k) => expect(s.free[k] ?? 0).toBeLessThanOrEqual(s.powers[k])));
      }
      expect(g.phase).toBe('over');
    }
    expect(got).toBeGreaterThan(0);
    expect(got / rounds).toBeLessThan(0.5);
  });
});

// ---------------------------------------------------------------- on the screens

// A canvas that can be painted on (the flat board).
const paper = (canvas) => {
  const own = { canvas, createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), measureText: () => ({ width: 10 }), createPattern: () => ({}) };
  own.createRadialGradient = own.createLinearGradient = own.createConicGradient = () => ({ addColorStop() {} });
  return new Proxy(own, { get: (t, k) => t[k] ?? (() => {}) });
};
describe('Battleship: a free special stays a secret', () => {
  const before = HTMLCanvasElement.prototype.getContext;
  const { flySeconds, showSeconds } = config;
  beforeEach(() => {
    HTMLCanvasElement.prototype.getContext = function (kind) {
      return kind === '2d' ? (this.paper ??= paper(this)) : null;
    };
    // Nobody has to watch the missiles fly.
    Object.assign(config, { flySeconds: 0.05, showSeconds: { miss: 0.05, hit: 0.05, sunk: 0.05, radar: 0.05 } });
  });
  afterEach(async () => {
    await closeAll();
    Object.assign(config, { flySeconds, showSeconds });
    HTMLCanvasElement.prototype.getContext = before;
  });
  const SECRET = /🎁|free (radar|big bomb|torpedo)|gang/i;

  it('isn’t in How to play', () => {
    for (const s of [{}, { scorched: true }]) expect(JSON.stringify(howTo(publicView(battle(4, s))))).not.toMatch(SECRET);
  });
  it('only the phone of the one who got it says so, and not the TV, the others or the host', async () => {
    localStorage.setItem('battleship-save-v1', JSON.stringify(fire(battle(4), { 0: 1, 1: 0, 2: 0, 3: 0 })));
    await phonesOn();
    const tv = show(<BattleshipApp />);
    const join = async (name) => {
      const p = await phone(name, { late: true });
      await p.tap(name);
      if (!p.box.querySelector('.bs-play')) p.box.querySelector('form')?.requestSubmit();
      await until(`${name} to be in the battle`, () => p.box.querySelector('.bs-play'));
      return p;
    };
    const mom = await join('Mom');
    const dad = await join('Dad');
    const host = await hostPhone(BattleshipRemote);
    await until('the free special', () => /🎁 Free (big bomb|torpedo)!/.test(mom.box.textContent));
    await mom.see('They ganged up on you!');
    const button = mom.box.querySelector('.bs-powers .gift');
    expect(button.textContent).toMatch(/(Big bomb|Torpedo) ×2/);
    expect(button.disabled).toBe(false);
    await dad.see('Your turn!');
    await host.see('Waiting for Mom');
    for (const p of [tv, dad, host]) expect(p.text()).not.toMatch(SECRET);
    expect(dad.box.querySelector('.gift')).toBe(null);
  });
  it('solo on a phone (&demo=gang)', async () => {
    const root = await openPage('/?game=battleship&play=phone&demo=gang');
    await until('the free special', () => /🎁 Free (big bomb|torpedo)!/.test(root.textContent), 12000);
  });
});
