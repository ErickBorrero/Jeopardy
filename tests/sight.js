// What a camera really gets to see, for the checks of the reveal. It goes by the exact shape of everything there is, leaves
// and curtains too. (The camera itself goes by boxes, which is quicker.)

const holds = (p, x, y, z) => {
  if (p.k === 'box') return x > p.b[0] && x < p.b[3] && y > p.b[1] && y < p.b[4] && z > p.b[2] && z < p.b[5];
  const d = Math.hypot(x - p.x, z - p.z);
  if (p.k === 'cyl') return y > p.y && y < p.y + p.h && d < p.r + ((p.r2 - p.r) * (y - p.y)) / p.h;
  return Math.hypot(d, (y - p.y) / p.sy) < p.r;
};
const round = (p) => (p.k === 'box' ? [(p.b[0] + p.b[3]) / 2, (p.b[2] + p.b[5]) / 2, Math.hypot(p.b[3] - p.b[0], p.b[5] - p.b[2]) / 2] : [p.x, p.z, Math.max(p.r, p.r2 ?? 0)]);

// Is this point inside something you can see, like a curtain?
export const inside = (map, x, y, z) => map.parts.some((p) => holds(p, x, y, z));

// Somebody at a, their middle that high up, and that wide. Returns view => how many of five spots on them are in sight: the
// middle, a bit to the left and the right, higher and lower.
export function inSight(map, a, middle, wide) {
  const close = (x, z, r) => Math.hypot(x - a.x, z - a.z) < 5 + r;
  const parts = map.parts.filter((p) => close(...round(p)));
  // Prop Hunt's loose things, each turned its own way
  const loose = (map.loose ?? []).filter((t) => close(t.x, t.z, 1.5)).map((t) => ({ ...t, parts: map.kinds[t.kind].parts, c: Math.cos(t.turn), s: Math.sin(t.turn) }));
  const taken = (x, y, z) =>
    parts.some((p) => holds(p, x, y, z)) ||
    loose.some((t) => {
      const [dx, dz] = [x - t.x, z - t.z];
      return t.parts.some((p) => holds(p, dx * t.c - dz * t.s, y - t.y, dx * t.s + dz * t.c));
    });
  return (v) =>
    [[0, 0], [-wide / 4, 0], [wide / 4, 0], [0, middle / 2], [0, -middle / 2]].filter(([aside, high]) => {
      const to = [a.x + Math.cos(v.yaw) * aside - v.x, a.y + middle + high - v.y, a.z - Math.sin(v.yaw) * aside - v.z];
      const far = Math.hypot(...to);
      for (let d = 0.02; d < far - 0.06; d += 0.025) if (taken(v.x + (to[0] * d) / far, v.y + (to[1] * d) / far, v.z + (to[2] * d) / far)) return false;
      return true;
    }).length;
}
