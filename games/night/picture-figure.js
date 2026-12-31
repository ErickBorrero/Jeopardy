// The figures that are built after a picture of their front, side and back (figures.js says where everything is in it). Every
// corner wears the very spot of the picture it stands for, so the picture is seen from the front and from behind, and in between
// it goes around. The sheets come from art/night-figures.py. All pieces of a figure are one mesh that bends at its joints (skin.js).
import * as THREE from 'three';
import { Figure } from './creature.js';
import { FIGURES } from './figures.js';
import { along, flip, lerp, ring, sheet, smooth, spread, through, turnOver } from './shapes.js';
import { dress } from './skin.js';
import sheets from './sheets.json';

// What each one is made of, and how long its fur is
const MADE = {
  fox: { head: 'fur', limbs: 'fur', hands: 'fur', ears: 0.032, headFur: (a, py) => 0.05 + 0.075 * smooth(490, 580, py) * smooth(0.5, 1.4, Math.abs(a)) - 0.02 * smooth(660, 700, py), limbFur: 0.052, glow: 1 },
  raven: { head: 'bark', body: 'bark', limbs: 'bark', hands: 'bark', headFur: () => 0, limbFur: 0 },
  bat: { head: 'bark', body: 'bark', limbs: 'bark', hands: 'bark', ears: 0.012, headFur: () => 0, limbFur: 0 },
  frog: { head: 'wet', body: 'wet', limbs: 'wet', hands: 'wet', headFur: () => 0, limbFur: 0 },
  stone: { head: 'rock', body: 'rock', limbs: 'rock', hands: 'rock', headFur: () => 0, limbFur: 0, glow: 2 },
  seeker: { head: 'bone', body: 'bone', limbs: 'bone', hands: 'bone', headFur: () => 0, limbFur: 0 },
};

export class PictureFigure extends Figure {
  constructor(who, color, glow) {
    super(who, glow);
    const F = (this.shape = FIGURES[who]);
    const M = MADE[who];
    const S = F.scale;
    const at = sheets[who];
    const X = (x) => x / S;
    const Y = (py) => (F.ground - py) / S;
    const spot = (view, px, py) => {
      const [x0, y0, x, y] = at[view];
      return [(x + (px - x0) * sheets.scale) / at.size[0], 1 - (y + (py - y0) * sheets.scale) / at.size[1]];
    };
    const uv = (view, x, py) => {
      if (view === 'front') return spot(view, F.front + x, py);
      if (view === 'half') return spot('front', F.front - Math.abs(x), py);
      if (view === 'back') return spot(view, F.back - x, py);
      return spot(view, (view.endsWith('F') ? F.front : F.back) - Math.abs(x), py);
    };
    const joint = (p, x, y, z) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      p.add(g);
      g.geos = {};
      return g;
    };
    const add = (j, kind, ...geos) => (j.geos[kind] ??= []).push(...geos.flat());
    const q = Math.PI / 2;
    // Round about, from the front half and the back half
    const round = (rows, skin, { n = 26, m = 40, inset = 1, mid = 0, open = 0, low = 2000, fur = () => 0, fold = () => 0, comb = 1 } = {}) =>
      [0, 1].flatMap((k) => {
        if (!skin[k]) return [];
        const dir = k ? -1 : 1;
        const half = (from, to, n) => sheet(n, m, (u, v) => {
          const [py, w, f, b] = along(rows, v).map((x, i) => (i ? Math.max(1, x) : x));
          const a = lerp(from, to, u);
          const real = k ? Math.PI - a : a;
          const out = 1 + fold(real, v);
          return [X(Math.sin(a) * w * dir * out), Y(py), X(mid + Math.cos(a) * (k ? -b : f) * out), uv(skin[k], spread(a) * (w - 4) * inset * dir, py > low ? 2 * low - py : py), fur(a, py, k)];
        }, comb);
        return open && !k ? [half(-q, -open, 10), half(open, q, 10)] : [half(-q, q, n)];
      });
    // A tube through points, with soft bends
    const tube = (points, n, view = 'half', { m = points.length * 6, fur = () => 0, color = null } = {}) => {
      const pts = points.map(([x, y, z, r, r2 = r]) => [x, y, z, r, r2]);
      const mid = (v) => { const [x, py, z] = along(pts, v); return new THREE.Vector3(X(x), Y(py), X(z)); };
      let last = null;
      const frames = Array.from({ length: m + 1 }, (_, i) => {
        const v = i / m;
        const d = mid(Math.min(1, v + 0.02)).sub(mid(Math.max(0, v - 0.02))).normalize();
        const x = (last ? last.clone().addScaledVector(d, -last.dot(d)) : (Math.abs(d.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0)).cross(d)).normalize();
        last = x;
        return [x, d.clone().cross(x)];
      });
      return sheet(n, m, (u, v) => {
        const p = along(pts, v);
        const [x, z] = frames[Math.round(v * m)];
        const t = -u * Math.PI * 2;
        // Round ends
        const cap = v > 0.94 ? Math.sqrt(Math.max(0, 1 - ((v - 0.94) / 0.06) ** 2)) : 1;
        const [r, r2] = [X(Math.max(0.5, p[3])) * cap, X(Math.max(0.5, p[4])) * cap];
        const o = x.clone().multiplyScalar(Math.cos(t) * r).addScaledVector(z, Math.sin(t) * r2);
        const [qx, qy, qz] = [o.x, o.y, o.z].map((k) => k * S * 0.8);
        const c = mid(v).add(o);
        return [c.x, c.y, c.z, color ?? (view === 'side' ? spot('side', F.side + Math.max(-455, p[2] * 0.95 + qz * 0.8), p[1] - qy * 0.75) : uv(view, p[0] + qx, p[1] - qy)), fur(v, u)];
      });
    };
    const pair = (g) => [g, flip(g)];

    const hip = (this.hip = joint(this.group, 0, 0, 0));
    const torso = (this.torso = joint(hip, 0, 0.5, 0));
    const neck = F.head.rows[0][0];
    const head = (this.head = joint(torso, 0, Y(neck) - 0.5, 0));
    const hang = Y((F.shells.find((s) => s.on) ?? F.shells[0]).rows[0][0]);
    const wing = (this.wing = joint(torso, 0, hang - 0.5, -0.15));

    if (F.body) add(torso, M.body, round(F.body, F.skin ?? ['front', 'front'], { n: 20, m: 30 }).map(turnOver));
    add(head, M.head, round(F.head.rows, F.head.skin, { ...F.head, n: 20, m: 30, comb: -1, fur: M.headFur }).map(turnOver));
    if (F.top) add(head, M.head, round(F.top.rows, F.top.skin, { n: 18, m: 14 }).map(turnOver));
    // Ears: a soft cup
    for (const { around, front, back, skin, behind = skin } of F.fans ?? []) {
      const cup = (middle, view, fur, deep) =>
        sheet(48, 8, (u, v) => {
          const [ex, ey, ez] = ring(around, u);
          const k = 1 - v;
          const z = lerp(middle[2], ez, k ** 1.6) + deep * Math.sin(k * Math.PI) * 6;
          const [x, y] = [lerp(middle[0], ex, k), lerp(middle[1], ey, k)];
          return [X(x), Y(y), X(z), uv(view, lerp(middle[0], ex, 0.93 * k), lerp(middle[1], ey, 0.95 * k)), fur * (1 - k ** 6) + (fur ? 0.004 : 0)];
        }, -1);
      add(head, 'skin', pair(turnOver(cup([front[0], front[1], front[2] - 26], skin, 0, -1))));
      add(head, 'fur', pair(turnOver(cup(back, behind, M.ears, -1))));
    }
    if (F.mask) add(head, 'mask', this.carve(F.mask, X, Y, uv));
    (F.horns ?? []).forEach((h) => add(head, who === 'stone' ? 'rock' : 'horn', pair(tube(h, 9, 'half', { m: h.length * 3 }))));
    (F.pots ?? []).forEach((h) => add(head, 'rock', tube(h, 22)));
    if (F.beak) add(head, 'horn', tube(F.beak, 10));
    (F.ropes ?? []).forEach((r) => add(r[0][1] < neck - 60 && r[0][1] < 500 ? head : torso, 'cord', pair(tube(r, 8))));

    // The hood: a fat roll of cloth, in soft folds
    if (F.hood) {
      const { front, side, back, wide, deep } = F.hood;
      const edge = (a, k) => {
        const c = Math.cos(a);
        return c > 0 ? lerp(side[k], front[k], c ** 1.7) : lerp(side[k], back[k], (-c) ** 1.4);
      };
      const arch = [[-46, 0.35], [-26, 0.02], [-6, 0.06], [0, 0.4], [-3, 0.72], [-30, 1]];
      for (const k of [0, 1])
        add(torso, 'cloth', sheet(48, 22, (u, v) => {
          const a = (u - 0.5) * Math.PI;
          const real = k ? Math.PI - a : a;
          const [out0, down] = along(arch, v);
          const out = out0 + Math.sin(down * 11 + Math.cos(real) * 3) * 5 * smooth(0, 0.2, v) * smooth(1, 0.8, v);
          const py = lerp(edge(real, 0), edge(real, 1), down);
          const z = k ? -deep[1] : deep[0];
          const seen = 0.9 * spread(a) * (wide + out * 0.3 - 6) * (k ? -1 : 1);
          return [X(Math.sin(real) * (wide + out)), Y(py), X(Math.cos(a) * (z + out * Math.sign(z))), uv(k ? 'back' : 'front', seen, Math.max(edge(real, 0) + 5, py))];
        }));
    }
    // The coat and the cape: they fall in folds that get deeper further down.
    F.shells.forEach((s, i) => add(s.on === 'wing' ? wing : torso, 'cloth', round(s.rows, [s.front, s.back], {
      n: 44, m: 26, inset: 0.94,
      fold: (a, v) => (Math.sin(a * 9 + i * 2) * 0.6 + Math.sin(a * 15 + 1 + i) * 0.4) * (i ? 0.03 : 0.045) * v * v * (0.35 + 0.65 * Math.min(1, Math.abs(Math.sin(a)) + 0.25)),
    })));
    if (F.collar) add(torso, 'cloth', round(F.collar.rows, ['half', 'back'], { open: F.collar.open, n: 24, m: 12 }).map(turnOver));
    for (const r of F.trinket?.ropes ?? []) add(torso, 'metal', tube(r, 8, 'front'));
    for (const [x, py, z, r] of F.trinket?.pans ?? [])
      add(torso, 'metal', sheet(32, 10, (u, v) => {
        const a = -u * Math.PI * 2;
        const w = v < 0.1 ? r * lerp(1.08, 1, v * 10) : r * Math.cos(((v - 0.1) / 0.9) * q);
        return [X(x + Math.cos(a) * w), Y(py + (v < 0.1 ? 0 : Math.sin(((v - 0.1) / 0.9) * q) * 26)), X(z + Math.sin(a) * w), [0, 0]];
      }));
    if (F.tail) {
      const [x, py, z] = F.tail[0];
      this.tail = joint(hip, X(x), Y(py), X(z));
      add(this.tail, 'fur', tube(F.tail.map(([x, y, z, r]) => [x, y, z, r * 0.8]), 18, 'side', { m: 24, fur: (v) => 0.05 + 0.09 * Math.sin(Math.min(1, v * 1.15) * Math.PI * 0.75) }));
    }
    this.limbs = [1, -1].map((s) => {
      const side = (g) => (s > 0 ? g : flip(g));
      const limb = (p, from, points, n, fur) => {
        const [x, py, z] = points[0];
        const j = joint(p, 0, 0, 0);
        j.home = [X(x) * s, Y(py), X(z)];
        j.position.set(...j.home.map((v, k) => v - from[k]));
        add(j, M.limbs, side(tube(points, n - 4, 'half', { m: 14, fur })));
        return j;
      };
      const arm = limb(torso, [0, 0.5, 0], F.arm, 18, () => M.limbFur);
      const fore = limb(arm, arm.home, F.fore, 18, (v) => M.limbFur * (1 - smooth(0.35, 0.8, v)));
      const wide = who === 'stone' ? 32 : who === 'seeker' ? 14 : 25;
      for (const k of [-1, 0, 1]) add(fore, M.hands, side(tube(F.fingers.map(([x, y, z, r]) => [x, y, z + k * wide + (k ? 0 : 3), r * 1.05 + 1]), 8, 'half', { m: 9 })));
      add(fore, M.hands, side(tube(F.thumb.map(([x, y, z, r]) => [x, y, z, r + 1]), 8, 'half', { m: 9 })));
      const leg = limb(hip, [0, 0, 0], F.leg, 20, () => M.limbFur);
      const shin = limb(leg, leg.home, F.shin, 20, (v) => M.limbFur * (1 - 0.75 * smooth(0.5, 1, v)));
      const ankle = F.shin.at(-1);
      const foot = joint(shin, X(ankle[0]) * s - shin.home[0], Y(ankle[1] - 15) - shin.home[1], X(ankle[2]) - shin.home[2]);
      const pad = (g) => side(g);
      add(foot, M.hands, pad(tube(F.foot, 14, 'half', { m: 12, fur: () => M.limbFur * 0.25 })), F.toes.map((t) => pad(tube(t.map(([x, y, z, r]) => [x, y, z, r * 1.15]), 8, 'half', { m: 9 }))));
      if (F.webs) {
        // The skin between the toes
        const tips = F.toes.map((t) => t.at(-1));
        const [x, y, z] = F.foot.at(-1);
        add(foot, 'wet', side(sheet(12, 5, (u, v) => {
          const [a, b, c] = along(tips, u);
          const k = v * (0.92 - 0.14 * Math.sin(u * Math.PI * 2) ** 2);
          const [px, py, pz] = [lerp(x, a, k), lerp(y - 4, b - 6, k), lerp(z - 30, c, k)];
          return [X(px), Y(py), X(pz), uv('half', px, py - 6)];
        })));
      }
      return { s, arm, fore, leg, shin, foot };
    });

    // ---- open wings, for flying. They're there instead of the arms then.
    if (F.fly) {
      const { front, scale, ground, at: turn, box } = F.fly;
      const [hx, hy] = [turn[0] / scale, (ground - turn[1]) / scale];
      this.flaps = [1, -1].map((s) => {
        const j = joint(torso, hx * s, hy - 0.5, -0.12);
        const g = sheet(16, 12, (u, v) => {
          const [px, py] = [lerp(box[2], box[0], u), lerp(box[1], box[3], v)];
          return [(front - px) / scale, (ground - py) / scale, -0.12 - 0.12 * Math.sin(u * 2.4) + 0.05 * v, spot('fly', px, py)];
        });
        add(j, 'cloth', s > 0 ? g : flip(g));
        j.visible = false;
        return Object.assign(j, { s });
      });
    }
    // The necklace hangs on a joint of its own, and isn't part of the one mesh.
    const gem = F.gem && joint(torso, X(F.gem[0]), Y(F.gem[1]) - 0.5, X(F.gem[2]) + 0.02);
    if (gem) delete gem.geos;
    dress(this, who, { glow: M.glow });
    this.tuck();
    if (gem) {
      this.necklace(color, gem);
    }
  }
  // The mask: one soft surface through the same corners, with a round edge
  carve({ points, around }, X, Y, uv) {
    const right = Object.values(points);
    const all = [...right, ...right.filter(([x]) => x).map(([x, y, z]) => [-x, y, z])];
    const depth = through(all);
    const edge = around.map((k) => points[k]);
    const rim = [...edge, ...edge.filter(([x]) => x).reverse().map(([x, y, z]) => [-x, y, z])];
    const [cx, cy] = [0, (Math.min(...rim.map((p) => p[1])) + Math.max(...rim.map((p) => p[1]))) / 2];
    return turnOver(sheet(72, 30, (u, v) => {
      const [ex, ey] = ring(rim, u);
      const k = v < 0.8 ? (v / 0.8) ** 0.8 : 1;
      const back = v < 0.8 ? 0 : (v - 0.8) / 0.2;
      const x = lerp(cx, ex, k) * (1 + 0.012 * Math.sin(back * Math.PI) - back * 0.04);
      const y = lerp(cy, ey, k);
      const z = depth(lerp(cx, ex, k), y) - (1 - Math.cos(back * Math.PI / 2)) * 60 - 5 * smooth(0.9, 1, k);
      return [X(x), Y(y), X(z), uv('front', lerp(cx, ex, k) * (0.965 - back * 0.13), lerp(y, cy, 0.03 + back * 0.1))];
    }));
  }
  // Holds something up in front with its right hand, that high. Where that hand is then, as seen from its feet.
  hold(high) {
    const { arm, fore } = this.limbs[1];
    const [x, py, z] = this.shape.fingers[2];
    const { scale, ground } = this.shape;
    const hand = new THREE.Vector3(-x / scale, (ground - py) / scale, z / scale).sub(new THREE.Vector3(...fore.home));
    const up = [this.hip, this.torso, arm, fore];
    const where = () => up.reduceRight((v, j) => (j.updateMatrix(), v.applyMatrix4(j.matrix)), hand.clone());
    this.raised ??= -1.5;
    fore.rotation.set(-0.35, 0, 0);
    let at;
    for (let i = 0; i < 3; i++) {
      arm.rotation.set(this.raised, 0, 0.1);
      at = where();
      this.raised = Math.max(-2.6, Math.min(-0.6, this.raised - (high - at.y) * 0.8));
    }
    return at;
  }
  tick(dt, moving, air = false) {
    super.tick(dt, moving, air);
    if (this.frozen) return;
    // Its arms and its cape are made the way they hang, so they turn less.
    this.limbs.forEach((b) => {
      b.arm.rotation.z = 0.05 * b.s;
      b.fore.rotation.x += 0.18;
    });
    this.wing.rotation.x -= air ? 0.45 : 0.05;
    if (this.tail) this.tail.rotation.y -= 0.35;
    const open = Boolean(air && this.flaps);
    this.limbs.forEach((b) => (b.arm.visible = !open));
    this.flaps?.forEach((f) => {
      f.visible = open;
      f.rotation.set(0, 0.25 * f.s * Math.sin(this.t * 13 - 1), Math.sin(this.t * 13) * 0.5 * f.s);
    });
    this.tuck();
  }
  // It's all one mesh, so what's hidden (the wings, or the arms) is only so small that you don't see it.
  tuck() {
    if (this.flaps) [...this.flaps, ...this.limbs.map((b) => b.arm)].forEach((j) => j.scale.setScalar(j.visible ? 1 : 0.001));
  }
}
