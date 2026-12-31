// The trees, rocks and plants of the forest. What stands in the light's way is in light.js: these are built around that.
// Their surfaces are pictures (public/night/forest-….webp, cut by art/night-forest.py). Leaves and needles are drawn here.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { soften } from './shapes.js';
import { load } from './skin.js';
import { drawn } from './look.js';

const V = (...p) => new THREE.Vector3(...p);
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => ((x = Math.min(1, Math.max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x));

// ---- surfaces: a picture with cracks, and moss where cover says so
let mossMap;
export function covered(map, { color = '#ffffff', bump = 5, rough = 0.95, scale = 1.5 } = {}) {
  mossMap ??= load('/night/forest-moss.webp', true);
  const m = new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: bump, roughness: rough, color });
  m.onBeforeCompile = (q) => {
    q.uniforms.moss = { value: mossMap };
    q.vertexShader = `attribute vec2 cover; varying vec2 vCover;\n${q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCover = cover;')}`;
    q.fragmentShader = `uniform sampler2D moss; varying vec2 vCover;\n${q.fragmentShader.replace('#include <map_fragment>', `
      vec3 wood = texture2D(map, vMapUv).rgb;
      vec3 soft = texture2D(moss, vMapUv * ${scale.toFixed(2)}).rgb;
      float where = smoothstep(0.35, 0.65, vCover.x + (dot(soft, vec3(0.4)) - 0.35) * 0.5 - (dot(wood, vec3(0.33)) - 0.3) * 0.5);
      diffuseColor.rgb = mix(diffuseColor.rgb * wood, soft * vec3(0.8, 0.95, 0.6), where) * vCover.y;`)}`;
  };
  m.customProgramCacheKey = () => `covered${scale}`;
  return m;
}
function finish(p, t, c, ix) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
  g.setAttribute('cover', new THREE.Float32BufferAttribute(c, 2));
  g.setIndex(ix);
  return g;
}
export function grid(cols, rows, f) {
  const [p, t, c, ix] = [[], [], [], []];
  for (let r = 0; r <= rows; r++)
    for (let k = 0; k <= cols; k++) {
      const [x, y, z, u, v, moss = 0, dark = 1] = f(k / cols, r / rows);
      p.push(x, y, z);
      t.push(u, v);
      c.push(moss, dark);
    }
  for (let r = 0; r < rows; r++)
    for (let k = 0; k < cols; k++) {
      const a = r * (cols + 1) + k;
      const b = a + cols + 1;
      ix.push(a, b, a + 1, b, b + 1, a + 1);
    }
  return finish(p, t, c, ix);
}
// A root or a branch
export function limb(points, thick, { n = 10, m = 14, moss = () => 0 } = {}) {
  const line = new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : V(...p))));
  const long = line.getLength();
  let x = null;
  const frames = Array.from({ length: m + 1 }, (_, i) => {
    const d = line.getTangentAt(i / m);
    x = (x ? x.clone().addScaledVector(d, -x.dot(d)) : (Math.abs(d.y) < 0.9 ? V(0, 1, 0) : V(0, 0, 1)).cross(d)).normalize();
    return [line.getPointAt(i / m), x, d.clone().cross(x)];
  });
  const at = (v) => { const f = v * (thick.length - 1); const i = Math.min(Math.floor(f), thick.length - 2); return lerp(thick[i], thick[i + 1], f - i); };
  const around = Math.max(1, Math.round((thick[0] * 6.28) / 0.45));
  return grid(n, m, (u, v) => {
    const [p, a, b] = frames[Math.round(v * m)];
    const t = -u * Math.PI * 2;
    const r = at(v) * (1 + 0.1 * Math.sin(t * 3 + v * 7) + 0.05 * Math.sin(t * 5 - v * 11));
    const o = a.clone().multiplyScalar(Math.cos(t) * r).addScaledVector(b, Math.sin(t) * r);
    return [p.x + o.x, p.y + o.y, p.z + o.z, u * around, (v * long) / 0.9, moss(v, o.y / r), 1];
  });
}
export const roots = (count, rnd, r, from, high, thick) => {
  const turns = Array.from({ length: count }, (_, i) => (i / count) * Math.PI * 2 + rnd() * 0.45);
  return [turns, turns.map((t, i) => {
    const far = r * (0.9 + rnd() * 0.3);
    const p = (d, y, w = 0) => [Math.cos(t + w) * d, y, Math.sin(t + w) * d];
    const w = (rnd() - 0.5) * 0.5;
    return limb([p(from * 0.6, high), p(from * 1.3, high * 0.65, 0.03), p(lerp(from, far, 0.55), high * 0.35, w * 0.6), p(far * 0.85, 0.02, w), p(far * 1.05, -0.05, w * 0.7)], [thick, thick * 0.9, thick * 0.62, thick * 0.4, thick * 0.1], { moss: (v, up) => smooth(0.25, 0.9, up + 0.25 * Math.sin(v * 17 + i * 2)) * 0.9 });
  })];
};

// ---- leaves and needles, drawn once
export const oakTwig = (rnd) => drawn(512, 512, (g) => {
  const leaf = (x, y, turn, long, tone) => {
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    const w = long * 0.3;
    const side = (s) => [[0.1, 0.25], [0.24, 0.62], [0.33, 0.36], [0.48, 1], [0.58, 0.5], [0.72, 0.86], [0.82, 0.42], [0.92, 0.42], [1, 0]].map(([t, k]) => [k * w * s, -t * long]);
    const path = new Path2D();
    path.moveTo(0, 0);
    const go = (pts, from) => {
      let last = from;
      pts.forEach((p) => {
        path.quadraticCurveTo(last[0], last[1], (last[0] + p[0]) / 2, (last[1] + p[1]) / 2);
        last = p;
      });
      path.lineTo(last[0], last[1]);
    };
    go(side(1), [0, 0]);
    go(side(-1).reverse(), [0, -long]);
    path.closePath();
    const fill = g.createLinearGradient(-w, 0, w, -long);
    [[0, -7, 0], [0.5, 0, 0], [1, 8, -14]].forEach(([t, l, h]) => fill.addColorStop(t, `hsl(${tone[0] + h} ${tone[1]}% ${tone[2] + l}%)`));
    g.fillStyle = fill;
    g.fill(path);
    g.strokeStyle = `hsl(${tone[0] - 20} ${tone[1]}% ${tone[2] + 18}% / 0.75)`;
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(0, long * 0.08);
    g.lineTo(0, -long * 0.94);
    [0.2, 0.42, 0.64].forEach((t) => [1, -1].forEach((s) => (g.moveTo(0, -t * long), g.lineTo(s * w * 0.62, -(t + 0.13) * long))));
    g.stroke();
    g.restore();
  };
  g.strokeStyle = '#4b3a2a';
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(256, 505);
  g.quadraticCurveTo(236, 340, 262, 190);
  g.stroke();
  for (let i = 0; i < 17; i++) {
    const t = i / 16;
    leaf(250 + Math.sin(t * 3) * 8, 470 - t * 290, (i % 2 ? 1 : -1) * (1.35 - t * 1.1) + (rnd() - 0.5) * 0.4, 150 + rnd() * 45 - t * 12, [150 - rnd() * 40, 24 + rnd() * 12, 22 + rnd() * 10]);
  }
});
// A pine's branch from above: twigs to both sides, all full of needles
export const pineBough = (rnd) => drawn(512, 1024, (g) => {
  g.lineCap = 'round';
  const needles = (x, y, a, long, from) => {
    const n = Math.round(long / 1.5);
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const [px, py] = [x + Math.cos(a) * long * t, y + Math.sin(a) * long * t];
      for (const s of [1, -1]) {
        const b = a + s * (0.35 + rnd() * 0.6);
        const l = (24 + rnd() * 16) * (1 - t * 0.35);
        g.strokeStyle = `hsl(${132 + rnd() * 34} ${22 + rnd() * 20}% ${8 + rnd() * 15 + t * 10 + from * 4}%)`;
        g.lineWidth = 1.7 + rnd() * 1.3;
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(px + Math.cos(b) * l, py + Math.sin(b) * l);
        g.stroke();
      }
    }
  };
  for (let i = 0; i < 24; i++) {
    const t = i / 23;
    const y = 985 - t * 900;
    const s = i % 2 ? 1 : -1;
    const long = 225 * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.62)) * (0.85 + rnd() * 0.25) * (1 - 0.72 * t * t);
    needles(256, y, -Math.PI / 2 + s * (1.02 - t * 0.35), long, t);
  }
  needles(256, 1000, -Math.PI / 2, 930, 0.5);
  g.strokeStyle = '#3b2c20';
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(256, 1024);
  g.lineTo(256, 330);
  g.stroke();
});
export const fernFrond = (rnd) => drawn(256, 512, (g) => {
  g.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    const y = 470 - t * 455;
    const l = 112 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.84)) + 5;
    for (const s of [1, -1]) {
      g.fillStyle = `hsl(${88 + rnd() * 22} ${34 + rnd() * 10}% ${20 + t * 13 + rnd() * 6}%)`;
      g.beginPath();
      g.moveTo(128, y + 9);
      g.quadraticCurveTo(128 + s * l * 0.6, y - 12, 128 + s * l, y - 16 - l * 0.18);
      g.quadraticCurveTo(128 + s * l * 0.55, y + 16, 128, y + 9);
      g.fill();
    }
  }
  g.strokeStyle = '#6b7a35';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(128, 512);
  g.lineTo(128, 20);
  g.stroke();
});
// What's flat like a leaf: the light falls on it as if the whole plant were one soft ball, from both sides, and it moves in the wind.
const time = { value: 0 };
export const wind = (t) => (time.value = t);
export function leafy(map, { sway = 0.03, ball = true, color = '#ffffff', cut = 0.42 } = {}) {
  const m = new THREE.MeshStandardMaterial({ map, color, alphaTest: cut, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.95, envMapIntensity: 0.6 });
  m.onBeforeCompile = (q) => {
    q.uniforms.time = time;
    q.vertexShader = `${ball ? 'attribute vec3 ball;' : ''} uniform float time;\n${q.vertexShader
      .replace('#include <defaultnormal_vertex>', ball ? 'vec3 transformedNormal = normalMatrix * ball;' : '#include <defaultnormal_vertex>')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float w = instanceMatrix[3].x * 3.0 + instanceMatrix[3].z * 2.0;
        transformed.x += sin(time * 1.3 + w) * ${sway.toFixed(3)} * position.y;
        transformed.z += sin(time * 1.9 + w * 1.7) * ${sway.toFixed(3)} * position.y;`)}`;
    // Far away the leaves in the picture melt together: without this the trees would get thinner there.
    if (map) q.fragmentShader = q.fragmentShader.replace('#include <alphatest_fragment>', `vec2 px = vMapUv * vec2(${map.image.width}.0, ${map.image.height}.0);
      diffuseColor.a = min(1.0, diffuseColor.a * (1.0 + 0.45 * max(0.0, 0.5 * log2(max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px))))))); \n#include <alphatest_fragment>`);
    q.fragmentShader = q.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  m.customProgramCacheKey = () => `leafy${sway}${ball}${map?.image.width}x${map?.image.height}`;
  return m;
}
// list: [matrix, normal, color]
export function many(geo, mat, list, ball = true) {
  const g = ball ? geo.clone() : geo;
  const m = new THREE.InstancedMesh(g, mat, list.length);
  const n = new Float32Array(list.length * 3);
  list.forEach(([o, d, c], i) => {
    m.setMatrixAt(i, o);
    if (d) n.set([d.x, d.y, d.z], i * 3);
    if (c) m.setColorAt(i, c);
  });
  if (ball) g.setAttribute('ball', new THREE.InstancedBufferAttribute(n, 3));
  m.computeBoundingSphere();
  return m;
}
const o = new THREE.Object3D();
const basis = new THREE.Matrix4();
const bent = (cols, rows, w, h, f) => {
  const g = new THREE.PlaneGeometry(1, 1, cols, rows).translate(0, 0.5, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * w, p.getY(i) * h, f(p.getX(i), p.getY(i)));
  g.computeVertexNormals();
  return g;
};

// ---- the oak: { wood: shapes, tufts: [matrix, normal, color] }, standing at x, z
export function oak({ r, rnd, x: X, z: Z }) {
  const bend = (y) => [Math.sin(y * 2.6) * 0.13, Math.cos(y * 2) * 0.07 - 0.07];
  const rings = [[0, 0.36], [0.16, 0.31], [0.45, 0.255], [0.75, 0.27], [1.05, 0.225], [1.4, 0.2], [2.05, 0.11]];
  const wide = (y) => {
    const i = Math.min(rings.findIndex(([, ], k) => k === rings.length - 1 || rings[k + 1][0] >= y), rings.length - 2);
    return lerp(rings[i][1], rings[i + 1][1], smooth(rings[i][0], rings[i + 1][0], y));
  };
  const [turns, wood] = roots(8, rnd, r, 0.3, 0.16, 0.115);
  wood.push(grid(56, 50, (u, v) => {
    const a = u * Math.PI * 2;
    const y = v * 2.05 - 0.03;
    const foot = turns.reduce((s, t) => s + Math.max(0, Math.cos(a - t)) ** 14, 0);
    const twist = a + y * 0.9;
    let k = wide(Math.max(0, y)) * (1 + 0.055 * Math.sin(twist * 5) + 0.035 * Math.sin(twist * 8 + 2) + 0.02 * Math.sin(twist * 13 + y * 5)) + 0.17 * foot * Math.exp(-Math.max(0, y) / 0.13);
    const away = Math.atan2(Math.sin(a - Math.PI / 2 + 0.25), Math.cos(a - Math.PI / 2 + 0.25));
    const hole = Math.hypot(away / 0.4, (y - 0.72) / 0.2);
    k += 0.045 * Math.exp(-(((hole - 1.15) / 0.28) ** 2)) - 0.17 * smooth(1, 0.55, hole);
    const [dx, dz] = bend(y);
    const moss = smooth(0.15, 0.75, 0.33 * Math.sin(a + 0.4) + 0.5 * Math.exp(-y / 0.35) + 0.3 * Math.sin(a * 3 + y * 6) * Math.sin(y * 5));
    return [dx + Math.cos(a) * k, y, dz + Math.sin(a) * k, u * 3, y / 0.72, moss, lerp(0.05, 1, smooth(0.65, 1.05, hole))];
  }));
  const tufts = [];
  [[0, 2.5, 0, 0.8], [0.62, 2, 0.32, 0.56], [-0.6, 2.1, -0.24, 0.62], [0.16, 2.05, -0.68, 0.56], [-0.28, 1.85, 0.64, 0.52]].forEach(([x, y, z, s], i) => {
    const mid = V(x * r, y, z * r);
    const R = r * s;
    const [bx, bz] = bend(1.1);
    const knee = V(mid.x * 0.5, y - R * 0.85, mid.z * 0.5);
    wood.push(limb([V(bx, 1.02 + i * 0.12, bz), knee, V(mid.x, y - R * 0.2, mid.z), V(mid.x * 1.1, y + R * 0.4, mid.z * 1.1)], [0.105, 0.075, 0.045, 0.012], { n: 8, moss: (v, up) => smooth(0.3, 1, up) * (1 - v) * 0.8 }));
    for (let k = 0; k < 4; k++) {
      const a = k * 1.57 + i;
      const start = knee.clone().lerp(mid, 0.45 + 0.12 * k);
      const tip = V(mid.x + Math.cos(a) * R * 0.95, y + (k % 3) * 0.12 * R - 0.05, mid.z + Math.sin(a) * R * 0.95);
      wood.push(limb([start, start.clone().lerp(tip, 0.5).add(V(0, 0.07, 0)), tip], [0.034, 0.022, 0.006], { n: 5, m: 5 }));
    }
    const count = Math.round(430 * s);
    for (let k = 0; k < count; k++) {
      const up = 1 - ((k + 0.5) / count) * 1.72;
      const a = k * 2.39996 + i;
      const flat = Math.sqrt(Math.max(0, 1 - up * up));
      const d = V(Math.cos(a) * flat, up, Math.sin(a) * flat);
      const far = (0.6 + 0.46 * Math.sqrt(rnd())) * (0.9 + 0.14 * Math.sin(d.x * 5 + i * 2) * Math.cos(d.z * 5 + d.y * 4));
      o.position.set(X + mid.x + d.x * R * far, mid.y + d.y * R * 0.74 * far, Z + mid.z + d.z * R * far);
      const out = d.clone().add(V((rnd() - 0.5) * 0.9, (rnd() - 0.5) * 0.7 - 0.12, (rnd() - 0.5) * 0.9)).normalize();
      const face = d.clone().add(V(0, 0.5, 0)).addScaledVector(out, -out.dot(d));
      const q = face.addScaledVector(out, -out.dot(face)).normalize();
      o.quaternion.setFromRotationMatrix(basis.makeBasis(out.clone().cross(q).normalize(), out, q));
      o.scale.setScalar(0.23 + rnd() * 0.1);
      o.updateMatrix();
      const n = d.clone().multiplyScalar(0.8).add(V((rnd() - 0.5) * 0.5, 0.35, (rnd() - 0.5) * 0.5)).normalize();
      tufts.push([o.matrix.clone(), n, new THREE.Color().setHSL(0.36 + rnd() * 0.06, 0.2, 1).multiplyScalar(lerp(0.3, 1.15, smooth(0.62, 1, far)) * (0.85 + rnd() * 0.3))]);
    }
  });
  wood.forEach((g) => g.translate(X, 0, Z));
  return { wood, tufts };
}
export const oakCard = () => bent(1, 2, 1, 1, (x, y) => -0.35 * (x * x + (y - 0.3) ** 2)).translate(0, -0.08, 0);

// ---- a pine: { wood, tufts }
export function pine({ r, tall, low, rnd, x: X = 0, z: Z = 0, far = false }) {
  const [tufts, wood] = [[], []];
  const t = far ? 0.15 : 0.055 + r * 0.1;
  if (!far) {
    const [turns, all] = roots(6, rnd, r * 0.8, t * 1.5, 0.13, t * 0.62);
    wood.push(...all, grid(18, 22, (u, v) => {
      const a = u * Math.PI * 2;
      const y = v * tall * 0.93 - 0.03;
      const foot = turns.reduce((s, q) => s + Math.max(0, Math.cos(a - q)) ** 10, 0);
      const k = t * (1 - v * 0.9) * (1 + 0.07 * Math.sin(a * 5 + y * 2)) + t * 0.6 * Math.exp(-Math.max(0, y) / 0.1) * (0.35 + 0.65 * foot);
      return [Math.cos(a) * k, y, Math.sin(a) * k, u * 2, y / 0.8, 0.5 * Math.exp(-y / 0.3) + 0.12, 1];
    }));
  }
  const rows = far ? 13 : Math.round(13 + tall * 3.6);
  for (let i = 0; i < rows; i++) {
    const k = i / (rows - 1);
    const y = low + (tall - low) * (k ** 0.92) * 0.94 + 0.12;
    const long = r * (1 - k * 0.9) * (i % 2 ? 0.9 : 1.08);
    const n = Math.max(3, Math.round((far ? 8 : 10) * (1 - k * 0.5)));
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2 + i * 1.3 + (rnd() - 0.5) * 0.35;
      // Low branches hang, the top ones reach up.
      const drop = lerp(-0.42, 0.55, k ** 1.6) + (rnd() - 0.5) * 0.16;
      const d = V(Math.cos(a) * Math.cos(drop), Math.sin(drop), Math.sin(a) * Math.cos(drop));
      const side = V(-Math.sin(a), 0, Math.cos(a));
      const up = side.clone().cross(d).normalize();
      if (up.y < 0) { up.negate(); side.negate(); }
      side.applyAxisAngle(d, (rnd() - 0.5) * 0.7);
      up.copy(d).cross(side).multiplyScalar(-1);
      const l = long * (0.9 + rnd() * 0.22);
      o.position.set(X, y + (rnd() - 0.5) * 0.06, Z);
      o.quaternion.setFromRotationMatrix(basis.makeBasis(side.clone(), d, side.clone().cross(d)));
      o.scale.set(Math.max(0.2, l * (far ? 1.05 : 0.82)), l, l);
      o.updateMatrix();
      const nrm = V(d.x * 0.75, 0.75, d.z * 0.75).normalize();
      tufts.push([o.matrix.clone(), nrm, new THREE.Color().setHSL(0.47 + rnd() * 0.05, 0.16, 1).multiplyScalar((0.72 + rnd() * 0.45) * lerp(0.85, 1.15, k))]);
    }
  }
  wood.forEach((g) => g.translate(X, 0, Z));
  return { wood, tufts };
}
export const pineCard = (rows = 4) => bent(2, rows, 1, 1, (x, y) => -0.16 * y * y + 0.16 * x * x);
// Far away trees, each in one piece: [shape of the branches, shape of the trunk]
export function farPine(rnd) {
  const { tufts } = pine({ r: 1.5, tall: 7, low: 1.5, rnd, far: true });
  const card = pineCard(2);
  const all = tufts.map(([m, n]) => {
    const g = card.clone().applyMatrix4(m);
    const b = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < b.length; i += 3) b.set([n.x, n.y, n.z], i);
    g.setAttribute('ball', new THREE.BufferAttribute(b, 3));
    return g;
  });
  return [mergeGeometries(all), new THREE.CylinderGeometry(0.02, 0.2, 6.2, 7).translate(0, 3.1, 0)];
}

// ---- rocks: cut by flat planes, with soft edges. top: how much moss grows on it
export function rock(r, h, rnd, { detail = 5, cuts = 15, top = 1, soft = 0.09 } = {}) {
  const planes = Array.from({ length: cuts }, (_, i) => {
    const y = 1 - ((i + 0.5) / cuts) * 1.35;
    const a = i * 2.39996 + rnd() * 0.7;
    const f = Math.sqrt(1 - Math.min(1, y * y));
    return [V(Math.cos(a) * f, y, Math.sin(a) * f), 0.78 + rnd() * 0.24];
  });
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position;
  const [t, c, d] = [[], [], V()];
  const at = [];
  for (let i = 0; i < p.count; i++) {
    d.fromBufferAttribute(p, i).normalize();
    // The nearest plane, blended with its neighbors so the edge between them is round
    let sum = 0;
    planes.forEach(([n, far]) => { const q = n.dot(d); if (q > 0.05) sum += Math.exp(-(far / q) / soft); });
    const k = Math.min(1.25, -soft * Math.log(sum || 1e-6)) * (1 + 0.012 * Math.sin(d.x * 17 + d.y * 13) * Math.sin(d.z * 15));
    const [x, y, z] = [d.x * k * r, (d.y * k * 0.5 + 0.42) * h * 1.12, d.z * k * r];
    p.setXYZ(i, x, Math.max(-0.05, y), z);
    at.push(d.y);
  }
  g.deleteAttribute('uv');
  soften(g);
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    // Seen from the side it faces most
    const [nx, ny, nz] = [n.getX(i), n.getY(i), n.getZ(i)].map(Math.abs);
    const [u, v] = ny > 0.75 ? [x, z] : nx > nz ? [z, y] : [x, y];
    t.push(u / 0.95, v / 0.95);
    c.push(top * smooth(0.3, 0.85, n.getY(i) + 0.22 * Math.sin(x * 9 / r) * Math.cos(z * 7 / r)) * smooth(-0.2, 0.35, at[i]), lerp(0.55, 1, smooth(0, h * 0.3, y)));
  }
  // The three corners of a triangle look the same way, or the picture tears
  for (let i = 0; i < p.count; i += 3) {
    const m = V(n.getX(i) + n.getX(i + 1) + n.getX(i + 2), n.getY(i) + n.getY(i + 1) + n.getY(i + 2), n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2)).normalize();
    for (let k = i; k < i + 3; k++) {
      const [x, y, z] = [p.getX(k), p.getY(k), p.getZ(k)];
      const [u, v] = Math.abs(m.y) > 0.7 ? [x, z] : Math.abs(m.x) > Math.abs(m.z) ? [z, y] : [x, y];
      t[k * 2] = u / 0.95;
      t[k * 2 + 1] = v / 0.95;
    }
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
  g.setAttribute('cover', new THREE.Float32BufferAttribute(c, 2));
  return g;
}

// ---- the stump: { wood, rings, shelves }
export function stump({ r, tall, rnd }) {
  const [turns, wood] = roots(7, rnd, r * 1.1, r * 0.85, tall * 0.42, r * 0.24);
  const edge = (a) => 1 + 0.045 * Math.sin(a * 5 + 1) + 0.03 * Math.sin(a * 9);
  wood.push(grid(48, 14, (u, v) => {
    const a = u * Math.PI * 2;
    const foot = turns.reduce((s, t) => s + Math.max(0, Math.cos(a - t)) ** 10, 0);
    const k = r * (0.8 + 0.12 * (1 - v)) * edge(a) + 0.12 * foot * Math.exp((-v * tall) / 0.12);
    return [Math.cos(a) * k, v * tall - 0.02, Math.sin(a) * k, u * 4, (v * tall) / 0.72, smooth(0.2, 0.9, 0.7 * Math.exp((-v * tall) / 0.15) + 0.4 * Math.sin(a * 2 + 1)), 1];
  }));
  const rings = grid(48, 4, (u, v) => {
    const a = -u * Math.PI * 2;
    const k = r * 0.8 * edge(a) * v;
    return [Math.cos(a) * k, tall - 0.02 + 0.025 * (1 - v ** 4) - 0.004, Math.sin(a) * k, 0.5 + Math.cos(a) * v * 0.49, 0.5 + Math.sin(a) * v * 0.49];
  });
  const shelves = [[0, 0.82, 0.15], [0.4, 0.6, 0.19], [-0.3, 0.42, 0.15], [0.55, 0.3, 0.13]].map(([t, y, s]) => new THREE.SphereGeometry(s, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.32, 1).translate(Math.cos(0.9 + t) * r * 0.88, y * tall, Math.sin(0.9 + t) * r * 0.88));
  return { wood, rings, shelves };
}
// ---- mushrooms: { stems, caps, gills }
export function mushrooms(all, rnd) {
  const out = { stems: [], caps: [], gills: [] };
  const lathe = (rows, n, lean) => {
    const g = new THREE.LatheGeometry(new THREE.SplineCurve(rows.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(18), n);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + lean * p.getY(i) ** 2);
    g.computeVertexNormals();
    return g;
  };
  all.forEach(([x, z, s, y]) => {
    const lean = (rnd() - 0.5) * 0.25;
    out.stems.push(lathe([[s * 0.5, -0.03], [s * 0.44, y * 0.15], [s * 0.31, y * 0.55], [s * 0.3, y * 0.9], [s * 0.36, y * 1.1]], 20, lean).translate(x, 0, z));
    out.gills.push(lathe([[s * 0.3, y + s * 0.2], [s * 0.7, y + s * 0.1], [s * 1.1, y - s * 0.01]].reverse(), 32, lean).translate(x, 0, z));
    out.caps.push(lathe([[s * 1.1, y - s * 0.02], [s * 1.17, y + s * 0.07], [s * 1.02, y + s * 0.28], [s * 0.72, y + s * 0.5], [s * 0.36, y + s * 0.66], [0.001, y + s * 0.72]], 32, lean).translate(x, 0, z));
  });
  return out;
}
export const capMap = (rnd) => drawn(512, 256, (g, w, h) => {
  const f = g.createLinearGradient(0, h, 0, 0);
  [['#7a1c1a', 0], ['#a52a24', 0.35], ['#8d211f', 1]].forEach(([c, t]) => f.addColorStop(t, c));
  g.fillStyle = f;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(${rnd() < 0.5 ? '60,8,8' : '210,80,60'},0.06)`;
    g.fillRect(rnd() * w, rnd() * h, 2, 20 + rnd() * 40);
  }
  for (let i = 0; i < 44; i++) {
    const [x, y, r] = [((i * 0.618) % 1) * w, h * (0.04 + 0.9 * ((i * 0.37) % 1)), 6 + rnd() * 9];
    const wide = 0.8 + 0.7 * (1 - y / h);
    for (const dx of [0, -w, w]) {
      g.fillStyle = 'rgba(60,10,8,0.5)';
      g.beginPath();
      g.ellipse(x + dx, y + 3, r * wide * 1.08, r * 1.08, rnd(), 0, 7);
      g.fill();
      g.fillStyle = '#e9ddc4';
      g.beginPath();
      g.ellipse(x + dx, y, r * wide, r, 0, 0, 7);
      g.fill();
    }
  }
});

// ---- plants
export function grassTuft(rnd, { blades = 9, wide = 0.012, tall = 0.2, spread = 0.07 } = {}) {
  return mergeGeometries(Array.from({ length: blades }, () => {
    const g = new THREE.PlaneGeometry(1, 1, 1, 3).translate(0, 0.5, 0);
    const p = g.attributes.position;
    const [a, d, h, lean] = [rnd() * 6.28, Math.sqrt(rnd()) * spread, tall * (0.55 + rnd() * 0.65), 0.04 + rnd() * 0.07];
    for (let i = 0; i < p.count; i++) {
      const k = p.getY(i);
      p.setXYZ(i, p.getX(i) * wide * (1 - k * 0.94), k * h, k * k * lean * (h / 0.2));
    }
    return g.rotateY(a).translate(Math.sin(a) * d, 0, Math.cos(a) * d);
  }));
}
export function fern(rnd) {
  const n = 8;
  const all = Array.from({ length: n }, (_, i) => {
    const l = 0.36 + rnd() * 0.12;
    const g = new THREE.PlaneGeometry(1, 1, 2, 5).translate(0, 0.5, 0);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const [x, y] = [p.getX(k), p.getY(k)];
      p.setXYZ(k, x * 0.17, Math.sin(y * 2.3) * 0.21 - Math.abs(x) * 0.03, y * l * 0.85);
    }
    return g.rotateY((i / n) * 6.28 + rnd() * 0.4);
  });
  return mergeGeometries(all);
}
export function reed(rnd) {
  const heads = [0, 1, 2].map((i) => new THREE.CapsuleGeometry(0.018, 0.09, 3, 8).translate((i - 1) * 0.06, 0.62 - i * 0.07, (i % 2) * 0.05));
  return [grassTuft(rnd, { blades: 18, wide: 0.02, tall: 0.6, spread: 0.09 }), mergeGeometries([...heads, ...[0, 1, 2].map((i) => new THREE.CylinderGeometry(0.005, 0.006, 0.66 - i * 0.07, 5).translate((i - 1) * 0.06, 0.33 - i * 0.035, (i % 2) * 0.05))].map((g) => { const f = g.index ? g.toNonIndexed() : g; return f; }))];
}
// One thing of the litter picture (4 x 2 of them), a little curled. cell: 0 to 7
export function flat(cell, w, h, curl = 0.12, seg = 2) {
  const g = new THREE.PlaneGeometry(w, h, seg, seg).rotateX(-Math.PI / 2);
  const [p, u] = [g.attributes.position, g.attributes.uv];
  for (let i = 0; i < p.count; i++) {
    p.setY(i, curl * (((p.getX(i) / w) * 2) ** 2) * w * 0.5);
    u.setXY(i, (u.getX(i) + (cell % 4)) / 4, (u.getY(i) + (cell < 4 ? 1 : 0)) / 2);
  }
  g.computeVertexNormals();
  return g;
}
