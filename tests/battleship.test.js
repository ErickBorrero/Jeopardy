// Bug of 2026-12-23: a battle of only computer captains never left the "place your ships" step.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { botOrder } from '../games/battleship/bots.js';
import config from '../games/battleship/config.json';
import { area, lastChance, publicView, reduce, shipCells, startGame, validFleet, waitingFor } from '../games/battleship/game.js';
import { describe as inWords } from '../games/battleship/parts.jsx';
import { dice } from './play.jsx';

const settings = { level: 'regular', turns: 'all', powers: false, time: 0 };
function finish(sides, s) {
  let g = reduce(startGame({ sides, settings: { ...settings, ...s } }), { type: 'begin', now: 0 });
  expect(g.phase, 'the battle has to start').toBe('aim');
  for (let i = 0; i < 4000 && g.phase !== 'over'; i++) {
    if (g.phase === 'aim') {
      const from = waitingFor(g)[0];
      g = reduce(g, { type: 'order', side: from, ...botOrder(g, from) });
    } else g = reduce(reduce(g, { type: 'land' }), { type: 'next', now: 0 });
  }
  expect(g.phase, 'the battle has to end').toBe('over');
  return g;
}

describe('Battleship', () => {
  const bots = (n) => Array.from({ length: n }, (_, i) => ({ name: `Captain ${i + 1}`, bot: true }));
  it('two computer captains fight to the end', () => finish(bots(2)));
  it('six fleets, everybody against everybody', () => finish(bots(6)));
  it('one at a time, kids', () => finish(bots(3), { turns: 'one', level: 'kids' }));
  it('waits for people to place their ships', () => {
    const g = reduce(startGame({ sides: [{ name: 'Mom' }, { name: 'Computer', bot: true }], settings }), { type: 'begin' });
    expect(g.phase).toBe('place');
    expect(validFleet(g.sides[0].ships, g.fleet, g.n)).toBe(true);
  });
});

// ---------------------------------------------------------------- specials that come back, and Scorched Earth

// Sides whose ships lie in rows 0, 2, 4…, all of them hit except the squares in `keep`.
function battle(count, s = {}, keep = {}) {
  const g = reduce(startGame({ sides: Array.from({ length: count }, (_, i) => ({ name: `P${i + 1}` })), settings: { ...settings, who: count > 2 ? 'ffa' : 'duel', powers: true, scorched: false, ...s } }), { type: 'begin' });
  const sides = g.sides.map((side, i) => {
    const ships = g.fleet.map((type, k) => ({ type, x: 0, y: k * 2, v: false }));
    let shots = side.shots;
    if (keep[i]) ships.flatMap((x) => shipCells(x, g.n)).forEach((c) => !keep[i].includes(c) && (shots = `${shots.slice(0, c)}h${shots.slice(c + 1)}`));
    return { ...side, ships, shots, ready: true };
  });
  return { ...g, sides, phase: 'aim', round: 5, turn: 0 };
}
const water = (g) => g.n * g.n - 1; // the last square: nobody's ship is there
const order = (g, side, to, o = {}) => reduce(g, { type: 'order', side, to, cell: water(g), ...o });
const landed = (g) => reduce(g, { type: 'land' });
const next = (g) => reduce(landed(g), { type: 'next', now: 0 });

describe('Battleship: specials come back when a fleet goes down', () => {
  const none = { radar: 0, bomb: 0, torpedo: 0 };
  const sink = (g) => landed(order(g, 0, 1, { cell: 0 }));
  const with1 = (powers, count = 4, s = {}) => {
    const g = battle(count, { turns: 'one', ...s }, { 1: [0] });
    return { ...g, sides: g.sides.map((x) => ({ ...x, powers: { ...powers } })) };
  };

  it('everyone left picks two, and never gets more than they started with', () => {
    let g = sink(with1(none));
    expect(g.sides.map((s) => s.picks)).toEqual([2, 0, 2, 2]);
    g = reduce(g, { type: 'refill', side: 0, kind: 'bomb' });
    expect(reduce(g, { type: 'refill', side: 0, kind: 'bomb' }), 'a second big bomb').toBe(g);
    g = reduce(g, { type: 'refill', side: 0, kind: 'radar' });
    expect(g.sides[0].powers).toMatchObject({ radar: 1, bomb: 1, torpedo: 0 });
    expect(reduce(g, { type: 'refill', side: 0, kind: 'torpedo' }), 'a third pick').toBe(g);
    expect(reduce(g, { type: 'refill', side: 1, kind: 'radar' }), 'the one who was sunk').toBe(g);
  });
  it('comes back by itself when there is nothing to choose', () => {
    expect(sink(with1({ radar: 2, bomb: 0, torpedo: 1 })).sides[0]).toMatchObject({ picks: 0, powers: { radar: 2, bomb: 1, torpedo: 1 } });
    expect(sink(with1({ radar: 2, bomb: 1, torpedo: 1 })).sides[0].picks).toBe(0);
  });
  it('not in Classic, and not when the battle is over', () => {
    expect(sink(with1({}, 4, { powers: false })).sides.every((s) => !s.picks)).toBe(true);
    expect(sink(with1(none, 2)).sides.every((s) => !s.picks)).toBe(true);
  });
});

describe('Battleship: Scorched Earth', () => {
  const on = { scorched: true, turns: 'one' };
  it('covers two whole rows or columns, also at the edge', () => {
    for (const cell of [0, 5, 11, 60, 143])
      for (const dir of ['row', 'col']) {
        const cells = area(12, 'scorched', cell, dir);
        const lines = new Set(cells.map((c) => (dir === 'row' ? Math.floor(c / 12) : c % 12)));
        expect([new Set(cells).size, lines.size]).toEqual([24, 2]);
        expect(cells).toContain(cell);
      }
  });
  it('comes with the last square, goes through every ship, and only once', () => {
    let g = next(order(battle(3, on, { 1: [0, 1] }), 0, 1, { cell: 0 }));
    expect(g.sides[1].powers.scorched).toBe(1);
    expect(g.sides[0].powers.scorched).toBeUndefined();
    g = landed(order(g, 1, 2, { kind: 'scorched', cell: 0, dir: 'col' }));
    expect(g.sides[2].shots.split('h').length - 1, 'two squares of all five ships').toBe(10);
    expect(g.sides[1].powers.scorched).toBe(0);
    g = next(order(order({ ...reduce(g, { type: 'next' }), turn: 2 }, 2, 0), 2, 0));
    expect(g.sides[1].powers.scorched).toBe(0);
  });
  it('is a parting shot when you are sunk first, and then the turns go on', () => {
    let g = next(order(battle(3, on, { 1: [0] }), 0, 1, { cell: 0 }));
    expect(g).toMatchObject({ phase: 'aim', parting: [1] });
    expect(waitingFor(g)).toEqual([1]);
    expect(order(g, 1, 2), 'only Scorched Earth').toBe(g);
    expect(order(g, 0, 2), 'the others wait').toBe(g);
    g = next(order(g, 1, 2, { kind: 'scorched', cell: 0, dir: 'row' }));
    expect(g).toMatchObject({ phase: 'aim', parting: [], turn: 2 });
  });
  it('the host can fire it for someone who left', () => {
    const g = next(order(battle(3, on, { 1: [0] }), 0, 1, { cell: 0 }));
    expect(reduce(g, { type: 'auto' }).volley.shots[0].kind).toBe('scorched');
  });
  it('no parting shot when it was used, or when it is off', () => {
    for (const count of [2, 3]) {
      const phase = count === 2 ? 'over' : 'aim';
      const used = battle(count, on, { 1: [0] });
      used.sides[1] = { ...used.sides[1], scorched: true, powers: { ...used.sides[1].powers, scorched: 0 } };
      expect(next(order(used, 0, 1, { cell: 0 }))).toMatchObject({ phase, parting: [] });
      expect(next(order(battle(count, { turns: 'one' }, { 1: [0] }), 0, 1, { cell: 0 }))).toMatchObject({ phase, parting: [] });
    }
  });
  const bots = Array.from({ length: 6 }, (_, i) => ({ name: `Captain ${i + 1}`, bot: true }));
  it.each(['all', 'one'])('whole games with computer captains, firing: %s', (turns) => {
    for (let i = 0; i < 8; i++) {
      finish(bots, { who: 'ffa', turns, powers: true, scorched: true });
      finish(bots.slice(0, 3), { who: 'ffa', turns, level: 'kids', powers: false, scorched: true });
    }
  });
});

// 2026-12-27: Erick wants it to be the next shot as soon as somebody gets it, so it can't be forgotten or lost by accident.
describe('Battleship: whoever gets Scorched Earth has to fire it next', () => {
  const at = { kind: 'scorched', cell: 0, dir: 'col' };
  // Side 1 is down to its last square and it's their turn.
  const earned = (count = 2, s = {}) => next(order(battle(count, { scorched: true, turns: 'one', ...s }, { 1: [0, 1] }), 0, 1, { cell: 0 }));

  it('every other weapon is locked, and they still pick where', () => {
    for (const s of [{}, { who: 'teams' }, { level: 'kids' }, { powers: false }]) {
      const g = earned(2, s);
      expect(g.sides[1].powers.scorched, JSON.stringify(s)).toBe(1);
      expect(waitingFor(g)).toEqual([1]);
      for (const o of [{}, { cell: 0 }, { kind: 'radar', cell: 0 }, { kind: 'bomb', cell: 0 }, { kind: 'torpedo', cell: 0 }]) expect(order(g, 1, 0, o), JSON.stringify({ ...s, ...o })).toBe(g);
      expect(order(g, 1, 0, { ...at, cell: 3 }).volley.shots).toMatchObject([{ kind: 'scorched', cell: 3, dir: 'col', to: 0 }]);
    }
  });
  it('and after that they go on as usual', () => {
    let g = next(order(earned(), 1, 0, at));
    g = next(order(g, 0, 1));
    expect(g).toMatchObject({ phase: 'aim', turn: 1 });
    expect(order(g, 1, 0, at), 'a second one').toBe(g);
    expect(order(g, 1, 0, { kind: 'bomb' }).phase).toBe('fly');
    expect(order(g, 1, 0).phase).toBe('fly');
  });
  it('when everybody fires at once, only theirs has to be that one', () => {
    let g = battle(3, { scorched: true, turns: 'all' }, { 1: [0, 1] });
    g = next(order(order(order(g, 0, 1, { cell: 0 }), 1, 2), 2, 0));
    expect(g.phase).toBe('aim');
    g = order(order(g, 0, 2, { cell: 0 }), 2, 0, { cell: 0 });
    expect(order(g, 1, 2, { cell: 5 })).toBe(g);
    expect(waitingFor(g)).toEqual([1]);
    expect(order(g, 1, 2, at).volley.shots.map((s) => s.kind)).toEqual(['shot', 'scorched', 'shot']);
  });
  it('goes off somewhere when their time runs out, or when the host fires for them', () => {
    for (let i = 0; i < 20; i++) expect(reduce(earned(2, { time: 20 }), { type: 'auto', side: 1 }).volley.shots).toMatchObject([{ from: 1, to: 0, kind: 'scorched' }]);
    // Everybody else gets a normal shot, like before.
    expect(reduce(battle(2, { scorched: true, turns: 'one' }), { type: 'auto' }).volley.shots[0].kind).toBe('shot');
  });
  it.each(['easy', 'normal', 'hard'])('a computer captain does too (%s)', (skill) => {
    for (let i = 0; i < 20; i++) {
      const g = earned(3);
      expect(order({ ...g, turn: 1 }, 1, 0, botOrder({ ...g, turn: 1 }, 1, skill)).volley.shots[0].kind).toBe('scorched');
    }
  });
});

// 2026-12-27, after a game with six fleets: the last two were down to their last ships, and the one that was sunk still had
// its Scorched Earth. It would have taken the other one along, but the battle was over before it could be fired.
describe('Battleship: Scorched Earth when only two fleets are left', () => {
  const on = { scorched: true, turns: 'one' };
  const has = (g, ...who) => ({ ...g, sides: g.sides.map((s, i) => (who.includes(i) ? { ...s, scorched: true, powers: { ...s.powers, scorched: 1 } } : s)) });
  const top = { kind: 'scorched', cell: 0, dir: 'row' }; // rows 1 and 2
  const low = { kind: 'scorched', cell: 99, dir: 'row' }; // rows 9 and 10
  // Side 1 loses its last square. What's left of side 0 is in row 1.
  const sunk = (count = 2, s = {}, keep = { 0: [0, 1], 1: [0] }) => next(order(has(battle(count, { ...on, ...s }, keep), 1), 0, 1, { cell: 0 }));

  it('waits for the one who was sunk, and nobody has won yet', () => {
    const g = sunk();
    expect(g).toMatchObject({ phase: 'aim', parting: [1], winners: null });
    expect(waitingFor(g)).toEqual([1]);
    expect(publicView(g)).toMatchObject({ firing: [1], waiting: [1], parting: [1], winners: null });
    expect(lastChance(g)).toBe(0);
    expect(lastChance(publicView(g))).toBe(0);
    expect(order(g, 0, 1), 'the other one can’t fire').toBe(g);
    expect(order(g, 1, 0), 'only Scorched Earth').toBe(g);
  });
  it('is a draw when it sinks the last fleet too, and a win for both', () => {
    const g = next(order(sunk(), 1, 0, top));
    expect(g).toMatchObject({ phase: 'over', winners: [0, 1], series: { P1: 1, P2: 1 }, parting: [], endsAt: null });
  });
  it('and otherwise the one still afloat wins', () => {
    const g = next(order(sunk(), 1, 0, low));
    expect(g).toMatchObject({ phase: 'over', winners: [0], series: { P1: 1, P2: 0 } });
  });
  it('one that was sunk before ever getting it fires it too, like with more fleets', () => {
    const g = next(order(battle(2, on, { 0: [0, 1], 1: [0, 1] }), 0, 1, { kind: 'bomb', cell: 0 }));
    expect(g).toMatchObject({ phase: 'aim', parting: [1] });
    expect(g.sides[1].powers.scorched).toBe(1);
  });
  it('the one afloat can use it first, and then the other one answers', () => {
    let g = has(battle(2, on, { 0: [0], 1: [0, 1] }), 0);
    g = next(order(g, 0, 1, top));
    expect(g).toMatchObject({ phase: 'aim', parting: [1] });
    expect(next(order(g, 1, 0, top))).toMatchObject({ phase: 'over', winners: [0, 1] });
  });
  it('both sunk in the same round is a draw right away: there’s nobody left to aim at', () => {
    const g = battle(2, { ...on, turns: 'all' }, { 0: [0], 1: [0] });
    for (const [ready, o] of [[g, { cell: 0 }], [has(g, 0, 1), top]])
      expect(next(order(order(ready, 0, 1, o), 1, 0, o))).toMatchObject({ phase: 'over', winners: [0, 1], parting: [] });
  });
  it('two sunk by the last one in the same round both fire, and only who sinks it shares the draw', () => {
    // Everybody fires: side 1 is sunk by side 0, and side 2 by side 1.
    const start = () => {
      const g = battle(3, { ...on, turns: 'all' }, { 0: [0, 1], 1: [0], 2: [0] });
      return next(order(order(order(g, 0, 1, { cell: 0 }), 1, 2, { cell: 0 }), 2, 0));
    };
    expect(start()).toMatchObject({ phase: 'aim', parting: [1, 2] });
    const both = (a, b) => next(order(order(start(), 1, 0, a), 2, 0, b));
    expect(both(top, low)).toMatchObject({ phase: 'over', winners: [0, 1] });
    expect(both(low, top)).toMatchObject({ phase: 'over', winners: [0, 2] });
    expect(both(top, top)).toMatchObject({ phase: 'over', winners: [0, 1, 2] });
    expect(both(low, low)).toMatchObject({ phase: 'over', winners: [0] });
  });
  it('a parting shot that leaves only one fleet: the one it sank gets to answer', () => {
    // Three fleets: 0 sinks 1, 1 takes 2 along, and 2 takes 0 along.
    let g = has(battle(3, on, { 0: [0, 1], 1: [0], 2: [0, 1] }), 1);
    g = next(order(g, 0, 1, { cell: 0 }));
    g = next(order(g, 1, 2, top));
    expect(g).toMatchObject({ phase: 'aim', parting: [2] });
    expect(next(order(g, 2, 0, low))).toMatchObject({ phase: 'over', winners: [0] });
    // It’s between the last two. The one who was sunk before them is out of it.
    expect(next(order(g, 2, 0, top))).toMatchObject({ phase: 'over', winners: [0, 2] });
  });
  it('works the same in teams, for kids and in Classic', () => {
    for (const s of [{ who: 'teams' }, { level: 'kids' }, { powers: false }]) {
      const g = sunk(2, s);
      expect(g, JSON.stringify(s)).toMatchObject({ phase: 'aim', parting: [1] });
      expect(next(order(g, 1, 0, top)), JSON.stringify(s)).toMatchObject({ phase: 'over', winners: [0, 1] });
    }
  });

  it('has a clock, also when setup has none, and goes off by itself', () => {
    const { partingSeconds } = config;
    const g = sunk();
    expect(g.endsAt).toBe(partingSeconds * 1000);
    const auto = reduce(g, { type: 'auto' });
    expect(auto.volley.shots).toMatchObject([{ from: 1, to: 0, kind: 'scorched' }]);
    expect(next(auto).phase).toBe('over');
    // The time to aim from setup goes first, and with more fleets left everything is as before.
    expect(sunk(2, { time: 20 }).endsAt).toBe(20000);
    expect(sunk(3).endsAt).toBe(null);
    // Alone on a phone there’s nobody waiting.
    expect(sunk(2, { solo: true }).endsAt).toBe(null);
  });
  it('the host can end the battle instead, and then the one afloat wins', () => {
    expect(reduce(sunk(), { type: 'end' })).toMatchObject({ phase: 'over', winners: [0] });
  });
  it.each(['easy', 'normal', 'hard'])('a computer captain fires it where it counts (%s)', (skill) => {
    const g = sunk();
    const o = botOrder(g, 1, skill);
    expect(o).toMatchObject({ to: 0, kind: 'scorched' });
    const end = next(order(g, 1, 0, o));
    expect(end.phase).toBe('over');
    // What's left of side 0 is right next to its burning squares, so only an easy one can miss it.
    if (skill !== 'easy') expect(end.winners).toEqual([0, 1]);
  });
  afterEach(() => vi.restoreAllMocks());
  it('whole games end, and everybody who was sunk has had their Scorched Earth', () => {
    vi.spyOn(Math, 'random').mockImplementation(dice(27));
    const captains = Array.from({ length: 6 }, (_, i) => ({ name: `Captain ${i + 1}`, bot: true }));
    let draws = 0;
    for (let i = 0; i < 24; i++) {
      const count = [2, 3, 6][i % 3];
      const g = finish(captains.slice(0, count), { who: count > 2 ? 'ffa' : 'duel', turns: i % 2 ? 'one' : 'all', level: i % 4 ? 'kids' : 'regular', powers: i % 5 > 0, scorched: true });
      draws += g.winners.length > 1 ? 1 : 0;
      // Everybody who was sunk has fired it, unless they all went down together.
      if (g.winners.length === 1) g.sides.forEach((s, k) => k !== g.winners[0] && expect([s.scorched, s.powers.scorched]).toEqual([true, 0]));
      else g.winners.forEach((k) => expect(g.sides[k].out).not.toBe(null));
    }
    expect(draws).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------- the message after a shot

// Bug of 2026-12-24: when a big bomb hit just one square, the message named the middle of the bomb.
describe('Battleship: the message after a shot', () => {
  const square = (name) => (Number(name.slice(1)) - 1) * 10 + name.charCodeAt(0) - 65;
  const message = (name, o) => {
    const view = publicView(landed(order(battle(2, { turns: 'one' }), 0, 1, { cell: square(name), ...o })));
    return inWords(view, view.volley.shots[0]).text;
  };
  // Column E only has a ship in the top row.
  it('names the square that was hit, not the one that was aimed at', () => {
    expect(message('E2', { kind: 'bomb' })).toBe('🔥 Hit! P1 got P2 at E1');
    expect(message('E7', { kind: 'torpedo', dir: 'col' })).toBe('🔥 Hit! P1 got P2 at E1');
    expect(message('E1', { kind: 'shot' })).toBe('🔥 Hit! P1 got P2 at E1');
  });
  it('names the middle of a big bomb that missed', () => {
    expect(message('I6', { kind: 'bomb' })).toBe('💦 P1 missed with the big bomb at I6');
  });
});
