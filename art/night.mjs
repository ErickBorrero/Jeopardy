// The home screen's pictures of Children of the Night are made of the game's own 3D figures. This takes them out of the game,
// puts them in their poses and writes them down as plain triangles, for Blender. night.py runs it.
//   node art/night.mjs <the .json to write>
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { createServer } from 'vite';

// Who it is in the game's files, and how far each joint is turned (games/night/creature.js). + and - are its two sides.
const POSES = {
  pip: ['fox', { head: [-0.16, 0.1, 0.07], 'arm+': [0.1, 0, 0.1], 'arm-': [-0.5, 0, -0.12], 'fore-': [-0.45, 0, 0], tail: [0.1, -1.1, 0] }],
  marrow: ['raven', { head: [-0.12, 0.18, -0.06], 'arm+': [-0.2, 0, 0.1], 'arm-': [0.1, 0, -0.1] }],
  vesper: ['bat', { torso: [0.22, 0, 0], head: [-0.38, 0.12, 0.05], wing: [0.35, 0, 0], 'leg+': [0.35, 0, 0.05], 'leg-': [0.5, 0, -0.05], 'shin+': [0.5, 0, 0], 'shin-': [0.4, 0, 0], 'flap+': [0, 0.1, 0.22], 'flap-': [0, -0.1, -0.22] }],
  cinder: ['stone', { head: [-0.14, -0.1, -0.03], 'arm+': [0.1, 0, 0.08], 'arm-': [-0.2, 0, -0.1] }],
  bramble: ['wood', { head: [-0.4, 0.06, 0.04], 'arm+': [-0.75, 0, 0.1], 'fore+': [-0.55, 0, 0], 'arm-': [0.15, 0, -0.12], 'leg+': [-0.22, 0, 0], 'shin+': [0.2, 0, 0], 'leg-': [0.16, 0, 0], 'shin-': [0.05, 0, 0] }],
  mire: ['frog', { head: [-0.12, -0.06, 0.03], 'arm+': [-0.3, 0, 0.1], 'fore+': [-0.3, 0, 0], 'arm-': [0.05, 0, -0.1] }],
  seeker: ['seeker', { head: [-0.06, -0.12, 0.04], 'arm+': [-0.12, 0, 0.14], 'fore+': [-0.45, 0, 0], 'arm-': [0, 0, -1.18], 'fore-': [0, 0, -1.25] }],
};
const FLYING = ['vesper'];

Math.random = () => 0.5; // the same picture every time
globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) }; // for the pictures they wear, which nobody needs here
const vite = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', logLevel: 'error' });
const game = (file) => vite.ssrLoadModule(`/games/night/${file}.js`);
const [{ PictureFigure }, { SheetChild }, { glassShape, lanternShape, RING }, { mushrooms }] = await Promise.all(['picture-figure', 'sheet-child', 'lantern', 'scenery'].map(game));

const short = (numbers) => Array.from(numbers, (v) => +v.toFixed(5));
const triangles = (...geos) => ({ p: geos.flatMap((g) => short(g.attributes.position.array)), u: geos.flatMap((g) => short(g.attributes.uv.array)) });
// One mesh that bends at its joints, the way it stands now
const posed = (m) => {
  m.skeleton.update();
  const g = m.geometry.clone();
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...m.applyBoneTransform(i, v.fromBufferAttribute(p, i)).toArray());
  return g.toNonIndexed();
};

// What they wear comes later, in Blender.
function figure(name, [who, joints]) {
  const f = new (who === 'wood' ? SheetChild : PictureFigure)(who, '#fff', null);
  Object.assign(f, { t: 0, walk: 0, speed: 0 });
  f.tick(0, 0, FLYING.includes(name));
  const part = (joint) => {
    const side = '+-'.indexOf(joint.at(-1));
    if (side < 0) return f[joint];
    return joint.startsWith('flap') ? f.flaps[side] : f.limbs[side][joint.slice(0, -1)];
  };
  for (const [joint, turned] of Object.entries(joints)) part(joint).rotation.set(...turned);
  f.group.updateMatrixWorld(true);
  const shape = { wears: who, ...triangles(posed(f.meshes[0])) };
  if (f.gem) shape.gem = f.gem.getWorldPosition(new THREE.Vector3()).toArray();
  if (name === 'seeker') {
    // Where its raised hand holds the lantern: the spot that hold() takes, too
    const { arm, fore } = f.limbs[1];
    const { scale, ground, fingers } = f.shape;
    const [x, y, z] = fingers[2];
    const at = new THREE.Vector3(-x / scale, (ground - y) / scale, z / scale).sub(new THREE.Vector3(...fore.home));
    shape.hand = [f.hip, f.torso, arm, fore].reduceRight((v, joint) => (joint.updateMatrix(), v.applyMatrix4(joint.matrix)), at).toArray();
  }
  return shape;
}

const out = Object.fromEntries(Object.entries(POSES).map(([name, pose]) => [name, figure(name, pose)]));
out.lantern = { wears: 'lantern', ring: RING, ...triangles(lanternShape()) };
out.glass = triangles(glassShape().toNonIndexed());
const { stems, caps, gills } = mushrooms([[0, 0, 0.22, 0.3], [0.24, 0.14, 0.15, 0.2], [-0.15, 0.22, 0.12, 0.15]], () => 0.5);
out.mushrooms = Object.entries({ stem: stems, cap: caps, gills }).map(([tile, geos]) => ({ tile, ...triangles(...geos.map((g) => g.toNonIndexed())) }));
writeFileSync(process.argv[2], JSON.stringify(out));
await vite.close();
