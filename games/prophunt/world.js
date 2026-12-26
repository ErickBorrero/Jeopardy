// The 3D side of Prop Hunt: the shared Stage (shared/hideseek/stage.js), plus the loose things, the players who look like
// them, and the laser.
//
// A real chair and a player who looks like one are drawn by the very same call, in one list (an InstancedMesh for each kind
// of thing). So there's never a difference to spot, not even in their shadows, except when somebody moves.
import * as THREE from 'three';
import { MAX_PLAYERS } from '../../shared/hideseek/rules.js';
import * as shared from '../../shared/hideseek/stage.js';
import { Bud } from '../../shared/hideseek/bud.js';
import { turn } from '../../shared/hideseek/moves.js';
import painted from '../../shared/painted.js';

export const { lookFrom } = shared;
const LASER = '#3df0ff';
const SUN = '#ffd23f';
const PICTURE = 192; // dots across, for the picture of a thing on a button
const AROUND = [[0.045, 0], [-0.045, 0], [0, 0.035], [0, -0.035]]; // a laser that just misses still counts

const lit = (color) => new THREE.MeshLambertMaterial({ color });
const glowing = (color, more) => new THREE.MeshBasicMaterial({ color, ...more });

// It points toward -z, and its grip is at 0, 0, 0. userData.tank: the material that shows how full it is.
function blaster(color) {
  const g = new THREE.Group();
  const dark = lit('#3a3550');
  const tank = glowing(LASER);
  const add = (geo, material, x, y, z) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    g.add(m);
  };
  const tube = (r, r2, long) => new THREE.CylinderGeometry(r, r2, long, 14).rotateX(-Math.PI / 2);
  add(new THREE.BoxGeometry(0.075, 0.1, 0.25), lit(color), 0, 0.04, -0.04);
  add(new THREE.BoxGeometry(0.05, 0.13, 0.065), dark, 0, -0.06, 0.04);
  add(tube(0.028, 0.034, 0.17), dark, 0, 0.045, -0.24);
  add(tube(0.045, 0.045, 0.018), lit('#fff6e0'), 0, 0.045, -0.2);
  add(tube(0.045, 0.045, 0.018), lit('#fff6e0'), 0, 0.045, -0.26);
  add(tube(0.033, 0.033, 0.17), tank, 0, 0.115, -0.04);
  add(new THREE.SphereGeometry(0.036, 14, 10), tank, 0, 0.045, -0.335);
  g.userData.tank = tank;
  return g;
}
// What a seeker wears: a cap in their color, a glowing visor and the blaster.
function seekerGear(color) {
  const dark = new THREE.Color(color).multiplyScalar(0.55);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 10, 0, 7, 0, 1.35), lit(dark));
  cap.position.y = 0.625;
  cap.scale.set(1, 1.05, 1);
  const peak = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 20, 1, false, Math.PI / 2, Math.PI), lit(dark));
  peak.position.set(0, 0.675, -0.12);
  const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.232, 0.245, 0.09, 24, 1, true, Math.PI - 1.15, 2.3), glowing(LASER, { side: THREE.DoubleSide }));
  visor.position.y = 0.55;
  const gun = blaster(color);
  gun.position.set(0.3, 0.42, -0.16);
  return new THREE.Group().add(cap, peak, visor, gun);
}

// Two startled eyes. They pop open on a thing that turns out to be somebody.
function drawEyes() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const g = c.getContext('2d');
  [34, 94].forEach((x) => {
    [['#2b2622', 27, 29], ['#ffffff', 23, 25], ['#2b2622', 8, 9]].forEach(([color, a, b]) => {
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(x, 32, a, b, 0, 0, 7);
      g.fill();
    });
  });
  return c;
}
function drawScorch() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const dark = g.createRadialGradient(32, 32, 3, 32, 32, 31);
  [[0, 'rgba(24,18,22,0.95)'], [0.45, 'rgba(30,24,28,0.75)'], [1, 'rgba(30,24,28,0)']].forEach(([at, color]) => dark.addColorStop(at, color));
  g.fillStyle = dark;
  g.fillRect(0, 0, 64, 64);
  return c;
}
const spriteOf = (canvas) => {
  const map = painted(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false });
};

const at = new THREE.Matrix4();
const spin = new THREE.Quaternion();
const tilt = new THREE.Euler();
const spot = new THREE.Vector3();
const size = new THREE.Vector3(1, 1, 1);
const matrixOf = (x, y, z, yaw, roll = 0, big = 1) => at.compose(spot.set(x, y, z), spin.setFromEuler(tilt.set(0, yaw, roll, 'YXZ')), size.setScalar(big));

export class Stage extends shared.Stage {
  // map: from bareOf(). The loose things come with setPlace().
  loadMap(map) {
    if (this.map === map) return;
    super.loadMap(map);
    this.shapes = {}; // for each kind: { pattern: geometry }
    this.paints = new Map(); // a material for each pattern
    this.crowd = []; // for each kind: { real: how many of them are real, meshes, who: [the players after those] }
    this.pictures = {};
    this.scorch = spriteOf(drawScorch());
    this.startled = spriteOf(drawEyes());
    this.marks = [];
    this.pointed = -1;
    this.shadowAt = 0;
  }
  clearMap() {
    super.clearMap();
    Object.values(this.shapes ?? {}).forEach((s) => Object.values(s).forEach((g) => g.dispose()));
    [...(this.paints?.values() ?? []), this.scorch, this.startled].forEach((m) => {
      m?.map?.dispose();
      m?.dispose();
    });
    this.holding?.traverse((o) => (o.geometry?.dispose(), o.material?.dispose()));
    this.place = this.pointer = this.holding = null;
    this.marks = [];
  }
  shapeOf(kind) {
    return (this.shapes[kind] ??= shared.shapesOf(this.map.kinds[kind].parts));
  }
  paint(tex) {
    if (!this.paints.has(tex)) this.paints.set(tex, this.materialOf(tex));
    return this.paints.get(tex);
  }

  // place: from placeOf(). Puts all of the round's loose things in it.
  setPlace(place) {
    if (this.place === place) return;
    this.crowd.forEach((c) => c?.meshes.forEach((m) => (m.removeFromParent(), m.dispose())));
    this.marks.forEach((m) => m.removeFromParent());
    this.marks = [];
    this.point(-1);
    this.place = place;
    this.crowd = this.map.kinds.map((thing, kind) => {
      const real = place.loose.filter((t) => t.kind === kind);
      if (!real.length) return null; // so nobody can turn into one either
      const meshes = Object.entries(this.shapeOf(kind)).map(([tex, geometry]) => {
        const mesh = new THREE.InstancedMesh(geometry, this.paint(tex), real.length + MAX_PLAYERS);
        real.forEach((t, j) => mesh.setMatrixAt(j, matrixOf(t.x, t.y, t.z, t.turn)));
        mesh.count = real.length;
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        mesh.userData.kind = kind;
        this.scene.add(mesh);
        return mesh;
      });
      return { real: real.map((t) => place.loose.indexOf(t)), meshes, who: [] };
    });
    this.renderer.shadowMap.needsUpdate = true;
  }

  // ---- players
  newBud(player) {
    return new Bud(player, seekerGear);
  }
  clearBuds() {
    super.clearBuds();
    this.moods?.forEach(({ feet, eyes }) => {
      feet.removeFromParent();
      feet.children.forEach((f) => f.geometry.dispose());
      feet.children[0].material.dispose();
      eyes.removeFromParent();
    });
    this.moods = [];
  }
  setPlayers(players) {
    super.setPlayers(players);
    // What a player who looks like a thing is up to.
    this.moods = players.map(({ color }) => {
      const feet = new THREE.Group();
      const skin = lit(color);
      [-1, 1].forEach((side) => {
        const foot = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), skin);
        foot.scale.set(0.06, 0.05, 0.085);
        foot.position.x = side * 0.085;
        feet.add(foot);
      });
      const eyes = new THREE.Sprite(this.startled);
      eyes.scale.set(0.34, 0.17, 1);
      feet.visible = eyes.visible = false;
      this.scene.add(feet, eyes);
      return { feet, eyes, kind: 0, seen: false, step: 0, up: 0, big: 1, awake: 0, shake: 0, head: 0 };
    });
  }
  thingOf(i) {
    return this.map.kinds[this.actors[i]?.kind] ?? null;
  }
  asBud(i) {
    return Boolean(this.actors[i]) && !this.thingOf(i);
  }
  nameAt(i) {
    return this.thingOf(i) ? this.thingOf(i).h + 0.24 : super.nameAt(i);
  }
  // Somebody got zapped: they shake, and for a moment there are eyes on that chair.
  startle(i, seconds = 1.5) {
    if (this.moods[i]) Object.assign(this.moods[i], { awake: seconds, shake: 0.5 });
  }

  tick(dt, actors) {
    const before = this.moods.map((m, i) => this.actors[i] && { ...this.actors[i] });
    super.tick(dt, actors);
    this.time = (this.time ?? 0) + dt;
    let moved = '';
    this.moods.forEach((m, i) => {
      const a = actors[i];
      const thing = this.thingOf(i);
      if (a && m.seen && a.kind !== m.kind) {
        // Poof! Something else.
        this.splash(a.x, a.y + 0.35, a.z, '#fff6e0', 30);
        m.big = 0.55;
      }
      Object.assign(m, { seen: Boolean(a), kind: a?.kind ?? 0 });
      m.awake = Math.max(0, m.awake - dt);
      m.shake = Math.max(0, m.shake - dt);
      m.big += (1 - m.big) * Math.min(1, dt * 14);
      m.eyes.visible = Boolean(thing && m.awake > 0);
      m.feet.visible = Boolean(thing && a.moving);
      if (!thing) return;
      // On the move: up on little feet, and waddling.
      m.up += ((a.moving ? 0.07 : 0) - m.up) * Math.min(1, dt * 16);
      if (m.up < 0.002) m.up = 0;
      if (a.moving) {
        m.step += dt * 13;
        const was = before[i];
        const [dx, dz] = was ? [a.x - was.x, a.z - was.z] : [0, 0];
        if (Math.hypot(dx, dz) > 0.003) m.head = turn(m.head, Math.atan2(-dx, -dz), Math.min(1, dt * 12));
        m.feet.position.set(a.x, a.y + 0.045, a.z);
        m.feet.rotation.y = m.head;
        m.feet.children.forEach((f, k) => (f.position.z = Math.sin(m.step + k * Math.PI) * 0.1));
      }
      moved += `${i},${a.kind},${[a.x, a.y, a.z, a.yaw, m.up].map((v) => v.toFixed(3))};`;
    });
    // The shadows go along, ten times a second is enough.
    if (moved !== this.shadowOf && this.time - this.shadowAt > 0.1) {
      this.shadowOf = moved;
      this.shadowAt = this.time;
      this.renderer.shadowMap.needsUpdate = true;
    }
    if (this.pointer?.visible) {
      const beat = Math.sin(this.time * 6);
      this.pointer.children.forEach((o) => o.material.opacity !== 1 && (o.material.opacity = 0.34 + beat * 0.14));
      this.pointer.userData.arrow.position.y = this.pointer.userData.top + 0.2 + beat * 0.05;
    }
  }

  // Everybody who looks like a thing, behind the real ones in the list of that thing.
  arrange(hide = []) {
    this.crowd.forEach((c, kind) => {
      if (!c) return;
      c.who = this.moods.map((_, i) => i).filter((i) => this.actors[i]?.kind === kind && !hide.includes(i));
      c.meshes.forEach((mesh) => {
        mesh.count = c.real.length + c.who.length;
        c.who.forEach((i, j) => {
          const [a, m] = [this.actors[i], this.moods[i]];
          const hop = m.up * (0.8 + Math.abs(Math.sin(m.step)) * 0.6);
          const shiver = m.shake > 0 ? Math.sin(m.shake * 70) * 0.025 : 0;
          mesh.setMatrixAt(c.real.length + j, matrixOf(a.x + shiver, a.y + hop, a.z, a.yaw, Math.sin(m.step) * m.up * 0.9, m.big));
        });
        if (c.who.length) {
          mesh.instanceMatrix.needsUpdate = true;
          mesh.boundingSphere = null; // for aiming at them
        }
      });
    });
  }

  // view: as in the shared Stage, and hand: { color, full: 0 to 1, kick: 0 to 1, bob } for a seeker's own blaster.
  draw(view) {
    this.arrange(view.hide);
    // The eyes are on the side you're looking from.
    this.moods.forEach((m, i) => {
      if (!m.eyes.visible) return;
      if (view.hide?.includes(i)) m.eyes.visible = false;
      const [a, thing] = [this.actors[i], this.thingOf(i)];
      const mid = [a.x, a.y + Math.min(thing.h * 0.68, 1.1), a.z];
      const to = [view.x - mid[0], view.z - mid[2]];
      const out = (Math.max(thing.w, thing.d) / 2 + 0.08) / (Math.hypot(...to) || 1);
      m.eyes.position.set(mid[0] + to[0] * out, mid[1], mid[2] + to[1] * out);
    });
    super.draw(view);
    if (view.hand) this.drawHand(view.hand);
  }
  drawHand({ color, full, kick, bob = 0 }) {
    if (!this.holding) {
      this.holding = new THREE.Scene();
      const sun = new THREE.DirectionalLight('#fff4e0', 1.6);
      sun.position.set(-1, 3, 2);
      this.holding.add(new THREE.HemisphereLight('#ffffff', '#e9dccb', 2.2), sun);
      this.gun = blaster(color);
      this.holding.add(this.gun);
      this.handEye = new THREE.PerspectiveCamera(45, 1, 0.05, 4);
    }
    const { aspect } = this.camera;
    this.handEye.aspect = aspect;
    this.handEye.updateProjectionMatrix();
    // Up a bit on a phone held upright, or it'd be behind the buttons.
    const upright = aspect < 1;
    this.gun.position.set(upright ? 0.12 : 0.3, (upright ? -0.24 : -0.3) + bob, -1 + kick * 0.12);
    this.gun.rotation.set(0.08 + kick * 0.3, upright ? 0.1 : 0.2, 0);
    this.gun.userData.tank.color.set(LASER).lerp(new THREE.Color('#2a2740'), 1 - full * full);
    const { renderer } = this;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(this.holding, this.handEye);
    renderer.autoClear = true;
  }

  // ---- the thing you can turn into gets a glow and an arrow. i: its number in place.loose, or -1.
  point(i) {
    if (this.pointed === i) return;
    this.pointed = i;
    if (this.pointer) {
      this.pointer.removeFromParent();
      this.pointer.children.forEach((o) => o.material.dispose());
      this.pointer.userData.arrow.geometry.dispose();
      this.pointer = null;
    }
    const t = this.place?.loose[i];
    if (!t) return;
    const g = (this.pointer = new THREE.Group());
    Object.values(this.shapeOf(t.kind)).forEach((geometry) => g.add(new THREE.Mesh(geometry, glowing(SUN, { transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))));
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.18, 14).rotateX(Math.PI), glowing(SUN, { depthTest: false }));
    arrow.renderOrder = 4;
    g.add(arrow);
    g.userData = { arrow, top: this.map.kinds[t.kind].h };
    g.position.set(t.x, t.y, t.z);
    g.rotation.y = t.turn;
    this.scene.add(g);
  }
  // Which loose thing is under a finger? Its number in place.loose, or -1.
  looseAt(nx, ny) {
    const hit = this.aim(nx, ny).intersectObjects([...this.house, ...this.crowd.flatMap((c) => c?.meshes ?? [])], false)[0];
    const c = this.crowd[hit?.object.userData.kind];
    return c?.real[hit.instanceId] ?? -1;
  }
  // A picture of one kind of thing, as an address for an <img>. Little ones can't read the button.
  picture(kind) {
    if (this.pictures[kind]) return this.pictures[kind];
    const thing = this.map.kinds[kind];
    const { renderer } = this;
    if (!thing || renderer.getContext().isContextLost()) return '';
    const scene = new THREE.Scene();
    const sun = new THREE.DirectionalLight('#fff4e0', 1.35);
    sun.position.set(1, 3, 2.4);
    scene.add(new THREE.HemisphereLight('#ffffff', '#e9dccb', 2.15), sun);
    Object.entries(this.shapeOf(kind)).forEach(([tex, geometry]) => scene.add(new THREE.Mesh(geometry, this.paint(tex))));
    const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 30);
    const far = (Math.hypot(thing.w, thing.h, thing.d) / 2 / Math.sin(THREE.MathUtils.degToRad(12))) * 1.02;
    camera.position.set(0.5 * far, thing.h / 2 + 0.36 * far, 0.79 * far);
    camera.lookAt(0, thing.h / 2, 0);
    const film = new THREE.WebGLRenderTarget(PICTURE, PICTURE, { colorSpace: THREE.SRGBColorSpace, samples: 4 });
    const dots = new Uint8Array(PICTURE * PICTURE * 4);
    renderer.setClearColor('#000000', 0);
    renderer.setRenderTarget(film);
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(film, 0, 0, PICTURE, PICTURE, dots);
    renderer.setRenderTarget(null);
    renderer.setClearColor('#000000', 1);
    film.dispose();
    const c = document.createElement('canvas');
    c.width = c.height = PICTURE;
    const g = c.getContext('2d');
    const image = g.createImageData(PICTURE, PICTURE);
    for (let y = 0; y < PICTURE; y++) image.data.set(dots.subarray((PICTURE - 1 - y) * PICTURE * 4, (PICTURE - y) * PICTURE * 4), y * PICTURE * 4);
    g.putImageData(image, 0, 0);
    return (this.pictures[kind] = c.toDataURL());
  }

  // ---- the laser
  // What it hits from the middle of the screen: { at, who: a player or null, loose: a number in place.loose or null,
  // mark: does it leave a burn there? }
  // among: the hiders that are still in.
  aimLaser(reach, among) {
    const first = this.laserAt(0, 0, reach, among);
    if (first.who != null || first.loose != null) return first;
    // A little forgiving, but only next to what's really a hider: aiming at a real chair doesn't get the one beside it.
    for (const [nx, ny] of AROUND) {
      const hit = this.laserAt(nx, ny, reach, among);
      if (hit.who != null) return hit;
    }
    return first;
  }
  laserAt(nx, ny, reach, among) {
    const caster = this.aim(nx, ny);
    caster.far = reach;
    const buds = among.filter((i) => this.asBud(i)).flatMap((i) => this.buds[i].parts.filter((p) => p.visible));
    const hit = caster.intersectObjects([...this.house, ...this.crowd.flatMap((c) => c?.meshes ?? []), ...buds], false)[0];
    caster.far = Infinity;
    const to = hit?.point ?? caster.ray.at(reach, new THREE.Vector3());
    const out = { at: [to.x, to.y, to.z], who: null, loose: null, mark: Boolean(hit) };
    if (!hit) return out;
    const c = this.crowd[hit.object.userData.kind];
    if (c) {
      const who = c.who[hit.instanceId - c.real.length];
      if (who == null) out.loose = c.real[hit.instanceId];
      else if (among.includes(who)) out.who = who;
    } else if (buds.includes(hit.object)) out.who = among.find((i) => this.buds[i].parts.includes(hit.object));
    if (out.who != null) out.mark = false;
    return out;
  }
  // Where a seeker's laser comes out: their own from the blaster in the corner of the picture.
  muzzle(i, own = false) {
    if (own) return this.camera.localToWorld(new THREE.Vector3(this.camera.aspect < 1 ? 0.13 : 0.32, -0.3, -1.3));
    const a = this.actors[i];
    if (!a) return null;
    const [c, s] = [Math.cos(a.yaw), Math.sin(a.yaw)];
    return new THREE.Vector3(a.x + 0.3 * c - 0.5 * s, a.y + 0.465, a.z - 0.3 * s - 0.5 * c);
  }
  // One shot. from: a Vector3 from muzzle(). to: [x, y, z]. hit: did it get somebody? mark: leave a burn there.
  beam(from, to, { hit = false, mark = false } = {}) {
    const end = new THREE.Vector3(...to);
    if (from) {
      const long = from.distanceTo(end);
      const g = new THREE.Group();
      const tube = (r, material) => new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.4, long, 10, 1, true).rotateX(Math.PI / 2).translate(0, 0, long / 2), material);
      const core = tube(0.018, glowing('#ffffff', { transparent: true, depthWrite: false }));
      const glow = tube(0.05, glowing(LASER, { transparent: true, opacity: 0.8, depthWrite: false }));
      const flash = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), glowing('#d9fcff', { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      flash.position.z = long;
      g.add(core, glow, flash);
      g.position.copy(from);
      g.lookAt(end);
      this.effect(g, 0.3, (dt, k) => {
        core.material.opacity = 1 - k * k;
        glow.material.opacity = 0.8 * (1 - k);
        glow.scale.set(1 + k, 1 + k, 1);
        flash.material.opacity = 1 - k;
        flash.scale.setScalar(1 + k * (hit ? 2.4 : 1.2));
      });
    }
    this.splash(...to, hit ? SUN : LASER, hit ? 46 : 16);
    if (!mark) return;
    const burn = new THREE.Sprite(this.scorch);
    const back = from ? from.clone().sub(end).normalize().multiplyScalar(0.03) : new THREE.Vector3(0, 0.03, 0);
    burn.position.copy(end).add(back);
    burn.scale.setScalar(0.2);
    this.scene.add(burn);
    this.marks.push(burn);
    if (this.marks.length > 60) this.marks.shift().removeFromParent();
  }
}

// Where to look at a hiding spot from: in front of the thing, further away from a big one. near: 0 far off, 1 close up.
export function viewOf(map, a, near) {
  const thing = map.kinds[a.kind];
  if (!thing) return shared.viewOf(map, a, { near, far: 3.5, close: 1.9, mid: 0.3 });
  const big = Math.max(thing.w, thing.d, thing.h);
  return shared.viewOf(map, { ...a, yaw: a.yaw + Math.PI }, { near, far: 3.3 + big, close: 1.7 + big, mid: thing.h * 0.5, up: 0.36, wide: thing.w });
}
