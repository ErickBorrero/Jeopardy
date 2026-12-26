// Finding a way through a place, for the computer players. The floor is a grid, and only spots you can walk to count.
import { RADIUS, TALL, fits, roomAt } from './map.js';

const CELL = 0.3;
const any = (list) => list[Math.floor(Math.random() * list.length)];

const grids = new WeakMap(); // Prop Hunt makes a new place out of every round
export function gridOf(map) {
  if (grids.has(map)) return grids.get(map);
  const w = Math.floor(map.size[0] / CELL);
  const h = Math.floor(map.size[1] / CELL);
  const at = (i) => [((i % w) + 0.5) * CELL, (Math.floor(i / w) + 0.5) * CELL];
  const open = new Uint8Array(w * h);
  for (let i = 0; i < open.length; i++) {
    const [x, z] = at(i);
    open[i] = fits(map, x, 0, z, TALL, RADIUS + 0.02) ? 1 : 0;
  }
  const cell = (x, z) => Math.max(0, Math.min(h - 1, Math.floor(z / CELL))) * w + Math.max(0, Math.min(w - 1, Math.floor(x / CELL)));
  // Only spots you can walk to from the front door count.
  const reach = new Uint8Array(w * h);
  const near = (x, z) => {
    const c = cell(x, z);
    if (open[c]) return c;
    let best = -1;
    let far = Infinity;
    for (let i = 0; i < open.length; i++) {
      if (!open[i]) continue;
      const [a, b] = at(i);
      const d = (a - x) ** 2 + (b - z) ** 2;
      if (d < far) [best, far] = [i, d];
    }
    return best;
  };
  const queue = [near(map.spawn.x, map.spawn.z)];
  reach[queue[0]] = 1;
  const next = (i) => {
    const x = i % w;
    return [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w].filter((j) => j >= 0 && j < open.length && open[j]);
  };
  for (let q = 0; q < queue.length; q++) next(queue[q]).forEach((j) => !reach[j] && ((reach[j] = 1), queue.push(j)));
  const g = { w, h, at, open, near, next, cells: queue, inRoom: {} };
  grids.set(map, g);
  return g;
}

// A walk from one spot to another, or to as close as you can get: [[x, z], …].
export function route(map, x, z, tx, tz) {
  const g = gridOf(map);
  const from = g.near(x, z);
  let to = g.near(tx, tz);
  const came = new Int32Array(g.open.length).fill(-2);
  came[from] = -1;
  const queue = [from];
  for (let q = 0; q < queue.length && came[to] === -2; q++) g.next(queue[q]).forEach((j) => came[j] === -2 && ((came[j] = queue[q]), queue.push(j)));
  if (came[to] === -2) {
    // Closed in by furniture. The nearest spot that can be reached will have to do.
    const far = (i) => Math.hypot(g.at(i)[0] - tx, g.at(i)[1] - tz);
    to = queue.reduce((best, i) => (far(i) < far(best) ? i : best));
  }
  const steps = [];
  for (let i = to; i >= 0; i = came[i]) steps.unshift(g.at(i));
  // Cut the corners the grid makes, wherever there's clear floor straight across.
  const out = [steps[0]];
  let k = 0;
  while (k < steps.length - 1) {
    let j = Math.min(steps.length - 1, k + 14);
    while (j > k + 1 && !clear(map, steps[k], steps[j])) j--;
    out.push(steps[j]);
    k = j;
  }
  return out;
}
function clear(map, [ax, az], [bx, bz]) {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.12);
  for (let i = 1; i < n; i++) if (!fits(map, ax + ((bx - ax) * i) / n, 0, az + ((bz - az) * i) / n, TALL, RADIUS + 0.01)) return false;
  return true;
}

// Somewhere you can walk to, anywhere or in a room.
export function randomSpot(map, roomId = null) {
  const g = gridOf(map);
  const cells = roomId ? (g.inRoom[roomId] ??= g.cells.filter((c) => roomAt(map, ...g.at(c))?.id === roomId)) : g.cells;
  return cells.length ? g.at(any(cells)) : [map.spawn.x, map.spawn.z];
}

// Walk a along its path. Returns true once there.
export function follow(a, speed, dt) {
  let left = speed * dt;
  while (a.path?.length && left > 0) {
    const [tx, tz] = a.path[0];
    const dx = tx - a.x;
    const dz = tz - a.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.02) {
      const want = Math.atan2(-dx, -dz);
      const off = Math.atan2(Math.sin(want - a.yaw), Math.cos(want - a.yaw));
      a.yaw += off * Math.min(1, dt * 7);
    }
    const s = Math.min(left, d);
    if (d > 0) {
      a.x += (dx / d) * s;
      a.z += (dz / d) * s;
    }
    left -= s;
    if (d - s < 0.02) a.path.shift();
  }
  a.mv = a.path?.length ? 1 : 0;
  return !a.path?.length;
}
