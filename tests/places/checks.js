// Everything that has to be true of every place to hide in: checkPlace('house') is all there is in house.test.js. Each has a
// file of its own, so they're checked at the same time, and you can check just one: npx vitest run tests/places/house
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import * as THREE from 'three';
import * as WB from '../../games/wallflowers/bots.js';
import { BOOST } from '../../games/wallflowers/game.js';
import { placeOf as wallflowersPlace } from '../../games/wallflowers/place.js';
import { middleOf, settle } from '../../games/wallflowers/poses.js';
import { viewOf as wallflowersView } from '../../games/wallflowers/world.js';
import config from '../../games/prophunt/config.json';
import * as G from '../../games/prophunt/game.js';
import * as P from '../../games/prophunt/place.js';
import * as PB from '../../games/prophunt/bots.js';
import { viewOf as prophuntView } from '../../games/prophunt/world.js';
import { Bud, POSES } from '../../shared/hideseek/bud.js';
import { MAPS, getMap } from '../../shared/hideseek/index.js';
import * as M from '../../shared/hideseek/map.js';
import { blocksOf, boxAround } from '../../shared/hideseek/parts.js';
import { eyes } from '../../shared/hideseek/moves.js';
import { randomSpot, route } from '../../shared/hideseek/paths.js';
import { SCALE } from '../../shared/hideseek/textures.js';
import { around, climb } from '../climb.js';
import { dice as diceFrom } from '../play.jsx';
import { holds, inSight, inside, nearby } from '../sight.js';

// The same random numbers every time, so what passes here passes on Netlify too. To go through everything with other ones:
// SEED=1 npx vitest run tests/places (or 2, or 3…)
const SEED = Number(process.env.SEED ?? 0);
const dice = (n) => diceFrom(SEED * 100 + n);

export function checkPlace(id) {
  beforeEach(() => void vi.spyOn(Math, 'random').mockImplementation(dice(4)));
  afterEach(() => vi.restoreAllMocks());
  describe(`Wallflowers in the ${id}`, () => wallflowers(getMap(id)));
  // Up to setup: the same place without its small things. (The house and the museum always keep theirs.)
  const tidy = wallflowersPlace(id, false);
  if (tidy !== getMap(id)) {
    describe(`Wallflowers in the ${id}, without its small things`, () => {
      wallflowers(tidy);
      putAway(id, tidy);
    });
  }
  describe(`Prop Hunt in the ${id}`, () => prophunt(id));
  describe(`The reveal in the ${id}`, () => reveal(id));
}

// ---------------------------------------------------------------- Wallflowers

// Is a spot inside something you can see? Leaves, curtains and coats don't count: those are fine to hide in.
const insideOf = (map) => {
  const near = nearby(map.parts.filter((p) => (p.b ? Math.min(p.b[3] - p.b[0], p.b[5] - p.b[2]) > 0.2 : p.look.tex !== 'bush')));
  return (x, y, z) => near(x, z).some((p) => holds(p, x, y, z));
};

// Everything a hider can stand on, sit on or lie on that isn't the floor: [[x, y, z]]. They climb walls and hop onto things from
// there, so that's nearly everything.
const topsOf = (map, step) =>
  map.solid.flatMap((b) => {
    const out = [];
    for (let x = b[0] + step / 2; x < b[3]; x += step)
      for (let z = b[2] + step / 2; z < b[5]; z += step) if (b[4] > 0.24 && M.groundAt(map, x, b[4], z, M.SLIM) === b[4] && M.fits(map, x, b[4], z, M.LOW, M.SLIM)) out.push([x, b[4], z]);
    return out;
  });

function wallflowers(map) {
  // Where seekers get to, with their higher jump
  let seekers;
  const climbed = () => (seekers ??= climb(map, { tall: M.TALL, r: M.RADIUS, up: BOOST }, 3.2));
  // Hiders press themselves against a wall, climb it, and hop onto a cupboard that seekers couldn't get up on.
  test('a seeker can jump up everywhere they fit, and always gets down again', () => {
    const spots = climbed();
    const tops = topsOf(map, 0.3).filter(([x, y, z]) => M.fits(map, x, y, z, M.TALL, 0.1));
    expect(tops.length).toBeGreaterThan(300);
    const away = tops.filter(([x, y, z]) => !spots.some((s) => Math.abs(s.y - y) < 0.35 && Math.hypot(s.x - x, s.z - z) < 1));
    expect(away.map((t) => t.map((v) => v.toFixed(2)).join(' '))).toEqual([]);
    expect(spots.filter((s) => !s.home).map((s) => `${s.x.toFixed(2)} ${s.y.toFixed(2)} ${s.z.toFixed(2)}`)).toEqual([]);
  });
  test('every room can be walked to from the start', () => {
    map.rooms.forEach((r) => {
      const [x, z] = randomSpot(map, r.id);
      expect(M.roomAt(map, x, z)?.id).toBe(r.id);
      expect(route(map, map.spawn.x, map.spawn.z, x, z).length).toBeGreaterThan(0);
    });
  });
  // Hills, towers and roofs are only scenery: one that sticks into a room can be walked through, and one that starts right at the
  // ceiling covers up the ceiling.
  test('nothing of the scenery shows inside a room', () => {
    const [high, step] = [map.height + 0.01, 0.2];
    const sticksOut = (p) => {
      const [x0, y0, z0, x1, y1, z1] = boxAround(p);
      if (y1 < 0.05 || y0 > high) return false;
      return map.rooms.some((r) => {
        for (let x = Math.max(x0, r.x0 + 0.1); x <= Math.min(x1, r.x1 - 0.1); x += step)
          for (let z = Math.max(z0, r.z0 + 0.1); z <= Math.min(z1, r.z1 - 0.1); z += step)
            if ((r.open ? [0.05, 1, 2] : [0.05, 1, 2, 3, high]).some((y) => holds(p, x, y, z))) return true;
        return false;
      });
    };
    expect((map.far ?? []).filter(sticksOut).map((p) => `${p.k} at ${boxAround(p).map((v) => v.toFixed(2)).join(' ')}`)).toEqual([]);
  });
  test('nobody runs through a wall', () => {
    const walls = map.solid.filter((b) => b[4] - b[1] > 2.05 && b[4] > 2.2);
    for (let k = 0; k < 60; k++) {
      const size = k % 2 ? { tall: M.SHORT, r: M.SLIM } : {}; // hiders and seekers
      const [x, z] = randomSpot(map);
      const p = { x, y: 0, z, vy: 0 };
      let a = Math.random() * 6.3;
      for (let i = 0; i < 200; i++) {
        if (Math.random() < 0.05) a = Math.random() * 6.3;
        const o = [p.x, p.y + 0.5, p.z];
        M.walk(map, p, Math.cos(a) * 3.2, Math.sin(a) * 3.2, 0.033, { ...size, jump: Math.random() < 0.04 });
        const d = [p.x - o[0], 0, p.z - o[2]];
        const l = Math.hypot(...d);
        if (l > 1e-4) expect(M.rayBoxes(walls, o, d.map((v) => v / l), l)).toBe(null);
      }
    }
  });
  test('computer players find somewhere to hide', () => {
    const spots = [];
    for (let i = 0; i < 6; i++) spots.push(WB.hidingSpot(map, spots));
    expect(spots.filter((s) => s.pose === 'wall').length).toBeGreaterThan(3);
  });
  // Bug: some climbed up the front of a low cupboard, and hung in the air above it.
  test('computer players have wall behind them from head to toe', () => {
    for (let i = 0; i < 400; i++) {
      const s = WB.hidingSpot(map);
      if (s.pose === 'wall') [0.1, 0.45].forEach((h) => expect(M.rayBoxes(map.solid, [s.x, s.y + h, s.z], [Math.sin(s.yaw), 0, Math.cos(s.yaw)], 0.12), `${s.x} ${s.y} ${s.z}`).toBeTruthy());
    }
  });
  // Bug: a small hider could crawl into the rocket or a stack of books, press itself against the inside of the tent, or
  // climb up the chimney. Nobody could ever see it there.
  test('nobody can hide inside something', () => {
    const inside = insideOf(map);
    const lost = [];
    for (let x = 0.2; x < map.size[0]; x += 0.12)
      for (let z = 0.2; z < map.size[1]; z += 0.12) {
        const p = { x, y: 0, z };
        for (let k = 0; k < 3; k++) p.y = M.groundAt(map, x, p.y, z, M.SLIM); // up the steps of a podium
        if (!M.fits(map, x, p.y, z, M.LOW, M.SLIM)) continue;
        // Tucked into a ball: is there something all around?
        if ([0, 1, 2, 3, 4, 5].every((k) => inside(x + Math.sin(k) * M.SLIM * 0.7, p.y + M.LOW / 2, z + Math.cos(k) * M.SLIM * 0.7))) lost.push(`tucked at ${x} ${z}`);
        // Flat against a wall, also further up: is there something in front?
        const w = M.wallNear(map, p, 0.4);
        if (!w) continue;
        const [ax, az] = M.ahead(w.yaw);
        for (let y = p.y; y < 1.5; y += 0.3) if (M.wallBehind(map, w, y) && [0.1, 0.45].every((h) => inside(w.x + ax * 0.05, y + h, w.z + az * 0.05))) lost.push(`on the wall at ${w.x} ${y} ${w.z}`);
      }
    expect(lost).toEqual([]);
  });
  // Bug: from the top of a cupboard, "Down the wall" went right on into the cupboard. Nobody could ever see them in there.
  test('nobody slides down the wall into a cupboard', () => {
    const inside = insideOf(map);
    const lost = [];
    let tops = 0;
    map.solid.forEach((b) => {
      const y = b[4];
      for (let x = b[0] + 0.05; x < b[3]; x += 0.15)
        for (let z = b[2] + 0.05; z < b[5]; z += 0.15) {
          if (y < 0.3 || M.groundAt(map, x, y, z, M.SLIM) !== y || !M.fits(map, x, y, z, M.LOW, M.SLIM)) continue;
          const w = M.wallNear(map, { x, y, z });
          if (!w) continue;
          tops++;
          let down = y;
          while (down > 0 && M.wallBehind(map, w, down - 0.12)) down -= 0.12;
          if (inside(w.x, down + M.MIDDLE, w.z)) lost.push(`${w.x} ${down} ${w.z}`);
        }
    });
    expect(tops).toBeGreaterThan(100);
    expect(lost).toEqual([]);
  });
  // Bug: once hiders got slim, next to nothing of them showed behind a curtain.
  test('at least two hands of a hider always show, flat on a wall, sitting or lying down', () => {
    const apart = (a, b) => Math.hypot(Math.max(0, a[0] - b[3], b[0] - a[3]), Math.max(0, a[2] - b[5], b[2] - a[5]));
    // Everywhere a hider can get to: the floor, and whatever they can jump onto from there or from up on a wall
    const places = topsOf(map, 0.3);
    for (let x = 0.15; x < map.size[0]; x += 0.3) for (let z = 0.15; z < map.size[1]; z += 0.3) if (M.groundAt(map, x, 0, z, M.SLIM) === 0 && M.fits(map, x, 0, z, M.LOW, M.SLIM)) places.push([x, 0, z]);
    // What seekers see from. One in every 30 cm is plenty.
    const eyesFrom = (y) => [...new Map(climbed().map((s) => [[s.x / 0.3, y(s) / 0.15, s.z / 0.3].map(Math.round).join(), [s.x, eyes({ ...s, y: y(s) }, map).y, s.z]])).values()];
    const standing = eyesFrom((s) => s.y);
    const jumping = eyesFrom((s) => s.high);
    // What's in the way: everything you can see, but not leaves. Round things count as the boxes that fit inside them.
    const blocks = map.parts.filter((p) => p.look?.tex !== 'bush').flatMap((p) => {
      if (p.tilt || p.k === 'roof') return blocksOf(p);
      if (p.k === 'box') return [p.b];
      const box = (y, h, r) => [p.x - r * 0.7, y, p.z - r * 0.7, p.x + r * 0.7, y + h, p.z + r * 0.7];
      if (p.k === 'ball') return [box(p.y - p.r * p.sy * 0.7, p.r * p.sy * 1.4, p.r * 0.7)];
      const r = (i) => p.r + ((p.r2 - p.r) * i) / 4;
      return p.r === p.r2 ? [box(p.y, p.h, p.r)] : [0, 1, 2, 3].map((i) => box(p.y + (p.h * i) / 4, p.h / 4, Math.min(r(i), r(i + 1))));
    });
    const once = (make, kept = {}) => (...key) => (kept[key] ??= make(...key));
    // Where seekers can stand to look at this square meter (they spray up to 3.4 m), and what could be in the way
    const look = once((x, z) => {
      const far = (p) => Math.hypot(p[0] - x, p[2] - z);
      const near = (all) => all.filter((e) => far(e) < 3.4).sort((a, b) => far(a) - far(b));
      return { standing: near(standing), jumping: near(jumping), blocks: blocks.filter((b) => apart(b, [x, 0, z, x, 0, z]) < 4.4) };
    });
    // Spots on the hider: near the six ends of the body, both hands, both feet and both leaves
    const bud = new Bud({});
    const body = once((pose, yaw) => {
      bud.place({ x: 0, y: 0, z: 0, yaw, pose });
      bud.group.updateMatrixWorld(true);
      return bud.parts.flatMap((m) => {
        const box = new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position);
        const [middle, half] = [box.getCenter(new THREE.Vector3()), box.getSize(new THREE.Vector3()).multiplyScalar(0.425)];
        return M.SIDES.map((d) => new THREE.Vector3(...d).multiply(half).add(middle).applyMatrix4(m.matrixWorld).toArray());
      });
    });
    const shows = ([x, y, z], pose, yaw) => {
      const near = look(Math.round(x), Math.round(z));
      const parts = body(pose, yaw);
      // What's right under the ceiling can take a jump to see.
      const from = (e) => {
        let seen = 0;
        return parts.some((s) => {
          const d = [s[0] + x - e[0], s[1] + y - e[1], s[2] + z - e[2]];
          const far = Math.hypot(...d);
          return far < 3.6 && !M.rayBoxes(near.blocks, e, d.map((v) => v / far), far - 0.03) && ++seen > 1;
        });
      };
      return near.standing.some(from) || (y > 1.8 && near.jumping.some(from));
    };
    let tried = 0;
    const lost = [];
    const hide = (at, pose, yaw) => ++tried && !shows(at, pose, yaw) && lost.push(`${pose} at ${at.map((v) => v.toFixed(2)).join(' ')}`);
    // Up high, also tucked into a ball
    topsOf(map, 0.15).forEach((p) => p[1] > 1.3 && hide(p, 'tuck', 0));
    const local = around(map, 1, 2);
    places.forEach((p) => {
      const here = local(p[0], p[2]); // only what's near, which is quicker
      [0, Math.PI / 2].forEach((yaw) => hide(p, 'rug', yaw));
      // Sitting or on one side, facing two ways: if that's against a wall, it's the same twice.
      ['sit', 'beach'].forEach((pose) => {
        const [a, b] = [0, Math.PI / 2].map((yaw) => settle(here, { x: p[0], y: p[1], z: p[2], yaw }, POSES[pose]));
        [a, b?.leans ? null : b].forEach((to) => to && hide([to.x, to.y, to.z], pose, Math.round(to.yaw * 1000) / 1000));
      });
      const w = M.wallNear(here, { x: p[0], y: p[1], z: p[2] }, 0.4);
      if (w) for (let y = p[1]; M.wallBehind(here, w, y) && y < map.height - M.SHORT; y += 0.4) hide([w.x, y, w.z], 'wall', w.yaw);
    });
    expect(tried).toBeGreaterThan(10000);
    expect(lost).toEqual([]);
  });
  // Those take up more room than somebody's feet do.
  test('sitting or on one side, nobody sticks into a wall or a cupboard, or hangs over an edge', () => {
    const spots = [];
    for (let x = 0.2; x < map.size[0]; x += 0.33)
      for (let z = 0.2; z < map.size[1]; z += 0.33) {
        const p = { x, y: 0, z, yaw: Math.random() * 6 };
        for (let k = 0; k < 4; k++) p.y = M.groundAt(map, x, p.y, z, M.SLIM);
        if (M.fits(map, x, p.y, z, M.SHORT, M.SLIM)) spots.push(p);
      }
    ['sit', 'beach'].forEach((id) => {
      const bud = new Bud({});
      const wrong = [];
      let none = 0;
      spots.forEach((p) => {
        const to = settle(map, p, POSES[id]);
        if (!to) return none++;
        expect(Math.hypot(to.x - p.x, to.z - p.z), 'only a step away').toBeLessThan(0.75);
        bud.place({ ...to, pose: id });
        bud.group.updateMatrixWorld(true);
        const near = map.solid.filter((b) => b[0] < to.x + 0.6 && b[3] > to.x - 0.6 && b[2] < to.z + 0.6 && b[5] > to.z - 0.6 && b[1] < to.y + 0.6 && b[4] > to.y - 0.01);
        const v = new THREE.Vector3();
        const deep = bud.parts.some((m) => {
          const { position } = m.geometry.attributes;
          for (let i = 0; i < position.count; i += 7) {
            v.fromBufferAttribute(position, i).applyMatrix4(m.matrixWorld);
            if (v.y < to.y - 0.01 || near.some((b) => Math.min(v.x - b[0], b[3] - v.x, v.y - b[1], b[4] - v.y, v.z - b[2], b[5] - v.z) > 0.025)) return true;
          }
          return false;
        });
        // Its middle, its head and its feet all have the same floor under them.
        const [ax, az] = M.ahead(to.yaw);
        const ends = id === 'sit' ? [[ax * 0.05, az * 0.05], [ax * 0.26, az * 0.26]] : [[-az * 0.24, ax * 0.24], [0, 0], [az * 0.24, -ax * 0.24]];
        if (deep || ends.some(([dx, dz]) => M.groundAt(map, to.x + dx, to.y, to.z + dz, 0.05) !== to.y)) wrong.push(`${id} at ${[to.x, to.y, to.z, to.yaw].map((n) => n.toFixed(2)).join(' ')}`);
      });
      expect(wrong).toEqual([]);
      expect(none / spots.length, 'nearly anywhere').toBeLessThan(0.02);
    });
  });
  // Bug: pressed against a painting in the museum, a hider sank into it. Only the belly stuck out, no arms and no sprout.
  test('a flat hider is in front of the pictures on the wall', () => {
    const pictures = map.parts.filter((p) => {
      const [w, h, d] = p.k === 'box' && !p.tilt && !map.solid.includes(p.b) ? [p.b[3] - p.b[0], p.b[4] - p.b[1], p.b[5] - p.b[2]] : [0, 0, 0];
      return p.b?.[1] > 0.2 && h > 0.4 && Math.max(w, d) > 0.4 && Math.min(w, d) < 0.1;
    });
    let deep = 0;
    let hung = 0;
    pictures.forEach(({ b }) => {
      const at = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2];
      const along = b[3] - b[0] < b[5] - b[2] ? 0 : 2;
      [-1, 1].forEach((side) => {
        // From the front of the picture to the wall it hangs on
        const front = at.map((v, i) => (i === along ? (side < 0 ? b[i] : b[i + 3]) : v));
        const wall = M.rayBoxes(map.solid, front, [0, 1, 2].map((i) => (i === along ? -side : 0)), 0.15);
        if (!wall) return;
        hung++;
        deep = Math.max(deep, wall.t);
      });
    });
    expect(hung).toBeGreaterThan(15);
    expect(deep).toBeLessThan(M.OFF_WALL);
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
}

// What putting away the small things does to a place, and what it doesn't.
function putAway(id, tidy) {
  const full = getMap(id);
  const nameOf = (u) => Object.values(full.things).find((t) => t.make === u.make).name;
  const left = tidy.usual.map(nameOf);
  test('the cones, chairs, boxes and balls are gone, and the plants are still there', () => {
    expect(left.length).toBeLessThan(full.usual.length / 5);
    expect(left.filter((name) => /\b(cone|chair|stool|box|crate|ball|bag|bucket)\b/.test(name))).toEqual(id === 'school' ? ['school chair'] : []); // just the one, see KEPT in place.js
    expect(tidy.usual.filter((u) => u.group === 'plant').length).toBeGreaterThan(0);
    expect(tidy.solid.length).toBeLessThan(full.solid.length);
  });
  test('everything that isn’t loose is still there', () => {
    const loose = new Set(full.usual.flatMap((u) => full.parts.slice(...u.parts)));
    const there = new Set(tidy.parts);
    expect(full.parts.filter((p) => !loose.has(p) && !there.has(p))).toEqual([]);
    expect([tidy.rooms, tidy.cams, tidy.doors, tidy.spawn, tidy.far]).toEqual([full.rooms, full.cams, full.doors, full.spawn, full.far]);
  });
  // A hat on a chair that was put away would hang in the air.
  test('nothing is left hanging in the air', () => {
    const near = 0.03;
    const touch = (a, b) => [0, 1, 2].every((i) => a[i] < b[i + 3] + near && a[i + 3] > b[i] - near);
    // What stands on the floor, reaches the ceiling, or touches something that does
    const held = ({ parts, height }) => {
      const boxes = parts.map(boxAround);
      const ok = boxes.map((b) => b[1] < 0.06 || b[4] > height - 0.05);
      const next = boxes.map((_, i) => i).filter((i) => ok[i]);
      while (next.length) {
        const a = boxes[next.pop()];
        boxes.forEach((b, j) => !ok[j] && touch(a, b) && ((ok[j] = true), next.push(j)));
      }
      return new Set(parts.filter((_, i) => ok[i]));
    };
    const [before, after] = [held(full), held(tidy)];
    expect(tidy.parts.filter((p) => before.has(p) && !after.has(p)).map((p) => boxAround(p).map((v) => v.toFixed(2)).join(' '))).toEqual([]);
  });
  // Both games share the place, and only one of them wants it empty.
  test('Prop Hunt still has all of it', () => {
    expect(JSON.stringify(getMap(id))).toBe(JSON.stringify(MAPS[id].make()));
    const { kinds, usual } = P.bareOf(id);
    expect([kinds.length - 1, usual.length]).toEqual([Object.keys(full.things).length, full.usual.length]);
    expect(usual.length).toBeGreaterThan(80);
  });
}

// ---------------------------------------------------------------- Prop Hunt

const QUARTER = Math.PI / 2;
const square = (t) => Math.abs(t.turn / QUARTER - Math.round(t.turn / QUARTER)) < 1e-6;
// How far a thing at t, turned by a quarter or not at all, sticks into a box, in meters.
function sticksIn(thing, t, b) {
  const [w, d] = Math.round(t.turn / QUARTER) % 2 ? [thing.d, thing.w] : [thing.w, thing.d];
  if (thing.round) {
    const gap = Math.hypot(t.x - Math.max(b[0], Math.min(b[3], t.x)), t.z - Math.max(b[2], Math.min(b[5], t.z)));
    return Math.min(w / 2 - gap, t.y + thing.h - b[1], b[4] - t.y);
  }
  return Math.min(t.x + w / 2 - b[0], b[3] - t.x + w / 2, t.z + d / 2 - b[2], b[5] - t.z + d / 2, t.y + thing.h - b[1], b[4] - t.y);
}

function prophunt(id) {
  const map = P.bareOf(id);
  // Twelve rounds, the same ones every time.
  const rounds = Array.from({ length: 12 }, (_, i) => P.placeOf(id, P.packLoose(P.shuffle(id, dice(i)))));
  const every = (look) => rounds.forEach((place, round) => place.loose.forEach((t) => look(t, map.kinds[t.kind], place, round)));
  const moves = (t) => !map.kinds[t.kind].stays;

  test('has a long list of things, not just furniture, and all of them come up', () => {
    const list = map.kinds.slice(1);
    expect(list.length).toBeGreaterThan(35);
    expect(list.filter((k) => !k.name || !(k.w > 0.2 && k.d > 0.2 && k.h > 0.3 && k.h < 2.1)).map((k) => k.id)).toEqual([]);
    const seen = new Set(rounds.flatMap((p) => p.loose.map((t) => t.kind)));
    expect(list.filter((_, i) => !seen.has(i + 1)).map((k) => k.name)).toEqual([]);
    const cone = list.findIndex((k) => k.name === 'traffic cone') + 1;
    expect(rounds.every((p) => p.loose.some((t) => t.kind === cone))).toBe(true);
  });
  test('is full of things, and they’re somewhere else every round', () => {
    const spots = rounds.map((p) => p.loose.filter(moves).map((t) => [t.kind, t.x.toFixed(1), t.z.toFixed(1)].join()));
    expect(Math.min(...spots.map((s) => s.length))).toBeGreaterThan(60);
    // (There's nearly always a chair at the table. It may even be the same one.)
    const same = spots.slice(1).map((s, i) => s.filter((t) => spots[i].includes(t)).length / s.length);
    expect(Math.max(...same)).toBeLessThan(0.3);
  });
  test('nothing stands inside a wall, the furniture or something else', () => {
    let looked = 0;
    every((t, thing, place) => {
      if (!moves(t) || !square(t)) return;
      looked++;
      const others = place.loose.filter((o) => o !== t).flatMap((o) => P.solidsOf(map.kinds[o.kind], o));
      const deepest = Math.max(...[...map.solid, ...others].map((b) => sticksIn(thing, t, b)));
      expect(deepest, `${thing.id} at ${t.x} ${t.y} ${t.z}`).toBeLessThan(0.05);
    });
    expect(looked).toBeGreaterThan(300);
  });
  // Bug: a cake or a crate could stand right in front of everybody's nose when a round started.
  test('the first steps from the start are free, and so are the doorways', () => {
    const [ax, az] = M.ahead(map.spawn.yaw);
    rounds.forEach((place) => {
      const things = place.solid.slice(map.solid.length);
      for (let k = 0; k < G.MAX_PLAYERS; k++) {
        const from = [map.spawn.x + (k % 5) * 0.75, 0.3, map.spawn.z + (k % 2 ? 0.45 : -0.45)];
        expect(M.rayBoxes(things, from, [ax, 0, az], 2), `player ${k}`).toBe(null);
      }
      const blocked = place.loose.filter((t) => t.y === 0 && moves(t) && map.doors.some((d) => Math.hypot(d.x - t.x, d.z - t.z) < 0.9));
      expect(blocked).toEqual([]);
    });
  });
  test('every room can be walked to, however things stand', () => {
    rounds.forEach((place) => {
      expect(P.walkable(place)).toBe(true);
      map.rooms.forEach((r) => {
        const [x, z] = randomSpot(place, r.id);
        expect(M.roomAt(map, x, z)?.id).toBe(r.id);
      });
    });
  });

  test('you turn into what’s next to you, but not through a wall', () => {
    let [near, through] = [0, 0];
    every((t, thing) => {
      if (thing.at !== 'wall') return;
      // Its back is to a wall, so in front of it there's floor. Behind that wall there may be another room.
      const [fx, fz] = [Math.sin(t.turn), Math.cos(t.turn)];
      const at = (far) => ({ x: t.x + fx * far, y: 0, z: t.z + fz * far });
      const front = at(thing.d / 2 + 0.4);
      const back = at(-thing.d / 2 - M.WALL - 0.35);
      if (M.roomAt(map, front.x, front.z) !== M.roomAt(map, t.x, t.z)) return;
      near++;
      expect(P.reaches(map, t, front, config.change.reach), `${thing.id} from the front`).toBe(true);
      expect(P.reaches(map, t, at(thing.d / 2 + 1.2), config.change.reach), `${thing.id} from too far`).toBe(false);
      if (!M.roomAt(map, back.x, back.z) || M.roomAt(map, back.x, back.z) === M.roomAt(map, t.x, t.z)) return;
      through++;
      expect(P.farFrom(map, t, back), 'close enough, if it weren’t for the wall').toBeLessThan(config.change.reach);
      expect(P.reaches(map, t, back, config.change.reach), `${thing.id} through the wall`).toBe(false);
    });
    expect(near).toBeGreaterThan(100);
    expect(through).toBeGreaterThan(20);
  });
  test('whatever you turn into is put down neatly, or not at all', () => {
    const rand = dice(1);
    vi.spyOn(Math, 'random').mockImplementation(rand);
    let fine = 0;
    rounds.forEach((place) => {
      for (let i = 0; i < 60; i++) {
        const [x, z] = randomSpot(place);
        const thing = map.kinds[1 + Math.floor(rand() * (map.kinds.length - 1))];
        const a = { x, y: 0, z, turn: Math.floor(rand() * 4) * QUARTER };
        const to = P.settle(place, a, thing, { reach: 1 });
        if (!to) continue;
        fine++;
        expect(Math.hypot(to.x - x, to.z - z)).toBeLessThanOrEqual(1);
        const deepest = Math.max(...place.solid.map((b) => sticksIn(thing, { ...a, ...to }, b)));
        expect(deepest, `${thing.id} at ${to.x} ${to.z}`).toBeLessThan(0.05);
      }
    });
    expect(fine).toBeGreaterThan(500);
  });
  test('up on a table, all of it is on the table', () => {
    const small = map.kinds.find((k) => k?.at === 'top');
    let fine = 0;
    map.tops.filter((b) => Math.min(b[3] - b[0], b[5] - b[2]) > 0.7).forEach((b) => {
      // Right at its corner. When there's something on it already, there may be no room.
      const to = P.settle(map, { x: b[0] + 0.02, y: b[4], z: b[2] + 0.02, turn: 0 }, small);
      if (!to) return;
      fine++;
      const over = Math.max(b[0] - to.x + small.w / 2, to.x + small.w / 2 - b[3], b[2] - to.z + small.d / 2, to.z + small.d / 2 - b[5]);
      expect(over, `over the edge of ${b}`).toBeLessThan(0.02);
    });
    expect(fine).toBeGreaterThan(3);
  });

  describe('computer players', () => {
    const place = rounds[0];
    const walker = (at) => ({ ...at, y: 0, yaw: 0, kind: 0, mv: 0, changeAt: 0, loadAt: 0 });

    test('go to a thing, become it, and stand somewhere as one', () => {
      vi.spyOn(Math, 'random').mockImplementation(dice(3));
      for (let k = 0; k < 15; k++) {
        const a = walker(map.spawn);
        const mind = {};
        let went;
        for (let now = 0, there = false; !there; now += 50) {
          went = mind.plan ??= PB.plan(place, a, []); // it makes another one when it can't get to that thing
          const was = a.kind;
          there = PB.hiderStep(place, a, mind, now, 0.05, config.speed.hider, 2);
          // Not from any further away than a person could.
          if (a.kind !== was) expect(P.reaches(place, place.loose[went.copy], a, config.change.reach)).toBe(true);
          expect(now, 'there in time').toBeLessThan(60000);
        }
        const { copy, spot } = went;
        expect([a.kind, a.x, a.y, a.z, a.yaw]).toEqual([spot.kind, spot.x, spot.y, spot.z, spot.turn]);
        expect(place.loose[copy].kind).toBe(spot.kind);
        expect(map.kinds[spot.kind].stays, 'there’s only one of those').toBeFalsy();
      }
    });
    // How long a computer seeker takes to zap somebody right in front of it, in seconds.
    const takes = (hider, most = 90) => {
      const a = { ...walker({ x: 0, z: 0 }), ...hider.from };
      const mind = { pause: Infinity }; // it stays where it is, looking that way
      const { yaw } = a;
      for (let now = 0; now < most * 1000; now += 50) {
        const shot = PB.seekerStep(place, a, [{ i: 7, a: hider }], mind, now, 0.05, config.speed.seeker);
        if (shot?.who === 7) return now / 1000;
        if (!mind.after) Object.assign(a, hider.from, { yaw });
      }
      return Infinity;
    };
    // Somebody who looks like the traffic cone, two meters in front of the seeker. Nothing's between them.
    const facing = () => {
      const [ax, az] = M.ahead(map.spawn.yaw);
      const kind = map.kinds.findIndex((k) => k?.name === 'traffic cone');
      return { x: map.spawn.x + ax * 2, y: 0, z: map.spawn.z + az * 2, yaw: 0, kind, mv: 0, from: { x: map.spawn.x, z: map.spawn.z, yaw: map.spawn.yaw } };
    };
    test('notice right away who’s on the move, but not who holds still', () => {
      const all = (hider) => Array.from({ length: 12 }, (_, i) => (vi.spyOn(Math, 'random').mockImplementation(dice(i)), takes(hider)));
      const middle = (list) => list.sort((x, y) => x - y)[6];
      expect(middle(all({ ...facing(), mv: 1 }))).toBeLessThan(5);
      const still = middle(all(facing()));
      expect(still).toBeGreaterThan(8);
      expect(still).toBeLessThan(60);
    });
    test('can’t see through a wall', () => {
      // The same two meters apart, with an outside wall's worth of wall in between.
      const hider = facing();
      const [ax, az] = M.ahead(map.spawn.yaw);
      const [x, z] = [map.spawn.x + ax, map.spawn.z + az];
      const wall = [x - 0.08 - Math.abs(az) * 4, 0, z - 0.08 - Math.abs(ax) * 4, x + 0.08 + Math.abs(az) * 4, 2.8, z + 0.08 + Math.abs(ax) * 4];
      const walled = { ...place, solid: [...place.solid, wall] };
      const mind = { pause: Infinity };
      const a = { ...walker({}), ...hider.from };
      for (let now = 0; now < 20000; now += 50) PB.seekerStep(walled, a, [{ i: 7, a: { ...hider, mv: 1 } }], mind, now, 0.05, config.speed.seeker);
      expect(mind.doubt[7]).toBe(0);
    });
    test('go and look where somebody whistled', () => {
      vi.spyOn(Math, 'random').mockReturnValue(0.2);
      const [x, z] = randomSpot(place, map.rooms.find((r) => r.id !== M.roomAt(map, map.spawn.x, map.spawn.z).id).id);
      const a = walker(map.spawn);
      const mind = {};
      PB.hearWhistle(mind, a, { x, z }, 0);
      let least = Infinity;
      for (let now = 0; now < 12000; now += 50) {
        PB.seekerStep(place, a, [], mind, now, 0.05, config.speed.seeker);
        least = Math.min(least, Math.hypot(a.x - x, a.z - z));
      }
      expect(least).toBeLessThan(2.5);
    });
  });
}

// ---------------------------------------------------------------- the reveal

// 60 computer players, each hiding somewhere: { map, a, view, what, middle (how high up it is), wide }. And 60 people on the floor,
// because computer players don't sit or lie on one side.
const buds = (map) => [
  ...Array.from({ length: 60 }, () => ({ map, a: WB.hidingSpot(map), view: wallflowersView, what: 'somebody', middle: M.MIDDLE, wide: M.SLIM * 2 })),
  ...Array.from({ length: 60 }, (_, i) => {
    const pose = i % 2 ? 'sit' : 'beach';
    const [x, z] = randomSpot(map);
    const to = settle(map, { x, y: 0, z, yaw: Math.random() * 6 }, POSES[pose]);
    return to && { map, a: { ...to, pose, roll: 0 }, view: wallflowersView, what: pose, middle: middleOf({ pose }), wide: i % 2 ? M.SLIM * 2 : 0.45 };
  }).filter(Boolean),
];
const HIDERS = {
  Wallflowers: (id) => buds(getMap(id)),
  'Wallflowers without its small things': (id) => buds(wallflowersPlace(id, false)),
  'Prop Hunt': (id) =>
    Array.from({ length: 60 }, () => {
      const map = P.placeOf(id, P.packLoose(P.shuffle(id)));
      const { spot } = PB.plan(map, map.spawn, []);
      const thing = map.kinds[spot.kind];
      return { map, a: { ...spot, yaw: spot.turn }, view: prophuntView, what: thing.name, middle: thing.h / 2, wide: thing.w };
    }),
};

function reveal(id) {
  // Bug: a wall or a cupboard slid in front of the camera while it moved in on a hiding spot, and sometimes it jumped.
  describe.each(Object.keys(HIDERS).filter((game) => !game.includes('without') || wallflowersPlace(id, false) !== getMap(id)))('in %s', (game) => {
    test('always shows the hider, with a camera that doesn’t jump', () => {
      vi.spyOn(Math, 'random').mockImplementation(dice(2));
      HIDERS[game](id).forEach(({ map, a, view, what, middle, wide }) => {
        const seen = inSight(map, a, middle, wide);
        let last = null;
        for (let near = 0; near <= 1; near += 0.05) {
          const v = view(map, a, near);
          // A thin pole in front of a bit of it is fine.
          expect(seen(v), `${what} at ${a.x} ${a.y} ${a.z}, ${near}`).toBeGreaterThan(2);
          if (last) expect(Math.hypot(v.x - last.x, v.z - last.z)).toBeLessThan(0.5);
          last = v;
        }
      });
    });
  });

  // Bug: somebody flat on a wall was filmed from the other side of that wall when there was more room over there. All you saw
  // was their name.
  test('never films somebody through the wall they’re on', () => {
    const map = P.bareOf(id);
    const wrong = [];
    let spots = 0;
    for (let x = 0.4; x < map.size[0]; x += 0.9) {
      for (let z = 0.4; z < map.size[1]; z += 0.9) {
        const w = M.roomAt(map, x, z) && M.fits(map, x, 0, z, M.SHORT, M.SLIM) && M.wallNear(map, { x, y: 0, z }, 0.7);
        [0, 1.2].forEach((y) => {
          // Behind a curtain there's only the curtain to see, with two hands sticking out.
          if (!w || !M.wallBehind(map, w, y) || inside(map, w.x, y + M.MIDDLE, w.z)) return;
          spots++;
          const a = { ...w, y, pose: 'wall', roll: 0 };
          const seen = inSight(map, a, M.MIDDLE, M.SLIM * 2);
          const [ax, az] = M.ahead(w.yaw);
          for (const near of [0, 0.5, 1]) {
            const v = wallflowersView(map, a, near);
            if ((v.x - w.x) * ax + (v.z - w.z) * az < -0.05 || !seen(v)) wrong.push([w.x, y, w.z, near]);
          }
        });
      }
    }
    expect(spots).toBeGreaterThan(100);
    expect(wrong).toEqual([]);
  });

  // Bug: the camera didn't know that you can't look through a plant, so next to one it often showed nothing but leaves.
  test('shows somebody next to a plant', () => {
    const map = getMap(id);
    const wrong = [];
    let spots = 0;
    map.usual.filter((u) => u.group === 'plant').forEach((plant) => {
      for (let k = 0; k < 24; k++) {
        const [x, z] = [plant.x + Math.sin(k) * (0.4 + (k % 3) * 0.12), plant.z + Math.cos(k) * (0.4 + (k % 3) * 0.12)];
        if (!M.roomAt(map, x, z) || !M.fits(map, x, 0, z, M.SHORT, M.SLIM)) continue;
        const wall = M.wallNear(map, { x, y: 0, z }, 0.7);
        [{ x, y: 0, z, yaw: k, pose: 'star' }, wall && { ...wall, y: 0, pose: 'wall' }].filter(Boolean).forEach((a) => {
          spots++;
          const seen = inSight(map, a, M.MIDDLE, M.SLIM * 2);
          for (const near of [0, 0.5, 1]) if (!seen(wallflowersView(map, a, near))) wrong.push([a.pose, a.x, a.z, near]);
        });
      }
    });
    expect(spots).toBeGreaterThan(40);
    expect(wrong).toEqual([]);
  });
}
