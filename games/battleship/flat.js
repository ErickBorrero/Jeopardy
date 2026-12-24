// The battle in a browser that won't draw 3D: its graphics crashed, or they're turned off or blocked.
// The Stage in world.js runs the same battle either way. This paints it on a plain canvas, which every
// browser can do: seen from above with square squares, and anything tall leaning up the screen.
import * as THREE from 'three';
import { SHIPS, colName, rowName } from './game.js';
import { puffTexture } from './fx.js';
import { SEAS, rippleTexture, swell } from './sea.js';
import { C, makeMissile, makePlatform, shapeOf } from './ships.js';

const LEAN = 0.5; // how far up the screen something goes for every step above the water
const SUN = new THREE.Vector3(-0.55, 0.75, 0.38).normalize();
const TILE = 256; // the painted water repeats after this many pixels…
const SPAN = 26; // …which is this much ocean
const DOTS = 1.5e6; // the most dots in a picture: without a graphics chip, every one of them takes time

// The seas (SEAS, in the same order) in paint: deep and shallow water, glints, grid, and the light on the ships.
const PAINT = [
  { deep: [10, 66, 98], shallow: [28, 112, 138], glint: [214, 243, 255], grid: '190,240,255', sun: [1.6, 1.5, 1.35], shade: [0.6, 0.68, 0.78] },
  { deep: [36, 38, 80], shallow: [92, 64, 100], glint: [255, 190, 140], grid: '255,220,170', sun: [1.8, 1.25, 0.85], shade: [0.6, 0.52, 0.65] },
  { deep: [5, 20, 42], shallow: [14, 50, 78], glint: [150, 190, 235], grid: '130,220,240', sun: [0.8, 0.95, 1.2], shade: [0.42, 0.52, 0.68] },
];

const sheet = (w, h = w) => {
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.ceil(w));
  cv.height = Math.max(1, Math.ceil(h));
  return cv;
};
const css = (r, g, b) => `rgb(${[r, g, b].map((v) => Math.round(Math.min(1, v) * 255)).join()})`;

// A texture's white picture in another color (null: just as it is). They're kept, because the same few are
// drawn all the time.
let tints = new WeakMap();
function tint({ image }, color, size = image.width) {
  if (!tints.has(image)) tints.set(image, {});
  const kept = tints.get(image);
  const key = `${color}${size}`;
  if (kept[key]) return kept[key];
  const plain = sheet(image.width, image.height);
  plain.getContext('2d').putImageData(image, 0, 0);
  const cv = sheet(size, (size * image.height) / image.width);
  const g = cv.getContext('2d');
  g.drawImage(plain, 0, 0, cv.width, cv.height);
  if (color) {
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, cv.width, cv.height);
  }
  return (kept[key] = cv);
}

// A model turned into a picture, px pixels for every step. Each dot shows whatever is on top there,
// the way a graphics chip works it out. place: how it's turned and tipped. light: null for its shadow.
// Whatever is under water doesn't show.
function snapshot(geometry, px, place, light, dark = 1) {
  const geo = geometry.index ? geometry.toNonIndexed() : geometry;
  const { position, color } = geo.attributes;
  const k = px * 2; // twice as big first, so the edges come out smooth
  const count = position.count;
  const at = new Float32Array(count * 3);
  const p = new THREE.Vector3();
  const box = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 };
  for (let i = 0; i < count; i++) {
    p.fromBufferAttribute(position, i).applyMatrix4(place);
    at.set([p.x, p.y, p.z], i * 3);
    const up = Math.max(p.y, 0);
    const x = light ? p.x : p.x + up * 0.75;
    const y = light ? p.z - up * LEAN : p.z + up * 0.3;
    box.x0 = Math.min(box.x0, x);
    box.x1 = Math.max(box.x1, x);
    box.y0 = Math.min(box.y0, y);
    box.y1 = Math.max(box.y1, y);
  }
  const soft = light ? 0 : 0.12;
  const x0 = box.x0 - soft - 0.05;
  const y0 = box.y0 - soft - 0.05;
  const w = Math.ceil((box.x1 - x0 + soft + 0.05) * k);
  const h = Math.ceil((box.y1 - y0 + soft + 0.05) * k);
  const big = sheet(w, h);
  const g = big.getContext('2d');
  const dots = g.createImageData(w, h);
  const near = new Float32Array(w * h).fill(-1e9);
  const [a, b, c, ab, ac, n] = Array.from({ length: 6 }, () => new THREE.Vector3());
  for (let i = 0; i < count; i += 3) {
    a.fromArray(at, i * 3);
    b.fromArray(at, i * 3 + 3);
    c.fromArray(at, i * 3 + 6);
    let ink = [0, 0, 0];
    if (light) {
      n.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a)).normalize();
      if (n.y + n.z * LEAN <= 0) continue; // it faces away
      const sun = Math.max(0, n.dot(SUN));
      ink = [color.getX(i), color.getY(i), color.getZ(i)].map((v, j) => 255 * Math.min(1, v * dark * (light.shade[j] * (0.7 + 0.3 * n.y) + light.sun[j] * sun)) ** 0.4545);
    }
    const [ax, ay, bx, by, cx, cy] = [a, b, c].flatMap((v) => (light ? [(v.x - x0) * k, (v.z - v.y * LEAN - y0) * k] : [(v.x + Math.max(v.y, 0) * 0.75 - x0) * k, (v.z + Math.max(v.y, 0) * 0.3 - y0) * k]));
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(area) < 1e-6) continue;
    const right = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx)));
    const bottom = Math.min(h - 1, Math.floor(Math.max(ay, by, cy)));
    for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy))); y <= bottom; y++)
      for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx))); x <= right; x++) {
        const u = ((bx - x - 0.5) * (cy - y - 0.5) - (by - y - 0.5) * (cx - x - 0.5)) / area;
        const v = ((cx - x - 0.5) * (ay - y - 0.5) - (cy - y - 0.5) * (ax - x - 0.5)) / area;
        const t = 1 - u - v;
        if (u < -0.001 || v < -0.001 || t < -0.001) continue;
        const up = u * a.y + v * b.y + t * c.y;
        if (up < 0) continue; // under water
        const close = up + (u * a.z + v * b.z + t * c.z) * LEAN;
        const o = y * w + x;
        if (close <= near[o]) continue;
        near[o] = close;
        dots.data.set([ink[0], ink[1], ink[2], 255], o * 4);
      }
  }
  g.putImageData(dots, 0, 0);
  const image = sheet(w / 2, h / 2);
  const s = image.getContext('2d');
  if (!light) s.filter = `blur(${Math.max(0.5, px * 0.05).toFixed(1)}px)`;
  s.drawImage(big, 0, 0, w / 2, h / 2);
  return { image, px, x0, y0 };
}

// Water that repeats without a seam, from the same ripples as the 3D sea in three sizes. shine: only the
// glints, for a second layer on top.
function paintWater({ deep, shallow, glint }, shine) {
  const from = rippleTexture().image.data;
  const cv = sheet(TILE);
  const g = cv.getContext('2d');
  const dots = g.createImageData(TILE, TILE);
  // How much the ripples, this many times smaller, face the light; and how high they are.
  const at = (x, y, times) => {
    const i = (((y * times + times * 31) % TILE) * TILE + ((x * times + times * 57) % TILE)) * 4;
    return [(from[i] * -0.6 - from[i + 1] * 0.5 + 141) / 128, (from[i + 2] - 128) / 128];
  };
  for (let y = 0; y < TILE; y++)
    for (let x = 0; x < TILE; x++) {
      const [slope, high] = at(x, y, 1);
      const [slope3, high3] = at(x, y, 3);
      const [slope5] = at(x, y, 5);
      if (shine) dots.data.set([...glint, 95 * Math.max(0, Math.min(1, (slope3 * 0.6 + slope5 * 0.75 + slope * 0.25 - 0.5) / 0.9)) ** 1.6], (y * TILE + x) * 4);
      else {
        const m = Math.max(0, Math.min(1, 0.38 + high * 0.34 + high3 * 0.12 + slope * 0.16 + slope3 * 0.12));
        dots.data.set([...deep.map((v, q) => v + (shallow[q] - v) * m), 255], (y * TILE + x) * 4);
      }
    }
  g.putImageData(dots, 0, 0);
  return cv;
}

// Takes the place of the 3D engine's renderer: the Stage calls the same few functions on it.
export class FlatPainter {
  constructor(canvas, stage) {
    this.canvas = canvas;
    this.stage = stage;
    this.g = canvas.getContext('2d', { alpha: false });
    if (!this.g) throw new Error('This browser has no canvas either');
    this.wish = this.ratio = 1; // dots for every pixel: wanted, and what a big screen gets
    this.pictures = {};
    // Another crash wipes everything that was painted, so paint it all again.
    canvas.addEventListener('contextrestored', () => {
      this.sea = null;
      tints = new WeakMap();
    });
  }
  setPixelRatio(r) {
    this.wish = r;
    if (this.w) this.setSize(this.w, this.h);
  }
  getPixelRatio() {
    return this.w ? this.ratio : this.wish;
  }
  setSize(w, h) {
    this.w = w;
    this.h = h;
    this.ratio = Math.min(this.wish, Math.sqrt(DOTS / (w * h)));
    this.canvas.width = Math.round(w * this.ratio);
    this.canvas.height = Math.round(h * this.ratio);
  }
  dispose() {
    this.pictures = {};
  }
  forceContextLoss() {}

  // A picture of a model, made the first time it's needed and again when it's drawn a lot bigger or smaller.
  picture(name, make) {
    const px = 2 ** (Math.ceil(Math.log2(Math.max(4, this.s * this.ratio)) * 2) / 2);
    const key = `${name} ${px}`;
    return (this.pictures[key] ??= make(Math.min(px, 90)));
  }
  put({ image, px, x0, y0 }, x, y, up = 0) {
    const { s } = this;
    this.g.drawImage(image, this.X(x) + x0 * s, this.Y(y) + (y0 - up * LEAN) * s, (image.width / px) * s, (image.height / px) * s);
  }
  X(x) {
    return this.left + x * this.s;
  }
  Y(z) {
    return this.top + z * this.s;
  }

  render() {
    const { stage, g } = this;
    const cam = stage.camera;
    if (this.sea !== stage.sea) {
      this.sea = stage.sea;
      this.paint = PAINT[SEAS.indexOf(stage.sea)];
      this.pictures = {};
      this.water = [false, true].map((shine) => g.createPattern(paintWater(this.paint, shine), 'repeat'));
    }
    this.s = this.h / 2 / Math.tan((cam.fov * Math.PI) / 360) / cam.position.y;
    this.left = this.w / 2 - cam.position.x * this.s;
    this.top = this.h / 2 - cam.position.z * this.s;
    g.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';

    this.paintSea(stage.time);
    stage.boards.forEach((b, i) => this.paintOcean(b, stage.water.material.uniforms.uBright.value[i]));
    const { missDots, scanTiles, glows, pointTiles, hitDots, aimTiles } = stage;
    [missDots, scanTiles, glows, pointTiles, hitDots].forEach((t) => this.paintTiles(t));
    stage.scanNumbers.children.forEach((m) => this.paintDecal(m));
    this.paintFleets();
    this.paintTiles(aimTiles);
    stage.rings.forEach((r) => r.visible && this.paintDecal(r));
    this.paintShots();
    this.paintFlash();
    this.paintPuffs();
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  // Two layers of water sliding over each other.
  paintSea(t) {
    const { g, s, ratio } = this;
    const k = (SPAN * s) / TILE;
    this.water.forEach((pattern, i) => {
      const move = i ? [t * 0.5, -t * 0.32] : [-t * 0.22, t * 0.16];
      const x = this.X(move[0]);
      const y = this.Y(move[1]);
      g.setTransform(k * ratio, 0, 0, k * ratio, x * ratio, y * ratio);
      g.fillStyle = pattern;
      g.fillRect(-x / k, -y / k, this.w / k, this.h / k);
    });
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  paintOcean(b, bright) {
    const { g, s, stage } = this;
    const { n, kids } = stage;
    const size = b.half * 2 * s;
    const cell = size / n;
    const x = this.X(b.x - b.half);
    const y = this.Y(b.z - b.half);
    if (x > this.w + cell || y > this.h + cell || x + size < -cell || y + size < -cell) return;
    g.fillStyle = `rgba(2,16,30,${0.42 - 0.1 * bright})`;
    g.fillRect(x, y, size, size);
    g.beginPath();
    for (let i = 0; i < n * n; i++) if ((i + Math.floor(i / n) * (n % 2 ? 0 : 1)) % 2) g.rect(x + (i % n) * cell, y + Math.floor(i / n) * cell, cell, cell);
    g.fillStyle = `rgba(${this.paint.grid},${0.03 + 0.05 * bright})`;
    g.fill();
    g.beginPath();
    for (let i = 1; i < n; i++) {
      g.moveTo(x + i * cell, y);
      g.lineTo(x + i * cell, y + size);
      g.moveTo(x, y + i * cell);
      g.lineTo(x + size, y + i * cell);
    }
    g.lineWidth = 1.2;
    g.strokeStyle = `rgba(${this.paint.grid},${0.16 + 0.34 * bright})`;
    g.stroke();
    // The edge in the side's color, with a glow around it.
    g.strokeStyle = b.color;
    for (const [wide, alpha] of [[9, 0.12], [5, 0.2], [2.4, 0.95]]) {
      g.globalAlpha = alpha * (0.4 + 0.6 * bright);
      g.lineWidth = wide;
      g.strokeRect(x, y, size, size);
    }
    // Letters and numbers (pictures for kids) along the edges
    g.globalAlpha = 1;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `${kids ? 400 : 800} ${cell * (kids ? 0.72 : 0.54)}px system-ui, "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    g.lineWidth = cell * 0.1;
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(0,10,20,0.75)';
    g.fillStyle = '#eafcff';
    for (let i = 0; i < n; i++)
      for (const [text, a, c] of [[colName(kids, i), i + 0.5, -0.46], [rowName(kids, i), -0.48, i + 0.5]]) {
        if (!kids) g.strokeText(text, x + a * cell, y + c * cell);
        g.fillText(text, x + a * cell, y + c * cell);
      }
  }

  // Marks lying on the squares: hits, misses, the aim, radar.
  paintTiles({ list, mesh: { material: m } }) {
    const { g, s } = this;
    g.globalAlpha = Math.max(0, Math.min(1, m.opacity));
    g.globalCompositeOperation = m.blending === THREE.AdditiveBlending ? 'lighter' : 'source-over';
    for (const t of list) {
      const size = (t.size ?? C) * s;
      g.drawImage(tint(m.map, t.color ?? '#fff'), this.X(t.x) - size / 2, this.Y(t.z) - size / 2, size, size);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  // One flat picture of the 3D world: a shock wave, a radar sweep, a number.
  paintDecal(m, x = m.position.x, z = m.position.z, turn = m.rotation.y) {
    const { g, s } = this;
    const { material: q, geometry, scale } = m;
    const w = geometry.parameters.width * scale.x * s;
    const h = geometry.parameters.height * scale.x * s;
    const c = q.color;
    g.save();
    g.translate(this.X(x), this.Y(z));
    g.rotate(-turn);
    g.globalAlpha = Math.max(0, Math.min(1, q.opacity));
    if (q.blending === THREE.AdditiveBlending) g.globalCompositeOperation = 'lighter';
    g.drawImage(tint(q.map, c.r === 1 && c.g === 1 && c.b === 1 ? null : css(c.r, c.g, c.b)), -w / 2, -h / 2, w, h);
    g.restore();
  }

  // Everything that stands in the water, the far side first.
  paintFleets() {
    const { g, stage, paint } = this;
    const t = stage.time;
    const list = [];
    for (const e of Object.values(stage.ships)) {
      const { type } = e.ship;
      const { ring, phase } = e.mesh.userData;
      const steps = 6; // a sinking ship goes down in this many pictures
      const down = Math.round(Math.max(0, (e.sink - 0.18) / 0.82) * steps) / steps;
      const up = Math.round(e.turn / (Math.PI / 2));
      const roll = (phase > 4.5 ? -1 : 1) * down;
      const take = (light) => (px) => {
        const place = new THREE.Matrix4().makeRotationY((up * Math.PI) / 2).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(roll * 0.5, 0, down * 0.1)).setPosition(0, -0.34 * down, 0));
        return snapshot(shapeOf(type).geo, px, place, light, 1 - down * 0.7);
      };
      const y = swell(e.x, e.z, t) * (1 - down) + e.lift;
      list.push({
        z: e.z,
        draw: () => {
          this.paintDecal(ring, e.x, e.z, e.turn);
          const rest = e.turn - (up * Math.PI) / 2; // still turning
          g.save();
          g.translate(this.X(e.x), this.Y(e.z));
          g.rotate(-rest);
          g.translate(-this.X(e.x), -this.Y(e.z));
          g.globalAlpha = 0.42 * (1 - down * 0.5);
          this.put(this.picture(`${type} ${up} ${roll} shadow`, take(null)), e.x + e.lift * 0.8, e.z + e.lift * 0.4);
          g.globalAlpha = 1;
          this.put(this.picture(`${type} ${up} ${roll}`, take(paint)), e.x, e.z, y);
          g.restore();
        },
      });
    }
    stage.platforms.forEach((pad, i) => {
      const { x, z } = pad.position;
      const upright = new THREE.Matrix4();
      list.push({
        z,
        draw: () => {
          g.globalAlpha = 0.42;
          this.put(this.picture(`pad${i} shadow`, (px) => snapshot(pad.geometry, px, upright, null)), x, z);
          g.globalAlpha = 1;
          this.put(this.picture(`pad${i}`, (px) => snapshot(pad.geometry, px, upright, paint)), x, z);
        },
      });
    });
    const small = new THREE.Matrix4().makeScale(0.95, 0.95, 0.95);
    stage.misses?.forEach(({ x, z }) => list.push({ z, draw: () => this.put(this.picture('buoy', (px) => snapshot(white(stage.buoys.geometry), px, small, paint)), x, z, swell(x, z, t) + 0.04) }));
    list.sort((a, b) => a.z - b.z).forEach((e) => e.draw());
  }

  paintShots() {
    const { g, s, stage, paint } = this;
    const above = new THREE.Matrix4().makeTranslation(0, 1, 0); // out of the water, or it would be cut off
    const d = new THREE.Vector3();
    for (const f of stage.flying) {
      if (f.kind === 'sweep') this.paintDecal(f.mesh);
      if (f.kind !== 'missile' || f.t <= 0) continue;
      const { x, y, z } = f.mesh.position;
      // Its shadow runs along the water underneath.
      g.fillStyle = 'rgba(0,10,20,0.35)';
      g.beginPath();
      g.ellipse(this.X(x + y * 0.12), this.Y(z + y * 0.05), 0.42 * s, 0.24 * s, 0, 0, 7);
      g.fill();
      d.set(0, 1, 0).applyQuaternion(f.mesh.quaternion);
      const big = 1 + y * 0.035; // closer to us, so bigger
      g.save();
      g.translate(this.X(x), this.Y(z - y * LEAN));
      g.rotate(Math.atan2(d.z - d.y * LEAN, d.x));
      g.scale(big, big);
      g.translate(-this.X(0), -this.Y(0));
      this.put(this.picture(`missile ${f.big}`, (px) => snapshot(lying(f.big), px, above, paint)), 0, 0, -1);
      g.restore();
    }
  }

  // The water lights up around an explosion.
  paintFlash() {
    const { boomAt, glows } = this.stage;
    if (!boomAt) return;
    const { g, s } = this;
    const size = 17 * s;
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = Math.min(0.75, boomAt.power * 0.6);
    g.drawImage(tint(glows.mesh.material.map, '#ff8a2e'), this.X(boomAt.x) - size / 2, this.Y(boomAt.z) - size / 2, size, size);
    g.globalAlpha = 1;
  }

  // Fire, smoke and spray
  paintPuffs() {
    const { g, s, stage } = this;
    const { p, c, show, n, mat } = stage.puffs;
    const light = mat.uniforms.uLight.value.toArray();
    const puff = puffTexture();
    const step = (v) => Math.round(Math.min(1, v) * 12) / 12;
    for (const fire of [false, true]) {
      g.globalCompositeOperation = fire ? 'lighter' : 'source-over';
      for (let i = 0; i < n; i++) {
        const glow = show[i * 4 + 2];
        if (glow > 0.5 !== fire) continue;
        const size = show[i * 4] * s;
        const x = this.X(p[i * 3]);
        const y = this.Y(p[i * 3 + 2] - p[i * 3 + 1] * LEAN);
        const alpha = show[i * 4 + 1];
        if (alpha < 0.01 || x < -size || y < -size || x > this.w + size || y > this.h + size) continue;
        g.globalAlpha = Math.min(1, alpha);
        g.drawImage(tint(puff, css(...[0, 1, 2].map((k) => step(c[i * 4 + k] * (glow + (1 - glow) * light[k])))), 64), x - size / 2, y - size / 2, size, size);
      }
    }
  }
}

// Lying along the screen, so it can be turned to where it's going.
const missiles = {};
const lying = (big) => (missiles[big] ??= makeMissile(big).geometry.rotateZ(-Math.PI / 2));
const whites = new WeakMap();
function white(geometry) {
  if (!whites.has(geometry)) {
    const g = geometry.toNonIndexed();
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.9), 3));
    whites.set(geometry, g);
  }
  return whites.get(geometry);
}
