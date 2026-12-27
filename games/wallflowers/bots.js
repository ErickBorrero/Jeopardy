// Computer players: picking somewhere to hide, and looking for people. (How they get there: shared/hideseek/paths.js.)
import { OFF_WALL, SMALL, canSee, rayBoxes, roomAt, wallBehind, wallNear } from '../../shared/hideseek/map.js';
import { follow, randomSpot, route } from '../../shared/hideseek/paths.js';
import { middleOf } from './poses.js';

export { follow, randomSpot, route };
const NOTICE = 0.3; // how quickly a computer seeker gets suspicious of somebody painted, holding still
const rand = (a, b) => a + Math.random() * (b - a);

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
    // Some climb up a bit, as far as there's wall right behind them (a low cupboard ends sooner, and a school bus slopes away).
    const y = Math.random() < 0.4 ? rand(0.2, 1) : 0;
    const flush = wallBehind(map, w, y) && [0.12, 0.45, 0.8].every((h) => rayBoxes(map.solid, [w.x, y + h * SMALL, w.z], back, 0.12));
    if (!best || score > best.score) best = { score, x: w.x, z: w.z, yaw: w.yaw, y: flush ? y : 0, pose: 'wall', roll: 0, from: [x, z] };
  }
  if (best) return best;
  const [x, z] = randomSpot(map);
  return { x, y: 0, z, yaw: rand(-3, 3), pose: 'tuck', roll: 0, from: [x, z] };
}

// How far away a computer seeker sees a hider, or Infinity if it doesn't.
function sees(map, a, b) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const d = Math.hypot(dx, dz);
  if (d > 6) return Infinity;
  const off = Math.atan2(-dx, -dz) - a.yaw;
  if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > 0.95) return Infinity;
  // Look at a spot just in front of the body, since a flat one is right up against its wall.
  const front = [b.x - Math.sin(b.yaw) * 0.15, b.y + middleOf(b), b.z - Math.cos(b.yaw) * 0.15];
  return canSee(map, [a.x, a.y + 0.72, a.z], front) ? d : Infinity;
}

// One look around by a computer seeker. hiders: [{ i, a, painted }]. mind: what it remembers.
// Returns the hider it wants to spray, or -1.
function lookAround(map, a, hiders, mind, dt) {
  mind.doubt ??= {};
  mind.wet ??= {}; // whom it sprayed and hasn't lost sight of since
  let pick = -1;
  hiders.forEach(({ i, a: b, painted }) => {
    const d = sees(map, a, b);
    if (d === Infinity) {
      // Sprayed, but not out, and got away: it has to find them all over again.
      if (mind.wet[i]) mind.wet[i] = mind.doubt[i] = 0;
      return;
    }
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
    const front = [b.x - Math.sin(b.yaw) * 0.15, b.y + middleOf(b), b.z - Math.cos(b.yaw) * 0.15];
    if (Math.hypot(b.x - a.x, b.z - a.z) < 2.6 && canSee(map, [a.x, a.y + 0.72, a.z], front)) {
      a.yaw = Math.atan2(a.x - b.x, a.z - b.z);
      a.path = null;
      a.mv = 0;
      if (now < Math.max(mind.next ?? 0, b.safeUntil ?? 0) || a.tank < 1) return -1;
      mind.next = now + 900;
      mind.wet[seen] = 1;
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
