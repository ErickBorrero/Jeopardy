// Loose things: chairs, plants, traffic cones… Every place has a list of them (THINGS in house.js, museum.js…). In
// Wallflowers they stand still. In Prop Hunt they move somewhere else every round, and hiders turn into them.
//
// Each one here is a function that draws it, standing in the middle of its own bit of floor and facing +z. f.box, f.cyl
// and the others are the ones from map.js. Some need a color first: plant('#d9694a') draws a plant in a red pot. What
// only fits in one place, like a snowman, is in that place's own file.
import { SMALL, builder } from './map.js';
import { boxAround, isRound, shifted } from './parts.js';

const BUSH = { tex: 'bush', color: '#ffffff' };
const WICKER = { tex: 'wicker', color: '#ffffff' };
const CREAM = '#fff6e0';
const INK = '#2b2b2f';
const STEEL = '#c9ced1';
const GOLD = '#c9a227';
const PLASTER = '#f8f4ea'; // the same as a blank Bud
const unseen = { solid: false };
const sides = [-1, 1];

// ---------------------------------------------------------------- around the house

export const plant = (pot, big = 1) => (f) => {
  f.cyl(0, 0, 0, 0.2 * big, 0.42 * big, pot, { r2: 0.27 * big });
  f.ball(0, 0.82 * big, 0, 0.42 * big, BUSH, unseen);
  f.ball(0.16 * big, 1.2 * big, -0.08, 0.3 * big, BUSH, unseen);
};
export const chair = (look) => (f) => {
  f.box(0, 0.4, 0, 0.5, 0.07, 0.5, look);
  f.box(0, 0.47, -0.22, 0.5, 0.6, 0.06, look);
  sides.forEach((a) => sides.forEach((b) => f.box(a * 0.21, 0, b * 0.21, 0.06, 0.4, 0.06, look, unseen)));
};
export const stool = (color) => (f) => f.cyl(0, 0, 0, 0.2, 0.55, color, { r2: 0.17 });
export const armchair = (color, arms) => (f) => {
  f.box(0, 0, 0, 1, 0.42, 0.9, color);
  f.box(0, 0.42, -0.36, 1, 0.62, 0.2, color);
  sides.forEach((a) => f.box(a * 0.42, 0.42, 0.06, 0.18, 0.2, 0.75, arms));
};
// pillows: [how far from the middle, look]
export const sofa = (w, color, arms, pillows) => (f) => {
  f.box(0, 0, 0, w, 0.42, 0.95, color);
  f.box(0, 0.42, -0.36, w, 0.5, 0.24, color);
  sides.forEach((a) => f.box(a * (w / 2 - 0.12), 0.42, 0.05, 0.24, 0.2, 0.85, arms));
  pillows.forEach(([a, p]) => f.box(a, 0.44, -0.14, 0.42, 0.38, 0.15, p, unseen));
};
export const table = (w, d, h, look) => (f) => {
  f.box(0, h - 0.07, 0, w, 0.07, d, look);
  sides.forEach((a) => sides.forEach((b) => f.box(a * (w / 2 - 0.08), 0, b * (d / 2 - 0.08), 0.09, h - 0.07, 0.09, look)));
};
export const coffeeTable = (look, book) => (f) => {
  table(1.3, 0.75, 0.42, look)(f);
  f.box(-0.2, 0.42, 0, 0.34, 0.05, 0.26, book, unseen);
};
export const lamp = (shade) => (f) => {
  f.cyl(0, 0, 0, 0.17, 0.04, '#5b4636', unseen);
  f.cyl(0, 0.04, 0, 0.025, 1.4, '#5b4636');
  f.cyl(0, 1.4, 0, 0.27, 0.34, shade, { r2: 0.17, solid: false });
};
export const cabinet = (w, h, d, look, knob = '#4a4a4a', doorsN = Math.round(w / 0.6)) => (f) => {
  f.box(0, 0, 0, w, h, d, look);
  const dw = w / doorsN;
  for (let i = 0; i < doorsN; i++) {
    const cx = -w / 2 + dw * (i + 0.5);
    f.box(cx, 0.1, d / 2, dw - 0.06, h - 0.16, 0.03, look, unseen);
    f.box(cx + (i % 2 ? -1 : 1) * (dw / 2 - 0.1), h * 0.55, d / 2 + 0.02, 0.04, 0.12, 0.04, knob, unseen);
  }
};
export const nightstand = (look, base) => (f) => {
  cabinet(0.5, 0.5, 0.5, look, '#ffd873', 1)(f);
  f.cyl(0, 0.5, 0, 0.09, 0.2, base, unseen);
  f.cyl(0, 0.68, 0, 0.17, 0.2, CREAM, { r2: 0.11, solid: false });
};
export const fridge = (color, seam) => (f) => {
  f.box(0, 0, 0, 0.9, 1.85, 0.75, color);
  f.box(0, 1.2, 0.38, 0.86, 0.02, 0.02, seam, unseen);
  f.box(0.33, 0.75, 0.4, 0.05, 0.36, 0.05, '#f6efe0', unseen);
  f.box(0.33, 1.32, 0.4, 0.05, 0.3, 0.05, '#f6efe0', unseen);
};
export const toilet = (f) => {
  f.box(0, 0, -0.2, 0.46, 0.85, 0.2, '#ffffff');
  f.box(0, 0, 0.12, 0.38, 0.4, 0.5, '#ffffff');
  f.box(0, 0.4, 0.12, 0.42, 0.05, 0.54, '#f0b7c3', unseen);
};
export const books = (f) => [[0, 0, GOLD], [-0.05, 0.05, '#8c2f39'], [0.02, -0.02, '#2f4b7c'], [-0.02, 0.03, '#2f6b45']].forEach(([x, z, c], i) => f.box(x, i * 0.12, z, 0.5, 0.12, 0.38, '#f3ead7', { sides: { 0: c, 1: c, 2: c, 5: c } }));
export const crate = (fruit) => (f) => {
  f.box(0, 0, 0, 0.7, 0.42, 0.72, { tex: 'crate', color: '#ffffff', fit: true });
  [[-0.17, 0.1], [0.08, -0.14], [0.2, 0.17]].forEach(([x, z]) => f.ball(x, 0.43, z, 0.13, fruit, unseen));
};
export const laundry = (f) => {
  f.cyl(0, 0, 0, 0.27, 0.62, WICKER, { r2: 0.32 });
  f.ball(0, 0.64, 0, 0.24, '#f0b7c3', { squash: 0.6, solid: false });
};
export const basket = (f) => f.cyl(0, 0, 0, 0.28, 0.4, WICKER, { r2: 0.34 });
export const pillows = (f) => [[0, 0, '#ffd23f'], [0.05, -0.05, '#7bc8a4'], [0, 0.05, '#f7a6b7']].forEach(([x, z, c], i) => f.box(x, i * 0.24, z, 0.8, 0.24, 0.8, c));
export const cushions = (f) => {
  f.box(0, 0, 0, 0.75, 0.22, 0.75, '#d9694a');
  f.box(-0.02, 0.22, 0.02, 0.72, 0.22, 0.72, '#7bc8a4');
};
export const chest = (color) => (f) => f.box(0, 0, 0, 1.3, 0.5, 0.6, { tex: 'crate', color, fit: [2, 1] });
export const longBox = (w, h, d, color) => (f) => f.box(0, 0, 0, w, h, d, color);
export const suitcase = (color, strap) => (f) => {
  sides.forEach((a) => f.box(a * 0.2, 0, 0, 0.07, 0.05, 0.2, INK, unseen));
  f.box(0, 0.05, 0, 0.56, 0.66, 0.24, color);
  [0.18, 0.5].forEach((y) => f.box(0, y, 0, 0.57, 0.05, 0.25, strap, unseen));
  sides.forEach((a) => f.box(a * 0.1, 0.71, 0, 0.02, 0.17, 0.02, STEEL, unseen));
  f.box(0, 0.88, 0, 0.24, 0.035, 0.035, INK, unseen);
};
export const cardboardBox = (f) => {
  f.box(0, 0, 0, 0.62, 0.46, 0.5, '#c99c6b');
  f.box(0, 0, 0, 0.09, 0.464, 0.504, '#e9d5b2', unseen);
  f.box(0.19, 0.24, 0.251, 0.14, 0.1, 0.006, CREAM, unseen);
};
export const trashCan = (color, lid) => (f) => {
  f.cyl(0, 0, 0, 0.18, 0.54, color, { r2: 0.23 });
  f.cyl(0, 0.54, 0, 0.245, 0.05, lid);
  f.ball(0, 0.59, 0, 0.2, lid, { squash: 0.4, solid: false });
  f.box(0, 0.65, 0, 0.13, 0.05, 0.04, STEEL, unseen);
};
export const present = (color, ribbon) => (f) => {
  f.box(0, 0, 0, 0.5, 0.42, 0.5, color);
  f.box(0, 0, 0, 0.506, 0.426, 0.09, ribbon, unseen);
  f.box(0, 0, 0, 0.09, 0.426, 0.506, ribbon, unseen);
  sides.forEach((a) => f.ball(a * 0.085, 0.47, 0, 0.09, ribbon, { squash: 0.6, solid: false }));
  f.ball(0, 0.46, 0, 0.045, ribbon, unseen);
};
export const cake = (f) => {
  f.cyl(0, 0, 0, 0.29, 0.03, '#ffffff', { solid: false });
  f.cyl(0, 0.03, 0, 0.24, 0.2, '#ff9fb8');
  f.cyl(0, 0.19, 0, 0.247, 0.05, CREAM, unseen);
  f.cyl(0, 0.23, 0, 0.16, 0.16, '#7a4a2e');
  f.cyl(0, 0.37, 0, 0.167, 0.04, CREAM, unseen);
  [[0, 0.09, '#6aa6c9'], [0.08, -0.05, '#ffd23f'], [-0.08, -0.05, '#7bc8a4']].forEach(([x, z, c]) => {
    f.cyl(x, 0.41, z, 0.014, 0.13, c, unseen);
    f.ball(x, 0.56, z, 0.02, '#ffb02e', { squash: 1.6, solid: false });
  });
};
export const trafficCone = (f) => {
  f.box(0, 0, 0, 0.44, 0.045, 0.44, INK, unseen);
  f.cyl(0, 0.045, 0, 0.17, 0.56, '#ff7420', { r2: 0.028 });
  f.cyl(0, 0.2, 0, 0.137, 0.12, '#ffffff', { r2: 0.107, solid: false });
  f.cyl(0, 0.4, 0, 0.086, 0.07, '#ffffff', { r2: 0.068, solid: false });
};

// ---------------------------------------------------------------- toys

// n: which shape is on it (block1 to block4 in textures.js)
export const block = (size, n, color) => (f) => f.box(0, 0, 0, size, size, size, { tex: `block${n}`, color, fit: true });
export const pencil = (color, r = 0.14, h = 1.5, tip = 0.28) => (f) => {
  f.cyl(0, 0, 0, r, h, color, { sides: 6 });
  f.cyl(0, h, 0, r, tip, '#f3d9b1', { r2: 0.03, solid: false, sides: 6 });
};
export const drum = (color) => (f) => {
  f.cyl(0, 0, 0, 0.36, 0.5, color);
  f.cyl(0, 0.5, 0, 0.38, 0.05, CREAM, unseen);
};
export const roundBall = (r, look) => (f) => f.ball(0, r, 0, r, look);
export const duck = (f) => {
  f.ball(0, 0.2, 0, 0.25, '#ffd23f', { squash: 0.8 });
  f.ball(0, 0.27, -0.21, 0.08, '#ffd23f', unseen);
  f.ball(0, 0.47, 0.1, 0.15, '#ffd23f');
  f.ball(0, 0.45, 0.25, 0.07, '#ff8c1a', { squash: 0.5, solid: false });
  sides.forEach((a) => f.ball(a * 0.07, 0.52, 0.22, 0.022, INK, unseen));
};
export const teddy = (fur, light) => (f) => {
  f.ball(0, 0.22, 0, 0.2, fur, { squash: 1.1 });
  f.ball(0, 0.22, 0.08, 0.14, light, { squash: 1.1, solid: false });
  f.ball(0, 0.53, 0, 0.17, fur);
  sides.forEach((a) => {
    f.ball(a * 0.13, 0.67, 0, 0.06, fur, unseen);
    f.ball(a * 0.21, 0.28, 0.05, 0.075, fur, { squash: 1.5, solid: false });
    f.ball(a * 0.13, 0.085, 0.17, 0.085, fur, unseen);
    f.ball(a * 0.065, 0.57, 0.15, 0.018, INK, unseen);
  });
  f.ball(0, 0.49, 0.13, 0.075, light, { squash: 0.8, solid: false });
  f.ball(0, 0.515, 0.2, 0.022, INK, unseen);
};
export const gumballs = (color) => (f) => {
  f.cyl(0, 0, 0, 0.18, 0.07, color, { r2: 0.14 });
  f.cyl(0, 0.07, 0, 0.06, 0.42, STEEL, unseen);
  f.cyl(0, 0.49, 0, 0.14, 0.22, color, { r2: 0.17 });
  f.box(0, 0.54, 0.15, 0.09, 0.09, 0.04, STEEL, unseen);
  f.ball(0, 0.9, 0, 0.22, { tex: 'balls', color: '#ffffff', fit: true });
  f.cyl(0, 1.09, 0, 0.12, 0.05, color, { r2: 0.08, solid: false });
};

// ---------------------------------------------------------------- in the museum

export const plinth = (size = 0.62, h = 0.5, color = PLASTER) => (f) => {
  f.box(0, 0, 0, size, h, size, color);
  f.box(0, h, 0, size + 0.08, 0.05, size + 0.08, color);
};
// A Bud that stands still forever, as slim as a hider. s: its size, 1 is a seeker's.
const figure = (f, y, color, s) => {
  f.ball(0, y + 0.36 * s, 0, 0.1275 * s, color, { squash: 2.05 });
  f.ball(0, y + 0.545 * s, 0, 0.108 * s, color, { squash: 2.38 });
  sides.forEach((k) => {
    f.ball(k * 0.142 * s, y + 0.42 * s, 0, 0.043 * s, color, { squash: 4.2, solid: false });
    f.ball(k * 0.06 * s, y + 0.066 * s, 0, 0.06 * s, color, { squash: 1.1, solid: false });
    f.ball(k * 0.04 * s, y + 0.87 * s, 0, 0.038 * s, color, { squash: 2.4, solid: false });
  });
};
// The size and shape of a real hider, or a Wallflower posing next to it would stand out.
export const statue = (color = PLASTER, stand = [], s = SMALL) => (f) => {
  plinth(...stand)(f);
  figure(f, (stand[1] ?? 0.5) + 0.05, color, s);
};
export const softToy = (color, s = 0.95) => (f) => figure(f, 0, color, s);
export const twist = (f) => {
  plinth()(f);
  for (let i = 0; i < 7; i++) f.ball(Math.cos(i * 1.1) * 0.09, 0.67 + i * 0.16, Math.sin(i * 1.1) * 0.09, 0.17 - i * 0.012, PLASTER, { solid: i < 4 });
};
export const arch = (f) => {
  plinth(0.7)(f);
  sides.forEach((a) => f.box(a * 0.2, 0.55, 0, 0.14, 0.62, 0.2, PLASTER));
  f.box(0, 1.17, 0, 0.56, 0.16, 0.22, PLASTER);
  f.ball(0, 1.47, 0, 0.13, PLASTER, unseen);
};
export const shapes = (f) => {
  plinth()(f);
  f.box(0, 0.55, 0, 0.44, 0.28, 0.44, PLASTER);
  f.cyl(0, 0.83, 0, 0.2, 0.3, PLASTER, { r2: 0.12 });
  f.ball(0, 1.3, 0, 0.19, PLASTER);
};
export const bench = (w, d, color) => (f) => {
  f.box(0, 0.3, 0, w, 0.14, d, color);
  sides.forEach((s) => f.box(s * (w / 2 - 0.15), 0, 0, 0.12, 0.3, d - 0.1, '#4a4f5a', unseen));
};
export const cube = (size, look) => (f) => f.box(0, 0, 0, size, size, size, look);
export const pillar = (r, h, look) => (f) => f.cyl(0, 0, 0, r, h, look);
export const partyHat = (color) => (f) => {
  f.cyl(0, 0, 0, 0.32, 0.9, color, { r2: 0.02, solid: false });
  f.bump(0, 0, 0, 0.4, 0.5, 0.4);
  f.ball(0, 1.02, 0, 0.16, color, unseen);
};
export const giftBox = (color) => (f) => {
  f.box(0, 0, 0, 0.55, 0.5, 0.55, color);
  f.box(0, 0, 0, 0.57, 0.51, 0.1, CREAM, unseen);
};
export const easel = (tex, wood) => (f) => {
  f.box(0, 0.45, 0, 0.9, 0.95, 0.06, { tex, fit: true }, { sides: { [f.back]: '#e9ddc7' } });
  sides.forEach((a) => f.box(a * 0.36, 0, 0, 0.06, 1.6, 0.05, wood, unseen));
  f.box(0, 0, -0.35, 0.06, 1.3, 0.05, wood, unseen);
  f.box(0, 0.4, 0.04, 0.98, 0.05, 0.14, wood, unseen);
};
export const paintPot = (color) => (f) => f.cyl(0, 0, 0, 0.2, 0.42, color);
export const flowerVase = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.9, GOLD, { r2: 0.12 });
  f.ball(0, 1.15, 0, 0.26, '#8c2434', unseen);
};
export const jar = (s = 1) => (f) => {
  f.cyl(0, 0, 0, 0.14 * s, 0.42 * s, { tex: 'pot', color: '#ffffff', fit: true }, { r2: 0.3 * s });
  f.cyl(0, 0.42 * s, 0, 0.3 * s, 0.3 * s, { tex: 'pot', color: '#ffffff', fit: true }, { r2: 0.13 * s });
  f.cyl(0, 0.72 * s, 0, 0.13 * s, 0.14 * s, '#c4623f', { r2: 0.18 * s, solid: false });
};
export const planet = (r, look, y = 0.5) => (f) => {
  f.cyl(0, 0, 0, 0.24, y, '#3b4a86', { r2: 0.14 });
  f.ball(0, y + r * 0.95, 0, r, look);
};
export const rock = (r) => (f) => f.ball(0, r * 0.6, 0, r, '#b9bcc9', { squash: 0.75 });
export const toyRocket = (f) => {
  f.cyl(0, 0, 0, 0.12, 0.2, '#5d6b7a', { r2: 0.17, solid: false });
  f.cyl(0, 0.2, 0, 0.21, 0.72, CREAM, { r2: 0.19 });
  f.cyl(0, 0.92, 0, 0.19, 0.34, '#e4573d', { r2: 0.012, solid: false });
  [[0.26, 0], [-0.26, 0], [0, 0.26], [0, -0.26]].forEach(([a, b]) => f.box(a, 0, b, a ? 0.17 : 0.045, 0.4, a ? 0.045 : 0.17, '#e4573d', unseen));
  f.ball(0, 0.68, 0.165, 0.075, '#6aa6c9', unseen);
};
export const extinguisher = (f) => {
  f.cyl(0, 0, 0, 0.115, 0.44, '#d8402f');
  f.ball(0, 0.44, 0, 0.113, '#d8402f', { squash: 0.6, solid: false });
  f.cyl(0, 0.16, 0, 0.118, 0.13, CREAM, unseen);
  f.cyl(0, 0.49, 0, 0.035, 0.08, INK, unseen);
  f.box(0, 0.57, 0.04, 0.045, 0.03, 0.17, INK, unseen);
  f.box(0.125, 0.16, 0, 0.03, 0.36, 0.03, INK, unseen);
};
export const sign = (color) => (f) => {
  f.cyl(0, 0, 0, 0.18, 0.04, INK, unseen);
  f.cyl(0, 0.04, 0, 0.022, 0.9, STEEL);
  f.box(0, 0.86, 0, 0.42, 0.32, 0.04, color);
  f.box(0, 0.9, 0, 0.36, 0.24, 0.046, CREAM, unseen);
  f.box(0, 0.99, 0, 0.05, 0.12, 0.052, INK, unseen);
  f.box(0, 0.94, 0, 0.05, 0.035, 0.052, INK, unseen);
};
export const ropePost = (f) => {
  f.cyl(0, 0, 0, 0.16, 0.035, GOLD, unseen);
  f.cyl(0, 0.035, 0, 0.035, 0.78, GOLD);
  f.cyl(0, 0.7, 0, 0.052, 0.05, '#b8321f', unseen);
  f.ball(0, 0.86, 0, 0.065, GOLD, unseen);
};
export const woodenBox = (size, h) => (f) => f.box(0, 0, 0, size, h, size, { tex: 'crate', color: '#e8cfa6', fit: true });

// ---------------------------------------------------------------- in more than one of the newer places

const RINGS = { tex: 'treerings', color: '#ffffff', fit: true };
const BARK = '#7a5230';

export const barrel = (wood, hoop = '#4a4f5a', r = 0.28, h = 0.74) => (f) => {
  f.cyl(0, 0, 0, r * 0.84, h / 2, wood, { r2: r });
  f.cyl(0, h / 2, 0, r, h / 2, wood, { r2: r * 0.84 });
  [0.1, 0.8].forEach((t) => f.cyl(0, h * t, 0, r * 0.95, h * 0.09, hoop, unseen));
};
export const sack = (color, tie = GOLD) => (f) => {
  f.ball(0, 0.27, 0, 0.3, color, { squash: 0.92 });
  f.cyl(0, 0.5, 0, 0.1, 0.07, tie, unseen);
  f.cyl(0, 0.56, 0, 0.08, 0.13, color, { r2: 0.17, solid: false });
};
export const logPile = (f) => {
  [[-0.24, 0.12], [0, 0.12], [0.24, 0.12], [-0.12, 0.33], [0.12, 0.33], [0, 0.54]].forEach(([x, y]) => f.log(x, y, 0, 0.12, 0.72, 'z', BARK, { cap: RINGS, sides: 12, solid: false }));
  f.bump(0, 0, 0, 0.7, 0.24, 0.72);
  f.bump(0, 0.24, 0, 0.42, 0.34, 0.72);
};
export const stump = (f) => {
  f.cyl(0, 0, 0, 0.29, 0.44, BARK, { r2: 0.24, cap: RINGS });
  f.box(0.2, 0, 0.1, 0.2, 0.12, 0.12, BARK, unseen);
  f.box(-0.12, 0, 0.2, 0.12, 0.1, 0.2, BARK, unseen);
};
export const lantern = (metal, light = '#ffd873') => (f) => {
  f.box(0, 0, 0, 0.27, 0.06, 0.27, metal);
  f.box(0, 0.06, 0, 0.2, 0.3, 0.2, { tex: 'plain', color: light, glow: true });
  sides.forEach((a) => sides.forEach((b) => f.box(a * 0.1, 0.06, b * 0.1, 0.03, 0.3, 0.03, metal, unseen)));
  f.cyl(0, 0.36, 0, 0.16, 0.13, metal, { r2: 0.04, sides: 4, solid: false });
  f.ball(0, 0.53, 0, 0.045, metal, unseen);
};
export const penguin = (s = 1, scarf = null) => (f) => {
  const [black, white, orange] = ['#2c3a55', '#fdfdfb', '#ff9a2e'];
  f.ball(0, 0.32 * s, 0, 0.22 * s, black, { squash: 1.4 });
  f.ball(0, 0.3 * s, 0.05 * s, 0.185 * s, white, { squash: 1.4, solid: false });
  f.ball(0, 0.69 * s, 0, 0.15 * s, black);
  f.ball(0, 0.66 * s, 0.045 * s, 0.115 * s, white, unseen);
  f.cyl(0, 0.6 * s, 0.19 * s, 0.04 * s, 0.1 * s, orange, { r2: 0.008, tilt: [0, Math.PI / 2], solid: false });
  sides.forEach((a) => {
    f.ball(a * 0.055 * s, 0.72 * s, 0.13 * s, 0.022 * s, INK, unseen);
    f.ball(a * 0.23 * s, 0.38 * s, 0, 0.055 * s, black, { squash: 2.8, solid: false });
    f.ball(a * 0.09 * s, 0.03 * s, 0.13 * s, 0.075 * s, orange, { squash: 0.4, solid: false });
  });
  if (!scarf) return;
  f.cyl(0, 0.53 * s, 0, 0.16 * s, 0.07 * s, scarf, unseen);
  f.box(0.09 * s, 0.34 * s, 0.2 * s, 0.07 * s, 0.22 * s, 0.03, scarf, unseen);
};

export const cactus = (pot) => (f) => {
  const green = '#3f9a5f';
  f.cyl(0, 0, 0, 0.17, 0.3, pot, { r2: 0.23 });
  f.cyl(0, 0.26, 0, 0.13, 0.66, green);
  f.ball(0, 0.92, 0, 0.13, green, unseen);
  [[1, 0.5, 0.24], [-1, 0.62, 0.18]].forEach(([a, y, h]) => {
    f.log(a * 0.18, y, 0, 0.065, 0.2, 'x', green, unseen);
    f.ball(a * 0.27, y, 0, 0.066, green, unseen);
    f.cyl(a * 0.27, y, 0, 0.065, h, green, unseen);
    f.ball(a * 0.27, y + h, 0, 0.065, green, unseen);
  });
  f.ball(0.03, 1.06, 0.03, 0.06, '#ff6f91', unseen);
};
export const officeChair = (color) => (f) => {
  [0, 1].forEach((k) => f.box(0, 0.04, 0, k ? 0.5 : 0.07, 0.05, k ? 0.07 : 0.5, INK, unseen));
  [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([x, z]) => f.ball(x * 0.23, 0.045, z * 0.23, 0.045, INK, unseen));
  f.cyl(0, 0.08, 0, 0.035, 0.32, STEEL, unseen);
  f.box(0, 0.4, 0, 0.5, 0.1, 0.48, color);
  f.box(0, 0.58, -0.23, 0.46, 0.46, 0.08, color);
  f.box(0, 0.46, -0.24, 0.06, 0.2, 0.04, INK, unseen);
  f.bump(0, 0, 0, 0.42, 0.4, 0.42);
};
export const mop = (bucket) => (f) => {
  f.cyl(0, 0.04, 0, 0.19, 0.34, bucket, { r2: 0.24 });
  f.cyl(0, 0.33, 0, 0.215, 0.03, '#7fb8d6', unseen);
  f.box(0, 0.38, -0.12, 0.36, 0.1, 0.16, INK, unseen);
  [[0.14, 0.14], [-0.14, 0.14], [0.14, -0.14], [-0.14, -0.14]].forEach(([x, z]) => f.ball(x, 0.04, z, 0.04, INK, unseen));
  f.cyl(0.03, 0.3, 0.06, 0.018, 1.0, '#d9a86a', { ...unseen, tilt: [2, -0.12], sides: 8 });
  f.ball(-0.03, 0.4, 0.06, 0.12, CREAM, { ...unseen, squash: 0.8 });
};
export const oilDrum = (color, band = CREAM) => (f) => {
  f.cyl(0, 0, 0, 0.28, 0.8, color);
  [0.02, 0.28, 0.5, 0.75].forEach((y) => f.cyl(0, y, 0, 0.292, 0.03, color, unseen));
  f.cyl(0, 0.34, 0, 0.284, 0.13, band, unseen);
  f.cyl(0.12, 0.8, 0.08, 0.05, 0.02, INK, unseen);
};
export const tires = (n = 2) => (f) => {
  for (let i = 0; i < n; i++) f.cyl(i % 2 ? 0.03 : -0.02, i * 0.21, i % 2 ? -0.02 : 0.02, 0.34, 0.2, '#33363f', { cap: { tex: 'tire', color: '#ffffff', fit: true } });
};
export const toolbox = (color) => (f) => {
  f.box(0, 0, 0, 0.62, 0.26, 0.3, color);
  f.roof(0, 0.26, 0, 0.62, 0.12, 0.3, 'x', color, unseen);
  [-0.2, 0.2].forEach((x) => f.box(x, 0.2, 0.152, 0.07, 0.1, 0.02, GOLD, unseen));
  sides.forEach((a) => f.box(a * 0.16, 0.34, 0, 0.03, 0.1, 0.03, INK, unseen));
  f.box(0, 0.43, 0, 0.36, 0.035, 0.05, INK, unseen);
};
export const trophy = (metal = GOLD) => (f) => {
  f.box(0, 0, 0, 0.32, 0.14, 0.32, '#5a3a24');
  f.box(0, 0.04, 0.162, 0.18, 0.06, 0.006, metal, unseen);
  f.cyl(0, 0.14, 0, 0.1, 0.05, metal, { ...unseen, r2: 0.05 });
  f.cyl(0, 0.18, 0, 0.035, 0.14, metal, unseen);
  f.cyl(0, 0.3, 0, 0.09, 0.3, metal, { r2: 0.19 });
  f.cyl(0, 0.6, 0, 0.2, 0.03, metal, unseen);
  sides.forEach((a) => {
    f.box(a * 0.22, 0.54, 0, 0.12, 0.035, 0.035, metal, unseen);
    f.box(a * 0.265, 0.38, 0, 0.035, 0.18, 0.035, metal, unseen);
    f.box(a * 0.2, 0.36, 0, 0.13, 0.035, 0.035, metal, unseen);
  });
};
export const fan = (color) => (f) => {
  f.cyl(0, 0, 0, 0.2, 0.05, color);
  f.cyl(0, 0.05, 0, 0.025, 0.85, STEEL);
  f.log(0, 1.05, -0.07, 0.07, 0.16, 'z', color, unseen);
  f.log(0, 1.05, 0.05, 0.27, 0.07, 'z', color, { cap: { tex: 'fan', color: '#ffffff', fit: true }, solid: false });
  f.bump(0, 0.8, 0, 0.44, 0.5, 0.16);
};
export const radio = (color) => (f) => {
  f.box(0, 0, 0, 0.72, 0.36, 0.22, color);
  sides.forEach((a) => {
    f.log(a * 0.22, 0.15, 0.11, 0.115, 0.03, 'z', INK, unseen);
    f.log(a * 0.22, 0.15, 0.125, 0.06, 0.02, 'z', STEEL, unseen);
    f.box(a * 0.3, 0.36, 0, 0.03, 0.12, 0.03, INK, unseen);
  });
  f.box(0, 0.23, 0.112, 0.2, 0.09, 0.01, '#f2e6c4', unseen);
  f.box(0, 0.47, 0, 0.63, 0.035, 0.04, INK, unseen);
};
export const wheelbarrow = (color, load) => (f) => {
  f.log(0, 0.15, 0.36, 0.15, 0.09, 'x', INK, { ...unseen, cap: { tex: 'plain', color: STEEL } });
  f.box(0, 0.26, 0, 0.5, 0.26, 0.62, color, unseen);
  f.box(0, 0.46, 0, 0.44, 0.08, 0.56, load, unseen);
  f.ball(0, 0.5, 0.02, 0.21, load, { ...unseen, squash: 0.6 });
  sides.forEach((a) => {
    f.box(a * 0.19, 0, -0.22, 0.05, 0.28, 0.05, INK, unseen);
    f.box(a * 0.21, 0.3, -0.42, 0.05, 0.05, 0.5, '#8a5a33', unseen);
  });
  f.bump(0, 0, 0.03, 0.46, 0.54, 0.8);
};
export const guitar = (body) => (f) => {
  sides.forEach((a) => f.box(a * 0.13, 0, -0.06, 0.04, 0.34, 0.2, INK, unseen));
  f.log(0, 0.28, 0, 0.23, 0.12, 'z', body);
  f.log(0, 0.56, 0, 0.17, 0.12, 'z', body);
  f.log(0, 0.42, 0.055, 0.075, 0.02, 'z', INK, unseen);
  f.box(0, 0.26, 0.065, 0.16, 0.04, 0.02, '#4a2c1c', unseen);
  f.box(0, 0.6, 0.035, 0.065, 0.62, 0.045, '#4a2c1c');
  f.box(0, 1.2, 0.03, 0.12, 0.16, 0.045, body, unseen);
  sides.forEach((a) => [1.23, 1.3].forEach((y) => f.ball(a * 0.075, y, 0.03, 0.02, CREAM, unseen)));
};
export const wetFloor = (f) => {
  const yellow = '#ffd23f';
  sides.forEach((a) => f.box(0, 0, a * 0.12, 0.4, 0.72, 0.035, yellow, { ...unseen, tilt: [0, -a * 0.32] }));
  f.box(0, 0.68, 0, 0.3, 0.06, 0.09, yellow, unseen);
  f.box(0, 0.24, 0.168, 0.05, 0.24, 0.02, INK, { ...unseen, tilt: [0, -0.32] });
  f.box(0, 0.13, 0.202, 0.05, 0.05, 0.02, INK, { ...unseen, tilt: [0, -0.32] });
  f.bump(0, 0, 0, 0.36, 0.7, 0.3);
};
export const dog = (fur, dark, collar) => (f) => {
  f.cyl(0, 0, -0.06, 0.2, 0.44, fur, { r2: 0.13 });
  sides.forEach((a) => {
    f.ball(a * 0.14, 0.1, -0.08, 0.11, fur, unseen);
    f.cyl(a * 0.08, 0, 0.12, 0.045, 0.36, fur, unseen);
    f.ball(a * 0.08, 0.03, 0.16, 0.06, fur, { ...unseen, squash: 0.6 });
    f.ball(a * 0.15, 0.6, 0, 0.06, dark, { ...unseen, squash: 1.9 });
    f.ball(a * 0.065, 0.66, 0.17, 0.02, INK, unseen);
  });
  f.cyl(0, 0.42, -0.02, 0.135, 0.055, collar, unseen);
  f.ball(0, 0.42, 0.12, 0.035, GOLD, unseen);
  f.ball(0, 0.6, 0.03, 0.17, fur);
  f.ball(0, 0.54, 0.17, 0.09, '#f3e3cc', { ...unseen, squash: 0.8 });
  f.ball(0, 0.58, 0.25, 0.035, INK, unseen);
  f.cyl(0, 0.08, -0.29, 0.035, 0.2, dark, { ...unseen, tilt: [0, -0.7], sides: 8 });
};
export const filingCabinet = (color) => (f) => {
  f.box(0, 0, 0, 0.5, 1.08, 0.52, color);
  [0.06, 0.4, 0.74].forEach((y) => {
    f.box(0, y, 0.255, 0.43, 0.29, 0.02, color, unseen);
    f.box(0, y + 0.18, 0.275, 0.14, 0.03, 0.03, INK, unseen);
    f.box(0, y + 0.06, 0.268, 0.16, 0.08, 0.006, CREAM, unseen);
  });
};
export const safe = (color) => (f) => {
  f.box(0, 0.04, 0, 0.64, 0.66, 0.56, color);
  sides.forEach((a) => sides.forEach((b) => f.box(a * 0.24, 0, b * 0.2, 0.08, 0.05, 0.08, INK, unseen)));
  f.box(0, 0.1, 0.275, 0.54, 0.54, 0.03, color, unseen);
  f.log(-0.08, 0.4, 0.3, 0.09, 0.05, 'z', STEEL, unseen);
  f.log(-0.08, 0.4, 0.33, 0.04, 0.03, 'z', INK, unseen);
  f.box(0.14, 0.34, 0.31, 0.04, 0.16, 0.05, GOLD, unseen);
};
export const cameraStand = (f) => {
  [[0, 0.24], [0.21, -0.13], [-0.21, -0.13]].forEach(([x, z]) => f.cyl(x / 2, 0, z / 2, 0.018, 0.86, INK, { ...unseen, tilt: x ? [2, Math.sign(x) * 0.24] : [0, -0.27], sides: 6 }));
  f.box(0, 0.84, 0, 0.32, 0.24, 0.22, INK);
  f.log(0, 0.96, 0.15, 0.085, 0.14, 'z', '#4a4f5a', { ...unseen, cap: { tex: 'plain', color: '#7fb8d6' } });
  f.box(0.08, 1.08, 0, 0.12, 0.07, 0.1, STEEL, unseen);
  f.box(-0.09, 1.08, 0, 0.05, 0.035, 0.05, '#d8402f', unseen);
  f.bump(0, 0, 0, 0.34, 0.84, 0.34);
};
// It can shine up at the sky, or at somebody.
export const searchlight = (color) => (f) => {
  f.cyl(0, 0, 0, 0.24, 0.06, '#3b4252');
  f.cyl(0, 0.06, 0, 0.05, 0.42, '#8794a6');
  sides.forEach((a) => f.box(a * 0.25, 0.46, 0, 0.04, 0.34, 0.08, '#3b4252', { solid: false }));
  f.box(0, 0.45, 0, 0.54, 0.05, 0.08, '#3b4252', { solid: false });
  f.cyl(0, 0.56, 0, 0.18, 0.38, color, { solid: false, r2: 0.24, tilt: [0, 1.25], cap: { tex: 'plain', color: '#fff6c9', glow: true } });
  f.bump(0, 0.48, 0, 0.44, 0.44, 0.4);
};
// dark: its foot and the rim of its hat. cap: its lids
export const hydrant = (color, dark, cap) => (f) => {
  f.cyl(0, 0, 0, 0.21, 0.06, dark);
  f.cyl(0, 0.06, 0, 0.15, 0.44, color);
  f.cyl(0, 0.48, 0, 0.19, 0.05, dark);
  f.ball(0, 0.53, 0, 0.16, color, { squash: 0.9 });
  f.cyl(0, 0.66, 0, 0.045, 0.07, cap, { ...unseen, sides: 6 });
  f.log(0, 0.34, 0, 0.075, 0.46, 'x', color, { cap: { tex: 'plain', color: cap } });
  f.log(0, 0.28, 0.12, 0.09, 0.14, 'z', color, { cap: { tex: 'plain', color: cap } });
  sides.forEach((a) => f.ball(a * 0.055, 0.56, 0.145, 0.022, INK, unseen));
};
export const hayBale = (f) => {
  f.box(0, 0, 0, 0.86, 0.46, 0.5, { tex: 'straw', color: '#ffffff', fit: [2, 1] });
  [-0.22, 0.22].forEach((x) => f.box(x, 0, 0, 0.04, 0.466, 0.506, '#b8622f', unseen));
};

// ---------------------------------------------------------------- how big they are

const models = new Map();
// A thing by itself: { parts, solid, w, d, h, round, off }. Its middle is at 0, 0, also when it was drawn a bit to one
// side: off is where that middle was. shape: boxes that a laser can hit, all of it and not only what you bump into.
export function modelOf(make) {
  if (models.has(make)) return models.get(make);
  const m = builder();
  make(m.facing(0, 0));
  const boxes = m.parts.map(boxAround);
  const [x0, , z0] = [0, 1, 2].map((i) => Math.min(...boxes.map((b) => b[i])));
  const [x1, h, z1] = [3, 4, 5].map((i) => Math.max(...boxes.map((b) => b[i])));
  const off = [(x0 + x1) / 2, (z0 + z1) / 2];
  const over = (b) => [b[0] - off[0], b[1], b[2] - off[1], b[3] - off[0], b[4], b[5] - off[1]];
  const [w, d] = [x1 - x0, z1 - z0];
  // Round parts fill less than their box: a corner of thin air shouldn't count as a hit.
  const shape = m.parts.map((p, i) => {
    const b = over(boxes[i]);
    if (!isRound(p)) return b;
    const cut = (b[3] - b[0]) * 0.07;
    return [b[0] + cut, b[1], b[2] + cut, b[3] - cut, b[4], b[5] - cut];
  });
  const model = {
    parts: m.parts.map((p) => shifted(p, -off[0], -off[1])),
    solid: m.solid.map(over),
    shape,
    w,
    d,
    h,
    off,
    round: Math.abs(w - d) < 0.1 && m.parts.every((p, i) => isRound(p) || Math.hypot(boxes[i][3] - boxes[i][0], boxes[i][5] - boxes[i][2]) < w * 0.8),
  };
  models.set(make, model);
  return model;
}
