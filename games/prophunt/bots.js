// Computer players: picking something to be and somewhere to stand, and looking for people. (How they get there:
// shared/hideseek/paths.js.)
import { rayBoxes, roomAt } from '../../shared/hideseek/map.js';
import { follow, randomSpot, route } from '../../shared/hideseek/paths.js';
import { reaches, spotFor, standing } from './place.js';

// How quickly a computer seeker gets suspicious (at 1 it fires): of a hider who holds still right in front of it, of one
// who's on the move, and how much faster it goes around the spot where somebody just whistled or ran off to.
const STILL = 0.1;
const MOVING = 2.2;
const HUNCH = 5;
const rand = (a, b) => a + Math.random() * (b - a);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ---------------------------------------------------------------- hiding

// What to be, and where to go and stand as one: { copy: a number in place.loose, spot }. taken: where the other hiders are,
// or want to be. from: somebody to get away from.
export function plan(place, a, taken, from = null) {
  const others = [...place.loose, ...taken].map((t) => standing(place, t));
  let best = null;
  for (let k = 0; k < 10; k++) {
    const copy = Math.floor(Math.random() * place.loose.length);
    const t = place.loose[copy];
    if (place.kinds[t.kind].stays) continue; // a second toilet would be a bit much
    const spot = spotFor(place, t.kind, others);
    if (!spot) continue;
    const apart = Math.min(9, ...taken.map((o) => flat(o, spot)));
    const score = apart + Math.random() * 4 + (from ? Math.min(12, flat(from, spot)) + Math.min(6, flat(from, t)) - flat(a, t) : 0);
    if (!best || score > best.score) best = { copy, spot, score };
  }
  return best && { copy: best.copy, spot: best.spot };
}

// One moment of a computer hider with a plan: to the thing, become it, and on to the spot. wait: seconds between two
// changes. Returns true once it stands there.
export function hiderStep(place, a, mind, now, dt, speed, wait) {
  if (!mind.plan) return true;
  const { copy, spot, copied } = mind.plan;
  const t = place.loose[copy];
  a.path ??= route(place, a.x, a.z, ...(copied ? [spot.x, spot.z] : [t.x, t.z]));
  const { yaw } = a;
  const there = follow(a, speed, dt);
  a.y = 0;
  if (a.kind) a.yaw = yaw; // things don't turn around when they walk
  if (!copied) {
    if (!reaches(place, t, a, 0.7)) {
      if (there) a.path = mind.plan = null; // can't get to it: something else, then
      return false;
    }
    a.mv = 0;
    if (now < (a.changeAt ?? 0)) return false;
    Object.assign(a, { kind: t.kind, yaw: t.turn, path: null, changeAt: now + wait * 1000 });
    mind.plan = { copy, spot, copied: true };
    return false;
  }
  if (!there) return false;
  Object.assign(a, { x: spot.x, y: spot.y, z: spot.z, yaw: spot.turn, path: null, mv: 0 });
  mind.plan = null;
  return true;
}

// ---------------------------------------------------------------- seeking

// How well a seeker sees something: 0 not at all, 1 right in front of it.
function sees(place, a, t) {
  const [dx, dz] = [t.x - a.x, t.z - a.z];
  const d = Math.hypot(dx, dz);
  if (d > 7 || d < 0.01) return 0;
  const off = Math.atan2(-dx, -dz) - a.yaw;
  if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > 0.95) return 0;
  const thing = place.kinds[t.kind];
  const eye = [a.x, a.y + 0.74, a.z];
  const to = [dx, t.y + thing.h * 0.6 - eye[1], dz];
  const long = Math.hypot(...to);
  // Up to its near side: a real thing would be in the way of its own middle.
  return rayBoxes(place.solid, eye, to.map((v) => v / long), Math.max(0.01, long - Math.max(thing.w, thing.d) / 2 - 0.1)) ? 0 : Math.min(1, 1.15 - d / 7);
}

// One look around. Anything can seem odd after a while: a hider who holds still a bit sooner than most real things, and
// one that's walking right away. Returns what seems oddest: { who } or { loose }, or null.
function lookAround(place, a, hiders, mind, now, dt) {
  mind.doubt ??= {};
  mind.odd ??= place.loose.map(() => Math.random() ** 2 * STILL * 1.4);
  const near = (t) => (now < (mind.hunch?.until ?? 0) && flat(mind.hunch, t) < 2.2 ? HUNCH : 1);
  let pick = null;
  let most = 1;
  hiders.forEach(({ i, a: b }) => {
    const well = b.kind ? sees(place, a, b) : 0;
    const was = mind.doubt[i] ?? 0;
    mind.doubt[i] = well ? was + (b.mv ? MOVING : STILL * near(b)) * well * dt : was * Math.exp(-dt / (was > 1 ? 1.5 : 25));
    if (well && mind.doubt[i] > most) [pick, most] = [{ who: i }, mind.doubt[i]];
  });
  place.loose.forEach((t, k) => {
    if (mind.odd[k] < 0) return; // zapped before
    const well = sees(place, a, t);
    const key = `t${k}`;
    if (well) mind.doubt[key] = (mind.doubt[key] ?? 0) + mind.odd[k] * near(t) * well * dt;
    if (well && mind.doubt[key] > most) [pick, most] = [{ loose: k }, mind.doubt[key]];
  });
  return pick;
}

// Somebody whistled at b. A seeker at a goes and has a look around there, unless it's busy or that's too far away.
export function hearWhistle(mind, a, b, now) {
  if (mind.after != null || now < (mind.hunch?.until ?? 0) - 7000 || Math.random() > (flat(a, b) < 7 ? 0.85 : 0.3)) return;
  mind.hunch = { x: b.x + rand(-1, 1), z: b.z + rand(-1, 1), until: now + 14000 };
  mind.go = true;
}

// One moment of a computer seeker: walk the rooms, look around, and zap whatever seems odd. hiders: [{ i, a }].
// Returns its shot: { who: a player or null, at: [x, y, z], mark }, or null.
export function seekerStep(place, a, hiders, mind, now, dt, speed) {
  const odd = lookAround(place, a, hiders, mind, now, dt);
  mind.after = odd && (odd.who ?? `t${odd.loose}`);
  if (odd) {
    const b = odd.who == null ? place.loose[odd.loose] : hiders.find((h) => h.i === odd.who).a;
    const d = flat(a, b);
    // If it gets away, that's where to look.
    mind.hunch = { x: b.x, z: b.z, until: now + 10000 };
    mind.pause = 0;
    if (d > (now < a.loadAt - 800 ? 2 : 5)) {
      // Closer first. That's also what it does while the blaster loads.
      if (!a.path?.length || now > (mind.look ?? 0)) {
        mind.look = now + 700;
        a.path = route(place, a.x, a.z, b.x, b.z);
      }
      follow(a, speed * (b.mv ? 0.95 : 0.72), dt);
      a.yaw = Math.atan2(a.x - b.x, a.z - b.z);
      return null;
    }
    // Stop, aim, fire.
    a.yaw = Math.atan2(a.x - b.x, a.z - b.z);
    a.path = null;
    a.mv = 0;
    mind.aim ??= now + rand(500, 1100);
    if (now < mind.aim || now < a.loadAt) return null;
    mind.aim = null;
    const thing = place.kinds[b.kind];
    const out = Math.max(0, d - Math.max(thing.w, thing.d) / 2) / d;
    const at = [a.x + (b.x - a.x) * out, b.y + thing.h * 0.55, a.z + (b.z - a.z) * out];
    if (odd.who == null) {
      mind.odd[odd.loose] = -1;
      return { who: null, at, mark: true };
    }
    // Somebody on the run is hard to hit.
    if (b.mv && Math.random() < 0.5) return { who: null, at: [b.x + rand(-0.6, 0.6), 0.02, b.z + rand(-0.6, 0.6)], mark: true };
    return { who: odd.who, at, mark: false };
  }
  mind.aim = null;
  if (mind.go) {
    a.path = route(place, a.x, a.z, mind.hunch.x, mind.hunch.z);
    mind.go = false;
    mind.pause = 0;
  }
  if (now < (mind.pause ?? 0)) {
    a.yaw += dt * 1.5 * (mind.spin ?? 1);
    a.mv = 0;
    return null;
  }
  if (!follow(a, speed * 0.72, dt)) return null;
  // Look around for a bit, then on: a couple of stops in each room.
  mind.pause = now + (now < (mind.hunch?.until ?? 0) ? 4000 : rand(1500, 3500));
  mind.spin = Math.random() < 0.5 ? 1 : -1;
  if (!mind.tour?.length) mind.tour = place.rooms.map((r) => r.id).sort(() => Math.random() - 0.5);
  mind.stops = (mind.stops ?? 0) + 1;
  const room = mind.stops % 2 ? mind.tour.pop() : roomAt(place, a.x, a.z)?.id;
  a.path = route(place, a.x, a.z, ...randomSpot(place, room));
  return null;
}
