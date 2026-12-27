// Draws the pictures of the maps of Wallflowers and Prop Hunt, for the vote before every round (shared/hideseek/MapVote.jsx).
// It takes the same shapes, patterns and light as the games, and doesn't need a graphics chip or a browser.
//   node art/maps.mjs castle              the picture of one map (or of a few). Without a name: all of them
//   node art/maps.mjs castle --look       what every camera there sees, small, to choose from
// Most maps get a second picture (tidy/), without the small things that Wallflowers puts away (games/wallflowers/place.js).
// It paints with @napi-rs/canvas, which the site itself doesn't need. Once: npm install --no-save @napi-rs/canvas
import { mkdirSync, writeFileSync } from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';
import * as THREE from 'three';

globalThis.document = { createElement: () => createCanvas(1, 1) }; // for the patterns
const { MAPS, getMap } = await import('../shared/hideseek/index.js');
const { lookFrom, shapesOf } = await import('../shared/hideseek/stage.js');
const { pattern } = await import('../shared/hideseek/textures.js');
const { hasClutter, placeOf } = await import('../games/wallflowers/place.js');

// For each map, one of its cameras that says at a glance which one it is, and how wide it looks (70 is what the TV has; less shows
// less of the ceiling).
const VIEWS = {
  house: ['Living room', 58],
  museum: ['Modern art', 60],
  winter: ['Village square', 70],
  prison: ['Cell block 2', 62],
  carnival: ['Carousel', 70],
  zoo: ['Savanna 2', 70],
  castle: ['Great hall 2', 68],
  school: ['Classroom', 62],
  subway: ['Platform 2', 66],
  town: ['Main Street 3', 70],
};
const [WIDE, HIGH] = [1280, 800]; // when it fills the TV. The small ones, to choose from, are half of that.

const toLinear = Float32Array.from({ length: 256 }, (_, i) => new THREE.Color().setRGB(i / 255, 0, 0, THREE.SRGBColorSpace).r);
const toScreen = (v) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.min(1, v) ** (1 / 2.4) - 0.055);

// Everything to draw: triangles, each with its pattern. As in Stage.loadMap (shared/hideseek/stage.js).
function trianglesOf(map) {
  const out = [];
  const add = (geo, { tex = null, glow = false, shadow = false }) => {
    const { position: p, normal: n, uv, color: c } = geo.attributes;
    const at = (i) => ({ p: new THREE.Vector3().fromBufferAttribute(p, i), n: [n.getX(i), n.getY(i), n.getZ(i)], uv: [uv.getX(i), uv.getY(i)], c: [c.getX(i), c.getY(i), c.getZ(i)] });
    const { index } = geo;
    for (let i = 0; i < index.count; i += 3) out.push({ v: [0, 1, 2].map((k) => at(index.getX(i + k))), tex, glow, shadow });
  };
  [map.parts, map.far ?? []].forEach((parts, far) =>
    Object.entries(shapesOf(parts)).forEach(([key, geo]) => {
      const tex = key.replace('*', '');
      add(geo, { tex: tex === 'plain' ? null : pattern(tex).data, glow: key.endsWith('*'), shadow: !far });
    })
  );
  // The ceiling, only over rooms that don't have one of their own and aren't outdoors
  const lid = new THREE.Color(map.ceiling ?? '#f6f0e2');
  const [W, D] = map.size;
  const other = (r) => r.open || r.ceiling;
  (map.rooms.some(other) ? map.rooms.filter((r) => !other(r)) : [{ x0: 0, x1: W, z0: 0, z1: D }]).forEach((r) => {
    const geo = new THREE.PlaneGeometry(r.x1 - r.x0, r.z1 - r.z0).rotateX(Math.PI / 2).translate((r.x0 + r.x1) / 2, map.height, (r.z0 + r.z1) / 2);
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array([0, 1, 2, 3].flatMap(() => lid.toArray())), 3));
    add(geo, { glow: true });
  });
  return out;
}

// Goes over all the dots of a triangle. a, b, c: { x, y } on the screen. dot(i, wa, wb, wc): how much of each corner.
function fill(a, b, c, wide, high, dot) {
  const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  if (!area) return;
  const [x0, x1] = [Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x) - 0.5)), Math.min(wide - 1, Math.floor(Math.max(a.x, b.x, c.x) - 0.5))];
  const [y0, y1] = [Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y) - 0.5)), Math.min(high - 1, Math.floor(Math.max(a.y, b.y, c.y) - 0.5))];
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const [px, py] = [x + 0.5, y + 0.5];
      const wa = ((b.x - px) * (c.y - py) - (b.y - py) * (c.x - px)) / area;
      const wb = ((c.x - px) * (a.y - py) - (c.y - py) * (a.x - px)) / area;
      const wc = 1 - wa - wb;
      if (wa >= 0 && wb >= 0 && wc >= 0) dot(y * wide + x, wa, wb, wc);
    }
}

// What the sun sees, for the shadows. Returns how much of its light gets to a spot, 0 to 1.
function sunOver(map, triangles) {
  const SIZE = 4096;
  const [W, D] = map.size;
  const eye = new THREE.OrthographicCamera(-W / 2 - 2, W / 2 + 2, D / 2 + 5, -D / 2 - 5, 4, 48);
  eye.position.set(W / 2 + 7, 24, D / 2 + 9);
  eye.lookAt(W / 2, 0, D / 2);
  eye.updateMatrixWorld();
  const seen = new THREE.Matrix4().multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
  const see = (p) => {
    const q = p.clone().applyMatrix4(seen);
    return { x: ((q.x + 1) / 2) * SIZE, y: ((q.y + 1) / 2) * SIZE, z: q.z };
  };
  const depth = new Float32Array(SIZE * SIZE).fill(1);
  triangles.filter((t) => t.shadow).forEach(({ v }) => {
    const [a, b, c] = v.map(({ p }) => see(p));
    fill(a, b, c, SIZE, SIZE, (i, wa, wb, wc) => (depth[i] = Math.min(depth[i], wa * a.z + wb * b.z + wc * c.z)));
  });
  return (p, n) => {
    const q = see(new THREE.Vector3(p[0] + n[0] * 0.05, p[1] + n[1] * 0.05, p[2] + n[2] * 0.05));
    let light = 0;
    for (let k = 0; k < 9; k++) {
      const [x, y] = [Math.floor(q.x) + (k % 3) - 1, Math.floor(q.y) + Math.floor(k / 3) - 1];
      light += x < 0 || y < 0 || x >= SIZE || y >= SIZE || depth[y * SIZE + x] > q.z - 0.0006 ? 1 : 0;
    }
    return 1 - 0.75 * (1 - light / 9);
  };
}

// The part of a triangle that's in front of the camera, as triangles again.
function clipped(v, near) {
  const poly = [];
  v.forEach((a, i) => {
    const b = v[(i + 1) % 3];
    if (a.w > near) poly.push(a);
    if (a.w > near !== b.w > near) {
      const k = (near - a.w) / (b.w - a.w);
      const mix = (p, q) => p.map((x, j) => x + (q[j] - x) * k);
      poly.push({ at: mix(a.at, b.at), n: mix(a.n, b.n), uv: mix(a.uv, b.uv), c: mix(a.c, b.c), clip: mix(a.clip, b.clip), w: near });
    }
  });
  return poly.slice(2).map((_, i) => [poly[0], poly[i + 1], poly[i + 2]]);
}

// fine: how many times finer it's drawn than the picture is, so edges come out smooth.
function draw(map, triangles, sun, { at, to, fov = 70 }, width, fine) {
  const [wide, high] = [width * fine, Math.round((width * HIGH) / WIDE) * fine];
  const view = lookFrom(at, to, fov);
  const eye = new THREE.PerspectiveCamera(fov, wide / high, 0.05, 60);
  eye.position.set(view.x, view.y, view.z);
  eye.rotation.set(view.pitch, view.yaw, 0, 'YXZ');
  eye.updateMatrixWorld();
  const seen = new THREE.Matrix4().multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);

  // First what's nearest everywhere, and then the colors of only that.
  const near = new Float32Array(wide * high); // 1 / how far away
  const what = new Int32Array(wide * high).fill(-1);
  const pieces = [];
  const q = new THREE.Vector4();
  triangles.forEach((t) => {
    const v = t.v.map(({ p, n, uv, c }) => {
      q.set(p.x, p.y, p.z, 1).applyMatrix4(seen);
      return { at: p.toArray(), n, uv, c, clip: [q.x, q.y], w: q.w };
    });
    if (v.every(({ w }) => w <= 0.05)) return;
    clipped(v, 0.05).forEach((three) => {
      const s = three.map(({ clip, w }) => ({ x: ((clip[0] / w + 1) / 2) * wide, y: ((1 - clip[1] / w) / 2) * high, k: 1 / w }));
      const [a, b, c] = s;
      if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) >= 0) return; // its back
      const me = pieces.push({ t, three, s }) - 1;
      fill(a, b, c, wide, high, (i, wa, wb, wc) => {
        const k = wa * a.k + wb * b.k + wc * c.k;
        if (k > near[i]) (near[i] = k), (what[i] = me);
      });
    });
  });

  const light = { above: '#ffffff', below: '#e9dccb', soft: 2.15, sun: '#fff4e0', bright: 1.35, ...map.light };
  const [above, below, bright] = [light.above, light.below, light.sun].map((c) => new THREE.Color(c).toArray());
  const from = new THREE.Vector3(7, 24, 9).normalize().toArray();
  const [low, top] = [map.sky?.low ?? '#cfe6ee', map.sky?.top ?? map.sky?.low ?? '#cfe6ee'].map((c) => new THREE.Color(c).toArray());
  const color = new Float32Array(wide * high * 3);
  const ray = new THREE.Vector3();
  for (let i = 0; i < wide * high; i++) {
    const [x, y] = [(i % wide) + 0.5, Math.floor(i / wide) + 0.5];
    if (what[i] < 0) {
      ray.set((x / wide) * 2 - 1, 1 - (y / high) * 2, 0.5).unproject(eye).sub(eye.position).normalize();
      const k = THREE.MathUtils.smoothstep(ray.y, 0.05, 0.75);
      for (let j = 0; j < 3; j++) color[i * 3 + j] = low[j] + (top[j] - low[j]) * k;
      continue;
    }
    const { t, three, s } = pieces[what[i]];
    const [a, b, c] = s;
    const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    const wa = (((b.x - x) * (c.y - y) - (b.y - y) * (c.x - x)) / area) * a.k;
    const wb = (((c.x - x) * (a.y - y) - (c.y - y) * (a.x - x)) / area) * b.k;
    const wc = (((a.x - x) * (b.y - y) - (a.y - y) * (b.x - x)) / area) * c.k;
    const sum = wa + wb + wc;
    const mix = (key) => three[0][key].map((v, j) => (v * wa + three[1][key][j] * wb + three[2][key][j] * wc) / sum);
    const out = mix('c');
    if (t.tex) {
      const [u, v] = mix('uv');
      const [tx, ty] = [(u - Math.floor(u)) * 256 - 0.5, (1 - (v - Math.floor(v))) * 256 - 0.5];
      const [ix, iy] = [Math.floor(tx), Math.floor(ty)];
      const [fx, fy] = [tx - ix, ty - iy];
      const dot = (dx, dy, j) => toLinear[t.tex[(((iy + dy) & 255) * 256 + ((ix + dx) & 255)) * 4 + j]];
      for (let j = 0; j < 3; j++) out[j] *= (dot(0, 0, j) * (1 - fx) + dot(1, 0, j) * fx) * (1 - fy) + (dot(0, 1, j) * (1 - fx) + dot(1, 1, j) * fx) * fy;
    }
    if (!t.glow) {
      const n = mix('n');
      const facing = n[0] * from[0] + n[1] * from[1] + n[2] * from[2];
      const direct = facing > 0 ? facing * light.bright * (t.shadow ? sun(mix('at'), n) : 1) : 0;
      for (let j = 0; j < 3; j++) out[j] *= ((below[j] + (above[j] - below[j]) * (n[1] * 0.5 + 0.5)) * light.soft + bright[j] * direct) / Math.PI;
    }
    color.set(out, i * 3);
  }

  const canvas = createCanvas(wide / fine, high / fine);
  const g = canvas.getContext('2d');
  const image = g.createImageData(canvas.width, canvas.height);
  for (let i = 0; i < canvas.width * canvas.height; i++) {
    const [x, y] = [(i % canvas.width) * fine, Math.floor(i / canvas.width) * fine];
    for (let j = 0; j < 3; j++) {
      let sum = 0;
      for (let k = 0; k < fine * fine; k++) sum += Math.min(1, color[((y + Math.floor(k / fine)) * wide + x + (k % fine)) * 3 + j]);
      image.data[i * 4 + j] = toScreen(sum / fine / fine);
    }
    image.data[i * 4 + 3] = 255;
  }
  g.putImageData(image, 0, 0);
  return canvas;
}

function save(name, big) {
  const small = createCanvas(WIDE / 2, HIGH / 2);
  const g = small.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(big, 0, 0, WIDE / 2, HIGH / 2);
  mkdirSync('public/maps/small/tidy', { recursive: true });
  mkdirSync('public/maps/tidy', { recursive: true });
  writeFileSync(`public/maps/${name}.webp`, big.toBuffer('image/webp', 80));
  writeFileSync(`public/maps/small/${name}.webp`, small.toBuffer('image/webp', 80));
  console.log(`public/maps/${name}.webp and small/${name}.webp`);
}

const names = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const look = process.argv.includes('--look');
for (const id of names.length ? names : Object.keys(MAPS)) {
  if (!MAPS[id]) throw new Error(`There's no map called ${id}. There are: ${Object.keys(MAPS).join(', ')}`);
  const map = getMap(id);
  const triangles = trianglesOf(map);
  const sun = sunOver(map, triangles);
  if (look) {
    const all = createCanvas(4 * 330, Math.ceil(map.cams.length / 4) * 232);
    const g = all.getContext('2d');
    g.font = '16px sans-serif';
    g.fillStyle = '#ffffff';
    map.cams.forEach((cam, i) => {
      const [x, y] = [(i % 4) * 330, Math.floor(i / 4) * 232];
      g.drawImage(draw(map, triangles, sun, cam, 320, 2), x, y);
      g.fillText(cam.name, x + 6, y + 220);
    });
    const file = `${process.env.TMPDIR ?? '/tmp'}/map-${id}.png`;
    writeFileSync(file, all.toBuffer('image/png'));
    console.log(file);
    continue;
  }
  const [name, fov] = VIEWS[id] ?? [map.cams[0].name, 70];
  const cam = { ...map.cams.find((c) => c.name === name), fov };
  save(id, draw(map, triangles, sun, cam, WIDE, 3));
  if (!hasClutter(id)) continue;
  const tidy = placeOf(id, false);
  const fewer = trianglesOf(tidy);
  save(`tidy/${id}`, draw(tidy, fewer, sunOver(tidy, fewer), cam, WIDE, 3));
}
