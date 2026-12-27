// Building blocks for a place to hide in, and moving around inside it. No 3D engine in here, so the
// TV, the phones and the computer players all agree on where the walls are.
//
// A map is { name, size: [w, d], height, parts, solid, rooms, cams, doors, spawn, things, usual }.
//   parts  what you see: boxes, cylinders, balls and roofs, each with a "look" { tex, color, fit }
//   solid  what you bump into: [x0, y0, z0, x1, y1, z1]
//   rooms  { id, name, x0, x1, z0, z1, busy, open }. busy: everybody walks through it, so computer players don't hide
//          there. open: under the open sky, so it has no ceiling
//   where  how to say it in a sentence ("the house")
//   things what's loose in there: Prop Hunt moves it around, and its hiders can turn into it (see things.js)
//   usual  where the loose things stand in Wallflowers: { group, make, x, y, z, dir }
//   far, sky, light, snow  only for places with a sky: see stage.js
// Everything is in meters. x goes right, z goes down the floor plan, y is up.

export const WALL = 0.16; // wall thickness
export const SMALL = 0.64; // a hider's size next to a seeker's. Change it here and everything about hiders follows
export const RADIUS = 0.22; // how much room a seeker needs around it
export const SLIM = 0.16 * SMALL; // and a hider, who's slimmer too: see SLENDER in bud.js
export const TALL = 0.95; // a seeker, standing
export const SHORT = TALL * SMALL; // a hider, standing
export const LOW = 0.56 * SMALL; // a hider tucked into a ball
export const MIDDLE = 0.5 * SMALL; // how high up a hider's middle is
const STEP = 0.24; // small things you just walk up onto
export const OFF_WALL = 0.075; // from the wall to the middle of a flat hider: in front of the pictures that hang there

// Sides of a box, in this order everywhere.
export const SIDES = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

// How many sides something round has. Nobody can count them on something tiny, and there's a lot of that.
const sidesOf = (r, most) => (r < 0.026 ? 6 : r < 0.055 ? 8 : r < 0.1 ? 10 : r < 0.2 ? 12 : r < 0.32 ? Math.min(most, 16) : most);
const asLook = (l) => (typeof l === 'string' ? { tex: 'plain', color: l } : { tex: 'plain', color: '#ffffff', ...l });

export function builder() {
  const parts = [];
  const far = [];
  const solid = [];
  const usual = [];
  // opt, for all of these:
  //   solid  false: you can walk through it
  //   tilt   [axis, angle]: turned around its middle. axis: 0 is x, 1 is y, 2 is z. You walk through it, unless solid is true
  //   far    scenery, like a mountain or the roof of a house: only to look at, and it has no shadow
  const add = (part, opt) => {
    if (opt.tilt) part.tilt = opt.tilt;
    (opt.far ? far : parts).push(part);
    return opt.solid !== false && !opt.far && (!opt.tilt || opt.solid);
  };
  // A box standing at height y, centered on x, z. opt: sides { index: look }.
  const box = (x, y, z, w, h, d, look, opt = {}) => {
    const b = [x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2];
    const looks = SIDES.map((_, i) => asLook(opt.sides?.[i] ?? look));
    if (add({ k: 'box', b, looks, skip: opt.skip ?? null }, opt)) solid.push(b);
  };
  // A cylinder or cone (r at the bottom, r2 at the top). opt: cap (another look for its two ends), sides (how many it has;
  // four of them line up with the walls, and then r is from the middle to a side).
  const cyl = (x, y, z, r, h, look, opt = {}) => {
    const part = { k: 'cyl', x, y, z, r, r2: opt.r2 ?? r, h, look: asLook(look), sides: opt.sides ?? sidesOf(Math.max(r, opt.r2 ?? r), 20) };
    if (opt.cap) part.cap = asLook(opt.cap);
    const s = Math.max(r, opt.r2 ?? r) * (opt.sides === 4 ? 1 : 0.86);
    if (add(part, opt)) solid.push([x - s, y, z - s, x + s, y + h, z + s]);
  };
  // A cylinder lying down, like a wheel or a tree trunk, with its middle at x, y, z. along: the way it points, 'x' or 'z'.
  const log = (x, y, z, r, long, along, look, opt = {}) => {
    const [a, b] = along === 'x' ? [long / 2, r * 0.86] : [r * 0.86, long / 2];
    cyl(x, y - long / 2, z, r, long, look, { ...opt, tilt: along === 'x' ? [2, -Math.PI / 2] : [0, Math.PI / 2], solid: false });
    if (opt.solid !== false && !opt.far) solid.push([x - a, y - r * 0.9, z - b, x + a, y + r * 0.9, z + b]);
  };
  // A ball whose middle is at y. opt: squash (its height compared to its width), sides.
  const ball = (x, y, z, r, look, opt = {}) => {
    const sy = opt.squash ?? 1;
    const s = r * 0.8;
    if (add({ k: 'ball', x, y, z, r, sy, look: asLook(look), sides: opt.sides ?? sidesOf(r, 18) }, opt)) solid.push([x - s, y - r * sy, z - s, x + s, y + r * sy * 0.9, z + s]);
  };
  // A roof with two slopes, standing at height y. along: the way its ridge goes, 'x' or 'z'. end: another look for its two
  // triangles.
  const roof = (x, y, z, w, h, d, along, look, opt = {}) => {
    const b = [x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2];
    const looks = SIDES.map((_, i) => asLook((along === 'x' ? i < 2 : i > 3) ? (opt.end ?? look) : look));
    if (!add({ k: 'roof', b, along, looks }, opt)) return;
    // Solid in steps
    for (let i = 0; i < 3; i++) {
      const [a, c] = [w / 2, d / 2].map((v, k) => (k === (along === 'x' ? 1 : 0) ? v * (1 - (i + 0.5) / 3) : v));
      solid.push([x - a, y + (h * i) / 3, z - c, x + a, y + (h * (i + 1)) / 3, z + c]);
    }
  };
  // Something to bump into that can't be seen, for shapes the others don't have.
  const bump = (x, y, z, w, h, d) => solid.push([x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2]);
  // The same, but round: three slices of it, and more when it's big.
  const bumpRound = (x, y, z, r, h, n = r < 0.8 ? 3 : r < 1.2 ? 5 : r < 1.8 ? 7 : 15) => {
    for (let i = 0; i < n; i++) {
      const at = (2 * i + 1) / n - 1;
      bump(x, y, z + at * r, 2 * r * Math.sqrt(1 - at * at), h, (r * 2) / n);
    }
  };
  // Furniture that can face any way: dir 0 faces +z, 1 faces -x, 2 faces -z, 3 faces +x. up: how high it stands.
  const facing = (x, z, dir = 0, up = 0) => {
    const at = (lx, lz) => [[lx, lz], [-lz, lx], [-lx, -lz], [lz, -lx]][dir];
    const front = [4, 1, 5, 0][dir];
    const along = (a) => (dir % 2 ? { x: 'z', z: 'x' }[a] : a);
    // Tilting forward is still tilting forward, whichever way it faces.
    const lean = (opt) => {
      if (!opt?.tilt || opt.tilt[0] === 1) return opt;
      const [axis, angle] = opt.tilt;
      return { ...opt, tilt: [dir % 2 ? 2 - axis : axis, [1, axis ? -1 : 1, -1, axis ? 1 : -1][dir] * angle] };
    };
    return {
      front,
      back: [5, 0, 4, 1][dir],
      box: (lx, y, lz, w, h, d, look, opt) => {
        const [ax, az] = at(lx, lz);
        box(x + ax, up + y, z + az, dir % 2 ? d : w, h, dir % 2 ? w : d, look, lean(opt));
      },
      cyl: (lx, y, lz, r, h, look, opt) => {
        const [ax, az] = at(lx, lz);
        cyl(x + ax, up + y, z + az, r, h, look, lean(opt));
      },
      log: (lx, y, lz, r, long, way, look, opt) => {
        const [ax, az] = at(lx, lz);
        log(x + ax, up + y, z + az, r, long, along(way), look, opt);
      },
      ball: (lx, y, lz, r, look, opt) => {
        const [ax, az] = at(lx, lz);
        ball(x + ax, up + y, z + az, r, look, lean(opt));
      },
      roof: (lx, y, lz, w, h, d, way, look, opt) => {
        const [ax, az] = at(lx, lz);
        roof(x + ax, up + y, z + az, dir % 2 ? d : w, h, dir % 2 ? w : d, along(way), look, opt);
      },
      bump: (lx, y, lz, w, h, d) => {
        const [ax, az] = at(lx, lz);
        bump(x + ax, up + y, z + az, dir % 2 ? d : w, h, dir % 2 ? w : d);
      },
      bumpRound: (lx, y, lz, r, h, n) => {
        const [ax, az] = at(lx, lz);
        bumpRound(x + ax, up + y, z + az, r, h, n);
      },
    };
  };
  // Put something loose somewhere. group: what sort of thing it is; make: how to draw it (from things.js).
  const put = (group, make, x, z, dir = 0, y = 0) => {
    const from = [parts.length, solid.length];
    make(facing(x, z, dir, y));
    usual.push({ group, make, x, y, z, dir, parts: [from[0], parts.length], solid: [from[1], solid.length] });
  };
  // A straight wall with openings. along: 'x' or 'z'. a and b: the looks of its two sides (toward
  // smaller and larger numbers). gaps: [[from, to, height]] doorways, 2.1 m high unless they say otherwise.
  // trim: the color of the skirting boards and door frames, or null for a wall without. top: its upper edge.
  const wall = (along, pos, from, to, H, a, b, gaps = [], trim = '#f7f1e3', top = '#fff') => {
    const put = (s, e, y, h) => {
      if (e - s < 0.001 || h < 0.001) return;
      const mid = (s + e) / 2;
      const len = e - s;
      const end = trim ?? b;
      const sides = along === 'x' ? { 5: a, 4: b, 0: end, 1: end, 3: end } : { 1: a, 0: b, 4: end, 5: end, 3: end };
      if (along === 'x') box(mid, y, pos, len, h, WALL, top, { sides });
      else box(pos, y, mid, WALL, h, len, top, { sides });
      if (y > 0 || !trim) return;
      // Skirting boards
      if (along === 'x') box(mid, 0, pos, len, 0.12, WALL + 0.04, trim, { solid: false });
      else box(pos, 0, mid, WALL + 0.04, 0.12, len, trim, { solid: false });
    };
    let at = from;
    gaps.forEach(([s, e, DOOR = 2.1]) => {
      put(at, s, 0, H);
      put(s, e, DOOR, H - DOOR);
      at = e;
      if (!trim) return;
      // Door frame
      [s - 0.05, e + 0.05].forEach((p) => (along === 'x' ? box(p, 0, pos, 0.1, DOOR + 0.05, WALL + 0.08, trim, { solid: false }) : box(pos, 0, p, WALL + 0.08, DOOR + 0.05, 0.1, trim, { solid: false })));
      if (along === 'x') box((s + e) / 2, DOOR - 0.03, pos, e - s + 0.2, 0.1, WALL + 0.08, trim, { solid: false });
      else box(pos, DOOR - 0.03, (s + e) / 2, WALL + 0.08, 0.1, e - s + 0.2, trim, { solid: false });
    });
    put(at, to, 0, H);
  };
  return { parts, far, solid, usual, box, cyl, log, ball, roof, bump, bumpRound, facing, put, wall };
}

// The same place with nothing loose in it. which: takes one of map.usual, for only some of what's loose.
export function cleared(map, which = () => true) {
  const gone = map.usual.filter(which);
  const left = (key) => map[key].filter((_, i) => !gone.some((u) => i >= u[key][0] && i < u[key][1]));
  return { ...map, parts: left('parts'), solid: left('solid') };
}

// Where a point on side s of a box lands in its pattern (in repeats). scale: meters per repeat.
export function boxUV(part, s, x, y, z, scale) {
  const [x0, y0, z0, x1, y1, z1] = part.b;
  const look = part.looks[s];
  let u;
  let v;
  let w;
  let h;
  if (s < 2) [u, v, w, h] = [s === 0 ? z1 - z : z - z0, y - y0, z1 - z0, y1 - y0];
  else if (s < 4) [u, v, w, h] = [x - x0, z1 - z, x1 - x0, z1 - z0];
  else [u, v, w, h] = [s === 4 ? x - x0 : x1 - x, y - y0, x1 - x0, y1 - y0];
  if (look.fit) {
    const [ru, rv] = Array.isArray(look.fit) ? look.fit : [1, 1];
    return [(u / w) * ru, (v / h) * rv];
  }
  // Walls and floors line up with the house, so a pattern carries on past a doorway.
  if (look.world) {
    if (s < 2) [u, v] = [s === 0 ? -z : z, y];
    else if (s < 4) [u, v] = [x, -z];
    else [u, v] = [s === 4 ? x : -x, y];
  }
  return [u / scale, v / scale];
}

// The box around a box that's been turned, lined up with the walls again. A bit tighter when it's at an angle, or you'd
// bump into thin air at its corners.
export function turned(b, { x, y, z }, turn) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const [mx, mz, w, d] = [(b[0] + b[3]) / 2, (b[2] + b[5]) / 2, (b[3] - b[0]) / 2, (b[5] - b[2]) / 2];
  const tight = 1 - 0.18 * Math.abs(2 * c * s);
  const [cx, cz] = [x + mx * c + mz * s, z - mx * s + mz * c];
  const [hw, hd] = [(w * Math.abs(c) + d * Math.abs(s)) * tight, (w * Math.abs(s) + d * Math.abs(c)) * tight];
  return [cx - hw, y + b[1], cz - hd, cx + hw, y + b[4], cz + hd];
}
// First thing a ray meets among boxes b = [x0,y0,z0,x1,y1,z1]: { t, i, side } or null.
export function rayBoxes(boxes, o, d, far = Infinity) {
  let best = null;
  let max = far;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    let near = -Infinity;
    let out = Infinity;
    let axis = 0;
    let miss = false;
    for (let a = 0; a < 3; a++) {
      if (Math.abs(d[a]) < 1e-9) {
        if (o[a] < b[a] || o[a] > b[a + 3]) {
          miss = true;
          break;
        }
        continue;
      }
      let t0 = (b[a] - o[a]) / d[a];
      let t1 = (b[a + 3] - o[a]) / d[a];
      if (t0 > t1) [t0, t1] = [t1, t0];
      if (t0 > near) {
        near = t0;
        axis = a;
      }
      if (t1 < out) out = t1;
    }
    if (miss || near > out || near < 1e-6 || near >= max) continue;
    max = near;
    best = { t: near, i, side: axis * 2 + (d[axis] > 0 ? 1 : 0) };
  }
  return best;
}

export const canSee = (map, a, b) => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const len = Math.hypot(...d) || 1;
  return !rayBoxes(map.solid, a, d.map((v) => v / len), len - 0.12);
};

export const roomAt = (map, x, z) => map.rooms.find((r) => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1) ?? null;

// ---------------------------------------------------------------- moving around

const overlaps = (b, x, z, r) => {
  const dx = x - Math.max(b[0], Math.min(b[3], x));
  const dz = z - Math.max(b[2], Math.min(b[5], z));
  return dx * dx + dz * dz < r * r;
};

// Is there room for somebody this tall to be here?
export const fits = (map, x, y, z, tall, r = RADIUS) => y + tall <= map.height && !map.solid.some((b) => b[1] < y + tall - 0.02 && b[4] > y + STEP && overlaps(b, x, z, r));

export function groundAt(map, x, y, z, r = RADIUS) {
  let g = 0;
  for (const b of map.solid) if (b[4] > g && b[4] <= y + STEP && overlaps(b, x, z, r * 0.6)) g = b[4];
  return g;
}

function pushOut(map, p, tall, R) {
  for (let k = 0; k < 4; k++) {
    let moved = false;
    for (const b of map.solid) {
      if (b[1] >= p.y + tall - 0.02 || b[4] <= p.y + STEP) continue;
      const cx = Math.max(b[0], Math.min(b[3], p.x));
      const cz = Math.max(b[2], Math.min(b[5], p.z));
      const dx = p.x - cx;
      const dz = p.z - cz;
      const dist = Math.hypot(dx, dz);
      if (dist >= R - 1e-6) continue;
      moved = true;
      if (dist > 1e-6) {
        p.x = cx + (dx / dist) * R;
        p.z = cz + (dz / dist) * R;
      } else {
        // Inside it: out by the nearest side.
        const ways = [p.x - b[0], b[3] - p.x, p.z - b[2], b[5] - p.z];
        const w = ways.indexOf(Math.min(...ways));
        if (w === 0) p.x = b[0] - R;
        else if (w === 1) p.x = b[3] + R;
        else if (w === 2) p.z = b[2] - R;
        else p.z = b[5] + R;
      }
    }
    if (!moved) return true;
  }
  return fits(map, p.x, p.y, p.z, tall, R - 0.02);
}

const PULL = 14; // gravity
export const JUMP = 5.5; // how fast everybody takes off, in meters per second. That's about a meter high
// How fast somebody has to take off to get this many meters high
export const takeoff = (high) => Math.sqrt(2 * PULL * high);

// One moment of walking. p: { x, y, z, vy }, changed in place. vx, vz: meters per second. tall, r: how big I am. up: how fast
// I take off when I jump.
export function walk(map, p, vx, vz, dt, { tall = TALL, r = RADIUS, jump = false, up = JUMP } = {}) {
  const [W, D] = map.size;
  let left = Math.min(dt, 0.25);
  while (left > 0) {
    const s = Math.min(left, 0.03); // small steps, so nobody runs through a wall
    left -= s;
    const was = [p.x, p.z];
    p.x += vx * s;
    p.z += vz * s;
    if (!pushOut(map, p, tall, r)) {
      // Wedged in a gap that's a bit too tight (dropped between two chairs): squeeze through it.
      const wedged = !fits(map, was[0], p.y, was[1], tall, r - 0.02);
      [p.x, p.z] = [was[0] + vx * s, was[1] + vz * s];
      if (!wedged || !pushOut(map, p, tall, r * 0.64)) [p.x, p.z] = was;
    }
    p.x = Math.max(r, Math.min(W - r, p.x));
    p.z = Math.max(r, Math.min(D - r, p.z));
    const ground = groundAt(map, p.x, p.y, p.z, r);
    if (jump && p.y <= ground + 0.02) {
      p.vy = up;
      jump = false;
    }
    p.vy = (p.vy ?? 0) - PULL * s;
    let y = p.y + p.vy * s;
    if (p.vy > 0) {
      // Bump your head
      for (const b of map.solid) {
        if (b[1] >= p.y + tall - 0.05 && y + tall > b[1] && overlaps(b, p.x, p.z, r * 0.8)) {
          y = Math.min(y, b[1] - tall);
          p.vy = 0;
        }
      }
      y = Math.min(y, map.height - tall);
    }
    if (y <= ground) {
      // Up a small step: quickly, not all at once.
      y = p.y < ground ? Math.min(ground, p.y + 3 * s) : ground;
      p.vy = 0;
    }
    p.y = y;
  }
  return p;
}

// Nearest flat side to press against (a wall, a cupboard…): { x, z, yaw } or null. highs: where it has to touch, from the feet up.
export function wallNear(map, p, reach = 1.1, highs = [0.12, 0.5, 0.8]) {
  let best = null;
  for (let i = 0; i < 4; i++) {
    const d = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ][i];
    // Both the chest and the feet have to touch the same flat thing.
    const hits = highs.map((h) => rayBoxes(map.solid, [p.x, p.y + h * SMALL, p.z], [d[0], 0, d[1]], reach));
    if (hits.some((h) => !h)) continue;
    const t = Math.min(...hits.map((h) => h.t));
    if (Math.max(...hits.map((h) => h.t)) - t > 0.05) continue;
    if (!best || t < best.t) best = { t, x: p.x + d[0] * (t - OFF_WALL), z: p.z + d[1] * (t - OFF_WALL), yaw: Math.atan2(d[0], d[1]) };
  }
  return best;
}
// Somebody pressed against a wall: is it still right behind them at height y, head to toe? (Up in the chimney the wall is
// further back, and they'd be inside the bricks.) And is that spot free? (From the top of a cupboard they'd slide down into it.)
export const wallBehind = (map, p, y) =>
  [0.12, 0.45, 0.8].every((h) => {
    const at = [p.x, y + h * SMALL, p.z];
    return rayBoxes(map.solid, at, [Math.sin(p.yaw), 0, Math.cos(p.yaw)], OFF_WALL * 2) && !map.solid.some((b) => at.every((v, i) => v > b[i] && v < b[i + 3]));
  });
// yaw 0 looks toward -z, like the 3D engine's cameras.
export const ahead = (yaw) => [-Math.sin(yaw), -Math.cos(yaw)];

// Where the painting camera stands: in front if there's room to stand back, or else the most open side.
// Returns { yaw, room }: which way it looks, and how many meters are free.
export function openSide(map, p, pitch, far) {
  const [ax, az] = ahead(p.yaw);
  const out = p.pose === 'wall' ? 0.1 : 0;
  let best = null;
  for (let k = 0; k < 16; k++) {
    const off = ((k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI) / 8;
    if (p.pose === 'wall' && Math.abs(off) > 1.2) break; // never from inside the wall
    const yaw = p.yaw + Math.PI + off;
    const [fx, fz] = ahead(yaw);
    const hit = rayBoxes(map.solid, [p.x + ax * out, p.y + MIDDLE, p.z + az * out], [-fx * Math.cos(pitch), -Math.sin(pitch), -fz * Math.cos(pitch)], far + 0.2);
    const room = hit ? hit.t : far + 0.2;
    if (!best || room > best.room + 0.3) best = { yaw, room };
  }
  return best;
}
