// Who's in the light. Rays go from the lantern to every small cell of the board (grid.js), at a child's height, and stop at
// the same 3D shapes that the TV and the phones draw. So what everybody sees and what the rules decide always agree.
import * as THREE from 'three';
import { SC, wx, wz, stones, hides, lightFor, strayRays, LANTERN_HEIGHT } from './board.js';
import { CELL, GW, GH, childLit } from './grid.js';

// One hiding place as a group of meshes, sized from its footprint radius r (board units). mats: what they look like.
function hidingPlace(h, mats) {
  const g = new THREE.Group();
  g.position.set(wx(h.x), 0, wz(h.y));
  const mesh = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  const r = h.r * SC;
  if (h.t === 'pine' || h.t === 'pine-small') {
    const s = h.tall / 2.5;
    mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.5 * s, 6), mats.bark, 0, 0.25 * s, 0);
    [[1, 0.9, 0.55], [0.78, 0.8, 1.15], [0.55, 0.7, 1.7]].forEach(([w, hh, y], i) => mesh(new THREE.ConeGeometry(r * 1.05 * w, hh * s * 1.4, 9), mats.leaf[i], 0, y * s * 1.15, 0));
  } else if (h.t === 'oak') {
    mesh(new THREE.CylinderGeometry(0.12, 0.17, 1, 7), mats.bark, 0, 0.5, 0);
    [[0, 1.35, 0, 0.75], [0.35, 1.15, 0.2, 0.5], [-0.35, 1.2, -0.15, 0.55], [0.1, 1.2, -0.4, 0.5], [-0.15, 1.05, 0.38, 0.45]].forEach(([x, y, z, s], i) =>
      mesh(new THREE.IcosahedronGeometry(r * s * 1.25, 1), mats.oak[i % 2], x * r * 1.6, y, z * r * 1.6)
    );
  } else if (h.t === 'boulder') {
    const b = mesh(new THREE.DodecahedronGeometry(r * 0.95, 0), mats.rock, 0, h.tall / 2, 0);
    b.scale.set(1, (h.tall / (r * 0.95 * 2)) * 1.1, 0.9);
    b.rotation.y = h.x;
  } else if (h.t === 'stump') {
    mesh(new THREE.CylinderGeometry(r * 0.8, r * 0.95, h.tall, 10), mats.bark, 0, h.tall / 2, 0);
    mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.72, 0.01, 10), mats.wood, 0, h.tall + 0.005, 0);
  } else {
    [[0, 0, 0.22, h.tall], [0.22, 0.12, 0.15, h.tall * 0.7], [-0.16, 0.18, 0.12, h.tall * 0.55]].forEach(([x, z, s, y]) => {
      mesh(new THREE.CylinderGeometry(s * 0.3, s * 0.35, y, 6), mats.stem, x, y / 2, z);
      mesh(new THREE.SphereGeometry(s, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mats.cap, x, y, z);
    });
  }
  return g;
}
export function hidingPlaces(mats) {
  const root = new THREE.Group();
  hides.forEach((h) => root.add(hidingPlace(h, mats)));
  root.updateMatrixWorld(true);
  return root;
}

let blockers = null;
const ray = new THREE.Raycaster();
const from = new THREE.Vector3();
const to = new THREE.Vector3();
const dir = new THREE.Vector3();
const SAMPLE_H = 0.16; // about a child's middle

// rays: the stray rays' directions (see strayRays in board.js).
export function lightGrid(lx, ly, rays, light) {
  if (!blockers) {
    const m = new THREE.MeshBasicMaterial();
    const root = hidingPlaces({ bark: m, wood: m, leaf: [m, m, m], oak: [m, m], rock: m, cap: m, stem: m });
    blockers = [];
    root.traverse((o) => o.isMesh && blockers.push(o));
  }
  const grid = new Uint8Array(GW * GH);
  const half = (light.rayHalfDeg * Math.PI) / 180;
  from.set(wx(lx), LANTERN_HEIGHT, wz(ly));
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      const [cx, cy] = [(i + 0.5) * CELL - lx, (j + 0.5) * CELL - ly];
      const dist = Math.hypot(cx, cy);
      if (dist > light.rayLength) continue;
      const near = (a) => Math.abs(Math.atan2(Math.sin(Math.atan2(cy, cx) - a), Math.cos(Math.atan2(cy, cx) - a))) <= half;
      if (dist > light.radius && !rays.some(near)) continue; // out of the lantern's reach
      to.set(wx((i + 0.5) * CELL), SAMPLE_H, wz((j + 0.5) * CELL));
      dir.subVectors(to, from);
      ray.far = dir.length();
      ray.set(from, dir.normalize());
      grid[j * GW + i] = ray.intersectObjects(blockers, false).length ? 0 : 1;
    }
  return grid;
}

// The light with the lantern on this stone. It's always the same, so it's only worked out once.
const known = new Map();
export function lightAt(stone, level) {
  const key = `${stone}|${level}`;
  if (!known.has(key)) known.set(key, lightGrid(stones[stone].x, stones[stone].y, strayRays(stone), lightFor(level)));
  return known.get(key);
}
// For the computer players: every cell where a child would be in that light. { on (one for each cell), list }
const reach = new Map();
export function shineAt(stone, level) {
  const key = `${stone}|${level}`;
  if (!reach.has(key)) {
    const grid = lightAt(stone, level);
    const on = new Uint8Array(GW * GH);
    const list = [];
    for (let k = 0; k < on.length; k++)
      if (childLit(grid, ((k % GW) + 0.5) * CELL, (((k / GW) | 0) + 0.5) * CELL)) {
        on[k] = 1;
        list.push(k);
      }
    reach.set(key, { on, list });
  }
  return reach.get(key);
}
// Works the light out ahead of time, one stone at a time, so nothing has to wait for it. Returns false when it's all there.
export function getReady(level) {
  const s = stones.find((o) => !reach.has(`${o.id}|${level}`));
  if (s) shineAt(s.id, level);
  return Boolean(s);
}
