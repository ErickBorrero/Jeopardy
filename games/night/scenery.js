// The trees, rocks, plants and ground of the forest, built from pictures. art/night-forest.py cuts those into one sheet,
// and forest.json says where everything is in it. What stands in the light's way is in light.js: these are built around that.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import AT from './forest.json';
import { paint, wobbly } from './look.js';
import { tube } from './creature.js';

const V = (...p) => new THREE.Vector3(...p);

// The pictures were made in even daylight. These bring them together under the moon.
const TINT = { branch: [0.62, 0.72, 0.56], grass: [0.6, 0.7, 0.42], tall: [0.66, 0.68, 0.42], fern: [0.62, 0.74, 0.42], curl: [0.7, 0.9, 0.55], bush: [0.9, 1.1, 0.7], reeds: [0.8, 0.85, 0.55], pad: [0.7, 0.85, 0.6], water: [0.75, 0.72, 0.5], pine: [1.5, 1.35, 1.2], oak: [1.05, 0.84, 0.68], trunk: [1.35, 1.25, 1.1], stump: [1.7, 1.5, 1.3], leaves: [1.5, 1.9, 1.5], rings: [1, 0.9, 0.75], way: [0.95, 0.92, 0.85] };

// The pictures, each as its own surface. They're plain brown until the sheet is there.
export class Pictures {
  // light: how much brighter the trees are. From far above they'd be black on the ground.
  constructor(grain, light = 1) {
    Object.assign(this, { grain, light, waiting: [], made: {}, img: new Image() });
    this.img.onload = () => {
      this.ready = true;
      this.waiting.splice(0).forEach((f) => f());
    };
    this.img.src = '/night/forest-sheet.webp';
  }
  when(f) {
    if (this.ready) f();
    else this.waiting.push(f);
  }
  // One picture out of the sheet, on its own canvas
  cut(name) {
    const [x, y, w, h] = AT[name];
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d').drawImage(this.img, x, y, w, h, 0, 0, w, h);
    return c;
  }
  get(name, more = {}, key = name) {
    if (this.made[key]) return this.made[key];
    const m = (this.made[key] = wobbly(new THREE.MeshLambertMaterial({ map: paint(1, 1, (g) => ((g.fillStyle = '#2c2a20'), g.fillRect(0, 0, 1, 1))), ...more }), this.grain));
    if (TINT[name]) m.color.multiply(new THREE.Color().setRGB(...TINT[name]));
    if (['branch', 'leaves'].includes(name) || name.startsWith('bunch')) m.color.multiplyScalar(this.light);
    if (name === 'leaves') m.emissive.set('#0b120a'); // or it's black from below
    this.when(() => {
      m.map.dispose();
      m.map = paint(AT[name][2], AT[name][3], (g) => g.drawImage(this.cut(name), 0, 0));
    });
    return m;
  }
  // For what's flat like a leaf: it's cut out, and the light falls on it from above.
  card(name) {
    return this.get(name, { alphaTest: 0.5 });
  }
  solid(name) {
    return this.get(name, { flatShading: true }, `${name} solid`);
  }
  dispose() {
    this.waiting = [];
    this.img.onload = null;
  }
}

// ---- shapes. Every one has corners of its own, so they can be put together.
const loose = (g) => (g.index ? g.toNonIndexed() : g);
const grid = (cols, rows, f) => {
  const [p, u] = [[], []];
  const put = (c, r) => {
    const [x, y, z, s, t] = f(c, r);
    p.push(x, y, z);
    u.push(s, t);
  };
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]].forEach(([a, b]) => put(c + a, r + b));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  g.computeVertexNormals();
  return g;
};
// Something round, from the ground up. rings: [radius, height, how high in the picture]. The picture goes around half of it,
// and its mirror image around the rest. rough: how uneven it is. bend: where the middle is at a height.
export const round = (rings, n, { rnd = () => 0.5, rough = 0, bend = () => [0, 0], turns = 2 } = {}) => {
  const off = rings.map(() => Array.from({ length: n }, () => 1 + (rnd() - 0.5) * rough));
  return grid(n, rings.length - 1, (c, r) => {
    const [R, y, v] = rings[r];
    const a = -(c / n) * Math.PI * 2;
    const k = R * off[r][c % n];
    const [dx, dz] = bend(y);
    return [dx + Math.cos(a) * k, y * (1 + (off[r][c % n] - 1) * 0.4), dz + Math.sin(a) * k, (c / n) * turns, v];
  });
};
// A repeating surface on any shape, seen from the side each face looks at most. size: how many meters it is wide.
export const wrap = (geo, size) => {
  const g = loose(geo);
  const p = g.attributes.position;
  const u = [];
  const [a, b, c, n] = [V(), V(), V(), V()];
  for (let i = 0; i < p.count; i += 3) {
    [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, i + k));
    n.subVectors(b, a).cross(c.clone().sub(a));
    const [x, y, z] = [n.x, n.y, n.z].map(Math.abs);
    [a, b, c].forEach((v) => u.push(...(y >= x && y >= z ? [v.x, v.z] : x > z ? [v.z, v.y] : [v.x, v.y]).map((k) => k / size)));
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  g.computeVertexNormals();
  return g;
};
// Lit from above on both sides, like the ground it stands on
const skyward = (g) => {
  const back = g.clone();
  const [p, u] = [back.attributes.position, back.attributes.uv];
  for (let i = 0; i < p.count; i += 3)
    [p, u].forEach((q) => {
      const keep = Array.from({ length: q.itemSize }, (_, k) => q.getComponent(i, k));
      for (let k = 0; k < q.itemSize; k++) {
        q.setComponent(i, k, q.getComponent(i + 1, k));
        q.setComponent(i + 1, k, keep[k]);
      }
    });
  const all = mergeGeometries([g, back]);
  const n = all.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return all;
};
// A plant: n pictures of it that stand through each other
export const plant = (w, h, n = 2) => skyward(mergeGeometries(Array.from({ length: n }, (_, i) => loose(new THREE.PlaneGeometry(w, h).translate(0, h / 2 - 0.01, 0).rotateY((i / n) * Math.PI)))));
// Something that lies on the ground
export const lying = (w, h) => {
  const g = loose(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2));
  return g;
};
const wood = (points, thick, n = 5) => {
  const g = loose(tube(points, thick, n));
  const u = g.attributes.uv;
  for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 2, u.getY(i) * 2);
  g.computeVertexNormals();
  return g;
};
const roots = (n, rnd, r, from, high, thick) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.5;
    const far = r * (0.85 + rnd() * 0.3);
    const p = (d, y, t = 0) => [Math.cos(a + t) * d, y, Math.sin(a + t) * d];
    return wood([p(from * 0.4, high), p(from * 1.15, high * 0.6), p(far * 0.62, high * 0.36, 0.12), p(far, -0.03, 0.02)], [thick, thick * 1.05, thick * 0.7, thick * 0.25], 6);
  });

// One storey of a pine: branches that stick out like a star, with needles hanging off their ends
const skirt = (R, top, rim, n, turn, bent = true) => {
  const rings = bent ? [[0.22, 1, 1], [0.66, 0.5, 0.5], [1, 0, 0]] : [[0.1, 1, 1], [1, 0, 0]];
  return grid(n * 2, rings.length - 1, (c, r) => {
    const [f, y, v] = rings[rings.length - 1 - r];
    const tip = c % 2 === 0;
    const a = -(c / (n * 2)) * Math.PI * 2 + turn;
    const k = R * f * (tip ? 1 : 1 - 0.24 * f);
    return [Math.cos(a) * k, rim + (top - rim) * y + (tip ? 0.05 : -0.05) * R * f, Math.sin(a) * k, c * (bent ? 0.22 : 0.4), v];
  });
};
// r: how far its lowest branches reach. low: how high those hang. Few: for the ones far away.
export function pine({ r, tall, low, rnd, few = false }) {
  const n = few ? 4 : 6;
  const storeys = Array.from({ length: n }, (_, i) => {
    const k = i / n;
    const rim = low + (tall - low) * k * 0.95;
    return skirt(r * (1 - k * 0.85), Math.min(tall, rim + (tall - low) * (few ? 0.34 : 0.2) + 0.04), rim, few ? 5 : 7, rnd() * 6, !few);
  });
  const t = few ? 0.17 : 0.06 + r * 0.1;
  const trunk = round([[t * 1.5, -0.02, 0], [t, low * 0.5 + 0.1, 0.5], [t * 0.35, tall * 0.85, 3]], 6, { turns: 2 });
  return { branch: [skyward(mergeGeometries(storeys))], 'pine solid': few ? [trunk] : [trunk, ...roots(6, rnd, r * 0.75, t * 1.6, 0.16, t * 0.7)] };
}
// r: how far its roots reach
export function oak({ r, rnd }) {
  const bend = (y) => [Math.sin(y * 2.6) * 0.13, Math.cos(y * 2) * 0.07 - 0.07];
  const trunk = round([[0.42, -0.02, 0], [0.31, 0.16, 0.12], [0.26, 0.45, 0.4], [0.28, 0.75, 0.68], [0.22, 1.05, 1], [0.2, 1.4, 1.4], [0.13, 2, 2]], 8, { rnd, rough: 0.12, bend });
  const out = { 'trunk solid': [trunk], 'oak solid': roots(8, rnd, r * 1.02, 0.3, 0.26, 0.12), 'leaves solid': [] };
  [[0, 2.5, 0, 0.8], [0.62, 2, 0.32, 0.56], [-0.6, 2.1, -0.24, 0.62], [0.16, 2.05, -0.68, 0.56], [-0.28, 1.85, 0.64, 0.52]].forEach(([x, y, z, s], i) => {
    const mid = V(x * r, y, z * r);
    const R = r * s;
    const [bx, bz] = bend(1.1);
    out['oak solid'].push(wood([[bx, 1 + i * 0.12, bz], [mid.x * 0.55, y - R * 0.75, mid.z * 0.55], [mid.x * 1.15, y - R * 0.1, mid.z * 1.15]], [0.11, 0.08, 0.03]));
    out['leaves solid'].push(wrap(new THREE.IcosahedronGeometry(R * 0.7, 1).scale(1, 0.8, 1), 0.9).translate(mid.x, mid.y, mid.z));
    for (let k = 0; k < 13; k++) {
      // Spread evenly over the ball, all but its underside
      const up = 1 - (k / 12) * 1.5;
      const a = k * 2.4 + i;
      const d = V(Math.cos(a) * Math.sqrt(1 - up * up), up, Math.sin(a) * Math.sqrt(1 - up * up));
      const w = R * (1.05 + rnd() * 0.3);
      const card = loose(new THREE.PlaneGeometry(w, w * 0.72)).rotateZ((rnd() - 0.5) * 0.6);
      card.applyMatrix4(new THREE.Matrix4().lookAt(d, V(0, 0, 0), Math.abs(up) > 0.95 ? V(1, 0, 0) : V(0, 1, 0)));
      card.translate(mid.x + d.x * R * 0.86, mid.y + d.y * R * 0.72, mid.z + d.z * R * 0.86);
      (out[`bunch${(k + i) % 4}`] ??= []).push(skyward(card));
    }
  });
  return out;
}
const stone = (r, h, rnd, rough = 0.22, n = 9) => round([[r * 0.95, -0.02, 0], [r, h * 0.32, 0.36], [r * 0.82, h * 0.74, 0.72], [r * 0.42, h * 0.97, 0.94], [0.001, h, 1]], n, { rnd, rough });
export function boulder({ r, tall, rnd }) {
  const a = rnd() * 6;
  return { 'boulder solid': [stone(r, tall * 1.08, rnd)], 'rock solid': [stone(r * 0.36, tall * 0.42, rnd, 0.3, 7).translate(Math.cos(a) * r * 0.98, 0, Math.sin(a) * r * 0.98)] };
}
export function stump({ r, tall, rnd }) {
  const top = r * 0.8;
  const side = round([[r * 0.98, -0.02, 0], [r * 0.84, tall * 0.35, 0.4], [top, tall, 1]], 10, { turns: 4 });
  const cap = loose(new THREE.CircleGeometry(top, 10).rotateX(-Math.PI / 2).translate(0, tall, 0));
  const a = rnd() * 6;
  const shelves = [[0, 0.8, 0.15], [0.35, 0.58, 0.19], [-0.25, 0.42, 0.15], [0.5, 0.3, 0.13]].map(([t, y, s]) =>
    loose(new THREE.CylinderGeometry(s, s * 0.7, 0.045, 7)).translate(Math.cos(a + t) * r * 0.85, y * tall, Math.sin(a + t) * r * 0.85)
  );
  return { 'stump solid': [side, ...roots(7, rnd, r * 1.2, r * 0.7, tall * 0.5, r * 0.26)], 'rings solid': [cap], 'shelf solid': shelves };
}
// all: [x, z, how wide the hat is, how high it starts]
export function mushrooms({ all, rnd }) {
  const out = { 'stem solid': [], 'cap solid': [], 'gills solid': [] };
  all.forEach(([x, z, s, y]) => {
    out['stem solid'].push(round([[s * 0.44, -0.02, 0], [s * 0.42, y * 0.25, 0.25], [s * 0.3, y * 0.65, 0.6], [s * 0.33, y * 1.05, 1]], 7, { rnd, rough: 0.12 }).translate(x, 0, z));
    out['cap solid'].push(round([[s * 1.12, y, 0], [s * 1.05, y + s * 0.18, 0.2], [s * 0.72, y + s * 0.46, 0.62], [s * 0.32, y + s * 0.66, 0.9], [0.001, y + s * 0.74, 1]], 10, { rnd, rough: 0.06 }).translate(x, 0, z));
    out['gills solid'].push(round([[s * 0.3, y + s * 0.12, 1], [s * 1.12, y, 0]], 10, { turns: 4 }).translate(x, 0, z));
  });
  return out;
}
// A rock of the pond's edge, with moss on top
export const rim = (r, rnd) => stone(r, r * 1.05, rnd, 0.2, 7);
// A stone of the trail. Its sides wear the edge of the picture.
export function step() {
  const g = loose(new THREE.CylinderGeometry(0.25, 0.3, 0.12, 8));
  const [p, u, n] = [g.attributes.position, g.attributes.uv, g.attributes.normal];
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(n.getY(i)) > 0.9) continue;
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const k = p.getY(i) > 0 ? 0.49 : 0.42;
    u.setXY(i, 0.5 + Math.cos(a) * k, 0.5 - Math.sin(a) * k);
  }
  return g;
}

// The ground from above: leaves and needles, moss here and there, and the trails worn into it.
// size: [wide, deep] in meters. trails: their curves, and soft: spots with moss, [x, z, r], all in meters.
export function ground(pictures, size, trails, soft, rnd) {
  const k = 2048 / size[0];
  return paint(2048, Math.round(size[1] * k), (g, w, h) => {
    const pattern = (name, meters, turn = 0) => {
      const c = pictures.cut(name);
      const p = g.createPattern(c, 'repeat');
      p.setTransform(new DOMMatrix().rotate(turn).scale((meters * k) / c.width));
      return p;
    };
    const layer = (draw, fill, more) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const q = c.getContext('2d');
      draw(q);
      q.globalCompositeOperation = 'source-in';
      q.fillStyle = fill;
      q.fillRect(0, 0, w, h);
      more?.(q);
      g.drawImage(c, 0, 0);
    };
    const dab = (q, x, y, r) => {
      q.beginPath();
      q.arc(x, y, r, 0, 7);
      q.fill();
    };
    g.imageSmoothingEnabled = false;
    g.fillStyle = pattern('floor', 2.6);
    g.fillRect(0, 0, w, h);
    // The same picture again, turned, in large patches: so nobody sees that it repeats
    layer((q) => {
      for (let i = 0; i < 26; i++) {
        const [x, y] = [rnd() * w, rnd() * h];
        for (let j = 0; j < 14; j++) dab(q, x + (rnd() - 0.5) * 3.4 * k, y + (rnd() - 0.5) * 2.6 * k, (0.25 + rnd() * 0.5) * k);
      }
    }, pattern('floor', 3.1, 137));
    layer((q) => {
      soft.forEach(([x, y, r]) => {
        for (let j = 0; j < 26; j++) {
          const [a, d] = [rnd() * 7, Math.sqrt(rnd()) * r];
          dab(q, (x + Math.cos(a) * d) * k, (y + Math.sin(a) * d) * k, (0.05 + rnd() * 0.16) * k);
        }
      });
    }, pattern('moss', 1.1), (q) => {
      q.globalCompositeOperation = 'source-atop';
      q.fillStyle = 'rgba(28,34,16,0.5)';
      q.fillRect(0, 0, w, h);
    });
    layer((q) => {
      q.lineCap = 'round';
      q.lineWidth = 0.62 * k;
      trails.forEach(([a, c, b]) => {
        q.beginPath();
        q.moveTo(a[0] * k, a[1] * k);
        q.quadraticCurveTo(c[0] * k, c[1] * k, b[0] * k, b[1] * k);
        q.stroke();
        const n = Math.hypot(a[0] - b[0], a[1] - b[1]) * 9;
        for (let i = 0; i <= n; i++) {
          const t = i / n;
          const at = (m) => ((1 - t) ** 2 * a[m] + 2 * t * (1 - t) * c[m] + t * t * b[m] + (rnd() - 0.5) * 0.66) * k;
          dab(q, at(0), at(1), (0.05 + rnd() * 0.13) * k);
        }
      });
    }, pattern('dirt', 1.7), (q) => {
      q.globalCompositeOperation = 'source-atop';
      q.fillStyle = 'rgba(52,36,24,0.5)';
      q.fillRect(0, 0, w, h);
    });
  });
}
