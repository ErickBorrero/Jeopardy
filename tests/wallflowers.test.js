// Wallflowers: the rules, and both places you can hide in.
import { describe, expect, test } from 'vitest';
import * as G from '../games/wallflowers/game.js';
import * as M from '../games/wallflowers/map.js';
import * as B from '../games/wallflowers/bots.js';
import { MAPS, getMap, placeFor } from '../games/wallflowers/maps/index.js';
import { SCALE } from '../games/wallflowers/textures.js';

const S = { map: 'house', seekers: 'auto', rounds: 'all', hide: 90, seek: 180, whistle: 'normal' };
const people = (n) => Array.from({ length: n }, (_, i) => ({ name: `P${i}` }));

describe('Wallflowers rules', () => {
  test('everybody gets a turn as seeker', () => {
    for (let n = 2; n <= 10; n++) {
      let g = G.newGame(people(n), S);
      for (let i = 0; i < g.rounds; i++) g = G.nextRound(g);
      expect(g.sought.every((t) => t >= 1)).toBe(true);
    }
  });
  test("a seeker's phone isn't told where hiders are until the hunt starts", () => {
    const g = G.nextRound(G.newGame(people(4), S));
    const s = g.roles.indexOf('s');
    const h = g.roles.indexOf('h');
    expect(G.maySee(g, s, h)).toBe(false);
    expect(G.maySee(G.startSeek(g), s, h)).toBe(true);
  });
  test('somebody found is out, and does not join the seekers', () => {
    const g = G.startSeek(G.nextRound(G.newGame(people(4), S)));
    const s = g.roles.indexOf('s');
    const h = g.roles.indexOf('h');
    const after = G.find(g, h, s);
    expect(after.roles[h]).toBe('x');
    expect(after.roles.filter((r) => r === 's')).toHaveLength(1);
    expect(G.find(after, h, s)).toBe(null);
  });
  test('"a different place every round" really changes the place', () => {
    let at = placeFor('switch', null);
    for (let i = 0; i < 6; i++) {
      const next = placeFor('switch', at);
      expect(MAPS[next]).toBeTruthy();
      expect(next).not.toBe(at);
      at = next;
    }
    expect(placeFor('museum', 'house')).toBe('museum');
    expect(placeFor('gone', null)).toBe('house');
  });
});

describe.each(Object.keys(MAPS))('Wallflowers place: %s', (id) => {
  const map = getMap(id);
  test('every room can be walked to from the start', () => {
    map.rooms.forEach((r) => {
      const [x, z] = B.randomSpot(map, r.id);
      expect(M.roomAt(map, x, z)?.id).toBe(r.id);
      expect(B.route(map, map.spawn.x, map.spawn.z, x, z).length).toBeGreaterThan(0);
    });
  });
  test('nobody runs through a wall', () => {
    const walls = map.solid.filter((b) => b[4] - b[1] > 2.05 && b[4] > 2.2);
    for (let k = 0; k < 60; k++) {
      const [x, z] = B.randomSpot(map);
      const p = { x, y: 0, z, vy: 0 };
      let a = Math.random() * 6.3;
      for (let i = 0; i < 200; i++) {
        if (Math.random() < 0.05) a = Math.random() * 6.3;
        const o = [p.x, p.y + 0.5, p.z];
        M.walk(map, p, Math.cos(a) * 3.2, Math.sin(a) * 3.2, 0.033, { jump: Math.random() < 0.04 });
        const d = [p.x - o[0], 0, p.z - o[2]];
        const l = Math.hypot(...d);
        if (l > 1e-4) expect(M.rayBoxes(walls, o, d.map((v) => v / l), l)).toBe(null);
      }
    }
  });
  test('computer players find somewhere to hide', () => {
    const spots = [];
    for (let i = 0; i < 6; i++) spots.push(B.hidingSpot(map, spots));
    expect(spots.filter((s) => s.pose === 'wall').length).toBeGreaterThan(3);
  });
  test('every camera names a room and is inside the building', () => {
    map.cams.forEach((c) => {
      expect(map.rooms.some((r) => c.name.startsWith(r.name))).toBe(true);
      expect(c.at[0] > 0 && c.at[0] < map.size[0] && c.at[1] < map.height && c.at[2] > 0 && c.at[2] < map.size[1]).toBe(true);
    });
  });
  test('patterns that repeat across a wall or floor have a size', () => {
    map.parts.forEach((p) => p.looks?.forEach((l) => l.world && expect(SCALE[l.tex]).toBeGreaterThan(0)));
  });
});

// Bug: opening the paints while facing something close squeezed the camera right up against you.
test('the painting camera stands back even when something is right in front', () => {
  const map = getMap('museum');
  const [x, z] = [12, 11.75]; // nose to a plinth
  const p = { x, y: 0, z, yaw: Math.PI, pose: 'stand' };
  const front = M.rayBoxes(map.solid, [x, 0.4, z], [0, 0, 1], 2);
  expect(front.t).toBeLessThan(0.6);
  expect(M.openSide(map, p, -0.12, 2).room).toBeGreaterThan(1.9);
});
