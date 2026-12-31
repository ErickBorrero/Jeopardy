import * as THREE from 'three';
import painted from '../../shared/painted.js';

export const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// Something drawn on a canvas, as a surface
export function drawn(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = painted(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
// A soft round glow
export const glowTexture = () =>
  drawn(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (let k = 0; k <= 10; k++) r.addColorStop(k / 10, `rgba(255,255,255,${((1 - k / 10) ** 3).toFixed(3)})`);
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  });
