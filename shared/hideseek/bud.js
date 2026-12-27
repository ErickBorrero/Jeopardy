// A Bud: the little plant bulb everyone plays as. Two leaf paddles for arms, stubby feet and a two-leaf
// sprout. Seekers are round, hiders are slim. Its whole skin is one 256 x 256 picture, blank until
// somebody paints it.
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

// The two builds, both as big as a seeker (a hider is made SMALL afterwards).
//   line      the body's outline from the bottom to the top: [how far out, how high]
//   arm, foot half of how wide, how high and how deep they are
//   shoulder  where the arms start: [how far out, how high]
//   hip       how far out the feet are
//   eye       [how far out, how far forward, how big]
//   shadow    how far the soft one under the feet reaches
const ROUND = {
  line: [[0.001, 0.1], [0.1, 0.105], [0.19, 0.16], [0.245, 0.26], [0.255, 0.36], [0.23, 0.48], [0.19, 0.6], [0.15, 0.7], [0.09, 0.775], [0.04, 0.8], [0.001, 0.805]],
  arm: [0.075, 0.2, 0.04],
  shoulder: [0.19, 0.58],
  foot: [0.085, 0.075, 0.11],
  hip: 0.1,
  eye: [0.075, 0.208, 1],
  shadow: 0.26,
};
// Half as wide, with a rounder head, or it would come to a point like a carrot.
const SLENDER = {
  line: [[0.001, 0.1], [0.05, 0.1035], [0.0975, 0.15], [0.1235, 0.26], [0.1275, 0.36], [0.1205, 0.48], [0.109, 0.6], [0.095, 0.7], [0.0595, 0.772], [0.028, 0.798], [0.001, 0.805]],
  arm: [0.046, 0.19, 0.034],
  shoulder: [0.098, 0.585],
  foot: [0.056, 0.066, 0.088],
  hip: 0.06,
  eye: [0.044, 0.1106, 0.85],
  shadow: 0.1755,
};

const ellipsoid = (rx, ry, rz, a = 16, b = 12) => new THREE.SphereGeometry(1, a, b).scale(rx, ry, rz);
function shapes({ line, arm, foot }) {
  const curve = new THREE.SplineCurve(line.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(22);
  curve.forEach((p) => (p.x = Math.max(0.0005, p.x)));
  const arms = () => ellipsoid(...arm).translate(0, 0.03 - arm[1], 0);
  const feet = () => ellipsoid(...foot).translate(0, foot[1] - 0.005, -0.02);
  const leaves = () => ellipsoid(0.038, 0.092, 0.016, 12, 8).translate(0, 0.082, 0);
  return {
    body: new THREE.LatheGeometry(curve, 28), // the seam is at the back
    armL: arms(),
    armR: arms(),
    footL: feet(),
    footR: feet(),
    leafL: leaves(),
    leafR: leaves(),
  };
}

// Bends a part, like a belly when somebody sits down. bend: { size, from, to, turn, way }
//   size      how much wider, longer and deeper it gets first
//   from, to  between which heights it curves. Below that it's straight, and above that it's straight again
//   turn      how far it's turned by then, in radians
//   way       toward where: [x, z]
// Returns { point, normal, turned }: the first two change a vector in place, turned(height) says which way it goes there.
function bender({ size: [wide, long, deep] = [1, 1, 1], from, to, turn, way: [wx, wz] }) {
  const [a, b] = [from * long, to * long];
  const r = (b - a) / turn;
  const axis = new THREE.Vector3(wz, 0, -wx);
  const angle = (y) => turn * Math.max(0, Math.min(1, (y * long - a) / (b - a)));
  return {
    turned: (y) => new THREE.Quaternion().setFromAxisAngle(axis, angle(y)),
    point(v) {
      const at = angle(v.y);
      const past = Math.max(0, v.y * long - b);
      const up = Math.min(v.y * long, a) + r * Math.sin(at) + past * Math.cos(at);
      const out = r * (1 - Math.cos(at)) + past * Math.sin(at);
      v.set(v.x * wide, 0, v.z * deep).applyAxisAngle(axis, at);
      return v.set(v.x + wx * out, v.y + up, v.z + wz * out);
    },
    normal: (n, y) => n.set(n.x / wide, n.y / long, n.z / deep).normalize().applyAxisAngle(axis, angle(y)),
  };
}

const kits = new Map();
// The shapes of a build, plus where every pixel of the skin sits on the body (so the brush works in 3D
// and never shows a seam). Made once, shared by every Bud.
function getKit(build) {
  if (kits.has(build)) return kits.get(build);
  const geos = shapes(build);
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
  const kit = { ...build, geos, pos, nor, part };
  kits.set(build, kit);
  return kit;
}
// The same for a pose in which parts of it are bent. The skin stays the same picture, so paint stays where it was.
function getBent(build, pose) {
  if (kits.has(pose)) return kits.get(pose);
  const straight = getKit(build);
  const kit = { ...straight, geos: { ...straight.geos }, pos: straight.pos.slice(), nor: straight.nor.slice() };
  const bends = {};
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const move = (bend, pos, nor, i) => {
    p.fromArray(pos, i * 3);
    bend.normal(n.fromArray(nor, i * 3), p.y).toArray(nor, i * 3);
    bend.point(p).toArray(pos, i * 3);
  };
  PARTS.forEach(({ id }, pi) => {
    if (!pose.bends[id]) return;
    const bend = (bends[id] = bender(pose.bends[id]));
    const geo = (kit.geos[id] = straight.geos[id].clone());
    const { position, normal } = geo.attributes;
    for (let i = 0; i < position.count; i++) move(bend, position.array, normal.array, i);
    geo.computeBoundingSphere();
    for (let i = 0; i < SKIN * SKIN; i++) if (kit.part[i] === pi) move(bend, kit.pos, kit.nor, i);
  });
  // Where every part goes. The arms are up to the pose, and the rest goes along with the body.
  const { body } = bends;
  const [lay, at] = [new THREE.Quaternion().setFromEuler(new THREE.Euler(...pose.lay)), new THREE.Vector3(...pose.at)];
  const along = ([x, y, z], turn = [0, 0, 0]) => ({ at: body.point(p.set(x, y, z)).applyQuaternion(lay).add(at).clone(), turn: lay.clone().multiply(body.turned(y)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn))) });
  const arm = ([to, turn]) => ({ at: new THREE.Vector3(...to), turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)) });
  const { hip, eye: [out, forward] } = straight;
  kit.spots = {
    body: { at, turn: lay },
    armL: arm(pose.arms[0]),
    armR: arm(pose.arms[1]),
    footL: along([-hip, 0, 0]),
    footR: along([hip, 0, 0]),
    leafL: along([0, 0.79, 0], [0, 0, 0.62]),
    leafR: along([0, 0.79, 0], [0, 0, -0.62]),
    eyes: [along([-out, 0.54, -forward]), along([out, 0.54, -forward])],
  };
  kits.set(pose, kit);
  return kit;
}

// ---- sending a skin over Wi-Fi: a short list of colors, then runs of "this color, this many pixels"
const MOST = 255; // colors on the list
const SPREAD = Array.from({ length: 64 }, (_, i) => [i >> 4, (i >> 2) & 3, i & 3].map((v) => 32 + v * 64)); // from all over
const rgb = (key) => [key >> 16, (key >> 8) & 255, key & 255];
export function packSkin(data) {
  const used = new Map(); // color: how many pixels have it
  const keys = new Uint32Array(SKIN * SKIN);
  for (let i = 0; i < keys.length; i++) {
    keys[i] = (data[i * 4] << 16) | (data[i * 4 + 1] << 8) | data[i * 4 + 2];
    used.set(keys[i], (used.get(keys[i]) ?? 0) + 1);
  }
  // Too many different colors: the most used ones stay exactly as they are, so big areas still match the wall. The
  // others (soft edges, mostly) each become the nearest one on the list, and SPREAD makes sure that's never far.
  const all = [...used.keys()].sort((a, b) => used.get(b) - used.get(a));
  const exact = all.length > MOST ? MOST - SPREAD.length : all.length;
  const list = all.slice(0, exact).map(rgb);
  if (exact < all.length) list.push(...SPREAD);
  const spot = new Map(all.map((k, i) => {
    if (i < exact) return [k, i];
    const [r, g, b] = rgb(k);
    let best = 0;
    let least = Infinity;
    list.forEach((c, j) => {
      const far = (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2;
      if (far < least) [best, least] = [j, far];
    });
    return [k, best];
  }));
  const bytes = [list.length, ...list.flat()];
  let last = spot.get(keys[0]);
  let run = 0;
  keys.forEach((k) => {
    const c = spot.get(k);
    if (c === last && run < 255) run++;
    else {
      bytes.push(last, run);
      last = c;
      run = 1;
    }
  });
  bytes.push(last, run);
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.slice(i, i + 8192));
  return btoa(s);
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

// ---- poses. Each: the whole body's squash, the arms, and how much further out the feet go. Only hiders strike them, so
// they're made for a slim body. A pose with bends is made another way:
//   bends  which parts are bent, see bender()
//   at, lay  where the bottom of the body goes, and how it's turned (feet, eyes and sprout come along)
//   arms   the same for the left and the right one: [[x, y, z], [turned around x, y, z]]
//   mid    how high up its middle is
//   room   the spots on the floor it takes up, as [to the right, to the back], and off: how much further from a wall it is than
//          somebody flat on it. (Who goes where: games/wallflowers/poses.js.)
// x goes to its right, z to its back, all of it as big as a seeker.
export const POSES = {
  stand: { name: 'Stand', icon: '🧍', arm: [0.35, 0], tall: 0.95 * SMALL },
  tuck: { name: 'Tuck', icon: '🥚', squash: [1.5, 0.56, 1.5], arm: [0.12, 0.5], tall: 0.56 * SMALL },
  wall: { name: 'On the wall', icon: '🖼️', squash: [1.1, 1, 0.24], arm: [1.0, 0], tall: 0.95 * SMALL, flat: true },
  rug: { name: 'On the floor', icon: '🛏️', squash: [1.1, 1, 0.24], arm: [1.0, 0], tall: 0.12 * SMALL, lie: true },
  tall: { name: 'Stretch', icon: '🌱', squash: [0.92, 1.2, 0.92], arm: [2.95, 0], tall: 1.3 * SMALL },
  star: { name: 'Star', icon: '⭐', squash: [1, 1, 0.8], arm: [1.75, 0], foot: 0.036, tall: 0.95 * SMALL },
  // Sitting on the floor with the legs straight out, to fold into the corner where a wall meets the floor.
  sit: {
    name: 'L shape',
    icon: '📐',
    tall: 0.77 * SMALL,
    mid: 0.3,
    bends: { body: { size: [1.1, 1.25, 0.5], from: 0.3, to: 0.44, turn: Math.PI / 2, way: [0, -1] } },
    at: [0, 0.066, -0.5],
    lay: [Math.PI / 2, 0, 0],
    arms: [[[-0.12, 0.37, 0], [0, 0, -0.2]], [[0.12, 0.37, 0], [0, 0, 0.2]]],
    room: [[-0.12, -0.02], [0.12, -0.02], [0, -0.2], [-0.066, -0.42], [0.066, -0.42]],
  },
  // On one side, like on the beach: the elbow on the floor, and the hand holds up the head.
  beach: {
    name: 'Beach',
    icon: '🏖️',
    tall: 0.64 * SMALL,
    mid: 0.2,
    bends: {
      body: { size: [1, 1.15, 0.8], from: 0.34, to: 0.56, turn: 0.95, way: [-1, 0] },
      armR: { size: [0.9, 1.35, 1], from: -0.185, to: -0.085, turn: 2.2, way: [1, 0] },
    },
    at: [-0.46, 0.1275, 0],
    lay: [0, 0, -Math.PI / 2],
    arms: [[[0.17, 0.4, -0.05], [0, 0, -1.18]], [[0.305, -0.141, -0.045], [0, 0, Math.PI + 0.1]]],
    room: [[-0.37, 0], [-0.185, 0], [0, 0], [0.185, 0], [0.37, 0]],
    off: 0.07,
  },
};

// A seeker's straw hat and spray bottle, with a ribbon and a tank in their color.
export function strawHat(color) {
  const straw = new THREE.MeshLambertMaterial({ color: '#e9c46a' });
  const band = new THREE.MeshLambertMaterial({ color });
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.025, 24), straw);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.15, 20), straw);
  const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.178, 0.05, 20), band);
  brim.position.y = 0.73;
  top.position.y = 0.81;
  ribbon.position.y = 0.765;
  const bottle = new THREE.Group();
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.16, 12), band);
  const nozzle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.14), straw);
  nozzle.position.set(0, 0.11, -0.04);
  bottle.add(tank, nozzle);
  bottle.position.set(0.3, 0.42, -0.2);
  return new THREE.Group().add(brim, top, ribbon, bottle);
}

const tmp = new THREE.Vector3();

export class Bud {
  // gear: what it wears as a seeker, see strawHat().
  constructor({ color = '#ffffff' } = {}, gear = strawHat) {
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
      const m = new THREE.Mesh(undefined, this.mat); // its shape comes with setSeeker()
      m.receiveShadow = true;
      m.name = id;
      this.shape.add(m);
      return m;
    });
    const [, armL, armR, footL, footR, leafL, leafR] = this.parts;
    Object.assign(this, { armL, armR, footL, footR, leafL, leafR });
    // Eyes: two dots that can't be painted over, so a hider who's blending in has none (see place).
    this.eyes = [0, 1].map(() => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), this.dark);
      this.shape.add(e);
      return e;
    });
    this.gear = gear(color);
    this.shape.add(this.gear);
    // Soft shadow under the feet
    this.blob = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.16, depthWrite: false }));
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
    [this.gear, this.blob].forEach((g) =>
      g.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      })
    );
  }

  // Its shapes: the ones of a build, or bent for a pose.
  wear(kit) {
    if (this.kit === kit) return;
    this.kit = kit;
    this.parts.forEach((m) => (m.geometry = kit.geos[m.name]));
  }
  setSeeker(on) {
    this.seeker = on;
    this.wear(getKit(on ? ROUND : SLENDER));
    this.blob.scale.set(this.kit.shadow, 1, this.kit.shadow);
    this.group.scale.setScalar(on ? 1 : SMALL);
    this.gear.visible = on;
    this.leafL.visible = this.leafR.visible = !on;
  }

  // ---- paint
  fill([r, g, b], part = -1) {
    const { data } = this.image;
    const map = this.kit.part;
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
    const { pos, nor, part } = this.kit;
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
  // Blend in on its own (the paint helper and the computer players). look(spot) says what color to be there.
  // Every pixel of the skin is asked about, or it would come out in squares.
  blend(look) {
    const { pos, part } = this.kit;
    const { data } = this.image;
    this.group.updateMatrixWorld(true);
    for (let i = 0; i < SKIN * SKIN; i++) if (part[i] >= 0) data.set(look(tmp.fromArray(pos, i * 3).applyMatrix4(this.parts[part[i]].matrixWorld)), i * 4);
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
    const bent = Boolean(pose.bends) && !this.seeker;
    this.wear(bent ? getBent(SLENDER, pose) : getKit(this.seeker ? ROUND : SLENDER));
    const n = this.now;
    const k = dt ? 1 - Math.exp(-dt * 14) : 1;
    const to = (key, v) => (n[key] += (v - n[key]) * k);
    const [sx, sy, sz] = pose.squash ?? [1, 1, 1];
    to('sx', sx);
    to('sy', sy);
    to('sz', sz);
    const arm = pose.arm ?? POSES.stand.arm;
    to('ax', arm[0]);
    to('ay', arm[1]);
    to('foot', pose.foot ?? 0);
    // Whoever is there when you first look has been holding still all along, so no eyes flash up when the hunt starts.
    if (this.stillFor === undefined) [this.stillFor, n.eye] = a.pose ? [99, 0] : [0, 1];
    this.stillFor = a.moving ? 0 : this.stillFor + dt;
    // A hider in a pose has no eyes, whichever pose it is: only the outline gives them away. Just standing there counts too, once
    // they've held still for a moment. (Prop Hunt has no poses. There the eyes only close to thin lines.)
    const posing = pose !== POSES.stand || this.stillFor > 1.2;
    to('eye', this.seeker || !posing ? 1 : a.pose ? 0 : 0.14);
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
    const { shoulder, hip, eye } = this.kit;
    this.eyes.forEach((e) => {
      e.visible = n.eye > 0.05;
      e.scale.set(1.1 * eye[2], 1.5 * eye[2] * n.eye, 0.5);
    });
    this.blob.visible = !pose.flat && !pose.lie && !bent;
    if (bent) {
      const { eyes, ...spots } = this.kit.spots;
      const put = (o, { at, turn }) => o.position.copy(at) && o.quaternion.copy(turn);
      Object.entries(spots).forEach(([id, spot]) => put(id === 'body' ? this.parts[0] : this[id], spot));
      this.eyes.forEach((e, i) => put(e, eyes[i]));
      return;
    }
    [this.parts[0], this.footL, this.footR, ...this.eyes].forEach((o) => o.quaternion.identity());
    this.parts[0].position.set(0, 0, 0);
    this.eyes.forEach((e, i) => e.position.set(i ? eye[0] : -eye[0], 0.54, -eye[1]));
    this.armL.position.set(-shoulder[0], shoulder[1], 0);
    this.armR.position.set(shoulder[0], shoulder[1], 0);
    this.armL.rotation.set(swing * 0.6, 0, -n.ax - 0.05);
    this.armR.rotation.set(-swing * 0.6, 0, n.ax + 0.05);
    this.footL.position.set(-hip - n.foot, 0, swing * 0.09);
    this.footR.position.set(hip + n.foot, 0, -swing * 0.09);
    this.leafL.position.set(0, 0.79, 0);
    this.leafR.position.set(0, 0.79, 0);
    this.leafL.rotation.set(0, 0, 0.62 + swing * 0.08);
    this.leafR.rotation.set(0, 0, -0.62 + swing * 0.08);
  }
}
