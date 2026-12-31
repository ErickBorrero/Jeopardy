// The forest at night in 3D, for the TV and the phones. In meters (place.js). What stands in the light isn't decided here:
// the glow on the ground and its shining edge are drawn from the same cells that the rules go by (light.js).
import * as THREE from 'three';
import { LANTERN_HEIGHT, W, H, hides, lightFor, stones, trails } from './board.js';
import { CELL, GH, GW } from './grid.js';
import { hidingPlaces } from './light.js';
import { BIG, POND, RING, SIZE, UNITS, inPond, toWorld } from './place.js';
import { edgesOf } from './edge.js';
import { OldTV, glowTexture, paint, seeded, speckle, wobbly } from './look.js';
import config from './config.json';
import { Creature, Wardrobe, tube } from './creature.js';
import { SheetChild } from './sheet-child.js';
import { PictureFigure } from './picture-figure.js';
import { RING as GRIP, glassShape, lanternShape } from './lantern.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import painted from '../../shared/painted.js';
import { stop3D } from '../../shared/start3d.js';

const NIGHT = '#12243c';
const [WIDE, DEEP] = SIZE;
const FLY = '#cbff6a';
export const TALL = 0.66; // the Seeker's scale. It holds the lantern as high as the rules say the light is.
// Built from pieces of the first pictures, or after a picture of all its sides
const figure = (who, ...rest) => new (!config.fromPictures.includes(who) ? Creature : who === 'wood' ? SheetChild : PictureFigure)(who, ...rest);
const sprite = (o) => new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false, ...o }));
const glowing = (map, color, opacity = 1) => sprite({ map, color, opacity, blending: THREE.AdditiveBlending });

// A round sign with a name or a number in it, always sharp and never behind anything
function sign(text, color, round = false) {
  const c = document.createElement('canvas');
  c.width = round ? 96 : 256;
  c.height = round ? 96 : 64;
  const g = c.getContext('2d');
  g.font = `800 ${round ? 60 : 34}px system-ui, sans-serif`;
  const w = round ? 84 : Math.min(248, g.measureText(text).width + 36);
  const h = round ? 84 : 52;
  g.fillStyle = 'rgba(8,13,24,0.86)';
  g.beginPath();
  g.roundRect((c.width - w) / 2, (c.height - h) / 2, w, h, h / 2);
  g.fill();
  g.lineWidth = 5;
  g.strokeStyle = color;
  g.stroke();
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, c.width / 2, c.height / 2 + 2, c.width - 32);
  const map = painted(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const s = sprite({ map, depthTest: false });
  s.scale.set(c.width / 256, c.height / 256, 1);
  return s;
}
const drop = (o) => {
  o.removeFromParent();
  o.traverse((m) => {
    m.geometry?.dispose();
    [].concat(m.material ?? []).forEach((x) => {
      x.map?.dispose();
      x.dispose();
    });
  });
};

export class Forest {
  constructor(canvas, { phone = false } = {}) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    Object.assign(this, { canvas, renderer, phone, t: 0, brightness: 1, kids: [], signsOf: [], flies: new Map(), lines: 0, slow: 0 });
    this.tv = new OldTV(renderer);
    this.wardrobe = new Wardrobe(this.tv.grain);
    this.glow = glowTexture();
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.05, 90);
    this.signs = new THREE.Scene();
    const scene = (this.scene = new THREE.Scene());
    scene.background = new THREE.Color(phone ? NIGHT : '#070d18');
    scene.fog = phone ? new THREE.Fog(NIGHT, 4, 26) : null;
    this.sky = new THREE.HemisphereLight('#a9c4ec', '#4c4530', phone ? 2.3 : 2.1);
    this.moon = new THREE.DirectionalLight('#cfdcff', phone ? 2.2 : 1.6);
    this.moon.position.set(-8, 14, 6);
    scene.add(this.sky, this.moon);
    if (phone) this.heaven();
    this.floor();
    this.plants();
    this.pond();
    this.lamp();
    this.edge = null;
    this.ring = null;
    this.ways = new THREE.Group();
    this.signs.add(this.ways);
    renderer.shadowMap.needsUpdate = true;
  }
  // A surface like on an old console: a few colors, big pixels
  look(colors, more = {}, seed = 5, size = 32) {
    return wobbly(new THREE.MeshLambertMaterial({ map: paint(size, size, speckle(colors, seeded(seed))), flatShading: true, ...more }), this.tv.grain);
  }

  // Stars, and the moon over the trees
  heaven() {
    const map = paint(512, 128, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, h);
      ['#050a18', '#0a1730', '#132844', '#1b3452'].forEach((c, i) => sky.addColorStop(i / 3, c));
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);
      const rnd = seeded(91);
      for (let i = 0; i < 260; i++) {
        g.fillStyle = `rgba(220,232,255,${0.25 + rnd() * 0.7})`;
        g.fillRect((rnd() * w) | 0, (rnd() ** 1.5 * h * 0.85) | 0, 1, 1);
      }
    });
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(42, 42, 46, 24, 1, true).translate(WIDE / 2, 20, DEEP / 2), new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false, depthWrite: false }));
    dome.renderOrder = -2;
    const halo = glowing(this.glow, '#9fc0ff', 0.5);
    halo.position.set(-8, 20, -18);
    halo.scale.setScalar(20);
    const moon = new THREE.Mesh(new THREE.CircleGeometry(2.1, 14), new THREE.MeshBasicMaterial({ color: '#e8f0ff', fog: false, depthWrite: false }));
    moon.position.copy(halo.position);
    moon.lookAt(WIDE / 2, 2, DEEP / 2);
    halo.renderOrder = moon.renderOrder = -1;
    this.scene.add(dome, halo, moon);
  }
  floor() {
    const rnd = seeded(11);
    const [w, h] = [1080, 720]; // pixels for the whole forest
    const k = w / W;
    const map = paint(w, h, (g) => {
      speckle(['#24422c', '#2a4a31', '#213d29', '#30503a', '#2c4630', '#3a4a2c'], rnd)(g, w, h);
      // The trails, worn into the ground
      g.lineCap = 'round';
      for (const [width, color, dots] of [[34, '#3a3d28', 0], [27, '#57482f', 1], [15, '#6a5838', 1]]) {
        g.strokeStyle = color;
        g.lineWidth = width * k;
        trails.forEach(([a, c, b]) => {
          g.beginPath();
          g.moveTo(a[0] * k, a[1] * k);
          g.quadraticCurveTo(c[0] * k, c[1] * k, b[0] * k, b[1] * k);
          g.stroke();
        });
        if (!dots) continue;
      }
      for (let i = 0; i < 9000; i++) {
        g.fillStyle = ['rgba(20,24,14,.35)', 'rgba(130,110,72,.22)', 'rgba(70,96,50,.3)'][i % 3];
        g.fillRect((rnd() * w) | 0, (rnd() * h) | 0, 2, 2);
      }
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, DEEP, 54, 36).rotateX(-Math.PI / 2).translate(WIDE / 2, 0, DEEP / 2), wobbly(new THREE.MeshLambertMaterial({ map }), this.tv.grain));
    ground.receiveShadow = true;
    this.scene.add(ground);
    const around = this.look(['#1c3524', '#213d29', '#1a3021'], {}, 3);
    around.map.repeat.set(60, 60);
    const far = new THREE.Mesh(new THREE.PlaneGeometry(WIDE + 60, DEEP + 60, 40, 40).rotateX(-Math.PI / 2).translate(WIDE / 2, -0.05, DEEP / 2), around);
    this.scene.add(far);
    // The stones the lantern walks on: gray, mossy on the crossings, red where it can start
    const geo = new THREE.CylinderGeometry(0.25, 0.3, 0.12, 7);
    for (const [t, colors] of Object.entries({ stone: ['#7d8088', '#8d9098', '#70747c'], moss: ['#6d8a4e', '#7c9a58', '#7d8088'], start: ['#a34a3a', '#b7574a', '#8c3d30'] })) {
      const all = stones.filter((s) => s.t === t);
      const m = new THREE.InstancedMesh(geo, this.look(colors, {}, 8, 16), all.length);
      const o = new THREE.Object3D();
      all.forEach((s, i) => {
        const [x, z] = toWorld(s.x, s.y);
        o.position.set(x, 0.05, z);
        o.rotation.y = s.id * 1.7;
        o.scale.setScalar(t === 'stone' ? 0.9 + ((s.id * 7) % 5) * 0.05 : 1.25);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      });
      m.receiveShadow = true;
      this.scene.add(m);
    }
  }

  plants() {
    const rnd = seeded(7);
    const both = { side: THREE.DoubleSide };
    const bark = this.look(['#4a3a2a', '#5a4733', '#3c2f22', '#63503a'], {}, 21, 16);
    const mats = {
      bark,
      wood: this.look(['#b89a68', '#a5875a', '#c7aa78'], {}, 22, 16),
      leaf: [['#1f4a33', '#2a5a3c', '#1a3f2c'], ['#27573a', '#316644', '#1f4a33'], ['#2f6645', '#3a7550', '#27573a']].map((c, i) => this.look(c, {}, 23 + i, 16)),
      oak: [['#3b6234', '#4b7440', '#2f5230'], ['#466f3a', '#568047', '#385c33']].map((c, i) => this.look(c, {}, 26 + i, 16)),
      rock: this.look(['#6d727c', '#7d838e', '#5c616b', '#66705f'], {}, 28, 16),
      cap: this.look(['#b8452f', '#c9543c', '#a83c28', '#e8dcc8'], {}, 29, 12),
      stem: this.look(['#d8ccb0', '#c8bb9e'], {}, 30, 8),
    };
    const root = hidingPlaces(mats);
    root.scale.setScalar(BIG);
    root.position.set(WIDE / 2, 0, DEEP / 2);
    root.traverse((o) => o.isMesh && (o.castShadow = o.receiveShadow = true));
    this.scene.add(root);
    // Roots and low branches, so you see where a tree is in the way
    const roots = [];
    hides.filter((h) => h.t === 'oak').forEach((h) => {
      const [x, z] = toWorld(h.x, h.y);
      const r = h.r / UNITS;
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + rnd() * 0.3;
        const p = (d, y, t = 0) => [x + Math.cos(a + t) * d, y, z + Math.sin(a + t) * d];
        roots.push(tube([p(0.12, 0.6), p(0.32, 0.3), p(r * 0.6, 0.14, 0.15), p(r * 0.95, -0.02, 0.05)], [0.1, 0.12, 0.08, 0.02], 5).toNonIndexed());
      }
    });
    const legs = new THREE.Mesh(mergeGeometries(roots), bark);
    legs.geometry.computeVertexNormals();
    legs.receiveShadow = true;
    this.scene.add(legs);

    const free = (x, y, d) => !hides.some((h) => Math.hypot(h.x - x, h.y - y) < h.r + d) && !stones.some((s) => Math.hypot(s.x - x, s.y - y) < 17) && !inPond({ x: x / UNITS, z: y / UNITS }, 0.1);
    const o = new THREE.Object3D();
    const scatter = (geo, mat, n, put, d = 6) => {
      const m = new THREE.InstancedMesh(geo, mat, n);
      let k = 0;
      for (let t = 0; t < n * 6 && k < n; t++) {
        const [x, y] = [rnd() * W, rnd() * H];
        if (!free(x, y, d)) continue;
        const [wx, wz] = toWorld(x, y);
        o.position.set(wx, 0, wz);
        o.rotation.set(0, rnd() * 7, 0);
        o.scale.setScalar(1);
        put(o);
        o.updateMatrix();
        m.setMatrixAt(k++, o.matrix);
      }
      m.count = k;
      m.receiveShadow = true;
      this.scene.add(m);
    };
    // And what holds up a boulder
    hides.filter((h) => h.t === 'boulder').forEach((h) => {
      const [x, z] = toWorld(h.x, h.y);
      const r = (h.r / UNITS) * 0.86;
      const foot = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0).scale(1, 0.42, 0.95).rotateY(h.x + 0.6).translate(x, 0.04, z), mats.rock);
      foot.receiveShadow = true;
      this.scene.add(foot);
    });
    // Three blades each. On the TV they'd only flicker.
    const blade = mergeGeometries([0, 2.1, 4.2].map((a) => new THREE.ConeGeometry(0.022, 0.17, 3).rotateX(0.3).translate(0, 0.08, 0.03).rotateY(a)));
    const some = this.phone ? 1 : 0.4;
    ['#4a7a45', '#3c6a42', '#61804a'].forEach((c, i) => scatter(blade, this.look([c, c], both, 40 + i, 4), Math.round(1500 * some), (p) => p.scale.set(1 + rnd() * 0.6, 0.6 + rnd() * 1.2, 1 + rnd() * 0.6)));
    // Ferns: a rosette of leaves
    const leaf = [0, 1, 2, 3, 4, 5].map((i) => new THREE.PlaneGeometry(0.07, 0.25, 1, 2).translate(0, 0.125, 0).rotateX(0.95).rotateY((i / 6) * Math.PI * 2 + (i % 2) * 0.2));
    scatter(mergeGeometries(leaf), this.look(['#3b7a4c', '#2f6a42', '#4c8a55'], both, 44, 8), Math.round(260 * some), (p) => p.scale.setScalar(0.7 + rnd() * 0.8), 10);
    scatter(new THREE.DodecahedronGeometry(0.08, 0), mats.rock, 130, (p) => p.scale.set(0.7 + rnd(), 0.6, 0.7 + rnd()));
    scatter(new THREE.ConeGeometry(0.05, 0.05, 6).translate(0, 0.09, 0), mats.cap, 60, () => {});

    // Dark trees all around, so the forest doesn't end in nothing
    const n = this.phone ? 300 : 170;
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.27, 6, 6).translate(0, 3, 0), bark, n);
    const pine = mergeGeometries([[1.5, 2.6, 2.6], [1.15, 2.3, 4.2], [0.75, 2, 5.7]].map(([r, h, y]) => new THREE.ConeGeometry(r, h, 7).translate(0, y, 0)));
    const crown = new THREE.InstancedMesh(pine, this.look(['#16301f', '#1b3a26', '#12281b'], {}, 50, 16), n);
    for (let k = 0; k < n; ) {
      const [x, z] = [-13 + rnd() * (WIDE + 26), -13 + rnd() * (DEEP + 26)];
      const out = Math.max(-x, x - WIDE, -z, z - DEEP);
      // The TV looks in from the front: nothing tall may stand there.
      if (out < (this.phone ? 0.9 : 1.4) || (!this.phone && z > DEEP - 1)) continue;
      // Not where the Seeker looks from at the start of a game either
      if (stones.some((s) => s.t === 'start' && Math.hypot(s.x / UNITS - x, s.y / UNITS - z) < 5)) continue;
      o.position.set(x, 0, z);
      o.rotation.set((rnd() - 0.5) * 0.08, rnd() * 7, (rnd() - 0.5) * 0.08);
      o.scale.setScalar(0.6 + rnd() * 0.7);
      o.updateMatrix();
      trunk.setMatrixAt(k, o.matrix);
      crown.setMatrixAt(k++, o.matrix);
    }
    this.scene.add(trunk, crown);
  }

  pond() {
    const water = this.look(['#2a5a78', '#24506c', '#326888', '#1f4660'], { emissive: '#16384e' }, 60, 24);
    water.map.repeat.set(3, 3);
    this.water = new THREE.Mesh(new THREE.CircleGeometry(POND.r, 18).rotateX(-Math.PI / 2).translate(POND.x, 0.03, POND.z), water);
    const rock = this.look(['#6d727c', '#7d838e', '#5c6b55'], {}, 61, 12);
    const rim = mergeGeometries(
      Array.from({ length: 17 }, (_, i) => {
        const a = (i / 17) * Math.PI * 2;
        return new THREE.DodecahedronGeometry(0.17 + (i % 3) * 0.035, 0).scale(1.2, 0.6, 1).rotateY(i).translate(POND.x + Math.cos(a) * (POND.r + 0.05), 0.02, POND.z + Math.sin(a) * (POND.r + 0.05));
      })
    );
    const pad = this.look(['#4f8a4a', '#5c9a55'], {}, 62, 8);
    const pads = mergeGeometries([[0.5, 0.4, 0.2], [-0.6, 0.2, 0.24], [0.1, -0.7, 0.17], [-0.3, 0.8, 0.15]].map(([x, z, r]) => new THREE.CircleGeometry(r, 9, 0.3, 5.7).rotateX(-Math.PI / 2).translate(POND.x + x, 0.045, POND.z + z)));
    this.scene.add(this.water, new THREE.Mesh(rim, rock), new THREE.Mesh(pads, pad));
  }

  // ---- the lantern, and the Seeker who carries it
  lamp() {
    const g = (this.lantern = new THREE.Group());
    const y = LANTERN_HEIGHT * BIG;
    const add = (geo, mat) => {
      const m = new THREE.Mesh(geo, mat);
      g.add(m);
      return m;
    };
    add(lanternShape().translate(0, y, 0), this.wardrobe.sheet('lantern').sheet);
    add(glassShape().translate(0, y, 0), new THREE.MeshBasicMaterial({ color: '#ffcf80', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    this.seeker = new PictureFigure('seeker', null, this.wardrobe);
    this.seeker.group.scale.setScalar(TALL);
    this.seeker.group.visible = false;
    this.scene.add(this.seeker.group);
    this.flame = add(new THREE.OctahedronGeometry(0.045, 0).scale(1, 1.6, 1).translate(0, y, 0), new THREE.MeshBasicMaterial({ color: '#fff0c0' }));
    const halo = glowing(this.glow, '#ffb04a', 0.9);
    halo.position.y = y;
    halo.scale.setScalar(1.5);
    this.halo = halo;
    const light = (this.light = new THREE.PointLight('#ffb765', 1, 5, 1));
    light.position.y = y;
    light.castShadow = true;
    light.shadow.mapSize.setScalar(512);
    light.shadow.bias = -0.004;
    light.shadow.camera.near = 0.2;
    g.add(halo, light);
    g.visible = false;
    this.scene.add(g);
  }

  // The lantern is on this stone, with this light. known: the lit cells, worked out by the rules.
  setLantern(stone, level, grid) {
    const key = `${stone}|${level}`;
    if (this.lit === key) return;
    const jump = !this.lit;
    this.lit = key;
    const [x, z] = toWorld(stones[stone].x, stones[stone].y);
    this.goal = { x, z };
    if (jump) {
      this.lantern.position.set(x, 0, z);
      this.seeker.yaw = Math.atan2(WIDE / 2 - x, DEEP / 2 - z);
    }
    this.lantern.visible = this.seeker.group.visible = true;
    const { radius, rayLength } = lightFor(level);
    this.light.distance = (radius / UNITS) * 1.7;
    this.light.intensity = 7;
    this.carpet(grid, stones[stone], rayLength);
    this.renderer.shadowMap.needsUpdate = true;
  }
  carpet(grid, at, far) {
    if (this.edge) this.edge.forEach(drop);
    // The glow on the ground
    const small = document.createElement('canvas');
    small.width = GW;
    small.height = GH;
    const sg = small.getContext('2d');
    const im = sg.createImageData(GW, GH);
    for (let k = 0; k < grid.length; k++) {
      const d = Math.hypot(((k % GW) + 0.5) * CELL - at.x, (((k / GW) | 0) + 0.5) * CELL - at.y) / far;
      const v = grid[k] ? 255 * (0.62 + 0.38 * Math.min(1, d * 1.6)) : 0;
      im.data.set([v, v * 0.66, v * 0.27, 255], k * 4);
    }
    sg.putImageData(im, 0, 0);
    const big = document.createElement('canvas');
    big.width = GW * 4;
    big.height = GH * 4;
    const bg = big.getContext('2d');
    bg.imageSmoothingEnabled = true;
    bg.drawImage(small, 0, 0, big.width, big.height);
    const map = painted(big);
    map.colorSpace = THREE.SRGBColorSpace;
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(WIDE, DEEP).rotateX(-Math.PI / 2).translate(WIDE / 2, 0.075, DEEP / 2),
      new THREE.MeshBasicMaterial({ map, transparent: true, opacity: this.phone ? 0.42 : 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })
    );
    // And a shining veil where it ends, which can be seen from down on the ground
    const high = this.phone ? 0.75 : 0.22;
    const v = [];
    const up = [];
    edgesOf(grid).forEach((line) => {
      const p = line.map(([x, y]) => toWorld(x, y));
      for (let i = 1; i < p.length; i++) {
        const [[ax, az], [bx, bz]] = [p[i - 1], p[i]];
        v.push(ax, 0.02, az, bx, 0.02, bz, bx, high, bz, ax, 0.02, az, bx, high, bz, ax, high, az);
        up.push(1, 1, 0, 1, 0, 0);
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    geo.setAttribute('low', new THREE.Float32BufferAttribute(up, 1));
    this.time ??= { value: 0 };
    const veil = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { time: this.time },
        vertexShader: 'attribute float low; varying float k; varying vec3 w; varying float far; void main() { k = low; w = position; vec4 p = modelViewMatrix * vec4(position, 1.0); far = -p.z; gl_Position = projectionMatrix * p; }',
        fragmentShader: `uniform float time; varying float k; varying vec3 w; varying float far; void main() { float s = 0.78 + 0.22 * sin(w.x * 7.0 + w.z * 6.0 + time * 1.6); gl_FragColor = vec4(vec3(1.0, 0.62, 0.22) * pow(k, 1.6) * s * ${this.phone ? '0.75 * clamp(1.25 - far / 20.0, 0.12, 1.0)' : '0.5'}, 1.0); }`,
      })
    );
    veil.frustumCulled = false;
    this.edge = [glow, veil];
    this.scene.add(glow, veil);
  }

  // ---- fireflies. gone: a ring where one just went out.
  setFlies(flies, turn) {
    const seen = new Set();
    flies.forEach((f) => {
      const out = f.gone != null;
      if (out && f.gone < turn - 1) return;
      const key = `${f.id}${out}|${f.x}`;
      seen.add(key);
      if (this.flies.has(key)) return;
      const g = new THREE.Group();
      g.position.set(f.x, 0, f.z);
      if (out) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.5, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: FLY, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
        ring.position.y = 0.1;
        g.add(ring);
      } else {
        const halo = glowing(this.glow, FLY, 0.95);
        halo.scale.setScalar(this.phone ? 0.75 : 1.5);
        const bug = glowing(this.glow, '#ffffe0', 1);
        bug.scale.setScalar(this.phone ? 0.2 : 0.45);
        g.add(halo, bug);
      }
      g.userData = { out, seed: f.id * 1.9 };
      this.flies.set(key, g);
      this.scene.add(g);
    });
    this.flies.forEach((g, key) => {
      if (seen.has(key)) return;
      // They share the glow, so only what's their own goes.
      g.removeFromParent();
      g.children.forEach((c) => c.material.dispose());
      this.flies.delete(key);
    });
  }
  // The hiding place where everybody meets, or null
  setMeet(id) {
    if (this.met === id) return;
    this.met = id;
    if (this.ring) drop(this.ring);
    this.ring = null;
    if (id == null) return;
    const h = hides[id];
    const [x, z] = toWorld(h.x, h.y);
    const [r0, r1] = [h.r / UNITS, (h.r + RING) / UNITS];
    this.ring = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 40).rotateX(-Math.PI / 2).translate(x, 0.07, z), new THREE.MeshBasicMaterial({ color: '#4fb4d8', transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
    this.scene.add(this.ring);
  }
  // The ways out of the lantern's stone, with their numbers. pick: the one that's picked.
  setWays(at, list, pick) {
    const key = list.length ? `${at}:${list.map((w) => w.id).join()}:${pick}` : '';
    if (this.wayKey === key) return;
    this.wayKey = key;
    [...this.ways.children].forEach(drop);
    list.forEach((w) => {
      // Two stones further on, so the numbers are apart
      const [a, b] = [stones[at], stones[w.id]];
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const s = sign(String(w.n), w.id === pick ? '#7dff9a' : '#ffc46b', true);
      const [x, z] = toWorld(a.x + ((b.x - a.x) / d) * 52, a.y + ((b.y - a.y) / d) * 52);
      s.position.set(x, this.phone ? 0.55 : 0.4, z);
      s.scale.setScalar(this.phone ? 0.5 : w.id === pick ? 1.6 : 1.3);
      this.ways.add(s);
    });
  }

  // ---- the children. list[i]: { who, color, name, x, z, yaw, moving, frozen, air, wet } or null when not to be seen
  setKids(list, dt) {
    list.forEach((k, i) => {
      const was = this.kids[i];
      if (was && (!k || was.who !== k.who || was.color !== k.color)) {
        was.dispose();
        this.kids[i] = null;
      }
      if (!k) {
        if (this.signsOf[i]) this.signsOf[i].visible = false;
        return;
      }
      if (!this.kids[i]) {
        const c = (this.kids[i] = figure(k.who, k.color, this.wardrobe));
        c.color = k.color;
        c.up = 0;
        this.scene.add(c.group);
      }
      const c = this.kids[i];
      const big = this.phone ? 0.33 : 0.62;
      c.setFrozen(Boolean(k.frozen));
      c.up += ((k.air ? 1 : k.wet ? (k.moving ? -0.18 : -0.24) : 0) - c.up) * (1 - Math.exp(-7 * dt));
      c.group.position.set(k.x, Math.max(k.wet ? -1 : 0, c.up), k.z);
      c.group.rotation.y = k.yaw + Math.PI;
      c.group.scale.setScalar(big);
      c.group.visible = !k.hide;
      c.tick(dt, k.moving ? 1 : 0, Boolean(k.air));
      const text = `${k.name}|${k.color}|${Boolean(k.frozen)}`;
      if (this.signsOf[i]?.text !== text) {
        if (this.signsOf[i]) drop(this.signsOf[i]);
        this.signsOf[i] = Object.assign(sign(`${k.frozen ? '❄️ ' : ''}${k.name}`, k.color), { text });
        this.signs.add(this.signsOf[i]);
      }
      const s = this.signsOf[i];
      s.visible = Boolean(k.tag && !k.hide);
      s.position.set(k.x, Math.max(0, c.up) + (this.phone ? 0.92 : 1.9), k.z);
      s.scale.set(this.phone ? 0.8 : 2.6, this.phone ? 0.2 : 0.65, 1);
    });
    for (let i = list.length; i < this.kids.length; i++) {
      this.kids[i]?.dispose();
      if (this.signsOf[i]) drop(this.signsOf[i]);
    }
    this.kids.length = this.signsOf.length = list.length;
  }

  // It walks behind the lantern, and turns to where that goes.
  carry(dt, moving, dx, dz) {
    const s = this.seeker;
    if (moving) {
      const to = Math.atan2(dx, dz);
      s.yaw += Math.atan2(Math.sin(to - s.yaw), Math.cos(to - s.yaw)) * (1 - Math.exp(-5 * dt));
    }
    s.tick(dt, moving ? s.shape.waves : 0);
    s.group.rotation.y = s.yaw;
    const at = s.hold((LANTERN_HEIGHT * BIG + GRIP) / TALL);
    const p = this.lantern.position;
    const [sin, cos] = [Math.sin(s.yaw), Math.cos(s.yaw)];
    s.group.position.set(p.x - (at.x * cos + at.z * sin) * TALL, 0, p.z - (at.z * cos - at.x * sin) * TALL);
  }

  tick(dt) {
    this.t += dt;
    const { t } = this;
    if (this.time) this.time.value = t;
    if (this.goal) {
      const p = this.lantern.position;
      const [dx, dz] = [this.goal.x - p.x, this.goal.z - p.z];
      const d = Math.hypot(dx, dz);
      this.carry(dt, d > 0.02, dx, dz);
      if (d > 0.002) {
        const go = Math.min(d, Math.max(d > 3 ? d : 0, dt * 2.7));
        p.x += (dx / d) * go;
        p.z += (dz / d) * go;
        this.lantern.rotation.z = Math.sin(t * 9) * 0.05;
        if (d <= go + 0.01) this.renderer.shadowMap.needsUpdate = true;
      } else this.lantern.rotation.z *= 0.9;
    }
    const flicker = 1 + Math.sin(t * 11) * 0.03 + Math.sin(t * 17.3) * 0.025;
    this.halo.material.opacity = 0.85 * flicker;
    this.flame.scale.set(1, flicker, 1);
    this.water.material.map.offset.set(Math.sin(t * 0.25) * 0.1, t * 0.012);
    this.flies.forEach((g) => {
      const { out, seed } = g.userData;
      if (out) {
        const k = (t * 0.5 + seed) % 1;
        g.scale.setScalar(0.7 + k * 1.5);
        g.children[0].material.opacity = 0.85 * (1 - k);
        return;
      }
      g.children.forEach((c) => c.position.set(Math.sin(t * 1.1 + seed) * 0.12, 0.42 + Math.sin(t * 1.7 + seed * 2) * 0.09, Math.cos(t * 0.9 + seed) * 0.12));
      g.children[0].material.opacity = 0.7 + Math.sin(t * 3 + seed) * 0.25;
    });
    if (this.ring) this.ring.material.opacity = 0.2 + Math.sin(t * 2.4) * 0.08;
  }

  // view: { x, y, z, yaw, pitch }, or nothing for the whole forest from above (TV). shift: moves the picture left by that part.
  draw(view, dt = 0) {
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    const sharp = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt((1920 * 1080) / (w * h)));
    // How many pixels high the picture is. A phone gets the look of the old console, the TV has more to show.
    const lines = this.phone ? Math.min(420, h / (Math.max(1, Math.min(w, h) / 390) * 1.75)) : 540;
    const size = `${w}x${h}x${sharp}`;
    if (this.size !== size) {
      this.size = size;
      this.renderer.setPixelRatio(sharp);
      this.renderer.setSize(w, h, false);
      this.tv.fit(w, h, lines);
    }
    const c = this.camera;
    c.aspect = w / h;
    if (view) {
      c.fov = c.aspect < 1 ? Math.min(88, 60 + (1 - c.aspect) * 30) : 60;
      c.position.set(view.x, view.y, view.z);
      c.rotation.set(view.pitch, view.yaw, 0, 'YXZ');
    } else {
      // All of it has to fit, on a narrow screen too.
      c.fov = 40;
      const k = Math.max(1, 1.62 / c.aspect);
      c.position.set(WIDE / 2 + Math.sin(this.t * 0.12) * 0.5, 21.5 * k, DEEP / 2 + 17.5 * k);
      c.lookAt(WIDE / 2, 0, DEEP / 2 + 0.7);
    }
    c.updateProjectionMatrix();
    // Names can be read from far away too.
    if (view) this.signsOf.forEach((s) => s?.visible && s.scale.set(0.8, 0.2, 1).multiplyScalar(Math.max(1, s.position.distanceTo(c.position) / 3.2)));
    this.renderer.toneMappingExposure = this.brightness * (this.phone ? 1.1 : 1.3);
    this.tv.draw(this.scene, c, this.signs);
    if (dt) this.pace = (this.pace ?? dt) * 0.95 + dt * 0.05;
  }
  // Where a spot is on the screen, 0 to 1 from the top left (for tests and labels)
  where(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return [(v.x + 1) / 2, (1 - v.y) / 2];
  }
  rebuild() {
    this.renderer.shadowMap.needsUpdate = true;
  }
  dispose() {
    this.kids.forEach((k) => k?.dispose());
    this.seeker.dispose();
    this.signsOf.forEach((s) => s && drop(s));
    [this.scene, this.signs].forEach((s) =>
      s.traverse((o) => {
        o.geometry?.dispose();
        [].concat(o.material ?? []).forEach((m) => {
          m.map?.dispose();
          m.dispose();
        });
        if (o.isInstancedMesh) o.dispose();
        if (o.isLight) o.dispose?.();
      })
    );
    this.wardrobe.dispose();
    this.tv.dispose();
    stop3D(this);
  }
}

