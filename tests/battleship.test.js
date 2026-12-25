// Bug of 2026-12-23: a battle of only computer captains never left the "place your ships" step.
import { describe, expect, it } from 'vitest';
import { botOrder } from '../games/battleship/bots.js';
import { area, publicView, reduce, shipCells, startGame, validFleet, waitingFor } from '../games/battleship/game.js';
import { describe as inWords } from '../games/battleship/parts.jsx';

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
  it('no parting shot with one fleet left, or when it was used, or when it is off', () => {
    expect(next(order(battle(2, on, { 1: [0] }), 0, 1, { cell: 0 })).phase).toBe('over');
    const used = battle(3, on, { 1: [0] });
    used.sides[1] = { ...used.sides[1], scorched: true, powers: { ...used.sides[1].powers, scorched: 0 } };
    expect(next(order(used, 0, 1, { cell: 0 })).parting).toEqual([]);
    expect(next(order(battle(3, { turns: 'one' }, { 1: [0] }), 0, 1, { cell: 0 })).parting).toEqual([]);
  });
  const bots = Array.from({ length: 6 }, (_, i) => ({ name: `Captain ${i + 1}`, bot: true }));
  it.each(['all', 'one'])('whole games with computer captains, firing: %s', (turns) => {
    for (let i = 0; i < 8; i++) {
      finish(bots, { who: 'ffa', turns, powers: true, scorched: true });
      finish(bots.slice(0, 3), { who: 'ffa', turns, level: 'kids', powers: false, scorched: true });
    }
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
