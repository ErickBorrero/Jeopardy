// The warships, built in code: a shaped hull, then decks, turrets, masts and planes on top. Each
// ship ends up as one mesh, so a whole fleet is cheap to draw. They point along +x, the water is at y = 0.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SHIPS } from './game.js';
import painted from '../../shared/painted.js';

export const C = 2; // the size of one square

const GRAY = 0x727d87;
const LIGHT = 0x8b969f;
const DARK = 0x4d565e;
const DECK = 0x5a6268;
const BLACK = 0x15191d;
const RED = 0x6e231d;
const WHITE = 0xe6e9ea;
const WOOD = 0x7b6549;

const col = new THREE.Color();
// Gets a piece ready to be joined to the rest: its color, and a texture laid on from its three sides.
function finish(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const { position: p, normal: n } = g.attributes;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    const nx = Math.abs(n.getX(i) + n.getX(i + 1) + n.getX(i + 2));
    const ny = Math.abs(n.getY(i) + n.getY(i + 1) + n.getY(i + 2));
    const nz = Math.abs(n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2));
    for (let k = i; k < i + 3; k++) {
      const [u, v] = ny > nx && ny > nz ? [p.getX(k), p.getZ(k)] : nx > nz ? [p.getZ(k), p.getY(k)] : [p.getX(k), p.getY(k)];
      uv[k * 2] = u * 0.42;
      uv[k * 2 + 1] = v * 0.42;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (!g.attributes.color) {
    col.set(color);
    const c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) col.toArray(c, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }
  return g;
}

class Kit {
  parts = [];
  add(geo, color) {
    this.parts.push(finish(geo, color));
    return this;
  }
  // taper: how much smaller the top is (0: straight). lean: slides the top back or forward.
  box(w, h, d, x, y, z, color = GRAY, taper = 0, lean = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (taper || lean) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * (1 - taper) + lean, p.getY(i), p.getZ(i) * (1 - taper));
      g.computeVertexNormals();
    }
    g.translate(x, y + h / 2, z);
    return this.add(g, color);
  }
  tube(r1, r2, h, x, y, z, color = GRAY, seg = 12) {
    const g = new THREE.CylinderGeometry(r2, r1, h, seg);
    g.translate(x, y + h / 2, z);
    return this.add(g, color);
  }
  // A thin bar from one point to another: masts, gun barrels, aerials.
  bar(r, a, b, color = DARK, r2 = r) {
    const from = new THREE.Vector3(...a);
    const to = new THREE.Vector3(...b);
    const g = new THREE.CylinderGeometry(r2, r, from.distanceTo(to), 7);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()));
    g.translate(...from.add(to).multiplyScalar(0.5).toArray());
    return this.add(g, color);
  }
  ball(r, x, y, z, color = WHITE) {
    const g = new THREE.SphereGeometry(r, 14, 10);
    g.translate(x, y, z);
    return this.add(g, color);
  }
  turret(x, y, dir, { guns = 3, size = 1, color = GRAY } = {}) {
    const s = size;
    this.tube(0.25 * s, 0.25 * s, 0.08, x, y, 0, DARK, 16);
    this.box(0.52 * s, 0.17 * s, 0.46 * s, x - dir * 0.04 * s, y + 0.07, 0, color, 0.16, -dir * 0.03);
    for (let i = 0; i < guns; i++) {
      const z = (i - (guns - 1) / 2) * 0.13 * s;
      this.bar(0.03 * s, [x + dir * 0.18 * s, y + 0.17 * s, z], [x + dir * 0.82 * s, y + 0.24 * s, z], DARK, 0.021 * s);
    }
    return this;
  }
  build() {
    const g = mergeGeometries(this.parts);
    this.parts.forEach((p) => p.dispose());
    return g;
  }
}

// A hull: cross sections from the stern (0) to the bow (1), wider at the deck than at the water.
function hull(kit, { L, B, top, sheer = 0.12, rake = 0.45, stern = 0.72, full = 0.62, deck = DECK, side = GRAY }) {
  const N = 28;
  const half = B / 2;
  const width = (t) => {
    const back = stern + (1 - stern) * Math.min(1, t / 0.22) ** 0.7;
    const front = t < full ? 1 : Math.sqrt(Math.max(0, 1 - ((t - full) / (1 - full)) ** 2.1));
    return half * Math.min(back, front);
  };
  const height = (t) => top + sheer * Math.max(0, (t - 0.55) / 0.45) ** 2;
  // [height, share of the deck's width, how far the bow has pulled back]
  const rows = [
    [1, 1, 0, side],
    [0.5, 0.95, 0.35, side],
    [0.14, 0.88, 0.75, side],
    [0.1, 0.875, 0.78, BLACK],
    [-0.02, 0.86, 0.86, BLACK],
    [-0.03, 0.855, 0.87, RED],
    [-0.6, 0.6, 1.05, RED],
    [-0.9, 0.05, 1.2, RED],
  ];
  const at = (t, r, s) => {
    const [h, w, back] = rows[r];
    const bow = Math.max(0, (t - full) / (1 - full)) ** 2;
    return [(t - 0.5) * L - bow * back * rake, h > 0 ? h * height(t) : h * 0.62, s * width(t) * (h < 0.3 ? w * (1 - 0.1 * bow) : w)];
  };
  for (const s of [1, -1]) {
    for (let r = 0; r < rows.length - 1; r++) {
      const pos = [];
      const idx = [];
      for (let i = 0; i <= N; i++) pos.push(...at(i / N, r, s), ...at(i / N, r + 1, s));
      for (let i = 0; i < N; i++) {
        const k = i * 2;
        if (s > 0) idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
        else idx.push(k, k + 2, k + 1, k + 2, k + 3, k + 1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      kit.add(g, rows[r + 1][3]);
    }
  }
  // The deck, and the flat back.
  const flat = (points, idx, color) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(points.length * 2), 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    kit.add(g, color);
  };
  const deckPts = [];
  const deckIdx = [];
  for (let i = 0; i <= N; i++) {
    const [x, y, z] = at(i / N, 0, 1);
    deckPts.push([x, y - 0.015, z], [x, y - 0.015, -z]);
    if (i < N) deckIdx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  flat(deckPts, deckIdx, deck);
  const back = rows.map((_, r) => [at(0, r, 1), at(0, r, -1)]).flat();
  const backIdx = [];
  for (let r = 0; r < rows.length - 1; r++) backIdx.push(r * 2, r * 2 + 1, r * 2 + 2, r * 2 + 1, r * 2 + 3, r * 2 + 2);
  flat(back, backIdx, side);
  return { height, width };
}

function windows(kit, w, x, y, z, d) {
  kit.box(0.02, 0.055, d, x + w, y, z, BLACK);
}

function jet(kit, x, y, z, turn, s = 1) {
  const shape = new THREE.Shape();
  shape.moveTo(0.3, 0);
  shape.lineTo(0.06, 0.035);
  shape.lineTo(-0.1, 0.19);
  shape.lineTo(-0.17, 0.19);
  shape.lineTo(-0.13, 0.05);
  shape.lineTo(-0.22, 0.1);
  shape.lineTo(-0.26, 0.1);
  shape.lineTo(-0.24, 0);
  shape.lineTo(-0.26, -0.1);
  shape.lineTo(-0.22, -0.1);
  shape.lineTo(-0.13, -0.05);
  shape.lineTo(-0.17, -0.19);
  shape.lineTo(-0.1, -0.19);
  shape.lineTo(0.06, -0.035);
  const place = (g) => g.scale(s, s, s).rotateY(turn).translate(x, y, z);
  kit.add(place(new THREE.ExtrudeGeometry(shape, { depth: 0.025, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, 0.05, 0)), 0xc3cad0);
  kit.add(place(new THREE.ConeGeometry(0.035, 0.52, 7).rotateZ(-Math.PI / 2).translate(0.04, 0.07, 0)), LIGHT);
  for (const k of [1, -1]) kit.add(place(new THREE.BoxGeometry(0.09, 0.09, 0.012).translate(-0.18, 0.11, k * 0.045)), DARK);
}

const BUILD = {
  carrier(kit, L) {
    hull(kit, { L: L * 0.97, B: 1.05, top: 0.5, sheer: 0.02, rake: 0.6, stern: 0.85, full: 0.72 });
    // The flight deck hangs out over both sides.
    const s = new THREE.Shape();
    const h = L / 2;
    [[-h, -0.62], [-h, 0.56], [-h * 0.35, 0.86], [h * 0.35, 0.86], [h * 0.55, 0.62], [h * 0.97, 0.5], [h, 0.36], [h, -0.4], [h * 0.72, -0.62], [h * 0.3, -0.8], [-h * 0.6, -0.8]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    kit.add(new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, 0.52, 0), 0x474e54);
    const y = 0.625;
    const stripe = (x1, z1, x2, z2, w, color = WHITE) => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      kit.add(new THREE.BoxGeometry(len, 0.012, w).rotateY(-Math.atan2(z2 - z1, x2 - x1)).translate((x1 + x2) / 2, y, (z1 + z2) / 2), color);
    };
    // The landing strip runs at an angle, the launch strips straight ahead.
    stripe(-h * 0.98, 0.32, h * 0.42, -0.72, 0.035);
    stripe(-h * 0.98, -0.18, h * 0.12, -0.8, 0.035);
    for (let i = 0; i < 11; i++) {
      const k = i / 11;
      stripe(-h * 0.95 + k * h * 1.2, 0.05 - k * 0.72, -h * 0.95 + (k + 0.045) * h * 1.2, 0.05 - (k + 0.045) * 0.72, 0.03, 0xf0c040);
    }
    stripe(h * 0.3, 0.3, h * 0.97, 0.16, 0.022);
    stripe(h * 0.34, -0.24, h * 0.98, -0.14, 0.022);
    // The island, with its radar mast.
    kit.box(1.15, 0.34, 0.26, h * 0.02, y, 0.68, LIGHT, 0.04);
    kit.box(0.7, 0.24, 0.24, h * 0.05, y + 0.34, 0.68, LIGHT, 0.08);
    kit.box(0.72, 0.07, 0.27, h * 0.05, y + 0.43, 0.68, BLACK);
    kit.box(0.34, 0.2, 0.2, h * 0.05, y + 0.58, 0.68, GRAY, 0.2);
    kit.bar(0.035, [h * 0.05, y + 0.75, 0.68], [h * 0.05, y + 1.45, 0.68], DARK, 0.015);
    kit.bar(0.012, [h * 0.05, y + 1.12, 0.48], [h * 0.05, y + 1.12, 0.88]);
    kit.ball(0.09, h * -0.05, y + 0.72, 0.66);
    kit.box(0.24, 0.3, 0.16, -h * 0.07, y + 0.34, 0.7, DARK, 0.15);
    [[-0.55, 0.62, 2.6], [-0.68, 0.56, 2.6], [-0.81, 0.5, 2.6], [0.33, 0.62, 3.6], [0.44, 0.52, 3.6], [0.56, 0.42, 3.6]].forEach(([k, z, a]) => jet(kit, h * k, y, z, a, 1.15));
    jet(kit, h * 0.72, y, 0.2, 0.05, 1.25);
    jet(kit, h * 0.5, y, -0.22, -0.05, 1.25);
    return { radar: [h * 0.05, y + 0.86, 0.68, 0.42] };
  },
  battleship(kit, L) {
    const { height } = hull(kit, { L, B: 1.22, top: 0.38, sheer: 0.16, rake: 0.5, stern: 0.5, full: 0.5, deck: WOOD });
    const h = L / 2;
    const y = 0.37;
    kit.box(L * 0.4, 0.2, 0.82, -0.08, y, 0, GRAY, 0.04);
    kit.box(L * 0.27, 0.22, 0.6, 0.02, y + 0.2, 0, LIGHT, 0.06);
    // The tall bridge tower
    kit.box(0.62, 0.42, 0.46, 0.62, y + 0.42, 0, GRAY, 0.18, -0.03);
    kit.box(0.46, 0.34, 0.4, 0.6, y + 0.84, 0, LIGHT, 0.14, -0.02);
    windows(kit, 0.24, 0.6, y + 0.98, 0, 0.32);
    windows(kit, 0.32, 0.6, y + 0.62, 0, 0.36);
    kit.box(0.3, 0.16, 0.56, 0.58, y + 1.18, 0, GRAY, 0.1);
    kit.bar(0.03, [0.55, y + 1.3, 0], [0.5, y + 1.95, 0], DARK, 0.012);
    kit.bar(0.012, [0.52, y + 1.6, -0.24], [0.52, y + 1.6, 0.24]);
    // Funnel and the mast behind it
    kit.tube(0.23, 0.18, 0.62, -0.12, y + 0.4, 0, GRAY, 16);
    kit.tube(0.19, 0.19, 0.07, -0.12, y + 1.0, 0, BLACK, 16);
    kit.box(0.42, 0.34, 0.4, -0.74, y + 0.36, 0, LIGHT, 0.15);
    kit.bar(0.028, [-0.72, y + 0.65, 0], [-0.78, y + 1.45, 0], DARK, 0.012);
    kit.bar(0.012, [-0.76, y + 1.15, -0.2], [-0.76, y + 1.15, 0.2]);
    kit.turret(h * 0.63, height(0.81), 1).tube(0.24, 0.24, 0.2, h * 0.4, y, 0, GRAY, 16);
    kit.turret(h * 0.4, y + 0.17, 1).turret(-h * 0.62, y, -1);
    for (const s of [1, -1])
      for (const x of [0.75, 0.25, -0.3, -0.8]) {
        kit.tube(0.1, 0.09, 0.1, x, y + 0.19, s * 0.45, LIGHT, 10);
        kit.bar(0.016, [x, y + 0.25, s * 0.47], [x + 0.08, y + 0.34, s * 0.7]);
      }
    return { radar: [0.58, y + 1.4, 0, 0.3] };
  },
  destroyer(kit, L) {
    const { height } = hull(kit, { L, B: 0.92, top: 0.36, sheer: 0.17, rake: 0.5, stern: 0.78, full: 0.45 });
    const h = L / 2;
    const y = 0.35;
    kit.box(L * 0.52, 0.2, 0.7, -0.12, y, 0, LIGHT, 0.06);
    kit.box(0.95, 0.42, 0.62, 0.42, y + 0.2, 0, LIGHT, 0.2, -0.04);
    kit.box(0.5, 0.14, 0.46, 0.38, y + 0.6, 0, GRAY, 0.12);
    windows(kit, 0.41, 0.42, y + 0.44, 0, 0.44);
    for (const s of [1, -1]) kit.add(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 8).rotateX(Math.PI / 2).rotateY(s * 0.6).translate(0.72, y + 0.4, s * 0.25), DARK);
    kit.bar(0.05, [0.24, y + 0.72, 0], [0.12, y + 1.42, 0], GRAY, 0.018);
    kit.bar(0.012, [0.17, y + 1.12, -0.24], [0.17, y + 1.12, 0.24]);
    kit.bar(0.012, [0.19, y + 0.96, -0.17], [0.19, y + 0.96, 0.17]);
    kit.box(0.4, 0.34, 0.34, -0.32, y + 0.2, 0, GRAY, 0.28, -0.03);
    kit.box(0.26, 0.05, 0.22, -0.35, y + 0.53, 0, BLACK);
    kit.box(0.62, 0.34, 0.56, -0.92, y + 0.02, 0, LIGHT, 0.06);
    kit.ball(0.1, -0.78, y + 0.42, 0);
    // Missile hatches in the foredeck, the gun, the landing pad
    kit.box(0.42, 0.05, 0.36, h * 0.44, y + 0.06, 0, DARK);
    for (let i = 0; i < 8; i++) kit.box(0.07, 0.02, 0.13, h * 0.44 - 0.14 + (i % 4) * 0.095, y + 0.105, i < 4 ? 0.08 : -0.08, LIGHT);
    kit.turret(h * 0.66, height(0.83), 1, { guns: 1, size: 0.72, color: LIGHT });
    const ring = new THREE.RingGeometry(0.17, 0.2, 24).rotateX(-Math.PI / 2).translate(-h * 0.83, y + 0.02, 0);
    kit.add(ring, WHITE);
    kit.box(0.02, 0.012, 0.16, -h * 0.86, y + 0.005, 0, WHITE).box(0.02, 0.012, 0.16, -h * 0.8, y + 0.005, 0, WHITE).box(0.06, 0.012, 0.02, -h * 0.83, y + 0.005, 0, WHITE);
    return { radar: [0.33, y + 0.86, 0, 0.26] };
  },
  submarine(kit, L) {
    const r = 0.36;
    const pts = [];
    for (let i = 0; i <= 30; i++) {
      const t = i / 30;
      const w = t < 0.32 ? Math.sin(((t / 0.32) * Math.PI) / 2) ** 0.75 : t > 0.86 ? Math.sqrt(Math.max(0, 1 - ((t - 0.86) / 0.14) ** 2)) : 1;
      pts.push(new THREE.Vector2(Math.max(0.001, w * r), (t - 0.5) * L));
    }
    kit.add(new THREE.LatheGeometry(pts, 24).rotateZ(-Math.PI / 2).translate(0, 0.05, 0), 0x2b3238);
    kit.box(L * 0.62, 0.05, 0.3, -0.05, 0.38, 0, 0x343c43, 0.04);
    // The sail, with its fins, periscope and masts
    const s = new THREE.Shape();
    s.moveTo(0.42, 0);
    s.quadraticCurveTo(0.36, 0.1, 0.05, 0.1);
    s.quadraticCurveTo(-0.25, 0.09, -0.46, 0);
    s.quadraticCurveTo(-0.25, -0.09, 0.05, -0.1);
    s.quadraticCurveTo(0.36, -0.1, 0.42, 0);
    kit.add(new THREE.ExtrudeGeometry(s, { depth: 0.52, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 10 }).rotateX(-Math.PI / 2).translate(0.5, 0.36, 0), 0x30383f);
    kit.box(0.26, 0.025, 0.78, 0.55, 0.68, 0, 0x272e34);
    kit.bar(0.022, [0.62, 0.86, 0], [0.62, 1.3, 0], LIGHT);
    kit.bar(0.03, [0.48, 0.86, 0], [0.48, 1.12, 0], DARK);
    kit.bar(0.014, [0.34, 0.86, 0], [0.34, 1.22, 0], LIGHT);
    // Rudder
    kit.box(0.24, 0.5, 0.04, -L * 0.44, 0.02, 0, 0x272e34, 0.12);
    kit.box(0.26, 0.03, 0.9, -L * 0.43, 0.04, 0, 0x272e34);
    for (let i = 0; i < 6; i++) kit.add(new THREE.CircleGeometry(0.055, 12).rotateX(-Math.PI / 2).translate(-0.25 - i * 0.22, 0.435, 0), 0x1c2126);
    return { low: true };
  },
  patrol(kit, L) {
    const { height } = hull(kit, { L, B: 0.86, top: 0.3, sheer: 0.17, rake: 0.42, stern: 0.86, full: 0.4 });
    const y = 0.29;
    kit.box(1.25, 0.17, 0.56, -0.1, y, 0, LIGHT, 0.06);
    kit.box(0.62, 0.32, 0.5, 0.12, y + 0.17, 0, LIGHT, 0.18, -0.05);
    windows(kit, 0.26, 0.12, y + 0.34, 0, 0.36);
    kit.box(0.4, 0.04, 0.42, 0.06, y + 0.48, 0, GRAY);
    kit.bar(0.025, [-0.02, y + 0.5, 0], [-0.1, y + 1.05, 0], DARK, 0.012);
    kit.bar(0.012, [-0.06, y + 0.82, -0.18], [-0.06, y + 0.82, 0.18]);
    kit.turret(L * 0.3, height(0.8), 1, { guns: 1, size: 0.55, color: LIGHT });
    kit.box(0.34, 0.12, 0.36, -L * 0.36, y, 0, DARK, 0.1);
    for (const s of [1, -1]) kit.add(new THREE.CylinderGeometry(0.055, 0.055, 0.62, 8).rotateZ(Math.PI / 2 - 0.12).translate(-L * 0.22, y + 0.15, s * 0.33), DARK);
    return { radar: [0.04, y + 0.62, 0, 0.2] };
  },
};

// Gray paint with panel seams, streaks of rust and a bit of dirt.
let paint = null;
export function paintTexture() {
  if (paint) return paint;
  const N = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d');
  g.fillStyle = '#f0f0ee';
  g.fillRect(0, 0, N, N);
  for (let i = 0; i < 5000; i++) {
    const v = 200 + Math.random() * 55;
    g.fillStyle = `rgba(${v},${v},${v},0.28)`;
    g.fillRect(Math.random() * N, Math.random() * N, 1 + Math.random() * 3, 1 + Math.random() * 2);
  }
  g.strokeStyle = 'rgba(40,50,58,0.26)';
  for (let y = 0; y < N; y += 64) {
    g.strokeRect(-2, y + 0.5, N + 4, 64);
    for (let x = (y / 64) % 2 ? 40 : 0; x < N; x += 85) {
      g.beginPath();
      g.moveTo(x + 0.5, y);
      g.lineTo(x + 0.5, y + 64);
      g.stroke();
    }
  }
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * N;
    const y = Math.random() * N;
    const len = 14 + Math.random() * 44;
    const streak = g.createLinearGradient(0, y, 0, y + len);
    streak.addColorStop(0, `rgba(120,72,40,${0.12 + Math.random() * 0.2})`);
    streak.addColorStop(1, 'rgba(120,72,40,0)');
    g.fillStyle = streak;
    g.fillRect(x, y, 1 + Math.random() * 3, len);
  }
  paint = painted(cv);
  paint.wrapS = paint.wrapT = THREE.RepeatWrapping;
  paint.colorSpace = THREE.SRGBColorSpace;
  paint.anisotropy = 4;
  return paint;
}

const shapes = {};
export function shapeOf(type) {
  if (!shapes[type]) {
    const kit = new Kit();
    const more = BUILD[type](kit, SHIPS[type].len * C * 0.94);
    shapes[type] = { geo: kit.build(), ...more };
    shapes[type].geo.userData.keep = true;
  }
  return shapes[type];
}

let foam = null;
function foamTexture() {
  if (foam) return foam;
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 64;
  const g = cv.getContext('2d');
  g.filter = 'blur(3px)';
  for (let i = 0; i < 260; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 0.84 + Math.random() * 0.12;
    g.fillStyle = `rgba(255,255,255,${0.1 + Math.random() * 0.35})`;
    g.beginPath();
    g.ellipse(128 + Math.cos(a) * 118 * r, 32 + Math.sin(a) * 27 * r, 3 + Math.random() * 7, 1.5 + Math.random() * 2, 0, 0, 7);
    g.fill();
  }
  foam = painted(cv);
  foam.colorSpace = THREE.SRGBColorSpace;
  return foam;
}

// One ship, ready to put in the water. userData.body rocks and sinks; the foam stays on the surface.
export function makeShip(type) {
  const { geo, radar } = shapeOf(type);
  const root = new THREE.Group();
  const body = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: paintTexture(), roughness: 0.62, metalness: 0.28 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = mesh.receiveShadow = true;
  body.add(mesh);
  let dish = null;
  if (radar) {
    const [x, y, z, size] = radar;
    dish = new THREE.Mesh(new THREE.BoxGeometry(0.03, size * 0.34, size), new THREE.MeshStandardMaterial({ color: LIGHT, roughness: 0.6 }));
    dish.position.set(x, y, z);
    body.add(dish);
  }
  const L = SHIPS[type].len * C;
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(L * 1.06, 1.75).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: foamTexture(), transparent: true, opacity: 0.55, depthWrite: false }));
  ring.position.y = 0.1;
  ring.renderOrder = 1;
  root.add(body, ring);
  root.userData = { type, body, mat, dish, ring, phase: Math.random() * 9 };
  return root;
}

export function makeMissile(big = false) {
  const kit = new Kit();
  const s = big ? 1.7 : 1;
  kit.add(new THREE.CylinderGeometry(0.075 * s, 0.075 * s, 0.9 * s, 12), WHITE);
  kit.add(new THREE.ConeGeometry(0.075 * s, 0.26 * s, 12).translate(0, 0.58 * s, 0), big ? 0xc23b2c : DARK);
  for (let i = 0; i < 4; i++) kit.add(new THREE.BoxGeometry(0.22 * s, 0.2 * s, 0.014).translate(0.12 * s, -0.36 * s, 0).rotateY((i * Math.PI) / 2), DARK);
  return new THREE.Mesh(kit.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.4 }));
}

// Where a side's missiles come from: a launch platform next to its ocean, with its color on top.
export function makePlatform(color) {
  const kit = new Kit();
  kit.tube(0.8, 0.95, 0.5, 0, -0.25, 0, DARK, 20);
  kit.tube(0.95, 0.95, 0.06, 0, 0.25, 0, 0xf0c040, 20);
  kit.tube(0.86, 0.86, 0.08, 0, 0.26, 0, DECK, 20);
  kit.box(0.7, 0.5, 0.52, -0.05, 0.4, 0, LIGHT, 0.08, 0.1);
  for (let i = 0; i < 4; i++) kit.add(new THREE.CylinderGeometry(0.1, 0.1, 0.7, 10).rotateZ(-0.35).translate((i % 2) * 0.26 - 0.08, 0.95, i < 2 ? 0.13 : -0.13), GRAY);
  kit.bar(0.025, [-0.6, 0.3, 0.45], [-0.6, 1.9, 0.45], WHITE);
  kit.box(0.62, 0.36, 0.015, -0.28, 1.5, 0.45, color);
  const m = new THREE.Mesh(kit.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.25 }));
  m.castShadow = true;
  return m;
}
