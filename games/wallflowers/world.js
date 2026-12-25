// The 3D side of Wallflowers: builds the house from its map, puts the Buds in it, and draws it from
// wherever somebody is looking. The TV and the phones use the same Stage, so colors match everywhere.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SHORT, SIDES, SMALL, boxUV, rayBoxes } from './map.js';
import { SCALE, colorAt, pattern } from './textures.js';
import { Bud } from './bud.js';
import painted from '../../shared/painted.js';
import { stop3D } from '../../shared/start3d.js';

const srgb = new THREE.Color();
const linear = (hex) => new THREE.Color(hex); // three keeps colors linear inside

// A pattern's pixel tinted by a part's color, the way the graphics chip mixes them: [r, g, b] 0–255.
function mix(tex, u, v, tint) {
  const [r, g, b] = colorAt(tex, u, v);
  srgb.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
  srgb.r *= tint.r;
  srgb.g *= tint.g;
  srgb.b *= tint.b;
  const hex = srgb.getHex(THREE.SRGBColorSpace);
  return [hex >> 16, (hex >> 8) & 255, hex & 255];
}

function paintGeo(geo, tint) {
  const n = geo.attributes.position.count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) tint.toArray(c, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo;
}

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
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(quads.flat()), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 2, 3].flatMap(() => SIDES[s])), 3));
  const scale = SCALE[part.looks[s].tex] ?? 1;
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(quads.flatMap(([x, y, z]) => boxUV(part, s, x, y, z, scale))), 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  return geo;
}

export class Stage {
  constructor(canvas, { phone = false } = {}) {
    this.canvas = canvas;
    this.phone = phone;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.sharp = Math.min(window.devicePixelRatio || 1, phone ? 1.75 : 1.5);
    this.renderer.setPixelRatio(this.sharp);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.camera = new THREE.PerspectiveCamera(65, 1, 0.05, 60);
    this.ray = new THREE.Raycaster();
    this.buds = [];
    this.fx = [];
    this.slow = { frames: 0, time: 0 };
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
    [this.scene, this.empty].forEach((s) =>
      s?.traverse((o) => {
        o.geometry?.dispose();
        if (o.isLight) o.dispose?.();
        if (o.material) [].concat(o.material).forEach((m) => m.dispose());
      })
    );
    this.maps?.forEach((t) => t.dispose());
  }
  loadMap(map) {
    if (this.map === map) return;
    if (this.scene) this.clearMap();
    this.map = map;
    const scene = (this.scene = new THREE.Scene());
    scene.background = new THREE.Color('#cfe6ee');
    const [W, D] = map.size;
    scene.add(new THREE.HemisphereLight('#ffffff', '#e9dccb', 2.15));
    // Afternoon light from above, straight through the ceiling. The shadows never change, so they're drawn once.
    const sun = new THREE.DirectionalLight('#fff4e0', 1.35);
    sun.position.set(W / 2 + 7, 24, D / 2 + 9);
    sun.target.position.set(W / 2, 0, D / 2);
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(this.phone ? 2048 : 4096);
    Object.assign(sun.shadow.camera, { left: -W / 2 - 2, right: W / 2 + 2, top: D / 2 + 5, bottom: -D / 2 - 5, near: 4, far: 48 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    sun.shadow.intensity = 0.75;
    scene.add(sun, sun.target);

    // Everything with the same pattern becomes one mesh: the whole house is a few dozen draws.
    const groups = {};
    const add = (tex, geo, tint) => (groups[tex] ??= []).push(paintGeo(geo, tint));
    map.parts.forEach((p) => {
      if (p.k === 'box') {
        for (let s = 0; s < 6; s++) if (!p.skip?.includes(s)) add(p.looks[s].tex, boxSide(p, s), linear(p.looks[s].color));
        return;
      }
      const geo = p.k === 'ball' ? new THREE.SphereGeometry(p.r, 18, 12).scale(1, p.sy, 1) : new THREE.CylinderGeometry(p.r2, p.r, p.h, p.sides);
      const { uv } = geo.attributes;
      const scale = SCALE[p.look.tex];
      if (scale && !p.look.fit) {
        const round = Math.max(1, Math.round((2 * Math.PI * p.r) / scale));
        const up = (p.k === 'ball' ? 2 * p.r * p.sy : p.h) / scale;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * round, uv.getY(i) * up);
      }
      geo.translate(p.x, p.k === 'ball' ? p.y : p.y + p.h / 2, p.z);
      add(p.look.tex, geo, linear(p.look.color));
    });
    this.maps = [];
    this.house = Object.entries(groups).map(([tex, geos]) => {
      const t = new THREE.CanvasTexture(pattern(tex));
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = this.phone ? 4 : 8;
      this.maps.push(t);
      const mesh = new THREE.Mesh(mergeGeometries(geos.map((g) => g)), new THREE.MeshLambertMaterial({ map: tex === 'plain' ? null : t, vertexColors: true }));
      geos.forEach((g) => g.dispose());
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData.tex = tex;
      scene.add(mesh);
      return mesh;
    });
    // The ceiling can only be seen from below, so the TV can look down into the house.
    const lid = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: map.ceiling ?? '#f6f0e2' }));
    lid.position.set(W / 2, map.height, D / 2);
    scene.add(lid);
    // The same place once more for blending in: only its true colors, without light, shadows or anybody in it.
    this.empty = new THREE.Scene();
    this.empty.background = scene.background;
    this.house.forEach((m) => this.empty.add(new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ map: m.material.map, vertexColors: true }))));
    this.empty.add(lid.clone());
    this.renderer.shadowMap.needsUpdate = true;
  }

  clearBuds() {
    this.buds.forEach((b) => b.dispose());
    this.buds = [];
    this.tags?.forEach((t) => {
      t.removeFromParent();
      t.material.map.dispose();
      t.material.dispose();
    });
    this.tags = [];
  }
  setPlayers(players) {
    this.clearBuds();
    this.buds = players.map((p) => new Bud(p));
    this.buds.forEach((b) => this.scene.add(b.group));
    this.tags = players.map((p) => {
      const t = nameTag(p.name, p.color);
      t.visible = false;
      this.scene.add(t);
      return t;
    });
  }

  // ---- looking and picking. nx, ny: a spot on the screen, -1 to 1.
  aim(nx, ny) {
    this.camera.updateMatrixWorld();
    this.ray.setFromCamera(new THREE.Vector2(nx, ny), this.camera);
    return this.ray;
  }
  // The real color there, without the light and shadows, so it matches once it's on you.
  // skip: a Bud to look through (your own body, when you're reaching for the wall behind it).
  colorUnder(nx, ny, skip = -1) {
    const ray = this.aim(nx, ny);
    const hit = ray.intersectObjects(this.house, false)[0];
    let best = null;
    this.buds.forEach((b, i) => {
      if (i === skip || !b.group.visible || b.seeker) return;
      const t = b.touch(ray);
      if (t && (!hit || t.distance < hit.distance) && (!best || t.distance < best.t.distance)) best = { b, t };
    });
    if (best) return best.b.colorAtUV(best.t.uv);
    if (!hit) return null;
    const tint = new THREE.Color().fromBufferAttribute(hit.object.geometry.attributes.color, hit.face.a);
    return mix(hit.object.userData.tex, hit.uv.x, hit.uv.y, tint);
  }
  // What a spray would hit: { i, distance } for a Bud that isn't behind something, or null.
  budUnder(nx, ny, reach, among) {
    const ray = this.aim(nx, ny);
    let best = null;
    among.forEach((i) => {
      const b = this.buds[i];
      if (!b?.group.visible) return;
      const t = b.touch(ray);
      if (t && t.distance <= reach && (!best || t.distance < best.distance)) best = { i, distance: t.distance };
    });
    if (!best) return null;
    const wall = ray.intersectObjects(this.house, false)[0];
    return wall && wall.distance < best.distance - 0.02 ? null : best;
  }
  // Paint a Bud like what's behind it: take a picture of the empty room from where a seeker would stand,
  // and give every bit of skin the color it covers up in that picture. Returns whether that worked: not while the
  // graphics are down after a crash (the picture would be all black).
  blend(i, a) {
    const b = this.buds[i];
    if (!b || !this.map || this.renderer.getContext().isContextLost()) return false;
    b.place(a);
    b.blend(this.photo(behind(b, a)));
    return true;
  }
  // A picture of the empty room. Returns a function from a spot in the room to the color that's in the
  // picture there: [r, g, b] 0–255.
  photo(camera) {
    const { renderer } = this;
    const film = new THREE.WebGLRenderTarget(PHOTO, PHOTO, { colorSpace: THREE.SRGBColorSpace });
    const dots = new Uint8Array(PHOTO * PHOTO * 4);
    renderer.setRenderTarget(film);
    renderer.render(this.empty, camera);
    renderer.readRenderTargetPixels(film, 0, 0, PHOTO, PHOTO, dots);
    renderer.setRenderTarget(null);
    film.dispose();
    const at = new THREE.Vector3();
    const inside = (v) => Math.max(1, Math.min(PHOTO - 2, Math.floor((v * 0.5 + 0.5) * PHOTO)));
    return (spot) => {
      at.copy(spot).project(camera);
      const [x, y] = [inside(at.x), inside(at.y)];
      // A dab of 3 x 3 dots, about as big as a pixel of skin: slanted edges come out smooth. (Light adds up
      // in squares, near enough. Plain averages would leave dark lines between two bright colors.)
      const c = [0, 0, 0];
      for (let j = y - 1; j <= y + 1; j++) for (let k = x - 1; k <= x + 1; k++) for (let n = 0; n < 3; n++) c[n] += dots[(j * PHOTO + k) * 4 + n] ** 2;
      return c.map((v) => Math.round(Math.sqrt(v / 9)));
    };
  }

  // ---- effects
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
    this.scene.add(mesh);
    this.fx.push({ mesh, vel, t: 0 });
  }
  endFx(f) {
    f.mesh.removeFromParent();
    f.mesh.geometry.dispose();
    f.mesh.material.dispose();
  }

  // Move everything along. actors[i]: { x, y, z, yaw, pose, roll, moving } or null when not to be seen.
  tick(dt, actors) {
    this.buds.forEach((b, i) => {
      const a = actors[i];
      b.group.visible = Boolean(a);
      if (a) b.place(a, dt);
    });
    this.fx = this.fx.filter((f) => {
      f.t += dt;
      if (f.t > 0.9) {
        this.endFx(f);
        return false;
      }
      const p = f.mesh.geometry.attributes.position;
      f.vel.forEach((v, i) => {
        v[1] -= 7 * dt;
        p.setXYZ(i, p.getX(i) + v[0] * dt, Math.max(0.02, p.getY(i) + v[1] * dt), p.getZ(i) + v[2] * dt);
      });
      p.needsUpdate = true;
      f.mesh.material.opacity = 1 - f.t / 0.9;
      return true;
    });
    // A slow phone gets a slightly softer picture instead of a slideshow.
    const s = this.slow;
    if (dt > 0 && dt < 0.5) {
      s.frames++;
      s.time += dt;
    }
    if (s.frames >= 90) {
      if (s.time / s.frames > 1 / 27 && this.sharp > 0.8) {
        this.sharp = Math.max(0.8, this.sharp * 0.8);
        this.renderer.setPixelRatio(this.sharp);
        this.size = null;
      }
      s.frames = s.time = 0;
    }
  }

  // view: { x, y, z, yaw, pitch, fov, hide: [players], tags: [players], 
  //   shift, lift: move the picture left or up by this part of the screen, clear of a panel }
  draw(view) {
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    if (this.size !== `${w}x${h}`) {
      this.size = `${w}x${h}`;
      this.renderer.setSize(w, h, false);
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
    const was = this.buds.map((b) => b.group.visible);
    view.hide?.forEach((i) => this.buds[i] && (this.buds[i].group.visible = false));
    this.tags.forEach((t, i) => {
      t.visible = Boolean(view.tags?.includes(i)) && this.buds[i].group.visible;
      if (t.visible) t.position.copy(this.buds[i].group.position).y += this.buds[i].seeker ? 1.3 : SHORT + 0.29;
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

// The camera for blending in: three meters in front of a Bud, at the height of a seeker's eyes, close-up and with
// nothing in the picture that's nearer than the Bud. For somebody lying on the floor it's straight above them,
// because a seeker can come from any side.
const PHOTO = 512; // dots across: about three for each pixel of skin
function behind(bud, a) {
  const box = new THREE.Box3();
  bud.group.updateMatrixWorld(true);
  bud.parts.forEach((m) => box.expandByObject(m, true));
  const lying = a.pose === 'rug';
  const camera = lying ? new THREE.OrthographicCamera() : new THREE.PerspectiveCamera();
  box.getCenter(camera.position);
  const middle = camera.position.clone();
  if (lying) {
    camera.position.y = box.max.y + 1;
    camera.up.set(0, 0, -1);
  } else camera.position.set(a.x - Math.sin(a.yaw) * 3, 0.74, a.z - Math.cos(a.yaw) * 3);
  camera.lookAt(middle);
  camera.updateMatrixWorld();
  // Zoom in until the Bud just fits.
  let near = Infinity;
  let wide = 0;
  for (let k = 0; k < 8; k++) {
    const corner = new THREE.Vector3(k & 1 ? box.max.x : box.min.x, k & 2 ? box.max.y : box.min.y, k & 4 ? box.max.z : box.min.z).applyMatrix4(camera.matrixWorldInverse);
    near = Math.min(near, -corner.z);
    wide = Math.max(wide, Math.abs(corner.x) / (lying ? 1 : -corner.z), Math.abs(corner.y) / (lying ? 1 : -corner.z));
  }
  wide *= 1.02;
  if (lying) Object.assign(camera, { left: -wide, right: wide, top: wide, bottom: -wide });
  else camera.fov = THREE.MathUtils.radToDeg(Math.atan(wide)) * 2;
  Object.assign(camera, { near: near - 0.02, far: 40 });
  camera.updateProjectionMatrix();
  return camera;
}

// Where to look at a hiding spot from: in front of it, somewhere with nothing in the way.
export function viewOf(map, a, spin = 0, far = 2.6) {
  const cx = a.x;
  const cy = a.y + (a.pose === 'rug' ? 0.1 : 0.45) * SMALL;
  const cz = a.z;
  let best = null;
  for (let k = 0; k < 16; k++) {
    // Straight in front first, then further and further around.
    const off = ((k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI) / 8;
    const ang = a.yaw + off;
    const up = a.pose === 'rug' ? 0.75 : 0.28;
    const d = [-Math.sin(ang) * Math.cos(up), Math.sin(up), -Math.cos(ang) * Math.cos(up)];
    const hit = rayBoxes(map.solid, [cx + d[0] * 0.3, cy + d[1] * 0.3, cz + d[2] * 0.3], d, far);
    const room = hit ? hit.t : far;
    const score = room - Math.abs(off) * 0.25;
    if (!best || score > best.score) best = { score, ang, up, room };
  }
  const ang = best.ang + spin;
  const dist = Math.max(0.6, best.room - 0.15) + 0.3;
  const y = Math.min(map.height - 0.15, cy + Math.sin(best.up) * dist);
  const flat = Math.cos(best.up) * dist;
  return { x: cx - Math.sin(ang) * flat, y, z: cz - Math.cos(ang) * flat, yaw: ang + Math.PI, pitch: -Math.atan2(y - cy, flat), fov: 55 };
}
export function lookFrom(at, to, fov = 70) {
  const d = [to[0] - at[0], to[1] - at[1], to[2] - at[2]];
  return { x: at[0], y: at[1], z: at[2], yaw: Math.atan2(-d[0], -d[2]), pitch: Math.atan2(d[1], Math.hypot(d[0], d[2])), fov };
}
