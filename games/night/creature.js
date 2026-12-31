// The six children of the night as 3D figures, built after Erick's pictures: bark, moss and stone bodies with a mask each. The
// masks and the skins are pieces of those pictures (public/night/). They stand on 0, look toward +z, and are about 2 high.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { glowTexture, paint, pixels, seeded, speckle, wobbly } from './look.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// Rough, hand-carved edges. The same spot always moves the same way, so no seams open.
function rough(g, a) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 500));
    const h = (n) => {
      const s = Math.sin(k[0] * 12.9 + k[1] * 78.2 + k[2] * 37.7 + n * 11) * 43758.5;
      return (s - Math.floor(s) - 0.5) * 2 * a;
    };
    p.setXYZ(i, p.getX(i) + h(1), p.getY(i) + h(2), p.getZ(i) + h(3));
  }
  return g;
}
function sheet(cols, rows, f) {
  const p = [];
  const u = [];
  const ix = [];
  for (let r = 0; r <= rows; r++)
    for (let c = 0; c <= cols; c++) {
      p.push(...f(c / cols, r / rows, c, r));
      u.push(c / cols, 1 - r / rows);
    }
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c;
      const b = a + cols + 1;
      ix.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  g.setIndex(ix);
  return g;
}
// A tube through points, with its own thickness at each one. Next to nothing makes a claw.
export function tube(points, thick, n = 6) {
  const pts = points.map((p) => V(...p));
  const frames = pts.map((p, i) => {
    const d = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize();
    const x = (Math.abs(d.y) < 0.9 ? V(0, 1, 0) : V(0, 0, 1)).cross(d).normalize();
    return [x, d.clone().cross(x)];
  });
  return sheet(n, pts.length - 1, (a, _, c, r) => {
    const t = -a * Math.PI * 2;
    const R = thick[r] ?? thick.at(-1);
    const [x, y] = frames[r];
    return [0, 1, 2].map((k) => pts[r].getComponent(k) + (x.getComponent(k) * Math.cos(t) + y.getComponent(k) * Math.sin(t)) * R);
  });
}
const lathe = (profile, n) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), n);

// cape: how long it hangs down the back (0: none). skin: what to color the limbs. mask: how wide it is, and where.
const LOOKS = {
  wood: { limb: '#8a7a5c', horn: '#b8946a', cape: 1, collar: '#a89a88', mask: [0.52, 1.4], glowing: 0.35 },
  bat: { limb: '#6b5a48', horn: '#5d4938', cape: 1.05, collar: '#3c4a3c', mask: [0.54, 1.38], ears: '#6d7078', inner: '#3a3238', glowing: 0.35 },
  frog: { limb: '#4f8378', cape: 0.45, collar: '#7c8a35', mask: [0.6, 1.42], fat: 1.12, glowing: 0.3 },
  raven: { limb: '#574a42', horn: '#5a4536', cape: 1.1, collar: '#3a3a46', mask: [0.5, 1.4], beak: true, glowing: 0.35 },
  fox: { limb: '#a8572c', cape: 0.9, collar: '#4a443e', mask: [0.68, 1.38], ears: '#b5592c', inner: '#5b4336', tail: true, big: 1.12, glowing: 0.3 },
  stone: { limb: '#8b8780', cape: 0.6, collar: '#6a5d50', mask: [0.44, 1.42], chimneys: true, fat: 1.1, glowing: 0.3 },
};

// The surfaces of one kind of child. Every figure of that kind shares them.
function clothes(who, grain, frozen) {
  const l = LOOKS[who];
  const rnd = seeded(77);
  const mat = (map, o = {}) => wobbly(new THREE.MeshLambertMaterial({ map, flatShading: true, ...o }), grain);
  const plain = (color, o) => mat(paint(16, 16, speckle([0.82, 1, 0.92, 1.1].map((k) => `#${new THREE.Color(color).multiplyScalar(k).getHexString()}`), rnd)), o);
  const both = { side: THREE.DoubleSide };
  const m = { body: plain('#8a8068'), limb: plain(l.limb), cape: plain(l.collar, both), collar: plain(l.collar), rope: plain('#8d694a'), claw: plain('#9a8265'), horn: plain(l.horn ?? '#8d7a62'), mask: mat(null, { color: '#d9cbb0', side: THREE.DoubleSide, alphaTest: 0.5 }), ear: plain(l.ears ?? '#888', both), inner: plain(l.inner ?? '#444', both), cap: plain('#7f9a4a'), clay: plain('#a8563a'), tip: plain('#d8cbb8') };
  Object.assign(m.body, { emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0 });
  const load = (url, use) => {
    const img = new Image();
    img.onload = () => use(img);
    img.src = url;
  };
  load(`/night/${who}-mask.webp`, (img) => {
    const t = pixels(new THREE.Texture(img));
    t.needsUpdate = true;
    m.mask.map = t;
    m.mask.color.set(frozen ? '#c8dcf4' : '#fff');
    m.mask.customProgramCacheKey = () => 'mask';
    m.mask.needsUpdate = true;
  });
  // Two squares next to each other: the body, and the cape
  load(`/night/${who}-skin.webp`, (img) =>
    [m.body, m.cape].forEach((x, i) => {
      const t = paint(48, 48, (g) => {
        g.drawImage(img, i * 48, 0, 48, 48, 0, 0, 48, 48);
        if (!frozen) return;
        g.fillStyle = 'rgba(190,215,255,0.65)';
        g.fillRect(0, 0, 48, 48);
      });
      if (i === 0) t.repeat.set(3, 1.4);
      else t.repeat.set(4, 1);
      x.map.dispose();
      x.map = t;
    })
  );
  // Frozen in the light: like frost
  if (frozen) Object.values(m).forEach((x) => (x.color.lerp(new THREE.Color('#bcd8ff'), 0.75), x.emissive.set('#31517a')));
  return m;
}

function sheetOf(who, grain, frozen) {
  const m = wobbly(new THREE.MeshLambertMaterial({ map: paint(1, 1, speckle(['#6b5a40'], () => 0)), flatShading: true, side: THREE.DoubleSide, alphaTest: 0.5 }), grain);
  const img = new Image();
  img.onload = () => {
    m.map.dispose();
    m.map = paint(img.width, img.height, (g, w, h) => {
      g.drawImage(img, 0, 0);
      if (!frozen) return;
      // All of it icy blue, and pale like frost. Light and dark stay, so it's still clearly the same child.
      for (const [how, color] of [['color', 'rgba(110,175,205,0.8)'], ['screen', 'rgba(96,124,142,0.75)'], ['destination-in', null]]) {
        g.globalCompositeOperation = how;
        if (!color) g.drawImage(img, 0, 0);
        else (g.fillStyle = color), g.fillRect(0, 0, w, h);
      }
    });
  };
  img.src = `/night/${who}-sheet.webp`;
  if (frozen) m.emissive.set('#31517a');
  return m;
}

export class Wardrobe {
  constructor(grain) {
    Object.assign(this, { grain, kept: {}, glow: glowTexture() });
  }
  get(who, frozen = false) {
    return (this.kept[`${who}${frozen}`] ??= clothes(who, this.grain, frozen));
  }
  // What a child wears that's built after a picture of all its sides: one sheet for everything (sheet-child.js).
  sheet(who, frozen = false) {
    return (this.kept[`${who}-sheet${frozen}`] ??= { sheet: sheetOf(who, this.grain, frozen) });
  }
  dispose() {
    Object.values(this.kept).flatMap(Object.values).forEach((m) => {
      m.map?.dispose();
      m.dispose();
    });
    this.glow.dispose();
  }
}

// What every figure can do, however it's built: its necklace, and walking, breathing, flying and freezing.
export class Figure {
  constructor(who, wardrobe) {
    Object.assign(this, { who, wardrobe, walk: Math.random() * 6, pace: 1, speed: 0, t: Math.random() * 9, frozen: false, meshes: [] });
    this.group = new THREE.Group();
  }
  surfaces(frozen = false) {
    return this.wardrobe.get(this.who, frozen);
  }
  // In the player's color, on this joint
  necklace(color, gem) {
    this.gem = gem;
    this.stone = new THREE.MeshBasicMaterial({ color });
    this.gem.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 0).scale(0.85, 1.25, 0.8), this.stone));
    this.halo = new THREE.SpriteMaterial({ map: this.wardrobe.glow, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85, fog: false });
    const halo = new THREE.Sprite(this.halo);
    halo.scale.setScalar(0.62);
    halo.position.z = 0.08;
    this.gem.add(halo);
    // And a bit of that glow around them, so they can be told apart from behind too
    this.aura = new THREE.SpriteMaterial({ map: this.wardrobe.glow, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.16, fog: false });
    const aura = new THREE.Sprite(this.aura);
    aura.scale.setScalar(2.6);
    aura.position.y = 0.85;
    this.group.add(aura);
  }
  setFrozen(on) {
    if (this.frozen === on) return;
    this.frozen = on;
    const m = this.surfaces(on);
    this.meshes.forEach((x) => (x.material = m[x.userData.surface]));
  }
  // moving: how fast they go, 0 to 1. air: flying
  tick(dt, moving, air = false) {
    this.t += dt;
    // (pace: how fast its legs go. The Seeker's are 0: world.js moves them, one stride from stone to stone.)
    if (!this.frozen) this.speed += (moving - this.speed) * (1 - Math.exp(-9 * dt));
    else this.speed = 0;
    if (this.frozen) return;
    this.walk += dt * this.speed * 9.5 * this.pace;
    const [k, s, t] = [this.speed, Math.sin(this.walk), this.t];
    this.hip.position.y = Math.abs(Math.cos(this.walk)) * 0.045 * k - 0.02 * k;
    this.hip.rotation.set(0, s * 0.1 * k, s * 0.055 * k);
    this.torso.rotation.x = air ? 0.5 : 0.09 * k;
    this.torso.scale.y = 1 + Math.sin(t * 2) * 0.008;
    this.head.rotation.set(-0.05 * k + Math.sin(this.walk * 2) * 0.025 * k, (1 - k) * Math.sin(t * 0.6) * 0.14 - s * 0.08 * k, -s * 0.05 * k);
    for (const b of this.limbs) {
      const w = s * b.s;
      b.leg.rotation.x = -w * 0.62 * k;
      b.shin.rotation.x = Math.max(0, -Math.cos(this.walk) * b.s) * 0.75 * k + 0.05 * k;
      b.foot.rotation.x = -(b.leg.rotation.x + b.shin.rotation.x) * 0.6;
      b.arm.rotation.x = w * 0.5 * k + Math.sin(t * 1.7) * 0.02;
      b.arm.rotation.z = air ? (1.35 + Math.sin(t * 26) * 0.3) * b.s : 0.2 * b.s;
      b.fore.rotation.x = -0.18 - 0.3 * k - Math.max(0, -w) * 0.25 * k;
    }
    if (this.gem) this.gem.rotation.set(Math.sin(this.walk * 2) * 0.14 * k, 0, s * 0.1 * k);
    if (this.halo) this.halo.opacity = 0.75 + Math.sin(t * 2.3) * 0.12;
    this.wing.rotation.set(0.05 + 0.2 * k + Math.sin(this.walk * 2 - 1) * 0.04 * k + Math.sin(t * 1.6) * 0.015 + (air ? 0.7 : 0), 0, Math.sin(this.walk - 1) * 0.05 * k);
    if (this.tail) this.tail.rotation.set(0, Math.sin(t * 1.3) * 0.25 + s * 0.2 * k, 0);
  }
  dispose() {
    this.group.removeFromParent();
    this.meshes.forEach((m) => m.geometry.dispose());
    [this.stone, this.halo, this.aura].forEach((m) => m?.dispose());
  }
}

export class Creature extends Figure {
  constructor(who, color, wardrobe) {
    super(who, wardrobe);
    const l = LOOKS[who];
    const at = (p, x, y, z) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      p.add(g);
      return g;
    };
    const parts = new Map(); // joint → { surface: [shapes] }
    const add = (joint, geo, m, x = 0, y = 0, z = 0) => {
      const g = (geo.index ? geo.toNonIndexed() : geo).translate(x, y, z);
      Object.keys(g.attributes).forEach((k) => !['position', 'uv'].includes(k) && g.deleteAttribute(k));
      if (!parts.has(joint)) parts.set(joint, {});
      (parts.get(joint)[m] ??= []).push(g);
    };
    const fat = l.fat ?? 1;
    const hip = (this.hip = at(this.group, 0, 0, 0));
    const torso = (this.torso = at(hip, 0, 0.5, 0));
    const up = (y) => y - 0.5;
    const profile = [[0.02, 0.4], [0.24, 0.43], [0.36, 0.53], [0.405, 0.68], [0.38, 0.84], [0.31, 1], [0.27, 1.12], [0.2, 1.22]].map(([r, y]) => [r * fat, y]);
    add(torso, rough(lathe(profile.map(([r, y]) => [r, up(y)]), 12), who === 'stone' ? 0.035 : 0.012), 'body');
    // ---- the head
    const head = (this.head = at(torso, 0, up(1.16), 0));
    if (l.big) head.scale.setScalar(l.big);
    const hy = (y) => y - 1.16;
    const wide = who === 'frog' ? 1.18 : 1;
    add(head, rough(lathe([[0.22, 1.08], [0.275, 1.2], [0.29, 1.36], [0.28, 1.52], [0.22, 1.66], [0.01, 1.72]].map(([r, y]) => [r * wide, hy(y) * (who === 'frog' ? 0.9 : 1)]), 11), who === 'stone' ? 0.03 : 0.012), who === 'fox' || who === 'frog' || who === 'stone' ? 'limb' : 'body');
    const [mw, my] = l.mask;
    // The mask bends around the face, with a ridge down the middle.
    add(head, sheet(8, 6, (u, v) => [(u - 0.5) * mw, hy(my) + (0.5 - v) * 0.56, 0.335 - ((u - 0.5) * 2) ** 2 * 0.15 + Math.max(0, 1 - Math.abs(u - 0.5) * 5) * (0.05 + v * 0.05)]), 'mask');
    if (l.beak) add(head, rough(tube([[0, hy(1.42), 0.36], [0.02, hy(1.33), 0.48], [0.03, hy(1.2), 0.53], [0.03, hy(1.12), 0.52]], [0.085, 0.07, 0.04, 0.002], 5), 0.004), 'tip');
    for (const s of [1, -1]) {
      const side = (p) => p.map(([x, y, z]) => [x * s, hy(y), z]);
      if (l.horn) {
        const big = who === 'wood' ? 1 : 0.7;
        add(head, rough(tube(side([[0.13, 1.54, 0.12], [0.23, 1.68, 0.1], [0.36, 1.73, 0.08], [0.44, 1.87, 0.06], [0.385, 2.02, 0.05]]), [0.055, 0.05, 0.042, 0.032, 0.002].map((r) => r * big)), 0.004), 'horn');
        add(head, tube(side([[0.33, 1.72, 0.09], [0.45, 1.71, 0.1], [0.52, 1.8, 0.1]]), [0.035, 0.028, 0.002].map((r) => r * big), 5), 'horn');
        add(head, tube(side([[0.25, 1.4, -0.02], [0.37, 1.45, -0.03], [0.47, 1.46, -0.02]]), [0.024, 0.018, 0.002], 5), 'horn');
      }
      if (l.ears) {
        const tall = who === 'bat' ? 0.44 : 0.36;
        const ear = new THREE.ConeGeometry(0.125, tall, 4).scale(1, 1, 0.45).rotateZ(-0.42 * s).translate(0.215 * s, hy(1.74), 0.06);
        add(head, ear, 'ear');
        add(head, new THREE.ConeGeometry(0.08, tall * 0.75, 3).scale(1, 1, 0.3).rotateZ(-0.42 * s).translate(0.205 * s, hy(1.72), 0.105), 'inner');
      }
      if (l.chimneys) add(head, rough(new THREE.CylinderGeometry(0.075, 0.06, 0.2, 7).rotateZ(-0.5 * s).translate(0.24 * s, hy(1.72), -0.02), 0.006), 'clay');
      if (who === 'frog') add(head, rough(new THREE.IcosahedronGeometry(0.1, 1).translate(0.2 * s, hy(1.6), -0.02), 0.008), 'limb');
      add(head, tube([[0.235, 1.38, 0.19], [0.3, 1.39, 0.08], [0.31, 1.38, -0.08], [0.17, 1.38, -0.27], [0, 1.38, -0.32]].map(([x, y, z]) => [x * s * wide, hy(y), z * wide]), [0.013], 4), 'rope');
    }
    if (l.chimneys) add(head, rough(new THREE.CylinderGeometry(0.1, 0.13, 0.24, 8).translate(0, hy(1.78), 0.02), 0.006), 'clay');
    if (who === 'wood') {
      const cap = lathe([[0.2, -0.06], [0.325, -0.07], [0.355, -0.02], [0.34, 0.05], [0.27, 0.15], [0.15, 0.215], [0.01, 0.235]], 13);
      add(head, rough(cap, 0.01).rotateX(-0.16), 'cap', 0, hy(1.6), -0.045);
      add(head, tube([[0, 0.21, 0], [-0.01, 0.28, 0.01], [-0.05, 0.31, 0.03]], [0.026, 0.02, 0.017], 5), 'cap', 0, hy(1.6), -0.045);
    }
    // ---- a collar, the shoulders of the cape with a ragged edge, and the long part down the back
    const ring = [];
    const thick = [];
    for (let i = 0; i <= 16; i++) {
      const a = 0.26 + (i / 16) * (Math.PI * 2 - 0.52);
      const f = Math.max(0, Math.cos(a));
      ring.push([Math.sin(a) * 0.315, up(1.2 - f ** 2 * 0.17), Math.cos(a) * (0.27 + f * 0.07) - 0.01]);
      thick.push(i === 0 || i === 16 ? 0.02 : 0.075 + (i % 2) * 0.014);
    }
    add(torso, rough(tube(ring, thick, 7), 0.016), 'collar');
    const long = who === 'frog' ? 0.8 : 1;
    add(torso, rough(sheet(28, 3, (u, v, c, r) => {
      const a = 0.2 + u * (Math.PI * 2 - 0.4);
      const f = Math.max(0, Math.cos(a));
      const k = Math.sin(v * 1.45);
      return [Math.sin(a) * (0.26 + k * 0.36 * fat), up(1.17 - f * 0.13 - v * 0.38 * long + (r === 3 ? (c % 2) * 0.12 : 0)), Math.cos(a) * (0.25 + k * 0.24) - 0.02];
    }), 0.012), 'cape');
    this.wing = at(torso, 0, up(1), -0.1);
    if (l.cape > 0.5) add(this.wing, rough(sheet(16, 4, (u, v, c, r) => {
      const a = Math.PI * (0.45 + u * 1.1);
      return [Math.sin(a) * (0.44 + v * 0.17) * fat, -v * 0.68 * l.cape + (r === 4 ? (c % 2) * 0.13 : 0), Math.cos(a) * (0.3 + v * 0.14) + 0.04];
    }), 0.012), 'cape');
    for (const [s, top] of [[1, 1.0], [-1, 0.96]]) {
      if (who === 'stone' || who === 'fox') break;
      const p = [];
      for (let i = 0; i <= 10; i++) {
        const k = i / 10;
        const a = (k - 0.5) * 2.9 * s;
        const y = top - k * 0.36;
        const r = 0.385 * fat - Math.abs(y - 0.7) * 0.25;
        p.push([Math.sin(a) * r, up(y), Math.cos(a) * r]);
      }
      add(torso, tube(p, [0.022], 4), 'rope');
    }
    if (l.tail) {
      this.tail = at(hip, 0, 0.55, -0.32);
      add(this.tail, rough(tube([[0, 0, 0], [0.06, -0.06, -0.2], [0.12, 0.02, -0.42], [0.14, 0.2, -0.56]], [0.06, 0.13, 0.17, 0.12], 7), 0.015), 'limb');
      add(this.tail, rough(tube([[0.14, 0.2, -0.56], [0.13, 0.34, -0.6], [0.1, 0.46, -0.58]], [0.12, 0.08, 0.002], 7), 0.01), 'tip');
    }
    // ---- arms and legs
    this.limbs = [1, -1].map((s) => {
      const arm = at(torso, 0.375 * s * fat, up(0.9), 0.03);
      arm.rotation.z = 0.2 * s;
      const r = who === 'stone' ? 0.03 : 0.008;
      add(arm, rough(tube([[-0.06 * s, 0.06, 0], [0.03 * s, -0.05, 0], [0.07 * s, -0.21, 0]], [0.05, 0.088, 0.07], 7), r), 'limb');
      const fore = at(arm, 0.07 * s, -0.2, 0);
      add(fore, rough(tube([[0, 0.03, 0], [0.01 * s, -0.1, 0.01], [0, -0.22, 0.03]], [0.068, 0.085, 0.06], 7), r), 'limb');
      add(fore, rough(new THREE.IcosahedronGeometry(0.068, 1), 0.01), 'limb', 0, -0.24, 0.035);
      for (const q of [-1, 0, 1]) add(fore, tube([[0, -0.26, q * 0.04 + 0.035], [0.02 * s, -0.33, q * 0.045 + 0.045], [-0.005 * s, -0.39, q * 0.04 + 0.06], [-0.03 * s, -0.44, q * 0.035 + 0.065]], [0.026, 0.026, 0.02, 0.001], 4), 'claw');
      const leg = at(hip, 0.185 * s * fat, 0.52, 0);
      add(leg, rough(tube([[0, 0.06, 0], [0.015 * s, -0.1, 0.015], [0, -0.24, 0.01]], [0.13, 0.125, 0.085], 8), r), 'limb');
      const shin = at(leg, 0, -0.23, 0.01);
      add(shin, rough(tube([[0, 0.04, 0.01], [0, -0.06, 0.005], [0, -0.22, -0.01]], [0.09, 0.098, 0.075], 8), r), 'limb');
      const foot = at(shin, 0, -0.23, 0);
      add(foot, rough(tube([[0, 0.03, -0.08], [0, 0.02, 0.02], [0, -0.005, 0.12]], [0.05, 0.075, 0.05], 7), 0.008), 'limb');
      const toe = who === 'frog' ? 1.35 : 1;
      for (const q of [-1, 0, 1]) add(foot, tube([[q * 0.045, 0.005, 0.07], [q * 0.075 * toe, 0.02, 0.16 * toe], [q * 0.1 * toe, -0.045, (0.25 - Math.abs(q) * 0.03) * toe]], [0.04, 0.032, 0.001], 4), 'claw');
      return { s, arm, fore, leg, shin, foot };
    });
    // Every joint becomes one mesh for each surface, so a figure is a few dozen draws.
    parts.forEach((of, joint) =>
      Object.entries(of).forEach(([m, geos]) => {
        const geo = geos.length > 1 ? mergeGeometries(geos) : geos[0];
        geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, wardrobe.get(who)[m]);
        mesh.userData.surface = m;
        mesh.castShadow = false;
        joint.add(mesh);
        this.meshes.push(mesh);
      })
    );
    this.necklace(color, at(torso, 0, up(0.85), 0.43 * fat));
  }
}
