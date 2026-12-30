// The wooden mask child, built after a picture of its front, side and back. Every surface wears the very spot of the
// picture it stands for: a corner's place in the 3D figure and its place in the picture are the same numbers (pixels of the
// picture at 1125 x 2000, cut into public/night/wood-sheet.webp by art/night-sheet.py). It has the joints of the game's Creature, so it walks and breathes like one.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Figure } from './creature.js';
import shape from './wood-sheet.json';

const S = 318; // pixels of the picture in one unit
const [FRONT, SIDE, BACK, GROUND] = [219, 567, 910, 1322]; // the middle of each view, and the ground
const Y = (py) => (GROUND - py) / S;
const R = (px) => px / S;
const { size, scale, at } = shape;
const uv = (view, px, py) => {
  const [x0, y0, x, y] = at[view];
  return [(x + (px - x0) * scale) / size, 1 - (y + (py - y0) * scale) / size];
};
const lerp = (a, b, k) => a + (b - a) * k;
const along = (pts, x) => {
  let i = 1;
  while (i < pts.length - 1 && x > pts[i][0]) i++;
  const [a, b] = [pts[i - 1], pts[i]];
  return a.map((v, k) => lerp(v, b[k], Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0] || 1)))));
};
// Around something round, the picture is squeezed together at the edges. Halfway undone, so it isn't smeared there.
const spread = (a) => (Math.sin(a) + a / (Math.PI / 2)) / 2;
// One view for all around: the other half is its mirror image, so the two meet without a seam.
const turned = (half, view) => (half === view ? 1 : -1);
// Back and forth, for what goes on longer than its piece of the picture
const pong = (v, a, b) => {
  const k = (((v - a) / (b - a)) % 2 + 2) % 2;
  return a + (k > 1 ? 2 - k : k) * (b - a);
};

// A sheet of corners: f(u, v) gives [x, y, z, [u, v] on the sheet]
function sheet(cols, rows, f) {
  const p = [];
  const t = [];
  const ix = [];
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
function raw(p, t, ix) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
  g.setIndex(ix);
  return g.toNonIndexed();
}
// Round about, from the front half and the back half. rows: [height, half width, front, back, …] and skin(view, a, row) → [px, py]
const round = (rows, n, skin) =>
  ['front', 'back'].map((view) =>
    sheet(n, rows.length - 1, (u, v) => {
      const row = rows[Math.round(v * (rows.length - 1))];
      const a = (u - 0.5) * Math.PI; // -90° to 90°, as seen in that view
      const dir = view === 'front' ? 1 : -1;
      return [Math.sin(a) * row[1] * dir, row[0], Math.cos(a) * (dir > 0 ? row[2] : -row[3]), uv(...skin(view, a, row))];
    })
  );
// A tube through points [x, y, z, thickness, thickness front to back]. piece: [view, left, right, top, bottom] of the picture
function tube(points, n, piece, long = 1) {
  const pts = points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const [view, x0, x1, y0, y1] = piece;
  return sheet(n, points.length - 1, (u, v) => {
    const i = Math.round(v * (points.length - 1));
    const d = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize();
    const x = (Math.abs(d.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0)).cross(d).normalize();
    const z = d.clone().cross(x);
    const t = -u * Math.PI * 2;
    const [r, r2 = r] = points[i].slice(3);
    const q = pts[i].clone().addScaledVector(x, Math.cos(t) * r).addScaledVector(z, Math.sin(t) * r2);
    return [q.x, q.y, q.z, uv(view, pong(x0 + Math.abs(u - 0.5) * 2 * (x1 - x0), x0, x1), pong(y0 + v * (y1 - y0) * long, y0, y1))];
  });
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

// px from the middle, py, and px in the side view → a point of the figure
const P = (dx, py, pz, r, r2) => [R(dx), Y(py), R(pz - SIDE), R(r), R(r2 ?? r)];
const WOOD = ['front', 200, 238, 800, 860];
const BARK = ['front', 128, 180, 1170, 1285];
const ARM = ['side', 528, 575, 1068, 1130];
const HAND = ['side', 556, 604, 1140, 1180];
const TWIG = ['front', 62, 76, 1172, 1194];

export class SheetChild extends Figure {
  constructor(who, color, wardrobe) {
    super(who, wardrobe);
    const joint = (p, x, y, z) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      p.add(g);
      g.geos = [];
      return g;
    };
    const add = (j, ...geos) => j.geos.push(...geos.flat());
    // Everything is first made where it is in the picture, and then moved to its joint.
    const hip = (this.hip = joint(this.group, 0, 0, 0));
    const torso = (this.torso = joint(hip, 0, 0.5, 0));
    const head = (this.head = joint(torso, 0, 0.66, 0));
    const wing = (this.wing = joint(torso, 0, 0.42, -0.2));

    // ---- the body. Its chest is under the cape and the necklace, so there it wears what's below them once more.
    const body = [[1197, 8, 12, 2], [1188, 48, 55, 40], [1165, 78, 78, 62], [1135, 95, 95, 74], [1105, 97, 99, 76], [1075, 96, 97, 74], [1045, 92, 88, 70], [1010, 86, 76, 66], [970, 82, 70, 66], [935, 80, 66, 66]];
    add(torso, round(body.map(([py, w, f, b]) => [Y(py), R(w), R(f), R(b), py, w]), 10, (view, a, row) => ['front', FRONT + turned(view, 'front') * spread(a) * Math.min(row[5], 92), pong(row[4], 1070, 1192)]));
    // ---- the head: a trunk of bark, with the string of the mask around it
    const trunk = [[965, 92, 70, 78], [935, 94, 74, 80], [905, 94, 72, 81], [885, 92, 70, 80], [866, 90, 68, 78], [853, 88, 66, 77], [825, 84, 62, 72], [800, 70, 52, 62]];
    add(head, round(trunk.map(([py, w, f, b]) => [Y(py), R(w), R(f), R(b), py, w]), 9, (view, a, row) => ['back', 907 + turned(view, 'back') * spread(a) * (row[5] - 3), row[4] > 905 ? pong(row[4], 888, 905) : Math.max(853, row[4])]));
    // ---- the cap, tipped back
    const cap = [[850, 66], [846, 80], [836, 90], [820, 92.5], [806, 90], [790, 83], [774, 70], [760, 52], [750, 30], [744, 6]];
    const tip = [812, 60]; // it turns around here
    const lid = round(cap.map(([py, w]) => [Y(py) - Y(tip[0]), R(w), R(w) * 0.94, R(w) * 0.94, py, w]), 9, (view, a, row) => ['back', 907 + turned(view, 'back') * spread(a) * (row[5] - 3), Math.min(846, Math.max(747, row[4]))]);
    lid.push(tube([[0, Y(748) - Y(812), 0, 0.03], [0.02, Y(736) - Y(812), 0, 0.024], [0.05, Y(726) - Y(812), -0.01, 0.028], [0.055, Y(724) - Y(812), -0.012, 0.001]], 6, ['back', 908, 915, 730, 739]));
    add(head, lid.map((g) => g.rotateX(-0.3).translate(0, Y(806), R(556 - SIDE))));
    // ---- the mask, carved out of wood
    const m = shape.mask;
    add(head, raw(m.points.flatMap(([x, y, z]) => [R(x), Y(y), z + 0.015]), m.points.flatMap(([x, y]) => uv('front', FRONT + x * 0.97, y + (y < 800 ? 3 : 0))), m.triangles.flat()));
    const rim = [...m.outline, ...m.outline.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
    const deep = ([x, y]) => m.points.find((q) => q[0] === x && q[1] === y)[2] + 0.015;
    add(head, sheet(rim.length, 1, (u, v) => {
      const q = rim[Math.round(u * rim.length) % rim.length];
      return [R(q[0]) * (1 - v * 0.05), Y(q[1]), deep(q) - v * 0.075, uv('front', FRONT + q[0] * 0.9, q[1] * 0.96 + 874 * 0.04)];
    }));
    // ---- the antlers, and the twigs behind them
    const horns = [
      tube([P(44, 826, 632, 15), P(62, 806, 616, 14), P(80, 792, 604, 11), P(103, 779, 590, 10), P(122, 772, 576, 9), P(138, 767, 568, 7), P(155, 745, 558, 2.5)], 6, WOOD, 2),
      tube([P(110, 778, 586, 7), P(121, 752, 580, 9), P(129, 727, 570, 8), P(119, 704, 566, 6), P(110, 683, 563, 2.5)], 6, WOOD, 2),
      tube([P(66, 803, 614, 8), P(71, 784, 616, 9), P(74, 767, 614, 8), P(65, 743, 612, 2.5)], 6, WOOD, 1.5),
      tube([P(82, 852, 545, 10), P(98, 844, 533, 9), P(112, 838, 525, 6), P(126, 838, 519, 5), P(138, 830, 514, 2.5)], 5, TWIG),
      tube([P(108, 840, 528, 5), P(110, 826, 526, 5), P(116, 812, 524, 3)], 5, TWIG),
    ];
    add(head, horns, horns.map(flip));

    // ---- the fur around the neck: a thick roll, open in front
    const fur = sheet(34, 8, (u, v) => {
      const a = 0.05 + u * (Math.PI * 2 - 0.1); // from the front around the left side
      const f = Math.max(0, Math.cos(a));
      const b = Math.max(0, -Math.cos(a));
      const s = Math.abs(Math.sin(a));
      const r = R(15 + 17 * Math.min(1, (1 - f) * 2.2) + b * 5) * (1 + (Math.round(u * 34) % 2) * 0.09);
      const t = v * Math.PI * 2;
      const [cx, cz] = [Math.sin(a) * R(96), Math.cos(a) * (f ? R(82) : R(76))];
      const cy = Y(945 + f ** 1.5 * 33 + b * 2 - s * 4);
      const out = Math.cos(t);
      const d = a < Math.PI ? a : Math.PI * 2 - a;
      return [cx + Math.sin(a) * out * r, cy + Math.sin(t) * r * 1.12, cz + Math.cos(a) * out * r, uv('back', BACK + pong((d / Math.PI) * 220, 0, 108), 947 - Math.sin(t) * (out < 0 ? 26 : 31))];
    });
    add(torso, fur);
    // ---- the shoulders of the cape. Its ragged edge is cut out of the picture.
    const ends = { front: [[0, 996], [20, 1006], [40, 1026], [80, 1041], [120, 1049], [180, 1056]], back: [[0, 1086], [40, 1081], [90, 1064], [130, 1050], [178, 1057]] };
    for (const view of ['front', 'back']) {
      const mid = view === 'front' ? FRONT : BACK;
      const dir = view === 'front' ? 1 : -1;
      for (const s of [1, -1])
        add(torso, sheet(9, 5, (u, v) => {
          const a = ((view === 'front' ? lerp(0.13, 1, u) : u) * Math.PI) / 2;
          const w = lerp(112, 181, v ** 0.9); // half as wide as it is at this height
          const px = spread(a) * w;
          const end = along(ends[view], px)[1] + 7;
          const top = view === 'front' ? lerp(990, 950, Math.min(1, px / 70)) : lerp(975, 950, Math.min(1, px / 100));
          const py = lerp(top, end, v);
          const z = view === 'front' ? lerp(80, 92, v) : lerp(78, 114, v);
          return [Math.sin(a) * R(w) * s, Y(py), Math.cos(a) * R(z) * dir, uv(view, mid + px * 0.955 * s * dir, Math.min(py, end))];
        }));
    }
    // ---- the two wings that hang down the back
    const flap = sheet(8, 6, (u, v) => {
      const top = lerp(142, 186, v);
      const px = lerp(10, top, u);
      const py = 1040 + v * 196;
      const k = px / 186;
      return [R(px), Y(py), -lerp(R(84 + 32 * v), R(58 + 12 * v), k ** 2), uv('wing', BACK - px, py)];
    });
    add(wing, flap, flip(flap));

    // ---- the necklace: two cords. The stone itself is below.
    const cord = tube([P(38, 984, 648, 3), P(24, 1002, 655, 3), P(8, 1012, 660, 3), P(0, 1016, 661, 3)], 4, TWIG);
    add(torso, cord, flip(cord));
    const leaf = new THREE.ConeGeometry(0.062, 0.05, 5, 1).translate(0, Y(1025), R(94)).toNonIndexed();
    leaf.deleteAttribute('normal');
    const green = uv('back', 911, 735);
    leaf.attributes.uv.array.forEach((v, i, all) => (all[i] = green[i % 2] + (v - 0.5) * 0.004));
    add(torso, leaf);

    // ---- arms and legs
    this.limbs = [1, -1].map((s) => {
      const side = (g) => (s > 0 ? g : flip(g));
      const J = (dx, py, pz) => [R(dx) * s, Y(py), R(pz - SIDE)];
      const [ax, ay, az] = J(108, 1020, 548);
      const arm = joint(torso, ax, ay - 0.5, az);
      add(arm, side(tube([P(100, 1000, 545, 14), P(112, 1022, 546, 25), P(117, 1060, 551, 27, 27), P(121, 1095, 560, 25, 26), P(122, 1130, 570, 26, 25), P(122, 1134, 571, 16)], 8, ARM)));
      add(arm, side(tube([P(140, 1098, 560, 7), P(152, 1086, 556, 5), P(158, 1070, 552, 2)], 4, TWIG)));
      const [fx, fy, fz] = J(122, 1122, 569);
      const fore = joint(arm, fx - ax, fy - ay, fz - az);
      add(fore, side(tube([P(122, 1116, 568, 22), P(123, 1130, 573, 26, 28), P(125, 1155, 582, 28, 32), P(126, 1174, 588, 32, 37), P(126, 1177, 589, 16)], 8, HAND)));
      add(fore, side(tube([P(126, 1166, 588, 18, 24), P(129, 1186, 594, 19, 27), P(127, 1198, 598, 14, 23), P(126, 1202, 599, 3)], 7, HAND)));
      for (const q of [-1, 0, 1]) add(fore, side(tube([P(129, 1184, 594 + q * 15, 8.5), P(132, 1202, 598 + q * 16, 9), P(124, 1220, 602 + q * 15, 6.5), P(108, 1240, 605 + q * 13, 0.6)], 5, TWIG)));
      add(fore, side(tube([P(112, 1172, 594, 8), P(98, 1183, 602, 9), P(94, 1200, 606, 7), P(98, 1222, 608, 0.6)], 5, TWIG)));
      const [lx, ly, lz] = J(60, 1158, 570);
      const leg = joint(hip, lx, ly, lz);
      add(leg, side(tube([P(54, 1130, 568, 26, 34), P(60, 1160, 568, 34, 40), P(62, 1195, 572, 33, 38), P(65, 1224, 579, 31, 34), P(66, 1240, 577, 29, 31)], 9, ['front', 128, 180, 1170, 1240])));
      const [sx, sy, sz] = J(65, 1232, 577);
      const shin = joint(leg, sx - lx, sy - ly, sz - lz);
      add(shin, side(tube([P(65, 1222, 577, 26, 30), P(62, 1250, 570, 28, 34), P(61, 1275, 566, 25, 30), P(61, 1296, 565, 25, 30)], 9, ['front', 132, 178, 1238, 1290])));
      const [tx, ty, tz] = J(61, 1290, 566);
      const foot = joint(shin, tx - sx, ty - sy, tz - sz);
      add(foot, side(tube([P(60, 1300, 530, 22, 12), P(61, 1299, 548, 27, 21), P(64, 1301, 574, 28, 19), P(68, 1308, 600, 26, 12), P(69, 1310, 606, 18, 6)], 8, ['front', 138, 180, 1282, 1312])));
      for (const [x, z, l] of [[44, 590, 32], [66, 598, 34], [90, 588, 36]]) add(foot, side(tube([P(lerp(66, x, 0.6), 1303, z - 16, 9), P(x, 1306, z, 11), P(x + (x - 60) * 0.35, 1312, z + l * 0.45, 8), P(x + (x - 60) * 0.7, 1322, z + l, 0.6)], 5, TWIG)));
      return { s, arm, fore, leg, shin, foot };
    });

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
    this.necklace(color, joint(torso, 0, Y(1048) - 0.5, R(100)));
  }
  surfaces(frozen = false) {
    return this.wardrobe.sheet(this.who, frozen);
  }
  tick(dt, moving, air = false) {
    super.tick(dt, moving, air);
    if (this.frozen) return;
    // Its arms and its cape are made the way they hang, so they turn less.
    this.limbs.forEach((b) => {
      if (!air) b.arm.rotation.z = 0.05 * b.s;
      b.fore.rotation.x += 0.18;
    });
    this.wing.rotation.x -= 0.05;
  }
}
