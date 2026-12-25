// Computer players: finding their way through the map, picking somewhere to hide, and looking for people.
import { MIDDLE, OFF_WALL, RADIUS, SMALL, TALL, canSee, fits, rayBoxes, roomAt, wallBehind, wallNear } from './map.js';

const CELL = 0.3;
const NOTICE = 0.3; // how quickly a computer seeker gets suspicious of somebody painted, holding still
const rand = (a, b) => a + Math.random() * (b - a);
const any = (list) => list[Math.floor(Math.random() * list.length)];

const grids = new Map();
function gridOf(map) {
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
  const g = { w, h, at, open, near, next, cells: queue };
  grids.set(map, g);
  return g;
}

// A walk from one spot to another: [[x, z], …] or [] if there's no way.
export function route(map, x, z, tx, tz) {
  const g = gridOf(map);
  const from = g.near(x, z);
  const to = g.near(tx, tz);
  const came = new Int32Array(g.open.length).fill(-2);
  came[from] = -1;
  const queue = [from];
  for (let q = 0; q < queue.length && came[to] === -2; q++) g.next(queue[q]).forEach((j) => came[j] === -2 && ((came[j] = queue[q]), queue.push(j)));
  if (came[to] === -2) return [];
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

export function randomSpot(map, roomId = null) {
  const g = gridOf(map);
  for (let k = 0; k < 200; k++) {
    const [x, z] = g.at(any(g.cells));
    if (!roomId || roomAt(map, x, z)?.id === roomId) return [x, z];
  }
  return [map.spawn.x, map.spawn.z];
}

// Somewhere to hide that nobody else is using: { x, y, z, yaw, pose, roll, from: [x, z] }.
export function hidingSpot(map, taken = []) {
  let best = null;
  for (let k = 0; k < 60; k++) {
    const [x, z] = randomSpot(map);
    const w = wallNear(map, { x, y: 0, z }, 0.7);
    if (!w || roomAt(map, w.x, w.z)?.busy) continue;
    // Room for the arms on both sides, or they'd poke through a doorway.
    const side = [Math.cos(w.yaw), -Math.sin(w.yaw)];
    const back = [Math.sin(w.yaw), 0, Math.cos(w.yaw)];
    const flat = [-0.45 * SMALL, 0.45 * SMALL].every((s) => {
      const hit = rayBoxes(map.solid, [w.x + side[0] * s - back[0] * 0.3, 0.56 * SMALL, w.z + side[1] * s - back[2] * 0.3], back, 0.6);
      return hit && Math.abs(hit.t - 0.3 - OFF_WALL) < 0.06;
    });
    if (!flat) continue;
    const apart = Math.min(9, ...taken.map((t) => Math.hypot(t.x - w.x, t.z - w.z)));
    const score = apart + Math.random() * 3;
    // Some climb up a bit, as far as there's wall behind them (a low cupboard ends sooner).
    const y = Math.random() < 0.4 ? rand(0.2, 1) : 0;
    if (!best || score > best.score) best = { score, x: w.x, z: w.z, yaw: w.yaw, y: wallBehind(map, w, y) ? y : 0, pose: 'wall', roll: 0, from: [x, z] };
  }
  if (best) return best;
  const [x, z] = randomSpot(map);
  return { x, y: 0, z, yaw: rand(-3, 3), pose: 'tuck', roll: 0, from: [x, z] };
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

// One look around by a computer seeker. hiders: [{ i, a, painted }]. mind: what it remembers.
// Returns the hider it wants to spray, or -1.
function lookAround(map, a, hiders, mind, dt) {
  mind.doubt ??= {};
  let pick = -1;
  hiders.forEach(({ i, a: b, painted }) => {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const d = Math.hypot(dx, dz);
    if (d > 6) return;
    const off = Math.atan2(-dx, -dz) - a.yaw;
    if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > 0.95) return;
    // Look at a spot just in front of the body, since a flat one is right up against its wall.
    const front = [b.x - Math.sin(b.yaw) * 0.15, b.y + MIDDLE, b.z - Math.cos(b.yaw) * 0.15];
    if (!canSee(map, [a.x, a.y + 0.72, a.z], front)) return;
    const odd = b.mv ? 1.4 : painted ? NOTICE : 0.9;
    mind.doubt[i] = (mind.doubt[i] ?? 0) + odd * (1.15 - d / 6) * dt;
    if (mind.doubt[i] > 1 && (pick < 0 || mind.doubt[i] > mind.doubt[pick])) pick = i;
  });
  return pick;
}

// One moment of a computer seeker: walk the rooms, look around, close in on anything odd.
// Returns who it sprays now, or -1.
export function seekerStep(map, a, hiders, mind, now, dt, speed) {
  if (mind.go) {
    a.path = route(map, a.x, a.z, ...mind.go);
    mind.go = null;
    mind.pause = 0;
  }
  const seen = lookAround(map, a, hiders, mind, dt);
  if (seen >= 0) {
    const b = hiders.find((h) => h.i === seen).a;
    const front = [b.x - Math.sin(b.yaw) * 0.15, b.y + MIDDLE, b.z - Math.cos(b.yaw) * 0.15];
    if (Math.hypot(b.x - a.x, b.z - a.z) < 2.6 && canSee(map, [a.x, a.y + 0.72, a.z], front)) {
      a.yaw = Math.atan2(a.x - b.x, a.z - b.z);
      a.path = null;
      a.mv = 0;
      if (now < (mind.next ?? 0) || a.tank < 1) return -1;
      mind.next = now + 900;
      return seen;
    }
    if (mind.chase !== seen || !a.path?.length) {
      mind.chase = seen;
      a.path = route(map, a.x, a.z, b.x - Math.sin(b.yaw) * 1.2, b.z - Math.cos(b.yaw) * 1.2);
      mind.pause = 0;
    }
  }
  if (now < (mind.pause ?? 0)) {
    a.yaw += dt * 1.5 * (mind.spin ?? 1);
    a.mv = 0;
    return -1;
  }
  if (!follow(a, speed * 0.72, dt)) return -1;
  // Look around for a bit, then on: a couple of stops in each room.
  mind.pause = now + rand(1500, 3500);
  mind.spin = Math.random() < 0.5 ? 1 : -1;
  if (!mind.tour?.length) mind.tour = map.rooms.filter((r) => !r.busy).map((r) => r.id).sort(() => Math.random() - 0.5);
  mind.stops = (mind.stops ?? 0) + 1;
  const room = mind.stops % 2 ? mind.tour.pop() : roomAt(map, a.x, a.z)?.id;
  a.path = route(map, a.x, a.z, ...randomSpot(map, room));
  return -1;
}
