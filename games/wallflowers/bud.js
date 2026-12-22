// A Bud: the little plant bulb everyone plays as. A round body, two leaf paddles for arms, stubby
// feet and a two-leaf sprout. Its whole skin is one 256 x 256 picture, blank until somebody paints it.
import * as THREE from 'three';
import { SMALL } from './map.js';

export const SKIN = 256;
export const BLANK = [248, 244, 234];

// Where each part's skin is in the picture: [x, y, w, h] in pixels.
const PARTS = [
  { id: 'body', area: [0, 108, 256, 148] },
  { id: 'armL', area: [0, 54, 64, 54] },
  { id: 'armR', area: [64, 54, 64, 54] },
  { id: 'footL', area: [128, 54, 64, 54] },
  { id: 'footR', area: [192, 54, 64, 54] },
  { id: 'leafL', area: [0, 0, 128, 54] },
  { id: 'leafR', area: [128, 0, 128, 54] },
];

const ellipsoid = (rx, ry, rz, a = 16, b = 12) => new THREE.SphereGeometry(1, a, b).scale(rx, ry, rz);
function shapes() {
  const profile = [
    [0.001, 0.1],
    [0.1, 0.105],
    [0.19, 0.16],
    [0.245, 0.26],
    [0.255, 0.36],
    [0.23, 0.48],
    [0.19, 0.6],
    [0.15, 0.7],
    [0.09, 0.775],
    [0.04, 0.8],
    [0.001, 0.805],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const curve = new THREE.SplineCurve(profile).getPoints(22);
  curve.forEach((p) => (p.x = Math.max(0.0005, p.x)));
  return {
    body: new THREE.LatheGeometry(curve, 28), // the seam is at the back
    armL: ellipsoid(0.075, 0.2, 0.04).translate(0, -0.17, 0),
    armR: ellipsoid(0.075, 0.2, 0.04).translate(0, -0.17, 0),
    footL: ellipsoid(0.085, 0.075, 0.11).translate(0, 0.07, -0.02),
    footR: ellipsoid(0.085, 0.075, 0.11).translate(0, 0.07, -0.02),
    leafL: ellipsoid(0.05, 0.1, 0.018, 12, 8).translate(0, 0.09, 0),
    leafR: ellipsoid(0.05, 0.1, 0.018, 12, 8).translate(0, 0.09, 0),
  };
}

let kit = null;
// The shapes, plus where every pixel of the skin sits on the body (so the brush works in 3D and
// never shows a seam). Made once, shared by every Bud.
function getKit() {
  if (kit) return kit;
  const geos = shapes();
  const size = SKIN * SKIN;
  const pos = new Float32Array(size * 3);
  const nor = new Float32Array(size * 3);
  const part = new Int8Array(size).fill(-1);
  PARTS.forEach(({ id, area: [ax, ay, aw, ah] }, pi) => {
    const geo = geos[id];
    const { position, normal, uv } = geo.attributes;
    // Fit the part's own 0–1 picture into its area (a pixel in from the edge).
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (ax + 1 + uv.getX(i) * (aw - 2)) / SKIN, (ay + 1 + uv.getY(i) * (ah - 2)) / SKIN);
    const ix = geo.index;
    const P = [0, 1, 2].map(() => new THREE.Vector3());
    const Q = [0, 1, 2].map(() => new THREE.Vector3());
    const v = new THREE.Vector3();
    for (let t = 0; t < ix.count; t += 3) {
      const id3 = [0, 1, 2].map((k) => ix.getX(t + k));
      const uvs = id3.map((i) => [uv.getX(i) * SKIN - 0.5, uv.getY(i) * SKIN - 0.5]);
      id3.forEach((i, k) => {
        P[k].fromBufferAttribute(position, i);
        Q[k].fromBufferAttribute(normal, i);
      });
      const [[x0, y0], [x1, y1], [x2, y2]] = uvs;
      const den = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
      if (Math.abs(den) < 1e-9) continue;
      const E = 0.04;
      for (let y = Math.max(ay, Math.floor(Math.min(y0, y1, y2))); y <= Math.min(ay + ah - 1, Math.ceil(Math.max(y0, y1, y2))); y++)
        for (let x = Math.max(ax, Math.floor(Math.min(x0, x1, x2))); x <= Math.min(ax + aw - 1, Math.ceil(Math.max(x0, x1, x2))); x++) {
          const a = ((y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)) / den;
          const b = ((y2 - y0) * (x - x2) + (x0 - x2) * (y - y2)) / den;
          const c = 1 - a - b;
          if (a < -E || b < -E || c < -E) continue;
          const o = y * SKIN + x;
          part[o] = pi;
          v.set(0, 0, 0).addScaledVector(P[0], a).addScaledVector(P[1], b).addScaledVector(P[2], c).toArray(pos, o * 3);
          v.set(0, 0, 0).addScaledVector(Q[0], a).addScaledVector(Q[1], b).addScaledVector(Q[2], c).normalize().toArray(nor, o * 3);
        }
    }
    // Pixels just outside copy their nearest neighbor, so edges don't show the blank color.
    for (let pass = 0; pass < 2; pass++) {
      const add = [];
      for (let y = ay; y < ay + ah; y++)
        for (let x = ax; x < ax + aw; x++) {
          const o = y * SKIN + x;
          if (part[o] >= 0) continue;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const [nx, ny] = [x + dx, y + dy];
            if (nx < ax || ny < ay || nx >= ax + aw || ny >= ay + ah || part[ny * SKIN + nx] < 0) continue;
            add.push([o, ny * SKIN + nx]);
            break;
          }
        }
      add.forEach(([o, from]) => {
        part[o] = part[from];
        for (let k = 0; k < 3; k++) {
          pos[o * 3 + k] = pos[from * 3 + k];
          nor[o * 3 + k] = nor[from * 3 + k];
        }
      });
    }
  });
  kit = { geos, pos, nor, part };
  return kit;
}

// ---- sending a skin over Wi-Fi: a short list of colors, then runs of "this color, this many pixels"
export function packSkin(data) {
  let step = 1;
  for (;;) {
    const colors = new Map();
    const out = [];
    let last = -1;
    let run = 0;
    const q = (v) => Math.min(255, Math.round(v / step) * step);
    let ok = true;
    for (let i = 0; i < SKIN * SKIN; i++) {
      const key = (q(data[i * 4]) << 16) | (q(data[i * 4 + 1]) << 8) | q(data[i * 4 + 2]);
      let c = colors.get(key);
      if (c == null) {
        c = colors.size;
        if (c > 254) {
          ok = false;
          break;
        }
        colors.set(key, c);
      }
      if (c === last && run < 255) run++;
      else {
        if (run) out.push(last, run);
        last = c;
        run = 1;
      }
    }
    if (!ok) {
      // Too many different colors: round them off and try again.
      step = step === 1 ? 6 : step * 2;
      continue;
    }
    out.push(last, run);
    const head = [colors.size];
    colors.forEach((_, k) => head.push(k >> 16, (k >> 8) & 255, k & 255));
    const bytes = Uint8Array.from([...head, ...out]);
    let s = '';
    for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(s);
  }
}
export function unpackSkin(text, data) {
  let s;
  try {
    s = atob(text);
  } catch {
    return false;
  }
  const n = s.charCodeAt(0);
  let i = 1 + n * 3;
  let o = 0;
  while (i + 1 < s.length && o < SKIN * SKIN) {
    const c = s.charCodeAt(i) * 3 + 1;
    for (let run = s.charCodeAt(i + 1); run > 0 && o < SKIN * SKIN; run--, o++) {
      data[o * 4] = s.charCodeAt(c) || 0;
      data[o * 4 + 1] = s.charCodeAt(c + 1) || 0;
      data[o * 4 + 2] = s.charCodeAt(c + 2) || 0;
      data[o * 4 + 3] = 255;
    }
    i += 2;
  }
  return o === SKIN * SKIN;
}

// ---- poses. Each: the whole body's turn, squash and lift, then the arms, feet and sprout.
export const POSES = {
  stand: { name: 'Stand', icon: '🧍', arm: [0.35, 0], tall: 0.95 * SMALL },
  tuck: { name: 'Tuck', icon: '🥚', squash: [1.12, 0.62, 1.12], arm: [0.12, 0.5], tall: 0.56 * SMALL },
  wall: { name: 'On the wall', icon: '🖼️', squash: [1.1, 1, 0.24], arm: [1.0, 0], tall: 0.95 * SMALL, flat: true },
  rug: { name: 'On the floor', icon: '🛏️', squash: [1.1, 1, 0.24], arm: [1.0, 0], tall: 0.12 * SMALL, lie: true },
  tall: { name: 'Stretch', icon: '🌱', squash: [0.8, 1.2, 0.8], arm: [2.95, 0], tall: 1.3 * SMALL },
  star: { name: 'Star', icon: '⭐', squash: [1, 1, 0.8], arm: [1.75, 0], foot: 0.12, tall: 0.95 * SMALL },
};

const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();

export class Bud {
  constructor({ color = '#ffffff' } = {}) {
    const { geos } = getKit();
    this.color = color;
    this.image = { data: new Uint8Array(SKIN * SKIN * 4) };
    // Straight from memory to the graphics chip; the pixels count up from the bottom, like the skin map.
    this.tex = new THREE.DataTexture(this.image.data, SKIN, SKIN, THREE.RGBAFormat);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter;
    this.mat = new THREE.MeshLambertMaterial({ map: this.tex });
    this.dark = new THREE.MeshBasicMaterial({ color: '#2b2622' });
    this.group = new THREE.Group();
    this.shape = new THREE.Group();
    this.group.add(this.shape);
    this.parts = PARTS.map(({ id }) => {
      const m = new THREE.Mesh(geos[id], this.mat);
      m.receiveShadow = true;
      m.name = id;
      this.shape.add(m);
      return m;
    });
    const [, armL, armR, footL, footR, leafL, leafR] = this.parts;
    Object.assign(this, { armL, armR, footL, footR, leafL, leafR });
    // Eyes: two dots that close to thin lines when it holds still. They can't be painted over.
    this.eyes = [-1, 1].map((s) => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), this.dark);
      e.position.set(s * 0.075, 0.54, -0.208);
      this.shape.add(e);
      return e;
    });
    // A seeker's straw hat and spray bottle
    this.gear = new THREE.Group();
    const straw = new THREE.MeshLambertMaterial({ color: '#e9c46a' });
    const band = new THREE.MeshLambertMaterial({ color });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.025, 24), straw);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.15, 20), straw);
    const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.178, 0.05, 20), band);
    brim.position.y = 0.73;
    top.position.y = 0.81;
    ribbon.position.y = 0.765;
    this.bottle = new THREE.Group();
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.16, 12), band);
    const nozzle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.14), straw);
    nozzle.position.set(0, 0.11, -0.04);
    this.bottle.add(tank, nozzle);
    this.bottle.position.set(0.3, 0.42, -0.2);
    this.gear.add(brim, top, ribbon, this.bottle);
    this.shape.add(this.gear);
    // Soft shadow under the feet
    this.blob = new THREE.Mesh(new THREE.CircleGeometry(0.26, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.16, depthWrite: false }));
    this.blob.position.y = 0.015;
    this.group.add(this.blob);
    this.now = { ax: 0.35, ay: 0, sx: 1, sy: 1, sz: 1, eye: 1, foot: 0 };
    this.step = 0;
    this.setSeeker(false);
    this.fill(BLANK);
  }

  dispose() {
    this.group.removeFromParent();
    this.tex.dispose();
    this.mat.dispose();
    this.dark.dispose();
    this.eyes.forEach((e) => e.geometry.dispose());
    [...this.gear.children, ...this.bottle.children, this.blob].forEach((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
  }

  setSeeker(on) {
    this.seeker = on;
    this.group.scale.setScalar(on ? 1 : SMALL);
    this.gear.visible = on;
    this.leafL.visible = this.leafR.visible = !on;
  }

  // ---- paint
  fill([r, g, b], part = -1) {
    const { data } = this.image;
    const map = getKit().part;
    for (let i = 0; i < SKIN * SKIN; i++) {
      if (part >= 0 && map[i] !== part) continue;
      data[i * 4] = r;
      data[i * 4 + 1] = g;
      data[i * 4 + 2] = b;
      data[i * 4 + 3] = 255;
    }
    this.painted();
  }
  painted() {
    this.tex.needsUpdate = true;
    this.version = (this.version ?? 0) + 1;
  }
  // A round dab of paint of radius r (meters) at a spot on the skin. normal: which way that spot
  // faces, so painting the front of an arm doesn't come out the other side.
  dab(point, normal, r, [cr, cg, cb]) {
    const { pos, nor, part } = getKit();
    const { data } = this.image;
    this.group.updateMatrixWorld(true);
    const local = this.parts.map((m) => {
      const inv = m.matrixWorld.clone().invert();
      // How much each direction is stretched, so the dab stays round in a squashed pose.
      const s = new THREE.Vector3().setFromMatrixScale(m.matrixWorld);
      const p = point.clone().applyMatrix4(inv);
      const n = normal.clone().transformDirection(m.matrixWorld.clone().transpose()).normalize();
      return { p, n, s: [s.x * s.x, s.y * s.y, s.z * s.z] };
    });
    const r2 = r * r;
    let hit = false;
    for (let i = 0; i < SKIN * SKIN; i++) {
      const k = part[i];
      if (k < 0) continue;
      const { p, n, s } = local[k];
      const dx = pos[i * 3] - p.x;
      const dy = pos[i * 3 + 1] - p.y;
      const dz = pos[i * 3 + 2] - p.z;
      if (dx * dx * s[0] + dy * dy * s[1] + dz * dz * s[2] > r2) continue;
      if (nor[i * 3] * n.x + nor[i * 3 + 1] * n.y + nor[i * 3 + 2] * n.z < -0.25) continue;
      data[i * 4] = cr;
      data[i * 4 + 1] = cg;
      data[i * 4 + 2] = cb;
      hit = true;
    }
    if (hit) this.painted();
    return hit;
  }
  // Which part a ray touches: { point, normal, part } or null.
  touch(raycaster) {
    this.group.updateMatrixWorld(true);
    const hit = raycaster.intersectObjects(this.parts.filter((p) => p.visible), false)[0];
    if (!hit) return null;
    const normal = hit.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld));
    return { point: hit.point.clone(), normal, part: this.parts.indexOf(hit.object), uv: hit.uv, distance: hit.distance };
  }
  colorAtUV(uv) {
    const i = (Math.min(SKIN - 1, Math.floor(uv.y * SKIN)) * SKIN + Math.min(SKIN - 1, Math.floor(uv.x * SKIN))) * 4;
    return [...this.image.data.slice(i, i + 3)];
  }
  // Blend in on its own (the paint helper and the computer players). look(point, normal) says what
  // color to be there, or null. Works in little squares, so it comes out a bit blocky.
  blend(look, cell = 6) {
    const { pos, nor, part } = getKit();
    const { data } = this.image;
    this.group.updateMatrixWorld(true);
    const nm = this.parts.map((m) => new THREE.Matrix3().getNormalMatrix(m.matrixWorld));
    for (let y = 0; y < SKIN; y += cell)
      for (let x = 0; x < SKIN; x += cell) {
        const seen = {};
        for (let b = y; b < Math.min(SKIN, y + cell); b++)
          for (let a = x; a < Math.min(SKIN, x + cell); a++) {
            const i = b * SKIN + a;
            const k = part[i];
            if (k < 0) continue;
            if (seen[k] === undefined) {
              tmp.fromArray(pos, i * 3).applyMatrix4(this.parts[k].matrixWorld);
              tmp2.fromArray(nor, i * 3).applyMatrix3(nm[k]).normalize();
              seen[k] = look(tmp, tmp2);
            }
            const c = seen[k];
            if (!c) continue;
            data[i * 4] = c[0];
            data[i * 4 + 1] = c[1];
            data[i * 4 + 2] = c[2];
          }
      }
    this.painted();
  }
  save() {
    return packSkin(this.image.data);
  }
  load(text) {
    if (text && unpackSkin(text, this.image.data)) this.painted();
    else this.fill(BLANK);
  }

  // ---- moving. a: { x, y, z, yaw, pose, roll, moving }
  place(a, dt = 0) {
    const pose = POSES[a.pose] ?? POSES.stand;
    const n = this.now;
    const k = dt ? 1 - Math.exp(-dt * 14) : 1;
    const to = (key, v) => (n[key] += (v - n[key]) * k);
    const [sx, sy, sz] = pose.squash ?? [1, 1, 1];
    to('sx', sx);
    to('sy', sy);
    to('sz', sz);
    to('ax', pose.arm[0]);
    to('ay', pose.arm[1]);
    to('foot', pose.foot ?? 0);
    const still = !a.moving;
    this.stillFor = still ? (this.stillFor ?? 0) + dt : 0;
    to('eye', !this.seeker && still && this.stillFor > 1.2 ? 0.14 : 1);
    this.step += a.moving ? dt * 11 : 0;
    const swing = a.moving ? Math.sin(this.step) : 0;

    this.group.position.set(a.x, a.y, a.z);
    this.group.rotation.set(0, a.yaw, 0);
    const s = this.shape;
    s.scale.set(n.sx, n.sy, n.sz);
    s.rotation.set(0, 0, 0);
    s.position.set(0, a.moving ? Math.abs(Math.cos(this.step)) * 0.035 : 0, 0);
    if (pose.lie) {
      // Flat on its back, looking at the ceiling.
      s.rotation.x = Math.PI / 2;
      s.position.set(0, 0.07, -0.42);
    }
    // Turned on the spot (on the wall or the floor): around its middle.
    if (a.roll) {
      if (pose.lie) this.group.rotation.y += a.roll;
      else {
        s.rotation.z = a.roll;
        s.position.x += Math.sin(a.roll) * 0.42;
        s.position.y += 0.42 - Math.cos(a.roll) * 0.42;
      }
    }
    this.armL.position.set(-0.19, 0.58, 0);
    this.armR.position.set(0.19, 0.58, 0);
    this.armL.rotation.set(swing * 0.6, 0, -n.ax - 0.05);
    this.armR.rotation.set(-swing * 0.6, 0, n.ax + 0.05);
    this.footL.position.set(-0.1 - n.foot, 0, swing * 0.09);
    this.footR.position.set(0.1 + n.foot, 0, -swing * 0.09);
    this.leafL.position.set(0, 0.79, 0);
    this.leafR.position.set(0, 0.79, 0);
    this.leafL.rotation.set(0, 0, 0.75 + swing * 0.08);
    this.leafR.rotation.set(0, 0, -0.75 + swing * 0.08);
    this.eyes.forEach((e) => e.scale.set(1.1, 1.5 * n.eye, 0.5));
    this.blob.visible = !pose.flat && !pose.lie;
  }
}
