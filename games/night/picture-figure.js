// The figures that are built after a picture of their front, side and back (figures.js). Every corner wears the very spot of
// the picture it stands for, so the picture is seen from the front and from behind, and in between it goes around.
// The sheets come from art/night-figures.py. They have the joints of the game's Creature, so they walk and breathe like one.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Figure } from './creature.js';
import { FIGURES } from './figures.js';
import sheets from './sheets.json';

const lerp = (a, b, k) => a + (b - a) * k;
// Around something round, the picture is squeezed together at the edges. Halfway undone, so it isn't smeared there.
const spread = (a) => (Math.sin(a) + a / (Math.PI / 2)) / 2;

function raw(p, t, ix) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
  g.setIndex(ix);
  return g.toNonIndexed();
}
// A sheet of corners: f(u, v) gives [x, y, z, [u, v] on the sheet]
function sheet(cols, rows, f) {
  const [p, t, ix] = [[], [], []];
  for (let r = 0; r <= rows; r++)
    for (let c = 0; c <= cols; c++) {
      const [x, y, z, q] = f(c / cols, r / rows);
      p.push(x, y, z);
      t.push(...q);
    }
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c;
      const b = a + cols + 1;
      ix.push(a, b, a + 1, b, b + 1, a + 1);
    }
  return raw(p, t, ix);
}
const flip = (g) => {
  // the other side: mirrored, and turned the right way out again
  const m = g.clone().scale(-1, 1, 1);
  for (const k of ['position', 'uv']) {
    const { array: a, itemSize: n } = m.attributes[k];
    for (let i = 0; i < a.length; i += n * 3) for (let j = 0; j < n; j++) [a[i + j], a[i + n + j]] = [a[i + n + j], a[i + j]];
  }
  return m;
};

export class PictureFigure extends Figure {
  constructor(who, color, wardrobe) {
    super(who, wardrobe);
    const F = (this.shape = FIGURES[who]);
    const S = F.scale;
    const at = sheets[who];
    const X = (x) => x / S;
    const Y = (py) => (F.ground - py) / S;
    // Where a spot is on the sheet. half: the left half of the front, for both sides
    const spot = (view, px, py) => {
      const [x0, y0, x, y] = at[view];
      return [(x + (px - x0) * sheets.scale) / at.size[0], 1 - (y + (py - y0) * sheets.scale) / at.size[1]];
    };
    const uv = (view, x, py) => {
      if (view === 'rope') return spot('back', F.back + ((x * 0.4) % 90), F.rope + ((py % 10) - 5) * 0.6);
      if (view === 'front') return spot(view, F.front + x, py);
      if (view === 'half') return spot('front', F.front - Math.abs(x), py);
      if (view === 'back') return spot(view, F.back - x, py);
      return spot(view, (view.endsWith('F') ? F.front : F.back) - Math.abs(x), py);
    };
    const joint = (p, x, y, z) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      p.add(g);
      g.geos = [];
      return g;
    };
    const add = (j, ...geos) => j.geos.push(...geos.flat());
    // Round about, from the front half and the back half
    const round = (rows, skin, { n = 10, mid = 0, open = 0, low = 2000, inset = 1 } = {}) =>
      [0, 1].flatMap((k) => {
        if (!skin[k]) return [];
        const dir = k ? -1 : 1;
        const half = (from, to, m) =>
          sheet(m, rows.length - 1, (u, v) => {
            const [py, w, f, b] = rows[Math.round(v * (rows.length - 1))];
            const a = lerp(from, to, u);
            const x = Math.sin(a) * w * dir;
            return [X(x), Y(py), X(mid + Math.cos(a) * (k ? -b : f)), uv(skin[k], spread(a) * (w - 4) * inset * dir, py > low ? 2 * low - py : py)];
          });
        const q = Math.PI / 2;
        return open && !k ? [half(-q, -open, 4), half(open, q, 4)] : half(-q, q, n);
      });
    // A tube through points [x, py, z, thickness, thickness front to back]
    const tube = (points, n, view = 'half') => {
      const pts = points.map(([x, py, z]) => new THREE.Vector3(X(x), Y(py), X(z)));
      return sheet(n, points.length - 1, (u, v) => {
        const i = Math.round(v * (points.length - 1));
        const d = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize();
        const x = (Math.abs(d.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0)).cross(d).normalize();
        const z = d.clone().cross(x);
        const t = -u * Math.PI * 2;
        const [r, r2 = r] = points[i].slice(3).map(X);
        const o = x.multiplyScalar(Math.cos(t) * r).addScaledVector(z, Math.sin(t) * r2);
        const [px, py, pz] = points[i];
        const [qx, qy, qz] = [o.x, o.y, o.z].map((k) => k * S * 0.8);
        const q = pts[i].clone().add(o);
        return [q.x, q.y, q.z, view === 'side' ? spot('side', F.side + pz + qz, py - qy) : uv(view, px + qx, py - qy)];
      });
    };
    const pair = (g) => [g, flip(g)];

    // Everything is first made where it is in the picture, and then moved to its joint.
    const hip = (this.hip = joint(this.group, 0, 0, 0));
    const torso = (this.torso = joint(hip, 0, 0.5, 0));
    const neck = F.head.rows[0][0];
    const head = (this.head = joint(torso, 0, Y(neck) - 0.5, 0));
    const hang = Y((F.shells.find((s) => s.on) ?? F.shells[0]).rows[0][0]);
    const wing = (this.wing = joint(torso, 0, hang - 0.5, -0.15));

    if (F.body) add(torso, round(F.body, F.skin ?? ['front', 'front']));
    add(head, round(F.head.rows, F.head.skin, F.head));
    if (F.top) add(head, round(F.top.rows, F.top.skin));
    if (F.mask) add(head, this.carve(F.mask, X, Y, uv));
    for (const { around, front, back, skin, behind = skin } of F.fans ?? []) {
      const side = (middle, view, turn) => {
        const all = [middle, ...around];
        const ix = around.flatMap((_, i) => (turn ? [0, ((i + 1) % around.length) + 1, i + 1] : [0, i + 1, ((i + 1) % around.length) + 1]));
        return raw(all.flatMap(([x, y, z]) => [X(x), Y(y), X(z)]), all.flatMap(([x, y]) => uv(view, lerp(middle[0], x, 0.94), lerp(middle[1], y, 0.96))), ix);
      };
      add(head, pair(side(front, skin, true)), pair(side(back, behind, false)));
    }
    (F.horns ?? []).forEach((h) => add(head, pair(tube(h, 6))));
    (F.pots ?? []).forEach((h) => add(head, tube(h, 9)));
    if (F.beak) add(head, tube(F.beak, 5));
    (F.ropes ?? []).forEach((r) => add(r[0][1] < neck - 60 && r[0][1] < 500 ? head : torso, pair(tube(r, 5, 'rope'))));
    if (F.hood) {
      const { front, side, back, wide, deep } = F.hood;
      const edge = (a, k) => {
        const c = Math.cos(a);
        return c > 0 ? lerp(side[k], front[k], c ** 1.7) : lerp(side[k], back[k], (-c) ** 1.4);
      };
      // Seen from above it's a ring, and cut through it's a fat arch: up on the inside, over the top, and down on the outside.
      const arch = [[-46, 0.35], [-26, 0.02], [-6, 0.06], [0, 0.4], [-3, 0.72], [-30, 1]];
      for (const k of [0, 1])
        add(torso, sheet(12, arch.length - 1, (u, v) => {
          const [out, down] = arch[Math.round(v * (arch.length - 1))];
          const a = (u - 0.5) * Math.PI;
          const real = k ? Math.PI - a : a;
          const py = lerp(edge(real, 0), edge(real, 1), down);
          const z = k ? -deep[1] : deep[0];
          const seen = spread(a) * (wide + out * 0.3 - 6) * (k ? -1 : 1);
          return [X(Math.sin(real) * (wide + out)), Y(py), X(Math.cos(a) * (z + out * Math.sign(z))), uv(k ? 'back' : 'front', seen, Math.max(edge(real, 0) + 5, py))];
        }));
    }
    for (const s of F.shells) add(s.on === 'wing' ? wing : torso, round(s.rows, [s.front, s.back], { n: 14 }));
    if (F.collar) add(torso, round(F.collar.rows, ['half', 'back'], { open: F.collar.open }));
    if (F.trinket) {
      add(torso, F.trinket.ropes.map((r) => tube(r, 4, 'front')));
      for (const [x, py, z, r] of F.trinket.pans)
        add(torso, sheet(8, 2, (u, v) => {
          const a = -u * Math.PI * 2;
          const w = r * [0.35, 1, 0.05][Math.round(v * 2)];
          const y = py + [26, 0, 6][Math.round(v * 2)];
          return [X(x + Math.cos(a) * w), Y(y), X(z + Math.sin(a) * w), uv('front', x + Math.cos(a) * w * 0.9, py + 6 + v * 12)];
        }));
    }
    if (F.tail) {
      const [x, py, z] = F.tail[0];
      this.tail = joint(hip, X(x), Y(py), X(z));
      add(this.tail, tube(F.tail, 8, 'side'));
    }

    // ---- arms and legs
    this.limbs = [1, -1].map((s) => {
      const side = (g) => (s > 0 ? g : flip(g));
      const limb = (p, from, points, n) => {
        const [x, py, z] = points[0];
        const j = joint(p, 0, 0, 0);
        j.home = [X(x) * s, Y(py), X(z)];
        j.position.set(...j.home.map((v, k) => v - from[k]));
        add(j, side(tube(points, n)));
        return j;
      };
      const arm = limb(torso, [0, 0.5, 0], F.arm, 8);
      const fore = limb(arm, arm.home, F.fore, 8);
      const wide = who === 'stone' ? 34 : who === 'seeker' ? 14 : 27;
      for (const q of [-1, 0, 1]) add(fore, side(tube(F.fingers.map(([x, y, z, r]) => [x, y, z + q * wide, r]), 5)));
      add(fore, side(tube(F.thumb, 5)));
      const leg = limb(hip, [0, 0, 0], F.leg, 9);
      const shin = limb(leg, leg.home, F.shin, 9);
      const ankle = F.shin.at(-1);
      const foot = joint(shin, X(ankle[0]) * s - shin.home[0], Y(ankle[1] - 15) - shin.home[1], X(ankle[2]) - shin.home[2]);
      add(foot, side(tube(F.foot, 8)), F.toes.map((t) => side(tube(t, 5))));
      if (F.webs) {
        const tips = F.toes.map((t) => t.at(-1));
        const [x, y, z] = F.foot.at(-1);
        const p = [[x, y - 4, z - 30], ...tips.map(([a, b, c]) => [lerp(x, a, 0.8), b - 8, lerp(z, c, 0.72)])];
        add(foot, side(raw(p.flatMap(([a, b, c]) => [X(a), Y(b), X(c)]), p.flatMap(([a, b]) => uv('half', a, b - 6)), [0, 1, 2, 0, 2, 3])));
      }
      return { s, arm, fore, leg, shin, foot };
    });
    // ---- open wings, for flying. They're there instead of the arms then.
    if (F.fly) {
      const { front, scale, ground, at: turn, box } = F.fly;
      const [hx, hy] = [turn[0] / scale, (ground - turn[1]) / scale];
      this.flaps = [1, -1].map((s) => {
        const j = joint(torso, hx * s, hy - 0.5, -0.12);
        const g = sheet(7, 6, (u, v) => {
          const [px, py] = [lerp(box[2], box[0], u), lerp(box[1], box[3], v)];
          return [(front - px) / scale, (ground - py) / scale, -0.12 - 0.12 * Math.sin(u * 2.4) + 0.05 * v, spot('fly', px, py)];
        });
        add(j, s > 0 ? g : flip(g));
        j.visible = false;
        return Object.assign(j, { s });
      });
    }

    // Every joint is one mesh.
    const wear = this.surfaces().sheet;
    this.group.updateMatrixWorld(true);
    this.group.traverse((j) => {
      if (!j.geos?.length) return;
      const g = mergeGeometries(j.geos);
      const w = j.getWorldPosition(new THREE.Vector3());
      g.translate(-w.x, -w.y, -w.z).computeVertexNormals();
      const mesh = new THREE.Mesh(g, wear);
      mesh.userData = { surface: 'sheet', home: j };
      this.meshes.push(mesh);
    });
    this.meshes.forEach((mesh) => mesh.userData.home.add(mesh));
    if (F.gem) this.necklace(color, joint(torso, X(F.gem[0]), Y(F.gem[1]) - 0.5, X(F.gem[2]) + 0.02));
  }
  // The mask: corners with a depth, joined into triangles, and a rim that goes back to the head
  carve({ points, around }, X, Y, uv) {
    const right = Object.values(points);
    const all = [...right, ...right.filter(([x]) => x).map(([x, y, z]) => [-x, y, z])];
    const edge = around.map((k) => points[k]);
    const ring = [...edge, ...edge.filter(([x]) => x).reverse().map(([x, y, z]) => [-x, y, z])];
    const inside = (x, y) => ring.reduce((odd, [ax, ay], i) => {
      const [bx, by] = ring[(i + 1) % ring.length];
      return (ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !odd : odd;
    }, false);
    const face = raw(all.flatMap(([x, y, z]) => [X(x), Y(y), X(z)]), all.flatMap(([x, y]) => uv('front', x * 0.97, lerp(y, 450, 0.02))), triangles(all).filter((t) => inside((all[t[0]][0] + all[t[1]][0] + all[t[2]][0]) / 3, (all[t[0]][1] + all[t[1]][1] + all[t[2]][1]) / 3)).flat());
    const rim = sheet(ring.length, 1, (u, v) => {
      const [x, y, z] = ring[Math.round(u * ring.length) % ring.length];
      return [X(x) * (1 - v * 0.05), Y(y), X(z - v * 48), uv('front', x * 0.92, lerp(y, 450, 0.05))];
    });
    return [face, rim];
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
  surfaces(frozen = false) {
    return this.wardrobe.sheet(this.who, frozen);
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
  }
}

// Joins corners into triangles without long thin ones (Delaunay): a triangle stays when no other corner is in its circle.
function triangles(p) {
  const out = [];
  for (let a = 0; a < p.length; a++)
    for (let b = a + 1; b < p.length; b++)
      for (let c = b + 1; c < p.length; c++) {
        const [[ax, ay], [bx, by], [cx, cy]] = [p[a], p[b], p[c]];
        const d = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
        if (Math.abs(d) < 2) continue;
        const [b2, c2] = [(bx - ax) ** 2 + (by - ay) ** 2, (cx - ax) ** 2 + (cy - ay) ** 2];
        const ux = ((cy - ay) * b2 - (by - ay) * c2) / (2 * d);
        const uy = ((bx - ax) * c2 - (cx - ax) * b2) / (2 * d);
        const r = ux * ux + uy * uy;
        if (p.some(([x, y], i) => i !== a && i !== b && i !== c && (x - ax - ux) ** 2 + (y - ay - uy) ** 2 < r - 1e-6 * r)) continue;
        out.push(d > 0 ? [a, c, b] : [a, b, c]); // the picture's y goes down
      }
  return out;
}
