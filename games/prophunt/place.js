// Where a round is played: a place from shared/hideseek with its loose things shuffled. The TV shuffles them once and
// tells the phones, so everybody has the same traffic cone in the same corner. No 3D engine in here.
//
// A loose thing is { kind, x, y, z, turn }. kind: which one from the place's list, 1 is the first. x, y, z: the middle of
// its underside. turn: which way it faces, 0 is +z (three.js calls it rotation.y). A hider who looks like one is the same,
// with yaw for turn. Their kind is 0 when they don't look like anything yet.
import { WALL, ahead, cleared, rayBoxes } from '../../shared/hideseek/map.js';
import { getMap } from '../../shared/hideseek/index.js';
import { boxAround, modelOf } from '../../shared/hideseek/things.js';
import { gridOf } from '../../shared/hideseek/paths.js';

const KEEP = 0.7; // how many of the usual places are used every round
const DOOR = 0.95; // meters around the middle of a doorway that stay free
const EIGHTH = Math.PI / 4;
const round = (v) => Math.round(v * 1000) / 1000;

// ---------------------------------------------------------------- a place with nothing loose in it

const bare = {};
// What's added to the map: kinds (everything you can turn into, with its size), stuff (what a thing can't stand in, also
// what you'd walk straight through, like curtains), tops (tables and cupboards to put something on), walls (whatever's too
// high to see over), and lobby (the floor where everybody starts, and a few steps ahead of it: [x0, z0, x1, z1]).
export function bareOf(id) {
  if (!bare[id]) {
    const map = cleared(getMap(id));
    const [fx, fz] = ahead(map.spawn.yaw).map((v) => v * 2);
    const [x, z] = [map.spawn.x, map.spawn.z];
    bare[id] = {
      ...map,
      walls: map.solid.filter((b) => b[1] < 0.2 && b[4] > 1.6),
      lobby: [x - 0.5 + Math.min(0, fx), z - 0.8 + Math.min(0, fz), x + 3.6 + Math.max(0, fx), z + 0.8 + Math.max(0, fz)],
      kinds: [null, ...Object.entries(map.things).map(([key, { make, ...about }]) => ({ id: key, group: key.split('-')[0], ...about, ...modelOf(make) }))],
      stuff: map.parts.map(boxAround).filter((b) => b[4] > 0.06), // rugs are fine
      tops: map.solid.filter((b) => b[4] > 0.35 && b[4] < 1 && b[3] - b[0] > 0.5 && b[5] - b[2] > 0.4),
    };
  }
  return bare[id];
}
export const aThing = (name) => `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`;

// ---------------------------------------------------------------- the place of a round

// The box around a box that's been turned, lined up with the walls again. A bit tighter when it's at an angle, or you'd
// bump into thin air at its corners.
function turned(b, { x, y, z }, turn) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const [mx, mz, w, d] = [(b[0] + b[3]) / 2, (b[2] + b[5]) / 2, (b[3] - b[0]) / 2, (b[5] - b[2]) / 2];
  const tight = 1 - 0.18 * Math.abs(2 * c * s);
  const [cx, cz] = [x + mx * c + mz * s, z - mx * s + mz * c];
  const [hw, hd] = [(w * Math.abs(c) + d * Math.abs(s)) * tight, (w * Math.abs(s) + d * Math.abs(c)) * tight];
  return [cx - hw, y + b[1], cz - hd, cx + hw, y + b[4], cz + hd];
}
// What you bump into when thing stands at a.
export const solidsOf = (thing, a, turn = a.turn) => thing.solid.map((b) => turned(b, a, turn));

export const packLoose = (loose) => loose.map((t) => [t.kind, round(t.x), round(t.y), round(t.z), round(t.turn)]);
let last = { key: null };
// The map with a round's loose things in it. packed: from packLoose(). key: which round it is.
export function placeOf(id, packed, key) {
  if (key && last.key === key) return last.place;
  const map = bareOf(id);
  const loose = packed.map(([kind, x, y, z, turn]) => ({ kind, x, y, z, turn }));
  const place = { ...map, loose, solid: [...map.solid, ...loose.flatMap((t) => solidsOf(map.kinds[t.kind], t))] };
  if (key) last = { key, place };
  return place;
}

// ---------------------------------------------------------------- shuffling

const overlap = (a, b) => a[0] < b[3] && a[3] > b[0] && a[1] < b[4] && a[4] > b[1] && a[2] < b[5] && a[5] > b[2];
// The room a thing takes. A hair less than it is, so it may touch what's next to it. more: with some floor around it.
function roomFor(thing, t, more = 0) {
  const b = turned([-thing.w / 2, 0, -thing.d / 2, thing.w / 2, thing.h, thing.d / 2], t, t.turn);
  return [b[0] + 0.012 - more, b[1] + 0.03, b[2] + 0.012 - more, b[3] - 0.012 + more, b[4], b[5] - 0.012 + more];
}
export const standing = (map, t) => ({ ...t, room: roomFor(map.kinds[t.kind], t) });

function canStand(map, t, others, more = 0) {
  const thing = map.kinds[t.kind];
  const b = roomFor(thing, t, more);
  if (b[0] < 0 || b[2] < 0 || b[3] > map.size[0] || b[5] > map.size[1] || b[4] > map.height) return false;
  if (map.stuff.some((s) => overlap(b, s)) || others.some((o) => overlap(b, o.room))) return false;
  if (t.y > 0) return true;
  // Doorways stay open, and so does the floor where everybody starts.
  const wide = Math.max(thing.w, thing.d) / 2;
  if (map.doors.some((d) => Math.hypot(d.x - t.x, d.z - t.z) < DOOR + wide * 0.8)) return false;
  const [x0, z0, x1, z1] = map.lobby;
  return !(b[3] > x0 && b[0] < x1 && b[5] > z0 && b[2] < z1);
}

// Somewhere a thing could stand, the way things like it do: with its back to a wall, out in the open, or up on a table.
// Null when that's hard to find. others: what's there already, from standing().
export function spotFor(map, kind, others, rand = Math.random) {
  const thing = map.kinds[kind];
  const between = (a, b) => a + rand() * Math.max(0, b - a);
  const total = map.rooms.reduce((n, r) => n + (r.x1 - r.x0) * (r.z1 - r.z0), 0);
  for (let i = 0; i < 40; i++) {
    let pick = rand() * total;
    const r = map.rooms.find((q) => (pick -= (q.x1 - q.x0) * (q.z1 - q.z0)) < 0) ?? map.rooms[0];
    const anyTurn = Math.floor(rand() * 8) * EIGHTH;
    let t;
    let more = 0;
    if (thing.at === 'top' && map.tops.length && rand() < 0.5) {
      const top = map.tops[Math.floor(rand() * map.tops.length)];
      const edge = Math.max(thing.w, thing.d) / 2;
      if (Math.min(top[3] - top[0], top[5] - top[2]) < edge * 1.7) continue;
      t = { kind, x: between(top[0] + edge, top[3] - edge), y: top[4], z: between(top[2] + edge, top[5] - edge), turn: anyTurn };
    } else if (thing.at === 'wall') {
      const dir = Math.floor(rand() * 4); // which wall: 0 is the one with the smallest z, and then it faces +z
      const back = WALL / 2 + 0.03 + thing.d / 2 + rand() * 0.04;
      const side = dir % 2 ? between(r.z0 + thing.w / 2 + 0.12, r.z1 - thing.w / 2 - 0.12) : between(r.x0 + thing.w / 2 + 0.12, r.x1 - thing.w / 2 - 0.12);
      const [x, z] = [[side, r.z0 + back], [r.x1 - back, side], [side, r.z1 - back], [r.x0 + back, side]][dir];
      t = { kind, x, y: 0, z, turn: -dir * 2 * EIGHTH };
      // Not in front of a wide opening: there has to be a wall behind all of it.
      const [bx, bz] = ahead(t.turn);
      if (![-0.5, 0.5].every((k) => rayBoxes(map.walls, [x - bz * thing.w * k, 1, z + bx * thing.w * k], [bx, 0, bz], back + 0.1))) continue;
    } else {
      t = { kind, x: between(r.x0 + 0.5, r.x1 - 0.5), y: 0, z: between(r.z0 + 0.5, r.z1 - 0.5), turn: anyTurn };
      // Mostly with some floor around it. Now and then right next to something.
      if (rand() < 0.75) more = 0.4;
    }
    if (canStand(map, t, others, more)) return t;
  }
  return null;
}

function scatter(map, rand, extras) {
  const out = [];
  const groups = {};
  map.kinds.forEach((thing, kind) => thing && (groups[thing.group] ??= []).push(kind));
  // The usual places: most of them get something of the same sort.
  map.usual.forEach((u) => {
    if (u.y > 0) return; // on top of something else that's loose
    const like = groups[u.group] ?? [];
    const kind = like[Math.floor(rand() * like.length)];
    const thing = map.kinds[kind];
    if (!thing || (!thing.stays && rand() > KEEP)) return;
    const turn = -u.dir * 2 * EIGHTH;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const t = { kind, x: u.x + thing.off[0] * c + thing.off[1] * s, y: 0, z: u.z - thing.off[0] * s + thing.off[1] * c, turn };
    Object.assign(t, settle(map, t, thing, { reach: 0.15 }));
    if (thing.stays || canStand(map, t, out)) out.push(standing(map, t));
  });
  // And some more of everything, anywhere.
  if (extras) {
    map.kinds.forEach((thing, kind) => {
      const [least, most] = thing?.more ?? [0, 0];
      for (let n = least + Math.floor(rand() * (most - least + 1)); n > 0; n--) {
        const t = spotFor(map, kind, out, rand);
        if (t) out.push(standing(map, t));
      }
    });
  }
  return out.map(({ room, ...t }) => t);
}

// Can everybody still get everywhere? A few closed-off corners are fine, a closed-off room isn't.
export function walkable(place) {
  const shut = (map) => {
    const g = gridOf(map);
    return g.open.reduce((n, o) => n + o, 0) - g.cells.length;
  };
  const g = gridOf(place);
  const at = g.cells.map((c) => g.at(c));
  return shut(place) - shut(bareOf(place.id)) < 30 && place.rooms.every((r) => at.some(([x, z]) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1));
}

// Everything that's loose somewhere else again: the TV does this at the start of every round.
export function shuffle(id, rand = Math.random) {
  const map = bareOf(id);
  for (let i = 0; i < 6; i++) {
    const loose = scatter(map, rand, true);
    if (walkable(placeOf(id, packLoose(loose)))) return loose;
  }
  return scatter(map, rand, false);
}

// ---------------------------------------------------------------- hiders

// Where a thing ends up when it's put down at a: pushed out of the wall and the furniture, so nothing sticks into
// anything, and all of it on the table if it's on one. Null when there's no room. reach: how far it may be pushed.
export function settle(place, a, thing, { reach = 0.6, turn = a.turn } = {}) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const [hw, hd] = [thing.w / 2, thing.d / 2];
  const p = { x: a.x, z: a.z };
  const under = a.y > 0.3 && place.solid.find((b) => Math.abs(b[4] - a.y) < 0.02 && a.x > b[0] - 0.1 && a.x < b[3] + 0.1 && a.z > b[2] - 0.1 && a.z < b[5] + 0.1);
  // The nearest spot where nothing hangs over the edge of the table.
  const onTop = () => {
    const [w, d] = thing.round ? [hw, hw] : [hw * Math.abs(c) + hd * Math.abs(s), hw * Math.abs(s) + hd * Math.abs(c)];
    const inside = (v, from, to, half) => (to - from > half * 2 ? Math.max(from + half, Math.min(to - half, v)) : v);
    return { x: inside(p.x, under[0], under[3], w), z: inside(p.z, under[2], under[5], d) };
  };
  if (under) Object.assign(p, onTop());
  const near = place.solid.filter((b) => b[1] < a.y + thing.h - 0.03 && b[4] > a.y + 0.03 && b[0] < a.x + 3 && b[3] > a.x - 3 && b[2] < a.z + 3 && b[5] > a.z - 3);
  // The smallest push that gets it out of box b: [x, z, how far], or null.
  const push = (b) => {
    const [ex, ez] = [(b[3] - b[0]) / 2, (b[5] - b[2]) / 2];
    const [dx, dz] = [p.x - (b[0] + ex), p.z - (b[2] + ez)];
    if (thing.round) {
      const [nx, nz] = [Math.max(-ex, Math.min(ex, dx)), Math.max(-ez, Math.min(ez, dz))];
      const far = Math.hypot(dx - nx, dz - nz);
      if (far > 1e-6) return far < hw - 0.001 ? [(dx - nx) / far, (dz - nz) / far, hw - far] : null;
    }
    let best = null;
    for (const [nx, nz] of thing.round ? [[1, 0], [0, 1]] : [[1, 0], [0, 1], [c, -s], [s, c]]) {
      const mine = thing.round ? hw : hw * Math.abs(c * nx - s * nz) + hd * Math.abs(s * nx + c * nz);
      const far = dx * nx + dz * nz;
      const deep = mine + ex * Math.abs(nx) + ez * Math.abs(nz) - Math.abs(far);
      if (deep <= 0.001) return null;
      if (!best || deep < best[2] - 1e-6) best = [Math.sign(far || 1) * nx, Math.sign(far || 1) * nz, deep];
    }
    return best;
  };
  for (let i = 0; i < 12; i++) {
    let worst = null;
    near.forEach((b) => {
      const by = push(b);
      if (by && (!worst || by[2] > worst[2])) worst = by;
    });
    if (!worst) {
      const off = under ? Math.hypot(p.x - onTop().x, p.z - onTop().z) : 0; // pushed over the edge by what's on there
      return off < 0.02 && Math.hypot(p.x - a.x, p.z - a.z) <= reach ? p : null;
    }
    p.x += worst[0] * (worst[2] + 0.002);
    p.z += worst[1] * (worst[2] + 0.002);
  }
  return null;
}

// How big somebody is for walking around. Big things may stick into a doorway a bit on the way through: they're put down
// neatly when they stop.
export const sizeOf = (thing) => ({ r: Math.max(0.14, Math.min(0.36, Math.min(thing.w, thing.d) / 2 - 0.01)), tall: Math.min(thing.h, 1.9) });

// From the middle of p to the edge of a loose thing, in meters.
export function farFrom(map, t, p) {
  const thing = map.kinds[t.kind];
  const [c, s] = [Math.cos(t.turn), Math.sin(t.turn)];
  const [dx, dz] = [p.x - t.x, p.z - t.z];
  const [lx, lz] = [Math.abs(dx * c - dz * s), Math.abs(dx * s + dz * c)];
  return thing.round ? Math.max(0, Math.hypot(lx, lz) - thing.w / 2) : Math.hypot(Math.max(0, lx - thing.w / 2), Math.max(0, lz - thing.d / 2));
}
// Can somebody at p turn into this loose thing from there? Not through a wall.
export function reaches(map, t, p, reach) {
  if (Math.abs(t.y - p.y) > 1.2 || farFrom(map, t, p) > reach) return false;
  const [dx, dz] = [t.x - p.x, t.z - p.z];
  const d = Math.hypot(dx, dz);
  return d < 0.01 || !rayBoxes(map.walls, [p.x, 1, p.z], [dx / d, 0, dz / d], d);
}
// The one they'd turn into: the nearest, or rather the one they're looking at. Its number in place.loose, or -1.
export function inReach(place, p, look, reach) {
  let best = -1;
  let least = Infinity;
  place.loose.forEach((t, i) => {
    if (t.kind === p.kind || Math.abs(t.x - p.x) > 3 || Math.abs(t.z - p.z) > 3 || !reaches(place, t, p, reach)) return;
    const off = Math.atan2(p.x - t.x, p.z - t.z) - look;
    const score = farFrom(place, t, p) + Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) * 0.3;
    if (score < least) [best, least] = [i, score];
  });
  return best;
}
