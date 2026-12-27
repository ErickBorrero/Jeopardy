// The 3D side of Wallflowers: the shared Stage (shared/hideseek/stage.js), plus paint. Picking colors off the walls,
// painting somebody like what's behind them, and who gets sprayed.
import * as THREE from 'three';
import { SLIM, SMALL } from '../../shared/hideseek/map.js';
import { colorAt } from '../../shared/hideseek/textures.js';
import * as shared from '../../shared/hideseek/stage.js';

export const { lookFrom } = shared;
const srgb = new THREE.Color();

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

export class Stage extends shared.Stage {
  loadMap(map) {
    if (this.map === map) return;
    super.loadMap(map);
    // The same place once more for blending in: only its true colors, without light, shadows or anybody in it.
    this.empty = new THREE.Scene();
    this.empty.background = this.scene.background;
    this.house.forEach((m) => this.empty.add(new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ map: m.material.map, vertexColors: true }))));
    this.empty.add(this.lid.clone());
    if (this.dome) this.empty.add(this.dome.clone());
    this.scenes.push(this.empty);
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

// Where to look at a hiding spot from. Somebody low down on the floor is best seen from higher up, and somebody flat on a wall
// from the front. near: 0 far off, 1 close up.
const VIEWS = { rug: { mid: 0.1 * SMALL, up: 0.75 }, wall: { front: 3 }, sit: { mid: 0.3 * SMALL, up: 0.45, low: true }, beach: { mid: 0.2 * SMALL, up: 0.55, wide: 0.45, low: true } };
export const viewOf = (map, a, near) => shared.viewOf(map, a, { near, far: 3.75, close: 1.7, wide: SLIM * 2, mid: 0.45 * SMALL, ...VIEWS[a.pose] });
