// The forest in meters, the way somebody walks through it: what's solid, where the pond is, and light as a wall.
// The rules and the light count in board units (board.js). There are 33⅓ of those in a meter.
import { W, H, SC, hides, stones } from './board.js';
import { childLit } from './grid.js';
import { builder, fits, walk } from '../../shared/hideseek/map.js';

export const BIG = 1.5; // meters for each unit of the 3D board
export const UNITS = 1 / (SC * BIG); // board units in a meter
export const SIZE = [W / UNITS, H / UNITS];
export const toBoard = (x, z) => [x * UNITS, z * UNITS];
export const toWorld = (x, y) => [x / UNITS, y / UNITS];
export const ME = { tall: 0.61, r: 0.16 }; // a child

// Where there's room for it between the trails and the hiding places.
export const POND = { x: 340 / UNITS, z: 440 / UNITS, r: 45 / UNITS };
export const inPond = (p, edge = 0) => Math.hypot(p.x - POND.x, p.z - POND.z) < POND.r + edge;

function forest(pond) {
  const b = builder();
  for (const h of hides) {
    const [x, z] = toWorld(h.x, h.y);
    b.bumpRound(x, 0, z, (h.r / UNITS) * 0.9, 3, 9);
  }
  if (pond) b.bumpRound(POND.x, 0, POND.z, POND.r, 1, 9);
  return { name: 'forest', size: SIZE, height: 6, parts: [], solid: b.solid, rooms: [] };
}
const DRY = forest(true);
const WET = forest(false);
// Everybody walks around the pond, except the frog.
export const mapFor = (creature) => (creature === 'frog' ? WET : DRY);

export const lit = (grid, p) => childLit(grid, ...toBoard(p.x, p.z));
// Where a child can't go for the light. The frog can always swim in the pond, or it would be stuck there when the light is on it.
export const barred = (map, grid, p) => lit(grid, p) && !(map === WET && inPond(p));
export const roomFor = (map, p) => fits(map, p.x, 0, p.z, ME.tall, ME.r - 0.01) && p.x >= ME.r && p.z >= ME.r && p.x <= SIZE[0] - ME.r && p.z <= SIZE[1] - ME.r;

// One moment of walking, where light is a wall: slide along it, or stop. Says whether the light was in the way.
export function sneak(map, grid, p, vx, vz, dt) {
  let touched = false;
  for (let left = Math.min(dt, 0.25); left > 0; left -= 0.03) {
    const s = Math.min(left, 0.03);
    const was = { ...p };
    walk(map, p, vx, vz, s, ME);
    if (!barred(map, grid, p)) continue;
    touched = true;
    Object.assign(p, was);
    for (const [a, c] of Math.abs(vx) > Math.abs(vz) ? [[vx, 0], [0, vz]] : [[0, vz], [vx, 0]]) {
      const q = { ...was };
      walk(map, q, a, c, s, ME);
      if (barred(map, grid, q)) continue;
      Object.assign(p, q);
      break;
    }
  }
  return touched;
}

// Where somebody in the air can come down: right here, or else the closest spot that's dark and has room. Returns { x, z } or null.
export function settle(map, grid, p) {
  const ok = (q) => q.x >= ME.r && q.z >= ME.r && q.x <= SIZE[0] - ME.r && q.z <= SIZE[1] - ME.r && roomFor(map, q) && ![[0, 0], [0.05, 0], [-0.05, 0], [0, 0.05], [0, -0.05]].some(([a, b]) => lit(grid, { x: q.x + a, z: q.z + b }));
  for (let r = 0; r < 12; r += 0.1) {
    const n = Math.max(1, Math.ceil(r * 40));
    for (let i = 0; i < n; i++) {
      const q = { x: p.x + Math.cos((i / n) * 2 * Math.PI) * r, z: p.z + Math.sin((i / n) * 2 * Math.PI) * r };
      if (ok(q)) return q;
    }
  }
  return null;
}
// In the air: nothing's in the way, but the forest ends somewhere.
export function soar(p, vx, vz, dt) {
  p.x = Math.min(SIZE[0] - ME.r, Math.max(ME.r, p.x + vx * dt));
  p.z = Math.min(SIZE[1] - ME.r, Math.max(ME.r, p.z + vz * dt));
}

// The frog's leap out of the pond: straight ahead (yaw), as far past the water's edge as it gets, at most `far` meters. Trees and
// rocks stop it, and it always lands in the dark. overLight: a wall of light on the way doesn't stop it. Returns { x, z, far } or null.
export function leap(grid, p, yaw, { leap: most, overLight }) {
  if (!inPond(p)) return null;
  const [dx, dz] = [-Math.sin(yaw), -Math.cos(yaw)];
  let shore = null;
  let best = null;
  for (let d = 0.1; d <= (shore ?? POND.r * 2) + most; d += 0.1) {
    const q = { x: p.x + dx * d, z: p.z + dz * d };
    const wet = inPond(q);
    if (!wet) shore ??= d;
    if (!roomFor(WET, q)) break;
    if (wet) continue;
    if (!lit(grid, q)) best = { ...q, far: d };
    else if (!overLight) break;
  }
  return best;
}
export const leapTime = (far) => 0.35 + far * 0.12; // seconds

// "Under the same tree": this close to it. Trees are solid, so it's a ring around them.
export const RING = 30; // board units
export const treeAt = (p) => {
  const [x, y] = toBoard(p.x, p.z);
  return hides.filter((h) => Math.hypot(h.x - x, h.y - y) < h.r + RING).map((h) => h.id);
};
export const nearestTree = (p) => {
  const [x, y] = toBoard(p.x, p.z);
  return hides.reduce((a, h) => (Math.hypot(h.x - x, h.y - y) - h.r < Math.hypot(a.x - x, a.y - y) - a.r ? h : a)).id;
};
const NAMES = { oak: 'the oak', pine: 'the pine', 'pine-small': 'the small pine', boulder: 'the boulder', stump: 'the stump', mushrooms: 'the mushrooms' };
export const nameOf = (id) => {
  const h = hides[id];
  const same = hides.filter((o) => o.t === h.t).sort((a, b) => a.x - b.x);
  if (same.length === 1) return NAMES[h.t];
  return `${NAMES[h.t]} ${h === same[0] ? 'on the left' : h === same.at(-1) ? 'on the right' : 'in the middle'}`;
};
export const onStone = (p) => {
  const [x, y] = toBoard(p.x, p.z);
  return stones.some((s) => Math.abs(s.x - x) < 13 && Math.hypot(s.x - x, s.y - y) < 13);
};
