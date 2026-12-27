// Computer players: picking somewhere to hide, and looking for people. (How they get there: shared/hideseek/paths.js.)
import { OFF_WALL, SMALL, canSee, groundAt, rayBoxes, roomAt, walk, wallBehind, wallNear } from '../../shared/hideseek/map.js';
import { follow, randomSpot, route } from '../../shared/hideseek/paths.js';
import { BOOST } from './game.js';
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

// ---- up on things. A hider can be on top of a cupboard, so a computer seeker jumps up there too.
const HIGH = 0.7; // anything lower it can look at from the floor
const FLOOR = 0.25; // a rug or a curb is as good as the floor
const landed = (map, a) => !a.vy && Math.abs(a.y - groundAt(map, a.x, a.y, a.z)) < 0.001;
const leap = (map, a, way, speed, dt, jump) => walk(map, a, Math.cos(way) * speed, Math.sin(way) * speed, dt, { jump, up: BOOST });

// What it can jump onto from here: { way (the direction), x, z, y (where it lands) } for the one closest to near, or any of them.
export function perch(map, a, speed, near) {
  const all = [];
  for (let way = 0; way < 6.2; way += Math.PI / 4) {
    const p = { x: a.x, y: a.y, z: a.z, vy: 0 };
    leap(map, p, way, speed, 0.03, true);
    for (let k = 0; k < 50 && !landed(map, p); k++) leap(map, p, way, speed, 0.03);
    if (landed(map, p) && p.y > HIGH) all.push({ way, x: p.x, y: p.y, z: p.z, far: near ? Math.hypot(p.x - near[0], p.z - near[1]) : Math.random() });
  }
  return all.sort((p, q) => p.far - q.far)[0] ?? null;
}
// One moment of that. hop: { way, from (the floor it came from), start, till (when it's seen enough up there), down }.
// Returns 'up' (in the air), 'there', 'down' (on its way back) or 'done'.
function hopStep(map, a, hop, now, dt, speed) {
  if (hop.start || (!hop.down && !landed(map, a))) {
    leap(map, a, hop.way, hop.still ? 0 : speed, dt, hop.start);
    hop.start = false;
    if (!landed(map, a)) return 'up';
    if (a.y < FLOOR) return 'done';
    hop.till = now + rand(1500, 3500);
  }
  if (now < hop.till) return 'there';
  hop.down ??= now;
  const [dx, dz] = [hop.from[0] - a.x, hop.from[1] - a.z];
  // Back the way it came. Something in the way? Over it.
  leap(map, a, Math.atan2(dz, dx), Math.min(speed, Math.hypot(dx, dz) / dt), dt, now - hop.down > 1000);
  a.yaw = Math.atan2(-dx, -dz);
  if (now - hop.down < 6000) return a.y < FLOOR && landed(map, a) ? 'done' : 'down';
  Object.assign(a, { x: hop.from[0], z: hop.from[1] }); // stuck
  return 'done';
}

// One moment of a computer seeker: walk the rooms, look around, close in on anything odd.
// Returns who it sprays now, or -1.
export function seekerStep(map, a, hiders, mind, now, dt, speed) {
  // Still up there after the TV was refreshed: down to the nearest floor.
  if (!mind.hop && a.y > 0) mind.hop = { way: 0, from: route(map, a.x, a.z, a.x, a.z)[0], still: true, till: now };
  const up = mind.hop ? hopStep(map, a, mind.hop, now, dt, speed) : null;
  if (up === 'done') {
    a.y = 0;
    mind.hop = null;
    mind.hopped = true;
  }
  if (mind.go && !mind.hop) {
    a.path = route(map, a.x, a.z, ...mind.go);
    mind.near = mind.go;
    mind.go = null;
    mind.pause = 0;
    mind.hopped = false;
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
    const there = [b.x - Math.sin(b.yaw) * 1.2, b.z - Math.cos(b.yaw) * 1.2];
    if (mind.hop) {
      // Down first, then over there
      mind.go = there;
      mind.hop.till = Math.min(mind.hop.till ?? now, now);
    } else if (mind.chase !== seen || !a.path?.length) {
      mind.chase = seen;
      a.path = route(map, a.x, a.z, ...there);
      mind.near = [b.x, b.z];
      mind.pause = 0;
      mind.hopped = false;
    }
  }
  if (mind.hop) {
    if (up === 'there') a.yaw += dt * 1.5 * (mind.spin ?? 1);
    a.mv = up === 'there' ? 0 : 1;
    return -1;
  }
  if (now < (mind.pause ?? 0)) {
    a.yaw += dt * 1.5 * (mind.spin ?? 1);
    a.mv = 0;
    return -1;
  }
  if (!follow(a, speed * 0.72, dt)) return -1;
  // Up on something first: always when somebody's around here, and else about every other time.
  if (!mind.hopped && (mind.near || Math.random() < 0.5)) {
    const onto = perch(map, a, speed, mind.near);
    // Nothing it fits on? Then a look from the air.
    const way = onto?.way ?? (mind.near ? Math.atan2(mind.near[1] - a.z, mind.near[0] - a.x) : null);
    mind.near = null;
    if (way != null) {
      mind.hop = { way, from: [a.x, a.z], start: true, still: !onto };
      a.yaw = Math.atan2(-Math.cos(way), -Math.sin(way));
      a.vy = 0;
      return -1;
    }
  }
  mind.hopped = false;
  mind.near = null;
  // Look around for a bit, then on: a couple of stops in each room.
  mind.pause = now + rand(1500, 3500);
  mind.spin = Math.random() < 0.5 ? 1 : -1;
  if (!mind.tour?.length) mind.tour = map.rooms.filter((r) => !r.busy).map((r) => r.id).sort(() => Math.random() - 0.5);
  mind.stops = (mind.stops ?? 0) + 1;
  const room = mind.stops % 2 ? mind.tour.pop() : roomAt(map, a.x, a.z)?.id;
  a.path = route(map, a.x, a.z, ...randomSpot(map, room));
  return -1;
}
