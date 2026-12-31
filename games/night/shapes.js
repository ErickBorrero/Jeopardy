// Test scene, not the game: soft shapes. Rows of numbers become curves, and every surface knows how long its fur is and which way it lies.
import * as THREE from 'three';

export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => ((x = Math.min(1, Math.max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x));
export const spread = (a) => (Math.sin(a) + a / (Math.PI / 2)) / 2;
// A soft curve through rows of numbers
export const along = (rows, v) => {
  const f = v * (rows.length - 1);
  const i = Math.min(Math.floor(f), rows.length - 2);
  const t = f - i;
  const [a, b, c, d] = [rows[Math.max(0, i - 1)], rows[i], rows[i + 1], rows[Math.min(rows.length - 1, i + 2)]];
  return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t));
};
export const ring = (pts, u) => {
  const n = pts.length;
  const f = u * n;
  const i = Math.floor(f);
  const t = f - i;
  const [a, b, c, d] = [-1, 0, 1, 2].map((k) => pts[(i + k + n) % n]);
  return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t));
};

// f(u, v) gives [x, y, z, [u, v] on the sheet, how long the fur is]. comb: which way the fur lies, along the rows or against them.
export function sheet(cols, rows, f, comb = 1) {
  const [p, t, fur, ix] = [[], [], [], []];
  for (let r = 0; r <= rows; r++)
    for (let c = 0; c <= cols; c++) {
      const [x, y, z, q, l = 0] = f(c / cols, r / rows);
      p.push(x, y, z);
      t.push(...q);
      fur.push(l);
    }
  const at = (r, c) => { const i = (r * (cols + 1) + c) * 3; return new THREE.Vector3(p[i], p[i + 1], p[i + 2]); };
  const [lie, strand] = [[], []];
  // How far it is around and along, in meters: that's where the hairs grow.
  const mid = Math.round(rows / 2);
  let girth = 0;
  for (let c = 0; c < cols; c++) girth += at(mid, c).distanceTo(at(mid, c + 1));
  let far = 0;
  for (let r = 0; r <= rows; r++) {
    if (r) far += at(r, cols >> 1).distanceTo(at(r - 1, cols >> 1));
    for (let c = 0; c <= cols; c++) {
      const d = at(Math.min(rows, r + 1), c).sub(at(Math.max(0, r - 1), c)).normalize().multiplyScalar(comb);
      lie.push(d.x, d.y, d.z);
      strand.push((c / cols) * girth, far);
    }
  }
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c;
      const b = a + cols + 1;
      ix.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
  g.setAttribute('fur', new THREE.Float32BufferAttribute(fur, 1));
  g.setAttribute('lie', new THREE.Float32BufferAttribute(lie, 3));
  g.setAttribute('strand', new THREE.Float32BufferAttribute(strand, 2));
  g.setIndex(ix);
  return g;
}
export const flip = (g) => {
  const m = g.clone().scale(-1, 1, 1);
  const l = m.attributes.lie;
  for (let i = 0; i < l.count; i++) l.setX(i, -l.getX(i));
  const ix = m.index.array;
  for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
  return m;
};
export const turnOver = (g) => {
  const ix = g.index.array;
  for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
  return g;
};
// One soft surface: corners in the same place share their direction, also where two pieces meet.
export function soften(g) {
  g.computeVertexNormals();
  const [p, n] = [g.attributes.position, g.attributes.normal];
  const sum = new Map();
  // (One number for a spot, up to 16 meters away from the middle. That's a lot faster than text.)
  const at = (v) => Math.round(v * 2000) + 32768;
  const key = (i) => (at(p.getX(i)) * 65536 + at(p.getY(i))) * 65536 + at(p.getZ(i));
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const k = key(i);
    if (!sum.has(k)) sum.set(k, new THREE.Vector3());
    sum.get(k).add(v.fromBufferAttribute(n, i));
  }
  for (let i = 0; i < p.count; i++) {
    v.copy(sum.get(key(i)));
    if (v.lengthSq() > 1e-6) n.setXYZ(i, ...v.normalize().toArray());
  }
  return g;
}
// A soft surface through scattered corners [x, y, z]: gives z anywhere (radial basis functions)
export function through(points, c = 14) {
  const n = points.length;
  const k = (ax, ay, bx, by) => Math.sqrt((ax - bx) ** 2 + (ay - by) ** 2 + c * c);
  const m = points.map(([x, y, z], i) => [...points.map(([a, b], j) => k(x, y, a, b) + (i === j ? -4 : 0)), z]);
  for (let i = 0; i < n; i++) {
    let best = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(m[r][i]) > Math.abs(m[best][i])) best = r;
    [m[i], m[best]] = [m[best], m[i]];
    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const q = m[r][i] / m[i][i];
      if (q) for (let j = i; j <= n; j++) m[r][j] -= q * m[i][j];
    }
  }
  const w = m.map((row, i) => row[n] / row[i]);
  return (x, y) => points.reduce((s, [a, b], i) => s + w[i] * k(x, y, a, b), 0);
}

