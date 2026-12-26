// The prize wheel's sums: how big a slice is, how its name fits on it, and how the wheel turns.
import { twoLines, wide } from './letters.js';

export const WHEEL_PICTURES = ['/home/wheel-rim.webp', '/home/wheel-spin.webp', '/home/wheel-pointer.webp', '/home/mystery.webp'];

// The wheel is drawn with a radius of 440. The button in the middle covers the first 120, and the names stop at 300,
// where the pictures start.
export const RADIUS = 440;
const MIDDLE = 122;
const NAMES_END = 300;
const rad = (deg) => (deg * Math.PI) / 180;

// The slice that points to the right, for n games.
export function slicePath(n) {
  const [x, y] = [RADIUS * Math.cos(rad(180 / n)), RADIUS * Math.sin(rad(180 / n))].map((v) => v.toFixed(2));
  return `M0 0 L${x} -${y} A${RADIUS} ${RADIUS} 0 0 1 ${x} ${y} Z`;
}

// A name on its slice, on one line or two, whichever can be bigger. A slice gets narrower towards the middle, so a long
// name can't be as high as a short one.
export function nameOn(name, n) {
  const slope = Math.tan(rad(180 / n));
  const fit = (lines, high) => {
    const w = Math.max(...lines.map(wide));
    return { lines, size: Math.floor(Math.min(46, (NAMES_END - MIDDLE) / w, (NAMES_END * slope) / (w * slope + high)) * 10) / 10 };
  };
  const [one, two] = [fit([name], 0.45), fit(twoLines(name), 0.98)];
  return two.lines.length > 1 && two.size > one.size * 1.12 ? two : one;
}
// How big the picture at the edge of a slice can be.
export const pictureOn = (n) => Math.min(124, Math.floor(2 * 312 * Math.tan(rad(180 / n))));

// The little wheel on the drawer has the same colors.
export const slices = (games) =>
  `conic-gradient(${games.map((g, i) => `${g.color} ${((i * 360) / games.length).toFixed(1)}deg ${(((i + 1) * 360) / games.length).toFixed(1)}deg`).join(', ')})`;

// ---- Turning. Game k is at the pointer when the wheel has turned by -k slices.
export const SPIN_MS = 5400;
const ROUNDS = 5;
// How far along it is after this much of its time (both 0 to 1): off with a swing, and a long, slow end.
export const ease = (t) => 1 - (1 - t) ** 3.2;
// Where the wheel stops: a few rounds further, with game k at the pointer. off: how far from the middle of its slice, -0.5
// to 0.5 of a slice.
export function stopAt(from, k, n, off = 0) {
  const step = 360 / n;
  const rest = (((-(k + off) * step - from) % 360) + 360) % 360;
  return from + 360 * ROUNDS + rest;
}
// Which game is at the pointer.
export const atPointer = (angle, n) => ((Math.round(-angle / (360 / n)) % n) + n) % n;
// Any game, but not the one it stopped on last time.
export function pick(n, last, random = Math.random) {
  if (last === null) return Math.floor(random() * n);
  const k = Math.floor(random() * (n - 1));
  return k < last ? k : k + 1;
}
