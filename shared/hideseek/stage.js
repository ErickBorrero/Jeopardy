// The 3D side of hide and seek: builds a place from its map, puts the players in it, and draws it from wherever somebody
// is looking. The TV and the phones use the same Stage, so it looks the same everywhere. Each game adds its own things
// to it (world.js in its folder).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SHORT, SIDES, boxUV, rayBoxes, turned } from './map.js';
import { blocksOf, middleOf } from './parts.js';
import { SCALE, pattern } from './textures.js';
import { Bud } from './bud.js';
import painted from '../painted.js';
import { stop3D } from '../start3d.js';
import { Sharpness } from '../sharpness.js';
import depthFirst from '../depth.js';

const linear = (hex) => new THREE.Color(hex); // three keeps colors linear inside

function paintGeo(geo, tint) {
  const n = geo.attributes.position.count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) tint.toArray(c, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo;
}

// One side of a box, or of a roof: that's a box with its top squeezed into a ridge.
function boxSide(part, s) {
  const [x0, y0, z0, x1, y1, z1] = part.b;
  const X = [x0, x1];
  const Y = [y0, y1];
  const Z = [z0, z1];
  // Corners, counterclockwise from outside
  const quads = [
    [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]],
    [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
    [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]],
    [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
    [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
    [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]],
  ][s].map(([a, b, c]) => [X[a], Y[b], Z[c]]);
  let normal = SIDES[s];
  let steep = 1; // how much longer the slope of a roof is than the roof is high
  if (part.k === 'roof') {
    const shut = part.along === 'x' ? 2 : 0;
    const half = (part.b[shut + 3] - part.b[shut]) / 2;
    quads.forEach((q) => q[1] === y1 && (q[shut] = part.b[shut] + half));
    if (SIDES[s][shut] && s !== 3) {
      steep = Math.hypot(half, y1 - y0) / (y1 - y0);
      normal = SIDES[s].map((v, i) => (i === 1 ? half : v * (y1 - y0)) / Math.hypot(half, y1 - y0));
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(quads.flat()), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 2, 3].flatMap(() => normal)), 3));
  const scale = SCALE[part.looks[s].tex] ?? 1;
  const up = part.looks[s].fit ? 1 : steep;
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(quads.flatMap(([x, y, z]) => boxUV(part, s, x, y0 + (y - y0) * up, z, scale))), 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  return geo;
}
// A ball or a cylinder: its side, and its two ends if those have a look of their own. [[look, geometry]]
function roundSides(p) {
  // Its pattern goes around it a whole number of times, so there's no seam.
  const spread = (geo, look, around, up) => {
    const { uv } = geo.attributes;
    const scale = SCALE[look.tex];
    let times = [1, 1];
    if (Array.isArray(look.fit)) times = look.fit;
    else if (scale && !look.fit) times = [around ? Math.max(1, Math.round(around / scale)) : (2 * up) / scale, (around ? up : 2 * up) / scale];
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * times[0], uv.getY(i) * times[1]);
    return geo;
  };
  if (p.k === 'ball') return [[p.look, spread(new THREE.SphereGeometry(p.r, p.sides, Math.round(p.sides / 1.5)).scale(1, p.sy, 1), p.look, 2 * Math.PI * p.r, 2 * p.r * p.sy)]];
  const square = p.sides === 4;
  const [low, high] = [p.r, p.r2].map((r) => (square ? r * Math.SQRT2 : r));
  let side = new THREE.CylinderGeometry(high, low, p.h, p.sides, 1, Boolean(p.cap));
  if (square) {
    // Lined up with the walls, and with sharp edges
    side = side.rotateY(Math.PI / 4).toNonIndexed();
    side.computeVertexNormals();
    side.setIndex(Array.from({ length: side.attributes.position.count }, (_, i) => i));
  }
  const out = [[p.look, spread(side, p.look, square ? 8 * p.r : 2 * Math.PI * p.r, p.h)]];
  if (p.cap) {
    [[high, 1], [low, -1]].forEach(([r, up]) => {
      if (r < 0.001) return;
      const end = new THREE.CircleGeometry(r, p.sides, square ? Math.PI / 4 : 0).rotateX((-up * Math.PI) / 2).translate(0, (up * p.h) / 2, 0);
      out.push([p.cap, spread(end, p.cap, 0, r)]);
    });
  }
  return out;
}

// Everything with the same pattern becomes one shape, so a whole house is a few dozen draws: { pattern: geometry }
// (with a * behind the ones that glow, see materialOf).
export function shapesOf(parts) {
  const groups = {};
  parts.forEach((p) => {
    const [x, y, z] = middleOf(p);
    const add = (look, geo) => {
      if (p.tilt) geo.translate(-x, -y, -z)[['rotateX', 'rotateY', 'rotateZ'][p.tilt[0]]](p.tilt[1]).translate(x, y, z);
      (groups[look.glow ? `${look.tex}*` : look.tex] ??= []).push(paintGeo(geo, linear(look.color)));
    };
    if (p.b) {
      const top = p.k === 'roof' ? 2 : -1; // that's just the ridge
      for (let s = 0; s < 6; s++) if (s !== top && !p.skip?.includes(s)) add(p.looks[s], boxSide(p, s));
    } else roundSides(p).forEach(([look, geo]) => add(look, geo.translate(x, y, z)));
  });
  return Object.fromEntries(
    Object.entries(groups).map(([tex, geos]) => {
      const all = mergeGeometries(geos);
      geos.forEach((g) => g.dispose());
      return [tex, all];
    })
  );
}

// The ceiling can only be seen from below, so the TV can look down into the house. Rooms under the open sky have none.
function lidOf(map) {
  const [W, D] = map.size;
  const other = (r) => r.open || r.ceiling; // or one of its own, from building.js
  const shut = map.rooms.some(other) ? map.rooms.filter((r) => !other(r)) : [{ x0: 0, x1: W, z0: 0, z1: D }];
  const planes = shut.map((r) => new THREE.PlaneGeometry(r.x1 - r.x0, r.z1 - r.z0).rotateX(Math.PI / 2).translate((r.x0 + r.x1) / 2, map.height, (r.z0 + r.z1) / 2));
  return new THREE.Mesh(planes.length ? mergeGeometries(planes) : new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: map.ceiling ?? '#f6f0e2' }));
}
// The sky, all around: { top, low } are its colors high up and behind the hills.
function domeOf({ size: [W, D], sky }) {
  const geo = new THREE.SphereGeometry(SKY, 24, 16);
  const [low, top] = [linear(sky.low), linear(sky.top)];
  const { position } = geo.attributes;
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) low.clone().lerp(top, THREE.MathUtils.smoothstep(position.getY(i) / SKY, 0.05, 0.75)).toArray(colors, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const dome = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false }));
  dome.position.set(W / 2, 0, D / 2);
  dome.renderOrder = 1; // after everything that's in front of it
  return dome;
}
const SKY = 38; // meters to the sky
// Snow, falling all by itself on the graphics chip. There's only a cloud of flakes around whoever is looking, and it goes
// along with them. None of it falls in a room with a ceiling.
const FLURRY = [15, 8, 15];
const FLAKE = 0.045; // meters across
function snowOver(map, n) {
  const indoors = map.rooms.filter((r) => !r.open).map((r) => new THREE.Vector4(r.x0, r.z0, r.x1, r.z1));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(Array.from({ length: n * 3 }, (_, i) => Math.random() * FLURRY[i % 3])), 3));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 }, big: { value: 1 }, indoors: { value: indoors } },
    vertexShader: `
      uniform float time, big;
      uniform vec4 indoors[${Math.max(1, indoors.length)}];
      void main() {
        vec3 flurry = vec3(${FLURRY.map((v) => v.toFixed(1)).join()});
        float own = fract(position.x * 7.3);
        vec3 at = position + vec3(sin(time * 0.5 + position.z * 2.0) * 0.4, -time * (0.45 + own * 0.35), cos(time * 0.4 + position.x * 2.0) * 0.4);
        at = mod(at - cameraPosition, flurry) - flurry * 0.5 + cameraPosition;
        bool gone = at.y < 0.0;
        for (int i = 0; i < ${indoors.length}; i++) {
          vec4 r = indoors[i];
          gone = gone || (at.y < ${(map.height + 1.6).toFixed(2)} && at.x > r.x && at.z > r.y && at.x < r.z && at.z < r.w);
        }
        vec4 seen = viewMatrix * vec4(at, 1.0);
        gl_Position = gone ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * seen;
        gl_PointSize = big * (0.7 + own * 0.6) / max(0.4, -seen.z);
      }`,
    fragmentShader: `
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        gl_FragColor = vec4(1.0, 1.0, 1.0, 0.9 * smoothstep(0.5, 0.3, d));
      }`,
  });
  const snow = new THREE.Points(geo, material);
  snow.frustumCulled = false;
  return snow;
}

export class Stage {
  constructor(canvas, { phone = false } = {}) {
    this.canvas = canvas;
    this.phone = phone;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.sharp = new Sharpness(this.renderer, { phone, most: phone ? 1.75 : 1.5 });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.camera = new THREE.PerspectiveCamera(65, 1, 0.05, 60);
    this.ray = new THREE.Raycaster();
    this.scenes = [];
    this.actors = [];
    this.buds = [];
    this.tags = [];
    this.fx = [];
  }

  dispose() {
    this.clearMap();
    stop3D(this);
  }
  // For start3d.js. The shadows are the only thing that isn't put back by itself.
  rebuild() {
    this.renderer.shadowMap.needsUpdate = true;
  }

  clearMap() {
    this.clearBuds();
    this.fx.forEach((f) => this.endFx(f));
    this.fx = [];
    this.scenes.forEach((s) =>
      s.traverse((o) => {
        o.geometry?.dispose();
        if (o.isLight || o.isInstancedMesh) o.dispose();
        if (o.material) [].concat(o.material).forEach((m) => m.dispose());
      })
    );
    this.scenes = [];
    this.textures?.forEach((t) => t.dispose());
  }
  // The material for a pattern. Its colors come from the shapes themselves. With a * behind it, it gives light by itself,
  // like a lamp or a screen: the same color from every side, and no shadows on it.
  materialOf(key) {
    const tex = key.replace('*', '');
    const Material = key === tex ? THREE.MeshLambertMaterial : THREE.MeshBasicMaterial;
    if (tex === 'plain') return new Material({ vertexColors: true });
    if (!this.textures.has(tex)) {
      const t = new THREE.CanvasTexture(pattern(tex));
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = this.phone ? 4 : 8;
      this.textures.set(tex, t);
    }
    return new Material({ map: this.textures.get(tex), vertexColors: true });
  }
  loadMap(map) {
    if (this.map === map) return;
    if (this.scene) this.clearMap();
    this.map = map;
    this.textures = new Map();
    const scene = (this.scene = new THREE.Scene());
    this.scenes = [scene];
    const { sky } = map;
    const light = { above: '#ffffff', below: '#e9dccb', soft: 2.15, sun: '#fff4e0', bright: 1.35, ...map.light };
    scene.background = new THREE.Color(sky?.low ?? '#cfe6ee');
    const [W, D] = map.size;
    scene.add(new THREE.HemisphereLight(light.above, light.below, light.soft));
    // Afternoon light from above, straight through the ceiling. The shadows are only drawn again when something moved.
    const sun = new THREE.DirectionalLight(light.sun, light.bright);
    sun.position.set(W / 2 + 7, 24, D / 2 + 9);
    sun.target.position.set(W / 2, 0, D / 2);
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(this.phone ? 2048 : 4096);
    Object.assign(sun.shadow.camera, { left: -W / 2 - 2, right: W / 2 + 2, top: D / 2 + 5, bottom: -D / 2 - 5, near: 4, far: 48 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    sun.shadow.intensity = 0.75;
    scene.add(sun, sun.target);

    // What doesn't move: { pattern: shape } as meshes. The scenery is too far away for shadows.
    const still = (parts, shadows) =>
      Object.entries(shapesOf(parts)).map(([tex, geo]) => {
        const mesh = new THREE.Mesh(geo, this.materialOf(tex));
        mesh.castShadow = mesh.receiveShadow = shadows;
        mesh.userData.tex = tex.replace('*', '');
        scene.add(mesh);
        return mesh;
      });
    this.house = [...still(map.parts, true), ...still(map.far ?? [], false)];
    this.lid = lidOf(map);
    scene.add(this.lid);
    this.dome = sky ? domeOf(map) : null;
    if (sky) scene.add(this.dome);
    this.snow = map.snow ? snowOver(map, this.phone ? 700 : 1100) : null;
    if (map.snow) scene.add(this.snow);
    this.renderer.shadowMap.needsUpdate = true;
    if (!this.phone) depthFirst(scene, this.house);
    this.sharp.warmUp();
  }

  clearBuds() {
    this.actors = [];
    this.buds.forEach((b) => b.dispose());
    this.buds = [];
    this.tags.forEach((t) => {
      t.removeFromParent();
      t.material.map.dispose();
      t.material.dispose();
    });
    this.tags = [];
  }
  setPlayers(players) {
    this.clearBuds();
    this.buds = players.map((p) => this.newBud(p));
    this.buds.forEach((b) => this.scene.add(b.group));
    this.tags = players.map((p) => {
      const t = nameTag(p.name, p.color);
      t.visible = false;
      this.scene.add(t);
      return t;
    });
  }
  newBud(player) {
    return new Bud(player);
  }

  // ---- looking and picking. nx, ny: a spot on the screen, -1 to 1.
  aim(nx, ny) {
    this.camera.updateMatrixWorld();
    this.ray.setFromCamera(new THREE.Vector2(nx, ny), this.camera);
    return this.ray;
  }

  // ---- effects: something that's only there for a moment. step(dt, k): k goes from 0 to 1 while it lasts.
  effect(mesh, seconds, step) {
    this.scene.add(mesh);
    this.fx.push({ mesh, seconds, step, t: 0 });
  }
  splash(x, y, z, color = '#7fd3ff', n = 26) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3);
    const vel = [];
    for (let i = 0; i < n; i++) {
      pos.set([x, y, z], i * 3);
      const a = Math.random() * 7;
      vel.push([Math.cos(a) * (0.6 + Math.random()), 1 + Math.random() * 2.2, Math.sin(a) * (0.6 + Math.random())]);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mesh = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: 0.09, transparent: true, depthWrite: false }));
    mesh.frustumCulled = false;
    this.effect(mesh, 0.9, (dt, k) => {
      const p = geo.attributes.position;
      vel.forEach((v, i) => {
        v[1] -= 7 * dt;
        p.setXYZ(i, p.getX(i) + v[0] * dt, Math.max(0.02, p.getY(i) + v[1] * dt), p.getZ(i) + v[2] * dt);
      });
      p.needsUpdate = true;
      mesh.material.opacity = 1 - k;
    });
  }
  endFx({ mesh }) {
    mesh.removeFromParent();
    mesh.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
  }

  // Move everything along. actors[i]: { x, y, z, yaw, pose, roll, moving } or null when not to be seen.
  tick(dt, actors) {
    this.actors = actors;
    if (this.snow) this.snow.material.uniforms.time.value += dt;
    this.buds.forEach((b, i) => {
      b.group.visible = this.asBud(i);
      if (b.group.visible) b.place(actors[i], dt);
    });
    this.fx = this.fx.filter((f) => {
      f.t += dt;
      if (f.t > f.seconds) {
        this.endFx(f);
        return false;
      }
      f.step(dt, f.t / f.seconds);
      return true;
    });
    this.sharp.keepUp(dt);
  }
  // Does player i look like a Bud now?
  asBud(i) {
    return Boolean(this.actors[i]);
  }
  // How far above somebody's feet their name goes.
  nameAt(i) {
    return this.buds[i].seeker ? 1.3 : SHORT + 0.29;
  }

  // view: { x, y, z, yaw, pitch, fov, hide: [players], tags: [players],
  //   shift, lift: move the picture left or up by this part of the screen, clear of a panel }
  draw(view) {
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    if (this.size !== `${w}x${h}`) {
      this.size = `${w}x${h}`;
      this.sharp.fit(w, h);
    }
    const c = this.camera;
    c.aspect = w / h;
    // fov is for the shorter side of a phone held upright, so nobody gets a keyhole view.
    const fov = view.fov ?? 62;
    c.fov = c.aspect < 1 ? Math.min(88, fov + (1 - c.aspect) * 30) : fov;
    if (view.shift || view.lift) c.setViewOffset(w, h, w * (view.shift ?? 0), h * (view.lift ?? 0), w, h);
    else c.clearViewOffset();
    c.updateProjectionMatrix();
    c.position.set(view.x, view.y, view.z);
    c.rotation.set(view.pitch ?? 0, view.yaw ?? 0, 0, 'YXZ');
    if (this.snow) this.snow.material.uniforms.big.value = (FLAKE * this.canvas.height) / 2 / Math.tan(THREE.MathUtils.degToRad(c.fov / 2));
    const was = this.buds.map((b) => b.group.visible);
    view.hide?.forEach((i) => this.buds[i] && (this.buds[i].group.visible = false));
    this.tags.forEach((t, i) => {
      const a = this.actors[i];
      t.visible = Boolean(a && view.tags?.includes(i) && !view.hide?.includes(i));
      if (t.visible) t.position.set(a.x, a.y + this.nameAt(i), a.z);
    });
    this.renderer.render(this.scene, c);
    this.buds.forEach((b, i) => (b.group.visible = was[i]));
  }
}

function nameTag(name, color) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d');
  g.font = '700 34px system-ui, sans-serif';
  const w = Math.min(248, g.measureText(name).width + 36);
  g.fillStyle = 'rgba(43,38,34,0.85)';
  g.beginPath();
  g.roundRect(128 - w / 2, 6, w, 52, 26);
  g.fill();
  g.lineWidth = 5;
  g.strokeStyle = color;
  g.stroke();
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(name, 128, 33, 224);
  const tex = painted(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.set(0.96, 0.24, 1);
  s.renderOrder = 5;
  return s;
}

// Where to look at a hiding spot from: in front of it, somewhere with nothing in the way, moving in and around it a bit.
// near: how far along that is, 0 to 1. far, close: how many meters off to start and to end. mid: how high up its middle is.
// up: how steeply to look down on it. wide: how wide it is. front: how much it's worth to see it from the front, in meters
// per radian: somebody flat on a wall is hard to make out from the side. low: for somebody who's low down on the floor, where a step hides
// a lot of them. So it goes by what you bump into as well, which is more exact for the edge of a round platform.
const SWAY = 0.22;
const LOOKS = Array.from({ length: 25 }, (_, i) => i / 12 - 1); // close enough together to notice the back of a chair
const sides = new WeakMap(); // the side picked last in every place: it stays the same while the camera moves in
export function viewOf(map, a, { near = 0, far, close, mid, up = 0.28, wide = 0, front = 0.25, low = false }) {
  const at = [a.x, a.y + mid, a.z];
  const stand = (side, near) => {
    const ang = side.ang + Math.sin((near - 0.5) * Math.PI) * side.sway;
    const dist = Math.min(side.room, far + (close - far) * near);
    const flat = Math.cos(side.up) * dist;
    return { x: at[0] - Math.sin(ang) * flat, y: at[1] + Math.sin(side.up) * dist, z: at[2] - Math.cos(ang) * flat, yaw: ang + Math.PI, pitch: -side.up, fov: 55 };
  };
  const key = [...at, a.yaw, far, up, low].join();
  if (sides.get(map)?.key !== key) {
    const blocks = [...sightOf(map), ...(low ? map.solid : [])].filter((b) => b[0] < a.x + far + 1 && b[3] > a.x - far - 1 && b[2] < a.z + far + 1 && b[5] > a.z - far - 1);
    // How much of it is out of sight at some point, 0 to 4: a bit to the left and the right of its middle, higher and lower.
    // From there to the camera, so a camera in the middle of a bush sees nothing, but somebody who's in one doesn't mind it.
    const hidden = (side) => {
      const views = [0, 0.25, 0.5, 0.75, 1].map((k) => stand(side, k));
      const spots = [[-wide / 4, 0], [wide / 4, 0], [0, mid / 2], [0, -mid / 2]];
      return Math.max(
        ...views.map(
          (v) =>
            spots.filter(([aside, high]) => {
              const from = [at[0] + Math.cos(v.yaw) * aside, at[1] + high, at[2] - Math.sin(v.yaw) * aside];
              const to = [v.x - from[0], v.y - from[1], v.z - from[2]];
              const len = Math.hypot(...to);
              return rayBoxes(blocks, from, to.map((d) => d / len), len);
            }).length
        )
      );
    };
    sides.set(map, { key, ...bestSide(blocks, map.height, at, a.yaw, { far, up, front }, hidden) });
  }
  return stand(sides.get(map), near);
}
// The side with the most room to stand back, rather in front than around the back: { ang, up, sway, room }.
function bestSide(blocks, height, at, yaw, { far, up, front }, hidden) {
  let best = null;
  // Boxed in, like behind a plant in a corner? Then from higher and higher up, or through a gap without moving sideways.
  for (const [steep, sway] of [[up, SWAY], [0.75, SWAY], [1.1, SWAY], [up, 0], [0.75, 0], [1.1, 0]]) {
    const ceiling = (height - 0.15 - at[1]) / Math.sin(steep);
    const roomAt = (ang) => (rayBoxes(blocks, at, [-Math.sin(ang) * Math.cos(steep), Math.sin(steep), -Math.cos(ang) * Math.cos(steep)], far + 0.15)?.t ?? far + 0.15) - 0.15;
    const steps = sway ? 16 : 32; // a gap can be narrow
    for (let i = 0; i < steps; i++) {
      // Straight in front first, then further and further around.
      const off = ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * 2 * Math.PI) / steps;
      const side = { ang: yaw + off, up: steep, sway, room: Math.max(0.3, Math.min(ceiling, ...(sway ? LOOKS : [0]).map((k) => roomAt(yaw + off + k * sway)))) };
      side.score = side.room - Math.abs(off) * front - hidden(side) - (sway ? 0 : 0.5) - (side.room < 0.9 ? 3 : 0); // too close to see much
      if (!best || side.score > best.score) best = side;
    }
    if (best.score > 1) break;
  }
  return best;
}
// What a camera can't look through: everything you can see, so leaves, coats and curtains too. Boxes, like map.solid.
// loose: the same for things that aren't part of the place (Prop Hunt).
const sights = new WeakMap();
function sightOf({ parts, loose = [], kinds }) {
  if (!sights.has(parts)) sights.set(parts, parts.flatMap(blocksOf));
  return [...sights.get(parts), ...loose.flatMap((t) => kinds[t.kind].parts.flatMap(blocksOf).map((b) => turned(b, t, t.turn)))];
}
export function lookFrom(at, to, fov = 70) {
  const d = [to[0] - at[0], to[1] - at[1], to[2] - at[2]];
  return { x: at[0], y: at[1], z: at[2], yaw: Math.atan2(-d[0], -d[2]), pitch: Math.atan2(d[1], Math.hypot(d[0], d[2])), fov };
}
