// The shapes a place is made of (builder() in map.js makes them), for whatever has to know where they are without a 3D
// engine.
//   { k: 'box', b: [x0, y0, z0, x1, y1, z1], looks: [one for each of its six sides] }
//   { k: 'roof', b, along, looks }  a box that comes together in a ridge at the top. along: the way the ridge goes
//   { k: 'cyl', x, y, z, r, r2, h, sides, look, cap }  y: its underside. cap: the look of its two ends, if that's another one
//   { k: 'ball', x, y, z, r, sy, look }  y: its middle
// tilt: [axis, angle] for one that's turned around its middle. axis: 0 is x, 1 is y, 2 is z.

export const middleOf = (p) => (p.b ? [0, 1, 2].map((i) => (p.b[i] + p.b[i + 3]) / 2) : [p.x, p.k === 'ball' ? p.y : p.y + p.h / 2, p.z]);
// Does it go round, seen from above?
export const isRound = (p) => p.k === 'ball' || (p.k === 'cyl' && !p.tilt && p.sides !== 4);

// Where a point of a part ends up when it's tilted. back: the other way around, from where it is to where it was.
export function swing(p, at, back = false) {
  if (!p.tilt) return at;
  const mid = middleOf(p);
  const [axis, angle] = p.tilt;
  const [i, j] = [(axis + 1) % 3, (axis + 2) % 3];
  const [c, s] = [Math.cos(angle), back ? -Math.sin(angle) : Math.sin(angle)];
  const [a, b] = [at[i] - mid[i], at[j] - mid[j]];
  const out = [...at];
  out[i] = mid[i] + a * c - b * s;
  out[j] = mid[j] + a * s + b * c;
  return out;
}
// The box around a box of a tilted part.
function around(p, b) {
  const corners = Array.from({ length: 8 }, (_, k) => swing(p, [b[k & 1 ? 3 : 0], b[k & 2 ? 4 : 1], b[k & 4 ? 5 : 2]]));
  return [Math.min, Math.max].flatMap((most) => [0, 1, 2].map((i) => most(...corners.map((c) => c[i]))));
}

// The box around something you can see.
export function boxAround(p) {
  let { b } = p;
  if (!b) {
    const r = p.k === 'ball' ? p.r : Math.max(p.r, p.r2);
    const [low, high] = p.k === 'ball' ? [p.y - p.r * p.sy, p.y + p.r * p.sy] : [p.y, p.y + p.h];
    b = [p.x - r, low, p.z - r, p.x + r, high, p.z + r];
  }
  return p.tilt ? around(p, b) : b;
}

// What you can't look through: boxes, like map.solid. Whatever isn't square counts as the ones that fit inside it.
export function blocksOf(p) {
  const slices = (n, make) => Array.from({ length: n }, (_, i) => make((i + 0.5) / n, i / n, 1 / n));
  let blocks;
  if (p.k === 'box') blocks = [p.b];
  else if (p.k === 'roof') {
    const [x0, y0, z0, x1, y1, z1] = p.b;
    blocks = slices(4, (mid, at, step) => {
      const [dx, dz] = p.along === 'x' ? [0, ((z1 - z0) / 2) * mid] : [((x1 - x0) / 2) * mid, 0];
      return [x0 + dx, y0 + (y1 - y0) * at, z0 + dz, x1 - dx, y0 + (y1 - y0) * (at + step), z1 - dz];
    });
  } else {
    const block = (y, h, r) => [p.x - r, y, p.z - r, p.x + r, y + h, p.z + r];
    if (p.k === 'ball') blocks = [block(p.y - p.r * p.sy * 0.8, p.r * p.sy * 1.6, p.r * 0.8)];
    else blocks = slices(p.r === p.r2 ? 1 : 4, (mid, at, step) => block(p.y + p.h * at, p.h * step, (p.r + (p.r2 - p.r) * mid) * (p.sides === 4 ? 1 : 0.86)));
  }
  if (!p.tilt) return blocks;
  // In short pieces, or a slanted plank would count as a big square.
  const [i, j] = [(p.tilt[0] + 1) % 3, (p.tilt[0] + 2) % 3];
  const straight = Math.abs(Math.sin(p.tilt[1] * 2)) < 0.01;
  return blocks.flatMap((b) => {
    const [a, c] = [b[i + 3] - b[i], b[j + 3] - b[j]];
    const long = a > c ? i : j;
    const n = straight ? 1 : Math.min(12, Math.ceil(Math.max(a, c) / Math.max(0.05, Math.min(a, c))));
    return slices(n, (mid, at, step) => {
      const piece = [...b];
      piece[long] = b[long] + (b[long + 3] - b[long]) * at;
      piece[long + 3] = piece[long] + (b[long + 3] - b[long]) * step;
      return around(p, piece);
    });
  });
}

// The same part somewhere else on the floor.
export const shifted = (p, dx, dz) => (p.b ? { ...p, b: p.b.map((v, i) => v + [dx, 0, dz][i % 3]) } : { ...p, x: p.x + dx, z: p.z + dz });
