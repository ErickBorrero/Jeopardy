// What the lantern's light looks like on the ground and in the air. Where it ends is up to the rules (grid.js): from the lit
// cells this works out how deep in the light every spot is, and the pictures fade with that, so there are no corners.
import * as THREE from 'three';
import { GH, GW } from './grid.js';

const FINE = 2; // spots for each cell, along each side
export const DEPTH_W = GW * FINE;
export const DEPTH_H = GH * FINE;
export const DEEPEST = 8; // cells. From there on it's all the same.

// Squared distance from every spot to the nearest one where on() is true (Felzenszwalb and Huttenlocher), rows and then columns.
const FAR = 1e9;
function nearest(w, h, on) {
  const f = new Float64Array(w * h).map((_, k) => (on(k) ? 0 : FAR));
  const most = Math.max(w, h);
  const [line, v, z] = [new Float64Array(most), new Int32Array(most), new Float64Array(most + 1)];
  const pass = (start, step, n) => {
    for (let i = 0; i < n; i++) line[i] = f[start + i * step];
    let k = 0;
    v[0] = 0;
    z[0] = -Infinity;
    z[1] = Infinity;
    for (let q = 1; q < n; q++) {
      let s;
      do s = (line[q] + q * q - line[v[k]] - v[k] * v[k]) / (2 * (q - v[k]));
      while (s <= z[k] && --k >= 0);
      v[++k] = q;
      z[k] = s;
      z[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < n; q++) {
      while (z[k + 1] < q) k++;
      f[start + q * step] = (q - v[k]) ** 2 + line[v[k]];
    }
  };
  for (let j = 0; j < h; j++) pass(j * w, 1, w);
  for (let i = 0; i < w; i++) pass(i, w, h);
  return f;
}
function soften(v, w, h, times) {
  for (let n = 0; n < times; n++)
    for (const [step, count, lines, next] of [[1, w, h, w], [w, h, w, 1]])
      for (let l = 0; l < lines; l++) {
        let was = v[l * next];
        for (let i = 0, k = l * next; i < count; i++, k += step) {
          const now = v[k];
          v[k] = (was + 2 * now + (i < count - 1 ? v[k + step] : now)) / 4;
          was = now;
        }
      }
  return v;
}

// How many cells it is to where the light ends: more than 0 in the light, less than 0 in the dark.
export function depthOf(grid) {
  const all = new Float32Array(DEPTH_W * DEPTH_H).fill(-DEEPEST);
  // Only around the light: far away it's simply dark, and a phone does this at every step of the lantern.
  let [x0, y0, x1, y1] = [GW, GH, -1, -1];
  grid.forEach((on, k) => {
    if (!on) return;
    const [i, j] = [k % GW, (k / GW) | 0];
    [x0, y0, x1, y1] = [Math.min(x0, i), Math.min(y0, j), Math.max(x1, i), Math.max(y1, j)];
  });
  if (x1 < 0) return all;
  [x0, y0] = [x0, y0].map((v) => Math.max(0, v - DEEPEST - 1));
  [x1, y1] = [Math.min(GW - 1, x1 + DEEPEST + 1), Math.min(GH - 1, y1 + DEEPEST + 1)];
  const [cw, ch] = [x1 - x0 + 1, y1 - y0 + 1];
  const cells = new Float32Array(cw * ch).map((_, k) => grid[(y0 + ((k / cw) | 0)) * GW + x0 + (k % cw)]);
  const own = Uint8Array.from(cells);
  soften(cells, cw, ch, 1); // without the staircase
  // A sliver of light that gets through somewhere is thinner than that. It can freeze a child, so it has to be seen.
  const sliver = (k) => own[k] && cells[k] <= 0.5;
  const cellOf = (i, j) => ((j / FINE) | 0) * cw + ((i / FINE) | 0);
  const cell = (i, j) => cells[Math.min(ch - 1, Math.max(0, j)) * cw + Math.min(cw - 1, Math.max(0, i))];
  const [w, h] = [cw * FINE, ch * FINE];
  const lit = new Uint8Array(w * h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const [x, y] = [(i + 0.5) / FINE - 0.5, (j + 0.5) / FINE - 0.5];
      const [a, b] = [Math.floor(x), Math.floor(y)];
      const [s, t] = [x - a, y - b];
      lit[j * w + i] = (cell(a, b) * (1 - s) + cell(a + 1, b) * s) * (1 - t) + (cell(a, b + 1) * (1 - s) + cell(a + 1, b + 1) * s) * t > 0.5 || sliver(cellOf(i, j)) ? 1 : 0;
    }
  const [toDark, toLight] = [nearest(w, h, (k) => !lit[k]), nearest(w, h, (k) => lit[k])];
  const depth = new Float32Array(w * h);
  for (let k = 0; k < depth.length; k++) depth[k] = Math.max(-DEEPEST, Math.min(DEEPEST, (lit[k] ? Math.sqrt(toDark[k]) - 0.5 : 0.5 - Math.sqrt(toLight[k])) / FINE));
  soften(depth, w, h, 2);
  for (let k = 0; k < depth.length; k++) if (depth[k] < 0.25 && own[cellOf(k % w, (k / w) | 0)]) depth[k] = 0.25;
  for (let j = 0; j < h; j++) all.set(depth.subarray(j * w, (j + 1) * w), (y0 * FINE + j) * DEPTH_W + x0 * FINE);
  return all;
}
export function depthMap(grid) {
  const t = new THREE.DataTexture(Uint8Array.from(depthOf(grid), (d) => Math.round((d / DEEPEST) * 127 + 128)), DEPTH_W, DEPTH_H, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

// Soft noise that never repeats where anyone can see it
export const NOISE = `
  float dots(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(dots(i), dots(i + vec2(1.0, 0.0)), f.x), mix(dots(i + vec2(0.0, 1.0)), dots(i + 1.0), f.x), f.y); }`;
