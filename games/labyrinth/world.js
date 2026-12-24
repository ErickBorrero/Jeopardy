// The 3D labyrinth. One Stage draws the maze through any player's eyes: a phone draws its own
// view, and the TV draws whoever the host picked (or everyone at once).
import * as THREE from 'three';
import { DX, DY, inRoom, isOpen } from './game.js';
import * as paint from './textures.js';
import { stop3D } from '../../shared/start3d.js';

const C = 3; // size of a square
const EYE = 1.5;
const BACK = 0.95; // the eyes sit a bit behind the middle, so side passages are easy to see
const QUADRANT = ['#ff5a6e', '#ffd34d', '#6fb8ff', '#d58bff']; // flowers / banners, by corner of the maze

// How each world looks. H, T: height and thickness of the walls. leafy: hedges with leaves and flowers;
// the others have flat stones on top and something hanging on the walls (banner). cap: color of those top
// stones (none: same as the wall). torch: [halo, flame] colors. night: bright beams that glow against the sky.
const LOOKS = {
  hedge: { H: 2.9, T: 0.78, fog: 0xcfd9c4, density: 0.013, hemi: [0xe4efff, 0x7c8450, 2.1], sun: [0xffe2b4, 3.2], sunAt: [0.62, 0.85, 0.42], lantern: 0, leafy: true, wall: paint.hedgeWall, floor: paint.grassFloor, arch: 0xe9e4d4 },
  stone: { H: 2.8, T: 0.6, fog: 0x18263a, density: 0.03, hemi: [0x9db8e6, 0x3a4530, 1.7], sun: [0xc4d6ff, 1.7], sunAt: [-0.5, 1, 0.45], lantern: 8, night: true, wall: paint.stoneWall, floor: paint.stoneFloor, arch: 0x8d8f80, torch: [0xff8a30, 0xffc060], banner: paint.bannerCloth },
  ice: { H: 2.8, T: 0.62, fog: 0x8fbad6, density: 0.02, hemi: [0xd6ecff, 0x7f9cc0, 2.15], sun: [0xe6f3ff, 1.5], sunAt: [0.5, 1, -0.4], lantern: 2, night: true, wall: paint.iceWall, floor: paint.snowFloor, arch: 0xdff1ff, cap: 0xffffff, torch: [0x3f9dff, 0xc4ecff], banner: paint.bannerCloth },
  desert: { H: 2.8, T: 0.62, fog: 0xe0a06c, density: 0.015, hemi: [0xffd9b8, 0x9a6a3c, 1.7], sun: [0xffc98a, 2.6], sunAt: [0.7, 0.62, 0.35], lantern: 1, wall: paint.desertWall, floor: paint.sandFloor, arch: 0xe2bf86, torch: [0xff8a30, 0xffc060], banner: paint.bannerCloth },
  candy: { H: 2.7, T: 0.66, fog: 0xf8d3e6, density: 0.013, hemi: [0xfff2fa, 0xd9b6c8, 2.55], sun: [0xfff0d8, 2.1], sunAt: [0.5, 0.95, 0.5], lantern: 0, wall: paint.candyWall, floor: paint.candyFloor, arch: 0xffffff, cap: 0xff8fba, banner: paint.lollipop, hang: 0.34 },
  lava: { H: 2.8, T: 0.62, fog: 0x3a0f0a, density: 0.028, hemi: [0xffa888, 0x7a2c18, 1.75], sun: [0xff9a66, 1.5], sunAt: [-0.5, 0.9, 0.5], lantern: 7, night: true, wall: paint.lavaWall, floor: paint.lavaFloor, arch: 0x6a5048, torch: [0xff6a20, 0xffd070], banner: paint.bannerCloth },
};

const cache = {};
const once = (key, make) => (cache[key] ??= make());
// Only keep the pictures of the world that's on: six worlds' worth is a lot for a phone.
function forgetOthers(style) {
  for (const key of Object.keys(cache)) {
    if (!/^(sky|floor|wall|banner)-/.test(key) || key.endsWith(`-${style}`)) continue;
    (cache[key].isTexture ? [cache[key]] : Object.values(cache[key])).forEach((t) => t.dispose());
    delete cache[key];
  }
}
const hash = (i, k = 0) => {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// A box whose picture keeps its scale on every side (one picture = one square wide, one wall high).
function block(w, h, d, H) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const size = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) uv.setXY(f * 4 + v, (uv.getX(f * 4 + v) * size[f][0]) / C, (uv.getY(f * 4 + v) * size[f][1]) / H);
  return g;
}

export class Stage {
  constructor(canvas, { phone = false } = {}) {
    this.canvas = canvas;
    this.phone = phone;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, phone ? 1.75 : 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.08, 400);
    this.dark = 0;
    this.darkTo = 0;
    this.time = 0;
    this.slow = { frames: 0, time: 0 };
  }

  dispose() {
    this.clear();
    stop3D(this);
  }
  // For start3d.js. The shadows are the only thing that isn't put back by itself.
  rebuild() {
    this.renderer.shadowMap.needsUpdate = true;
  }
  clear() {
    this.scene?.traverse((o) => {
      o.geometry?.dispose();
      if (o.isInstancedMesh) o.dispose();
      if (o.material) [].concat(o.material).forEach((m) => m.dispose());
    });
    this.tags?.forEach((t) => t.dispose());
    this.tags = [];
    this.scene = null;
  }

  // players: [{ name, color }]
  load({ maze, style, mode, beacon = true, players }) {
    this.clear();
    const look = LOOKS[style] ?? LOOKS.hedge;
    forgetOthers(style);
    Object.assign(this, { maze, style, look, n: maze.n, mode });
    const { n } = maze;
    const scene = (this.scene = new THREE.Scene());
    scene.fog = new THREE.FogExp2(look.fog, look.density);
    const mid = ((n - 1) / 2) * C;

    // Sky and light
    this.skyMat = new THREE.MeshBasicMaterial({ map: once(`sky-${style}`, () => paint.sky(style)), side: THREE.BackSide, fog: false, depthWrite: false });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 20), this.skyMat);
    this.sky.renderOrder = -1;
    scene.add(this.sky);
    this.hemi = new THREE.HemisphereLight(...look.hemi);
    scene.add(this.hemi);
    const sun = (this.sun = new THREE.DirectionalLight(...look.sun));
    const dir = new THREE.Vector3(...look.sunAt).normalize();
    sun.position.set(mid, 0, mid).addScaledVector(dir, 90);
    sun.target.position.set(mid, 0, mid);
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(this.phone ? 2048 : 4096);
    const half = (n * C) / 1.35;
    Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 20, far: 170 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.05;
    scene.add(sun, sun.target);
    this.lantern = new THREE.PointLight(0xffca94, look.lantern, 16, 1.35);
    scene.add(this.lantern);

    // Ground
    this.glowing = []; // what shines by itself (lava); it goes out with the lights
    const floor = once(`floor-${style}`, look.floor);
    const span = n + 24 + ((n + 24) % 2 === n % 2 ? 0 : 1);
    const ground = new THREE.PlaneGeometry(span * C, span * C);
    ground.attributes.uv.array.forEach((v, i, a) => (a[i] = v * span));
    const floorMesh = new THREE.Mesh(ground, this.shining(new THREE.MeshLambertMaterial({ map: floor.map }), floor));
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(mid, 0, mid);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    this.buildWalls();
    this.buildGoals(beacon);

    // Players
    this.avatars = players.map((p) => this.avatar(p));
    this.crumbs = players.map((p) => {
      const m = new THREE.InstancedMesh(new THREE.CircleGeometry(0.17, 14), new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.85, depthWrite: false }), n * n);
      m.count = 0;
      m.seen = new Set();
      m.frustumCulled = false;
      scene.add(m);
      return m;
    });
    this.renderer.shadowMap.needsUpdate = true;
  }

  shining(material, { glow }) {
    if (!glow) return material;
    material.emissiveMap = glow;
    material.emissive.set(0xffffff);
    this.glowing.push(material);
    return material;
  }

  buildWalls() {
    const { maze, n, look, scene, style } = this;
    const { H, T } = look;
    const stone = !look.leafy;
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const mat = new THREE.Matrix4();
    const tint = new THREE.Color();

    // Every place a wall could stand. side: lying east-west (0) or north-south (1).
    const edges = (this.edges = []);
    for (let y = 0; y <= n; y++) for (let x = 0; x < n; x++) edges.push({ x, y, side: 0 });
    for (let y = 0; y < n; y++) for (let x = 0; x <= n; x++) edges.push({ x, y, side: 1 });
    edges.forEach((e, i) => {
      e.i = i;
      e.px = (e.side ? e.x - 0.5 : e.x) * C;
      e.pz = (e.side ? e.y : e.y - 0.5) * C;
      e.ang = (e.side ? Math.PI / 2 : 0) + (hash(i, 9) > 0.5 ? Math.PI : 0);
      e.up = this.standing(e, maze) ? 1 : 0;
      e.to = e.up;
      e.corner = (e.x > n / 2 ? 1 : 0) + (e.y > n / 2 ? 2 : 0);
      // Nothing hangs on the walls where the entrances are.
      e.gate = maze.gates.some((g) => (g.side % 2 === 0 ? !e.side && e.x === g.x && e.y === (g.side ? n : 0) : e.side && e.y === g.y && e.x === (g.side === 1 ? n : 0)));
      e.edge = e.side ? e.x === 0 || e.x === n : e.y === 0 || e.y === n;
    });

    const wall = once(`wall-${style}`, look.wall);
    const wallMat = wall.bump
      ? this.shining(new THREE.MeshStandardMaterial({ map: wall.map, bumpMap: wall.bump, bumpScale: 4, roughness: 0.95 }), wall)
      : new THREE.MeshLambertMaterial({ map: wall.map });
    const walls = (this.walls = new THREE.InstancedMesh(block(C - T, H, T, H), wallMat, edges.length));
    this.parts = [{ mesh: walls, per: 1, local: () => new THREE.Matrix4().makeTranslation(0, H / 2, 0) }];
    edges.forEach((e, i) => walls.setColorAt(i, tint.setScalar(0.88 + hash(i) * 0.2)));

    // Corner posts (not inside the middle room).
    const posts = [];
    for (let y = 0; y <= n; y++)
      for (let x = 0; x <= n; x++) if (!(inRoom(n, x - 1, y - 1) && inRoom(n, x, y))) posts.push([(x - 0.5) * C, (y - 0.5) * C]);
    const pw = stone ? T + 0.16 : T;
    const ph = stone ? H + 0.14 : H - 0.005;
    const post = new THREE.InstancedMesh(block(pw, ph, pw, H), wallMat, posts.length);
    posts.forEach(([x, z], i) => {
      post.setMatrixAt(i, mat.compose(new THREE.Vector3(x, ph / 2, z), q.setFromAxisAngle(up, (Math.floor(hash(i, 4) * 4) * Math.PI) / 2), new THREE.Vector3(1, 1, 1)));
      post.setColorAt(i, tint.setScalar(0.85 + hash(i, 2) * 0.2));
    });
    scene.add(post);
    const solid = [walls, post];

    if (stone) {
      // Flat stones along the top of the walls and the corner pillars.
      const capMat = look.cap ? new THREE.MeshLambertMaterial({ color: look.cap }) : wallMat;
      const cap = new THREE.InstancedMesh(block(C - T, 0.2, T + 0.16, H), capMat, edges.length);
      edges.forEach((e, i) => cap.setColorAt(i, tint.setScalar(look.cap ? 0.92 + hash(i, 3) * 0.08 : 1.1 + hash(i, 3) * 0.25)));
      this.parts.push({ mesh: cap, per: 1, local: () => new THREE.Matrix4().makeTranslation(0, H, 0) });
      const top = new THREE.InstancedMesh(block(pw + 0.2, 0.2, pw + 0.2, H), capMat, posts.length);
      posts.forEach(([x, z], i) => {
        top.setMatrixAt(i, mat.makeTranslation(x, ph + 0.1, z));
        top.setColorAt(i, tint.setScalar(look.cap ? 1 : 1.2));
      });
      scene.add(top);
      solid.push(cap, top);

      // Torches on some walls, and cloth banners in the colors of each corner of the maze.
      const [haloColor, flameColor] = look.torch ?? [];
      const torch = edges.map((e) => look.torch && (!e.edge || hash(e.i, 5) < 0.5) && hash(e.i, 6) < 0.16);
      const stick = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.035, 0.6, 7), new THREE.MeshLambertMaterial({ color: 0x4a3524 }), edges.length * 2);
      const zSide = (k) => (k ? -1 : 1);
      this.parts.push({ mesh: stick, per: 2, show: (e) => torch[e.i], local: (e, k) => new THREE.Matrix4().makeRotationX(zSide(k) * 0.3).setPosition(0, 1.78, zSide(k) * (T / 2 + 0.12)) });
      const glowTex = once('glow', paint.glow);
      const halo = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.1, 2.1), new THREE.MeshBasicMaterial({ map: glowTex, color: haloColor, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false }), edges.length * 2);
      this.parts.push({ mesh: halo, per: 2, show: (e) => torch[e.i], local: (e, k) => new THREE.Matrix4().makeRotationY(k ? Math.PI : 0).setPosition(0, 2, zSide(k) * (T / 2 + 0.03)) });
      const flames = (this.flames = []);
      edges.forEach((e) => torch[e.i] && !e.gate && [0, 1].forEach((k) => flames.push({ e, k })));
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(flames.length * 3), 3));
      this.flameMesh = new THREE.Points(geo, new THREE.PointsMaterial({ map: glowTex, color: flameColor, size: 0.75, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      this.flameMesh.frustumCulled = false;
      scene.add(this.flameMesh);

      const banner = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.8, 1.45), new THREE.MeshLambertMaterial({ map: once(`banner-${style}`, look.banner), alphaTest: 0.5, side: THREE.DoubleSide }), edges.length * 2);
      edges.forEach((e, i) => [0, 1].forEach((k) => banner.setColorAt(i * 2 + k, tint.set(QUADRANT[e.corner]).multiplyScalar(0.95))));
      this.parts.push({ mesh: banner, per: 2, show: (e) => !torch[e.i] && hash(e.i, 7) < (look.hang ?? 0.17), local: (e, k) => new THREE.Matrix4().makeRotationY(k ? Math.PI : 0).setPosition(0, 1.65, zSide(k) * (T / 2 + 0.03)) });
      scene.add(cap, stick, halo, banner);
    } else {
      this.flames = null;
      // Tufts of leaves that break up the flat sides and the clipped top edge.
      const side = this.phone ? 5 : 9;
      const top = this.phone ? 5 : 8;
      const per = side * 2 + top;
      const tuft = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshLambertMaterial({ map: once('leaf', paint.leafCard), alphaTest: 0.5, side: THREE.DoubleSide }), edges.length * per);
      const e3 = new THREE.Euler();
      this.parts.push({
        mesh: tuft,
        per,
        local: (e, k) => {
          const r = (j) => hash(e.i * 40 + k, j);
          const s = 0.5 + r(1) * 0.4;
          const along = (r(2) - 0.5) * (C - 0.5);
          if (k < side * 2) {
            const f = k % 2 ? -1 : 1;
            e3.set((r(3) - 0.5) * 0.7, (f < 0 ? Math.PI : 0) + (r(4) - 0.5) * 0.8, r(5) * 6.28);
            return new THREE.Matrix4().compose(new THREE.Vector3(along, 0.25 + r(6) * (H - 0.45), f * (T / 2 + 0.02)), new THREE.Quaternion().setFromEuler(e3), new THREE.Vector3(s, s, s));
          }
          e3.set((r(3) - 0.5) * 0.9, r(4) * 6.28, (r(5) - 0.5) * 0.9);
          return new THREE.Matrix4().compose(new THREE.Vector3(along, H + 0.04, (r(6) - 0.5) * T), new THREE.Quaternion().setFromEuler(e3), new THREE.Vector3(s, s * 0.75, s));
        },
      });
      edges.forEach((e, i) => {
        for (let k = 0; k < per; k++) tuft.setColorAt(i * per + k, tint.setScalar(k < side * 2 ? 0.6 + hash(i * 40 + k, 8) * 0.5 : 0.95 + hash(i * 40 + k, 8) * 0.4));
      });
      // Flowers on some hedges: a different color in each corner of the maze.
      const many = 9;
      const flower = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshLambertMaterial({ map: once('flower', paint.flowerCard), alphaTest: 0.5, side: THREE.DoubleSide }), edges.length * many * 2);
      edges.forEach((e, i) => {
        for (let k = 0; k < many * 2; k++) flower.setColorAt(i * many * 2 + k, tint.set(QUADRANT[e.corner]));
      });
      this.parts.push({
        mesh: flower,
        per: many * 2,
        show: (e) => hash(e.i, 11) < 0.3,
        local: (e, k) => {
          const f = k % 2 ? -1 : 1;
          const r = (j) => hash(e.i * 31 + k, j);
          const cx = (hash(e.i, 12) - 0.5) * 1.2;
          const cy = 0.9 + hash(e.i, 13) * 1;
          return new THREE.Matrix4()
            .compose(new THREE.Vector3(cx + (r(1) - 0.5) * 0.95, cy + (r(2) - 0.5) * 0.95, f * (T / 2 + 0.13 + r(3) * 0.06)), new THREE.Quaternion().setFromEuler(e3.set((r(4) - 0.5) * 0.6, f < 0 ? Math.PI : 0, r(5) * 6)), new THREE.Vector3(1, 1, 1).multiplyScalar(0.8 + r(6) * 0.6));
        },
      });
      scene.add(tuft, flower);
    }
    scene.add(walls);
    solid.forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
    });
    this.parts.forEach((p) => {
      p.mesh.frustumCulled = false;
      if (!solid.includes(p.mesh) && p.mesh.material.isMeshLambertMaterial) p.mesh.receiveShadow = true;
      // Where each piece sits on its wall never changes, only the wall's height.
      p.at = edges.flatMap((e) => Array.from({ length: p.per }, (_, k) => (!p.show || (p.show(e) && !e.gate) ? p.local(e, k) : null)));
    });
    edges.forEach((e) => this.placeEdge(e));
    this.parts.forEach((p) => (p.mesh.instanceMatrix.needsUpdate = true));
  }

  standing(e, maze) {
    const { n } = maze;
    if (e.side ? e.x === 0 || e.x === n : e.y === 0 || e.y === n) return true;
    return !isOpen(maze, e.x, e.y, e.side ? 3 : 0);
  }

  placeEdge(e) {
    const { H } = this.look;
    const base = new THREE.Matrix4().makeRotationY(e.ang).setPosition(e.px, (e.up - 1) * (H + 0.5), e.pz);
    const gone = new THREE.Matrix4().makeScale(0, 0, 0);
    const m = new THREE.Matrix4();
    for (const p of this.parts) {
      for (let k = 0; k < p.per; k++) {
        const at = p.at[e.i * p.per + k];
        p.mesh.setMatrixAt(e.i * p.per + k, at && e.up > 0 ? m.multiplyMatrices(base, at) : gone);
      }
    }
    if (this.flames) {
      const pos = this.flameMesh.geometry.attributes.position;
      this.flames.forEach((f, i) => {
        if (f.e !== e) return;
        const v = new THREE.Vector3(0, 2.17, (f.k ? -1 : 1) * (this.look.T / 2 + 0.22)).applyMatrix4(base);
        pos.setXYZ(i, v.x, e.up > 0.5 ? v.y : -99, v.z);
        pos.needsUpdate = true;
      });
    }
  }

  // The walls moved: lower and raise the ones that changed.
  setMaze(maze) {
    this.maze = maze;
    this.edges.forEach((e) => (e.to = this.standing(e, maze) ? 1 : 0));
  }

  buildGoals(beacon) {
    const { maze, n, scene, look } = this;
    const mid = ((n - 1) / 2) * C;
    const glowTex = once('glow', paint.glow);
    this.spin = [];
    this.beams = [];
    const addBeam = (x, z, color, r) => {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, 46, 20, 1, true),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: look.night ? 0.5 : 0.8, blending: look.night ? THREE.AdditiveBlending : THREE.NormalBlending, alphaMap: once('beam', paint.beam), depthWrite: false, side: THREE.DoubleSide, fog: false })
      );
      m.position.set(x, 23 + 2.3, z); // starts just above the cup / doorway
      scene.add(m);
      this.beams.push(m);
    };

    // The middle: a golden cup on a round stone stand (racing in), or just the stand (racing out).
    const standMat = new THREE.MeshStandardMaterial({ color: 0xb9b3a0, roughness: 0.8 });
    const steps = [[1.15, 0.14, 0.07], [0.85, 0.14, 0.21], [0.42, 0.7, 0.63], [0.56, 0.1, 1.03]];
    if (this.mode === 'center') {
      steps.forEach(([r, h, y]) => {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 28), standMat);
        m.position.set(mid, y, mid);
        m.castShadow = m.receiveShadow = true;
        scene.add(m);
      });
      const gold = new THREE.MeshStandardMaterial({ color: 0xffc93a, metalness: 0.55, roughness: 0.28, emissive: 0x9a5a00, emissiveIntensity: 0.55 });
      const cup = new THREE.Group();
      const shape = [[0, 0], [0.24, 0], [0.24, 0.06], [0.08, 0.12], [0.06, 0.3], [0.2, 0.42], [0.31, 0.62], [0.34, 0.86], [0.3, 0.86], [0.26, 0.62], [0, 0.46]].map(([x, y]) => new THREE.Vector2(x, y));
      cup.add(new THREE.Mesh(new THREE.LatheGeometry(shape, 28), gold));
      [1, -1].forEach((s) => {
        const h = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 8, 20), gold);
        h.position.set(s * 0.36, 0.64, 0);
        cup.add(h);
      });
      cup.position.set(mid, 1.1, mid);
      scene.add(cup);
      this.spin.push(cup);
      const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffcf50, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
      g.scale.setScalar(3.4);
      g.position.set(mid, 1.6, mid);
      scene.add(g);
      const l = new THREE.PointLight(0xffd070, 14, 11, 1.6);
      l.position.set(mid, 2.6, mid);
      scene.add(l);
      if (beacon) addBeam(mid, mid, look.night ? 0xffd76a : 0xffc21f, 0.5);
    }

    // Entrances: an arch with a glowing doorway in the outer wall.
    const archMat = new THREE.MeshLambertMaterial({ color: look.arch });
    const doorColor = this.mode === 'escape' ? 0x8dffb0 : 0x9fd0ff;
    maze.gates.forEach((g) => {
      const grp = new THREE.Group();
      const post = new THREE.BoxGeometry(0.26, 2.5, 0.3);
      [-0.85, 0.85].forEach((x) => {
        const p = new THREE.Mesh(post, archMat);
        p.position.set(x, 1.25, 0);
        grp.add(p);
      });
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.15, 8, 20, Math.PI), archMat);
      arc.scale.y = 0.55;
      arc.position.y = 2.42;
      grp.add(arc);
      const door = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.6), new THREE.MeshBasicMaterial({ color: doorColor, map: glowTex, transparent: true, opacity: this.mode === 'escape' ? 1 : 0.6, depthWrite: false }));
      door.position.set(0, 1.3, 0.03);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.6), new THREE.MeshBasicMaterial({ color: this.mode === 'escape' ? 0x2c9a5c : 0x2a3c58 }));
      back.position.set(0, 1.3, 0.01);
      grp.add(back, door);
      const off = C / 2 - look.T / 2 - 0.12;
      grp.position.set(g.x * C + DX[g.side] * off, 0, g.y * C + DY[g.side] * off);
      grp.rotation.y = [0, -Math.PI / 2, Math.PI, Math.PI / 2][g.side];
      scene.add(grp);
      if (this.mode === 'escape' && beacon) addBeam((g.x + DX[g.side] * 0.75) * C, (g.y + DY[g.side] * 0.75) * C, 0x8dffb0, 0.4);
    });
  }

  // A little hooded explorer in the player's color, with their name above.
  avatar({ name, color }) {
    const g = new THREE.Group();
    const cloth = new THREE.MeshLambertMaterial({ color });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.4, 1.02, 16), cloth);
    body.position.y = 0.56;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 18, 14), new THREE.MeshLambertMaterial({ color: 0xf0c8a0 }));
    head.position.set(0, 1.22, -0.04);
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.31, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), cloth);
    hood.position.set(0, 1.23, 0.05);
    hood.rotation.x = 0.55;
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.4, 0.2), new THREE.MeshLambertMaterial({ color: 0x7a5230 }));
    pack.position.set(0, 0.8, 0.3);
    const eye = new THREE.SphereGeometry(0.035, 8, 8);
    const ink = new THREE.MeshBasicMaterial({ color: 0x1a1410 });
    [-0.085, 0.085].forEach((x) => {
      const m = new THREE.Mesh(eye, ink);
      m.position.set(x, 1.24, -0.28);
      g.add(m);
    });
    g.add(body, head, hood, pack);
    const map = paint.nameTag(name, color);
    this.tags.push(map);
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
    tag.scale.set(1.5, 0.375, 1);
    tag.position.y = 1.78;
    g.add(tag);
    this.scene.add(g);
    return g;
  }

  // Dots on the ground where a player has been.
  addCrumb(i, x, y) {
    const m = this.crumbs?.[i];
    const key = y * this.n + x;
    if (!m || m.seen.has(key)) return;
    m.seen.add(key);
    m.setMatrixAt(m.count, new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(x * C, 0.025, y * C));
    m.count++;
    m.instanceMatrix.needsUpdate = true;
  }

  // Move everything along. walkers: one Walker per player (null: not shown).
  tick(dt, walkers) {
    if (!this.scene) return;
    this.time += dt;
    this.keepUp(dt);
    this.dark += (this.darkTo - this.dark) * (1 - Math.exp(-dt * 3.5));
    let moved = false;
    for (const e of this.edges) {
      if (e.up === e.to) continue;
      e.up = e.to > e.up ? Math.min(e.to, e.up + dt / 1.6) : Math.max(e.to, e.up - dt / 1.6);
      this.placeEdge(e);
      moved = true;
    }
    if (moved) {
      this.parts.forEach((p) => (p.mesh.instanceMatrix.needsUpdate = true));
      this.renderer.shadowMap.needsUpdate = true;
    }
    const lit = 1 - this.dark;
    const { look } = this;
    this.hemi.intensity = look.hemi[2] * (0.03 + 0.97 * lit);
    this.sun.intensity = look.sun[1] * lit;
    this.skyMat.color.setScalar(0.015 + 0.985 * lit);
    this.glowing.forEach((m) => (m.emissiveIntensity = 0.06 + 1.15 * lit));
    this.scene.fog.color.set(look.fog).multiplyScalar(lit * lit);
    this.scene.fog.density = look.density + this.dark * 0.2;
    this.beams.forEach((b) => {
      b.visible = this.dark < 0.4;
      b.rotation.y += dt * 0.3;
    });
    const flicker = 1 + Math.sin(this.time * 11) * 0.05 + Math.sin(this.time * 17.3) * 0.05;
    this.lantern.intensity = (look.lantern * lit + 5 * this.dark) * flicker;
    if (this.flameMesh && this.flames) this.flameMesh.material.size = 0.75 * flicker;
    this.spin.forEach((s) => (s.rotation.y += dt * 0.9));
    this.avatars.forEach((a, i) => {
      const w = walkers[i];
      a.visible = !!w;
      if (!w) return;
      // Everyone stands a little to one side, so two players in one hall don't overlap.
      const side = ((i % 4) - 1.5) * 0.24;
      a.position.set(w.cx * C + Math.cos(w.cyaw) * side, Math.abs(w.act?.far ? Math.sin(w.bob * Math.PI * 2) : 0) * 0.07, w.cz * C - Math.sin(w.cyaw) * side);
      a.rotation.y = w.cyaw;
    });
  }

  // Can't draw fast enough? Draw a little less sharply instead of stuttering.
  keepUp(dt) {
    const s = this.slow;
    s.frames++;
    s.time += dt;
    if (s.frames < 60) return;
    const ratio = this.renderer.getPixelRatio();
    if (s.time / s.frames > 0.028 && ratio > 0.75) {
      this.renderer.setPixelRatio(Math.max(0.75, ratio * 0.8));
    }
    s.frames = s.time = 0;
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h || (this.w === w && this.h === h)) return;
    this.w = w;
    this.h = h;
    this.renderer.setSize(w, h, false);
  }

  // views: [{ walker, me }], one for the whole screen or several side by side.
  draw(views) {
    if (!this.scene) return;
    this.resize();
    if (!this.w) return;
    const cols = views.length === 1 ? 1 : views.length <= 4 ? 2 : views.length <= 9 ? 3 : 4;
    const rows = Math.ceil(views.length / cols);
    const r = this.renderer;
    r.setScissorTest(views.length > 1);
    views.forEach(({ walker, me }, i) => {
      const w = this.w / cols;
      const h = this.h / rows;
      const gap = views.length > 1 ? 2 : 0;
      const x = (i % cols) * w;
      const y = this.h - (Math.floor(i / cols) + 1) * h;
      r.setViewport(x + gap, y + gap, w - gap * 2, h - gap * 2);
      r.setScissor(x + gap, y + gap, w - gap * 2, h - gap * 2);
      const v = walker.view();
      const cam = this.camera;
      cam.aspect = w / h;
      // Tall phone screens need a taller view to see enough to the sides.
      const wide = (Math.atan(Math.tan((70 * Math.PI) / 360) / cam.aspect) * 360) / Math.PI;
      cam.fov = Math.min(82, Math.max(60, wide));
      cam.position.set(v.x * C + Math.sin(v.yaw) * BACK, EYE + v.bob, v.z * C + Math.cos(v.yaw) * BACK);
      cam.rotation.set(-0.03, v.yaw, 0, 'YXZ');
      cam.updateProjectionMatrix();
      this.sky.position.set(cam.position.x, 0, cam.position.z);
      this.lantern.position.set(v.x * C + Math.sin(v.yaw) * 0.3, 1.9, v.z * C + Math.cos(v.yaw) * 0.3);
      const hidden = [];
      this.avatars.forEach((a, j) => {
        const close = a.position.distanceTo(cam.position) < 1.75;
        if (a.visible && (j === me || close)) {
          a.visible = false;
          hidden.push(a);
        }
      });
      this.crumbs.forEach((c, j) => (c.visible = j === me));
      r.render(this.scene, cam);
      hidden.forEach((a) => (a.visible = true));
    });
  }
}

// How the split screen is laid out (for the name labels on top of it).
export const splitCols = (n) => (n === 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : 4);
