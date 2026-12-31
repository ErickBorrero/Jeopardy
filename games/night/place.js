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

// The bat's flight: straight ahead (yaw), over the first wall of light, to the first dark spot behind it with room to land.
// far: how many meters it may take. Returns { x, z, far } or null.
export function landing(map, grid, p, yaw, far) {
  const [dx, dz] = [-Math.sin(yaw), -Math.cos(yaw)];
  let over = false;
  for (let d = 0.1; d <= far; d += 0.1) {
    const q = { x: p.x + dx * d, z: p.z + dz * d };
    if (q.x < ME.r || q.z < ME.r || q.x > SIZE[0] - ME.r || q.z > SIZE[1] - ME.r) return null;
    if (lit(grid, q)) over = true;
    else if (over && roomFor(map, q)) return { ...q, far: d };
    else if (!over && d > 1.6) return null; // no light close by
  }
  return null;
}

// "Under the same tree": this close to it. Trees are solid, so it's a ring around them.
// The closest spot in the dark where a child can stand, or null when there's none within a meter. ok(spot): any other wishes.
export function darkSpot(map, grid, p, ok = () => true, within = 1) {
  for (let far = 0; far <= within + 0.001; far += 0.15) {
    const n = Math.max(1, Math.ceil(far * 24));
    for (let k = 0; k < n; k++) {
      const to = { x: p.x + Math.cos((k / n) * Math.PI * 2) * far, z: p.z + Math.sin((k / n) * Math.PI * 2) * far };
      if (roomFor(map, to) && !lit(grid, to) && ok(to)) return to;
    }
  }
  return null;
}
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
