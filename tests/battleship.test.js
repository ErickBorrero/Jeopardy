// Bug of 2026-12-23: a battle of only computer captains never left the "place your ships" step.
import { describe, expect, it } from 'vitest';
import { botOrder } from '../games/battleship/bots.js';
import { reduce, startGame, validFleet } from '../games/battleship/game.js';

const settings = { level: 'regular', turns: 'all', powers: false, time: 0 };
function finish(sides, s) {
  let g = reduce(startGame({ sides, settings: { ...settings, ...s } }), { type: 'begin', now: 0 });
  expect(g.phase, 'the battle has to start').toBe('aim');
  for (let i = 0; i < 4000 && g.phase !== 'over'; i++) {
    if (g.phase === 'aim') {
      const from = g.sides.findIndex((x, k) => x.out == null && !g.orders[k] && (g.settings.turns === 'all' || g.turn === k));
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
