// What a camera really gets to see, for the checks of the reveal. It goes by the exact shape of everything there is, leaves
// and curtains too. (The camera itself goes by boxes, which is quicker.)
import { boxAround, swing } from '../shared/hideseek/parts.js';

// Is this point inside something you can see?
export const holds = (p, x, y, z) => {
  if (p.tilt) [x, y, z] = swing(p, [x, y, z], true); // where it was before the part was tilted
  if (p.b) {
    if (!(x > p.b[0] && x < p.b[3] && y > p.b[1] && y < p.b[4] && z > p.b[2] && z < p.b[5])) return false;
    if (p.k === 'box') return true;
    // Under the slopes of a roof
    const [at, from, to] = p.along === 'x' ? [z, p.b[2], p.b[5]] : [x, p.b[0], p.b[3]];
    return Math.abs((2 * (at - from)) / (to - from) - 1) + (y - p.b[1]) / (p.b[4] - p.b[1]) < 1;
  }
  const d = p.sides === 4 && p.k === 'cyl' ? Math.max(Math.abs(x - p.x), Math.abs(z - p.z)) : Math.hypot(x - p.x, z - p.z);
  if (p.k === 'cyl') return y > p.y && y < p.y + p.h && d < p.r + ((p.r2 - p.r) * (y - p.y)) / p.h;
  return Math.hypot(d, (y - p.y) / p.sy) < p.r;
};
// What's around a spot: nearby(parts)(x, z). So a check of thousands of spots doesn't go through everything there is every
// time.
const cells = new WeakMap();
export function nearby(parts) {
  if (!cells.has(parts)) {
    const square = new Map();
    parts.forEach((p) => {
      const [x0, , z0, x1, , z1] = boxAround(p).map(Math.floor);
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) square.set(`${x} ${z}`, [...(square.get(`${x} ${z}`) ?? []), p]);
    });
    const list = Array.from({ length: 60 }, (_, x) => Array.from({ length: 60 }, (__, z) => square.get(`${x} ${z}`) ?? []));
    cells.set(parts, (x, z) => list[Math.floor(x)]?.[Math.floor(z)] ?? []);
  }
  return cells.get(parts);
}

// Is this point inside something you can see, like a curtain?
export const inside = (map, x, y, z) => nearby(map.parts)(x, z).some((p) => holds(p, x, y, z));

// Somebody at a, their middle that high up, and that wide. Returns view => how many of five spots on them are in sight: the
// middle, a bit to the left and the right, higher and lower.
export function inSight(map, a, middle, wide) {
  // Prop Hunt's loose things, each turned its own way
  const loose = (map.loose ?? []).filter((t) => Math.hypot(t.x - a.x, t.z - a.z) < 6.5).map((t) => ({ ...t, parts: map.kinds[t.kind].parts, c: Math.cos(t.turn), s: Math.sin(t.turn) }));
  const taken = (x, y, z) =>
    inside(map, x, y, z) ||
    loose.some((t) => {
      const [dx, dz] = [x - t.x, z - t.z];
      return Math.hypot(dx, dz) < 1.5 && t.parts.some((p) => holds(p, dx * t.c - dz * t.s, y - t.y, dx * t.s + dz * t.c));
    });
  return (v) =>
    [[0, 0], [-wide / 4, 0], [wide / 4, 0], [0, middle / 2], [0, -middle / 2]].filter(([aside, high]) => {
      const to = [a.x + Math.cos(v.yaw) * aside - v.x, a.y + middle + high - v.y, a.z - Math.sin(v.yaw) * aside - v.z];
      const far = Math.hypot(...to);
      for (let d = 0.02; d < far - 0.06; d += 0.025) if (taken(v.x + (to[0] * d) / far, v.y + (to[1] * d) / far, v.z + (to[2] * d) / far)) return false;
      return true;
    }).length;
}
