// Battleship in teams of two (Erick's idea, 2026-12-27): a free-for-all in pairs, up to twelve people, on the same oceans.
// First the rules, then the same on the screens: the TV, twelve phones and the host's phone.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BattleshipApp from '../games/battleship/BattleshipApp.jsx';
import BattleshipRemote from '../games/battleship/Remote.jsx';
import { botOrder } from '../games/battleship/bots.js';
import config from '../games/battleship/config.json';
import { SPECIALS, canRefill, leadMs, mayFire, ordersOf, pairName, pairsOf, playAgain, publicView, reduce, salvoFor, secretFor, shares, shipCells, showMs, shuffleSeats, startGame, startPowers, swapSeats, takeSeats, waitingFor } from '../games/battleship/game.js';
import { News, howTo, nameList, oceanNews, outcome, pairNews, sidesSoFar } from '../games/battleship/parts.jsx';
import { lines } from './fake-peer.js';
import { closeAll, dice, freeze, hostPhone, openPage, phone, phonesOn, show, until, wait } from './play.jsx';

const PAIRS = [['Mom', 'Dad'], ['Leo', 'Zoe'], ['Sam', 'Kim'], ['Tom', 'Amy'], ['Eva', 'Ben'], ['Joe', 'Ana']];
const EVERYBODY = PAIRS.flat();
const settings = { who: 'pairs', level: 'regular', turns: 'all', powers: true, scorched: false, time: 0, size: 'auto', skill: 'normal', seaChoice: 0 };
const side = (members) => ({ name: pairName(members), members });
const START = { radar: 3, bomb: 2, torpedo: 2 };

// A battle in round 5: every ship in a row of its own (rows 1, 3, 5…), and all of it hit but the squares in left[i].
function battle(pairs, s = {}, left = {}) {
  const g = startGame({ sides: (typeof pairs === 'number' ? PAIRS.slice(0, pairs) : pairs).map(side), settings: { ...settings, ...s } });
  const sides = g.sides.map((p, i) => {
    const ships = g.fleet.map((type, k) => ({ type, x: 0, y: k * 2, v: false }));
    const hits = left[i] ? ships.flatMap((x) => shipCells(x, g.n)).filter((c) => !left[i].includes(c)) : [];
    return { ...p, ships, ready: true, shots: [...p.shots].map((x, c) => (hits.includes(c) ? 'h' : x)).join('') };
  });
  return { ...g, sides, phase: 'aim', round: 5, turn: 0 };
}
const has = (g, i) => ({ ...g, sides: g.sides.map((s, k) => (k === i ? { ...s, scorched: true, powers: { ...s.powers, scorched: 1 } } : s)) });
const fire = (g, by, to, o = {}) => reduce(g, { type: 'order', side: g.sides.findIndex((s) => s.members.includes(by)), to, by, ...o });
// A square with only water, another one for everybody.
const water = (g, k) => g.n * g.n - 1 - k;
// Everybody who still has a shot fires it into the water, at the next fleet that's afloat.
function splash(g, from = 0) {
  for (let k = from; g.phase === 'aim' && waitingFor(g).length; k++) {
    const i = waitingFor(g)[0];
    const to = g.sides.findIndex((s, j) => j !== i && s.out == null && (j === (i + 1) % g.sides.length || g.sides[(i + 1) % g.sides.length].out != null));
    const next = fire(g, Object.keys(shares(g, i))[0], to, { cell: water(g, k) });
    expect(next, `${g.sides[i].name} fires`).not.toBe(g);
    g = next;
  }
  return g;
}
const land = (g) => reduce(g, { type: 'land' });
const next = (g) => reduce(land(g), { type: 'next', now: 0 });
// Everybody of side i fires at to[i]: one ocean, or one for each of them.
function round(g, to) {
  let k = 0;
  g.sides.forEach((s, i) => s.out == null && s.members.forEach((m, j) => {
    const at = [to[i]].flat();
    const after = fire(g, m, at[j] ?? at[0], { cell: water(g, k++) });
    expect(after, `${m} fires`).not.toBe(g);
    g = after;
  }));
  expect(g.phase).toBe('fly');
  return next(g);
}
const total = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const count = (s) => SPECIALS.reduce((n, k) => n + s.powers[k], 0);
const gifted = (g) => g.sides.map((s, i) => (s.gift ? i : -1)).filter((i) => i >= 0);

describe('Battleship, teams of two: the battle', () => {
  it('is on the oceans of a free-for-all, not on the ones of two big teams', () => {
    const size = (pairs, s) => battle(pairs, s).n;
    const alone = (k, s) => startGame({ sides: EVERYBODY.slice(0, k).map((name) => ({ name })), settings: { ...settings, ...s, who: 'ffa' } });
    for (const level of ['regular', 'kids'])
      for (const k of [3, 4, 5, 6]) {
        expect(size(k, { level }), `${k} pairs, ${level}`).toBe(alone(k, { level }).n);
        expect(battle(k, { level }).fleet).toEqual(alone(k, { level }).fleet);
      }
    expect([size(4), size(6)]).toEqual([12, 13]);
    expect(size(2), 'four people').toBe(12);
    expect(size(6, { size: 'large' }), 'a size picked in setup').toBe(12);
    expect(size(6, { size: 'team16' }), 'one from two big teams doesn’t count').toBe(13);
  });
  it('twelve people: everybody fires in every round, and nothing takes off before the last one has', () => {
    let g = freeze(battle(6));
    expect(g).toMatchObject({ salvo: 2 });
    expect(new Set(g.sides.map((s) => s.color)).size).toBe(6);
    EVERYBODY.forEach((m, k) => {
      expect(g.phase, `before ${m}`).toBe('aim');
      const i = g.sides.findIndex((s) => s.members.includes(m));
      g = freeze(fire(g, m, (i + 1) % 6, { cell: water(g, k) }));
    });
    expect(g.phase).toBe('fly');
    expect(g.volley.shots.map((s) => s.by).sort()).toEqual([...EVERYBODY].sort());
    expect(next(g)).toMatchObject({ phase: 'aim', round: 6, orders: {} });
  });
  it('a pair can aim at the same ocean or at two, but not at the same square', () => {
    let g = fire(battle(4), 'Mom', 1, { cell: 100 });
    expect(fire(g, 'Dad', 1, { cell: 100 })).toBe(g);
    expect(ordersOf(fire(g, 'Dad', 1, { cell: 101 }), 0)).toHaveLength(2);
    g = fire(g, 'Dad', 2, { cell: 100 });
    expect(ordersOf(g, 0)).toMatchObject([{ by: 'Mom', to: 1 }, { by: 'Dad', to: 2 }]);
    expect(fire(g, 'Mom', 3, { cell: 3 }), 'she has fired already').toBe(g);
    expect(fire(g, 'Leo', 1), 'your own ocean').toBe(g);
    // Another pair may, of course.
    expect(ordersOf(fire(g, 'Sam', 1, { cell: 100 }), 2)).toHaveLength(1);
  });
  it('somebody without a partner fires twice, so every fleet has as many shots', () => {
    let g = battle([['Mom', 'Dad'], ['Leo', 'Zoe'], ['Sam']]);
    expect(g.sides.map((s, i) => total(shares(g, i)))).toEqual([2, 2, 2]);
    expect(shares(g, 2)).toEqual({ Sam: 2 });
    g = fire(fire(g, 'Sam', 0, { cell: 100 }), 'Sam', 1, { cell: 100 });
    expect(waitingFor(g)).toEqual([0, 1]);
    // Nobody has a partner: one shot each, like in a free-for-all.
    expect(battle([['Mom'], ['Leo'], ['Sam']]).salvo).toBe(1);
  });
  it('a computer captain fires as often as a pair', () => {
    let g = startGame({ sides: [side(['Mom', 'Dad']), { name: 'Captain', bot: true }], settings });
    g = splashOne({ ...g, phase: 'aim', round: 1 }, ['Mom', 'Dad']);
    expect(waitingFor(g)).toEqual([1]);
    for (let k = 0; k < 2; k++) g = reduce(g, { type: 'order', side: 1, ...botOrder(g, 1) });
    expect(g.phase).toBe('fly');
  });
  const splashOne = (g, who) => who.reduce((x, m, k) => fire(x, m, 1, { cell: k }), g);
  it('a phone that’s gone leaves its shot to the partner', () => {
    const g = battle(3);
    expect(shares(g, 0, ['mom', 'leo'])).toEqual({ Mom: 2 });
    expect(shares(fire(g, 'Mom', 1, { cell: 100 }), 0, ['mom'])).toEqual({ Mom: 1 });
    expect(mayFire(g, 0, 'Leo'), 'somebody of another pair').toBe(false);
  });
  it('who takes turns: one shot for a pair, and the two of them take turns too', () => {
    let g = battle(3, { turns: 'one' });
    expect(g).toMatchObject({ salvo: 0, n: 12 });
    const shooters = [];
    for (let k = 0; k < 6; k++) {
      const { shooter } = publicView(g).sides[g.turn];
      shooters.push(shooter);
      g = next(fire(g, shooter, (g.turn + 1) % 3, { cell: water(g, k) }));
    }
    expect(shooters).toEqual(['Mom', 'Leo', 'Sam', 'Dad', 'Zoe', 'Kim']);
  });
  it.each([['regular', 6], ['regular', 3], ['kids', 6], ['kids', 4]])('%s, %i pairs: whole battles end, in about half the rounds of a free-for-all', (level, pairs) => {
    vi.spyOn(Math, 'random').mockImplementation(dice(pairs * 10 + level.length));
    const play = (g) => {
      g = reduce(g, { type: 'begin' });
      for (let i = 0; i < 9000 && g.phase !== 'over'; i++) {
        if (g.phase !== 'aim') g = next(g);
        else {
          const at = waitingFor(g)[0];
          const after = reduce(g, { type: 'order', side: at, ...botOrder(g, at), by: Object.keys(shares(g, at))[0] });
          expect(after, 'the computer picked something that isn’t allowed').not.toBe(g);
          g = after;
        }
      }
      expect(g.phase).toBe('over');
      return g.round;
    };
    const mid = (list) => list.sort((a, b) => a - b)[Math.floor(list.length / 2)];
    const s = { ...settings, level };
    const ours = mid(Array.from({ length: 3 }, (_, k) => play(startGame({ sides: PAIRS.slice(0, pairs).map((m) => ({ ...side(m), bot: true })), settings: { ...s, scorched: k % 2 > 0 } }))));
    const theirs = mid(Array.from({ length: 3 }, () => play(startGame({ sides: PAIRS.slice(0, pairs).map(([name]) => ({ name, bot: true })), settings: { ...s, who: 'ffa' } }))));
    expect(ours / theirs, `${ours} and ${theirs} rounds`).toBeGreaterThan(0.35);
    expect(ours / theirs, `${ours} and ${theirs} rounds`).toBeLessThan(0.75);
  });
  afterEach(() => vi.restoreAllMocks());
});

describe('Battleship, teams of two: specials, Scorched Earth and the last shot', () => {
  it('a pair shares one more of each, like the two big teams', () => {
    expect(startPowers(settings)).toEqual(START);
    expect(battle(3).sides.map((s) => s.powers)).toEqual([START, START, START]);
    let g = battle(3);
    g.sides[0] = { ...g.sides[0], powers: { ...START, bomb: 1 } };
    g = fire(g, 'Mom', 1, { cell: 100, kind: 'bomb' });
    expect(fire(g, 'Dad', 2, { cell: 100, kind: 'bomb' }), 'the last one is on its way').toBe(g);
  });
  it('when a fleet goes down, the others get two back, up to what they started with', () => {
    const g = battle(4, {}, { 1: [0] });
    g.sides[0].powers = { radar: 0, bomb: 0, torpedo: 0 };
    g.sides[2].powers = { ...START, radar: 2 };
    let x = next(splash(fire(g, 'Mom', 1, { cell: 0 })));
    expect(x.sides.map((s) => s.picks)).toEqual([2, 0, 0, 0]);
    expect(x.sides[2].powers, 'nothing to choose').toEqual(START);
    x = reduce(reduce(x, { type: 'refill', side: 0, kind: 'bomb' }), { type: 'refill', side: 0, kind: 'bomb' });
    expect(x.sides[0], 'two big bombs, because a pair started with two').toMatchObject({ picks: 0, powers: { bomb: 2 } });
    // On the phones the same ones can be picked.
    const full = { ...x.sides[0], picks: 1 };
    expect(SPECIALS.filter((k) => canRefill(full, k, START))).toEqual(['radar', 'torpedo']);
  });
  const top = { kind: 'scorched', cell: 0, dir: 'row' };
  it('Scorched Earth: whoever of the two fires first fires it, and then the other one fires as usual', () => {
    const earned = has(battle(4, { scorched: true }, { 1: [0] }), 1);
    for (const [first, second] of [PAIRS[1], [...PAIRS[1]].reverse()]) {
      let g = earned;
      expect([mayFire(g, 1, first, 'shot'), mayFire(g, 1, first, 'scorched'), mayFire(g, 1, second, 'shot'), mayFire(g, 1, second, 'scorched')]).toEqual([false, true, false, true]);
      g = fire(g, first, 2, top);
      expect([mayFire(g, 1, first, 'shot'), mayFire(g, 1, second, 'shot')], `${first} has fired it`).toEqual([false, true]);
      expect(fire(g, second, 0, top), 'there’s only one').toBe(g);
      g = fire(g, second, 0, { cell: 100 });
      expect(waitingFor(g)).toEqual([0, 2, 3]);
      expect(land(splash(g)).sides[1].powers.scorched).toBe(0);
    }
  });
  it('a pair that’s sunk gets one last shot, from either of them, and everybody waits for it', () => {
    let g = battle(4, { scorched: true }, { 1: [0], 2: [0] });
    g = next(splash(fire(fire(g, 'Mom', 1, { cell: 0 }), 'Dad', 2, { cell: 0 })));
    expect(g).toMatchObject({ phase: 'aim', parting: [1, 2] });
    expect(waitingFor(g)).toEqual([1, 2]);
    expect(shares(g, 0)).toEqual({});
    for (const i of [1, 2]) {
      expect(publicView(g).sides[i]).toMatchObject({ due: true, shooter: null });
      for (const m of PAIRS[i]) expect([mayFire(g, i, m, 'scorched'), mayFire(g, i, m, 'shot')], m).toEqual([true, false]);
      // The second of the two. (It was always up to the first one.)
      const after = fire(g, PAIRS[i][1], 0, { ...top, cell: i * 40 });
      expect(fire(after, PAIRS[i][0], 0, { ...top, cell: 99 }), 'one shot for both').toBe(after);
      g = after;
    }
    expect(g.phase).toBe('fly');
    expect(next(g)).toMatchObject({ phase: 'aim', parting: [] });
  });
  it('and when that sinks the last fleet too, it’s a draw', () => {
    let g = battle(2, { scorched: true }, { 0: [0, 1], 1: [0] });
    g = next(splash(fire(g, 'Mom', 1, { cell: 0 })));
    g = fire(g, 'Zoe', 0, top);
    expect(next(g)).toMatchObject({ phase: 'over', winners: [0, 1], series: { 'Mom & Dad': 1, 'Leo & Zoe': 1 } });
  });
  it('goes off by itself when the time runs out, with everybody else’s shots', () => {
    const g = reduce(fire(has(battle(4, { scorched: true }, { 1: [0] }), 1), 'Mom', 1, { cell: 5 }), { type: 'auto' });
    expect(g.phase).toBe('fly');
    expect([0, 1, 2, 3].map((i) => g.volley.shots.filter((s) => s.from === i).length)).toEqual([2, 2, 2, 2]);
    expect(g.volley.shots.filter((s) => s.kind === 'scorched')).toMatchObject([{ from: 1 }]);
  });
});

// Erick's rule for one player each: everybody else who's still in it has to fire at the same person, and never with three left.
describe('Battleship, teams of two: whoever everybody gangs up on', () => {
  it('it takes every shot of every other pair', () => {
    const g = next(round4(battle(4), [1, 0, 0, 0]));
    expect(gifted(g)).toEqual([0]);
    expect(count(g.sides[0]), 'one free special for the two of them').toBe(8);
    expect(gifted(next(round4(battle(4), [1, 0, 0, [0, 1]]))), 'Amy fired somewhere else').toEqual([]);
    expect(gifted(next(round4(battle(4), [1, 0, 0, 1])))).toEqual([]);
  });
  const round4 = (g, to) => {
    let k = 0;
    g.sides.forEach((s, i) => s.members.forEach((m, j) => (g = fire(g, m, [to[i]].flat()[j] ?? [to[i]].flat()[0], { cell: water(g, k++) }))));
    return g;
  };
  it('never with three pairs left, and never in Classic', () => {
    expect(gifted(round(battle(3), [1, 0, 0]))).toEqual([]);
    const g = battle(4);
    g.sides[3].out = 3;
    expect(gifted(round(g, [1, 0, 0]))).toEqual([]);
    expect(gifted(round(battle(4, { powers: false }), [1, 0, 0, 0]))).toEqual([]);
    const five = battle(5);
    five.sides[4].out = 3;
    expect(gifted(round(five, [1, 0, 0, 0])), 'four are left').toEqual([0]);
  });
  it('either one can fire it, and only those two get to know', () => {
    const g = round(battle(4), [1, 0, 0, 0]);
    const { gift } = g.sides[0];
    expect([0, 1, 2, 3].map((i) => secretFor(g, i).gift)).toEqual([gift, null, null, null]);
    expect(JSON.stringify(publicView(g))).not.toContain('"gift"');
    const x = land(splash(fire(g, 'Dad', 1, { kind: gift, cell: 60 }), 20));
    expect(x.sides[0]).toMatchObject({ gift: null, powers: START });
  });
  it('isn’t in the rules', () => {
    expect(JSON.stringify(howTo(publicView(battle(4))))).not.toMatch(/gang|free (radar|big bomb|torpedo|special)/i);
  });
});

describe('Battleship, teams of two: who’s with who', () => {
  const typed = (seats, names) => pairsOf(seats, names);
  it('phones sit down in pairs as they come', () => {
    expect(typed(takeSeats([], EVERYBODY), EVERYBODY)).toEqual(PAIRS);
    expect(typed(takeSeats([], ['Mom', 'Dad', 'Leo']), ['Mom', 'Dad', 'Leo'])).toEqual([['Mom', 'Dad'], ['Leo']]);
    const more = [...EVERYBODY, 'Uncle'];
    expect(typed(takeSeats([], more), more), 'the thirteenth watches').toEqual(PAIRS);
  });
  it('a phone that goes to sleep keeps its seat, and everybody else theirs', () => {
    const seats = takeSeats([], ['Mom', 'Dad', 'Leo', 'Zoe']);
    const without = takeSeats(seats, ['Dad', 'Leo', 'Zoe']);
    expect(typed(without, ['Dad', 'Leo', 'Zoe'])).toEqual([['Dad'], ['Leo', 'Zoe']]);
    // It comes back at the end of the list of phones.
    expect(typed(takeSeats(without, ['Dad', 'Leo', 'Zoe', 'Mom']), ['Dad', 'Leo', 'Zoe', 'Mom'])).toEqual([['Mom', 'Dad'], ['Leo', 'Zoe']]);
    // Two are asleep, and the other one comes back first.
    const two = takeSeats(takeSeats(seats, ['Dad', 'Zoe']), ['Dad', 'Zoe', 'Leo']);
    expect(typed(takeSeats(two, ['Dad', 'Zoe', 'Leo', 'Mom']), ['Dad', 'Zoe', 'Leo', 'Mom'])).toEqual([['Mom', 'Dad'], ['Leo', 'Zoe']]);
    // With every seat taken, somebody new gets the one of somebody who's gone.
    const full = takeSeats(takeSeats([], EVERYBODY), [...EVERYBODY.slice(1), 'Uncle']);
    expect(full.filter(Boolean)).toHaveLength(12);
    expect(full[0]).toBe('uncle');
  });
  it('two people trade places, or one moves to a free seat', () => {
    const names = ['Mom', 'Dad', 'Leo', 'Zoe', 'Sam'];
    const seats = takeSeats([], names);
    expect(typed(swapSeats(seats, 1, 2), names)).toEqual([['Mom', 'Leo'], ['Dad', 'Zoe'], ['Sam']]);
    expect(typed(swapSeats(seats, 0, 5), names)).toEqual([['Dad'], ['Leo', 'Zoe'], ['Sam', 'Mom']]);
    expect(typed(swapSeats(seats, 0, 6), names), 'on their own').toEqual([['Dad'], ['Leo', 'Zoe'], ['Sam'], ['Mom']]);
  });
  it('a shuffle leaves nobody out, and at most one alone', () => {
    const names = EVERYBODY.slice(0, 7);
    const seen = new Set();
    for (let k = 0; k < 30; k++) {
      const pairs = typed(shuffleSeats(names), names);
      expect(pairs.map((p) => p.length)).toEqual([2, 2, 2, 1]);
      expect(pairs.flat().sort()).toEqual([...names].sort());
      seen.add(pairs.join('|'));
    }
    expect(seen.size).toBeGreaterThan(5);
  });
  it('somebody who comes later joins a pair, which is called after both of them', () => {
    let g = battle([['Mom', 'Dad'], ['Leo'], ['Sam', 'Kim']]);
    g = { ...g, series: { 'Mom & Dad': 0, Leo: 2, 'Sam & Kim': 1 } };
    g = reduce(g, { type: 'join', side: 1, name: 'Zoe' });
    expect(g.sides[1]).toMatchObject({ name: 'Leo & Zoe', members: ['Leo', 'Zoe'] });
    expect(g.series).toEqual({ 'Mom & Dad': 0, 'Leo & Zoe': 2, 'Sam & Kim': 1 });
    // A third one shares their two shots, so nobody has more than the others.
    g = reduce(g, { type: 'join', side: 0, name: 'Uncle' });
    expect(g).toMatchObject({ salvo: 2 });
    expect(g.sides[0].name).toBe('Mom, Dad & Uncle');
    expect(new Set([0, 1, 2].flatMap((k) => Object.keys(shares({ ...g, round: k }, 0)))).size).toBe(3);
    expect(total(shares(g, 0))).toBe(2);
    // Changing pairs: the one that's left is alone.
    g = reduce(g, { type: 'join', side: 2, name: 'Zoe' });
    expect(g.sides.map((s) => s.name)).toEqual(['Mom, Dad & Uncle', 'Leo', 'Sam, Kim & Zoe']);
    expect(playAgain(g).sides.map((s) => [s.name, s.members.length])).toEqual([['Mom, Dad & Uncle', 3], ['Leo', 1], ['Sam, Kim & Zoe', 3]]);
    expect(salvoFor(settings, g.sides)).toBe(2);
  });
});

describe('Battleship, teams of two: what everybody gets to see', () => {
  // Leo and Sam hit Mom & Dad's, Kim misses there. Mom hits Leo & Zoe's, and Dad misses.
  function busy(left = {}) {
    let g = battle(3, {}, left);
    g = fire(fire(g, 'Mom', 1, { cell: 1 }), 'Dad', 1, { cell: water(g, 1) });
    g = fire(fire(g, 'Leo', 0, { cell: 0 }), 'Zoe', 2, { cell: water(g, 2) });
    g = fire(fire(g, 'Sam', 0, { cell: 2 }), 'Kim', 0, { cell: water(g, 3) });
    return land(g);
  }
  it('one ocean gets it, and then the next one, and it doesn’t take forever', () => {
    const { volley } = busy();
    expect(volley.shots.map((s) => s.to)).toEqual([0, 0, 0, 1, 1, 2]);
    const at = volley.shots.map((_, k) => leadMs(volley, k));
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(at[3] - at[2]).toBeGreaterThan(at[1] - at[0]);
    // Twelve people, all at different oceans.
    let g = battle(6);
    EVERYBODY.forEach((m, k) => (g = fire(g, m, (Math.floor(k / 2) + 1 + (k % 2)) % 6, { cell: water(g, k) })));
    const v = land(g).volley;
    expect(v.shots).toHaveLength(12);
    expect(leadMs(v, 11)).toBeLessThan(6000);
    expect(showMs(v)).toBeLessThan(9000);
  });
  it('the TV: every ocean’s news in a few words', () => {
    const view = publicView(busy());
    const text = (i) => oceanNews(view, view.volley.shots.filter((s) => s.to === i)).map((d) => d.text);
    expect(text(0)).toEqual(['🔥 Leo A1, Sam C1', '💦 Kim']);
    expect(text(1)).toEqual(['🔥 Mom B1', '💦 Dad']);
    expect(text(2)).toEqual(['💦 Zoe']);
  });
  it('a phone: what the two of them did, and who hit them', () => {
    const view = publicView(busy());
    const text = (me, by) => pairNews(view, view.volley.shots, me, by).map((d) => d.text);
    expect(text(0, 'Mom')).toEqual(['🔥 Hit! You got Leo & Zoe at B1', '💦 Dad missed at K12', '🔥 You were hit: Leo A1, Sam C1', '💦 Kim missed']);
    expect(text(0, 'Dad')[0]).toBe('💦 You missed at K12');
    expect(text(1, 'Zoe')).toEqual(['💦 You missed at J12', '🔥 Hit! Leo got Mom & Dad at A1', '🔥 Mom hit you at B1', '💦 Dad missed']);
  });
  it('a ship that goes down somewhere else is news for everybody, and it goes down once', () => {
    // Leo and Sam both hit the last square of the patrol boat.
    const patrol = 8 * 12;
    let g = battle(4, {}, { 0: [0, 1, 2, patrol] });
    g = fire(fire(g, 'Leo', 0, { cell: patrol }), 'Sam', 0, { cell: patrol });
    const view = publicView(land(splash(g)));
    const sank = view.volley.shots.filter((s) => s.sunk.length);
    expect(sank.map((s) => s.by), 'both get the credit').toEqual(['Leo', 'Sam']);
    expect(pairNews(view, view.volley.shots, 3, 'Tom').filter((d) => d.tone === 'sunk').map((d) => d.text)).toEqual(['💥 Leo and Sam sank Mom & Dad’s Patrol Boat!']);
    expect(pairNews(view, view.volley.shots, 2, 'Sam')[0].text, 'you come first on your own phone').toBe('💥 You and Leo sank Mom & Dad’s Patrol Boat!');
    expect(pairNews(view, view.volley.shots, 0, 'Dad')[0].text).toBe('💥 Leo and Sam sank your Patrol Boat!');
    expect(oceanNews(view, view.volley.shots).filter((d) => d.tone === 'sunk').map((d) => d.text), 'one line on the TV too').toEqual(['💥 Leo and Sam sank the Patrol Boat!']);
    const first = view.volley.shots.findIndex((s) => s.sunk.length);
    const boat = (k) => sidesSoFar(view, k)[0].ships.at(-1).sunk;
    expect([boat(first), boat(first + 1), boat(first + 2)]).toEqual([false, true, true]);
    // Two of the same pair can't both sink it.
    let two = battle(4, {}, { 0: [0, 1, 2, patrol] });
    two = fire(fire(two, 'Leo', 0, { cell: patrol }), 'Zoe', 0, { cell: patrol, kind: 'bomb' });
    expect(land(splash(two)).volley.shots.filter((s) => s.sunk.length)).toHaveLength(1);
  });
  it('nobody but your partner finds out where you’re aiming', () => {
    const g = fire(reduce(battle(3), { type: 'point', side: 0, name: 'Dad', to: 2, cell: 77 }), 'Mom', 1, { cell: 123 });
    // Whole numbers only: the battle's own random name can have a 77 in it.
    expect(JSON.stringify(publicView(g))).not.toMatch(/\b(123|77)\b/);
    expect(JSON.stringify([secretFor(g, 1), secretFor(g, 2)])).not.toMatch(/\b(123|77)\b/);
    expect(secretFor(g, 0)).toMatchObject({ orders: [{ by: 'Mom', to: 1, cell: 123 }], points: { Dad: { to: 2, cell: 77 } } });
  });
  it('How to play says it the way it is', () => {
    const says = (g) => howTo(publicView(g)).steps.map((s) => s.text).join(' ');
    const now = says(battle(4, { scorched: true }));
    expect(now).toContain('you both fire in every round');
    expect(now).toContain('The last fleet afloat wins!');
    expect(now).toContain('in anyone’s ocean');
    expect(now).toContain('The two of you share 3 📡, 2 💣, 2 🐟');
    expect(now).toContain('Either of you can fire it: whoever presses FIRE first.');
    expect(now, 'the partner’s phone shows the radar too').toContain('Only the two of you get the result');
    expect(now).not.toMatch(/both teams|Your team|fire twice/i);
    expect(says(battle([['Mom', 'Dad'], ['Leo']]))).toContain('No partner? Then you fire twice.');
    expect(says(battle(3, { turns: 'one' }))).toContain('Each pair gets one shot, then it’s the next pair’s turn.');
  });
  it('says who won in proper English', () => {
    const over = (winners) => outcome({ ...publicView(battle([['Mom', 'Dad'], ['Leo', 'Zoe'], ['Sam']])), winners });
    expect(over([0])).toBe('Mom & Dad rule the sea!');
    expect(over([2])).toBe('Sam rules the sea!');
    expect(over([0, 1])).toBe('It’s a draw: Mom & Dad and Leo & Zoe');
    expect(nameList(['Mom', 'Dad', 'Leo'])).toBe('Mom, Dad & Leo');
  });
});

// ---------------------------------------------------------------- on the screens

const SAVE = 'battleship-save-v1';
const SETTINGS = 'battleship-settings-v1';
const saved = () => JSON.parse(localStorage.getItem(SAVE));
const paper = (canvas) => {
  const own = { canvas, createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), measureText: () => ({ width: 10 }), createPattern: () => ({}) };
  own.createRadialGradient = own.createLinearGradient = own.createConicGradient = () => ({ addColorStop() {} });
  return new Proxy(own, { get: (t, k) => t[k] ?? (() => {}) });
};
const words = (screen) => {
  screen.text = () => screen.box.textContent.replace(/\s+/g, ' ');
  screen.see = (t, ms) => until(`"${t}"`, () => screen.text().includes(t), ms);
  return screen;
};
const label = (cell, n) => `${'ABCDEFGHIJKLMNOP'[cell % n]}${Math.floor(cell / n) + 1}`;
async function fireAt(p, who, cell) {
  const { n } = saved();
  if (who) await until(`the tab of ${who}`, () => { const b = [...p.box.querySelectorAll('.bs-tabs button')].find((x) => x.textContent.replace(/\s+/g, '').includes(who)); b?.click(); return b?.classList.contains('on'); });
  await until(`the aim on ${label(cell, n)}`, () => {
    if ([...p.box.querySelectorAll('.bs-fire')].some((b) => b.textContent.endsWith(` ${label(cell, n)}`))) return true;
    const canvas = p.box.querySelector('.bs-canvas');
    if (!canvas?.stage) return false;
    canvas.stage.pick = () => ({ cell, x: cell % n, y: Math.floor(cell / n) });
    canvas.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, buttons: 1 }));
    canvas.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, button: 0 }));
    return false;
  });
  await p.tap('FIRE');
}
// Somebody comes to a battle that's on already, and picks a pair on their phone.
async function join(name, pair) {
  const p = words(await phone(name, { late: true }));
  await p.tap(pair);
  await until(`${name} to be in the battle`, () => p.box.querySelector('.bs-play'));
  return p;
}
const setUp = (s) => localStorage.setItem(SETTINGS, JSON.stringify({ who: 'pairs', level: 'regular', powers: true, sea: 0, v: 2, ...s }));

describe('Battleship, teams of two: on the screens', () => {
  const before = HTMLCanvasElement.prototype.getContext;
  const seconds = { ...config.showSeconds };
  const { flySeconds, salvoGapMs, pairTurnMs } = config;
  beforeEach(() => {
    HTMLCanvasElement.prototype.getContext = function (kind) {
      return kind === '2d' ? (this.paper ??= paper(this)) : null;
    };
    const box = { left: 0, top: 0, width: 400, height: 700, right: 400, bottom: 700 };
    Object.defineProperties(HTMLCanvasElement.prototype, { clientWidth: { configurable: true, value: box.width }, clientHeight: { configurable: true, value: box.height }, getBoundingClientRect: { configurable: true, value: () => box } });
    Object.assign(config.showSeconds, { miss: 0.5, hit: 0.5, sunk: 0.5, radar: 0.5 });
    Object.assign(config, { flySeconds: 0.05, salvoGapMs: 10, pairTurnMs: 20 });
  });
  afterEach(async () => {
    await closeAll();
    Object.assign(config.showSeconds, seconds);
    Object.assign(config, { flySeconds, salvoGapMs, pairTurnMs });
    HTMLCanvasElement.prototype.getContext = before;
    ['clientWidth', 'clientHeight', 'getBoundingClientRect'].forEach((k) => delete HTMLCanvasElement.prototype[k]);
    localStorage.removeItem(SETTINGS);
    localStorage.removeItem(SAVE);
  });
  async function tvWith(g) {
    if (g) localStorage.setItem(SAVE, JSON.stringify(g));
    else localStorage.removeItem(SAVE);
    await phonesOn();
    return words(show(<BattleshipApp />));
  }
  const pairsOnTv = (tv) => [...tv.box.querySelectorAll('.bs-pair')].map((p) => [...p.querySelectorAll('.team-chip')].map((b) => b.textContent.replace('📱 ', '')));

  it('twelve phones join, hide their ships in pairs, and all of them fire in one round', async () => {
    setUp();
    const tv = await tvWith(null);
    const phones = {};
    for (const name of EVERYBODY) phones[name] = words(await phone(name));
    await until('six pairs', () => pairsOnTv(tv).length === 6);
    expect(pairsOnTv(tv)).toEqual(PAIRS);
    await tv.see('every fleet gets 2 shots a round');
    await tv.tap('Next: how to play');
    await tv.see('Two of you, one fleet');
    await tv.tap('Hide your ships');
    for (const [a] of PAIRS) {
      await phones[a].see('Your partner can move them too.');
      await phones[a].tap('Ready!');
    }
    await tv.see('Everybody, take aim!');
    await tv.see('Waiting for 12 players');
    expect(tv.box.querySelectorAll('.bs-pips i').length).toBe(12);
    expect(saved()).toMatchObject({ salvo: 2, n: 13 });
    // Nobody is asked which team they're on: the TV knows.
    for (const name of EVERYBODY) await phones[name].see('Take aim!');
    const { ships } = saved().sides[1];
    const target = shipCells(ships[0], 13)[0];
    await fireAt(phones.Mom, 'LeoZoe', target);
    await phones.Dad.see(`Mom ${label(target, 13)} at Leo & Zoe`);
    // The ships are anywhere, so: never the square Mom fired at, and no two next to each other, which could sink the patrol boat.
    const others = Array.from({ length: 169 }, (_, c) => c).filter((c) => c >= 40 && c % 2 === 0 && c !== target);
    for (const [k, name] of EVERYBODY.slice(1).entries()) await fireAt(phones[name], name === 'Leo' || name === 'Zoe' ? 'MomDad' : 'LeoZoe', others[k]);
    await tv.see('Mom ' + label(target, 13));
    await phones.Mom.see(`You got Leo & Zoe at ${label(target, 13)}`);
    await phones.Leo.see('Mom');
    await until('the next round', () => saved().round === 2 && saved().phase === 'aim');
    expect(saved().sides.map((s) => s.fired)).toEqual([2, 2, 2, 2, 2, 2]);
    for (const name of EVERYBODY) await phones[name].see('Take aim!');
  }, 60000);

  it('setup: two people trade places, somebody plays alone, and the computer can join in', async () => {
    setUp();
    const tv = await tvWith(null);
    for (const name of ['Mom', 'Dad', 'Leo']) await phone(name);
    await until('the pairs', () => pairsOnTv(tv).length === 2);
    await tv.see('no partner yet');
    await tv.see('Whoever has no partner fires twice.');
    await tv.tap('📱 Dad');
    await tv.see('Now tap who Dad should trade places with.');
    await tv.tap('📱 Leo');
    expect(pairsOnTv(tv)).toEqual([['Mom', 'Leo'], ['Dad']]);
    // A pair of their own.
    await tv.tap('📱 Mom');
    const own = [...tv.box.querySelectorAll('.bs-pair')].at(-1).querySelector('.free');
    own.click();
    await until('three on their own', () => pairsOnTv(tv).length === 3);
    await tv.see('every fleet gets one shot a round');
    await tv.tap('Shuffle the pairs');
    await until('pairs again', () => pairsOnTv(tv).length === 2);
    await tv.tap('+ Add a computer captain');
    await tv.see('🤖 Admiral Byte');
    await tv.tap('Next: how to play');
    await until('the battle', () => saved()?.sides.length === 3);
    expect(saved().sides.map((s) => s.members.length)).toEqual([2, 1, 0]);
    expect(saved().sides[2].bot).toBe(true);
  });

  it('somebody the host takes off setup gives up their seat', async () => {
    setUp();
    const tv = await tvWith(null);
    for (const name of ['Mom', 'Dad', 'Leo']) await phone(name);
    await until('the pairs', () => pairsOnTv(tv).length === 2);
    tv.box.querySelector('[aria-label="Remove Dad"]').click();
    await until('Dad to be gone', () => !pairsOnTv(tv).flat().includes('Dad'));
    await phone('Zoe');
    await until('Zoe to sit down', () => pairsOnTv(tv).flat().includes('Zoe'));
    expect(pairsOnTv(tv)).toEqual([['Mom', 'Zoe'], ['Leo']]);
  });

  it('specials that come back are for the two of them, or for the one who’s alone', async () => {
    const g = battle([['Mom', 'Dad'], ['Leo', 'Zoe'], ['Sam']], {}, { 1: [0] });
    g.sides.forEach((x) => (x.powers = { radar: 0, bomb: 0, torpedo: 0 }));
    const view = publicView(land(splash(fire(g, 'Mom', 1, { cell: 0 }))));
    for (const [me, by, says] of [[0, 'Mom', '⚡ You two get specials back!'], [2, 'Sam', '⚡ You get specials back!'], [null, null, '⚡ Everyone still afloat gets specials back!']]) {
      const screen = words(show(<News view={view} me={me} by={by} columns={3} />));
      await screen.see('whole fleet is gone!');
      expect(screen.text()).toContain(says);
    }
  });

  it('two phones against the computer', async () => {
    setUp();
    const tv = await tvWith(null);
    for (const name of ['Mom', 'Dad']) await phone(name);
    await tv.see('🤖 Admiral Byte');
    await tv.tap('Next: how to play');
    await until('the battle', () => saved()?.sides.length === 2);
    expect(saved()).toMatchObject({ salvo: 2, n: 12 });
  });

  it('the host fires for one of a pair, and the partner keeps aiming', async () => {
    const tv = await tvWith(battle(3));
    const mom = await join('Mom', 'Mom & Dad');
    const dad = await join('Dad', 'Mom & Dad');
    const host = words(await hostPhone(BattleshipRemote));
    await host.see('Fire for Dad');
    await host.tap('Fire for Dad');
    await until('Dad’s shot to be in', () => saved().orders[0]?.length === 1);
    await host.see('Fire for Mom');
    await mom.see('Take aim!');
    await dad.see('Locked on!');
    await tv.see('Mom & Dad');
  });

  it('where somebody is aiming only goes to their partner’s phone', async () => {
    await tvWith(battle(3));
    const all = {};
    for (const [name, pair] of [['Mom', 'Mom & Dad'], ['Dad', 'Mom & Dad'], ['Leo', 'Leo & Zoe']]) all[name] = await join(name, pair);
    await wait(100);
    const heard = (name) => lines.findLast((l) => l.open && l.log.some((m) => m.me === name)).log.filter((m) => m.type === 'state').length;
    const was = [heard('Dad'), heard('Leo')];
    const canvas = all.Mom.box.querySelector('.bs-canvas');
    canvas.stage.pick = () => ({ cell: 30, x: 6, y: 2 });
    await all.Mom.tap('SamKim');
    canvas.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, buttons: 1 }));
    await wait(30);
    canvas.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, button: 0 }));
    await all.Dad.see('Mom is aiming at Sam & Kim');
    expect(heard('Dad')).toBeGreaterThan(was[0]);
    expect(heard('Leo'), 'the other phones have nothing new to draw').toBe(was[1]);
  });

  it('somebody who comes when it’s on already joins somebody who’s alone', async () => {
    const tv = await tvWith(battle([['Mom', 'Dad'], ['Leo'], ['Sam', 'Kim']]));
    const zoe = await join('Zoe', 'Leo');
    await zoe.see('Take aim!');
    await zoe.see('Leo & Zoe');
    await tv.see('Leo & Zoe');
    expect(saved().sides[1].members).toEqual(['Leo', 'Zoe']);
  });

  it('kids’ help on one phone: a partner’s phone doesn’t get what it shows', async () => {
    localStorage.removeItem('battleship-kids-phone');
    const g = battle(3);
    const ship = shipCells(g.sides[1].ships[0], g.n);
    g.sides[0].scans = [{ to: 1, cell: g.n + 1, count: 3, cells: ship.slice(0, 3) }];
    await tvWith(g);
    const mom = await join('Mom', 'Mom & Dad');
    const dad = await join('Dad', 'Mom & Dad');
    await dad.tap('Kids help: off');
    await dad.see('Kids help: on');
    const last = (name) => lines.findLast((l) => l.open && l.log.some((m) => m.me === name)).log.findLast((m) => m.type === 'state');
    await until('the squares on Dad’s phone', () => last('Dad').secret.scans[0].cells?.length === 3);
    // And it stays that way when only somebody's aim has moved.
    const canvas = dad.box.querySelector('.bs-canvas');
    canvas.stage.pick = () => ({ cell: 100, x: 4, y: 8 });
    canvas.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, buttons: 1 }));
    await wait(30);
    canvas.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, button: 0 }));
    await until('Mom to see Dad’s aim', () => last('Mom').secret.points.Dad?.cell === 100);
    expect(last('Mom').secret.scans).toEqual([{ to: 1, cell: g.n + 1, count: 3 }]);
    expect(last('Dad').secret.scans[0].cells).toHaveLength(3);
    expect(mom.text()).toContain('Kids help: off');
    localStorage.removeItem('battleship-kids-phone');
  });

  it('to look at it without phones: &demo=pairs', async () => {
    const tv = await openPage('/?game=battleship&demo=pairs');
    await until('the battle', () => tv.textContent.includes('Everybody, take aim!') && tv.querySelectorAll('.bs-pips i').length >= 8);
    const mine = await openPage('/?game=battleship&demo=pairs&play=phone');
    await until('my own shot', () => /Take aim!|You’ve got|Pick /.test(mine.textContent));
  });
  it('and its setup screen, with eleven people: &demo=setup', async () => {
    const tv = await openPage('/?game=battleship&demo=setup');
    await until('everybody', () => ['Mom', 'Eva'].every((n) => tv.querySelector('.bs-pairs')?.textContent.includes(n)));
    const before = JSON.stringify(localStorage);
    [...tv.querySelectorAll('button')].find((b) => b.textContent.includes('🐙 Kids')).click();
    await until('the kids’ level', () => [...tv.querySelectorAll('[aria-checked=true], [aria-pressed=true], .on')].some((b) => b.textContent.includes('🐙 Kids')));
    expect(JSON.stringify(localStorage), 'it changes nothing for the next real game').toBe(before);
  });
});
