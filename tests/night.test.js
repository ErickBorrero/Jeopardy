// The rules of Children of the Night, without a screen: light is a wall, what every child can do, who knows what, and whole
// games between computer players.
import { beforeEach, describe, expect, it } from 'vitest';
import config from '../games/night/config.json';
import * as G from '../games/night/game.js';
import { LANTERN_HEIGHT, START_STONES, hides, stones } from '../games/night/board.js';
import { packGrid, unpackGrid } from '../games/night/grid.js';
import { edgesOf } from '../games/night/edge.js';
import { DEPTH_H, DEPTH_W, depthOf } from '../games/night/glow.js';
import { lightAt } from '../games/night/light.js';
import { Match, pack } from '../games/night/match.js';
import { BIG, ME, POND, SIZE, barred, inPond, leap, lit, mapFor, roomFor, sneak, toBoard, toWorld, treeAt, UNITS } from '../games/night/place.js';
import { SheetChild } from '../games/night/sheet-child.js';
import { PictureFigure } from '../games/night/picture-figure.js';
import { RING as GRIP } from '../games/night/lantern.js';
import { AWAY, Forest, TALL } from '../games/night/world.js';
import * as Scenery from '../games/night/scenery.js';
import { dice, freeze } from './play.jsx';
import { existsSync } from 'node:fs';
import * as THREE from 'three';

// Right where the lantern is
const stoneSpot = (m) => {
  const [x, z] = toWorld(stones[m.g.at].x, stones[m.g.at].y);
  return { x, z };
};
const NOW = 1_000_000;
// A game with these children (the first player is the Seeker), in the children's turn. Everybody's a person.
function sneaking(...who) {
  const heard = [];
  const m = new Match({ random: dice(5), event: (name) => heard.push(name) });
  m.use({ ...G.newGame([{ name: 'Seeker' }, ...who.map((name) => ({ name }))]), picked: [0], wish: [null, ...who] });
  m.start(NOW);
  m.g = freeze({ ...m.g, turn: 1, prev: stones[m.g.at].nb[0] });
  m.sneak(NOW);
  m.heard = heard;
  m.now = NOW;
  return m;
}
// Every spot in the forest where a child can stand in the dark, half a meter apart
const darkSpots = (m, who = 'wood') => {
  const out = [];
  for (let x = 0.5; x < SIZE[0]; x += 0.5) for (let z = 0.5; z < SIZE[1]; z += 0.5) if (roomFor(mapFor(who), { x, z }) && !lit(m.grid, { x, z })) out.push({ x, z });
  return out;
};
const put = (m, i, p) => Object.assign(m.kids[i], { x: p.x, z: p.z });
const at = (m, i, p, now) => m.ask(i, 'at', { r: m.g.rid, t: m.g.turn, p: pack({ ...m.kids[i], ...p }) }, now);

describe('the light', () => {
  it('is dim: with the usual setting it never covers more than a seventh of the forest', () => {
    const parts = stones.map((s) => lightAt(s.id, 4).reduce((a, b) => a + b) / (120 * 80));
    expect(Math.max(...parts)).toBeLessThan(1 / 7);
    expect(Math.min(...parts)).toBeGreaterThan(0.01);
  });
  it('comes out the same on the phones, and its edge goes all around it', () => {
    const grid = lightAt(40, 4);
    expect(unpackGrid(packGrid(grid))).toEqual(grid);
    const lines = edgesOf(grid);
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) for (const p of line) expect(p.every(Number.isFinite)).toBe(true);
  });
  it('looks soft, but shows every spot that the rules call lit, and none that they call dark', () => {
    for (const s of stones) {
      const grid = lightAt(s.id, 6);
      const depth = depthOf(grid);
      const wide = DEPTH_W / 2;
      expect((DEPTH_H / 2) * wide).toBe(grid.length);
      const deepest = new Float32Array(grid.length).fill(-99);
      depth.forEach((d, k) => {
        const cell = (((k / DEPTH_W) | 0) >> 1) * wide + ((k % DEPTH_W) >> 1);
        deepest[cell] = Math.max(deepest[cell], d);
      });
      expect(grid.filter((on, k) => on && deepest[k] < 0.2).length, `lit but not seen, stone ${s.id}`).toBe(0);
      // (A dark gap that's thinner than a child is no place to be.)
      const dark = (k) => [-1, 0, 1].every((a) => [-1, 0, 1].every((b) => !grid[k + a * wide + b]));
      expect(grid.filter((on, k) => dark(k) && deepest[k] > 1).length, `seen but not lit, stone ${s.id}`).toBe(0);
      expect(Math.max(...depth)).toBeGreaterThan(3);
    }
  });
  it('stops a child that walks into it, from anywhere and however slow the phone is', () => {
    const m = sneaking('wood', 'bat');
    const spots = darkSpots(m).filter((_, i) => i % 9 === 0);
    let stopped = 0;
    for (const dt of [0.016, 0.12])
      for (const spot of spots) {
        const p = { ...spot, y: 0 };
        const goal = toWorld(stones[m.g.at].x, stones[m.g.at].y);
        for (let k = 0; k < 3 / dt; k++) {
          const d = Math.hypot(goal[0] - p.x, goal[1] - p.z) || 1;
          if (sneak(mapFor('wood'), m.grid, p, ((goal[0] - p.x) / d) * 2, ((goal[1] - p.z) / d) * 2, dt)) stopped++;
          if (lit(m.grid, p)) throw new Error(`in the light at ${p.x}, ${p.z}`);
        }
      }
    expect(stopped).toBeGreaterThan(20);
  });
  it('isn’t walked through by a phone that says so either, nor farther or faster than somebody can walk', () => {
    const m = sneaking('wood', 'bat');
    const was = { ...m.kids[1] };
    const [x, z] = toWorld(stones[m.g.at].x, stones[m.g.at].y);
    at(m, 1, { x, z }, NOW + 60000);
    expect([m.kids[1].x, m.kids[1].z, m.kids[1].fix]).toEqual([was.x, was.z, was.fix + 1]);
    const far = darkSpots(m).find((p) => Math.hypot(p.x - was.x, p.z - was.z) > config.steps + 1);
    at(m, 1, far, NOW + 60000);
    expect(m.kids[1].fix).toBe(was.fix + 2);
    const near = darkSpots(m).find((p) => Math.hypot(p.x - was.x, p.z - was.z) > 3 && Math.hypot(p.x - was.x, p.z - was.z) < 6);
    at(m, 1, near, NOW + 100);
    expect(m.kids[1].fix, 'too fast').toBe(was.fix + 3);
    at(m, 1, near, NOW + 9000);
    expect(m.kids[1].x).toBeCloseTo(near.x, 2);
  });
});

describe('what every child can do', () => {
  it('the wooden mask gets fireflies from farther away', () => {
    for (const [who, want] of [['wood', 1], ['stone', 0]]) {
      const m = sneaking(who, 'bat');
      const p = m.kids[1];
      m.g = { ...m.g, flies: [{ id: 0, x: p.x + 2, z: p.z }, { id: 1, x: 1, z: 1 }] };
      m.touch(1, NOW);
      expect(m.g.flies.filter((f) => f.gone != null)).toHaveLength(want);
    }
  });
  it('whoever is woken gets half their steps and walks in that same round', () => {
    const m = sneaking('wood', 'bat', 'fox');
    const spot = darkSpots(m)[0];
    [1, 2, 3].forEach((i) => put(m, i, spot));
    m.g = { ...m.g, frozen: { 2: 1, 3: 1 }, budget: { ...m.g.budget, 2: 0, 3: 0 }, done: { 2: true, 3: true } };
    m.touch(1, NOW);
    expect(m.g.frozen).toEqual({});
    expect([1, 2, 3].map((i) => m.g.budget[i])).toEqual([8, 5, 8]);
    m.tick(NOW + 50);
    expect(m.g.phase).toBe('sneak');
    expect([m.g.done[2], m.g.done[3]]).toEqual([false, false]);
    expect(m.place(2, { x: spot.x + 0.1, z: spot.z }, NOW + 500)).toBe(true);
    expect(m.kids[2].walked).toBeCloseTo(0.1);
  });
  it('nobody wakes in the light, and a friend has to be close', () => {
    const m = sneaking('stone', 'bat');
    const spots = darkSpots(m);
    const a = spots.find((p) => spots.some((q) => q.x === p.x + 2 && q.z === p.z));
    put(m, 1, a);
    for (const [spot, still] of [[{ x: a.x + 2, z: a.z }, 1], [{ x: a.x + 0.8, z: a.z }, undefined], [stoneSpot(m), 1]]) {
      put(m, 2, spot);
      m.g = { ...m.g, frozen: { 2: 1 } };
      if (still && spot.x !== a.x + 2) put(m, 1, spot);
      m.touch(1, NOW);
      expect(m.g.frozen[2]).toBe(still);
    }
  });
  it('the stone child melts free after one round, if it’s dark there, and walks right away', () => {
    const m = sneaking('stone', 'bat');
    const dark = darkSpots(m)[0];
    put(m, 1, dark);
    const round = (turn) => {
      m.g = { ...m.g, turn };
      m.sneak(NOW);
      return [m.g.frozen[1], m.g.budget[1]];
    };
    m.g = { ...m.g, frozen: { 1: 1, 2: 1 } };
    expect(round(1)).toEqual([1, 0]);
    put(m, 1, stoneSpot(m));
    expect(round(2)).toEqual([1, 0]); // still in the light
    put(m, 1, dark);
    expect(round(3)).toEqual([undefined, config.steps]);
    expect(m.g.news.text).toContain('melted free');
    expect(m.g.frozen[2]).toBe(1); // only the stone child
  });
  it('every few rounds the Seeker hears which areas the children are in, and the raven can add two fake ones', () => {
    const { every, cols, rows } = config.ping;
    const m = sneaking('raven', 'bat', 'fox');
    const spots = darkSpots(m);
    const area = (p) => G.areaAt(...toBoard(p.x, p.z));
    const call = (i, a) => m.ask(i, 'decoy', { r: m.g.rid, area: a }, NOW);
    const other = spots.find((p) => area(p) !== area(spots[0]));
    const listen = (turn, before = () => {}, frozen = { 3: 1 }) => {
      put(m, 1, spots[0]);
      put(m, 2, spots[0]);
      put(m, 3, other); // frozen, so it doesn't make a sound
      m.g = { ...m.g, phase: 'sneak', turn, frozen, decoy: [], done: {} };
      before();
      m.seek(NOW);
      return G.publicView(m.g);
    };
    for (let t = 0; t < every * 3; t++) expect(G.heard(listen(t)), `round ${t + 1}`).toEqual((t + 1) % every ? null : [area(spots[0])]);
    const free = Array.from({ length: cols * rows }, (_, a) => a).filter((a) => a !== area(spots[0]));
    const last = every - 1;
    // The raven only, only right before, and it can still change
    expect(G.heard(listen(last, () => call(2, free[0])))).toEqual([area(spots[0])]);
    listen(last - 1, () => call(1, free[0]));
    expect(m.g.decoy).toEqual([]);
    for (const bad of [-1, cols * rows, 1.5, '1', undefined]) {
      listen(last, () => call(1, bad));
      expect(G.heard(m.g)).toEqual([area(spots[0])]);
    }
    expect(G.heard(listen(last, () => call(1, free[0]), { 1: 1, 3: 1 }))).toEqual([area(spots[0])]); // frozen itself
    for (const fake of free) {
      const also = free.find((a) => a !== fake);
      const seen = listen(last, () => {
        // One too many takes the place of the first
        const rest = free.filter((a) => a !== fake && a !== also);
        [rest[0], also, fake].forEach((a) => call(1, a));
        expect(G.secretsFor(m.g)[1].decoy).toEqual([also, fake]);
        expect(G.secretsFor(m.g)[2]?.decoy).toBeUndefined();
        expect(JSON.stringify([G.publicView(m.g), G.secretsFor(m.g)[0]])).not.toContain('decoy');
      });
      // Nothing says which one is fake: they're in order
      expect(seen.ping).toEqual({ turn: every, areas: [area(spots[0]), fake, also].sort((a, b) => a - b) });
      expect(JSON.stringify(seen)).not.toContain('decoy');
      expect(m.g.decoy).toEqual([]); // a new one next time
    }
    // Tapping it again takes it back
    expect(G.heard(listen(last, () => (call(1, free[0]), call(1, free[0]))))).toEqual([area(spots[0])]);
  });
  it('the bat flies where it likes, for three quarters of the steps, lands in the dark, and rests for a round', () => {
    const m = sneaking('bat', 'wood');
    const from = darkSpots(m).find((p) => lit(m.grid, { x: p.x + 1, z: p.z }) && lit(m.grid, { x: p.x + 2, z: p.z }));
    put(m, 1, from);
    put(m, 2, from);
    const go = (i, x, now) => m.ask(i, 'at', { r: m.g.rid, t: m.g.turn, p: pack({ ...m.kids[i], x, z: from.z }) }, now);
    m.ask(2, 'fly', { r: m.g.rid }, NOW);
    expect(m.heard).not.toContain('fly');
    go(1, from.x + 1, NOW + 1000);
    expect(m.kids[1].x).toBe(from.x); // on foot the light is a wall
    m.ask(1, 'fly', { r: m.g.rid }, NOW + 1000);
    expect(m.heard).toContain('fly');
    const walked = m.kids[1].walked;
    const flies = m.g.flies;
    m.g = { ...m.g, flies: [{ id: 99, x: from.x + 1, z: from.z }, ...flies] };
    go(1, from.x + 1, NOW + 2000);
    go(1, from.x + 2, NOW + 3000);
    expect(m.kids[1].x).toBeCloseTo(from.x + 2);
    expect(m.kids[1].walked - walked).toBeCloseTo(2 * config.bat.cost);
    expect(config.bat.cost).toBe(0.75);
    expect(m.g.flies[0].gone).toBeUndefined(); // not from the air
    // It says that it lands in the light: it comes down in the dark next to it
    m.ask(1, 'land', { r: m.g.rid, p: pack(m.kids[1]) }, NOW + 3100);
    expect(m.kids[1].air).toBeNull();
    expect(lit(m.grid, m.kids[1])).toBe(false);
    expect(roomFor(mapFor('bat'), m.kids[1])).toBe(true);
    // Not again in this round or the next one
    expect([0, 1, 2].map((n) => G.rest({ ...m.g, turn: m.g.turn + n }, 1))).toEqual([2, 1, 0]);
    expect(m.fly(1)).toBe(false);
  });
  it('a bat that’s still in the air when the turn is over comes down in the dark', () => {
    const m = sneaking('bat', 'wood');
    const from = darkSpots(m).find((p) => lit(m.grid, { x: p.x + 1, z: p.z }));
    put(m, 1, from);
    m.fly(1);
    m.place(1, { x: from.x + 1, z: from.z }, NOW + 1000);
    m.land(NOW + 2000);
    expect(m.g.phase).toBe('seek');
    expect(m.kids[1].air).toBeNull();
    expect(lit(m.grid, m.kids[1])).toBe(false);
  });
  it('the frog leaps out of the pond without using up steps, over light too, once every round', () => {
    const m = sneaking('frog', 'wood');
    const pond = { x: POND.x, z: POND.z };
    put(m, 1, pond);
    put(m, 2, pond);
    const spots = Array.from({ length: 24 }, (_, k) => ({ yaw: k / 4, to: leap(m.grid, pond, k / 4, config.frog) })).filter((o) => o.to);
    expect(spots.length).toBeGreaterThan(3);
    for (const { to } of spots) {
      expect(lit(m.grid, to) || inPond(to)).toBe(false);
      expect(to.far).toBeLessThanOrEqual(POND.r + config.frog.leap + 0.2);
    }
    const { yaw, to } = spots[0];
    m.kids[1].walked = m.g.budget[1]; // not a step left, and still not tired
    m.ask(2, 'leap', { r: m.g.rid, yaw }, NOW);
    expect(m.kids[2].air).toBeFalsy();
    m.tick(NOW + 10);
    expect(m.g.done[1]).toBeFalsy();
    m.ask(1, 'leap', { r: m.g.rid, yaw }, NOW + 20);
    expect(m.heard).not.toContain('leap'); // the TV would give it away
    expect(JSON.stringify(G.publicView(m.g))).not.toContain('leap');
    m.ask(1, 'at', { r: m.g.rid, t: m.g.turn, p: pack({ ...m.kids[1], x: to.x, z: to.z }) }, NOW + 900);
    expect(m.kids[1]).toMatchObject({ air: null, walked: m.g.budget[1] });
    expect(Math.hypot(m.kids[1].x - to.x, m.kids[1].z - to.z)).toBeLessThan(0.01);
    put(m, 1, pond);
    expect(m.leap(1, yaw, NOW + 1000)).toBeNull();
    m.g = { ...m.g, turn: m.g.turn + 1 };
    expect(m.leap(1, yaw, NOW + 1000)).toBeTruthy();
    m.tick(NOW + 9000); // its phone went quiet: it lands anyway
    expect(Math.hypot(m.kids[1].x - to.x, m.kids[1].z - to.z)).toBeLessThan(0.1);
  });
  it('a firefly flies over to Bramble on its own phone, and just goes out for everybody else', () => {
    const on = { id: 4, x: 5, z: 5 };
    for (const to of [{ x: 9, z: 5 }, null]) {
      const f = Object.assign(Object.create(Forest.prototype), { flies: new Map(), pulled: [], scene: new THREE.Scene(), glow: new THREE.Texture(), phone: true });
      f.setFlies([on], 2, to);
      f.setFlies([{ ...on, gone: 2 }], 2, to);
      expect(f.pulled).toHaveLength(to ? 1 : 0);
      if (!to) continue;
      const { g } = f.pulled[0];
      const go = (dt) => (f.pulled = f.pulled.filter((o) => f.pull(o, dt)));
      go(0.6);
      expect(g.position.x).toBeGreaterThan(5.5);
      go(1);
      expect([g.position.x, g.parent, f.pulled.length]).toEqual([9, null, 0]);
    }
  });
  it('fireflies come to the antlered child from 6 meters away', () => {
    const m = sneaking('wood', 'bat');
    const p = { x: 10, z: 8 };
    for (const [i, far, got] of [[1, 5.9, true], [1, 6.1, false], [2, 1, false]]) {
      put(m, i, p);
      m.g = { ...m.g, phase: 'sneak', flies: [{ id: 0, x: p.x + far, z: p.z }, { id: 1, x: 0.5, z: 0.5 }] };
      m.touch(i, NOW);
      expect(m.g.flies[0].gone != null).toBe(got);
    }
  });
  it('the bat gets 20% more meters than the others, rounded up, and the fox twice as many', () => {
    expect(config.stepOptions.map((n) => G.stepsOf('bat', n))).toEqual([8, 9, 10, 11, 12, 15]); // of 6, 7, 8, 9, 10 and 12
    const m = sneaking('bat', 'wood', 'fox');
    expect([1, 2, 3].map((i) => m.g.budget[i])).toEqual([10, 8, 16]);
  });
  it('only the frog gets into the pond, and the light can’t freeze it there, but not twice in a row', () => {
    const pond = { x: POND.x, z: POND.z };
    expect(roomFor(mapFor('frog'), pond)).toBe(true);
    expect(roomFor(mapFor('bat'), pond)).toBe(false);
    const m = sneaking('frog', 'wood');
    put(m, 1, pond);
    const shine = () => {
      const stone = stones.find((s) => lit(lightAt(s.id, 10), pond));
      m.g = { ...m.g, settings: { ...m.g.settings, light: 10 }, at: stone.nb[0], prev: null, roll: { dice: [1, 0], left: 1 } };
      m.go(stone.id, NOW);
    };
    m.seek(NOW);
    expect(m.heard).toContain('dive');
    shine();
    expect(m.g.frozen[1]).toBeUndefined();
    m.g = { ...m.g, frozen: {} };
    m.sneak(NOW);
    expect(inPond(m.kids[1])).toBe(true);
    m.seek(NOW);
    shine();
    expect(m.g.frozen[1]).toBe(m.g.turn);
  });
  it('a frog that the light shines on in the pond can swim, but not walk out into the light', () => {
    const m = sneaking('frog', 'wood');
    const stone = stones.find((s) => { const l = lightAt(s.id, 10); return lit(l, { x: POND.x, z: POND.z }) && lit(l, { x: POND.x, z: POND.z - POND.r - 0.5 }); });
    const grid = lightAt(stone.id, 10);
    const p = { x: POND.x, y: 0, z: POND.z };
    for (let k = 0; k < 60; k++) sneak(mapFor('frog'), grid, p, 0, -2, 0.05);
    expect(POND.z - p.z).toBeGreaterThan(0.5);
    expect(inPond(p)).toBe(true);
    m.g = { ...m.g, at: stone.id, settings: { ...m.g.settings, light: 10 } };
    put(m, 1, { x: POND.x, z: POND.z });
    at(m, 1, p, NOW + 5000);
    expect(m.kids[1].z).toBeCloseTo(p.z, 2);
  });
  it('the fox walks twice as far as the others, every round', () => {
    const m = sneaking('fox', 'wood');
    expect(m.g.budget).toEqual({ 1: 2 * config.steps, 2: config.steps });
    m.g = { ...m.g, turn: 2 };
    m.sneak(NOW);
    expect(m.g.budget).toEqual({ 1: 2 * config.steps, 2: config.steps });
  });
  it('two people can’t be the same child, and everybody who didn’t pick gets one that’s left', () => {
    let g = freeze(G.newGame(Array.from({ length: 7 }, (_, i) => ({ name: `P${i}` }))));
    g = freeze(G.choose(g, 1, 'bat'));
    expect(G.choose(g, 2, 'bat')).toBe(g);
    const is = G.cast(g, 0, dice(3));
    expect(is[0]).toBe(null);
    expect(is[1]).toBe('bat');
    expect(new Set(is.slice(1)).size).toBe(6);
  });
});

describe('who knows what', () => {
  it('the Seeker’s phone and the TV only hear where the frozen children are, until the game is over', () => {
    const m = sneaking('raven', 'bat', 'fox');
    m.g = { ...m.g, frozen: { 2: 1 }, meet: { tree: 3, by: 1 } };
    for (const i of [0, null]) expect(m.seenBy(i).map(Boolean)).toEqual([false, false, true, false]);
    expect(m.seenBy(1).map(Boolean)).toEqual([false, true, true, true]);
    const secrets = G.secretsFor(m.g);
    expect(secrets[0]).toBeUndefined();
    expect(JSON.stringify(G.publicView(m.g))).not.toMatch(/meet|budget|dive|leap/);
    m.finish('children', '', NOW);
    expect(m.seenBy(0).map(Boolean)).toEqual([false, true, true, true]);
  });
});

describe('winning', () => {
  it('the children only win when all fireflies are out, nobody is frozen, and everybody is around the same hiding place', () => {
    const m = sneaking('stone', 'bat');
    const h = hides[1];
    const around = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => { const [x, z] = toWorld(h.x + Math.cos(k * 0.8) * (h.r + 12), h.y + Math.sin(k * 0.8) * (h.r + 12)); return { x, z }; }).filter((p) => treeAt(p).includes(1));
    put(m, 1, around[0]);
    put(m, 2, around[1]);
    m.meeting(NOW);
    expect(m.g.phase).toBe('sneak');
    m.g = { ...m.g, flies: m.g.flies.map((f) => ({ ...f, gone: 1 })), frozen: { 2: 1 } };
    m.meeting(NOW);
    expect(m.g.phase).toBe('sneak');
    m.g = { ...m.g, frozen: {} };
    m.meeting(NOW);
    expect(m.g).toMatchObject({ phase: 'over', winner: 'children', wins: [0, 1, 1] });
  });
  it('the Seeker wins at dawn', () => {
    const m = sneaking('stone', 'bat');
    m.g = { ...m.g, turn: config.dawn };
    m.sneak(NOW);
    expect(m.g).toMatchObject({ phase: 'over', winner: 'seeker', wins: [1, 0, 0] });
  });
});

describe('whole games between computer players', () => {
  const play = (seed, n, s) => {
    const m = new Match({ random: dice(seed) });
    m.use({ ...G.newGame(Array.from({ length: n + 1 }, (_, i) => ({ name: `P${i}`, bot: true })), s), picked: [0] });
    let now = NOW;
    m.start(now);
    expect(START_STONES).toContain(m.g.at);
    while (m.g.phase !== 'over') {
      m.tick((now += 100));
      if (now > NOW + 2 * 3600_000) throw new Error(`game ${seed} never ends: ${JSON.stringify(m.g)}`);
      const walker = m.kids.findIndex((k, i) => k && !k.air && !k.over && !m.g.frozen[i] && ['sneak', 'hide'].includes(m.g.phase) && barred(mapFor(m.g.is[i]), m.grid, k));
      if (walker >= 0) throw new Error(`game ${seed}: player ${walker} (${m.g.is[walker]}) walks in the light in the ${m.g.phase} phase of round ${m.g.turn}, ${JSON.stringify(m.kids[walker])}, stood in the dark: ${JSON.stringify(m.minds[walker])}`);
    }
    return m.g;
  };
  let games;
  // One at a time, with a breath in between: on a slow computer, all of them in one go kept the test runner waiting for over a minute.
  beforeEach(async () => {
    if (games) return;
    games = [];
    for (let k = 0; k < 24; k++) {
      games.push(play(k + 1, [2, 3, 4, 6][k % 4], { skill: ['easy', 'normal', 'hard'][k % 3] }));
      await new Promise((r) => setImmediate(r));
    }
  }, 240000);
  it('always end, in a sensible number of rounds', () => {
    for (const g of games) {
      expect(g.turn).toBeGreaterThan(1);
      expect(g.turn).toBeLessThanOrEqual(config.dawn);
    }
  });
  it('are won by both sides', () => {
    const kids = games.filter((g) => g.winner === 'children').length;
    expect(kids).toBeGreaterThan(5);
    expect(kids).toBeLessThan(24);
  });
});

it('a child has room to stand between a tree and the ring around it', () => {
  for (const h of hides) {
    const some = Array.from({ length: 24 }, (_, k) => toWorld(h.x + Math.cos(k * 0.26) * (h.r + 14), h.y + Math.sin(k * 0.26) * (h.r + 14))).filter(([x, z]) => roomFor(mapFor('bat'), { x, z }) && treeAt({ x, z }).includes(h.id));
    expect(some.length, `${h.t} ${h.id}`).toBeGreaterThan(8);
  }
  expect(ME.r).toBeLessThan(0.3);
});

describe('the forest', () => {
  const kinds = {
    oak: (h, r, rnd) => Scenery.oak({ r, rnd, x: 0, z: 0 }),
    boulder: (h, r, rnd) => ({ wood: [Scenery.rock(r * 0.98, h.tall * BIG, rnd, { detail: 14 })] }),
    stump: (h, r, rnd) => Scenery.stump({ r, tall: h.tall * BIG, rnd }),
    pine: (h, r, rnd) => Scenery.pine({ r, tall: h.tall * BIG, low: 0.3, rnd }),
  };
  it.each(Object.entries(kinds))('%s stands where the rules say it is, on the ground', (t, make) => {
    const h = hides.find((o) => o.t === t);
    const r = h.r / UNITS;
    const { tufts = [], ...solid } = make(h, r, dice(3));
    let [wide, low, high] = [0, 9, 0];
    const at = new THREE.Vector3();
    const reach = () => {
      if (!Number.isFinite(at.x + at.y + at.z)) throw new Error(`${t} has a corner that's nowhere`);
      // As high as a child, that's as far as you'd bump into it
      if (at.y < ME.tall) wide = Math.max(wide, Math.hypot(at.x, at.z));
      [low, high] = [Math.min(low, at.y), Math.max(high, at.y)];
    };
    for (const g of Object.values(solid).flat()) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) reach(at.fromBufferAttribute(p, i));
    }
    // Every twig, from where it starts to its tip
    for (const [m] of tufts) for (const y of [0, 0.9]) reach(at.set(0, y, 0).applyMatrix4(m));
    expect(wide).toBeGreaterThan(r * 0.85);
    expect(wide).toBeLessThan(r * 1.4);
    expect(low).toBeGreaterThan(-0.2);
    expect(low).toBeLessThan(0.02);
    expect(high).toBeGreaterThan(h.tall * BIG * 0.9);
  });
  it('has its pictures', () => {
    for (const f of [...['floor', 'dirt', 'moss', 'stone', 'oak', 'pine', 'water', 'far', 'litter', 'rings'].map((n) => `forest-${n}`), 'title', 'title-phone', 'win-children', 'win-seeker', ...G.IDS.flatMap((who) => [`${who}-face`, `${who}-off`])]) expect(existsSync(`public/night/${f}.webp`), f).toBe(true);
  });
});

describe('the figures', () => {
  // How low and how high a figure (or a part of it) reaches.
  const reach = (meshes, name) => {
    let [low, high] = [9, -9];
    const at = new THREE.Vector3();
    for (const m of meshes) {
      m.skeleton.update();
      const p = m.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        m.applyBoneTransform(i, at.fromBufferAttribute(p, i));
        if (!Number.isFinite(at.x + at.y + at.z)) throw new Error(`${name} has a corner that's nowhere`);
        [low, high] = [Math.min(low, at.y), Math.max(high, at.y)];
      }
    }
    return [low, high];
  };
  it('have their pictures', () => {
    for (const who of [...G.IDS, 'seeker', 'lantern']) expect(existsSync(`public/night/${who}-sheet.webp`), who).toBe(true);
  });
  it.each(G.IDS)('%s stands on the ground, walks, freezes and thaws', (name) => {
    const kid = new (name === 'wood' ? SheetChild : PictureFigure)(name, '#fff', null);
    kid.group.updateMatrixWorld(true);
    const [low, high] = reach(kid.meshes, name);
    expect(Math.abs(low)).toBeLessThan(0.12);
    expect(high).toBeGreaterThan(1.6);
    expect(high).toBeLessThan(2.3);
    const step = () => kid.limbs.map((b) => b.leg.rotation.x).join();
    for (let i = 0; i < 9; i++) kid.tick(0.05, 1);
    const was = step();
    kid.tick(0.05, 1);
    expect(step()).not.toBe(was);
    kid.setFrozen(true);
    const still = step();
    kid.tick(0.05, 1);
    expect(step()).toBe(still);
    expect(kid.ice.value).toBe(1);
    kid.setFrozen(false);
    expect(kid.ice.value).toBe(0);
  });
  it('the Seeker stands on the ground, taller than the children, and holds the lantern up by its ring', () => {
    const seeker = new PictureFigure('seeker', null, null);
    seeker.group.updateMatrixWorld(true);
    const [low, high] = reach(seeker.meshes, 'seeker');
    expect(Math.abs(low)).toBeLessThan(0.12);
    expect(high).toBeGreaterThan(2.6);
    const ring = (LANTERN_HEIGHT * BIG + GRIP) / TALL;
    const hand = seeker.hold(ring);
    expect(hand.y).toBeCloseTo(ring, 1);
    expect(hand.z).toBeGreaterThan(0.3);
  });
  it('the bat opens its wings in the air, and folds them on the ground', () => {
    const bat = new PictureFigure('bat', '#fff', null);
    // Its wings are part of the same mesh as the rest, so they're folded right from the start: on the TV it may show up frozen.
    expect(bat.flaps.every((f) => f.scale.x < 0.01)).toBe(true);
    const wings = (air) => { bat.tick(0.05, 0, air); return bat.flaps.every((f) => f.visible); };
    expect([wings(false), wings(true), wings(false)]).toEqual([false, true, false]);
  });
  it('the bat’s legs hang still while it flies, and it bobs up and down', () => {
    const bat = new PictureFigure('bat', '#fff', null);
    const look = (moving, air) => {
      const seen = [];
      for (let n = 0; n < 120; n++) {
        bat.tick(0.05, moving, air);
        if (n > 40) seen.push([...bat.limbs.flatMap((b) => [b.leg.rotation.x, b.shin.rotation.x, b.foot.rotation.x]), bat.hip.position.y]);
      }
      return seen[0].map((_, i) => Math.max(...seen.map((r) => r[i])) - Math.min(...seen.map((r) => r[i])));
    };
    expect(Math.min(...look(1, false).slice(0, 6))).toBeGreaterThan(0.1); // on foot they walk
    const flying = look(1, true);
    expect(Math.max(...flying.slice(0, 6))).toBeLessThan(0.02);
    expect(flying[6]).toBeGreaterThan(0.15);
    expect(look(0, true)[6]).toBeLessThan(0.02); // in one place it doesn't bob
  });
  it('of children nobody may see are made ahead of time, one in every picture, and never shown', () => {
    const forest = { phone: false, kids: [], signsOf: [], scene: new THREE.Scene(), figure: (who) => new PictureFigure(who, '#fff', null), ripple() {}, near() {} };
    const list = ['bat', 'fox', 'stone'].map((who) => ({ ...AWAY, who, color: '#fff', name: who, tag: true }));
    for (let n = 1; n <= 3; n++) {
      Forest.prototype.setKids.call(forest, list, 0.02);
      expect(forest.kids.filter(Boolean).length).toBe(n);
      expect(forest.kids.some((k) => k?.group.visible)).toBe(false);
      expect(forest.signsOf.some((s) => s?.visible)).toBe(false);
    }
  });
});

// Without a graphics chip the smooth look came to 2 pictures a second, on the computer the whole family looks at.
it('the forest leaves out fur, small plants and costly light when the softest picture is still too slow', () => {
  const forest = Object.assign(Object.create(Forest.prototype), { scene: new THREE.Scene(), hair: 1, small: [new THREE.Object3D()], flatPictures: [], sharpness: { part: 0.8, spent: false } });
  const fox = new PictureFigure('fox', '#fff', null);
  forest.scene.add(fox.group);
  const costly = () => {
    let n = 0;
    forest.scene.traverse((o) => (n += o.material?.isMeshStandardMaterial ? 1 : 0));
    return n;
  };
  forest.easier();
  expect(costly()).toBeGreaterThan(0);
  expect(forest.small[0].visible).toBe(true);
  forest.sharpness.spent = true;
  forest.easier();
  forest.scene.add(forest.figure('frog', '#fff').group, forest.figure('wood', '#fff').group); // who comes later too
  expect([costly(), forest.hair, forest.small[0].visible]).toEqual([0, 0, false]);
});

it('a branch breaks under the Seeker’s foot after a few thuds, and not always as many', async () => {
  const { footsteps } = await import('../games/night/sounds.js');
  const [least, most] = config.lantern.branch;
  const next = footsteps([least, most]);
  const thuds = Array.from({ length: 2000 }, next).join().split('branch').slice(0, -1).map((s) => s.split('step').length - 1);
  expect(new Set(thuds)).toEqual(new Set(Array.from({ length: most - least + 1 }, (_, i) => least + i)));
});

it('in the first round the lantern stops before the last child, and after that it doesn’t', () => {
  const m = sneaking('bat', 'wood');
  const to = stones[m.g.at].nb[0];
  const at = m.g.at;
  const bright = lightAt(to, m.g.settings.light);
  const dark = lightAt(at, m.g.settings.light);
  const spot = Array.from({ length: 6000 }, (_, k) => ({ x: ((k % 100) / 100) * SIZE[0], z: (Math.floor(k / 100) / 60) * SIZE[1] })).find((p) => lit(bright, p) && !lit(dark, p));
  for (const turn of [1, 2]) {
    put(m, 1, spot);
    put(m, 2, spot);
    m.g = { ...m.g, phase: 'seek', turn, at, prev: null, frozen: { 2: 1 }, winner: null, roll: { dice: [2, 1], left: 3, at: NOW } };
    m.go(to, NOW);
    if (turn === 1) {
      expect(m.g).toMatchObject({ phase: 'seek', at, frozen: { 2: 1 }, roll: { left: 0 } });
      m.step(NOW);
      expect(m.g.phase).toBe('sneak');
    } else expect(m.g).toMatchObject({ phase: 'over', winner: 'seeker', at: to });
  }
});
