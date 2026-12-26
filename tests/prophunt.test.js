// Prop Hunt: the rules. (Everything you can turn into, where it stands, and the computer players: see places/.)
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { hiderStep } from '../games/prophunt/bots.js';
import config from '../games/prophunt/config.json';
import * as G from '../games/prophunt/game.js';
import { bareOf } from '../games/prophunt/place.js';
import { freeze } from './play.jsx';

const S = { map: 'house', seekers: 'auto', rounds: 'all', hide: 120, seek: 180, whistle: 'normal', zaps: 2 };
const people = (n) => Array.from({ length: n }, (_, i) => ({ name: `P${i}` }));
// A round that's just started, with nothing in it that can change.
const hiding = (n, settings) => freeze(G.nextRound(G.newGame(people(n), { ...S, ...settings }), 0));
// The same with the hunt on since 0. s: a seeker, h: a hider.
const hunting = (n, settings) => {
  const g = freeze(G.startSeek(hiding(n, settings), 0));
  return { g, s: g.roles.indexOf('s'), h: g.roles.indexOf('h') };
};

describe('Prop Hunt rules', () => {
  test('as many seekers as in Wallflowers: 2 of 8 players, and a third with the 10th', () => {
    const seekers = (n) => hiding(n).roles.filter((r) => r === 's').length;
    expect([2, 4, 5, 6, 8, 9, 10].map(seekers)).toEqual([1, 1, 1, 2, 2, 2, 3]);
  });
  test.each(config.zapOptions)('out after %i zaps, and not before', (zaps) => {
    let { g, s, h } = hunting(5, { zaps });
    for (let n = 1; n < zaps; n++) {
      g = freeze(G.zap(g, h, s, 20000));
      expect([g.roles[h], g.hits[h], g.found[h]]).toEqual(['h', n, undefined]);
    }
    g = freeze(G.zap(g, h, s, 61000));
    expect([g.roles[h], g.found[h]]).toEqual(['x', { by: s, at: 61000 }]);
    expect(g.roles.filter((r) => r === 's'), 'they watch, and don’t join the seekers').toHaveLength(1);
    expect(G.zap(g, h, s), 'out is out').toBe(null);
  });
  test('only a seeker can zap, only hiders get zapped, and only during the hunt', () => {
    const { g, s, h } = hunting(8);
    const other = g.roles.lastIndexOf('s');
    expect(G.zap(g, s, h)).toBe(null);
    expect(G.zap(g, other, s)).toBe(null);
    expect(G.zap(hiding(4), 0, 1) ?? G.zap(hiding(4), 1, 0)).toBe(null);
  });
  test('zaps don’t carry over into the next round', () => {
    const { g, s, h } = hunting(4);
    const after = G.endRound(G.zap(g, h, s, 20000), 30000);
    expect(after.hits[h]).toBe(1);
    expect(G.nextRound(after).hits).toEqual({});
  });
  test('points: for staying in, for getting somebody out, but none for a zap they walked away from', () => {
    const { every, survived, find } = config.points;
    let { g, s } = hunting(4);
    const [a, b, c] = G.hidersLeft(g);
    g = G.zap(G.zap(g, a, s, 40000), a, s, 61000); // out
    g = G.zap(g, b, s, 90000); // got away
    const { gained, scores, hidersWon } = G.endRound(freeze(g), 180000);
    expect([gained[s], gained[a], gained[b], gained[c]]).toEqual([find, Math.floor(61 / every), 180 / every + survived, 180 / every + survived]);
    expect(scores).toEqual(gained);
    expect(hidersWon).toBe(true);
  });
  test('everybody whistles as often as setup says, and more in the last half minute', () => {
    const { g } = hunting(4);
    const gaps = (now) => Array.from({ length: 200 }, () => G.whistleGap(g, now) / 1000);
    const [from, to] = config.whistles.normal.every;
    expect([from, to]).toEqual([20, 30]);
    expect(Math.min(...gaps(0))).toBeGreaterThanOrEqual(from);
    expect(Math.max(...gaps(0))).toBeLessThanOrEqual(to);
    expect(Math.max(...gaps(160000))).toBeLessThanOrEqual(config.lastWhistles.every[1]);
  });
  test('changing takes longer to come back once the hunt is on', () => {
    expect(G.changeWait(hiding(4))).toBe(config.change.hide);
    expect(G.changeWait(hunting(4).g)).toBe(config.change.hunt);
    expect(config.change.hunt).toBeGreaterThan(config.change.hide);
  });
  // Some of the family's phones and the TV computer draw a newer one as an empty box.
  test('only emojis from 2019 or before', () => {
    const newer = /[\u{1F6D6}-\u{1F6DF}\u{1F6FB}-\u{1F6FF}\u{1F7F0}\u{1F90C}\u{1F972}\u{1F977}-\u{1F979}\u{1F9A3}\u{1F9A4}\u{1F9AB}-\u{1F9AD}\u{1F9CB}\u{1F9CC}\u{1FA74}-\u{1FA77}\u{1FA7B}-\u{1FA7F}\u{1FA83}-\u{1FA8F}\u{1FA96}-\u{1FAFF}]/gu;
    const texts = readdirSync('games/prophunt').map((f) => [f, readFileSync(`games/prophunt/${f}`, 'utf8').match(newer)]);
    expect(texts.filter(([, found]) => found)).toEqual([]);
  });
});

// Bug: a computer hider who couldn't get to the thing it wanted, like a present in the middle of a big table, stood there for the
// rest of the round. It did pick something else, but never set off again.
test('a computer hider who can’t get to a thing goes for another one', () => {
  const map = bareOf('house');
  const { x, z } = map.spawn;
  const [kind, cx, cz] = [map.kinds.findIndex((k) => k?.name === 'stool'), 5, 15.9];
  const fence = [[-1, -1, 1, -0.8], [-1, 0.8, 1, 1], [-1, -1, -0.8, 1], [0.8, -1, 1, 1]].map(([x0, z0, x1, z1]) => [cx + x0, 0, cz + z0, cx + x1, 1, cz + z1]);
  const loose = [{ kind, x: cx, y: 0, z: cz, turn: 0 }, { kind, x, y: 0, z, turn: 0 }];
  const place = { ...map, loose, solid: [...map.solid, ...fence] };
  const spot = { kind, x: x + 0.5, y: 0, z, turn: 0 };
  const a = { x, y: 0, z, yaw: 0, kind: 0, mv: 0, changeAt: 0 };
  const mind = {};
  const goFor = (copy) => {
    mind.plan = { copy, spot };
    for (let now = 0; now < 60000; now += 50) {
      if (hiderStep(place, a, mind, now, 0.05, config.speed.hider, 2)) return 'there';
      if (!mind.plan) return 'can’t get to it';
    }
    return 'nothing happened';
  };
  expect(goFor(0)).toBe('can’t get to it');
  expect(Math.hypot(a.x - x, a.z - z)).toBeGreaterThan(2);
  expect(goFor(1)).toBe('there');
  expect([a.kind, a.x, a.z]).toEqual([kind, spot.x, spot.z]);
});
