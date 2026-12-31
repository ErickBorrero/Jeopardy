// The Seeker's lantern: six sides, built after a picture of it. Every side wears the middle side of the picture. Its flame is at 0.
// All numbers are pixels of that picture at 900 x 1200 (public/night/lantern-sheet.webp is a piece of it, by art/night-figures.py).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const S = 1500; // pixels in a meter
const [MID, FLAME] = [450, 770];
const [X0, Y0, X1, Y1] = [250, 60, 650, 1140];
export const RING = (FLAME - 90) / S; // how far the top of its ring is above the flame

// [height, how far out the corners are]. A new list starts a new piece.
const PIECES = [
  [[228, 2], [228, 22], [286, 22]],
  [[285, 24], [368, 127], [374, 98]],
  [[372, 98], [432, 98]],
  [[432, 100], [488, 188], [510, 188], [513, 140]],
  [[512, 152], [862, 194], [968, 146]],
  [[962, 120], [990, 170], [1056, 170]],
  [[1048, 180], [1056, 188], [1104, 188], [1128, 150], [1128, 2]],
  [[902, 2], [902, 66], [944, 66], [964, 66]],
  [[850, 2], [850, 34], [902, 34]],
];

export function lanternShape() {
  const [p, t] = [[], []];
  const put = (x, y, z, px) => {
    p.push(x / S, (FLAME - y) / S, z / S);
    t.push((MID + px - X0) / (X1 - X0), 1 - (y - Y0) / (Y1 - Y0));
  };
  for (const rows of PIECES)
    for (let i = 1; i < rows.length; i++)
      for (let k = 0; k < 6; k++) {
        const corner = (n, [y, r]) => {
          const a = ((k + n) * Math.PI) / 3 + Math.PI / 6;
          return () => put(Math.sin(a) * r, y, Math.cos(a) * r, (n - 0.5) * r);
        };
        const [a, b, c, d] = [corner(0, rows[i - 1]), corner(1, rows[i - 1]), corner(0, rows[i]), corner(1, rows[i])];
        [a, c, b, b, c, d].forEach((f) => f());
      }
  const iron = new THREE.BufferGeometry();
  iron.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  iron.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
  const ring = new THREE.TorusGeometry(86 / S, 9 / S, 4, 8).toNonIndexed().translate(0, (FLAME - 170) / S, 0);
  ring.deleteAttribute('normal');
  // It's thin, so any spot of rust will do.
  ring.attributes.uv.array.forEach((v, i, all) => (all[i] = i % 2 ? 1 - (1000 + v * 40 - Y0) / (Y1 - Y0) : (400 + ((v * 8) % 1) * 100 - X0) / (X1 - X0)));
  const all = mergeGeometries([iron, ring]);
  all.computeVertexNormals();
  return all;
}
export const glassShape = () => new THREE.CylinderGeometry(146 / S, 186 / S, 330 / S, 6, 1, true).translate(0, (FLAME - 690) / S, 0);
