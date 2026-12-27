// The 3D battle. One Stage draws every side's ocean on the same sea: the TV looks at all of them,
// a phone looks at one at a time. It only knows what it's told: ships that are still hiding are
// never sent to it, except a phone's own. In a browser that won't draw 3D it runs the same battle,
// and flat.js paints it.
import * as THREE from 'three';
import config from './config.json';
import { SHIPS, area, isKids, colName, leadMs, rowName, scorchedAt, shipCells, shipNames } from './game.js';
import { SEAS, makeSky, makeWater, swell } from './sea.js';
import { C, makeMissile, makePlatform, makeShip } from './ships.js';
import { Puffs } from './fx.js';
import { FlatPainter } from './flat.js';
import painted from '../../shared/painted.js';
import { stop3D } from '../../shared/start3d.js';
import { Sharpness } from '../../shared/sharpness.js';

const rand = (a, b) => a + Math.random() * (b - a);
const ease = (t) => t * t * (3 - 2 * t);
const FIRE = [[2.6, 1.15, 0.28], [2.2, 0.7, 0.12], [1.5, 0.32, 0.05]];
const UP = new THREE.Vector3(0, 1, 0);

// Small pictures painted once: the aiming brackets, soft dots, rings, the radar sweep.
const pictures = {};
function picture(name, size, draw) {
  if (pictures[name]) return pictures[name];
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  draw(cv.getContext('2d'), size);
  const t = painted(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return (pictures[name] = t);
}
const brackets = () =>
  picture('brackets', 128, (g, s) => {
    g.fillStyle = 'rgba(255,255,255,0.22)';
    g.fillRect(8, 8, s - 16, s - 16);
    g.strokeStyle = '#fff';
    g.lineWidth = 11;
    for (const [x, y, a, b] of [[10, 10, 1, 1], [s - 10, 10, -1, 1], [10, s - 10, 1, -1], [s - 10, s - 10, -1, -1]]) {
      g.beginPath();
      g.moveTo(x + a * 34, y);
      g.lineTo(x, y);
      g.lineTo(x, y + b * 34);
      g.stroke();
    }
  });
const dot = () =>
  picture('dot', 128, (g, s) => {
    const f = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    f.addColorStop(0, 'rgba(255,255,255,0.95)');
    f.addColorStop(0.55, 'rgba(255,255,255,0.45)');
    f.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = f;
    g.fillRect(0, 0, s, s);
  });
const ringPic = () =>
  picture('ring', 256, (g, s) => {
    const f = g.createRadialGradient(s / 2, s / 2, s * 0.3, s / 2, s / 2, s / 2);
    f.addColorStop(0, 'rgba(255,255,255,0)');
    f.addColorStop(0.7, 'rgba(255,255,255,0.9)');
    f.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = f;
    g.fillRect(0, 0, s, s);
  });
const sweepPic = () =>
  picture('sweep', 256, (g, s) => {
    const f = g.createConicGradient(0, s / 2, s / 2);
    f.addColorStop(0, 'rgba(110,255,150,0)');
    f.addColorStop(0.75, 'rgba(110,255,150,0.05)');
    f.addColorStop(1, 'rgba(140,255,170,0.95)');
    g.fillStyle = f;
    g.beginPath();
    g.arc(s / 2, s / 2, s / 2 - 2, 0, 7);
    g.fill();
    g.strokeStyle = 'rgba(140,255,170,0.9)';
    g.lineWidth = 3;
    for (const r of [0.98, 0.66, 0.33]) {
      g.beginPath();
      g.arc(s / 2, s / 2, (s / 2 - 3) * r, 0, 7);
      g.stroke();
    }
  });

// Flat pictures lying on squares of the ocean, all of one kind.
class Tiles {
  constructor(map, max, { y = 0.17, blending = THREE.NormalBlending, order = 3 } = {}) {
    this.y = y;
    this.list = [];
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending, toneMapped: false }), max);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    this.max = max;
  }
  // list: [{ x, z, size, color }]
  set(list) {
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    list = this.list = list.slice(0, this.max);
    list.forEach((t, i) => {
      m.makeScale(t.size ?? C, 1, t.size ?? C).setPosition(t.x, this.y, t.z);
      this.mesh.setMatrixAt(i, m);
      this.mesh.setColorAt(i, c.set(t.color ?? '#fff'));
    });
    this.mesh.count = list.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

export class Stage {
  // flat: do without 3D
  constructor(canvas, { phone = false, flat = false } = {}) {
    this.canvas = canvas;
    this.phone = phone;
    this.flat = flat;
    this.few = phone || flat; // less smoke and spray
    const r = (this.renderer = flat ? new FlatPainter(canvas, this) : new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }));
    this.sharp = new Sharpness(r, { phone, most: phone ? 2 : 1.5 });
    if (!flat) {
      r.shadowMap.enabled = true;
      r.shadowMap.type = THREE.PCFShadowMap;
      r.toneMapping = THREE.ACESFilmicToneMapping;
    }
    this.camera = new THREE.PerspectiveCamera(phone ? 42 : 38, 1, 0.3, 2200);
    if (flat) this.camera.up.set(0, 0, -1); // it looks straight down, so the far side is up
    this.probe = this.camera.clone();
    this.calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.time = 0;
    this.view = { kind: 'all' };
    this.at = null; // where the camera is and looks right now
    this.shake = 0;
  }

  dispose() {
    this.clear();
    stop3D(this);
  }
  // For start3d.js: with no id, the next picture builds the whole battle again.
  rebuild() {
    this.id = null;
  }
  clear() {
    this.scene?.traverse((o) => {
      if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose();
      if (o.isInstancedMesh) o.dispose();
      if (o.material) [].concat(o.material).forEach((m) => m.dispose());
    });
    this.labels?.forEach((t) => t.dispose());
    this.numbers && Object.values(this.numbers).forEach((t) => t.dispose());
    this.env?.dispose();
    this.scene = null;
  }

  // view: publicView() of the game
  load(view) {
    this.clear();
    this.id = view.id;
    this.n = view.n;
    this.kids = isKids(view);
    const sea = (this.sea = SEAS[view.sea % SEAS.length]);
    const scene = (this.scene = new THREE.Scene());
    this.renderer.toneMappingExposure = sea.exposure;
    const size = view.n * C;
    const count = view.sides.length;
    const cols = count <= 3 ? count : count === 4 ? 2 : 3;
    const rows = Math.ceil(count / cols);
    // A phone looks at one ocean at a time, so there they're far enough apart not to peek into each other.
    const gap = this.phone ? [36, 48] : [7, cols === 2 ? 5.5 : 10];
    this.boards = view.sides.map((s, i) => {
      const row = Math.floor(i / cols);
      const inRow = row === rows - 1 ? count - row * cols : cols;
      return { x: ((i % cols) - (inRow - 1) / 2) * (size + gap[0]), z: (row - (rows - 1) / 2) * (size + gap[1]), half: size / 2, n: view.n, color: s.color, name: rows > 1 && cols === 2 ? (i % 2 ? 'right' : 'left') : 'top' };
    });

    // Sky, light, water
    this.sky = makeSky(sea);
    scene.add(this.sky);
    if (!this.flat) {
      const pm = new THREE.PMREMGenerator(this.renderer);
      const mood = new THREE.Scene();
      mood.add(this.sky.clone());
      this.env = pm.fromScene(mood, 0.02, 1, 1000);
      pm.dispose();
      scene.environment = this.env.texture;
      scene.environmentIntensity = sea.night ? 1.7 : 0.75;
    }
    scene.add(new THREE.HemisphereLight(...sea.hemi));
    const dir = new THREE.Vector3(...sea.sun);
    dir.y = Math.max(dir.y, 0.55); // a very low sun would only give long shadows
    dir.z *= 0.5;
    dir.normalize();
    const sun = (this.sun = new THREE.DirectionalLight(new THREE.Color(...sea.sunColor), sea.light));
    sun.position.copy(dir).multiplyScalar(120);
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(this.phone ? 1024 : 2048);
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.03;
    this.shadowSpan(0, 0, Math.max(...this.boards.map((b) => Math.hypot(b.x, b.z) + b.half * 1.3)));
    scene.add(sun, sun.target);
    // A soft light from behind the camera, so the sides facing us are never black.
    const fill = new THREE.DirectionalLight(sea.night ? 0x9fbbee : 0xdfeaff, sea.night ? 0.9 : 0.7);
    fill.position.set(-20, 40, 60);
    scene.add(fill);
    this.flash = new THREE.PointLight(0xff9a40, 0, 34, 1.4);
    this.flash.power = 0;
    scene.add(this.flash);
    this.water = makeWater(sea, this.boards);
    scene.add(this.water);

    // Shadows on the water, letters and numbers, launch platforms
    this.labels = [];
    this.platforms = this.boards.map((b) => {
      const shade = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.42 }));
      shade.position.set(b.x, 0.11, b.z);
      shade.receiveShadow = true;
      const names = new THREE.Mesh(new THREE.PlaneGeometry(size + 2 * C, size + 2 * C).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.flat ? null : this.labelTexture(), transparent: true, depthWrite: false, toneMapped: false }));
      names.position.set(b.x, 0.16, b.z);
      names.renderOrder = 2;
      const pad = makePlatform(b.color);
      pad.position.set(b.x + b.half - 1.2, 0, b.z + b.half + 1.9);
      scene.add(shade, names, pad);
      return pad;
    });

    // Marks: white buoys for misses, burning red spots for hits
    const max = view.n * view.n * count;
    const buoy = new THREE.LatheGeometry([[0, -0.1], [0.27, -0.05], [0.33, 0.07], [0.25, 0.2], [0.09, 0.27], [0.06, 0.5], [0, 0.52]].map(([a, b]) => new THREE.Vector2(a, b)), 14);
    this.buoys = new THREE.InstancedMesh(buoy, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, emissive: 0xffffff, emissiveIntensity: sea.night ? 0.22 : 0.05 }), max);
    this.buoys.count = 0;
    this.buoys.frustumCulled = false;
    this.missDots = new Tiles(ringPic(), max, { y: 0.14, order: 2 });
    this.hitDots = new Tiles(dot(), max, { y: 0.18, blending: THREE.AdditiveBlending, order: 4 });
    this.glows = new Tiles(dot(), 60, { y: 0.15, blending: THREE.AdditiveBlending, order: 3 });
    this.scanTiles = new Tiles(brackets(), 90, { y: 0.15, order: 3 });
    this.pointTiles = new Tiles(brackets(), 40, { y: 0.19, order: 4 });
    this.aimTiles = new Tiles(brackets(), 160, { y: 0.22, order: 5 });
    this.scanTiles.mesh.material.opacity = 0.42;
    this.scanNumbers = new THREE.Group();
    scene.add(this.buoys, this.missDots.mesh, this.hitDots.mesh, this.glows.mesh, this.scanTiles.mesh, this.pointTiles.mesh, this.aimTiles.mesh, this.scanNumbers);
    this.numbers = {};

    this.puffs = new Puffs(this.few ? 1500 : 3600);
    this.puffs.mat.uniforms.uLight.value.set(...sea.smoke);
    scene.add(this.puffs.mesh);
    this.rings = Array.from({ length: 14 }, () => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ringPic(), transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending }));
      m.renderOrder = 4;
      m.visible = false;
      m.position.y = 0.2;
      scene.add(m);
      return m;
    });

    this.ships = {}; // 'side-name' (shipNames) → { mesh, side, ship, sunk, sink }
    this.fires = [];
    this.flying = [];
    this.later = []; // [{ at, run }]: what still has to happen, by this.time
    this.hidden = new Set(); // squares whose shot hasn't landed on screen yet
    this.shots = view.sides.map(() => '');
    this.landed = null;
    this.launched = null;
    this.at = null;
    this.sharp.warmUp();
  }

  shadowSpan(x, z, r) {
    const c = this.sun.shadow.camera;
    Object.assign(c, { left: -r, right: r, top: r, bottom: -r, near: 20, far: 260 });
    c.updateProjectionMatrix();
    const off = this.sun.position.clone().sub(this.sun.target.position);
    this.sun.target.position.set(x, 0, z);
    this.sun.position.set(x, 0, z).add(off);
  }

  labelTexture() {
    if (this.labels[0]) return this.labels[0];
    const n = this.n + 2;
    const px = Math.floor((this.phone ? 1024 : 1536) / n);
    const cv = document.createElement('canvas');
    cv.width = cv.height = px * n;
    const g = cv.getContext('2d');
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `${this.kids ? 400 : 800} ${px * (this.kids ? 0.72 : 0.56)}px system-ui, "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    g.lineWidth = px * 0.1;
    g.strokeStyle = 'rgba(0,10,20,0.75)';
    g.fillStyle = '#eafcff';
    const put = (text, x, y) => {
      if (!this.kids) g.strokeText(text, x * px, y * px);
      g.fillText(text, x * px, y * px);
    };
    for (let i = 0; i < this.n; i++) {
      put(colName(this.kids, i), i + 1.5, 0.52);
      put(rowName(this.kids, i), 0.52, i + 1.5);
    }
    const t = painted(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    this.labels.push(t);
    return t;
  }

  // The middle of a square.
  spot(board, cell) {
    const b = this.boards[board];
    return { x: b.x - b.half + (cell % this.n) * C + C / 2, z: b.z - b.half + Math.floor(cell / this.n) * C + C / 2 };
  }
  shipSpot(board, s) {
    const cells = shipCells(s, this.n);
    const a = this.spot(board, cells[0]);
    const b = this.spot(board, cells[cells.length - 1]);
    return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, turn: s.v ? Math.PI / 2 : 0 };
  }

  // ---------------------------------------------------------------- what's on the water

  // view: publicView(); own: this phone's ships, on ocean number me (the TV leaves them out).
  sync(view, { me = null, own = null } = {}) {
    if (!this.scene || view.id !== this.id) {
      this.load(view);
      // A page that's opened while a shot is landing draws it right away.
      this.last = { view, me, own };
    }
    if (view.phase === 'fly' && view.volley && this.launched !== view.volley.id) this.launch(view);
    if (view.phase === 'land' && view.volley && this.landed !== view.volley.id) this.land(view, me);
    this.last = { view, me, own };
    this.refresh();
  }

  refresh() {
    const { view, me, own } = this.last;
    const want = {};
    view.sides.forEach((s, i) => {
      const names = shipNames(s.ships);
      s.ships.forEach((x, k) => {
        const ship = i === me && own?.[k] ? { ...own[k], sunk: x.sunk } : x;
        if (ship.x == null || this.hidden.has(`${i}:${names[k]}`)) return;
        want[`${i}-${names[k]}`] = { side: i, name: names[k], ship };
      });
    });
    if (me != null && own) shipNames(own).forEach((name, k) => (want[`${me}-${name}`] ??= { side: me, name, ship: { ...own[k], sunk: false } }));
    for (const key of Object.keys(this.ships))
      if (!want[key]) {
        this.scene.remove(this.ships[key].mesh);
        delete this.ships[key];
      }
    for (const [key, { side, name, ship }] of Object.entries(want)) {
      let e = this.ships[key];
      const fresh = !e;
      const spot = this.shipSpot(side, ship);
      if (!e) {
        e = this.ships[key] = { mesh: makeShip(ship.type), side, sink: ship.sunk && !this.justSunk?.has(key) ? 1 : 0, x: spot.x, z: spot.z, turn: spot.turn, lift: 0 };
        this.scene.add(e.mesh);
      }
      if (ship.sunk && !e.sunk && !fresh && !this.justSunk?.has(key) && e.sink === 0) e.sink = 0.001;
      Object.assign(e, { ship, sunk: ship.sunk, to: spot });
      if (this.justSunk?.delete(key)) e.sink = 0.001;
      e.lifted = this.lifted === name && side === me;
    }

    // Buoys and hits
    const marks = view.sides.map((s, i) => [...s.shots].map((x, c) => (this.hidden.has(`${i}:${c}`) ? '.' : x)).join(''));
    const key = marks.join('|') + Object.values(this.ships).map((e) => `${e.side}${e.ship.type}${e.ship.x},${e.ship.y},${e.ship.v}${e.sunk}`).join();
    if (key === this.marksKey) return;
    this.marksKey = key;
    this.misses = [];
    const hits = [];
    this.fires = [];
    marks.forEach((str, i) => {
      const mine = new Map();
      Object.values(this.ships).forEach((e) => e.side === i && shipCells(e.ship, this.n).forEach((c, k) => mine.set(c, { e, k })));
      [...str].forEach((x, c) => {
        if (x === '.') return;
        const p = this.spot(i, c);
        if (x === 'm') return this.misses.push(p);
        const on = mine.get(c);
        if (!on?.e.sunk) hits.push({ ...p, size: C * 1.05, color: '#ff3a1e' });
        // A wreck burns in two places, everything else where it was hit.
        if (on?.e.sunk) {
          if (on.k % 2 === 1) this.fires.push({ ...p, y: 0.35, size: 0.8, wreck: true });
        } else this.fires.push({ ...p, y: on ? (on.e.ship.type === 'submarine' ? 0.5 : 0.85) : 0.2, size: 1 });
      });
    });
    this.hitDots.set(hits);
    this.missDots.set(this.misses.map((p) => ({ ...p, size: C * 0.72, color: '#cfe6ee' })));
    this.buoys.count = this.misses.length;
  }

  // ---------------------------------------------------------------- shots

  after(seconds, run) {
    if (seconds <= 0) run();
    else this.later.push({ at: this.time + seconds, run });
  }

  launch(view) {
    this.launched = view.volley.id;
    view.volley.shots.forEach((s, k) => {
      const seconds = (view.flight ?? 2.1) - 0.05;
      const to = this.spot(s.to, s.cell);
      if (s.kind === 'radar') return void this.sweep(s, seconds + 2.2);
      const b = this.boards[s.to];
      if (s.kind === 'torpedo') {
        // It runs up to the edge of the ocean; how far it gets shows when it lands.
        const start = s.dir === 'row' ? { x: b.x - b.half - 20, z: to.z } : { x: to.x, z: b.z + b.half + 20 };
        const edge = s.dir === 'row' ? { x: b.x - b.half, z: to.z } : { x: to.x, z: b.z + b.half };
        return void this.flying.push({ kind: 'torpedo', from: start, to: edge, t: 0, seconds, k });
      }
      const p = this.platforms[s.from].position;
      const from = new THREE.Vector3(p.x, 1.4, p.z);
      const fly = (cell, big, t, more) => {
        const mesh = makeMissile(big);
        const at = this.spot(s.to, cell);
        const end = new THREE.Vector3(at.x, 0, at.z);
        const h = 13 + from.distanceTo(end) * 0.34;
        this.scene.add(mesh);
        this.flying.push({ kind: 'missile', mesh, big, path: new THREE.CubicBezierCurve3(from, from.clone().setY(h), end.clone().lerp(from, 0.12).setY(h * 1.05), end), t, seconds, k, ...more });
      };
      if (s.kind === 'scorched') {
        // A whole swarm: every other square of the lines, each landing when the run gets there.
        const wait = view.volley.salvo ? leadMs(view.volley, k) / 1000 - config.scorchedSeconds : 0;
        area(this.n, s.kind, s.cell, s.dir).forEach((c, i) => {
          const at = scorchedAt(this.n, i) * config.scorchedSeconds;
          if ((i + Math.floor(i / config.scorchedLines)) % 2 === 0) fly(c, true, -(wait + at) / seconds, { swarm: true, early: config.scorchedSeconds - at });
        });
      } else fly(s.cell, s.kind === 'bomb', view.volley.salvo ? -leadMs(view.volley, k) / 1000 / seconds : -k * 0.12);
      for (let i = 0; i < 16; i++) this.puffs.add(from.x, 1, from.z, rand(-2, 2), rand(0.3, 1.6), rand(-2, 2), { life: rand(1, 2), size: 0.8, grow: 2.2, color: [0.8, 0.8, 0.82], alpha: 0.5, drag: 1.6 });
    });
  }

  land(view, me) {
    this.landed = view.volley.id;
    this.justSunk = this.justSunk ?? new Set();
    const { volley } = view;
    volley.shots.forEach((s, k) => {
      if (s.kind === 'radar') {
        if (!this.flying.some((f) => f.kind === 'sweep' && f.shot.cell === s.cell && f.shot.to === s.to)) this.sweep(s, 2);
        return;
      }
      const lead = leadMs(volley, k) / 1000;
      const cells = s.cells.map(([c]) => c);
      cells.forEach((c) => this.hidden.add(`${s.to}:${c}`));
      const fleet = view.sides[s.to].ships;
      const names = shipNames(fleet);
      const nameOf = (x) => names[fleet.findIndex((f) => f.type === x.type && f.x === x.x && f.y === x.y)] ?? x.type;
      if (s.to !== me) s.sunk.forEach((x) => this.hidden.add(`${s.to}:${nameOf(x)}`));
      // A team's missiles wait their turn: each one gets there right when it's supposed to land.
      if (volley.salvo)
        this.flying.filter((f) => f.k === k && f.mesh).forEach((f) => {
          const left = Math.max(0.05, lead - (f.early ?? 0));
          if (f.t > 0) f.seconds = left / Math.max(1 - f.t, 0.02);
          else f.t = 1 - left / f.seconds;
        });
      const boom = ([c, hit], quiet = false) => {
        this.hidden.delete(`${s.to}:${c}`);
        const p = this.spot(s.to, c);
        if (hit) this.explode(p.x, p.z, quiet ? 0.8 : 1);
        else this.splash(p.x, p.z, s.kind === 'torpedo' ? 0.45 : quiet ? 0.7 : 1);
      };
      const done = () => {
        s.sunk.forEach((x) => {
          this.hidden.delete(`${s.to}:${nameOf(x)}`);
          this.justSunk.add(`${s.to}-${nameOf(x)}`);
          const cs = shipCells(x, this.n);
          // It goes up from one end to the other.
          cs.forEach((c, i) => this.after(0.35 + i * 0.16, () => { const p = this.spot(s.to, c); this.explode(p.x, p.z, 1.15); }));
        });
        this.refresh();
      };
      // The missile disappears where it strikes.
      const strike = () => this.flying.filter((f) => f.k === k && f.mesh && !f.swarm).forEach((f) => (f.t = 9));
      if (s.kind === 'torpedo') {
        const b = this.boards[s.to];
        const at = this.spot(s.to, s.cell);
        const edge = s.dir === 'row' ? { x: b.x - b.half, z: at.z } : { x: at.x, z: b.z + b.half };
        const line = area(this.n, 'torpedo', s.cell, s.dir);
        const last = s.cells.length ? s.cells[s.cells.length - 1][0] : line[line.length - 1];
        this.flying = this.flying.filter((f) => f.kind !== 'torpedo' || f.k !== k);
        const start = lead - 0.25 - s.cells.length * 0.11;
        this.after(start, () => this.flying.push({ kind: 'torpedo', from: edge, to: this.spot(s.to, last), t: 0, seconds: lead - start, k }));
        s.cells.forEach((c, i) => this.after(c[1] ? lead : start + ((i + 1) / s.cells.length) * (lead - start), () => { boom(c); this.refresh(); }));
        this.after(lead + 0.05, done);
      } else if (s.kind === 'scorched') {
        const line = area(this.n, s.kind, s.cell, s.dir);
        s.cells.forEach((c) => this.after(lead - (1 - scorchedAt(this.n, line.indexOf(c[0]))) * config.scorchedSeconds, () => { boom(c, true); this.refresh(); }));
        this.after(lead + 0.05, done);
      } else {
        this.after(lead, () => {
          strike();
          s.cells.forEach((c, i) => this.after(i * 0.09, () => { boom(c, i > 0); this.refresh(); }));
        });
        this.after(lead + s.cells.length * 0.09 + 0.02, done);
      }
    });
  }

  sweep(shot, seconds) {
    const p = this.spot(shot.to, shot.cell);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(C * 3.3, C * 3.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: sweepPic(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0 }));
    mesh.position.set(p.x, 0.3, p.z);
    mesh.renderOrder = 5;
    this.scene.add(mesh);
    this.flying.push({ kind: 'sweep', mesh, shot, t: 0, seconds });
  }

  ring(x, z, size, life, color, strength = 1) {
    const m = this.rings.find((r) => !r.visible) ?? this.rings[Math.floor(Math.random() * this.rings.length)];
    m.visible = true;
    m.position.set(x, 0.2, z);
    m.material.color.set(...color);
    m.userData = { t: 0, life, size, strength };
  }

  splash(x, z, s = 1) {
    const { puffs } = this;
    const many = this.few ? 26 : 44;
    for (let i = 0; i < many * s; i++) {
      const a = rand(0, 6.28);
      const r = rand(0, 0.9);
      puffs.add(x + Math.cos(a) * 0.15, 0.1, z + Math.sin(a) * 0.15, Math.cos(a) * r * 1.5, rand(3, 9.5) * s ** 0.6 * (1.1 - r * 0.6), Math.sin(a) * r * 1.5, { life: rand(0.8, 1.6), size: 0.34 * s, grow: 1 * s, color: [0.86, 0.94, 1], alpha: 0.6, gravity: -9.5, drag: 0.35 });
    }
    for (let i = 0; i < 12 * s; i++) {
      const a = rand(0, 6.28);
      puffs.add(x, 0.3, z, Math.cos(a) * rand(0.6, 2), rand(0.4, 1.4), Math.sin(a) * rand(0.6, 2), { life: rand(0.9, 1.8), size: 0.8 * s, grow: 1.7 * s, color: [0.8, 0.88, 0.94], alpha: 0.32, drag: 1.4 });
    }
    this.ring(x, z, 5 * s, 1.4, [0.7, 0.85, 0.95], 0.6);
    this.after(0.25, () => this.ring(x, z, 3.4 * s, 1.5, [0.7, 0.85, 0.95], 0.4));
    this.shake = Math.max(this.shake, 0.1 * s);
  }

  explode(x, z, s = 1) {
    const { puffs } = this;
    const k = this.few ? 0.6 : 1;
    const y = 0.5;
    for (let i = 0; i < 30 * k; i++) {
      const a = rand(0, 6.28);
      const u = rand(-0.1, 1);
      const v = rand(1.5, 5) * s;
      const f = Math.sqrt(1 - Math.min(1, u * u)) * v;
      puffs.add(x, y, z, Math.cos(a) * f, u * v * 1.15 + 1, Math.sin(a) * f, { life: rand(0.35, 0.95), size: 0.8 * s, grow: 1.9 * s, color: FIRE[i % 3], alpha: 0.85, glow: 0.92, drag: 3.2 });
    }
    // The smoke comes a moment after the fireball.
    this.after(0.16, () => {
      for (let i = 0; i < 20 * k; i++) {
        const a = rand(0, 6.28);
        const g = rand(0.1, 0.24);
        puffs.add(x + rand(-0.4, 0.4), y + 0.3, z + rand(-0.4, 0.4), Math.cos(a) * rand(0.3, 1.5), rand(1.6, 4.2), Math.sin(a) * rand(0.3, 1.5), { life: rand(1.6, 3.4), size: 1 * s, grow: 3 * s, color: [g, g, g * 1.05], alpha: 0.5, drag: 1.1, slow: 1 });
      }
    });
    for (let i = 0; i < 26 * k; i++) {
      const a = rand(0, 6.28);
      const v = rand(2, 7) * s;
      puffs.add(x, y, z, Math.cos(a) * v, rand(3, 9), Math.sin(a) * v, { life: rand(0.7, 1.5), size: 0.16, grow: -0.05, color: [3, 1.6, 0.5], alpha: 1, glow: 1, gravity: -11, drag: 0.5 });
    }
    for (let i = 0; i < 14 * k; i++) {
      const a = rand(0, 6.28);
      puffs.add(x, 0.1, z, Math.cos(a) * rand(1, 2.4), rand(2, 6), Math.sin(a) * rand(1, 2.4), { life: rand(0.8, 1.4), size: 0.4, grow: 1, color: [0.8, 0.88, 0.95], alpha: 0.4, gravity: -9, drag: 0.4 });
    }
    this.ring(x, z, 8 * s, 0.75, [1.6, 0.9, 0.45], 0.9);
    this.boomAt = { x, z, power: 1.25 * s };
    this.shake = Math.max(this.shake, 0.42 * s);
  }

  // ---------------------------------------------------------------- aiming (phones)

  // aim: { to, cell, kind, dir, color }, locked: [the same] (what's been ordered already), points: [{ to, cell }], hints: { to, cells }, scans: [{ to, cell, count, cells }]
  mark({ aim = null, locked = [], points = [], hints = null, scans = [] } = {}) {
    if (!this.scene) return;
    const tile = (to, c, color, size) => ({ ...this.spot(to, c), color, size });
    this.aimTiles.set([...locked, aim].flatMap((a) => (a ? area(this.n, a.kind ?? 'shot', a.cell, a.dir).map((c) => tile(a.to, c, a.color ?? '#ffe14d', C * 1.02)) : [])));
    this.pointTiles.set(points.map((p) => tile(p.to, p.cell, '#7fd8ff', C * 0.8)));
    this.glows.set(hints ? hints.cells.map((c) => tile(hints.to, c, '#ffc23d', C * 1.15)) : []);
    this.scanTiles.set(scans.flatMap((s) => area(this.n, 'radar', s.cell).map((c) => tile(s.to, c, s.cells?.includes(c) ? '#ff5fd0' : '#4dff88', C * 0.96))));
    const key = JSON.stringify(scans);
    if (key === this.scanKey) return;
    this.scanKey = key;
    this.scanNumbers.clear();
    for (const s of scans) {
      const t = (this.numbers[s.count] ??= this.numberTexture(s.count));
      const m = new THREE.Mesh(new THREE.PlaneGeometry(C * 1.1, C * 1.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
      const p = this.spot(s.to, s.cell);
      m.position.set(p.x, 0.26, p.z);
      m.renderOrder = 4;
      this.scanNumbers.add(m);
    }
  }
  numberTexture(k) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const g = cv.getContext('2d');
    g.font = '900 104px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 14;
    g.strokeStyle = 'rgba(0,20,10,0.8)';
    g.strokeText(k, 64, 70);
    g.fillStyle = '#b9ffcf';
    g.fillText(k, 64, 70);
    const t = painted(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  // Which square of an ocean is under a finger? null: outside it.
  pick(clientX, clientY, board, slack = 0.6) {
    const r = this.canvas.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -(((clientY - r.top) / r.height) * 2 - 1)), this.camera);
    const hit = ray.ray.intersectPlane(new THREE.Plane(UP, -0.1), new THREE.Vector3());
    const b = this.boards[board];
    if (!hit || !b) return null;
    const u = (hit.x - b.x + b.half) / C;
    const v = (hit.z - b.z + b.half) / C;
    if (u < -slack || v < -slack || u > this.n + slack || v > this.n + slack) return null;
    const clamp = (x) => Math.max(0, Math.min(this.n - 1, Math.floor(x)));
    return { x: clamp(u), y: clamp(v), cell: clamp(v) * this.n + clamp(u) };
  }

  // Where on the screen something is, in pixels.
  project(x, y, z) {
    const p = new THREE.Vector3(x, y, z).project(this.camera);
    return { x: ((p.x + 1) / 2) * this.w, y: ((1 - p.y) / 2) * this.h, on: p.z < 1 && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05 };
  }
  // Where a side's name goes: just past the far edge of its ocean, or beside it when there are four.
  plate(i) {
    const b = this.boards[i];
    if (b.name === 'top') return { ...this.project(b.x, 0, b.z - b.half - C * 0.9), side: 'top' };
    const out = b.name === 'left' ? -b.half - C * 1.4 : b.half + C * 0.5;
    return { ...this.project(b.x + out, 0, b.z - b.half * 0.3), side: b.name };
  }

  // ---------------------------------------------------------------- the camera

  // view: { kind: 'all' } | { kind: 'board', board } | { kind: 'spot', x, z, range }
  // tilt: how steeply it looks down (degrees). pad: the part of the screen to stay clear of, as shares { top, right, bottom, left }.
  look(view) {
    this.view = view;
  }
  goal() {
    const v = this.view;
    const { camera: cam } = this;
    const steep = this.flat ? 90 : v.tilt; // painted flat, it always looks straight down
    if (v.kind === 'spot') {
      const a = (v.angle ?? 0.5) + Math.sin(this.time * 0.16) * 0.12;
      const d = (v.range ?? 13) * (cam.aspect < 1 ? 1.35 : 1);
      const e = ((steep ?? 27) * Math.PI) / 180;
      return { pos: new THREE.Vector3(v.x + Math.sin(a) * Math.cos(e) * d, Math.sin(e) * d, v.z + Math.cos(a) * Math.cos(e) * d), look: new THREE.Vector3(v.x, 0.9, v.z) };
    }
    const list = v.kind === 'board' ? [this.boards[v.board] ?? this.boards[0]] : this.boards;
    const key = `${v.kind}${v.board}${v.tilt}${JSON.stringify(v.pad)}${this.w}x${this.h}`;
    if (key !== this.fitKey) {
      this.fitKey = key;
      this.fitted = this.fit(list, steep ?? 56, v.pad ?? {});
    }
    return this.fitted;
  }
  // Back up until every corner of these oceans (and their letters) fits.
  fit(boards, tilt, { top = 0.03, right = 0.03, bottom = 0.03, left = 0.03 }) {
    const pts = boards.flatMap((b) => [[-b.half - C * 0.95, -b.half - C * 0.95], [b.half + 0.3, -b.half - C * 0.95], [-b.half - C * 0.95, b.half + 0.3], [b.half + 0.3, b.half + 0.3]].map(([x, z]) => new THREE.Vector3(b.x + x, 0, b.z + z)));
    const cam = this.probe;
    cam.fov = this.camera.fov;
    cam.aspect = this.camera.aspect;
    cam.updateProjectionMatrix();
    const e = (tilt * Math.PI) / 180;
    const dir = new THREE.Vector3(0, Math.sin(e), Math.cos(e));
    const look = pts.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(pts.length);
    let d = 60;
    const box = { x0: -1 + left * 2, x1: 1 - right * 2, y0: -1 + bottom * 2, y1: 1 - top * 2 };
    const tan = Math.tan((cam.fov * Math.PI) / 360);
    for (let i = 0; i < 24; i++) {
      cam.position.copy(look).addScaledVector(dir, d);
      cam.lookAt(look);
      cam.updateMatrixWorld();
      const q = pts.map((p) => p.clone().project(cam));
      const [x0, x1, y0, y1] = [Math.min(...q.map((p) => p.x)), Math.max(...q.map((p) => p.x)), Math.min(...q.map((p) => p.y)), Math.max(...q.map((p) => p.y))];
      const grow = Math.max((x1 - x0) / (box.x1 - box.x0), (y1 - y0) / (box.y1 - box.y0));
      look.x += ((x0 + x1) / 2 - (box.x0 + box.x1) / 2) * d * tan * cam.aspect;
      look.z -= (((y0 + y1) / 2 - (box.y0 + box.y1) / 2) * d * tan) / Math.sin(e);
      d = Math.min(600, Math.max(6, d * (1 + (grow - 1) * 0.8)));
    }
    return { pos: look.clone().addScaledVector(dir, d), look };
  }

  // Can't draw fast enough? Draw less sharply, then without shadows, instead of stuttering.
  keepUp(dt) {
    this.sharp.keepUp(dt);
    if (this.sharp.spent && this.sun?.castShadow) this.sun.castShadow = false;
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h || (this.w === w && this.h === h)) return;
    this.w = w;
    this.h = h;
    this.sharp.fit(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.puffs && (this.puffs.mat.uniforms.uScale.value = 0);
  }

  frame(dt) {
    if (!this.scene) return;
    this.resize();
    if (!this.w) return;
    this.keepUp(dt);
    dt = Math.min(dt, 0.1);
    this.time += dt;
    const t = this.time;
    if (this.later.length) {
      const due = this.later.filter((e) => e.at <= t);
      this.later = this.later.filter((e) => e.at > t);
      due.forEach((e) => e.run());
    }
    this.water.material.uniforms.uTime.value = t;
    this.sky.material.uniforms.uTime.value = t;
    this.moveShips(dt);
    this.moveShots(dt);
    this.burn(dt);

    // Buoys bob on the swell.
    if (this.buoys.count) {
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      const one = new THREE.Vector3(0.82, 0.82, 0.82);
      const p = new THREE.Vector3();
      this.misses.forEach((s, i) => {
        e.set(Math.sin(t * 1.3 + i) * 0.13, 0, Math.cos(t * 1.1 + i * 2) * 0.13);
        this.buoys.setMatrixAt(i, m.compose(p.set(s.x, swell(s.x, s.z, t) + 0.04, s.z), q.setFromEuler(e), one));
      });
      this.buoys.instanceMatrix.needsUpdate = true;
    }
    this.hitDots.mesh.material.opacity = 0.75 + Math.sin(t * 5) * 0.2;
    this.glows.mesh.material.opacity = 0.5 + Math.sin(t * 4) * 0.35;
    this.aimTiles.mesh.material.opacity = 0.86 + Math.sin(t * 7) * 0.14;
    for (const r of this.rings) {
      if (!r.visible) continue;
      const u = r.userData;
      u.t += dt / u.life;
      if (u.t >= 1) r.visible = false;
      else {
        r.scale.setScalar(0.4 + u.size * Math.sqrt(u.t));
        r.material.opacity = (1 - u.t) ** 1.6 * u.strength;
      }
    }
    const f = this.boomAt;
    const flash = this.water.material.uniforms.uFlash.value;
    if (f) {
      f.power *= Math.exp(-dt * 5);
      this.flash.position.set(f.x, 2.2, f.z);
      this.flash.intensity = f.power * 260;
      flash.set(f.x, f.z, 0, f.power * 1.5);
      if (f.power < 0.01) this.boomAt = null;
    } else {
      this.flash.intensity = 0;
      flash.w = 0;
    }
    this.puffs.update(dt);

    // Glide the camera
    const goal = this.goal();
    if (!this.at) this.at = { pos: goal.pos.clone(), look: goal.look.clone() };
    const k = this.calm ? 1 : 1 - Math.exp(-dt * (this.view.speed ?? 2.6));
    this.at.pos.lerp(goal.pos, k);
    this.at.look.lerp(goal.look, k);
    const cam = this.camera;
    cam.position.copy(this.at.pos);
    this.shake *= Math.exp(-dt * 4.5);
    if (this.shake > 0.004 && !this.calm) cam.position.add(new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(this.shake * 0.45));
    cam.lookAt(this.at.look);
    cam.updateMatrixWorld(); // a tap goes by this, and the flat board doesn't do it by itself like the 3D engine
    this.sky.position.set(cam.position.x, 0, cam.position.z);
    this.puffs.mat.uniforms.uScale.value = (this.h * this.renderer.getPixelRatio()) / (2 * Math.tan((cam.fov * Math.PI) / 360));
    // The oceans that aren't being looked at dim a little.
    const bright = this.water.material.uniforms.uBright.value;
    this.boards.forEach((_, i) => {
      const on = this.view.lit ? (this.view.lit.includes(i) ? 1 : 0.3) : this.view.kind === 'board' ? (this.view.board === i ? 1 : 0.3) : 0.75;
      bright[i] += (on - bright[i]) * Math.min(1, dt * 5);
    });
    this.renderer.render(this.scene, cam);
  }

  moveShips(dt) {
    const t = this.time;
    for (const e of Object.values(this.ships)) {
      const { mesh, to } = e;
      const { body, mat, dish, ring, phase } = mesh.userData;
      const k = 1 - Math.exp(-dt * 16);
      e.x += (to.x - e.x) * k;
      e.z += (to.z - e.z) * k;
      e.turn += (to.turn - e.turn) * k;
      e.lift += ((e.lifted ? 0.55 : 0) - e.lift) * k;
      if (e.sink > 0 && e.sink < 1) e.sink = Math.min(1, e.sink + dt / 4.2);
      const s = ease(Math.max(0, (e.sink - 0.18) / 0.82));
      const lazy = 1 - s * 0.8;
      mesh.position.set(e.x, swell(e.x, e.z, t) * lazy + e.lift, e.z);
      mesh.rotation.y = e.turn;
      body.position.y = Math.sin(t * 0.8 + phase) * 0.02 * lazy - s * 0.34;
      body.rotation.set((Math.sin(t * 0.7 + phase) * 0.022 + s * 0.5) * (phase > 4.5 ? -1 : 1), 0, Math.sin(t * 0.55 + phase * 2) * 0.012 * lazy + s * 0.1);
      mat.color.setScalar(1 - s * 0.72);
      ring.material.opacity = 0.55 * (1 - s) * (1 - e.lift);
      if (dish) dish.rotation.y = e.sink ? dish.rotation.y : t * 2.2 + phase;
      if (e.sink > 0 && e.sink < 1 && Math.random() < dt * 26) {
        const L = SHIPS[e.ship.type].len * C * 0.45;
        const a = rand(-L, L);
        this.puffs.add(e.x + Math.cos(e.turn) * a, 0.15, e.z - Math.sin(e.turn) * a, rand(-0.4, 0.4), rand(0.4, 1.6), rand(-0.4, 0.4), { life: rand(0.7, 1.5), size: 0.5, grow: 1.4, color: [0.8, 0.88, 0.93], alpha: 0.4, drag: 1 });
      }
    }
  }

  moveShots(dt) {
    this.flying = this.flying.filter((f) => {
      f.t += dt / f.seconds;
      if (f.kind === 'sweep') {
        f.mesh.rotation.y -= dt * 4.6;
        f.mesh.material.opacity = Math.min(1, f.t * 6, (1 - f.t) * 4) * 0.9;
        if (f.t < 1) return true;
        this.scene.remove(f.mesh);
        f.mesh.geometry.dispose();
        f.mesh.material.dispose();
        return false;
      }
      if (f.kind === 'torpedo') {
        const u = Math.min(1, f.t);
        const x = f.from.x + (f.to.x - f.from.x) * u;
        const z = f.from.z + (f.to.z - f.from.z) * u;
        for (let i = 0; i < (this.few ? 2 : 4); i++) this.puffs.add(x + rand(-0.12, 0.12), 0.14, z + rand(-0.12, 0.12), rand(-0.35, 0.35), rand(0.1, 0.5), rand(-0.35, 0.35), { life: rand(0.7, 1.7), size: 0.3, grow: 0.8, color: [0.86, 0.95, 1], alpha: 0.55, drag: 1.5 });
        return f.t < 1;
      }
      const { mesh, path } = f;
      if (f.t >= 1) {
        this.scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
        return false;
      }
      const u = Math.max(0, f.t) ** 1.3;
      const p = path.getPoint(u);
      const d = path.getTangent(Math.min(0.999, u));
      mesh.position.copy(p);
      mesh.quaternion.setFromUnitVectors(UP, d);
      if (f.t <= 0) return true;
      const gap = f.last ? p.distanceTo(f.last) : 0;
      const steps = Math.min(8, Math.ceil(gap / 0.45));
      for (let i = 0; i < steps; i++) {
        const q = f.last.clone().lerp(p, (i + 1) / steps).addScaledVector(d, -0.6);
        this.puffs.add(q.x, q.y, q.z, rand(-0.2, 0.2), rand(-0.1, 0.25), rand(-0.2, 0.2), { life: rand(0.9, 1.7), size: f.big ? 0.7 : 0.45, grow: f.big ? 1.6 : 1.1, color: [0.6, 0.61, 0.64], alpha: 0.26, drag: 1 });
        this.puffs.add(q.x, q.y, q.z, -d.x, -d.y, -d.z, { life: 0.16, size: f.big ? 0.8 : 0.5, color: FIRE[1], alpha: 0.5, glow: 1 });
      }
      f.last = p.clone();
      return true;
    });
  }

  burn(dt) {
    const n = this.fires.length;
    if (!n) return;
    const share = Math.min(1, (this.few ? 16 : 34) / n);
    for (const f of this.fires) {
      const k = share * f.size;
      if (Math.random() < dt * 15 * k * (f.wreck ? 0.5 : 1)) this.puffs.add(f.x + rand(-0.28, 0.28), f.y, f.z + rand(-0.28, 0.28), rand(-0.15, 0.25), rand(0.9, 2), rand(-0.15, 0.15), { life: rand(0.4, 0.85), size: 0.75 * f.size, grow: -0.2, color: FIRE[Math.floor(Math.random() * 3)], alpha: 0.75, glow: 0.95, drag: 0.4 });
      if (Math.random() < dt * 4 * k) {
        const g = rand(0.07, 0.16);
        this.puffs.add(f.x + rand(-0.2, 0.2), f.y + 0.7, f.z + rand(-0.2, 0.2), rand(0.25, 0.7), rand(1.1, 1.9), rand(-0.2, 0.1), { life: rand(1.8, 3.4), size: 0.6, grow: 1.9, color: [g, g, g], alpha: 0.42, drag: 0.3, slow: 1 });
      }
    }
  }
}
