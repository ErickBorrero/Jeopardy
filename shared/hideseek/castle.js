// The castle: a great hall with a throne, a tower for the wizard, a dragon asleep on its gold, and a garden with a frog
// king. Floor plan (28 x 20 meters):
//
//   armory  | great hall            | royal bedroom | wizard's tower
//   stable  | courtyard with a chessboard | rose garden
//   kitchen | castle gate | treasury | dragon's cave
import { building } from './building.js';
import { outdoors } from './outdoors.js';
import { N, across, addPatterns, checks, cloud, dice, disc, fill, leaf, poly, sized, smile, star, stare, word, wrap } from './textures.js';
import * as T from './things.js';

const H = 3.2;
const paper = (tex, color = '#ffffff') => ({ tex, color, world: true });
const picture = (tex) => ({ tex, color: '#ffffff', fit: true });
const glow = (color) => ({ tex: 'plain', color, glow: true });
const lit = (tex) => ({ tex, color: '#ffffff', fit: true, glow: true });
const unseen = { solid: false };
const sides = [-1, 1];
const RED = '#c9303e';
const WINE = '#8c2440';
const GOLD = '#f2b83a';
const AMBER = '#d99a26';
const BLUE = '#2f6fc0';
const NAVY = '#243a73';
const PURPLE = '#6a4bb0';
const PINK = '#f79ab8';
const GREEN = '#3f9a5c';
const LIME = '#8ccf5e';
const CREAM = '#fff3dc';
const STEEL = '#b4bfcc';
const IRON = '#3a3f4b';
const STONE = '#b9b2a6';
const BROWN = '#8a5a33';
const INK = '#2b2b33';
const SKIN = '#f3c69d';
const WOOD = { tex: 'wood', color: '#b9814f' };
const DARK = { tex: 'wood', color: '#6f452b' };
const LEAVES = { tex: 'bush', color: '#ffffff' };
const COINS = { tex: 'coins', color: '#ffffff', fit: [2, 1] };
const PRINT = (tex, u = 2, v = 1) => ({ tex, color: '#ffffff', fit: [u, v] });

const ROOMS = [
  { id: 'armory', name: 'Armory', x0: 0, x1: 6.5, z0: 0, z1: 6.5, wall: paper('shieldwall'), front: paper('castlefront'), floor: paper('slabs'), ceiling: '#a88e70', trim: BROWN },
  { id: 'hall', name: 'Great hall', x0: 6.5, x1: 17, z0: 0, z1: 6.5, wall: paper('hallwall'), front: paper('castlefront'), floor: paper('hallfloor'), ceiling: paper('beams'), trim: GOLD },
  { id: 'bedroom', name: 'Royal bedroom', x0: 17, x1: 22.5, z0: 0, z1: 6.5, wall: paper('crownpaper'), front: paper('castlefront'), floor: paper('lilacdamask'), ceiling: '#fdeef6', trim: '#ffffff' },
  { id: 'wizard', name: 'Wizard’s tower', x0: 22.5, x1: 28, z0: 0, z1: 6.5, wall: paper('nightstars'), front: paper('castlefront'), floor: paper('magicfloor'), ceiling: '#2b2f6b', trim: GOLD },
  { id: 'stable', name: 'Stable', x0: 0, x1: 6.5, z0: 6.5, z1: 13, wall: paper('stablewall'), front: paper('timber'), floor: paper('strawfloor'), ceiling: '#b98a58', trim: BROWN },
  { id: 'courtyard', name: 'Courtyard', x0: 6.5, x1: 17, z0: 6.5, z1: 13, open: true, wall: paper('castlewall'), floor: paper('cobbles') },
  { id: 'garden', name: 'Rose garden', x0: 17, x1: 28, z0: 6.5, z1: 13, open: true, wall: paper('rosehedge'), floor: paper('petalgrass') },
  { id: 'kitchen', name: 'Kitchen', x0: 0, x1: 7, z0: 13, z1: 20, wall: paper('kitchenwall'), front: paper('timber'), floor: paper('claytiles'), ceiling: '#e8d3ae', trim: BROWN },
  { id: 'gate', name: 'Castle gate', x0: 7, x1: 14, z0: 13, z1: 20, open: true, busy: true, wall: paper('castlewall'), floor: paper('cobbles') },
  { id: 'treasury', name: 'Treasury', x0: 14, x1: 19.5, z0: 13, z1: 20, wall: paper('jewelwall'), front: paper('castlefront'), floor: paper('marblechecks'), ceiling: '#c9973a', trim: GOLD },
  { id: 'cave', name: 'Dragon’s cave', x0: 19.5, x1: 28, z0: 13, z1: 20, wall: paper('cavewall'), front: paper('caverocks'), floor: paper('cavefloor'), ceiling: '#4a3f6b', trim: '#5d5280' },
];
const LINKS = [
  ['armory', 'hall', [[2.4, 3.8]]],
  ['armory', 'stable', [[3.6, 5.0]]],
  ['hall', 'courtyard', [[10.6, 12.8, 2.5]]],
  ['hall', 'bedroom', [[4.2, 5.6]]],
  ['bedroom', 'wizard', [[1.7, 3.1]]],
  ['bedroom', 'garden', [[18.5, 19.9]]],
  ['wizard', 'garden', [[25.4, 26.8]]],
  ['stable', 'courtyard', [[8.2, 10.2, 2.4]]],
  ['stable', 'kitchen', [[1.4, 2.8]]],
  ['courtyard', 'garden', [[8.8, 10.6, 2.4]]],
  ['courtyard', 'gate', [[9.0, 12.4, 2.6]]],
  ['garden', 'treasury', [[17.4, 18.8]]],
  ['garden', 'cave', [[23.4, 25.2, 2.4]]],
  ['kitchen', 'gate', [[15.6, 17.0]]],
  ['gate', 'treasury', [[15.2, 16.6]]],
  ['treasury', 'cave', [[16.6, 18.2]]],
];

// ---------------------------------------------------------------- what's loose

const eyes = (f, y, z, apart, r = 0.02) => sides.forEach((a) => f.ball(a * apart, y, z, r, INK, unseen));
// A ring of points, like on a crown
const crown = (f, x, y, z, r, h, n = 6, color = GOLD) => {
  f.cyl(x, y, z, r, h * 0.5, color, { ...unseen, r2: r * 1.12 });
  for (let k = 0; k < n; k++) {
    const [c, s] = [Math.cos((k / n) * Math.PI * 2 + 0.5), Math.sin((k / n) * Math.PI * 2 + 0.5)];
    f.cyl(x + c * r * 0.98, y + h * 0.45, z + s * r * 0.98, r * 0.24, h * 0.55, color, { ...unseen, r2: 0.004, sides: 6 });
    f.ball(x + c * r * 0.98, y + h, z + s * r * 0.98, r * 0.12, k % 2 ? RED : BLUE, { ...unseen, sides: 6 });
  }
};
const cushion = (f, y, w, color, h = 0.16) => {
  f.box(0, y, 0, w, h, w, color);
  sides.forEach((a) => sides.forEach((c) => f.ball((a * w) / 2, y + h / 2, (c * w) / 2, 0.045, GOLD, unseen)));
};

const throne = (f) => {
  f.box(0, 0, 0, 0.62, 0.36, 0.56, GOLD);
  f.box(0, 0.36, 0.03, 0.5, 0.08, 0.46, RED, unseen);
  f.box(0, 0.36, -0.24, 0.62, 0.8, 0.1, GOLD);
  f.box(0, 0.48, -0.185, 0.44, 0.58, 0.02, RED, unseen);
  sides.forEach((a) => {
    f.box(a * 0.28, 0.36, 0.02, 0.08, 0.2, 0.44, GOLD);
    f.ball(a * 0.28, 1.2, -0.24, 0.07, GOLD, unseen);
    f.ball(a * 0.28, 0.58, 0.24, 0.055, GOLD, unseen);
  });
  f.ball(0, 1.2, -0.24, 0.1, RED, unseen);
};
const milkingStool = (f) => {
  f.cyl(0, 0.36, 0, 0.26, 0.08, WOOD, { cap: picture('treerings') });
  [0.5, 2.6, 4.7].forEach((a) => f.cyl(Math.cos(a) * 0.16, 0, Math.sin(a) * 0.16, 0.04, 0.37, DARK, unseen));
  f.bump(0, 0, 0, 0.36, 0.36, 0.36);
};
const royalCushions = (f) => {
  cushion(f, 0, 0.6, PURPLE, 0.18);
  cushion(f, 0.18, 0.5, RED, 0.17);
};
const suitOfArmor = (f) => {
  f.box(0, 0, 0, 0.5, 0.06, 0.4, DARK);
  sides.forEach((a) => {
    f.cyl(a * 0.1, 0.06, 0, 0.075, 0.44, STEEL, { ...unseen, r2: 0.09 });
    f.box(a * 0.1, 0.06, 0.07, 0.11, 0.07, 0.2, '#93a0b0', unseen);
    f.ball(a * 0.25, 0.92, 0, 0.1, '#93a0b0', unseen);
    f.cyl(a * 0.27, 0.56, 0.02, 0.06, 0.32, STEEL, unseen);
    f.ball(a * 0.27, 0.54, 0.05, 0.07, '#93a0b0', unseen);
  });
  f.cyl(0, 0.48, 0, 0.16, 0.48, STEEL, { r2: 0.21 });
  f.box(0, 0.62, 0.17, 0.2, 0.26, 0.05, picture('shieldlion'), unseen);
  f.ball(0, 1.12, 0, 0.16, STEEL, { squash: 1.1 });
  f.box(0, 1.1, 0.13, 0.22, 0.035, 0.06, INK, unseen);
  [0.98, 1.03].forEach((y) => f.box(0, y, 0.14, 0.13, 0.018, 0.04, INK, unseen));
  [[1.33, -0.02, 0.06], [1.37, -0.1, 0.06], [1.32, -0.17, 0.05]].forEach(([y, z, r]) => f.ball(0, y, z, r, RED, unseen));
  f.bump(0, 0.06, 0, 0.44, 0.9, 0.26);
};
const bigShield = (f) => {
  f.box(0, 0, -0.02, 0.6, 0.08, 0.36, DARK);
  f.box(0, 0.08, 0, 0.66, 0.56, 0.08, STEEL, { sides: { [f.front]: { tex: 'shieldlion', color: '#ffffff', fit: true } } });
  f.box(0, 0.64, 0, 0.66, 0.1, 0.08, GOLD);
  f.cyl(0, 0.08, -0.12, 0.03, 0.62, DARK, { ...unseen, tilt: [0, 0.2] });
  f.ball(0, 0.36, 0.05, 0.07, GOLD, unseen);
};
const helmet = (f) => {
  f.cyl(0, 0, 0, 0.24, 0.1, DARK);
  f.cyl(0, 0.1, 0, 0.21, 0.2, STEEL, { r2: 0.25 });
  f.ball(0, 0.36, 0, 0.26, STEEL);
  f.box(0, 0.33, 0.2, 0.4, 0.05, 0.1, INK, unseen);
  f.box(0, 0.12, 0.22, 0.05, 0.36, 0.08, GOLD, unseen);
  [[0.62, 0.1, 0.08], [0.7, 0.02, 0.09], [0.71, -0.08, 0.09], [0.63, -0.17, 0.08]].forEach(([y, z, r]) => f.ball(0, y, z, r, RED, unseen));
};
const dummy = (f) => {
  f.box(0, 0, 0, 0.5, 0.06, 0.5, DARK);
  f.cyl(0, 0.06, 0, 0.05, 0.36, WOOD);
  f.cyl(0, 0.4, 0, 0.17, 0.42, { tex: 'straw', fit: [2, 1] }, { r2: 0.21 });
  f.log(0, 0.78, 0, 0.05, 0.84, 'x', WOOD, unseen);
  sides.forEach((a) => f.log(a * 0.35, 0.78, 0, 0.075, 0.2, 'x', { tex: 'straw', fit: [1, 1] }, unseen));
  f.log(0, 0.6, 0.18, 0.12, 0.05, 'z', '#ffffff', { ...unseen, cap: picture('bullseye') });
  f.ball(0, 1.03, 0, 0.17, '#e6c48e');
  f.cyl(0, 0.84, 0, 0.12, 0.05, RED, unseen);
  sides.forEach((a) => f.box(a * 0.06, 1.05, 0.15, 0.045, 0.045, 0.03, INK, unseen));
  f.box(0, 0.95, 0.155, 0.13, 0.02, 0.02, INK, unseen);
  f.bump(0, 0.72, 0, 0.78, 0.12, 0.12);
};
const swordInStone = (f) => {
  f.ball(0, 0.18, 0, 0.36, STONE, { squash: 0.75 });
  f.ball(0.2, 0.1, 0.16, 0.18, '#a39c90', { ...unseen, squash: 0.7 });
  f.box(0, 0.4, 0, 0.09, 0.42, 0.03, '#dfe8f0', unseen);
  f.box(0, 0.8, 0, 0.34, 0.06, 0.07, GOLD, unseen);
  f.cyl(0, 0.86, 0, 0.032, 0.17, WINE, unseen);
  f.ball(0, 1.07, 0, 0.055, GOLD, unseen);
  sides.forEach((a) => f.ball(a * 0.18, 0.83, 0, 0.045, GOLD, unseen));
  f.bump(0, 0.4, 0, 0.16, 0.7, 0.16);
};
const target = (f) => {
  sides.forEach((a) => f.box(a * 0.2, 0, 0, 0.06, 0.6, 0.08, DARK, unseen));
  f.box(0, 0.02, -0.17, 0.06, 0.62, 0.05, DARK, { ...unseen, tilt: [0, 0.35] });
  f.log(0, 0.78, 0, 0.38, 0.14, 'z', { tex: 'straw', fit: [4, 1] }, { cap: picture('bullseye') });
  f.cyl(0.08, 0.72, 0.2, 0.012, 0.3, WOOD, { ...unseen, tilt: [0, 1.4] });
  f.box(0.08, 0.83, 0.35, 0.06, 0.06, 0.06, RED, unseen);
  f.bump(0, 0, -0.06, 0.5, 0.5, 0.3);
};
const catapult = (f) => {
  sides.forEach((a) => {
    f.box(a * 0.17, 0.12, 0, 0.07, 0.1, 0.8, WOOD);
    [-0.28, 0.28].forEach((z) => f.log(a * 0.24, 0.13, z, 0.13, 0.07, 'x', DARK, { ...unseen, cap: picture('spokes') }));
    f.box(a * 0.17, 0.22, 0.12, 0.06, 0.36, 0.08, WOOD, unseen);
  });
  f.box(0, 0.12, -0.36, 0.3, 0.08, 0.08, WOOD, unseen);
  f.box(0, 0.54, 0.12, 0.42, 0.06, 0.08, DARK, unseen);
  f.box(0, 0.36, -0.14, 0.06, 0.05, 0.62, WOOD, { ...unseen, tilt: [0, 0.35] });
  f.cyl(0, 0.24, -0.4, 0.13, 0.08, DARK, { ...unseen, r2: 0.17 });
  f.ball(0, 0.4, -0.4, 0.12, STONE, unseen);
  f.bump(0, 0.05, 0, 0.5, 0.5, 0.84);
};
const cannonballs = (f) => {
  f.box(0, 0, 0, 0.7, 0.07, 0.7, WOOD);
  [[-0.17, 0.24, -0.17], [0.17, 0.24, -0.17], [-0.17, 0.24, 0.17], [0.17, 0.24, 0.17], [0, 0.49, 0]].forEach(([x, y, z]) => f.ball(x, y, z, 0.17, IRON, unseen));
  f.bump(0, 0.07, 0, 0.64, 0.33, 0.64);
  f.bump(0, 0.4, 0, 0.26, 0.24, 0.26);
};
const chest = (f) => {
  f.box(0, 0, 0, 0.72, 0.32, 0.46, DARK);
  f.box(0, 0.3, 0.02, 0.62, 0.05, 0.36, COINS, unseen);
  [[-0.16, 0.05], [0.02, -0.04], [0.17, 0.06]].forEach(([x, z], i) => f.ball(x, 0.35, z, 0.11, COINS, { ...unseen, squash: 0.7, sides: 8 + (i % 2) }));
  f.box(0, 0.33, -0.25, 0.72, 0.36, 0.1, DARK, { ...unseen, tilt: [0, -0.25] });
  [-0.26, 0.26].forEach((x) => f.box(x, 0, 0, 0.07, 0.33, 0.48, GOLD, unseen));
  f.box(0, 0.18, 0.235, 0.12, 0.14, 0.03, GOLD, unseen);
  f.ball(0.2, 0.41, 0.02, 0.05, RED, unseen);
  f.ball(-0.06, 0.42, 0.06, 0.045, '#3fc7b0', unseen);
  f.bump(0, 0.32, -0.24, 0.7, 0.34, 0.12);
};
const coinBag = (f) => {
  T.sack('#c99a5b', RED)(f);
  f.log(0, 0.27, 0.235, 0.12, 0.05, 'z', GOLD, { ...unseen, cap: picture('coin') });
  [[0.26, 0.18], [0.32, 0.06], [-0.28, 0.2]].forEach(([x, z]) => f.cyl(x, 0, z, 0.06, 0.035, GOLD, unseen));
};
const crownOnCushion = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.2, WINE, { r2: 0.16 });
  cushion(f, 0.2, 0.5, RED, 0.14);
  crown(f, 0, 0.34, 0, 0.17, 0.26);
  f.ball(0, 0.36, 0, 0.13, WINE, { ...unseen, squash: 1 });
  f.bump(0, 0.34, 0, 0.34, 0.24, 0.34);
};
const goblet = (f) => {
  f.cyl(0, 0, 0, 0.24, 0.07, GOLD, { r2: 0.14 });
  f.cyl(0, 0.07, 0, 0.06, 0.24, GOLD);
  f.ball(0, 0.2, 0, 0.09, AMBER, { ...unseen, squash: 0.8 });
  f.cyl(0, 0.3, 0, 0.12, 0.16, GOLD, { r2: 0.27 });
  f.cyl(0, 0.46, 0, 0.27, 0.26, GOLD, { r2: 0.29, cap: { tex: 'plain', color: WINE } });
  for (let k = 0; k < 6; k++) f.ball(Math.cos(k * 1.047) * 0.275, 0.58, Math.sin(k * 1.047) * 0.275, 0.05, [RED, '#3fc7b0', BLUE][k % 3], unseen);
};
const harp = (f) => {
  f.box(0, 0, 0, 0.66, 0.1, 0.26, AMBER);
  f.cyl(0.26, 0.1, 0, 0.045, 1.0, GOLD);
  f.ball(0.26, 1.14, 0, 0.08, GOLD, unseen);
  f.box(-0.16, 0.08, 0, 0.13, 0.95, 0.16, GOLD, { ...unseen, tilt: [2, 0.16] });
  [[-0.2, 1.0], [-0.13, 0.96], [-0.05, 0.93], [0.03, 0.95], [0.11, 1.0], [0.19, 1.06]].forEach(([x, y]) => f.ball(x, y, 0, 0.055, GOLD, unseen));
  [-0.09, -0.02, 0.05, 0.12, 0.19].forEach((x, i) => f.box(x, 0.1, 0, 0.012, 0.8 + i * 0.025, 0.012, '#ffffff', unseen));
  f.bump(-0.04, 0.1, 0, 0.56, 0.9, 0.12);
};
const pot = (soup, extra) => (f) => {
  [0.5, 2.6, 4.7].forEach((a) => f.cyl(Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2, 0.045, 0.14, IRON, unseen));
  f.ball(0, 0.33, 0, 0.33, IRON, { squash: 0.75 });
  f.cyl(0, 0.46, 0, 0.27, 0.09, IRON, { r2: 0.31, cap: soup });
  sides.forEach((a) => f.ball(a * 0.31, 0.46, 0, 0.05, '#5a6070', unseen));
  f.bump(0, 0, 0, 0.5, 0.2, 0.5);
  extra(f);
};
const cheese = (f) => {
  f.cyl(0, 0, 0, 0.36, 0.22, RED, { cap: { tex: 'cheeseholes', color: '#ffffff', fit: true } });
  f.cyl(0, 0.22, 0, 0.27, 0.18, GOLD, { cap: { tex: 'cheeseholes', color: '#ffffff', fit: true } });
  f.box(0.2, 0.4, 0.05, 0.22, 0.13, 0.15, picture('cheeseholes'), unseen);
};
const roast = (f) => {
  f.cyl(0, 0, 0, 0.3, 0.06, STEEL, { r2: 0.38 });
  f.ball(0, 0.24, 0, 0.24, '#c0713a', { squash: 0.85 });
  f.ball(0, 0.29, -0.13, 0.15, '#c0713a', { ...unseen, squash: 0.9 });
  sides.forEach((a) => {
    f.ball(a * 0.2, 0.2, 0.12, 0.1, '#ad6230', { ...unseen, squash: 0.9 });
    f.cyl(a * 0.2, 0.24, 0.2, 0.035, 0.18, '#ad6230', { ...unseen, r2: 0.05, tilt: [0, 0.8] });
    f.ball(a * 0.2, 0.42, 0.28, 0.05, '#ffffff', unseen);
  });
  for (let k = 0; k < 7; k++) f.ball(Math.cos(k * 0.898 + 0.4) * 0.3, 0.08, Math.sin(k * 0.898 + 0.4) * 0.3, 0.07, k % 2 ? LIME : '#e8553f', { ...unseen, sides: 8 });
};
const breadBasket = (f) => {
  f.cyl(0, 0, 0, 0.27, 0.26, { tex: 'wicker', color: '#d9a861', fit: [6, 2] }, { r2: 0.34 });
  [[-0.14, 0.05, -0.2], [0.02, -0.08, 0.12], [0.16, 0.06, 0.3]].forEach(([x, z, t]) => {
    f.cyl(x, 0.18, z, 0.075, 0.42, '#c98a45', { ...unseen, tilt: [2, -t] });
    f.ball(x + t * 0.2, 0.6, z, 0.075, '#c98a45', unseen);
  });
  f.ball(-0.02, 0.28, 0.17, 0.12, '#d99a55', { ...unseen, squash: 0.8 });
  f.bump(0, 0.26, 0, 0.46, 0.32, 0.36);
};
const pumpkin = (f) => {
  for (let k = 0; k < 8; k++) f.ball(Math.cos(k * 0.785) * 0.16, 0.25, Math.sin(k * 0.785) * 0.16, 0.2, k % 2 ? '#f08a3c' : '#e57a2c', { ...unseen, squash: 1.2, sides: 10 });
  f.cyl(0, 0.44, 0, 0.05, 0.14, GREEN, { ...unseen, r2: 0.035, tilt: [2, 0.25] });
  f.ball(0.12, 0.47, 0.05, 0.08, GREEN, { ...unseen, squash: 0.35 });
  f.bumpRound(0, 0, 0, 0.36, 0.45, 5);
};
const jug = (f) => {
  f.cyl(0, 0, 0, 0.17, 0.1, '#5f8fc9', { r2: 0.23 });
  f.ball(0, 0.26, 0, 0.25, '#5f8fc9', { squash: 0.95 });
  f.cyl(0, 0.44, 0, 0.13, 0.18, '#5f8fc9', { r2: 0.17, cap: { tex: 'plain', color: '#ffffff' } });
  f.cyl(0, 0.24, 0, 0.255, 0.06, CREAM, unseen);
  [[0.24, 0.52], [0.31, 0.45], [0.32, 0.35], [0.27, 0.27]].forEach(([x, y]) => f.ball(x, y, 0, 0.04, '#4a78b0', unseen));
};
const wizardHat = (f) => {
  f.cyl(0, 0, 0, 0.4, 0.05, NAVY);
  f.cyl(0, 0.05, 0, 0.25, 0.42, { tex: 'nightstars', color: '#ffffff', fit: [2, 1] }, { r2: 0.13 });
  f.cyl(0.03, 0.44, 0, 0.135, 0.28, NAVY, { ...unseen, r2: 0.02, tilt: [2, -0.3] });
  f.cyl(0, 0.05, 0, 0.26, 0.08, GOLD, unseen);
  f.ball(0.12, 0.72, 0, 0.06, GOLD, unseen);
  f.bump(0.02, 0.45, 0, 0.18, 0.25, 0.18);
};
const potion = (f) => {
  f.cyl(0, 0, 0, 0.27, 0.05, DARK);
  f.ball(0, 0.28, 0, 0.26, { tex: 'bubbling', color: '#ffffff', fit: [2, 1], glow: true }, { squash: 0.95 });
  f.cyl(0, 0.48, 0, 0.08, 0.2, '#e3f3fa');
  f.cyl(0, 0.67, 0, 0.11, 0.04, '#e3f3fa', unseen);
  f.cyl(0, 0.69, 0, 0.07, 0.1, WOOD, unseen);
};
const spellBook = (f) => {
  f.cyl(0, 0, 0, 0.24, 0.06, DARK);
  f.cyl(0, 0.06, 0, 0.06, 0.66, WOOD);
  f.box(0, 0.76, 0, 0.72, 0.05, 0.5, WINE, { ...unseen, tilt: [0, 0.4] });
  sides.forEach((a) => f.box(a * 0.17, 0.79, 0, 0.32, 0.06, 0.45, CREAM, { ...unseen, tilt: [0, 0.4], sides: { 2: picture(a < 0 ? 'spell1' : 'spell2') } }));
  f.bump(0, 0.68, 0, 0.68, 0.26, 0.42);
};
const broom = (f) => {
  f.cyl(0, 0, 0, 0.22, 0.36, { tex: 'straw', fit: [3, 1] }, { r2: 0.13 });
  f.cyl(0, 0.36, 0, 0.13, 0.12, { tex: 'straw', fit: [3, 1] }, { r2: 0.05 });
  f.cyl(0, 0.34, 0, 0.14, 0.05, RED, unseen);
  f.cyl(0, 0.46, 0, 0.03, 0.86, DARK, unseen);
  f.bump(0, 0.46, 0, 0.1, 0.86, 0.1);
};
const cat = (f) => {
  f.cyl(0, 0, -0.04, 0.2, 0.36, INK, { r2: 0.12 });
  f.ball(0, 0.36, 0, 0.13, INK, unseen);
  f.ball(0, 0.52, 0.03, 0.16, INK);
  sides.forEach((a) => {
    f.cyl(a * 0.09, 0.62, 0.02, 0.055, 0.12, INK, { ...unseen, r2: 0.005, sides: 6 });
    f.ball(a * 0.065, 0.54, 0.165, 0.035, '#ffd84a', unseen);
    f.box(a * 0.065, 0.515, 0.195, 0.012, 0.05, 0.012, INK, unseen);
    f.ball(a * 0.08, 0.04, 0.16, 0.06, INK, { ...unseen, squash: 0.8 });
    f.ball(a * 0.16, 0.1, -0.02, 0.11, INK, unseen);
  });
  f.ball(0, 0.48, 0.19, 0.022, PINK, unseen);
  f.cyl(0, 0.36, 0.02, 0.12, 0.05, PURPLE, unseen);
  f.ball(0, 0.35, 0.14, 0.035, GOLD, unseen);
  [[0.2, -0.14], [0.26, -0.05], [0.28, 0.05], [0.26, 0.14]].forEach(([x, z]) => f.ball(x, 0.05, z, 0.05, INK, unseen));
};
const rockingHorse = (f) => {
  sides.forEach((a) => {
    f.box(a * 0.13, 0.05, 0, 0.05, 0.07, 0.62, RED, unseen);
    f.box(a * 0.13, 0.1, 0.37, 0.05, 0.07, 0.22, RED, { ...unseen, tilt: [0, -0.4] });
    f.box(a * 0.13, 0.1, -0.37, 0.05, 0.07, 0.22, RED, { ...unseen, tilt: [0, 0.4] });
    [-0.2, 0.2].forEach((z) => f.cyl(a * 0.1, 0.1, z, 0.045, 0.32, CREAM, unseen));
    f.cyl(a * 0.06, 0.96, 0.3, 0.035, 0.09, CREAM, { ...unseen, r2: 0.005, sides: 6 });
  });
  f.ball(0, 0.5, -0.14, 0.17, CREAM, unseen);
  f.ball(0, 0.5, 0.14, 0.17, CREAM, unseen);
  f.log(0, 0.5, 0, 0.165, 0.28, 'z', CREAM, unseen);
  f.box(0, 0.6, 0, 0.3, 0.08, 0.24, BLUE, unseen);
  f.cyl(0, 0.52, 0.27, 0.1, 0.34, CREAM, { ...unseen, r2: 0.08, tilt: [0, 0.3] });
  f.ball(0, 0.88, 0.34, 0.11, CREAM, unseen);
  f.box(0, 0.74, 0.44, 0.13, 0.14, 0.16, CREAM, unseen);
  [[0.95, 0.24], [0.84, 0.18], [0.72, 0.14]].forEach(([y, z]) => f.ball(0, y, z, 0.065, AMBER, unseen));
  f.ball(0, 0.5, -0.36, 0.08, AMBER, { ...unseen, squash: 1.5 });
  eyes(f, 0.92, 0.42, 0.075);
  f.bump(0, 0, 0, 0.32, 0.68, 0.84);
  f.bump(0, 0.6, 0.32, 0.2, 0.4, 0.36);
};
const saddle = (f) => {
  sides.forEach((a) => sides.forEach((c) => f.box(a * 0.18, 0, c * 0.22, 0.06, 0.5, 0.06, WOOD, { ...unseen, tilt: [2, a * 0.2] })));
  f.box(0, 0.44, 0, 0.12, 0.08, 0.64, WOOD, unseen);
  f.log(0, 0.5, 0, 0.17, 0.5, 'z', '#a8552f', unseen);
  f.ball(0, 0.66, 0.22, 0.09, '#8a4425', unseen);
  f.ball(0, 0.62, -0.24, 0.14, '#8a4425', { ...unseen, squash: 0.8 });
  sides.forEach((a) => {
    f.box(a * 0.19, 0.28, 0, 0.04, 0.26, 0.3, '#a8552f', unseen);
    f.box(a * 0.21, 0.16, 0, 0.03, 0.14, 0.05, STEEL, unseen);
  });
  f.bump(0, 0, 0, 0.44, 0.66, 0.6);
};
const cartWheel = (f) => {
  f.box(0, 0, 0, 0.5, 0.1, 0.3, DARK);
  f.log(0, 0.46, 0, 0.4, 0.09, 'z', DARK, { cap: picture('spokes') });
  f.log(0, 0.46, 0, 0.08, 0.17, 'z', IRON, unseen);
};
const appleBucket = (f) => {
  f.cyl(0, 0, 0, 0.23, 0.36, WOOD, { r2: 0.29 });
  [0.06, 0.26].forEach((y) => f.cyl(0, y, 0, 0.255 + y * 0.12, 0.04, IRON, unseen));
  [[-0.12, 0.06], [0.1, 0.1], [0, -0.12], [0.14, -0.06]].forEach(([x, z], i) => f.ball(x, 0.38, z, 0.1, i % 2 ? LIME : RED, { ...unseen, sides: 10 }));
  f.ball(0.01, 0.47, 0.01, 0.1, RED, { ...unseen, sides: 10 });
  f.cyl(0.01, 0.55, 0.01, 0.012, 0.07, BROWN, { ...unseen, sides: 5 });
  f.bump(0, 0.36, 0, 0.36, 0.18, 0.36);
};
const roseBush = (f) => {
  f.cyl(0, 0, 0, 0.21, 0.32, CREAM, { r2: 0.27 });
  f.ball(0, 0.62, 0, 0.32, LEAVES, unseen);
  [[0.2, 0.7, 0.2], [-0.22, 0.6, 0.2], [0, 0.9, 0.12], [0.28, 0.52, -0.04], [-0.26, 0.76, -0.06], [0.04, 0.5, 0.31], [-0.02, 0.78, 0.27], [0.12, 0.74, -0.26], [-0.14, 0.56, -0.26]].forEach(([x, y, z], i) => f.ball(x, y, z, 0.075, i % 3 ? RED : PINK, { ...unseen, sides: 8 }));
  f.bump(0, 0.32, 0, 0.46, 0.56, 0.46);
};
const topiary = (f) => {
  f.box(0, 0, 0, 0.44, 0.36, 0.44, BLUE, { sides: { [f.front]: picture('lilytile') } });
  f.cyl(0, 0.36, 0, 0.04, 0.9, BROWN);
  [[0.62, 0.27], [0.98, 0.21], [1.26, 0.14]].forEach(([y, r]) => f.ball(0, y, 0, r, LEAVES, unseen));
  f.bump(0, 0.38, 0, 0.42, 0.95, 0.42);
};
const frogKing = (f) => {
  f.cyl(0, 0, 0, 0.36, 0.06, GREEN);
  f.ball(0, 0.22, -0.02, 0.22, LIME, { squash: 0.85 });
  f.ball(0, 0.2, 0.08, 0.17, '#dff3b0', { ...unseen, squash: 0.85 });
  f.ball(0, 0.44, 0.05, 0.17, LIME, { squash: 0.8 });
  sides.forEach((a) => {
    f.ball(a * 0.1, 0.57, 0.08, 0.07, LIME, unseen);
    f.ball(a * 0.1, 0.58, 0.12, 0.05, '#ffffff', unseen);
    f.ball(a * 0.1, 0.58, 0.16, 0.024, INK, unseen);
    f.ball(a * 0.22, 0.14, 0.02, 0.12, GREEN, { ...unseen, squash: 0.9 });
    f.ball(a * 0.16, 0.09, 0.2, 0.07, LIME, { ...unseen, squash: 0.6 });
  });
  f.box(0, 0.4, 0.195, 0.18, 0.02, 0.03, '#2f6b45', unseen);
  crown(f, 0, 0.56, -0.02, 0.09, 0.16, 5);
};
const gnome = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.34, BLUE, { r2: 0.14 });
  sides.forEach((a) => {
    f.ball(a * 0.09, 0.05, 0.12, 0.08, '#5a3b22', { ...unseen, squash: 0.7 });
    f.ball(a * 0.19, 0.26, 0.04, 0.07, BLUE, { ...unseen, squash: 1.5 });
  });
  f.cyl(0, 0.13, 0, 0.19, 0.05, '#5a3b22', unseen);
  f.ball(0, 0.44, 0.02, 0.15, SKIN);
  f.ball(0, 0.35, 0.1, 0.13, '#ffffff', { ...unseen, squash: 1.2 });
  f.ball(0, 0.45, 0.17, 0.04, '#ef9a7f', unseen);
  eyes(f, 0.5, 0.145, 0.055, 0.018);
  f.cyl(0, 0.51, 0, 0.17, 0.42, RED, { r2: 0.01 });
};
const toadstools = (f) => {
  f.cyl(0, 0, 0, 0.3, 0.06, GREEN);
  [[0, 0, 1], [0.2, 0.12, 0.55], [-0.2, 0.08, 0.45]].forEach(([x, z, s]) => {
    f.cyl(x, 0.05, z, 0.1 * s, 0.4 * s, CREAM, { ...unseen, r2: 0.075 * s });
    f.ball(x, 0.05 + 0.42 * s, z, 0.27 * s, RED, { ...unseen, squash: 0.62 });
    [[0, 0.16, 0.0], [0.15, 0.08, 0.1], [-0.14, 0.09, 0.11], [0.02, 0.07, 0.21], [0.05, 0.1, -0.17]].forEach(([a, b, c]) => f.ball(x + a * s, 0.05 + (0.42 + b * 0.92) * s, z + c * s, 0.045 * s, '#ffffff', { ...unseen, sides: 6 }));
  });
  f.bump(0, 0.05, 0, 0.42, 0.56, 0.42);
};
const swan = (f) => {
  f.ball(0, 0.22, -0.04, 0.26, '#ffffff', { squash: 0.8 });
  f.cyl(0, 0.3, -0.26, 0.12, 0.2, '#ffffff', { ...unseen, r2: 0.02, tilt: [0, -0.6] });
  sides.forEach((a) => f.ball(a * 0.18, 0.28, -0.06, 0.16, '#eef2f7', { ...unseen, squash: 0.9 }));
  [[0.36, 0.2, 0.09], [0.48, 0.24, 0.075], [0.6, 0.22, 0.068], [0.71, 0.17, 0.065], [0.8, 0.17, 0.065]].forEach(([y, z, r]) => f.ball(0, y, z, r, '#ffffff', unseen));
  f.ball(0, 0.85, 0.23, 0.085, '#ffffff', unseen);
  f.cyl(0, 0.79, 0.32, 0.04, 0.11, '#f08a3c', { ...unseen, r2: 0.01, tilt: [0, 1.5] });
  eyes(f, 0.88, 0.3, 0.05, 0.014);
  crown(f, 0, 0.91, 0.2, 0.05, 0.1, 5);
  f.bump(0, 0, -0.03, 0.64, 0.4, 0.54);
  f.bump(0, 0.4, 0.2, 0.18, 0.5, 0.18);
};
const dragonEgg = (color) => (f) => {
  for (let k = 0; k < 7; k++) f.ball(Math.cos(k * 0.898) * 0.27, 0.09, Math.sin(k * 0.898) * 0.27, 0.13, k % 2 ? '#7d7396' : '#6a6085', { ...unseen, squash: 0.75, sides: 8 });
  f.ball(0, 0.44, 0, 0.27, { tex: 'dragonscales', color, fit: [3, 2] }, { squash: 1.35 });
  f.bump(0, 0, 0, 0.62, 0.18, 0.62);
};
const babyDragon = (f) => {
  const [skin, belly] = ['#58b368', '#f3e29b'];
  f.ball(0, 0.26, 0, 0.21, skin, { squash: 1.05 });
  f.ball(0, 0.25, 0.07, 0.16, belly, { ...unseen, squash: 1.1 });
  f.ball(0, 0.6, 0.04, 0.18, skin, { squash: 0.9 });
  f.ball(0, 0.55, 0.17, 0.12, skin, { ...unseen, squash: 0.8 });
  sides.forEach((a) => {
    f.ball(a * 0.04, 0.6, 0.27, 0.02, '#2f6b45', unseen);
    f.ball(a * 0.09, 0.7, 0.13, 0.055, '#ffffff', unseen);
    f.ball(a * 0.09, 0.705, 0.175, 0.028, INK, unseen);
    f.cyl(a * 0.09, 0.74, -0.03, 0.04, 0.15, GOLD, { ...unseen, r2: 0.005, sides: 6 });
    f.ball(a * 0.13, 0.07, 0.12, 0.09, skin, { ...unseen, squash: 0.75 });
    f.ball(a * 0.2, 0.32, 0.1, 0.06, skin, { ...unseen, squash: 1.3 });
    f.box(a * 0.27, 0.34, -0.1, 0.24, 0.22, 0.03, '#f08a3c', { ...unseen, tilt: [2, a * 0.5] });
  });
  [[0.12, -0.24, 0.11], [0.1, -0.34, 0.085], [0.1, -0.42, 0.06]].forEach(([y, z, r]) => f.ball(0, y, z, r, skin, unseen));
  f.cyl(0, 0.08, -0.5, 0.07, 0.12, GOLD, { ...unseen, r2: 0.01, sides: 4 });
  [[0.8, -0.04], [0.52, -0.16], [0.36, -0.21]].forEach(([y, z]) => f.cyl(0, y - 0.04, z, 0.045, 0.11, GOLD, { ...unseen, r2: 0.005, sides: 5, tilt: [0, -0.5] }));
  f.bump(0, 0, 0, 0.48, 0.44, 0.38);
};
const bones = (f) => {
  [[0, 0.09, 0.08, 0.15], [0.02, 0.27, -0.06, -0.5]].forEach(([x, y, z, a]) => {
    f.log(x, y, z, 0.055, 0.62, 'x', '#fbf5e6', { ...unseen });
    sides.forEach((s) => sides.forEach((c) => f.ball(x + s * 0.33, y + (a > 0 ? 0 : c * 0.05), z + (a > 0 ? c * 0.06 : 0), 0.078, '#fbf5e6', { ...unseen, sides: 9 })));
  });
  f.ball(0, 0.13, -0.18, 0.13, '#fbf5e6', unseen);
  f.bump(0, 0, 0, 0.8, 0.34, 0.42);
};
const crystals = (f) => {
  f.ball(0, 0.08, 0, 0.32, '#6a6085', { squash: 0.45 });
  [[0, 0, 0.13, 0.72, 0], [0.16, 0.08, 0.09, 0.46, -0.35], [-0.16, 0.06, 0.1, 0.5, 0.35], [0.03, -0.17, 0.08, 0.38, 0.1], [0.02, 0.19, 0.07, 0.3, -0.1]].forEach(([x, z, r, h, t], i) => {
    const look = glow(['#c78bff', '#7fe3ff', '#ff9ddf'][i % 3]);
    f.cyl(x, 0.12, z, r, h * 0.72, look, { ...unseen, sides: 6, tilt: [2, t] });
    f.cyl(x - Math.sin(t) * h * 0.5, 0.12 + h * 0.72 - Math.abs(t) * 0.06, z, r, h * 0.28, look, { ...unseen, sides: 6, r2: 0.01, tilt: [2, t] });
  });
  f.bump(0, 0.1, 0, 0.44, 0.62, 0.4);
};
const candles = (f) => {
  f.cyl(0, 0, 0, 0.22, 0.05, AMBER);
  f.cyl(0, 0.05, 0, 0.035, 0.8, GOLD);
  f.log(0, 0.86, 0, 0.025, 0.56, 'x', GOLD, unseen);
  [-0.28, 0, 0.28].forEach((x) => {
    f.cyl(x, x ? 0.86 : 0.85, 0, 0.04, 0.07, GOLD, { ...unseen, r2: 0.075 });
    f.cyl(x, 0.93, 0, 0.04, x ? 0.18 : 0.28, '#fffaf0', unseen);
    f.ball(x, x ? 1.16 : 1.26, 0, 0.038, glow('#ffc94a'), { ...unseen, squash: 1.7 });
  });
  f.bump(0, 0.8, 0, 0.6, 0.3, 0.1);
};
const brazier = (f) => {
  [0.5, 2.6, 4.7].forEach((a) => f.cyl(Math.cos(a) * 0.17, 0, Math.sin(a) * 0.17, 0.025, 0.55, IRON, unseen));
  f.cyl(0, 0.42, 0, 0.17, 0.22, IRON, { r2: 0.29, cap: glow('#ff8a2e') });
  [[0, 0, 0.13, 0.34], [0.13, 0.05, 0.09, 0.2], [-0.12, 0.06, 0.1, 0.24], [0.02, -0.13, 0.09, 0.2]].forEach(([x, z, r, h], i) => f.cyl(x, 0.62, z, r, h, glow(i ? '#ff8a2e' : '#ffc94a'), { ...unseen, r2: 0.01, sides: 7 }));
  f.bump(0, 0, 0, 0.4, 0.42, 0.4);
  f.bump(0, 0.6, 0, 0.3, 0.25, 0.3);
};
const magicMirror = (f) => {
  f.box(0, 0, 0, 0.6, 0.1, 0.36, AMBER);
  sides.forEach((a) => f.box(a * 0.29, 0.1, 0, 0.06, 0.74, 0.08, GOLD));
  f.log(0, 0.8, 0, 0.36, 0.08, 'z', GOLD, { cap: picture('mirrorface') });
  f.ball(0, 1.2, 0, 0.07, RED, unseen);
  sides.forEach((a) => f.ball(a * 0.12, 1.16, 0, 0.05, GOLD, unseen));
};
const slipper = (f) => {
  f.cyl(0, 0, 0, 0.18, 0.22, PURPLE, { r2: 0.15 });
  cushion(f, 0.22, 0.48, PINK, 0.13);
  const glass = glow('#b9ecfb');
  f.box(0, 0.37, 0.1, 0.13, 0.06, 0.2, glass, unseen);
  f.box(0, 0.4, -0.05, 0.12, 0.05, 0.17, glass, { ...unseen, tilt: [0, 0.5] });
  f.cyl(0, 0.35, -0.13, 0.025, 0.13, glass, { ...unseen, r2: 0.05 });
  f.ball(0, 0.45, 0.14, 0.04, '#ffffff', unseen);
  f.bump(0, 0.35, 0, 0.22, 0.17, 0.36);
};
const teapot = (f) => {
  f.cyl(0, 0, 0, 0.18, 0.05, GOLD);
  f.ball(0, 0.27, 0, 0.27, { tex: 'roses', color: '#ffffff', fit: [3, 1] }, { squash: 0.88 });
  f.cyl(0, 0.46, 0, 0.14, 0.05, GOLD, unseen);
  f.ball(0, 0.54, 0, 0.055, GOLD, unseen);
  f.cyl(0.32, 0.2, 0, 0.07, 0.26, CREAM, { ...unseen, r2: 0.04, tilt: [2, -0.75] });
  [[-0.28, 0.38], [-0.35, 0.31], [-0.35, 0.22], [-0.28, 0.16]].forEach(([x, y]) => f.ball(x, y, 0, 0.04, GOLD, unseen));
  f.bump(0, 0, 0, 0.72, 0.4, 0.2);
};
const spinningWheel = (f) => {
  f.box(0, 0.24, 0, 0.8, 0.06, 0.2, WOOD);
  [[-0.32, 0], [0.32, 0.12], [0.32, -0.12]].forEach(([x, z]) => f.cyl(x, 0, z, 0.03, 0.25, DARK, unseen));
  f.log(0.18, 0.56, 0, 0.27, 0.05, 'z', DARK, { cap: picture('spokes') });
  sides.forEach((a) => f.box(0.18, 0.28, a * 0.06, 0.05, 0.3, 0.03, WOOD, unseen));
  f.cyl(-0.27, 0.3, 0, 0.025, 0.5, WOOD, unseen);
  f.ball(-0.27, 0.78, 0, 0.11, '#ffffff', { ...unseen, squash: 1.4 });
  f.cyl(-0.1, 0.3, 0, 0.06, 0.12, RED, unseen);
  f.bump(0, 0, 0, 0.76, 0.24, 0.24);
  f.bump(-0.27, 0.3, 0, 0.16, 0.6, 0.16);
};
const lute = (f) => {
  f.box(0, 0, -0.02, 0.4, 0.05, 0.3, DARK);
  f.ball(0, 0.32, 0, 0.24, '#d9924a', { squash: 1.15 });
  f.log(0, 0.32, 0.09, 0.19, 0.12, 'z', '#f0c27a', { ...unseen, cap: picture('lutefront') });
  f.box(0, 0.54, 0.05, 0.08, 0.46, 0.06, DARK, unseen);
  f.box(0, 0.98, 0.01, 0.12, 0.16, 0.05, DARK, { ...unseen, tilt: [0, -0.5] });
  sides.forEach((a) => [1.0, 1.07].forEach((y) => f.box(a * 0.08, y, 0, 0.05, 0.025, 0.025, CREAM, unseen)));
  f.bump(0, 0.55, 0.04, 0.12, 0.55, 0.12);
};
const horn = (f) => {
  sides.forEach((a) => (f.box(a * 0.27, 0, 0, 0.06, 0.62, 0.24, DARK), f.ball(a * 0.27, 0.64, 0, 0.05, GOLD, unseen)));
  f.log(0.02, 0.68, 0, 0.03, 0.84, 'x', GOLD, unseen);
  f.cyl(0.41, 0.58, 0, 0.04, 0.2, GOLD, { ...unseen, r2: 0.14, tilt: [2, -Math.PI / 2] });
  f.box(0, 0.3, 0, 0.36, 0.34, 0.03, RED, { ...unseen, sides: { [f.front]: picture('shieldlion'), [f.back]: picture('shieldlion') } });
  f.bump(0.03, 0.28, 0, 0.8, 0.5, 0.12);
};
// Chess pieces, as high as a child
const foot = (f, c, d, r = 0.25) => {
  f.cyl(0, 0, 0, r, 0.1, c);
  f.cyl(0, 0.1, 0, r * 0.84, 0.06, d, { r2: r * 0.7 });
};
const [WHITE, SHADE, BLACK, GREY] = ['#f8efdc', '#dfcfae', '#453c46', '#5f5460'];
const pawn = (f) => {
  foot(f, WHITE, SHADE);
  f.cyl(0, 0.16, 0, 0.17, 0.26, WHITE, { r2: 0.08 });
  f.cyl(0, 0.42, 0, 0.13, 0.05, SHADE);
  f.ball(0, 0.56, 0, 0.14, WHITE);
};
const rook = (f) => {
  foot(f, WHITE, SHADE, 0.27);
  f.cyl(0, 0.16, 0, 0.19, 0.42, PRINT('castlewall', 1, 1), { r2: 0.16 });
  f.cyl(0, 0.58, 0, 0.23, 0.14, WHITE);
  for (let k = 0; k < 6; k++) f.box(Math.cos(k * 1.047) * 0.18, 0.72, Math.sin(k * 1.047) * 0.18, 0.11, 0.1, 0.11, WHITE, unseen);
  f.bump(0, 0.7, 0, 0.38, 0.12, 0.38);
};
const chessKnight = (f) => {
  foot(f, BLACK, GREY, 0.27);
  f.cyl(0, 0.16, -0.02, 0.17, 0.42, BLACK, { r2: 0.13 });
  f.ball(0, 0.68, 0, 0.17, BLACK, { squash: 1.1 });
  f.box(0, 0.56, 0.16, 0.17, 0.19, 0.28, BLACK, { ...unseen, tilt: [0, 0.35] });
  sides.forEach((a) => {
    f.cyl(a * 0.07, 0.82, -0.02, 0.045, 0.14, BLACK, { ...unseen, r2: 0.005, sides: 6 });
    f.ball(a * 0.12, 0.73, 0.11, 0.03, '#ffffff', unseen);
    f.ball(a * 0.07, 0.6, 0.3, 0.02, GREY, unseen);
  });
  [[0.84, -0.12], [0.72, -0.18], [0.58, -0.18], [0.44, -0.17]].forEach(([y, z]) => f.ball(0, y, z, 0.075, GREY, unseen));
  f.bump(0, 0.5, 0.08, 0.2, 0.36, 0.4);
};
const bishop = (f) => {
  foot(f, WHITE, SHADE);
  f.cyl(0, 0.16, 0, 0.17, 0.4, WHITE, { r2: 0.08 });
  f.cyl(0, 0.56, 0, 0.14, 0.05, SHADE);
  f.ball(0, 0.76, 0, 0.15, WHITE, { squash: 1.35 });
  f.box(0.06, 0.74, 0.08, 0.03, 0.2, 0.18, SHADE, { ...unseen, tilt: [2, -0.6] });
  f.ball(0, 0.99, 0, 0.05, SHADE, unseen);
};
const queen = (f) => {
  foot(f, BLACK, GREY, 0.27);
  f.cyl(0, 0.16, 0, 0.19, 0.52, BLACK, { r2: 0.09 });
  f.cyl(0, 0.68, 0, 0.16, 0.05, GREY);
  f.cyl(0, 0.73, 0, 0.11, 0.2, BLACK, { r2: 0.19 });
  for (let k = 0; k < 8; k++) f.ball(Math.cos(k * 0.785) * 0.17, 0.95, Math.sin(k * 0.785) * 0.17, 0.048, GREY, { ...unseen, sides: 7 });
  f.ball(0, 1.02, 0, 0.09, GOLD, unseen);
};
const king = (f) => {
  foot(f, WHITE, SHADE, 0.27);
  f.cyl(0, 0.16, 0, 0.19, 0.56, WHITE, { r2: 0.1 });
  f.cyl(0, 0.72, 0, 0.17, 0.05, SHADE);
  f.cyl(0, 0.77, 0, 0.12, 0.22, WHITE, { r2: 0.18 });
  f.ball(0, 0.99, 0, 0.16, SHADE, { ...unseen, squash: 0.4 });
  f.box(0, 1.03, 0, 0.055, 0.2, 0.05, GOLD, unseen);
  f.box(0, 1.1, 0, 0.17, 0.055, 0.05, GOLD, unseen);
};

// Everything loose at the castle. (What it all means: see the list in house.js.)
export const THINGS = {
  'seat': { name: 'three-legged stool', make: milkingStool, more: [0, 1], at: 'open' },
  'seat-throne': { name: 'little throne', make: throne, more: [0, 1], at: 'wall' },
  'seat-cushions': { name: 'royal cushions', make: royalCushions, more: [0, 1], at: 'open' },
  'knight': { name: 'suit of armor', make: suitOfArmor, more: [0, 2], at: 'wall' },
  'knight-shield': { name: 'shield', make: bigShield, more: [0, 1], at: 'wall' },
  'knight-helmet': { name: 'helmet with a feather', make: helmet, more: [0, 1], at: 'top' },
  'knight-dummy': { name: 'straw man', make: dummy, more: [0, 1], at: 'open' },
  'knight-sword': { name: 'sword in a stone', make: swordInStone, more: [0, 1], at: 'open' },
  'knight-target': { name: 'archery target', make: target, more: [0, 1], at: 'open' },
  'knight-catapult': { name: 'little catapult', make: catapult, more: [0, 1], at: 'open' },
  'knight-balls': { name: 'pile of cannonballs', make: cannonballs, more: [0, 1], at: 'open' },
  'gold-chest': { name: 'chest full of gold', make: chest, more: [0, 1], at: 'wall' },
  'gold-bag': { name: 'bag of coins', make: coinBag, more: [0, 1], at: 'open' },
  'gold-crown': { name: 'crown on a cushion', make: crownOnCushion, more: [0, 1], at: 'open' },
  'gold-goblet': { name: 'giant goblet', make: goblet, more: [0, 1], at: 'top' },
  'gold-harp': { name: 'golden harp', make: harp, more: [0, 1], at: 'wall' },
  'food-pot': { name: 'pot of soup', make: pot({ tex: 'plain', color: '#e07b2e' }, (f) => (f.cyl(0.1, 0.42, 0.02, 0.022, 0.5, WOOD, { ...unseen, tilt: [2, -0.4] }), [[-0.1, 0.08], [0.06, 0.14], [-0.02, -0.12]].forEach(([x, z]) => f.ball(x, 0.55, z, 0.05, LIME, unseen)))), more: [0, 1], at: 'open' },
  'food-cheese': { name: 'wheels of cheese', make: cheese, more: [0, 1], at: 'top' },
  'food-roast': { name: 'roast turkey', make: roast, more: [0, 1], at: 'top' },
  'food-bread': { name: 'basket of bread', make: breadBasket, more: [0, 1], at: 'top' },
  'food-pumpkin': { name: 'pumpkin', make: pumpkin, more: [0, 1], at: 'open' },
  'food-jug': { name: 'milk jug', make: jug, more: [0, 1], at: 'top' },
  'food-barrel': { name: 'barrel', make: T.barrel('#a8683c'), more: [0, 2], at: 'wall' },
  'magic-pot': { name: 'witch’s cauldron', make: pot(glow('#7dea5a'), (f) => [[-0.12, 0.06, 0.09], [0.1, 0.1, 0.07], [0.02, -0.12, 0.08], [0.16, -0.08, 0.05]].forEach(([x, z, r]) => f.ball(x, 0.56, z, r, glow('#a6f77f'), { ...unseen, sides: 9 }))), more: [0, 1], at: 'open' },
  'magic-hat': { name: 'wizard’s hat', make: wizardHat, more: [0, 1], at: 'top' },
  'magic-potion': { name: 'magic potion', make: potion, more: [0, 1], at: 'top' },
  'magic-book': { name: 'spell book', make: spellBook, more: [0, 1], at: 'open' },
  'magic-broom': { name: 'flying broom', make: broom, more: [0, 1], at: 'wall' },
  'magic-cat': { name: 'black cat', make: cat, more: [0, 1], at: 'open' },
  'horse': { name: 'rocking horse', make: rockingHorse, more: [0, 1], at: 'open' },
  'horse-hay': { name: 'bale of hay', make: T.hayBale, more: [0, 1], at: 'wall' },
  'horse-saddle': { name: 'saddle', make: saddle, more: [0, 1], at: 'open' },
  'horse-wheel': { name: 'cart wheel', make: cartWheel, more: [0, 1], at: 'wall' },
  'horse-apples': { name: 'bucket of apples', make: appleBucket, more: [0, 1], at: 'open' },
  'plant': { name: 'rose bush', make: roseBush, more: [0, 2], at: 'wall' },
  'plant-tree': { name: 'little round tree', make: topiary, more: [0, 1], at: 'wall' },
  'garden-frog': { name: 'frog king', make: frogKing, more: [0, 1], at: 'open' },
  'garden-gnome': { name: 'garden gnome', make: gnome, more: [0, 1], at: 'open' },
  'plant-toadstools': { name: 'toadstools', make: toadstools, more: [0, 1], at: 'open' },
  'garden-swan': { name: 'swan with a crown', make: swan, more: [0, 1], at: 'open' },
  'dragon': { name: 'baby dragon', make: babyDragon, more: [0, 1], at: 'open' },
  'dragon-egg': { name: 'purple dragon egg', make: dragonEgg('#b78cf0'), more: [0, 1], at: 'open' },
  'dragon-red': { name: 'red dragon egg', make: dragonEgg('#f07a6a'), more: [0, 1], at: 'open' },
  'dragon-bones': { name: 'pile of bones', make: bones, more: [0, 1], at: 'open' },
  'dragon-crystals': { name: 'magic crystals', make: crystals, more: [0, 1], at: 'open' },
  'light-candles': { name: 'candles', make: candles, more: [0, 1], at: 'wall' },
  'light': { name: 'lantern', make: T.lantern(IRON), more: [0, 1], at: 'open' },
  'light-fire': { name: 'basket of fire', make: brazier, more: [0, 1], at: 'open' },
  'royal-mirror': { name: 'magic mirror', make: magicMirror, more: [0, 1], at: 'wall' },
  'royal-slipper': { name: 'glass slipper', make: slipper, more: [0, 1], at: 'open' },
  'royal-teapot': { name: 'giant teapot', make: teapot, more: [0, 1], at: 'top' },
  'royal-wheel': { name: 'spinning wheel', make: spinningWheel, more: [0, 1], at: 'open' },
  'royal-lute': { name: 'lute', make: lute, more: [0, 1], at: 'open' },
  'royal-trumpet': { name: 'trumpet on a stand', make: horn, more: [0, 1], at: 'open' },
  'chess-pawn': { name: 'white pawn', make: pawn, more: [0, 2], at: 'open' },
  'chess-rook': { name: 'white rook', make: rook, more: [0, 1], at: 'open' },
  'chess-knight': { name: 'black knight', make: chessKnight, more: [0, 1], at: 'open' },
  'chess-bishop': { name: 'white bishop', make: bishop, more: [0, 1], at: 'open' },
  'chess-queen': { name: 'black queen', make: queen, more: [0, 1], at: 'open' },
  'chess-king': { name: 'white king', make: king, more: [0, 1], at: 'open' },
  'cone': { name: 'traffic cone', make: T.trafficCone, more: [1, 2], at: 'open' },
};

export default function castle() {
  const b = building(ROOMS, LINKS, { height: H, out: '#a79f92' });
  const { box, cyl, log, ball, roof, bump, bumpRound, facing, angled, hang, rug, line } = b;
  const { stall } = outdoors(b);
  const loose = b.loose(THINGS);

  // Something round and low that gets smaller toward the top, like a rock or a heap of gold
  const heap = (x, z, r, h, y = 0, look = '#6a6085', top = 0.8, n = 8) => {
    const gold = (u, v) => ({ tex: 'coins', color: '#ffffff', fit: [Math.round(u / 0.8), v / 0.8] });
    cyl(x, y, z, r, h, look === 'gold' ? gold(6.28 * r, h) : look, { solid: false, r2: r * top, sides: n, ...(look === 'gold' && { cap: gold(2 * r, 2 * r) }) });
    [0, 1].forEach((k) => bumpRound(x, y + (h / 2) * k, z, r * (1 - (1 - top) * (0.1 + k * 0.5)), h / 2, Math.max(5, Math.round(r * 7))));
  };
  // A board on the wall or a flat cupboard. tex: its front
  const cupboard = (x, z, dir, w, tex, { h = 2, d = 0.42, wood = DARK, top = WOOD, n = 1 } = {}) => {
    const f = facing(x, z, dir);
    f.box(0, 0, 0, w, h, d, wood, { sides: { [f.front]: { tex, fit: [n, 1] } } });
    f.box(0, h, 0, w + 0.06, 0.08, d + 0.05, top);
  };
  const candle = (x, y, z, h = 0.16) => {
    cyl(x, y, z, 0.03, h, '#fffaf0', { ...unseen, sides: 7 });
    ball(x, y + h + 0.04, z, 0.032, glow('#ffc94a'), { ...unseen, squash: 1.7, sides: 6 });
  };
  // A fire on the wall, out of reach
  const torch = (x, z, dir) => {
    const f = facing(x, z, dir);
    f.cyl(0, 2.1, 0.16, 0.03, 0.3, DARK, { ...unseen, r2: 0.05 });
    f.box(0, 2.16, 0.1, 0.05, 0.05, 0.12, IRON, unseen);
    f.cyl(0, 2.4, 0.16, 0.075, 0.1, IRON, { ...unseen, r2: 0.09 });
    f.cyl(0, 2.48, 0.16, 0.08, 0.24, glow('#ff8a2e'), { ...unseen, r2: 0.01, sides: 7 });
    f.cyl(0, 2.48, 0.16, 0.045, 0.16, glow('#ffd76a'), { ...unseen, r2: 0.01, sides: 7 });
  };

  // ---- the great hall: a throne, a feast, and candles in the air
  box(11.7, 0, 0.98, 3.6, 0.18, 1.8, '#d8cdb8');
  box(11.7, 0.18, 0.78, 2.5, 0.18, 1.4, '#e6dcc8');
  box(11.7, 0, 0.98, 1.5, 0.188, 1.82, RED, unseen);
  box(11.7, 0.18, 0.79, 1.5, 0.188, 1.44, RED, unseen);
  rug(11.7, 4.15, 1.5, 4.5, 'redrunner', GOLD);
  const seat = facing(11.7, 0.56);
  seat.box(0, 0.36, 0, 1.0, 0.5, 0.8, GOLD);
  seat.box(0, 0.86, 0.06, 0.74, 0.1, 0.66, RED);
  seat.box(0, 0.36, -0.36, 1.1, 1.75, 0.16, GOLD);
  seat.box(0, 1.0, -0.272, 0.8, 0.96, 0.02, picture('thronevelvet'), unseen);
  sides.forEach((a) => {
    seat.box(a * 0.44, 0.86, 0.02, 0.14, 0.28, 0.76, GOLD);
    seat.ball(a * 0.44, 1.16, 0.36, 0.09, GOLD, unseen);
    seat.ball(a * 0.5, 2.13, -0.36, 0.1, RED, unseen);
  });
  crown(seat, 0, 2.1, -0.3, 0.24, 0.36, 8);
  bump(11.7, 2.1, 0.24, 1.1, 0.4, 0.3);
  hang(11.7, 0, 0, 0.42, 3.2, 2.6, 'thronecloth', GOLD);
  const feast = (x, z, foods) => {
    box(x, 0, z, 1.0, 0.72, 2.6, WINE, { sides: Object.fromEntries([0, 1, 4, 5].map((i) => [i, { tex: 'tablecloth', fit: [i < 2 ? 3 : 1, 1] }])) });
    box(x, 0.72, z, 1.04, 0.03, 2.64, CREAM);
    line(z - 1.0, z + 1.0, 4).forEach((q) => sides.forEach((a) => {
      cyl(x + a * 0.33, 0.75, q, 0.11, 0.02, GOLD, { ...unseen, sides: 12 });
      cyl(x + a * 0.2, 0.75, q + 0.2, 0.03, 0.12, STEEL, { ...unseen, r2: 0.045, sides: 8 });
    }));
    foods.forEach(([q, c, r, s]) => ball(x, 0.75 + r * s * 0.7, z + q, r, c, { ...unseen, squash: s, sides: 10 }));
    [-0.85, 0.85].forEach((q) => candle(x, 0.75, z + q, 0.2));
    // The candles above it
    cyl(x, 2.42, z, 0.55, 0.05, DARK, { solid: false, sides: 16, cap: DARK });
    cyl(x, 2.47, z, 0.014, H - 2.47, IRON, { ...unseen, sides: 5 });
    for (let k = 0; k < 6; k++) candle(x + Math.cos(k * 1.047) * 0.47, 2.47, z + Math.sin(k * 1.047) * 0.47, 0.13);
  };
  feast(8.75, 3.9, [[-0.45, '#c0713a', 0.17, 0.8], [0.1, '#d99a55', 0.12, 0.9], [0.5, RED, 0.09, 1]]);
  feast(14.4, 3.9, [[-0.5, '#e57a2c', 0.15, 0.85], [0.0, LIME, 0.1, 1], [0.5, '#c0713a', 0.18, 0.75]]);
  const hearth = facing(6.87, 1.06, 3);
  hearth.box(0, 0, 0, 1.75, 1.35, 0.58, paper('castlewall'), { sides: { [hearth.front]: lit('fireplace') } });
  hearth.box(0, 1.35, 0, 1.9, 0.1, 0.66, DARK);
  hearth.box(0, 1.45, -0.05, 1.2, H - 1.45, 0.46, paper('castlewall'));
  hang(8.6, 0, 0, 0.8, 1.05, 2.0, lit('glassknight'), STONE);
  hang(14.6, 0, 0, 0.8, 1.05, 2.0, lit('glassrose'), STONE);
  hang(16.1, 0, 0, 0.8, 1.05, 2.0, lit('glassknight'), STONE);
  hang(8.6, 6.5, 2, 0.5, 1.2, 2.2, 'bannerlion', null);
  hang(14.9, 6.5, 2, 0.5, 1.2, 2.2, 'bannerdragon', null);
  hang(17, 2.4, 1, 0.8, 2.3, 1.7, 'unicorn', GOLD);
  hang(6.5, 5.15, 3, 0.7, 1.2, 1.7, 'kingportrait', GOLD);
  loose('knight', 9.55, 0.48);
  loose('knight', 13.9, 0.48);
  loose('seat', 7.86, 4.5);
  loose('seat-cushions', 13.5, 3.2);
  loose('seat', 13.5, 4.7);
  loose('seat-throne', 16.54, 2.7, 1);
  loose('royal-lute', 7.42, 6.04);
  loose('royal-trumpet', 9.4, 6.04, 2);
  loose('gold-harp', 16.08, 0.5);
  loose('light-candles', 13.5, 6.03, 2);
  loose('light-fire', 10.1, 2.5);

  // ---- the armory
  cupboard(2.35, 0.23, 0, 2.4, 'swordrack', { h: 1.9, d: 0.3 });
  cupboard(5.0, 0.23, 0, 2.4, 'spearrack', { h: 1.9, d: 0.3 });
  const forge = facing(0.55, 0.9, 3);
  forge.box(0, 0, 0, 1.6, 0.8, 0.94, paper('castlewall'));
  forge.box(0, 0.8, 0.03, 1.2, 0.03, 0.62, '#4a4048', { ...unseen, sides: { 2: lit('coals') } });
  forge.box(0, 1.75, 0, 1.6, H - 1.75, 0.94, paper('castlewall'));
  cyl(1.95, 0, 1.75, 0.24, 0.46, DARK, { cap: picture('treerings') });
  box(1.95, 0.46, 1.75, 0.2, 0.12, 0.2, IRON);
  box(1.95, 0.58, 1.75, 0.56, 0.14, 0.2, IRON);
  cyl(2.16, 0.58, 1.75, 0.09, 0.13, IRON, { ...unseen, r2: 0.05, tilt: [2, -1.57] });
  const cannon = facing(4.0, 2.75, 1);
  cannon.cyl(0, 0.05, 0.06, 0.18, 1.35, IRON, { ...unseen, r2: 0.14, tilt: [0, 1.4] });
  cannon.log(0, 0.84, 0.72, 0.17, 0.1, 'z', AMBER, unseen);
  cannon.ball(0, 0.62, -0.64, 0.13, AMBER, unseen);
  cannon.box(0, 0.2, -0.3, 0.3, 0.26, 0.9, WOOD);
  sides.forEach((a) => cannon.log(a * 0.26, 0.36, 0, 0.36, 0.1, 'x', DARK, { cap: picture('spokes') }));
  cannon.bump(0, 0.4, 0.06, 0.34, 0.52, 1.4);
  hang(0, 5.4, 3, 0.7, 1.5, 1.5, 'bullseye', DARK);
  hang(1.9, 6.5, 2, 0.6, 2.3, 1.8, 'wanteddragon', DARK);
  hang(6.5, 5.2, 1, 0.6, 1.2, 1.7, 'bannerlion', null);
  loose('knight-dummy', 1.5, 4.4);
  loose('knight-balls', 5.4, 1.35);
  loose('knight-shield', 3.67, 0.62);
  loose('knight-helmet', 3.3, 4.4);
  loose('knight-sword', 5.2, 4.5);
  loose('knight-target', 0.65, 5.58, 3);
  loose('knight-catapult', 2.6, 5.6, 1);
  loose('light', 6.04, 6.04);
  loose('food-barrel', 0.5, 2.35, 3);
  loose('cone', 0.55, 3.5);

  // ---- the royal bedroom
  const bed = facing(18.12, 1.2);
  bed.box(0, 0, 0, 2.06, 0.32, 2.24, GOLD, { sides: { 0: PRINT('lilytile', 7, 1), 4: PRINT('lilytile', 6, 1) } });
  bed.box(0, 0.32, 0.05, 1.94, 0.26, 2.12, '#ffffff', { sides: { 2: picture('royalquilt'), 0: PRINT('fringe', 5, 1), 4: PRINT('fringe', 5, 1) } });
  bed.box(0, 0, -1.07, 2.06, 1.92, 0.1, GOLD, { sides: { [bed.front]: picture('headboard') } });
  sides.forEach((a) => {
    bed.box(a * 0.46, 0.58, -0.78, 0.78, 0.16, 0.42, '#ffffff');
    bed.cyl(a * 0.88, 0.32, 1.04, 0.045, 1.6, GOLD);
    bed.ball(a * 0.98, 2.15, 1.08, 0.07, GOLD, unseen);
  });
  bed.box(0, 1.92, 0, 2.12, 0.18, 2.3, WINE, { sides: { 0: PRINT('fringe', 4, 1), 4: PRINT('fringe', 4, 1) } });
  box(19.55, 0, 0.37, 0.56, 0.6, 0.54, '#ffffff', { sides: { 4: picture('smalldrawers') } });
  cyl(19.55, 0.6, 0.37, 0.08, 0.2, GOLD);
  cyl(19.55, 0.78, 0.37, 0.19, 0.24, glow('#ffe2ef'), { ...unseen, r2: 0.1 });
  cupboard(21.52, 0.37, 0, 1.72, 'wardrobe', { h: 2.1, d: 0.56, wood: '#ffffff', top: GOLD });
  box(22.15, 0, 4.9, 0.54, 0.74, 1.5, '#ffffff', { sides: { 1: { tex: 'smalldrawers', fit: [2, 1] } } });
  box(22.15, 0.74, 4.9, 0.58, 0.05, 1.56, GOLD);
  hang(22.5, 4.9, 1, 0.95, 1.1, 1.3, 'royalmirror', GOLD);
  [[4.4, PINK], [4.58, '#8fd0ea'], [5.4, GOLD]].forEach(([z, c]) => (cyl(22.2, 0.79, z, 0.045, 0.12, c, unseen), ball(22.2, 0.95, z, 0.035, '#ffffff', unseen)));
  // A castle in the castle, for dolls
  box(17.6, 0, 6.09, 0.98, 1.0, 0.62, '#ffffff', { sides: { 5: picture('dollcastle'), 0: { tex: 'dollcastle', fit: [0.5, 1] } } });
  [17.3, 17.9].forEach((x) => cyl(x, 1.0, 6.14, 0.13, 0.3, '#f7c6da'));
  [17.3, 17.9].forEach((x) => cyl(x, 1.3, 6.14, 0.17, 0.3, PURPLE, { r2: 0.01 }));
  rug(20.5, 3.9, 2.4, 1.8, 'crownrug', GOLD);
  hang(19.92, 0, 0, 1.2, 1.14, 1.1, 'queenportrait', GOLD);
  hang(21.3, 6.5, 2, 0.95, 1.2, 1.7, lit('glassrose'), '#ffffff');
  loose('royal-mirror', 20.22, 0.5);
  loose('royal-slipper', 20.9, 2.9);
  loose('royal-teapot', 20.9, 4.7);
  loose('horse', 21.58, 6.04, 1);
  loose('royal-wheel', 18.6, 3.3);
  loose('plant', 20.5, 6.04, 2);
  loose('magic-cat', 19.9, 1.7);

  // ---- the wizard's tower
  cupboard(24.35, 0.29, 0, 2.6, 'spellbooks');
  cupboard(27.71, 3.7, 1, 2.6, 'potionshelf');
  const desk = facing(25.15, 4.25);
  desk.box(0, 0, 0, 1.7, 0.74, 0.82, DARK, { sides: { [desk.front]: picture('stardrawers'), [desk.back]: picture('stardrawers') } });
  desk.box(0, 0.74, 0, 1.8, 0.05, 0.92, WOOD);
  desk.cyl(-0.5, 0.79, 0, 0.12, 0.08, GOLD, unseen);
  desk.ball(-0.5, 1.0, 0, 0.16, glow('#c9a6ff'), unseen);
  desk.bump(-0.5, 0.79, 0, 0.26, 0.36, 0.26);
  desk.box(0.25, 0.79, 0.05, 0.56, 0.04, 0.4, CREAM, { ...unseen, sides: { 2: picture('starchart') } });
  [0.68, 0.76].forEach((x, i) => candle(25.15 + x, 0.79, 4.1 + i * 0.2, 0.14 + i * 0.08));
  // A telescope that looks at the moon
  cyl(27.05, 0, 0.98, 0.86, 0.2, NAVY, { solid: false, sides: 18, cap: picture('magiccircle') });
  bumpRound(27.05, 0, 0.98, 0.86, 0.2, 7);
  cyl(27.05, 0.2, 0.98, 0.14, 0.62, DARK, { r2: 0.09 });
  const scope = angled(27.05, 0.98, 3.9);
  scope.cyl(0, 0.42, 0, 0.12, 1.05, GOLD, { ...unseen, r2: 0.15, tilt: [1, 0] });
  scope.ball(0, 1.5, 0, 0.16, '#9fd8f0', { ...unseen, squash: 0.4 });
  bump(27.05, 0.8, 0.98, 0.3, 0.76, 0.3);
  rug(24.6, 2.1, 2.3, 2.3, 'magiccircle', PURPLE);
  hang(22.5, 5.0, 3, 0.7, 1.6, 1.8, 'starchart', GOLD);
  hang(24.0, 6.5, 2, 0.7, 1.9, 1.6, 'moonpicture', GOLD);
  [[23.6, 2.55, 4.6, 0.2, '#f08a3c'], [25.4, 2.65, 2.4, 0.26, '#5fc3bd'], [26.6, 2.6, 5.4, 0.18, PINK]].forEach(([x, y, z, r, c], i) => {
    ball(x, y, z, r, c, { ...unseen, sides: 14 });
    if (i < 2) cyl(x, y - 0.02, z, r * 1.7, 0.03, GOLD, { solid: false, sides: 18 });
    cyl(x, y + r * 0.9, z, 0.008, H - y - r * 0.9, '#ffffff', { ...unseen, sides: 5 });
  });
  [[23.1, 2.7, 1.2], [26.9, 2.75, 3.4], [24.6, 2.75, 5.8]].forEach(([x, y, z]) => {
    ball(x, y, z, 0.07, glow('#ffe27a'), { ...unseen, sides: 6 });
    cyl(x, y + 0.05, z, 0.006, H - y - 0.05, '#ffffff', { ...unseen, sides: 5 });
  });
  loose('magic-pot', 24.6, 2.1);
  loose('magic-book', 25.98, 1.9);
  loose('magic-hat', 22.96, 6.04);
  loose('magic-potion', 27.45, 5.6, 1);
  loose('magic-broom', 22.96, 4.0, 3);
  loose('magic-cat', 22.96, 0.95);
  loose('light-candles', 24.4, 6.04, 2);
  loose('seat', 25.2, 5.15);

  // ---- the stable: two horses at home, and a coach made of a pumpkin
  const horse = (z, coat, mane, blaze) => {
    const f = facing(0.53, z, 3);
    f.box(0, 0, 0, 1.76, 2.05, 0.9, DARK, { sides: { [f.front]: picture('horsebox') } });
    f.box(0, 2.05, 0, 1.8, 0.1, 0.96, WOOD);
    f.cyl(0, 1.02, 0.42, 0.21, 0.66, coat, { ...unseen, r2: 0.15, tilt: [0, 0.6] });
    f.ball(0, 1.62, 0.68, 0.19, coat, unseen);
    f.box(0, 1.3, 0.8, 0.22, 0.24, 0.3, coat, { ...unseen, tilt: [0, 0.5] });
    f.box(0, 1.24, 0.92, 0.23, 0.17, 0.14, blaze, { ...unseen, tilt: [0, 0.5] });
    sides.forEach((a) => {
      f.cyl(a * 0.09, 1.76, 0.62, 0.05, 0.17, coat, { ...unseen, r2: 0.01, sides: 7 });
      f.ball(a * 0.14, 1.64, 0.79, 0.034, INK, unseen);
      f.ball(a * 0.06, 1.3, 1.0, 0.018, INK, unseen);
    });
    [[1.82, 0.62], [1.72, 0.5], [1.58, 0.42], [1.42, 0.36]].forEach(([y, q]) => f.ball(0, y, q, 0.11, mane, { ...unseen, sides: 9 }));
    f.bump(0, 1.05, 0.66, 0.42, 0.75, 0.72);
  };
  horse(7.78, '#f6efe2', AMBER, PINK);
  horse(9.62, '#8f5a36', INK, CREAM);
  const coach = facing(3.95, 10.35);
  coach.box(0, 0.4, 0, 0.7, 0.12, 2.3, GOLD);
  coach.ball(0, 1.18, -0.1, 0.8, { tex: 'pumpkinskin', color: '#ffffff', fit: [8, 1] }, { ...unseen, squash: 0.92, sides: 20 });
  coach.cyl(0, 1.86, -0.1, 0.09, 0.22, GREEN, { ...unseen, r2: 0.05 });
  sides.forEach((a) => {
    coach.box(a * 0.79, 0.9, -0.1, 0.07, 0.62, 0.56, picture('coachwindow'), unseen);
    [-0.82, 0.78].forEach((z) => coach.log(a * 0.56, 0.38, z, 0.38, 0.09, 'x', GOLD, { ...unseen, cap: picture('goldwheel') }));
    coach.ball(a * 0.3, 0.98, 1.16, 0.075, glow('#ffe39a'), unseen);
    coach.box(a * 0.3, 0.52, 1.12, 0.05, 0.4, 0.05, GOLD, unseen);
  });
  coach.box(0, 0.52, 0.92, 0.62, 0.26, 0.4, WINE);
  coach.bump(0, 0, 0, 1.24, 0.6, 2.4);
  coach.bump(0, 0.6, -0.1, 1.56, 1.35, 1.5);
  box(5.86, 0, 7.14, 1.1, 0.62, 1.1, { tex: 'straw', fit: [2, 1] });
  box(5.92, 0.62, 7.06, 0.95, 0.4, 0.9, { tex: 'straw', fit: [2, 1] });
  hang(4.9, 13, 2, 0.8, 2.2, 1.6, 'tackboard', DARK);
  hang(2.4, 6.5, 0, 0.8, 1.6, 1.6, 'horsepicture', WOOD);
  loose('horse-hay', 5.58, 12.54, 2);
  loose('horse-hay', 0.55, 11.25, 3);
  loose('horse-saddle', 2.2, 8.7, 3);
  loose('horse-wheel', 4.4, 12.55, 2);
  loose('horse-apples', 1.75, 10.6);
  loose('horse', 5.55, 11.2, 1);
  loose('food-barrel', 0.5, 12.54, 3);
  loose('light', 2.4, 6.96);

  // ---- the courtyard: chess with pieces as high as a child
  rug(11.7, 9.8, 4.1, 4.1, 'chessboard', '#8a6a4a');
  // The well
  cyl(7.28, 0, 7.28, 0.54, 0.62, PRINT('castlewall', 2, 1), { solid: false, sides: 16, cap: { tex: 'plain', color: '#4f9fce' } });
  cyl(7.28, 0.56, 7.28, 0.6, 0.1, '#d8cdb8', { solid: false, sides: 16, cap: { tex: 'plain', color: '#4f9fce' } });
  bumpRound(7.28, 0, 7.28, 0.58, 0.66, 5);
  sides.forEach((a) => box(7.28 + a * 0.5, 0.66, 7.28, 0.09, 1.3, 0.09, DARK));
  log(7.28, 1.6, 7.28, 0.06, 1.0, 'x', WOOD, unseen);
  cyl(7.28, 1.05, 7.28, 0.012, 0.5, CREAM, { ...unseen, sides: 5 });
  cyl(7.28, 0.84, 7.28, 0.12, 0.22, WOOD, { ...unseen, r2: 0.15 });
  roof(7.28, 1.92, 7.28, 1.4, 0.42, 1.24, 'x', { tex: 'rooftiles', color: '#e2604a', fit: [2, 1] }, { end: '#faeed6' });
  stall(15.2, 7.24, 0, 1.9, {
    awning: 'blueawning', sign: 'signpretzels', front: PRINT('woodpanels', 3, 1), back: PRINT('pretzels', 2, 1), dark: BLUE,
    goods: (f) => [-0.6, -0.2, 0.2, 0.6].forEach((x, i) => (f.log(x, 0.97, 0.05, 0.13, 0.05, 'z', '#c07a3a', { ...unseen, cap: picture('pretzel') }), i % 2 && f.ball(x + 0.2, 0.97, 0.15, 0.07, RED, { ...unseen, sides: 9 }))),
  });
  // A hero on a horse
  const hero = facing(15.35, 12.44, 2);
  hero.box(0, 0, 0, 1.5, 0.8, 0.88, STONE, { sides: { [hero.front]: picture('plaque') } });
  hero.box(0, 0.8, 0, 1.6, 0.08, 0.92, '#d8cdb8');
  const bronze = '#5fa596';
  hero.ball(-0.24, 1.42, 0, 0.23, bronze, unseen);
  hero.ball(0.2, 1.42, 0, 0.23, bronze, unseen);
  hero.log(0, 1.42, 0, 0.215, 0.44, 'x', bronze, unseen);
  [[-0.32, 0.1], [-0.3, -0.1], [0.24, -0.1]].forEach(([x, z]) => hero.cyl(x, 0.88, z, 0.055, 0.42, bronze, unseen));
  hero.box(0.42, 1.2, 0.1, 0.3, 0.09, 0.09, bronze, { ...unseen, tilt: [2, 0.4] });
  hero.cyl(0.36, 1.48, 0, 0.14, 0.42, bronze, { ...unseen, r2: 0.1, tilt: [2, -0.5] });
  hero.box(0.58, 1.86, 0, 0.32, 0.17, 0.16, bronze, { ...unseen, tilt: [2, -0.4] });
  hero.ball(0.47, 1.93, 0, 0.12, bronze, unseen);
  hero.cyl(0, 1.6, 0, 0.13, 0.42, bronze, { ...unseen, r2: 0.16 });
  hero.ball(0, 2.16, 0, 0.13, bronze, unseen);
  hero.box(0.05, 2.14, 0, 0.18, 0.03, 0.2, '#3f7d70', unseen);
  hero.log(0.2, 1.9, 0.16, 0.05, 0.4, 'x', bronze, unseen);
  hero.box(0.4, 1.86, 0.16, 0.04, 0.62, 0.03, GOLD, unseen);
  hero.box(-0.12, 1.66, 0.19, 0.3, 0.36, 0.05, picture('shieldlion'), unseen);
  hero.ball(-0.48, 1.42, 0, 0.1, '#3f7d70', { ...unseen, squash: 1.8 });
  hero.bump(0, 0.88, 0, 1.3, 0.85, 0.5);
  hero.bump(0.1, 1.73, 0.04, 0.9, 0.62, 0.42);
  // A cart, on its way to the kitchen
  box(7.4, 0, 12.44, 1.6, 0.46, 0.94, DARK);
  box(7.4, 0.46, 12.44, 1.66, 0.34, 0.96, WOOD, { sides: { 5: PRINT('woodpanels', 5, 1), 0: PRINT('woodpanels', 3, 1) } });
  [-0.45, 0.45].forEach((x) => log(7.4 + x, 0.35, 11.91, 0.35, 0.1, 'z', DARK, { cap: picture('spokes') }));
  [-0.44, 0.06, 0.5].forEach((x, i) => ball(7.4 + x, 0.92, 12.46, 0.27, ['#e57a2c', LIME, '#f08a3c'][i], { ...unseen, squash: 0.9, sides: 12 }));
  bump(7.4, 0.8, 12.46, 1.4, 0.32, 0.46);
  hang(9.55, 6.5, 0, 0.5, 1.1, 2.2, 'bannerlion', null);
  hang(13.75, 6.5, 0, 0.5, 1.1, 2.2, 'bannerdragon', null);
  hang(13.5, 13, 2, 0.5, 1.1, 2.2, 'bannercrown', null);
  torch(10.3, 6.5, 0);
  torch(13.1, 6.5, 0);
  torch(8.7, 13, 2);
  torch(12.7, 13, 2);
  loose('chess-king', 10.2, 8.35);
  loose('chess-queen', 11.25, 8.35);
  loose('chess-rook', 13.25, 8.35);
  loose('chess-knight', 12.75, 10.85);
  loose('chess-bishop', 10.7, 10.85);
  loose('chess-pawn', 11.7, 9.8);
  loose('chess-pawn', 9.7, 9.8);
  loose('chess-pawn', 13.75, 9.35);
  loose('light-fire', 8.6, 10.95);
  loose('plant-tree', 9.4, 6.96);
  loose('food-pumpkin', 16.0, 8.35);
  loose('royal-trumpet', 13.4, 12.54, 2);
  loose('food-barrel', 13.55, 6.96);
  loose('knight-dummy', 15.3, 10.4);
  loose('knight-shield', 16.54, 11.35, 1);

  // ---- the rose garden: hedges around a fountain
  const bushes = (x0, x1, z0, z1) => box((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, 1.0, z1 - z0, paper('trimhedge'));
  sides.forEach((a) =>
    sides.forEach((c) => {
      const [x0, x1] = a < 0 ? [20.2, 22.05] : [23.35, 25.2];
      const [z0, z1] = c < 0 ? [7.86, 8.26] : [11.24, 11.64];
      bushes(x0, x1, z0, z1);
      bushes(a < 0 ? 20.2 : 24.8, a < 0 ? 20.6 : 25.2, c < 0 ? 8.26 : 10.4, c < 0 ? 9.1 : 11.24);
      const [x, z] = [a < 0 ? 20.4 : 25.0, (z0 + z1) / 2];
      ball(x, 1.2, z, 0.27, LEAVES, unseen);
      ball(x, 1.5, z, 0.09, RED, { ...unseen, sides: 8 });
    })
  );
  const [px, pz] = [22.7, 9.75];
  cyl(px, 0, pz, 0.66, 0.36, '#e9e2d2', { solid: false, sides: 18, cap: { tex: 'plain', color: '#7fd0ea' } });
  cyl(px, 0.32, pz, 0.7, 0.07, '#ffffff', { solid: false, sides: 18, cap: { tex: 'plain', color: '#7fd0ea' } });
  bumpRound(px, 0, pz, 0.68, 0.39, 5);
  cyl(px, 0.36, pz, 0.12, 0.5, '#ffffff', { r2: 0.08 });
  cyl(px, 0.84, pz, 0.14, 0.12, '#ffffff', { r2: 0.4, cap: { tex: 'plain', color: '#7fd0ea' } });
  cyl(px, 0.94, pz, 0.06, 0.26, '#ffffff');
  for (let k = 0; k < 6; k++) {
    const [c, s] = [Math.cos(k * 1.047), Math.sin(k * 1.047)];
    [[0.12, 1.32], [0.22, 1.34], [0.32, 1.22], [0.38, 1.05]].forEach(([r, y]) => ball(px + c * r, y, pz + s * r, 0.035, '#c5edf9', { ...unseen, sides: 6 }));
  }
  // A tree in a corner. dx, dz: the way its branches grow, away from the walls
  const blossom = (x, z, dx, dz) => {
    cyl(x, 0, z, 0.15, 2.0, BROWN, { r2: 0.1 });
    [[0.32, 2.6, 0.32, 0.6], [0.85, 2.36, 0.22, 0.4], [0.22, 2.36, 0.85, 0.4], [0.72, 2.3, 0.72, 0.36]].forEach(([a, y, c, r], i) => ball(x + dx * a, y, z + dz * c, r, i % 2 ? '#ffc2d6' : '#ffacc8', { ...unseen, squash: 0.75, sides: 12 }));
  };
  blossom(27.6, 6.95, -1, 1);
  blossom(27.6, 12.6, -1, -1);
  blossom(17.45, 6.95, 1, 1);
  const swing = facing(27.6, 9.75, 1);
  swing.box(0, 0.34, 0.02, 1.8, 0.1, 0.56, '#ffffff');
  swing.box(0, 0.44, -0.24, 1.8, 0.62, 0.08, '#ffffff', { sides: { [swing.front]: picture('heartbench') } });
  swing.box(0, 0, 0, 1.7, 0.34, 0.5, '#ffffff', { sides: { [swing.front]: { tex: 'lilytile', fit: [4, 1] } } });
  hang(22.0, 6.5, 0, 0.75, 1.9, 1.6, 'swanpicture', '#ffffff');
  hang(20.9, 13, 2, 0.75, 1.9, 1.6, 'butterflies', '#ffffff');
  hang(17, 12.0, 3, 0.7, 1.1, 1.6, 'frogpicture', '#ffffff');
  loose('plant', 17.46, 8.2, 3);
  loose('plant-tree', 17.46, 11.45, 3);
  loose('garden-frog', 20.98, 8.64);
  loose('garden-swan', 24.42, 10.86, 1);
  loose('plant-toadstools', 24.42, 8.64);
  loose('garden-gnome', 20.98, 10.86);
  loose('plant', 26.3, 8.35);
  loose('plant-tree', 22.7, 6.96);
  loose('garden-gnome', 19.0, 9.9, 3);
  loose('plant', 22.7, 12.54, 2);
  loose('royal-teapot', 26.2, 10.9);
  loose('garden-frog', 19.75, 11.1);
  loose('light', 26.35, 12.54);

  // ---- the kitchen
  const oven = facing(3.4, 19.43, 2);
  oven.box(0, 0, 0, 2.7, 1.75, 0.98, paper('castlewall'), { sides: { [oven.front]: lit('bighearth') } });
  oven.box(0, 1.75, 0.02, 2.9, 0.14, 1.06, DARK);
  oven.box(0, 1.89, -0.1, 1.7, H - 1.89, 0.78, paper('castlewall'));
  const bread = facing(0.6, 17.4, 3);
  bread.box(0, 0, 0, 1.4, 1.3, 1.04, '#c9764f', { sides: { [bread.front]: lit('breadoven') } });
  bread.cyl(0, 1.3, -0.05, 0.46, 0.3, '#c9764f', { r2: 0.2 });
  bread.box(0, 1.55, -0.2, 0.36, H - 1.55, 0.36, '#b5654a');
  box(3.5, 0, 16.3, 2.3, 0.84, 0.95, WOOD, { sides: { 4: PRINT('woodpanels', 3, 1), 5: PRINT('woodpanels', 3, 1) } });
  box(3.5, 0.84, 16.3, 2.44, 0.07, 1.08, '#e2c08f');
  [[-0.8, 0.1, '#e57a2c', 0.16, 0.85], [-0.42, -0.2, LIME, 0.11, 0.9], [-0.3, 0.18, RED, 0.08, 1]].forEach(([x, z, c, r, s]) => ball(3.5 + x, 0.91 + r * s * 0.75, 16.3 + z, r, c, { ...unseen, squash: s, sides: 10 }));
  cyl(3.85, 0.91, 16.3, 0.2, 0.07, '#c98a45', { ...unseen, r2: 0.24, cap: picture('pie') });
  box(4.35, 0.91, 16.35, 0.42, 0.03, 0.28, CREAM, { ...unseen, sides: { 2: picture('cheeseholes') } });
  cupboard(6.71, 18.75, 1, 2.2, 'cheeseshelf');
  cupboard(0.29, 14.75, 3, 2.2, 'panshelf');
  [[0.5, 19.48], [1.32, 19.48]].forEach(([x, z]) => T.barrel('#8f5a36', IRON, 0.38, 0.92)(facing(x, z)));
  bump(0.9, 0, 19.7, 1.6, 0.9, 0.4);
  // What hangs above the table
  box(3.5, 2.62, 16.3, 2.4, 0.05, 0.05, IRON, unseen);
  [-1.1, 1.1].forEach((x) => cyl(3.5 + x, 2.64, 16.3, 0.014, H - 2.64, IRON, { ...unseen, sides: 5 }));
  [[-0.9, 'pan'], [-0.45, 'garlic'], [0.05, 'pan'], [0.5, 'sausage'], [0.95, 'garlic']].forEach(([x, what]) => {
    if (what === 'pan') (box(3.5 + x, 2.36, 16.3, 0.04, 0.28, 0.02, IRON, unseen), log(3.5 + x, 2.22, 16.3, 0.17, 0.06, 'z', '#b5762f', { ...unseen, cap: { tex: 'plain', color: '#d99a55' } }));
    else [0, 1, 2, 3].forEach((k) => ball(3.5 + x + (k % 2 ? 0.05 : -0.05), 2.54 - k * 0.12, 16.3, what === 'garlic' ? 0.075 : 0.06, what === 'garlic' ? '#fbf5e6' : '#b5543a', { ...unseen, squash: what === 'garlic' ? 0.95 : 1.5, sides: 8 }));
  });
  hang(5.0, 13, 0, 0.9, 2.4, 1.5, 'herbs', DARK);
  hang(7, 14.5, 1, 0.8, 1.3, 1.6, 'cookportrait', WOOD);
  loose('food-pot', 5.6, 19.4, 2);
  loose('food-cheese', 1.75, 15.3);
  loose('food-roast', 4.7, 14.4);
  loose('food-bread', 5.6, 17.8);
  loose('food-pumpkin', 0.5, 18.5);
  loose('food-jug', 3.5, 17.4);
  loose('food-barrel', 3.7, 13.46);
  loose('magic-cat', 6.54, 13.46, 1);

  // ---- the gate, where everybody comes in
  const guard = (x) => {
    const f = facing(x, 19.48, 2);
    f.box(0, 0, 0, 0.92, 2.0, 0.86, BLUE, { sides: { 0: { tex: 'sentrystripes', fit: [1, 1] }, 1: { tex: 'sentrystripes', fit: [1, 1] }, [f.front]: picture('sentry') } });
    f.box(0, 2.0, 0, 1.0, 0.08, 0.94, GOLD);
    f.cyl(0, 2.08, 0, 0.68, 0.6, '#ffffff', { sides: 4, r2: 0.03, solid: false });
    f.cyl(0, 2.08, 0, 0.69, 0.12, RED, { sides: 4, r2: 0.6, solid: false });
    f.bump(0, 2.08, 0, 0.7, 0.4, 0.66);
    f.ball(0, 2.74, 0, 0.08, GOLD, unseen);
  };
  guard(7.56);
  guard(13.44);
  hang(10.5, 20, 2, 0.02, 3.3, 2.95, 'drawbridge', null);
  hang(10.7, 13, 0, 2.66, 2.6, 0.4, 'castlesign', GOLD);
  hang(10.7, 13, 2, 2.66, 2.6, 0.4, 'castlesign', GOLD);
  hang(7, 18.0, 3, 0.5, 1.1, 2.2, 'bannercrown', null);
  hang(14, 17.8, 1, 0.5, 1.1, 2.2, 'bannercrown', null);
  torch(8.7, 13, 0);
  torch(12.7, 13, 0);
  loose('knight', 7.46, 14.55, 3);
  loose('plant-tree', 8.1, 13.46);
  loose('plant-tree', 13.54, 13.46);
  loose('knight-balls', 7.46, 18.4);
  loose('knight-catapult', 13.08, 18.2, 1);
  loose('cone', 13.2, 14.6);

  // ---- the treasury
  heap(15.1, 18.88, 1.02, 0.34, 0, 'gold', 0.8, 14);
  heap(15.05, 18.95, 0.76, 0.32, 0.34, 'gold', 0.72, 12);
  heap(15.0, 19.0, 0.46, 0.3, 0.66, 'gold', 0.45, 10);
  [[15.6, 0.44, 18.45, '#3fc7b0'], [14.6, 0.76, 18.6, RED], [15.35, 0.74, 19.4, BLUE], [15.75, 0.38, 19.2, RED]].forEach(([x, y, z, c]) => ball(x, y, z, 0.08, c, { ...unseen, sides: 7 }));
  cupboard(17.62, 19.71, 2, 3.2, 'gobletshelf', { wood: WINE, top: GOLD });
  const show = facing(16.9, 16.4);
  show.cyl(0, 0, 0, 0.44, 0.12, GOLD, { sides: 8 });
  show.cyl(0, 0.12, 0, 0.36, 0.66, WINE, { sides: 8 });
  show.cyl(0, 0.78, 0, 0.42, 0.08, GOLD, { sides: 8 });
  show.box(0, 0.86, 0, 0.44, 0.13, 0.44, PURPLE);
  crown(show, 0, 0.99, 0, 0.2, 0.32, 8);
  show.ball(0, 1.02, 0, 0.16, WINE, unseen);
  show.bump(0, 0.98, 0, 0.4, 0.3, 0.4);
  // A lion of gold
  const lion = facing(14.62, 13.68);
  lion.box(0, 0, 0, 1.0, 0.42, 1.1, WINE, { sides: { [lion.front]: picture('lilytile'), 0: picture('lilytile') } });
  lion.box(0, 0.42, 0, 1.04, 0.06, 1.14, GOLD);
  lion.cyl(0, 0.48, -0.16, 0.32, 0.6, GOLD, { r2: 0.22 });
  for (let k = 0; k < 9; k++) lion.ball(Math.cos(k * 0.698) * 0.24, 1.32 + Math.sin(k * 0.698) * 0.24, 0, 0.14, AMBER, { ...unseen, sides: 9 });
  lion.ball(0, 1.32, 0.1, 0.24, GOLD);
  lion.ball(0, 1.24, 0.3, 0.11, '#ffe08a', { ...unseen, squash: 0.8 });
  lion.ball(0, 1.29, 0.4, 0.04, INK, unseen);
  sides.forEach((a) => {
    lion.ball(a * 0.09, 1.4, 0.3, 0.03, INK, unseen);
    lion.cyl(a * 0.13, 0.48, 0.16, 0.075, 0.52, GOLD, unseen);
    lion.ball(a * 0.13, 0.54, 0.26, 0.1, GOLD, { ...unseen, squash: 0.7 });
    lion.ball(a * 0.27, 0.62, -0.1, 0.16, GOLD, unseen);
  });
  lion.bump(0, 0.48, -0.04, 0.82, 0.62, 0.72);
  lion.bump(0, 1.1, 0.04, 0.72, 0.5, 0.44);
  hang(16.35, 13, 0, 0.75, 1.5, 1.6, 'jewels', GOLD);
  hang(19.5, 14.7, 1, 0.75, 2.2, 1.6, 'treasuremap', GOLD);
  hang(14, 17.2, 3, 0.75, 0.55, 1.6, 'bannercrown', null);
  loose('gold-chest', 17.1, 14.2);
  loose('gold-bag', 15.4, 17.1);
  loose('gold-crown', 18.58, 15.4);
  loose('gold-goblet', 17.1, 18.6);
  loose('gold-harp', 15.62, 13.46);
  loose('gold-chest', 18.58, 18.95, 2);
  loose('gold-bag', 15.7, 14.95);

  // ---- the dragon's cave
  heap(20.12, 13.62, 0.56, 0.9, 0, '#6a6085', 0.6, 7);
  heap(27.3, 13.7, 0.8, 0.7, 0, '#6a6085', 0.8, 8);
  heap(27.42, 13.58, 0.55, 0.8, 0.7, '#7d7396', 0.5, 7);
  heap(27.35, 19.35, 0.76, 0.6, 0, '#7d7396', 0.8, 8);
  heap(27.45, 19.45, 0.5, 0.6, 0.6, '#6a6085', 0.55, 7);
  heap(20.12, 19.38, 0.62, 1.0, 0, '#7d7396', 0.62, 7);
  [[26.7, 0.62, 14.2, 0.34, '#c78bff', -0.4], [26.95, 0.6, 14.35, 0.46, '#7fe3ff', -0.15], [20.5, 0.85, 13.95, 0.3, '#ff9ddf', -0.5], [26.75, 0.52, 18.95, 0.4, '#ff9ddf', 0.3], [20.55, 0.8, 19.05, 0.36, '#7fe3ff', -0.4]].forEach(([x, y, z, h, c, t]) => {
    cyl(x, y - 0.1, z, 0.07, h * 0.75, glow(c), { ...unseen, sides: 6, tilt: [2, t] });
    cyl(x - Math.sin(t) * h * 0.52, y - 0.1 + h * 0.74, z, 0.07, h * 0.25, glow(c), { ...unseen, sides: 6, r2: 0.008, tilt: [2, t] });
  });
  [[22.6, 13.5, 0.2, 0.6], [26.5, 15.7, 0.26, 0.85], [21.9, 19.2, 0.2, 0.6], [25.3, 13.9, 0.18, 0.55], [23.6, 19.3, 0.16, 0.45], [26.7, 18.0, 0.18, 0.6], [20.2, 18.0, 0.18, 0.5]].forEach(([x, z, r, h]) => cyl(x, H - h, z, 0.015, h, '#5d5280', { ...unseen, r2: r, sides: 7 }));
  // Lava. It's only warm.
  [[21.5, 15.75, 0.72], [22.05, 16.1, 0.42], [20.9, 15.5, 0.34]].forEach(([x, z, r], i) => {
    cyl(x, 0, z, r + 0.1, 0.01 + i * 0.001, '#3a3152', { solid: false, sides: 16 });
    cyl(x, 0.004, z, r, 0.012 + i * 0.001, '#ff8a2e', { solid: false, sides: 16, cap: lit('lava') });
  });
  sleepingDragon(b, 24.4, 16.3, heap);
  loose('dragon', 21.7, 14.3);
  loose('dragon-egg', 22.5, 13.75);
  loose('dragon-red', 26.0, 13.6);
  loose('dragon-egg', 27.45, 16.3, 1);
  loose('dragon-bones', 20.9, 18.4);
  loose('dragon-crystals', 22.6, 19.5);
  loose('light-fire', 27.5, 17.8);
  loose('gold-chest', 25.4, 19.52, 2);
  loose('light', 19.96, 15.6);

  scenery(b, b.R);
  return b.map({
    id: 'castle',
    where: 'the castle',
    ceiling: '#e6dcc8',
    things: THINGS,
    sky: { top: '#4aa3e8', low: '#ffeeda' },
    light: { above: '#ffffff', below: '#dccdb4', soft: 2.2, sun: '#ffe9c4', bright: 1.35 },
    // Everybody starts at the gate.
    spawn: { x: 9.0, z: 17.2, yaw: 0 },
    cams: [
      { name: 'Castle gate', at: [13.5, 2.9, 13.5], to: [9.6, 0.5, 17.6] },
      { name: 'Great hall', at: [7.1, 2.9, 6.0], to: [12.0, 0.6, 2.2] },
      { name: 'Great hall 2', at: [16.5, 2.9, 6.0], to: [11.4, 0.6, 2.4] },
      { name: 'Armory', at: [6.0, 2.9, 6.0], to: [2.4, 0.5, 2.6] },
      { name: 'Royal bedroom', at: [22.0, 2.9, 6.0], to: [19.4, 0.5, 2.4] },
      { name: 'Wizard’s tower', at: [23.0, 2.9, 6.0], to: [25.8, 0.5, 2.6] },
      { name: 'Stable', at: [6.0, 2.9, 12.5], to: [2.4, 0.5, 9.0] },
      { name: 'Courtyard', at: [7.0, 2.9, 11.2], to: [12.2, 0.5, 9.2] },
      { name: 'Courtyard 2', at: [16.5, 2.9, 8.4], to: [10.6, 0.5, 10.2] },
      { name: 'Rose garden', at: [17.5, 2.9, 12.5], to: [23.0, 0.5, 9.4] },
      { name: 'Rose garden 2', at: [27.5, 2.9, 9.0], to: [21.6, 0.5, 10.0] },
      { name: 'Kitchen', at: [6.5, 2.9, 13.5], to: [2.8, 0.5, 17.4] },
      { name: 'Treasury', at: [19.0, 2.9, 13.5], to: [16.0, 0.5, 17.6] },
      { name: 'Dragon’s cave', at: [20.0, 2.9, 14.6], to: [24.6, 0.5, 17.0] },
    ],
  });
}

// The dragon, curled up on its gold. x, z: the middle of its body
function sleepingDragon({ ball, cyl, box, roof, bump, bumpRound }, x, z, heap) {
  const [skin, dark, belly] = ['#4fa862', '#3a8a50', '#f3e29b'];
  const scales = { tex: 'dragonscales', color: '#5fbf74', fit: [4, 2] };
  // A ball, and round slices of it to bump into, from the ground up
  const lump = (a, y, c, r, look, { squash = 1, n = 5, sides: more } = {}) => {
    ball(x + a, y, z + c, r, look, { ...unseen, squash, ...(more && { sides: more }) });
    bumpRound(x + a, 0, z + c, r * 0.98, y + r * squash * 0.7, n);
  };
  heap(x + 0.1, z + 0.35, 1.75, 0.16, 0, 'gold', 0.9, 18);
  heap(x + 0.38, z + 1.12, 0.66, 0.5, 0.1, 'gold', 0.5, 12);
  lump(0, 0.78, 0, 0.98, scales, { squash: 0.74, n: 15 });
  bumpRound(x, 1.28, z, 0.62, 0.18, 7);
  lump(0.85, 0.62, 0.25, 0.72, scales, { squash: 0.76, n: 9 });
  // The tail, all the way around to the front
  const tail = [[1.5, 0.75, 0.42], [1.48, 1.25, 0.36], [1.15, 1.6, 0.31], [0.68, 1.78, 0.27], [0.2, 1.82, 0.23], [-0.24, 1.78, 0.2], [-0.62, 1.68, 0.17], [-0.95, 1.52, 0.14]];
  tail.forEach(([a, c, r], i) => {
    lump(a, r * 0.9 + 0.08, c, r, i % 2 ? skin : dark, { n: r > 0.25 ? 5 : 3, sides: 12 });
    if (i < 6) cyl(x + a, r * 1.72 + 0.08, z + c, r * 0.32, r * 0.7, GOLD, { ...unseen, r2: 0.005, sides: 5 });
  });
  cyl(x - 1.2, 0.1, z + 1.36, 0.17, 0.2, GOLD, { ...unseen, r2: 0.01, sides: 4, tilt: [2, 1.2] });
  // Neck and head, on the ground
  [[-0.78, -0.45, 0.62, 0.44], [-1.15, -0.62, 0.5, 0.36], [-1.48, -0.6, 0.42, 0.32]].forEach(([a, c, y, r]) => lump(a, y, c, r, skin, { sides: 14 }));
  const [p, q] = [-1.78, -0.22];
  const [hx, hz] = [x + p, z + q];
  lump(p, 0.44, q, 0.36, skin, { squash: 0.9 });
  lump(p - 0.02, 0.3, q + 0.38, 0.27, skin, { squash: 0.8 });
  ball(hx - 0.02, 0.2, hz + 0.4, 0.25, belly, { ...unseen, squash: 0.6 });
  sides.forEach((a) => {
    // It's asleep, so its eyes are closed
    ball(hx + a * 0.17, 0.62, hz + 0.17, 0.11, dark, unseen);
    box(hx + a * 0.18, 0.585, hz + 0.26, 0.15, 0.022, 0.04, INK, unseen);
    ball(hx + a * 0.1, 0.44, hz + 0.58, 0.035, INK, unseen);
    cyl(hx + a * 0.2, 0.66, hz - 0.14, 0.06, 0.32, GOLD, { ...unseen, r2: 0.01, tilt: [0, -0.7], sides: 8 });
    ball(hx + a * 0.34, 0.52, hz - 0.04, 0.1, dark, { ...unseen, squash: 1.2 });
    // Front paws
    ball(hx + 0.62 + a * 0.2, 0.16, hz + 0.62, 0.2, skin, { ...unseen, squash: 0.75 });
    [-0.08, 0, 0.08].forEach((k) => ball(hx + 0.62 + a * 0.2 + k, 0.12, hz + 0.8, 0.045, CREAM, unseen));
  });
  bump(hx + 0.62, 0, hz + 0.62, 0.76, 0.3, 0.36);
  // A bit of smoke from its nose
  [[0.72, 0.62, 0.07], [0.8, 0.8, 0.09], [0.76, 1.02, 0.11]].forEach(([c, y, r], i) => ball(hx + 0.1 + i * 0.05, y, hz + c, r, '#f1ecf5', { ...unseen, sides: 9 }));
  // Spikes along its back, and wings
  [[-1.45, 0.72, -0.6], [-1.08, 0.86, -0.6], [-0.7, 1.06, -0.4], [-0.3, 1.42, -0.08], [0.1, 1.48, 0.0], [0.5, 1.3, 0.12], [0.9, 1.12, 0.26], [1.25, 0.92, 0.4]].forEach(([a, y, c]) => cyl(x + a, y, z + c, 0.09, 0.24, GOLD, { ...unseen, r2: 0.006, sides: 5 }));
  sides.forEach((a) => {
    // Each wing is made of three pointed pieces, leaning outward
    [[-0.12, 1.02, 0.52, 0.85, 1.0], [0.34, 0.96, 0.56, 0.8, 0.86], [0.78, 0.84, 0.62, 0.72, 0.7]].forEach(([dx, y, c, w, h], i) => {
      const lean = { ...unseen, tilt: [0, a * 0.5] };
      roof(x + dx, y, z + a * (c + 0.12), w, h, 0.05, 'z', i % 2 ? '#f7b660' : '#f0a04a', lean);
      cyl(x + dx, y - 0.02, z + a * (c + 0.14), 0.04, h + 0.06, dark, { ...lean, r2: 0.025, sides: 7 });
    });
  });
}

// What's behind the walls: towers and battlements, the wizard's tower, the dragon's mountain, a forest and a moat
function scenery({ box, cyl, ball, roof, line }, R) {
  const far = { far: true };
  const top = H + 0.12;
  const mid = (r) => [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, r.x1 - r.x0, r.z1 - r.z0];
  const wallLook = (u, v) => ({ tex: 'castlewall', color: '#ffffff', fit: [u, v] });
  Object.values(R).forEach((r) => {
    const [x, z, w, d] = mid(r);
    if (!r.open) box(x, H + 0.06, z, w, 0.06, d, r.id === 'cave' ? '#6a6085' : STONE, far);
  });
  // The teeth along the top of a wall
  const teeth = (along, pos, from, to, y = top, c = '#d8cdb8') => line(from + 0.3, to - 0.3, Math.round((to - from) / 1.05)).forEach((v) => box(along === 'x' ? v : pos, y, along === 'x' ? pos : v, along === 'x' ? 0.52 : 0.26, 0.42, along === 'x' ? 0.26 : 0.52, c, far));
  teeth('x', 6.35, 6.5, 22.5);
  teeth('x', 13.14, 14, 19.5);
  teeth('z', 14.14, 13, 20);
  teeth('x', 6.35, 0, 6.5);
  const flag = (x, y, z, c, s = 1) => {
    cyl(x, y, z, 0.05, 1.3 * s, CREAM, { ...far, sides: 6 });
    box(x + 0.42 * s, y + 0.75 * s, z, 0.8 * s, 0.46 * s, 0.05, c, far);
  };
  // A round tower with a pointed hat. y: where it starts
  const tower = (x, z, r, y, h, hat, c = RED, look = wallLook(Math.round(r * 4), Math.round(h / 1.2))) => {
    cyl(x, y, z, r, h, look, { ...far, sides: 16 });
    cyl(x, y + h, z, r * 1.18, 0.3, '#d8cdb8', { ...far, sides: 16 });
    cyl(x, y + h + 0.3, z, r * 1.24, hat, { tex: 'rooftiles', color: c, fit: [Math.round(r * 5), Math.round(hat)] }, { ...far, r2: 0.03, sides: 16 });
    [0.8, 2.35, 3.9, 5.5].forEach((a) => box(x + Math.cos(a) * r, y + h * 0.62, z + Math.sin(a) * r, 0.36, 0.8, 0.36, glow('#ffe39a'), far));
    ball(x, y + h + 0.3 + hat, z, r * 0.12, GOLD, { ...far, sides: 8 });
    return y + h + 0.3 + hat;
  };
  // The keep, over the great hall
  box(11.75, top, 2.9, 7.4, 2.7, 4.2, wallLook(6, 2), { ...far, sides: { 4: { tex: 'castlefront', color: '#ffffff', fit: [2, 1] }, 5: { tex: 'castlefront', color: '#ffffff', fit: [2, 1] } } });
  teeth('x', 4.95, 8.05, 15.45, top + 2.7);
  teeth('x', 0.85, 8.05, 15.45, top + 2.7);
  roof(11.75, top + 2.7, 2.9, 6.2, 1.9, 3.4, 'x', { tex: 'rooftiles', color: '#5b8fd6', fit: [5, 2] }, { ...far, end: '#e6dcc8' });
  flag(11.75, top + 4.55, 2.9, RED, 1.3);
  [[8.0, 5.0], [15.5, 5.0], [8.0, 0.8], [15.5, 0.8]].forEach(([x, z], i) => flag(x, tower(x, z, 0.75, top, 3.4, 1.8, '#5b8fd6'), z, i % 2 ? GOLD : RED, 0.8));
  // Two slender ones over the bedroom, and the wizard's
  [18.4, 21.2].forEach((x) => flag(x, tower(x, 4.7, 0.62, top, 2.0, 2.1, '#ff9ac0', { tex: 'plain', color: '#fbe3ee' }), 4.7, PINK, 0.7));
  const peak = tower(25.3, 3.2, 1.75, top, 4.6, 3.6, '#8f6fe0');
  ball(25.3, peak + 0.3, 3.2, 0.34, glow('#ffe27a'), { ...far, sides: 10 });
  [0, 1, 2, 3, 4, 5, 6].forEach((k) => ball(25.3 + Math.cos(k * 0.9) * (2.4 + (k % 3) * 0.4), top + 3.6 + (k % 4) * 0.9, 3.2 + Math.sin(k * 0.9) * (2.4 + (k % 3) * 0.4), 0.11, glow('#fff2a8'), { ...far, sides: 6 }));
  // The corners and the gate
  flag(1.7, tower(1.7, 1.7, 1.35, top, 1.9, 2.4), 1.7, GOLD);
  flag(-1.2, tower(-1.2, 21.2, 1.5, -0.2, 6.0, 2.6), 21.2, RED);
  [7.5, 13.5].forEach((x, i) => flag(x, tower(x, 21.1, 1.0, -0.2, 5.6, 2.2, '#5b8fd6'), 21.1, i ? RED : GOLD));
  box(10.5, 0, 20.7, 5, H + 0.75, 0.9, wallLook(4, 2), far);
  teeth('x', 20.4, 8.4, 12.6, H + 0.75);
  // Straw on the stable, tiles and a chimney on the kitchen
  roof(3.25, top, 9.75, 6.6, 1.7, 6.6, 'z', { tex: 'straw', color: '#ffffff', fit: [5, 2] }, { ...far, end: '#b98a58' });
  roof(3.5, top, 16.5, 7.1, 1.8, 7.1, 'z', { tex: 'rooftiles', color: '#f08a5c', fit: [6, 2] }, { ...far, end: { tex: 'timber', color: '#ffffff', fit: [2, 1] } });
  box(4.9, top + 0.5, 18.4, 0.8, 2.1, 0.8, wallLook(1, 2), far);
  [[4.95, 2.95, 0.34], [5.15, 3.6, 0.45], [5.45, 4.4, 0.58]].forEach(([x, y, r]) => ball(x, top + y, 18.4, r, '#f4f0f7', { ...far, sides: 10 }));
  // A golden dome on the treasury
  [[1.9, 1.9, 0.9, wallLook(8, 1)], [2.0, 1.9, 0.5], [1.9, 1.5, 0.55], [1.5, 0.85, 0.42], [0.85, 0.12, 0.25], [0.12, 0.05, 0.5, AMBER]].reduce((y, [r, r2, h, look]) => {
    cyl(16.9, y, 16.7, r, h, look ?? GOLD, { ...far, r2, sides: 20 });
    return y + h;
  }, top);
  ball(16.9, top + 3.2, 16.7, 0.22, GOLD, { ...far, sides: 10 });
  // The dragon's mountain
  [[24.0, 16.7, 3.2, 2.0, 1.9, '#7d7396'], [23.8, 16.9, 2.1, 1.0, 1.6, '#8f86a8'], [23.8, 16.9, 1.05, 0.35, 1.3, '#a59cbb']].reduce((y, [x, z, r, r2, h, c]) => {
    cyl(x, y, z, r, h, c, { ...far, r2, sides: 9 });
    return y + h;
  }, top);
  [[21.3, 14.6, 1.0, 1.7], [26.6, 18.6, 1.1, 2.0], [26.7, 14.5, 0.9, 1.4], [21.2, 18.8, 0.9, 1.5]].forEach(([x, z, r, h]) => cyl(x, top, z, r, h, '#8f86a8', { ...far, r2: 0.12, sides: 7 }));
  [[22.4, 1.0, 14.3, '#7fe3ff'], [25.7, 1.2, 14.6, '#c78bff'], [24.6, 2.6, 15.2, '#ff9ddf']].forEach(([x, y, z, c]) => cyl(x, top + y - 0.6, z, 0.2, 1.3, glow(c), { ...far, r2: 0.02, sides: 6 }));
  [[23.9, 5.3, 0.4], [24.2, 6.1, 0.55], [24.7, 7.1, 0.72]].forEach(([x, y, r]) => ball(x, top + y, 16.9, r, '#e3dcee', { ...far, sides: 10 }));
  // The moat, grass, hills and a forest
  box(14, -0.3, 10, 110, 0.05, 100, '#8fca6d', far);
  cyl(14, -0.25, 10, 22.5, 0.03, '#5fb8e0', { ...far, sides: 32 });
  cyl(14, -0.22, 10, 19.2, 0.03, '#8fca6d', { ...far, sides: 32 });
  box(10.5, -0.18, 28.5, 3, 0.06, 13, WOOD, far);
  const r = dice(23);
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2 + r() * 0.1;
    if (Math.abs(a - 1.65) < 0.2) continue;
    const [x, z, s] = [14 + Math.cos(a) * (25 + r() * 5), 10 + Math.sin(a) * (24.5 + r() * 5), 1.5 + r() * 1.3];
    if (i % 3) {
      cyl(x, -0.3, z, 0.22, s, '#7a5230', { ...far, sides: 6 });
      cyl(x, s * 0.5, z, s * 0.95, s * 1.7, '#3f8a5a', { ...far, r2: 0.05, sides: 9 });
      cyl(x, s * 1.45, z, s * 0.68, s * 1.4, '#4f9d68', { ...far, r2: 0.03, sides: 9 });
    } else {
      cyl(x, -0.3, z, 0.26, s * 1.3, '#7a5230', { ...far, sides: 6 });
      ball(x, s * 1.75, z, s, '#6fb55f', { ...far, sides: 10 });
    }
  }
  [[-24, -30, 15, 17, '#9db4dc'], [-6, -38, 17, 22, '#8aa5d2'], [16, -40, 19, 26, '#9db4dc'], [38, -32, 15, 18, '#8aa5d2'], [58, -8, 16, 19, '#9db4dc'], [-34, 8, 15, 15, '#8aa5d2']].forEach(([x, z, q, h, c]) => {
    cyl(x, -0.5, z, q, h, c, { ...far, r2: 0.4, sides: 8 });
    cyl(x, h * 0.66 - 0.5, z, q * 0.36, h * 0.35, '#ffffff', { ...far, r2: 0.2, sides: 8 });
  });
  // A rainbow behind the garden
  [RED, '#f08a3c', '#ffd35a', '#6fc36a', '#5aa9e6', '#a07be0'].forEach((c, i) => {
    const q = 13 - i * 0.55;
    for (let k = 0; k < 16; k++) {
      const a = ((k + 0.5) / 16) * Math.PI;
      box(47, Math.sin(a) * q - 0.3, 12 + Math.cos(a) * q, 0.12, 0.58, (Math.PI * q) / 16 + 0.12, c, { ...far, tilt: [0, Math.PI / 2 - a] });
    }
  });
  // A dragon out for a flight
  const [dx, dy, dz] = [27, 12.5, -9];
  ball(dx, dy, dz, 0.95, '#e0584a', { ...far, sides: 12, squash: 0.85 });
  [[-0.95, 0.2, 0.62], [-1.65, 0.65, 0.45], [-2.2, 1.15, 0.4], [1.0, -0.05, 0.6], [1.75, -0.2, 0.42], [2.4, -0.15, 0.28], [2.95, 0.05, 0.18]].forEach(([x, y, q]) => ball(dx + x, dy + y, dz, q, '#e0584a', { ...far, sides: 9 }));
  ball(dx - 2.65, dy + 1.4, dz + 0.1, 0.5, '#e0584a', { ...far, sides: 10, squash: 0.85 });
  ball(dx - 3.1, dy + 1.3, dz + 0.15, 0.3, '#f08a6a', { ...far, sides: 9 });
  sides.forEach((a) => {
    ball(dx - 2.8, dy + 1.65, dz + 0.1 + a * 0.3, 0.12, INK, { ...far, sides: 7 });
    cyl(dx - 2.4, dy + 1.7, dz + a * 0.25, 0.1, 0.55, GOLD, { ...far, r2: 0.01, sides: 6 });
    [[0.9, 0.55, 1.7], [2.3, 1.15, 1.3], [3.4, 1.55, 0.9]].forEach(([q, y, w]) => box(dx + 0.1, dy + y, dz + a * q, w, 0.1, 1.35, '#f7b05a', { ...far, tilt: [0, -a * 0.42] }));
  });
  [[-10, 15, -14, 2.3], [8, 19, -22, 2.7], [40, 17, 24, 2.4], [18, 18, 40, 2.6], [-12, 16, 24, 2.1]].forEach(([x, y, z, s]) => {
    ball(x, y, z, s, '#ffffff', { ...far, sides: 10, squash: 0.55 });
    ball(x + s, y - 0.3, z + 0.3, s * 0.7, '#ffffff', { ...far, sides: 9, squash: 0.55 });
    ball(x - s, y - 0.3, z, s * 0.65, '#ffffff', { ...far, sides: 9, squash: 0.55 });
  });
}

// ---------------------------------------------------------------- its patterns

const spot = (pts, x, y, s = 1) => pts.map(([a, c]) => [x + a * s, y + c * s]);
// A fleur-de-lis, about 60 high
const lily = (g, c, x, y, s = 1) => {
  leaf(g, c, x, y + 12 * s, 44 * s, 10 * s, -Math.PI / 2);
  leaf(g, c, x, y + 8 * s, 24 * s, 6 * s, Math.PI / 2);
  sides.forEach((a) => {
    leaf(g, c, x + a * 3 * s, y + 10 * s, 34 * s, 7 * s, -Math.PI / 2 + a * 0.75);
    disc(g, c, x + a * 24 * s, y - 9 * s, 6.5 * s);
    leaf(g, c, x, y + 8 * s, 20 * s, 5 * s, Math.PI / 2 - a * 0.7);
  });
  fill(g, c, x - 14 * s, y + 6 * s, 28 * s, 6 * s);
};
const royal = (g, c, x, y, s = 1, gems = [RED, BLUE, RED]) => {
  poly(g, c, spot([[-30, 18], [-34, -14], [-17, 2], [0, -24], [17, 2], [34, -14], [30, 18]], x, y, s));
  [[-34, -16], [0, -26], [34, -16]].forEach(([a, b]) => disc(g, c, x + a * s, y + b * s, 5.5 * s));
  gems?.forEach((d, i) => disc(g, d, x + (i - 1) * 17 * s, y + 10 * s, 4.5 * s));
};
const bloom = (g, c, dark, x, y, r) => {
  for (let k = 0; k < 5; k++) disc(g, c, x + Math.cos(k * 1.2566) * r * 0.5, y + Math.sin(k * 1.2566) * r * 0.5, r * 0.58);
  disc(g, dark, x, y, r * 0.52);
  disc(g, c, x + r * 0.08, y - r * 0.08, r * 0.3);
};
// A coat of arms, about 90 high. a, c: its left and its right half
const arms = (g, x, y, s, a, c, sign) => {
  poly(g, GOLD, spot([[-39, -43], [39, -43], [39, 6], [25, 33], [0, 52], [-25, 33], [-39, 6]], x, y, s));
  poly(g, a, spot([[-33, -37], [0.5, -37], [0.5, 44], [-21, 28], [-33, 3]], x, y, s));
  poly(g, c, spot([[0, -37], [33, -37], [33, 3], [21, 28], [0, 44]], x, y, s));
  sign?.(g, x, y, s);
};
const lionFace = (g, x, y, s = 1) => {
  for (let k = 0; k < 11; k++) disc(g, k % 2 ? '#d98a1f' : '#c0701a', x + Math.cos(k * 0.571) * 36 * s, y + Math.sin(k * 0.571) * 36 * s, 17 * s);
  sides.forEach((a) => disc(g, '#ffcf5a', x + a * 27 * s, y - 27 * s, 10 * s));
  disc(g, '#ffcf5a', x, y, 35 * s);
  disc(g, CREAM, x, y + 15 * s, 18 * s, 13 * s);
  stare(g, x, y - 7 * s, s, 14, 5);
  poly(g, '#7a4425', spot([[-6, 6], [6, 6], [0, 13]], x, y, s));
  smile(g, '#7a4425', x, y + 13 * s, 9 * s);
};
const dragonFace = (g, x, y, s = 1, c = '#4fa862', dark = '#2f6b45') => {
  sides.forEach((a) => {
    poly(g, GOLD, spot([[a * 12, -32], [a * 36, -68], [a * 33, -24]], x, y, s));
    poly(g, '#f08a3c', spot([[a * 30, -14], [a * 66, -30], [a * 54, 2], [a * 34, 14]], x, y, s));
  });
  poly(g, GOLD, spot([[-9, -36], [0, -60], [9, -36]], x, y, s));
  disc(g, c, x, y - 4 * s, 38 * s, 36 * s);
  disc(g, '#8fd39a', x, y + 24 * s, 33 * s, 20 * s);
  sides.forEach((a) => (disc(g, dark, x + a * 12 * s, y + 17 * s, 4.5 * s, 3.5 * s), poly(g, '#ffffff', spot([[a * 14, 34], [a * 22, 32], [a * 18, 43]], x, y, s))));
  stare(g, x, y - 9 * s, s, 17, 6.5);
  smile(g, dark, x, y + 20 * s, 20 * s);
};
// Fire that stands on y
const flames = (g, x, y, w, h) =>
  [['#e5482f', 1, 1], ['#ff8a2e', 0.76, 0.76], ['#ffd76a', 0.48, 0.5]].forEach(([c, a, b]) => {
    poly(g, c, [[-0.5, 0], [-0.52, -0.3], [-0.4, -0.66], [-0.28, -0.42], [-0.13, -0.8], [0.02, -1], [0.12, -0.6], [0.24, -0.86], [0.33, -0.46], [0.46, -0.62], [0.52, -0.25], [0.5, 0]].map(([p, q]) => [x + p * w * a, y + q * h * b]));
    disc(g, c, x, y, w * a * 0.5, h * 0.1);
  });
// Upright, its point down. y: the top of its handle
const sword = (g, x, y, h, w = 9, blade = '#e3ebf2', grip = WINE) => {
  disc(g, GOLD, x, y + w * 0.5, w * 0.6);
  fill(g, grip, x - w * 0.3, y + w, w * 0.6, h * 0.16);
  fill(g, GOLD, x - w * 1.4, y + w + h * 0.15, w * 2.8, w * 0.6);
  const from = y + w * 1.6 + h * 0.15;
  poly(g, blade, [[x - w / 2, from], [x + w / 2, from], [x + w / 2, y + h * 0.9], [x, y + h], [x - w / 2, y + h * 0.9]]);
  fill(g, '#a9b8c6', x - w * 0.09, from, w * 0.18, h * 0.62);
};
// Big stones in rows, from y down
const blocks = (g, y, rows, high, colors, joint, seed = 3, wide = 64, gap = 2.5) => {
  const r = dice(seed);
  fill(g, joint, 0, y, N, rows * high);
  for (let j = 0; j < rows; j++)
    for (let k = 0; k < N / wide; k++) {
      const c = colors[Math.floor(r() * colors.length)];
      [0, -N].forEach((dx) => fill(g, c, dx + k * wide + (j % 2) * wide * 0.5 + gap, y + j * high + gap, wide - gap * 2, high - gap * 2));
    }
};
// Boards with things on them, w by h. rows: how far down each board is
const boards = (g, w, h, back, wood, rows) => {
  fill(g, back, 0, 0, w, h);
  rows.forEach((y) => fill(g, wood, 0, y, w, 7));
  fill(g, wood, 0, 0, w, 6);
  [0, w - 6].forEach((x) => fill(g, wood, x, 0, 6, h));
};
// The same stones for a picture of w by h
const blocksIn = (g, w, h, colors, joint, high = 29, wide = 54) => {
  const r = dice(6);
  fill(g, joint, 0, 0, w, h);
  for (let j = 0; j * high < h; j++) for (let k = -1; k * wide < w; k++) fill(g, colors[Math.floor(r() * colors.length)], k * wide + (j % 2) * wide * 0.5 + 1.5, j * high + 1.5, wide - 3, high - 3);
};
const pretzel = (g, x, y, s) => {
  g.strokeStyle = '#a8622c';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  [[34, '#8a4a1e'], [26, '#c07a3a']].forEach(([w, c]) => {
    g.strokeStyle = c;
    g.lineWidth = w * s;
    g.beginPath();
    g.moveTo(x - 58 * s, y + 58 * s);
    g.bezierCurveTo(x + 6 * s, y + 20 * s, x + 96 * s, y - 20 * s, x + 74 * s, y - 62 * s);
    g.bezierCurveTo(x + 52 * s, y - 96 * s, x + 6 * s, y - 66 * s, x, y - 14 * s);
    g.bezierCurveTo(x - 6 * s, y - 66 * s, x - 52 * s, y - 96 * s, x - 74 * s, y - 62 * s);
    g.bezierCurveTo(x - 96 * s, y - 20 * s, x - 6 * s, y + 20 * s, x + 58 * s, y + 58 * s);
    g.stroke();
  });
  [[-70, -46], [-44, -74], [44, -74], [70, -46], [-30, 30], [30, 30], [0, 2]].forEach(([a, b]) => disc(g, '#ffffff', x + a * s, y + b * s, 5.5 * s));
};
const gem = (g, c, light, x, y, r) => {
  poly(g, c, spot([[-1, -0.35], [-0.6, -0.85], [0.6, -0.85], [1, -0.35], [0, 1]], x, y, r));
  poly(g, light, spot([[-0.6, -0.85], [0.1, -0.85], [-0.1, -0.35], [-1, -0.35]], x, y, r));
};
const cup = (g, x, y, s, c = GOLD, d = '#c98a1c') => {
  fill(g, d, x - 14 * s, y - 4 * s, 28 * s, 5 * s);
  fill(g, d, x - 3 * s, y - 16 * s, 6 * s, 14 * s);
  poly(g, c, spot([[-17, -44], [17, -44], [12, -20], [4, -13], [-4, -13], [-12, -20]], x, y, s));
  disc(g, RED, x, y - 32 * s, 4.5 * s);
};
const horseshoe = (g, c, x, y, s = 1, nail = CREAM) => {
  g.strokeStyle = c;
  g.lineWidth = 11 * s;
  g.beginPath();
  g.arc(x, y, 20 * s, Math.PI * 0.7, Math.PI * 2.3);
  g.stroke();
  sides.forEach((a) => fill(g, c, x + a * 13 * s - 8 * s, y + 13 * s, 16 * s, 9 * s));
  [0.9, 1.25, 1.75, 2.1].forEach((a) => disc(g, nail, x + Math.cos(a * Math.PI) * 20 * s, y + Math.sin(a * Math.PI) * 20 * s, 2 * s));
};
// A horse's head that looks to the left. x, y: its eye
const horseHead = (g, x, y, s, coat, manes, nose) => {
  poly(g, coat, spot([[-4, -24], [24, -16], [52, 40], [62, 110], [-22, 110], [-12, 50], [-22, 26]], x, y, s));
  [[8, -28, 13], [24, -14, 15], [35, 6, 16], [43, 28, 16], [50, 52, 17], [56, 78, 17], [60, 104, 17]].forEach(([a, b, r], i) => disc(g, manes[i % manes.length], x + a * s, y + b * s, r * s));
  poly(g, coat, spot([[-4, -22], [18, -10], [14, 20], [-34, 52], [-54, 44], [-54, 24]], x, y, s));
  disc(g, coat, x, y - 2 * s, 20 * s);
  disc(g, nose, x - 44 * s, y + 38 * s, 16 * s, 14 * s);
  disc(g, INK, x - 51 * s, y + 34 * s, 3 * s);
  poly(g, coat, spot([[-4, -18], [3, -46], [15, -16]], x, y, s));
  disc(g, INK, x - 7 * s, y - 2 * s, 4.5 * s);
};
// Somebody in a painting
const sitter = (g, x, y, s, robe, hair, more) => {
  disc(g, robe, x, y + 88 * s, 56 * s, 54 * s);
  hair(g, x, y, s);
  fill(g, '#e0ac80', x - 11 * s, y + 18 * s, 22 * s, 20 * s);
  disc(g, SKIN, x, y, 25 * s, 29 * s);
  sides.forEach((a) => disc(g, '#ef9a8a', x + a * 14 * s, y + 9 * s, 5 * s));
  sides.forEach((a) => disc(g, INK, x + a * 9 * s, y - 1 * s, 3.2 * s));
  disc(g, '#e59a78', x, y + 6 * s, 4.5 * s);
  more(g, x, y, s);
};
// A tall window with a round top, made of colored glass. draw: what's in it
const stained = (draw) => sized(105, 200, (g) => {
  fill(g, '#d8cdb8', 0, 0, 105, 200);
  disc(g, '#3a3348', 52.5, 52, 46);
  fill(g, '#3a3348', 6.5, 52, 92, 142);
  g.save();
  g.beginPath();
  g.arc(52.5, 52, 42, Math.PI, 0);
  g.lineTo(94.5, 190);
  g.lineTo(10.5, 190);
  g.clip();
  draw(g);
  g.restore();
});
// Panes that all point away from x, y, with dark lead in between
const rays = (g, x, y, colors, n = 14) => {
  for (let k = 0; k < n; k++) {
    const [a, c] = [(k / n) * Math.PI * 2, ((k + 1) / n) * Math.PI * 2 - 0.05];
    poly(g, colors[k % colors.length], [[x, y], [x + Math.cos(a) * 300, y + Math.sin(a) * 300], [x + Math.cos(c) * 300, y + Math.sin(c) * 300]]);
  }
};
const cheeseLook = (g) => {
  fill(g, '#ffd35a');
  [[60, 66, 30], [170, 44, 20], [206, 120, 26], [112, 136, 24], [44, 176, 22], [160, 204, 32], [92, 226, 14], [226, 206, 14], [116, 40, 12]].forEach(([x, y, r]) => (disc(g, '#e0a02a', x, y, r), disc(g, '#f2bb3f', x + r * 0.16, y + r * 0.18, r * 0.72)));
};

addPatterns({
  // The armory: shields in a row over big stones
  shieldwall: [H, (g) => {
    fill(g, '#eadfc8');
    arms(g, 64, 76, 1.12, RED, '#e4606a', (c, x, y, s) => lily(c, CREAM, x, y - 2, s * 0.95));
    arms(g, 192, 76, 1.12, BLUE, '#5f9ae0', (c, x, y, s) => royal(c, GOLD, x, y, s * 0.72, null));
    [0, 128, 256].forEach((x) => sword(g, x, 18, 112, 9));
    fill(g, WINE, 0, 146, N, 12);
    blocks(g, 158, 3, 32.7, ['#b9b2a6', '#aaa294', '#c4bdb0'], '#8a8172', 4);
  }],
  // The castle from its gardens: light stones, windows and banners
  castlefront: [H, (g) => {
    blocks(g, 0, 8, 32, ['#e8ddc9', '#dfd3bc', '#eee5d4', '#d9ccb3'], '#c4b79f', 5);
    fill(g, '#cbbda3', 0, 0, N, 18);
    for (let k = 0; k < 8; k++) disc(g, '#cbbda3', k * 32 + 16, 18, 12, 13);
    disc(g, '#b3a386', 64, 92, 25);
    fill(g, '#b3a386', 39, 92, 50, 54);
    disc(g, '#4a78b0', 64, 92, 18);
    fill(g, '#4a78b0', 46, 92, 36, 47);
    fill(g, '#ffe39a', 61.5, 74, 5, 65);
    [98, 119].forEach((y) => fill(g, '#ffe39a', 46, y, 36, 5));
    poly(g, RED, [[170, 56], [214, 56], [214, 150], [192, 134], [170, 150]]);
    fill(g, GOLD, 166, 52, 52, 8);
    lily(g, GOLD, 192, 94, 0.72);
    fill(g, '#a89a80', 0, 228, N, 28);
    fill(g, '#94866c', 0, 224, N, 5);
  }],
  slabs: [1.8, (g) => {
    fill(g, '#8f887b');
    [[0, 0, 150, 90, '#bdb6a8'], [150, 0, 106, 130, '#aea698'], [0, 90, 80, 166, '#c8c1b4'], [80, 90, 70, 90, '#b3ab9c'], [150, 130, 106, 126, '#c4bdaf'], [80, 180, 70, 76, '#a79f90']].forEach(([x, y, w, h, c]) => fill(g, c, x + 3, y + 3, w - 6, h - 6));
  }],
  // The great hall: golden lilies on red, over wood
  hallwall: [H, (g) => {
    fill(g, '#b5303f');
    [0, 1, 2].forEach((j) => [0, 1, 2, 3].forEach((k) => across(g, () => lily(g, '#eab94c', k * 64 + (j % 2) * 32 + 32, 32 + j * 50, 0.7))));
    fill(g, GOLD, 0, 160, N, 9);
    fill(g, '#7a4a2c', 0, 169, N, 87);
    [0, 1, 2, 3].forEach((k) => (fill(g, '#9a633c', k * 64 + 7, 180, 50, 62), fill(g, '#875331', k * 64 + 16, 189, 32, 44)));
  }],
  hallfloor: [2, (g) => {
    fill(g, '#f3e7cb');
    poly(g, '#d2a878', [[128, 0], [256, 128], [128, 256], [0, 128]]);
    poly(g, '#f3e7cb', [[128, 40], [216, 128], [128, 216], [40, 128]]);
    poly(g, '#a8383f', [[128, 84], [172, 128], [128, 172], [84, 128]]);
    [[0, 0], [N, 0], [0, N], [N, N]].forEach(([x, y]) => poly(g, '#a8383f', [[x, y - 40], [x + 40, y], [x, y + 40], [x - 40, y]]));
  }],
  beams: [2.4, (g) => {
    fill(g, '#f3e5c8');
    [0, 128].forEach((y) => (fill(g, '#8a5a38', 0, y, N, 42), fill(g, '#a06c46', 0, y, N, 9)));
    fill(g, '#7a4d2f', 106, 0, 40, N);
    fill(g, '#93613d', 106, 0, 9, N);
  }],
  crownpaper: [H, (g) => {
    [0, 1, 2, 3].forEach((k) => fill(g, k % 2 ? '#fbd9e6' : '#f8c3d8', k * 64, 0, 64, N));
    [0, 1, 2, 3].forEach((k) => [0, 1].forEach((j) => royal(g, '#f2b83a', k * 64 + 32, 34 + j * 76 + (k % 2) * 38, 0.66, k % 2 ? ['#ff7fa6', '#ffffff', '#ff7fa6'] : ['#ffffff', '#ff7fa6', '#ffffff'])));
    fill(g, GOLD, 0, 164, N, 7);
    fill(g, '#ffffff', 0, 171, N, 85);
    [0, 1, 2, 3].forEach((k) => (fill(g, '#f7b7cf', k * 64 + 8, 182, 48, 60), fill(g, '#fdeaf2', k * 64 + 12, 186, 40, 52)));
  }],
  lilacdamask: [1.6, (g) => {
    fill(g, '#cdb6ec');
    [[64, 68], [192, 196]].forEach(([x, y]) => lily(g, '#b393e0', x, y, 1.55));
    [[192, 64], [64, 192]].forEach(([x, y]) => (poly(g, '#e2d3f7', [[x, y - 34], [x + 34, y], [x, y + 34], [x - 34, y]]), poly(g, '#cdb6ec', [[x, y - 17], [x + 17, y], [x, y + 17], [x - 17, y]])));
  }],
  // The wizard's tower: a night sky with planets, and a town with a thousand towers
  nightstars: [H, (g) => {
    [['#232a66', 0, 84], ['#2d3379', 84, 60], ['#3f3f92', 144, 112]].forEach(([c, y, h]) => fill(g, c, 0, y, N, h));
    disc(g, '#ffe9a8', 52, 56, 29);
    disc(g, '#232a66', 65, 48, 25);
    disc(g, '#f08a3c', 188, 58, 21);
    disc(g, '#ffb36b', 183, 52, 9);
    g.strokeStyle = '#ffd98a';
    g.lineWidth = 7;
    g.beginPath();
    g.ellipse(188, 58, 37, 10, -0.35, -0.35, 3.5);
    g.stroke();
    disc(g, '#ff9ab8', 118, 116, 15);
    fill(g, '#ffd0de', 104, 111, 28, 5);
    g.strokeStyle = '#8f93e0';
    g.lineWidth = 3;
    g.beginPath();
    [[16, 128], [40, 108], [70, 124], [62, 150], [34, 152]].forEach(([x, y]) => g.lineTo(x, y));
    g.stroke();
    [[16, 128], [40, 108], [70, 124], [62, 150], [34, 152]].forEach(([x, y]) => disc(g, '#ffffff', x, y, 5));
    [[112, 34, 12], [232, 110, 11], [158, 104, 9], [96, 74, 8], [222, 20, 8], [16, 14, 8], [188, 140, 12]].forEach(([x, y, r]) => star(g, '#ffe27a', x, y, r));
    [[0, 206, 30], [36, 186, 26], [70, 214, 34], [112, 178, 28], [148, 204, 34], [190, 190, 26], [224, 210, 32]].forEach(([x, y, w]) => {
      fill(g, '#1b1f52', x, y, w, N - y);
      poly(g, '#1b1f52', [[x - 5, y + 1], [x + w / 2, y - 30], [x + w + 5, y + 1]]);
      fill(g, '#ffd76a', x + w / 2 - 4, y + 13, 8, 12);
    });
    fill(g, '#1b1f52', 0, 236, N, 20);
  }],
  magicfloor: [1.8, (g) => {
    ['#6447a0', '#553a88', '#6d50ab', '#5b408f'].forEach((c, k) => {
      fill(g, c, 0, k * 64, N, 64);
      fill(g, '#452f78', 0, k * 64, N, 5);
      fill(g, '#452f78', (k * 96 + 50) % N, k * 64, 5, 64);
    });
    [[96, 34], [214, 98], [40, 160], [160, 226]].forEach(([x, y], i) => star(g, i % 2 ? '#ffd76a' : '#a98ae0', x, y, 15));
  }],
  stablewall: [H, (g) => {
    for (let k = 0; k < 8; k++) fill(g, ['#dba76d', '#cf955b', '#e2b27b', '#c98d54'][(k * 3) % 4], k * 32, 0, 32, N), fill(g, '#a8723f', k * 32, 0, 3, N);
    [0, 126, 240].forEach((y) => (fill(g, '#8a5a33', 0, y, N, 18), fill(g, '#a06c40', 0, y, N, 4)));
    [[64, 66], [192, 66]].forEach(([x, y]) => horseshoe(g, '#5b4a44', x, y, 1.35));
    poly(g, '#96643a', [[0, 226], [128, 144], [128, 158], [0, 240]]);
    poly(g, '#96643a', [[128, 144], [256, 226], [256, 240], [128, 158]]);
  }],
  // A house with wooden beams
  timber: [H, (g) => {
    fill(g, '#faeed6');
    const beam = '#7b4a2d';
    [0, 112, 240].forEach((y) => fill(g, beam, 0, y, N, 16));
    [0, 121, 248].forEach((x) => fill(g, beam, x, 0, x === 121 ? 14 : 8, N));
    [[8, 128, 121, 240], [248, 128, 135, 240]].forEach(([x0, y0, x1, y1]) => poly(g, beam, [[x0, y1 - 15], [x0, y1], [x1, y0 + 15], [x1, y0]]));
    fill(g, beam, 40, 34, 48, 54);
    fill(g, '#ffe39a', 46, 40, 36, 42);
    fill(g, beam, 61.5, 40, 5, 42);
    fill(g, beam, 46, 58.5, 36, 5);
    [22, 90].forEach((x) => (fill(g, '#5a9c62', x, 34, 16, 54), fill(g, '#478350', x + 4, 40, 8, 42)));
    fill(g, '#c9764f', 30, 90, 68, 12);
    [38, 52, 66, 80, 90].forEach((x, i) => disc(g, i % 2 ? RED : '#ff9ab8', x, 89, 7));
    [[165, 30], [219, 82]].forEach(([x, y]) => poly(g, '#e8d3ac', [[x, y - 14], [x + 14, y], [x, y + 14], [x - 14, y]]));
  }],
  woodpanels: [1, (g) => {
    fill(g, '#c08a56');
    [[0, 0, N, 20], [0, 236, N, 20], [0, 0, 20, N], [236, 0, 20, N]].forEach(([x, y, w, h]) => fill(g, '#8a5a33', x, y, w, h));
    poly(g, '#a06c40', [[20, 20], [44, 20], [236, 212], [236, 236], [212, 236], [20, 44]]);
    poly(g, '#a06c40', [[236, 20], [236, 44], [44, 236], [20, 236], [20, 212], [212, 20]]);
  }],
  strawfloor: [2, (g) => {
    const r = dice(15);
    fill(g, '#e2bf76');
    for (let i = 0; i < 40; i++) {
      const [x, y, a] = [r() * N, r() * N, r() * 3];
      wrap(g, () => {
        g.save();
        g.translate(x, y);
        g.rotate(a);
        fill(g, ['#f3d897', '#cda257', '#f9e6b4', '#d9b065'][i % 4], -26, -4, 52, 8);
        g.restore();
      });
    }
  }],
  castlewall: [1.6, (g) => blocks(g, 0, 4, 64, ['#d3cabb', '#c5bbaa', '#dcd4c7', '#bab09f'], '#a0968a', 11, 128, 4)],
  cobbles: [1.7, (g) => {
    const r = dice(9);
    fill(g, '#b5a78e');
    for (let j = 0; j < 5; j++)
      for (let k = 0; k < 4; k++) {
        const [x, y, s] = [k * 64 + (j % 2) * 32 + r() * 8, j * 51.2 + 24 + r() * 6, 25 + r() * 5];
        const c = ['#dccfb8', '#cfc1a7', '#e6dbc8', '#c6b79c'][Math.floor(r() * 4)];
        wrap(g, () => disc(g, c, x, y, s + 3, s * 0.82));
      }
  }],
  // The rose garden: a hedge full of roses, with a white trellis along the bottom
  rosehedge: [H, (g) => {
    const r = dice(27);
    fill(g, '#3d8a4c');
    for (let i = 0; i < 46; i++) {
      const [x, y, a] = [r() * N, r() * 190, r() * 3];
      across(g, () => disc(g, ['#4c9f5a', '#33783f', '#5cae66'][i % 3], x, y, 19, 11, a));
    }
    [[30, 34, 0], [96, 62, 1], [166, 30, 2], [226, 74, 0], [58, 112, 2], [130, 126, 0], [200, 134, 1], [250, 150, 2]].forEach(([x, y, k]) => across(g, () => bloom(g, [RED, '#ff9ab8', '#fff3dc'][k], ['#9c2230', '#e8688f', '#f2cf8a'][k], x, y, 20)));
    fill(g, '#2f7340', 0, 180, N, 76);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 6;
    for (let k = -2; k < 9; k++) sides.forEach((a) => {
      g.beginPath();
      g.moveTo(k * 32 + 16 - a * 38, 180);
      g.lineTo(k * 32 + 16 + a * 38, 256);
      g.stroke();
    });
    fill(g, '#ffffff', 0, 172, N, 11);
    fill(g, '#ffffff', 0, 245, N, 11);
  }],
  petalgrass: [2.2, (g) => {
    const r = dice(35);
    fill(g, '#8fca6d');
    for (let i = 0; i < 18; i++) {
      const [x, y, s] = [r() * N, r() * N, 16 + r() * 18];
      wrap(g, () => disc(g, i % 2 ? '#9dd67c' : '#80bb5f', x, y, s * 1.4, s * 0.8));
    }
    for (let i = 0; i < 20; i++) {
      const [x, y, a] = [r() * N, r() * N, r() * 3];
      wrap(g, () => disc(g, ['#ffb8cf', '#ff9ab8', '#ffe0ea'][i % 3], x, y, 9, 5.5, a));
    }
  }],
  // The kitchen: wheat over blue and white tiles
  kitchenwall: [H, (g) => {
    fill(g, '#fce9c0');
    [0, 1, 2, 3].forEach((k) => {
      const [x, y] = [k * 64 + 32, (k % 2) * 20 + 128];
      fill(g, '#c98a3c', x - 2, y - 80, 4, 84);
      for (let i = 0; i < 5; i++) sides.forEach((a) => leaf(g, i % 2 ? '#e0a040' : '#efb856', x, y - 34 - i * 12, 24, 5.5, -Math.PI / 2 + a * 0.75));
      leaf(g, '#efb856', x, y - 88, 24, 6, -Math.PI / 2);
    });
    fill(g, '#fce9c0', 0, 150, N, 10);
    fill(g, '#3f78b8', 0, 158, N, 8);
    for (let j = 0; j < 3; j++)
      for (let k = 0; k < 8; k++) {
        fill(g, (j + k) % 2 ? '#ffffff' : '#dcebf7', k * 32, 166 + j * 30, 32, 30);
        const [x, y] = [k * 32 + 16, 181 + j * 30];
        if ((j + k) % 2) [0, 1, 2, 3].forEach((q) => disc(g, '#4a8ac8', x + Math.cos(q * 1.571) * 6.5, y + Math.sin(q * 1.571) * 6.5, 4.5));
        else poly(g, '#8fbbe0', [[x, y - 8], [x + 8, y], [x, y + 8], [x - 8, y]]);
      }
  }],
  claytiles: [1.2, (g) => {
    fill(g, '#f3dfc3');
    [[0, 0, '#d98a5c'], [128, 0, '#cd7a4c'], [0, 128, '#cf8053'], [128, 128, '#e09a70']].forEach(([x, y, c]) => fill(g, c, x + 4, y + 4, 120, 120));
    [[0, 0], [128, 0], [0, 128], [128, 128]].forEach(([x, y]) => wrap(g, () => poly(g, '#f3dfc3', [[x, y - 26], [x + 26, y], [x, y + 26], [x - 26, y]])));
    [[0, 0], [128, 0], [0, 128], [128, 128]].forEach(([x, y]) => wrap(g, () => poly(g, '#3f78b8', [[x, y - 17], [x + 17, y], [x, y + 17], [x - 17, y]])));
  }],
  // The treasury: jewels behind golden bars
  jewelwall: [H, (g) => {
    fill(g, '#1f6f78');
    g.strokeStyle = GOLD;
    g.lineWidth = 7;
    for (let k = -2; k < 6; k++) sides.forEach((a) => {
      g.beginPath();
      g.moveTo(k * 64 + 32 - a * 88, 0);
      g.lineTo(k * 64 + 32 + a * 88, 176);
      g.stroke();
    });
    const gems = [['#e8434f', '#ff8f97'], ['#4a90e2', '#a5cbf5'], ['#a06be0', '#d0b0f7'], ['#46c98f', '#a3ecc8']];
    [[0, 44], [64, 44], [128, 44], [192, 44], [32, 88], [96, 88], [160, 88], [224, 88], [0, 132], [64, 132], [128, 132], [192, 132]].forEach(([x, y], i) => across(g, () => gem(g, ...gems[(i * 3) % 4], x, y, 16)));
    fill(g, GOLD, 0, 176, N, 9);
    fill(g, '#134c54', 0, 185, N, 71);
    [0, 1, 2, 3].forEach((k) => (disc(g, '#c98a1c', k * 64 + 32, 220, 26), disc(g, '#ffd35a', k * 64 + 32, 218, 24), disc(g, '#e3a42a', k * 64 + 32, 218, 16), star(g, '#ffd35a', k * 64 + 32, 219, 13)));
    fill(g, GOLD, 0, 248, N, 8);
  }],
  marblechecks: [1.4, (g) => {
    checks('#fdf6e6', '#58b2a8')(g);
    [[0, 0], [128, 0], [0, 128], [128, 128]].forEach(([x, y]) => wrap(g, () => poly(g, GOLD, [[x, y - 24], [x + 24, y], [x, y + 24], [x - 24, y]])));
  }],
  // The dragon's cave: layers of purple rock with crystals growing out of it
  cavewall: [H, (g) => {
    const layer = (c, y, high, shift) => {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(0, N);
      for (let x = 0; x <= N; x += 8) g.lineTo(x, y + Math.sin((x / N) * Math.PI * 4 + shift) * high + Math.sin((x / N) * Math.PI * 6 + shift * 2) * high * 0.5);
      g.lineTo(N, N);
      g.fill();
    };
    fill(g, '#5a4d85');
    [['#6b5e98', 44, 9, 0.4], ['#7d70ab', 88, 10, 2.2], ['#65588f', 136, 9, 4], ['#51457a', 186, 8, 1.2]].forEach((a) => layer(...a));
    [[40, 200, 0.2, '#7fe3ff', '#c8f4ff', 1], [58, 206, 0.5, '#4fc4ea', '#a5e9ff', 0.7], [22, 206, -0.35, '#4fc4ea', '#a5e9ff', 0.65], [168, 150, 0, '#ff9ddf', '#ffd3f1', 0.9], [186, 156, 0.45, '#e874c6', '#ffb6e6', 0.6], [150, 156, -0.4, '#e874c6', '#ffb6e6', 0.6], [226, 232, 0.1, '#c78bff', '#e6ccff', 0.95], [208, 236, -0.4, '#a566e8', '#d3a9ff', 0.6]].forEach(([x, y, a, c, light, s]) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      poly(g, c, [[-10 * s, 8], [-12 * s, -34 * s], [0, -58 * s], [12 * s, -34 * s], [10 * s, 8]]);
      poly(g, light, [[-10 * s, 8], [-12 * s, -34 * s], [0, -58 * s], [-2 * s, -30 * s], [-2 * s, 8]]);
      g.restore();
    });
  }],
  caverocks: [H, (g) => {
    const r = dice(19);
    fill(g, '#5c5478');
    for (let j = 0; j < 6; j++)
      for (let k = 0; k < 4; k++) {
        const [x, y, s] = [k * 64 + (j % 2) * 32 + r() * 10, j * 44 + 18 + r() * 8, 27 + r() * 8];
        const c = ['#8f87a8', '#9f97b8', '#7f7798', '#aaa3c0'][Math.floor(r() * 4)];
        across(g, () => (disc(g, c, x, y, s + 4, s * 0.8), disc(g, 'rgba(255,255,255,0.16)', x - s * 0.25, y - s * 0.25, s * 0.5, s * 0.3)));
      }
    for (let k = 0; k < 16; k++) poly(g, k % 2 ? '#5fa85a' : '#77bd66', [[k * 16, N], [k * 16 + 4, 226 + (k % 3) * 7], [k * 16 + 16, N]]);
  }],
  cavefloor: [2.2, (g) => {
    const r = dice(51);
    fill(g, '#6d6296');
    for (let i = 0; i < 16; i++) {
      const [x, y, s] = [r() * N, r() * N, 18 + r() * 20];
      wrap(g, () => disc(g, i % 2 ? '#7a6fa4' : '#625789', x, y, s * 1.35, s * 0.85));
    }
    [[40, 60], [150, 32], [206, 140], [90, 190], [172, 226]].forEach(([x, y]) => (disc(g, '#b87a14', x, y + 2, 10), disc(g, '#ffd35a', x, y, 9)));
  }],

  // On loose things
  coins: [0.8, (g) => {
    const r = dice(8);
    fill(g, '#c98a1c');
    for (let i = 0; i < 40; i++) {
      const [x, y] = [r() * N, r() * N];
      wrap(g, () => (disc(g, '#b0700f', x, y + 3, 27, 24), disc(g, i % 2 ? '#ffd35a' : '#f5bd3a', x, y, 26, 23), disc(g, i % 2 ? '#f0b02e' : '#dd9a20', x, y, 16, 14)));
    }
  }],
  coin: [0, (g) => {
    fill(g, '#e3a42a');
    disc(g, '#ffd35a', 128, 128, 108);
    disc(g, '#f0b02e', 128, 128, 88);
    royal(g, '#ffe38f', 128, 134, 1.7, null);
  }],
  shieldlion: [0, (g) => {
    fill(g, GOLD);
    [[14, 14, RED], [128, 14, BLUE], [14, 128, BLUE], [128, 128, RED]].forEach(([x, y, c]) => fill(g, c, x, y, 114, 114));
    fill(g, GOLD, 122, 14, 12, 228);
    fill(g, GOLD, 14, 122, 228, 12);
    lionFace(g, 128, 124, 1.5);
  }],
  bullseye: [0, (g) => {
    fill(g, '#fff3dc');
    [[112, BLUE], [88, '#fff3dc'], [64, RED], [40, '#fff3dc'], [20, GOLD]].forEach(([r, c]) => disc(g, c, 128, 128, r));
  }],
  spokes: [0, (g) => {
    fill(g, '#a8713f');
    disc(g, '#4a3020', 128, 128, 98);
    for (let k = 0; k < 4; k++) {
      const [c, s] = [Math.cos(k * 0.785), Math.sin(k * 0.785)];
      poly(g, '#a8713f', [[128 + c * 100 - s * 9, 128 + s * 100 + c * 9], [128 + c * 100 + s * 9, 128 + s * 100 - c * 9], [128 - c * 100 + s * 9, 128 - s * 100 - c * 9], [128 - c * 100 - s * 9, 128 - s * 100 + c * 9]]);
    }
    disc(g, '#c9925a', 128, 128, 32);
    disc(g, '#4a3020', 128, 128, 11);
  }],
  goldwheel: [0, (g) => {
    fill(g, GOLD);
    disc(g, '#7a2a4a', 128, 128, 98);
    for (let k = 0; k < 5; k++) {
      const [c, s] = [Math.cos(k * 0.628), Math.sin(k * 0.628)];
      poly(g, GOLD, [[128 + c * 100 - s * 7, 128 + s * 100 + c * 7], [128 + c * 100 + s * 7, 128 + s * 100 - c * 7], [128 - c * 100 + s * 7, 128 - s * 100 - c * 7], [128 - c * 100 - s * 7, 128 - s * 100 + c * 7]]);
    }
    disc(g, '#ffe39a', 128, 128, 34);
    bloom(g, '#ff9ab8', RED, 128, 128, 26);
  }],
  cheeseholes: [0, cheeseLook],
  bubbling: [0.6, (g) => {
    fill(g, '#8f5cf0');
    [[50, 60, 30], [160, 40, 18], [210, 120, 32], [110, 140, 22], [40, 190, 20], [160, 206, 30], [92, 226, 12], [226, 214, 12], [110, 76, 10]].forEach(([x, y, r], i) => wrap(g, () => (disc(g, i % 2 ? '#7fe3ff' : '#c9a6ff', x, y, r), disc(g, '#ffffff', x - r * 0.3, y - r * 0.3, r * 0.26))));
  }],
  spell1: [0, (g) => {
    fill(g, CREAM);
    [24, 38].forEach((y) => fill(g, '#b99a6a', 30, y, 196, 7));
    disc(g, PURPLE, 128, 142, 78);
    disc(g, CREAM, 128, 142, 66);
    star(g, GOLD, 128, 144, 60);
  }],
  spell2: [0, (g) => {
    fill(g, CREAM);
    disc(g, '#5fc3bd', 84, 76, 46);
    disc(g, CREAM, 104, 66, 38);
    star(g, RED, 188, 62, 30);
    [140, 164, 188, 212].forEach((y, i) => fill(g, '#b99a6a', 30, y, [196, 160, 196, 110][i], 9));
  }],
  lilytile: [0, (g) => {
    fill(g, '#ffffff');
    fill(g, BLUE, 14, 14, 228, 228);
    [[14, 14], [242, 14], [14, 242], [242, 242]].forEach(([x, y]) => disc(g, GOLD, x, y, 34));
    lily(g, '#ffffff', 128, 136, 2.3);
  }],
  // White, so that an egg or a dragon can have any color
  dragonscales: [0.5, (g) => {
    fill(g, '#cfcfcf');
    for (let j = 6; j >= -1; j--)
      for (let k = -1; k < 5; k++) {
        const [x, y] = [k * 64 + (j & 1) * 32, j * 42.67];
        disc(g, '#bdbdbd', x, y + 14, 34, 36);
        disc(g, (k + 5) % 2 ? '#ffffff' : '#ebebeb', x, y + 9, 31, 34);
      }
  }],
  mirrorface: [0, (g) => {
    fill(g, '#5fc3bd');
    disc(g, '#a9e8e2', 128, 128, 112);
    disc(g, '#8fdcd5', 128, 128, 92);
    disc(g, '#3f9a92', 128, 130, 58, 70);
    sides.forEach((a) => (disc(g, '#e9fffc', 128 + a * 24, 112, 15, 10, a * 0.25), disc(g, INK, 128 + a * 24, 113, 6), poly(g, '#2b7a73', [[128 + a * 8, 94], [128 + a * 46, 82], [128 + a * 44, 92], [128 + a * 10, 104]])));
    smile(g, '#2b7a73', 128, 146, 28);
  }],
  roses: [0.9, (g) => {
    fill(g, CREAM);
    [[64, 70, 0], [192, 186, 1]].forEach(([x, y, k]) => {
      [0.4, 2.7, 4.2].forEach((a) => leaf(g, '#5fae68', x, y, 62, 13, a));
      bloom(g, k ? '#ff9ab8' : RED, k ? '#e8688f' : '#9c2230', x, y, 38);
    });
    [[192, 62], [64, 198]].forEach(([x, y]) => (disc(g, '#8fc7ea', x, y, 15), disc(g, GOLD, x, y, 6)));
  }],
  lutefront: [0, (g) => {
    fill(g, '#f2c680');
    disc(g, CREAM, 128, 108, 60);
    disc(g, '#8a4f26', 128, 108, 48);
    fill(g, '#6f452b', 70, 206, 116, 16);
    [84, 106, 128, 150, 172].forEach((x) => fill(g, '#fffaf0', x - 2, 0, 4, 212));
  }],
  bannercrown: [0, sized(110, 220, (g) => {
    fill(g, GOLD, 0, 0, 110, 220);
    fill(g, BLUE, 8, 8, 94, 190);
    royal(g, GOLD, 55, 66, 1.05);
    lily(g, '#ffffff', 55, 138, 1.15);
    for (let k = 0; k < 6; k++) fill(g, k % 2 ? '#c98a1c' : '#ffd35a', k * 18.4, 200, 18.4, 20);
  })],

  // The great hall
  redrunner: [0, sized(100, 300, (g) => {
    fill(g, GOLD, 0, 0, 100, 300);
    fill(g, RED, 7, 7, 86, 286);
    fill(g, GOLD, 14, 14, 72, 272);
    fill(g, '#b3283a', 17, 17, 66, 266);
    [52, 118, 184, 250].forEach((y) => lily(g, '#ffcf5a', 50, y, 0.95));
    [85, 151, 217].forEach((y) => poly(g, '#e4606a', [[50, y - 9], [59, y], [50, y + 9], [41, y]]));
  })],
  thronevelvet: [0, sized(80, 96, (g) => {
    fill(g, '#b3283a', 0, 0, 80, 96);
    [[14, 14], [66, 14], [14, 82], [66, 82], [40, 8], [40, 88], [12, 48], [68, 48]].forEach(([x, y]) => disc(g, GOLD, x, y, 3.6));
    lily(g, '#ffcf5a', 40, 48, 0.95);
  })],
  // A cloth that hangs behind the throne
  thronecloth: [0, sized(320, 260, (g) => {
    fill(g, '#24418a', 0, 0, 320, 260);
    for (let j = 0; j < 4; j++) for (let k = 0; k < 7; k++) lily(g, '#4a6fc4', k * 50 + (j % 2) * 25 - 4, 34 + j * 62, 0.55);
    sides.forEach((a) => {
      const x = 160 + a * 160;
      poly(g, RED, [[x, 0], [x - a * 74, 0], [x - a * 52, 120], [x - a * 26, 150], [x - a * 34, 260], [x, 260]]);
      poly(g, '#a3202e', [[x, 0], [x - a * 40, 0], [x - a * 30, 120], [x - a * 14, 150], [x - a * 18, 260], [x, 260]]);
      poly(g, GOLD, [[x, 138], [x - a * 34, 142], [x - a * 30, 158], [x, 154]]);
    });
    lionFace(g, 160, 74, 0.9);
    royal(g, GOLD, 160, 24, 0.82);
    fill(g, GOLD, 0, 0, 320, 8);
  })],
  tablecloth: [0, (g) => {
    fill(g, '#fffaf0');
    fill(g, RED, 0, 0, N, 40);
    for (let k = 0; k < 4; k++) poly(g, RED, [[k * 64, 40], [k * 64 + 64, 40], [k * 64 + 32, 92]]);
    lily(g, GOLD, 64, 156, 1.1);
    royal(g, GOLD, 192, 160, 0.95);
    fill(g, GOLD, 0, 218, N, 10);
    fill(g, RED, 0, 228, N, 28);
  }],
  fireplace: [0, sized(175, 135, (g) => {
    fill(g, '#cfc4b0', 0, 0, 175, 135);
    [0, 1, 2, 3].forEach((j) => [0, 145].forEach((x) => fill(g, j % 2 ? '#b8ac96' : '#ded4c2', x, j * 34, 30, 31)));
    disc(g, '#8f8471', 87.5, 66, 58);
    fill(g, '#8f8471', 29.5, 66, 116, 69);
    disc(g, '#3a2a2e', 87.5, 68, 49);
    fill(g, '#3a2a2e', 38.5, 68, 98, 67);
    flames(g, 87.5, 118, 74, 84);
    [[62, 122, 0.12], [112, 122, -0.12]].forEach(([x, y, a]) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      fill(g, '#8a5a33', -30, -6, 60, 13);
      g.restore();
    });
  })],
  glassknight: [0, stained((g) => {
    rays(g, 52, 78, ['#4a90e2', '#7db8f0', '#2f6fc0', '#9fd0f7']);
    [[52, 38, 11, RED], [60, 28, 11, RED], [70, 24, 9, '#ff7a6b'], [44, 30, 8, '#ff7a6b']].forEach(([x, y, r, c]) => disc(g, c, x, y, r));
    disc(g, '#3a3348', 52, 76, 30, 34);
    disc(g, '#dfe8f0', 52, 76, 26, 30);
    fill(g, '#3a3348', 28, 68, 48, 9);
    fill(g, GOLD, 49, 50, 7, 56);
    [[40, 90], [40, 98], [64, 90], [64, 98]].forEach(([x, y]) => fill(g, '#3a3348', x - 4, y, 8, 3.5));
    fill(g, '#3a3348', 0, 112, 105, 4);
    fill(g, '#ffd35a', 10, 116, 86, 74);
    arms(g, 52, 150, 0.68, RED, '#ff7a6b', (c, x, y, s) => lily(c, '#fff3dc', x, y, s));
  })],
  glassrose: [0, stained((g) => {
    rays(g, 52, 70, ['#8fdcd5', '#5fc3bd', '#c5f0ea', '#46a89f']);
    fill(g, '#3a3348', 49, 90, 8, 100);
    fill(g, '#5fae68', 51, 90, 4, 100);
    [[128, 0.35], [150, 2.75], [168, 0.3]].forEach(([y, a]) => (leaf(g, '#3a3348', 52, y, 44, 13, a), leaf(g, '#77c46f', 53, y, 38, 9.5, a)));
    disc(g, '#3a3348', 52, 70, 37);
    for (let k = 0; k < 6; k++) disc(g, k % 2 ? '#ff5f7a' : '#e8434f', 52 + Math.cos(k * 1.047) * 19, 70 + Math.sin(k * 1.047) * 19, 14.5);
    disc(g, '#3a3348', 52, 70, 18);
    disc(g, '#ff9ab8', 52, 70, 15);
    disc(g, '#ffd35a', 52, 70, 7);
  })],
  bannerlion: [0, sized(120, 220, (g) => {
    fill(g, GOLD, 0, 0, 120, 220);
    fill(g, '#b3283a', 8, 10, 104, 186);
    lionFace(g, 60, 84, 0.92);
    lily(g, GOLD, 60, 164, 0.75);
    for (let k = 0; k < 6; k++) fill(g, k % 2 ? '#c98a1c' : '#ffd35a', k * 20, 198, 20, 22);
  })],
  bannerdragon: [0, sized(120, 220, (g) => {
    fill(g, GOLD, 0, 0, 120, 220);
    fill(g, '#24418a', 8, 10, 104, 186);
    dragonFace(g, 60, 92, 0.76);
    [30, 60, 90].forEach((x) => star(g, GOLD, x, 162, 13));
    for (let k = 0; k < 6; k++) fill(g, k % 2 ? '#c98a1c' : '#ffd35a', k * 20, 198, 20, 22);
  })],
  unicorn: [0, sized(230, 170, (g) => {
    fill(g, '#7fd0ea', 0, 0, 230, 170);
    disc(g, '#ffe9a8', 52, 48, 28);
    disc(g, '#6fc36a', 30, 176, 96, 46);
    disc(g, '#8fd46a', 190, 182, 104, 50);
    cloud(g, 180, 34, 0.9);
    horseHead(g, 118, 74, 0.98, '#ffffff', ['#ff9ab8', '#ffd35a', '#8fdcd5', '#c9a6ff'], '#ffd0de');
    poly(g, GOLD, [[104, 54], [114, 47], [84, 8]]);
    [[24, 100], [206, 92], [34, 22]].forEach(([x, y]) => star(g, '#ffffff', x, y, 10));
  })],
  kingportrait: [0, sized(120, 170, (g) => {
    fill(g, '#2f8f8b', 0, 0, 120, 170);
    disc(g, '#46a89f', 60, 78, 54);
    sitter(g, 60, 78, 0.92, RED, () => {}, (c, x, y, s) => {
      disc(c, '#ffffff', x, y + 34 * s, 27 * s, 26 * s);
      sides.forEach((a) => (disc(c, '#ffffff', x + a * 19 * s, y + 18 * s, 12 * s, 15 * s), disc(c, '#e6ecf2', x + a * 10 * s, y + 15 * s, 11 * s, 6 * s, a * 0.3), fill(c, '#ffffff', x + a * 9 * s - 7 * s, y - 11 * s, 14 * s, 4 * s)));
      smile(c, '#c25a5a', x, y + 19 * s, 6 * s);
      royal(c, GOLD, x, y - 34 * s, s * 0.95);
    });
    fill(g, '#ffffff', 16, 146, 88, 12);
    [26, 43, 60, 77, 94].forEach((x) => fill(g, INK, x - 1.5, 148, 3, 7));
  })],

  // The armory
  swordrack: [0, sized(260, 190, (g) => {
    fill(g, '#8a5a38', 0, 0, 260, 190);
    for (let k = 0; k < 7; k++) fill(g, '#a06c46', k * 38 + 3, 0, 32, 190);
    [30, 62, 94, 166, 198, 230].forEach((x, i) => sword(g, x, 18, 158, 12, '#e3ebf2', [WINE, BLUE, GREEN][i % 3]));
    arms(g, 130, 92, 0.98, BLUE, '#5f9ae0', (c, x, y, s) => lionFace(c, x, y - 2, s * 0.56));
    [0, 172].forEach((x) => fill(g, '#5f3a22', x, 52, 88, 9));
    [[0, 0, 260, 8], [0, 182, 260, 8], [0, 0, 8, 190], [252, 0, 8, 190]].forEach(([x, y, w, h]) => fill(g, '#5f3a22', x, y, w, h));
  })],
  spearrack: [0, sized(250, 190, (g) => {
    fill(g, '#8a5a38', 0, 0, 250, 190);
    for (let k = 0; k < 7; k++) fill(g, '#a06c46', k * 36 + 3, 0, 30, 190);
    [24, 125, 226].forEach((x) => {
      fill(g, '#e2c08f', x - 3.5, 40, 7, 142);
      poly(g, '#e3ebf2', [[x, 10], [x + 9, 32], [x, 48], [x - 9, 32]]);
      poly(g, '#e3ebf2', [[x + 4, 52], [x + 24, 44], [x + 24, 78], [x + 4, 70]]);
      poly(g, '#a9b8c6', [[x - 4, 56], [x - 18, 61], [x - 4, 66]]);
    });
    [[74, 104, RED, '#e4606a'], [176, 104, GREEN, '#77c46f']].forEach(([x, y, a, c], i) => {
      disc(g, GOLD, x, y, 39);
      disc(g, a, x, y, 33);
      poly(g, c, [[x, y - 33], [x + 24, y - 23], [x + 33, y], [x, y]]);
      poly(g, c, [[x, y + 33], [x - 24, y + 23], [x - 33, y], [x, y]]);
      disc(g, GOLD, x, y, 12);
      disc(g, i ? RED : BLUE, x, y, 6);
    });
    fill(g, '#5f3a22', 0, 156, 250, 9);
    [[0, 0, 250, 8], [0, 182, 250, 8], [0, 0, 8, 190], [242, 0, 8, 190]].forEach(([x, y, w, h]) => fill(g, '#5f3a22', x, y, w, h));
  })],
  coals: [0, sized(120, 62, (g) => {
    const r = dice(5);
    fill(g, '#5a2a26', 0, 0, 120, 62);
    for (let i = 0; i < 26; i++) disc(g, ['#ff8a2e', '#ffd76a', '#e5482f', '#8a3a2a'][i % 4], 8 + r() * 104, 7 + r() * 48, 8, 6.5);
  })],
  wanteddragon: [0, sized(230, 180, (g) => {
    fill(g, '#f3dfb4', 0, 0, 230, 180);
    [[0, 0, 230, 6], [0, 174, 230, 6], [0, 0, 6, 180], [224, 0, 6, 180]].forEach(([x, y, w, h]) => fill(g, '#b98a4a', x, y, w, h));
    word(g, 'BEWARE', RED, 45, 14, 140, 26);
    dragonFace(g, 115, 112, 0.98);
    sides.forEach((a) => sword(g, 115 + a * 88, 52, 116, 10));
  })],

  // The royal bedroom
  headboard: [0, sized(206, 192, (g) => {
    fill(g, GOLD, 0, 0, 206, 192);
    fill(g, '#ff9ab8', 9, 9, 188, 183);
    for (let j = 0; j < 5; j++) for (let k = 0; k < 7; k++) disc(g, '#ffc2d4', 16 + k * 29 + (j % 2) * 14, 22 + j * 34, 4);
    disc(g, '#ffffff', 103, 70, 40);
    royal(g, GOLD, 103, 74, 0.92);
  })],
  royalquilt: [0, sized(194, 216, (g) => {
    const c = ['#c9a6ff', '#ffc2d4', '#a98ae0', '#ffe3ee'];
    for (let j = 0; j < 5; j++) for (let k = 0; k < 4; k++) {
      const [x, y] = [k * 48.5, j * 43.2];
      fill(g, c[(k + j * 3) % 4], x, y, 49, 44);
      if ((j + k) % 2) star(g, '#ffffff', x + 24, y + 23, 13);
      else (disc(g, '#ff7fa6', x + 19, y + 18, 7), disc(g, '#ff7fa6', x + 30, y + 18, 7), poly(g, '#ff7fa6', [[x + 12.5, y + 21], [x + 36.5, y + 21], [x + 24.5, y + 34]]));
    }
  })],
  fringe: [0, sized(57, 20, (g) => {
    fill(g, WINE, 0, 0, 57, 20);
    fill(g, GOLD, 0, 0, 57, 5);
    [0, 1, 2].forEach((k) => (disc(g, GOLD, k * 19 + 9.5, 20, 7.5, 8), disc(g, WINE, k * 19 + 9.5, 20, 4, 4.5)));
  })],
  smalldrawers: [0, (g) => {
    fill(g, '#f7c3d6');
    [0, 1].forEach((j) => {
      fill(g, '#ffffff', 16, 14 + j * 122, 224, 106);
      fill(g, '#fdeaf2', 28, 26 + j * 122, 200, 82);
      disc(g, GOLD, 128, 67 + j * 122, 15);
    });
  }],
  wardrobe: [0, sized(172, 210, (g) => {
    fill(g, '#ffffff', 0, 0, 172, 210);
    [0, 1].forEach((k) => {
      const x = 8 + k * 80;
      fill(g, GOLD, x, 10, 76, 188);
      fill(g, '#fdeaf2', x + 3, 13, 70, 182);
      fill(g, '#ff9ab8', x + 11, 24, 54, 96);
      disc(g, '#ff9ab8', x + 38, 26, 27, 9);
      royal(g, GOLD, x + 38, 66, 0.66, ['#ffffff', '#ffffff', '#ffffff']);
      fill(g, '#ff9ab8', x + 11, 134, 54, 50);
      lily(g, '#ffffff', x + 38, 158, 0.6);
    });
    [79, 93].forEach((x) => disc(g, '#c98a1c', x, 128, 4.5));
  })],
  royalmirror: [0, sized(110, 130, (g) => {
    fill(g, '#bfe6f5', 0, 0, 110, 130);
    [[10, 34], [56, 16]].forEach(([x, w]) => poly(g, '#e3f6fc', [[x + 40, 0], [x + 40 + w, 0], [x - 30 + w, 130], [x - 30, 130]]));
    [[0, 0], [110, 0], [0, 130], [110, 130]].forEach(([x, y]) => (disc(g, GOLD, x, y, 24), disc(g, '#ffe39a', x, y, 13)));
  })],
  dollcastle: [0, (g) => {
    fill(g, '#ffd7e5');
    disc(g, '#8fd46a', 128, 268, 190, 52);
    [[20, 74, 54], [182, 74, 54], [88, 44, 80]].forEach(([x, y, w], i) => {
      fill(g, i === 2 ? '#ffffff' : '#fff3f8', x, y + 40, w, 190);
      poly(g, i === 2 ? PURPLE : '#ff7fa6', [[x - 8, y + 42], [x + w / 2, y - 26], [x + w + 8, y + 42]]);
      disc(g, GOLD, x + w / 2, y - 26, 7);
      fill(g, '#7fc4ea', x + w / 2 - 9, y + 58, 18, 26);
      disc(g, '#7fc4ea', x + w / 2, y + 58, 9);
    });
    disc(g, WINE, 128, 196, 24);
    fill(g, WINE, 104, 196, 48, 60);
    disc(g, GOLD, 142, 214, 4);
    [[74, 218], [182, 218]].forEach(([x, y]) => bloom(g, RED, '#9c2230', x, y, 12));
  }],
  crownrug: [0, sized(240, 180, (g) => {
    fill(g, PURPLE, 0, 0, 240, 180);
    fill(g, GOLD, 10, 10, 220, 160);
    fill(g, '#8a68d0', 15, 15, 210, 150);
    disc(g, '#ffe3ee', 120, 90, 78, 60);
    royal(g, GOLD, 120, 94, 1.5);
    [[34, 34], [206, 34], [34, 146], [206, 146]].forEach(([x, y]) => star(g, '#ffe39a', x, y, 14));
  })],
  queenportrait: [0, sized(140, 135, (g) => {
    fill(g, '#a98ae0', 0, 0, 140, 135);
    disc(g, '#c9b2f0', 70, 66, 58);
    sitter(g, 70, 64, 0.82, '#ff7fa6', (c, x, y, s) => (disc(c, '#8a4f26', x, y + 8 * s, 38 * s, 44 * s), disc(c, '#8a4f26', x, y + 34 * s, 42 * s, 28 * s)), (c, x, y, s) => {
      disc(c, '#8a4f26', x - 13 * s, y - 20 * s, 18 * s, 10 * s, -0.5);
      disc(c, '#8a4f26', x + 13 * s, y - 20 * s, 18 * s, 10 * s, 0.5);
      smile(c, RED, x, y + 11 * s, 9 * s);
      royal(c, GOLD, x, y - 38 * s, s * 0.8);
      [-14, -7, 0, 7, 14].forEach((k) => disc(c, '#ffffff', x + k * s, y + (41 - Math.abs(k) * 0.5) * s, 3.6 * s));
    });
  })],

  // The wizard's tower
  spellbooks: [0, sized(260, 216, (g) => {
    const r = dice(77);
    boards(g, 260, 216, '#2a1f4a', '#7a4a2c', [54, 108, 162, 213]);
    [54, 108, 162, 213].forEach((y, j) => {
      let x = 9;
      while (x < 240) {
        const w = 11 + r() * 9;
        const h = 32 + r() * 11;
        if (j < 3 && x > [150, 40, 104][j] && x < [188, 80, 142][j]) {
          x = [190, 82, 144][j];
          continue;
        }
        const wide = Math.min(w, 251 - x);
        fill(g, ['#c9303e', '#2f9d9a', '#f2b83a', '#6a4bb0', '#3f9a5c', '#e57a2c', '#5a8fd6'][Math.floor(r() * 7)], x, y - h, wide, h);
        fill(g, 'rgba(255,255,255,0.55)', x, y - h + 7, wide, 4);
        x += w + 1;
      }
    });
    disc(g, GOLD, 170, 50, 12, 5);
    disc(g, '#9fd8f0', 170, 34, 14);
    disc(g, '#e3f6fc', 165, 29, 5);
    poly(g, '#7dea5a', [[56, 78], [66, 78], [66, 86], [76, 106], [46, 106], [56, 86]]);
    fill(g, '#e2c08f', 55, 72, 12, 7);
    disc(g, '#8a5a38', 123, 144, 15, 18);
    stare(g, 123, 136, 1, 6.5, 3.4);
    poly(g, GOLD, [[119, 141], [127, 141], [123, 148]]);
  })],
  stardrawers: [0, sized(170, 74, (g) => {
    fill(g, '#4a2f6e', 0, 0, 170, 74);
    [0, 1, 2].forEach((k) => [0, 1].forEach((j) => {
      fill(g, '#6a4bb0', 6 + k * 54, 6 + j * 33, 50, 29);
      if ((k + j) % 2) star(g, '#ffd76a', 31 + k * 54, 21 + j * 33, 9);
      else (disc(g, '#ffd76a', 31 + k * 54, 20.5 + j * 33, 8), disc(g, '#6a4bb0', 35 + k * 54, 18 + j * 33, 6.5));
    }));
  })],
  starchart: [0, sized(160, 180, (g) => {
    fill(g, '#24306e', 0, 0, 160, 180);
    [[66, '#4a5ab0'], [62, '#24306e'], [42, '#4a5ab0'], [38, '#24306e']].forEach(([r, c]) => disc(g, c, 80, 84, r));
    const shape = [[36, 60], [62, 44], [84, 66], [112, 56], [128, 88], [104, 112], [70, 104]];
    g.strokeStyle = '#ffffff';
    g.lineWidth = 3;
    g.beginPath();
    shape.forEach(([x, y]) => g.lineTo(x, y));
    g.stroke();
    shape.forEach(([x, y], i) => star(g, i % 2 ? '#ffd76a' : '#ffffff', x, y, 10));
    disc(g, '#ffe9a8', 80, 84, 11);
    word(g, 'STARS', '#ffd76a', 40, 156, 80, 14);
  })],
  // Where the wizard does the magic
  magiccircle: [0, (g) => {
    fill(g, '#4a2f8a');
    [[122, GOLD], [114, '#5f42a6'], [90, GOLD], [84, '#4a2f8a']].forEach(([r, c]) => disc(g, c, 128, 128, r));
    for (let k = 0; k < 8; k++) {
      const [x, y] = [128 + Math.cos(k * 0.785) * 102, 128 + Math.sin(k * 0.785) * 102];
      if (k % 2) star(g, '#ffe39a', x, y, 11);
      else (disc(g, '#ffe39a', x, y, 9), disc(g, '#5f42a6', x + 4, y - 3, 7.5));
    }
    star(g, '#c9a6ff', 128, 128, 80, 8);
    star(g, GOLD, 128, 128, 44, 8);
    disc(g, '#4a2f8a', 128, 128, 13);
  }],
  // An owl in front of the moon
  moonpicture: [0, sized(190, 160, (g) => {
    fill(g, '#2f357a', 0, 0, 190, 160);
    disc(g, '#ffe9a8', 98, 72, 58);
    [[22, 30], [170, 36], [30, 96], [164, 110]].forEach(([x, y]) => star(g, '#ffffff', x, y, 8));
    fill(g, '#6f452b', 0, 128, 190, 11);
    leaf(g, '#3f9a5c', 26, 130, 34, 8, -0.9);
    leaf(g, '#3f9a5c', 160, 130, 34, 8, -2.2);
    sides.forEach((a) => poly(g, '#8a5a38', [[98 + a * 10, 56], [98 + a * 32, 34], [98 + a * 32, 66]]));
    disc(g, '#8a5a38', 98, 92, 34, 42);
    disc(g, '#d9b07a', 98, 104, 21, 27);
    stare(g, 98, 74, 1, 14, 8);
    poly(g, GOLD, [[92, 82], [104, 82], [98, 95]]);
    [82, 114].forEach((x) => disc(g, GOLD, x, 130, 7, 4));
  })],

  // The stable
  horsebox: [0, sized(176, 205, (g) => {
    fill(g, '#5a3620', 0, 0, 176, 205);
    fill(g, '#2e1d14', 14, 34, 148, 74);
    [[34, 108, 0.2], [62, 108, -0.3], [118, 108, 0.35], [146, 108, -0.15]].forEach(([x, y, a]) => leaf(g, '#e8bf5a', x, y, 34, 6, -Math.PI / 2 + a));
    fill(g, '#e2b27b', 46, 8, 84, 21);
    horseshoe(g, '#5b4a44', 88, 17, 0.42, '#e2b27b');
    fill(g, '#b9814f', 14, 108, 148, 88);
    [0, 1, 2, 3].forEach((k) => fill(g, '#a8713f', 14 + k * 37, 108, 3, 88));
    poly(g, '#8a5a33', [[14, 108], [30, 108], [162, 188], [162, 196], [146, 196], [14, 116]]);
    poly(g, '#8a5a33', [[162, 108], [162, 116], [30, 196], [14, 196], [14, 188], [146, 108]]);
    [108, 188].forEach((y) => fill(g, '#8a5a33', 14, y, 148, 9));
  })],
  pumpkinskin: [0, (g) => {
    fill(g, '#ef8a35');
    fill(g, '#d9711f', 0, 0, 34, N);
    fill(g, '#f7a353', 120, 0, 70, N);
  }],
  coachwindow: [0, sized(56, 62, (g) => {
    fill(g, GOLD, 0, 0, 56, 62);
    fill(g, '#ffe9b8', 6, 6, 44, 50);
    poly(g, '#b3283a', [[6, 6], [30, 6], [16, 34], [6, 56]]);
    poly(g, '#b3283a', [[50, 6], [26, 6], [40, 34], [50, 56]]);
  })],
  tackboard: [0, sized(220, 160, (g) => {
    fill(g, '#c08a56', 0, 0, 220, 160);
    [40, 80, 120].forEach((y) => fill(g, '#a8713f', 0, y, 220, 3));
    [[36, 44], [36, 112]].forEach(([x, y]) => horseshoe(g, '#4a4048', x, y, 0.95));
    // A rope, reins and a brush
    [[30, '#e9d3a4'], [22, '#c08a56'], [17, '#d9bd84'], [9, '#c08a56']].forEach(([r, c]) => disc(g, c, 98, 50, r, r * 1.15));
    [[34, '#8a2f3a'], [28, '#c08a56']].forEach(([r, c]) => disc(g, c, 168, 56, r, r * 1.3));
    fill(g, '#8a2f3a', 140, 52, 56, 7);
    [140, 196].forEach((x) => disc(g, GOLD, x, 55, 6));
    fill(g, '#5a9cd6', 76, 104, 56, 18);
    fill(g, CREAM, 78, 122, 52, 14);
    bloom(g, RED, GOLD, 172, 122, 17);
    poly(g, RED, [[164, 134], [172, 136], [166, 156], [156, 152]]);
    poly(g, RED, [[180, 134], [172, 136], [178, 156], [188, 152]]);
  })],
  horsepicture: [0, (g) => {
    fill(g, '#a9dcf2');
    disc(g, '#7cc46a', 60, 268, 150, 62);
    disc(g, '#8fd46a', 220, 274, 130, 60);
    fill(g, '#ffffff', 0, 196, N, 9);
    [20, 84, 148, 212].forEach((x) => fill(g, '#ffffff', x, 178, 12, 70));
    horseHead(g, 118, 96, 1.42, '#9a5f38', ['#4a2f20', '#5f3d28'], '#d9a27a');
    poly(g, CREAM, [[102, 72], [114, 72], [84, 130], [74, 126]]);
  }],

  // The courtyard
  chessboard: [0, (g) => {
    fill(g, '#8a5a3a');
    for (let j = 0; j < 8; j++) for (let k = 0; k < 8; k++) fill(g, (j + k) % 2 ? '#5a86b8' : '#f8ecd2', 12 + k * 29, 12 + j * 29, 29, 29);
  }],
  rooftiles: [1.2, (g) => {
    fill(g, '#b9b9b9');
    for (let j = 4; j >= -1; j--)
      for (let k = -1; k < 5; k++) {
        const [x, y] = [k * 64 + (j & 1) * 32 + 32, j * 64];
        disc(g, '#a9a9a9', x, y + 34, 33, 36);
        fill(g, '#a9a9a9', x - 33, y - 30, 66, 64);
        disc(g, (k + j + 6) % 3 ? '#ffffff' : '#e6e6e6', x, y + 29, 30, 33);
        fill(g, (k + j + 6) % 3 ? '#ffffff' : '#e6e6e6', x - 30, y - 30, 60, 60);
      }
  }],
  signpretzels: [0, sized(137, 36, (g) => {
    fill(g, '#fff3dc', 0, 0, 137, 36);
    [[0, 0, 137, 4], [0, 32, 137, 4]].forEach(([x, y, w, h]) => fill(g, BLUE, x, y, w, h));
    word(g, 'PRETZELS', '#8a4f26', 10, 10, 117, 16);
  })],
  pretzels: [0, sized(95, 210, (g) => {
    fill(g, '#e9f3fc', 0, 0, 95, 210);
    for (let j = 0; j < 6; j++) for (let k = 0; k < 3; k++) if ((j + k) % 2) poly(g, '#8fbbe8', [[k * 47.5, j * 42 - 21 + 21], [k * 47.5 + 23.7, j * 42 + 21], [k * 47.5, j * 42 + 42], [k * 47.5 - 23.7, j * 42 + 21]]);
    [[47, 60], [24, 116], [71, 116], [47, 172]].forEach(([x, y]) => pretzel(g, x, y, 0.21));
  })],
  pretzel: [0, (g) => {
    fill(g, '#f3dcae');
    pretzel(g, 128, 122, 1);
  }],
  plaque: [0, sized(150, 80, (g) => {
    fill(g, STONE, 0, 0, 150, 80);
    fill(g, '#a39b8c', 6, 6, 138, 68);
    fill(g, GOLD, 20, 16, 110, 48);
    fill(g, '#ffe08a', 25, 21, 100, 38);
    word(g, 'HERO', '#8a5a1c', 41, 30, 68, 20);
    [31, 119].forEach((x) => star(g, '#c98a1c', x, 40, 7));
  })],

  // The rose garden
  trimhedge: [1, (g) => {
    const r = dice(63);
    fill(g, '#3a8a4a');
    for (let i = 0; i < 34; i++) {
      const [x, y, a] = [r() * N, r() * N, r() * 3];
      wrap(g, () => disc(g, ['#4c9f5a', '#33783f', '#5cae66'][i % 3], x, y, 26, 15, a));
    }
    [[60, 70, 0], [186, 40, 1], [130, 168, 1], [226, 206, 0]].forEach(([x, y, k]) => wrap(g, () => bloom(g, k ? '#ff9ab8' : '#ffffff', k ? '#e8688f' : '#ffd35a', x, y, 19)));
  }],
  heartbench: [0, sized(180, 62, (g) => {
    fill(g, '#ffffff', 0, 0, 180, 62);
    [0, 1, 2, 3, 4].forEach((k) => {
      fill(g, '#ffe3ee', k * 36 + 3, 8, 30, 46);
      const [x, y] = [k * 36 + 18, 26];
      [-5.5, 5.5].forEach((a) => disc(g, '#ff7fa6', x + a, y, 6.5));
      poly(g, '#ff7fa6', [[x - 11.4, y + 3], [x + 11.4, y + 3], [x, y + 17]]);
    });
  })],
  swanpicture: [0, sized(190, 160, (g) => {
    fill(g, '#ffd9b0', 0, 0, 190, 160);
    disc(g, '#ff9d6b', 142, 52, 24);
    disc(g, '#7fbf7a', 30, 92, 72, 30);
    disc(g, '#6fae6c', 170, 96, 70, 24);
    fill(g, '#5fb8e0', 0, 90, 190, 70);
    [[20, 112], [130, 104], [52, 146], [146, 148]].forEach(([x, y]) => fill(g, '#9fdcf2', x, y, 34, 5));
    disc(g, '#ffffff', 98, 112, 40, 22);
    disc(g, '#e8eef4', 108, 106, 26, 14, -0.2);
    poly(g, '#ffffff', [[126, 112], [146, 88], [138, 118]]);
    [[66, 98, 11], [60, 84, 10], [60, 70, 9.5], [66, 58, 9.5], [74, 52, 10]].forEach(([x, y, r]) => disc(g, '#ffffff', x, y, r));
    disc(g, '#ffffff', 80, 53, 12, 10);
    poly(g, '#f08a3c', [[89, 48], [106, 56], [89, 60]]);
    disc(g, INK, 82, 50, 2.6);
    royal(g, GOLD, 77, 36, 0.4, null);
  })],
  butterflies: [0, sized(190, 160, (g) => {
    fill(g, '#bfe6f5', 0, 0, 190, 160);
    disc(g, '#8fd46a', 95, 176, 140, 40);
    const wings = (x, y, s, c, d) => {
      sides.forEach((a) => {
        disc(g, c, x + a * 21 * s, y - 13 * s, 21 * s, 17 * s, a * -0.5);
        disc(g, d, x + a * 16 * s, y + 15 * s, 14 * s, 13 * s, a * 0.4);
        disc(g, '#ffffff', x + a * 24 * s, y - 14 * s, 7 * s);
      });
      disc(g, INK, x, y, 4 * s, 22 * s);
    };
    wings(58, 58, 1.15, '#ff9ab8', '#ff7fa6');
    wings(140, 46, 0.85, '#ffd35a', '#f08a3c');
    wings(132, 112, 0.95, '#a98ae0', '#7a5bc8');
    [[24, 136], [52, 144], [92, 142], [172, 140]].forEach(([x, y], i) => bloom(g, i % 2 ? '#ffffff' : RED, GOLD, x, y, 11));
  })],
  frogpicture: [0, sized(110, 160, (g) => {
    fill(g, '#7fd0ea', 0, 0, 110, 160);
    disc(g, '#5fb8e0', 55, 150, 80, 46);
    disc(g, '#3f9a5c', 55, 136, 46, 14);
    disc(g, LIME, 55, 112, 32, 27);
    disc(g, '#dff3b0', 55, 118, 21, 18);
    disc(g, LIME, 55, 82, 28, 21);
    sides.forEach((a) => (disc(g, LIME, 55 + a * 16, 64, 11), disc(g, '#ffffff', 55 + a * 16, 63, 8), disc(g, INK, 55 + a * 16, 64, 4), disc(g, LIME, 55 + a * 30, 130, 11, 7)));
    smile(g, '#2f6b45', 55, 80, 17);
    royal(g, GOLD, 55, 36, 0.62);
  })],

  // The kitchen
  bighearth: [0, sized(270, 175, (g) => {
    blocksIn(g, 270, 175, ['#cfc4b0', '#ded4c2', '#bfb39d'], '#a39783');
    disc(g, '#8f8471', 135, 84, 88, 70);
    fill(g, '#8f8471', 47, 84, 176, 91);
    disc(g, '#3a2a2e', 135, 86, 78, 60);
    fill(g, '#3a2a2e', 57, 86, 156, 89);
    flames(g, 135, 164, 118, 62);
    fill(g, '#5f5a66', 133, 26, 4, 50);
    disc(g, '#4a4a58', 135, 92, 32, 26);
    fill(g, '#5f5a66', 99, 70, 72, 9);
    [[88, 166], [182, 166]].forEach(([x, y]) => (disc(g, '#8a5a33', x, y, 24, 7), disc(g, '#e2c08f', x + (x < 135 ? -20 : 20), y, 6, 6)));
  })],
  breadoven: [0, sized(140, 130, (g) => {
    blocksIn(g, 140, 130, ['#cf7f58', '#c0704a', '#d98d68'], '#f0dcc0', 16, 35);
    disc(g, '#8a4a30', 70, 62, 47, 42);
    fill(g, '#8a4a30', 23, 62, 94, 34);
    disc(g, '#ffb04a', 70, 64, 38, 33);
    fill(g, '#ffb04a', 32, 64, 76, 24);
    [[48, 80], [72, 82], [95, 80]].forEach(([x, y]) => (disc(g, '#9a5a28', x, y, 13, 9), [-5, 1, 7].forEach((k) => fill(g, '#e0a860', x + k - 1, y - 6, 2, 8))));
    fill(g, '#5a3a2a', 23, 91, 94, 6);
  })],
  pie: [0, (g) => {
    fill(g, '#d99a55');
    disc(g, '#c2404a', 128, 128, 98);
    [64, 128, 192].forEach((v) => (fill(g, '#e8b56e', v - 11, 24, 22, 208), fill(g, '#e8b56e', 24, v - 11, 208, 22)));
  }],
  cheeseshelf: [0, sized(220, 200, (g) => {
    boards(g, 220, 200, '#5a3a26', '#9a633c', [46, 96, 146, 193]);
    // Wheels of cheese, hams, bread and jam
    [[34, RED], [88, '#ffd35a'], [142, '#e57a2c'], [190, '#ffd35a']].forEach(([x, c]) => (fill(g, c, x - 21, 20, 42, 26), fill(g, 'rgba(255,255,255,0.35)', x - 21, 20, 42, 6)));
    [[40, 78], [180, 78]].forEach(([x, y]) => (disc(g, '#e58a7a', x, y, 25, 16), disc(g, '#f7c0b0', x - 6, y - 3, 12, 8), fill(g, '#fff3dc', x + 22, y - 4, 13, 7), disc(g, '#fff3dc', x + 36, y - 3, 5)));
    [88, 110, 132].forEach((x, i) => (fill(g, [RED, PURPLE, '#f08a3c'][i], x - 8, 72, 16, 24), fill(g, CREAM, x - 9, 66, 18, 8)));
    [[36, 134], [84, 134], [132, 134]].forEach(([x, y]) => (disc(g, '#c98a45', x, y, 21, 12), [-9, 0, 9].forEach((k) => fill(g, '#f0c98a', x + k - 1.5, y - 8, 3, 10))));
    [170, 194].forEach((x, i) => (disc(g, i ? '#5a8fd6' : '#3f9a5c', x, 134, 11, 12), fill(g, i ? '#5a8fd6' : '#3f9a5c', x - 5, 112, 10, 14)));
    [[30, '#ffd35a'], [84, '#ffd35a'], [138, RED]].forEach(([x, c]) => (disc(g, c, x, 172, 21), disc(g, 'rgba(0,0,0,0.12)', x - 6, 168, 5), disc(g, 'rgba(0,0,0,0.12)', x + 8, 178, 4)));
    poly(g, '#ffd35a', [[166, 193], [208, 193], [208, 168]]);
  })],
  panshelf: [0, sized(220, 200, (g) => {
    fill(g, '#fbe9c4', 0, 0, 220, 200);
    fill(g, '#8a5a38', 0, 16, 220, 8);
    // Copper pans on hooks, and bowls underneath
    [[34, 26, 23], [92, 26, 28], [152, 26, 20], [196, 26, 15]].forEach(([x, y, r]) => {
      fill(g, '#6f452b', x - 2.5, y - 6, 5, 34);
      disc(g, '#a85a2c', x, y + 26 + r, r);
      disc(g, '#dc8a50', x, y + 26 + r, r * 0.78);
      disc(g, '#f0b080', x - r * 0.25, y + 26 + r * 0.75, r * 0.26);
    });
    fill(g, '#8a5a38', 0, 132, 220, 8);
    fill(g, '#8a5a38', 0, 192, 220, 8);
    [[30, '#5a8fd6'], [80, '#ffffff'], [130, '#5a8fd6'], [184, '#c9764f']].forEach(([x, c], i) => {
      poly(g, c, [[x - 21, 158], [x + 21, 158], [x + 13, 192], [x - 13, 192]]);
      fill(g, i % 2 ? '#5a8fd6' : '#ffffff', x - 19, 164, 38, 6);
    });
    [[0, 0, 220, 6], [0, 0, 6, 200], [214, 0, 6, 200]].forEach(([x, y, w, h]) => fill(g, '#6f452b', x, y, w, h));
  })],
  herbs: [0, sized(240, 150, (g) => {
    fill(g, '#c9925a', 0, 0, 240, 150);
    fill(g, '#6f452b', 0, 18, 240, 9);
    [30, 118, 206].forEach((x, i) => {
      for (let k = 0; k < 7; k++) leaf(g, k % 2 ? '#5fae68' : '#3f8a4c', x, 34, 82, 11, Math.PI / 2 + (k - 3) * 0.17);
      fill(g, i % 2 ? RED : '#e9d3a4', x - 10, 28, 20, 9);
    });
    [74, 162].forEach((x, i) => {
      fill(g, '#e9d3a4', x - 1.5, 24, 3, 100);
      [44, 66, 88, 110].forEach((y, k) => sides.forEach((a) => (disc(g, i ? '#e5482f' : '#fff8ea', x + a * 9, y + (k % 2) * 3, 10, 11), i || poly(g, '#e6d8bc', [[x + a * 9 - 3, y - 9], [x + a * 9 + 3, y - 9], [x + a * 9, y - 17]]))));
    });
  })],
  cookportrait: [0, sized(130, 160, (g) => {
    fill(g, '#f7c66a', 0, 0, 130, 160);
    for (let j = 0; j < 6; j++) for (let k = 0; k < 5; k++) if ((j + k) % 2) fill(g, '#ffd98f', k * 26, j * 27, 26, 27);
    sitter(g, 65, 82, 0.92, '#ffffff', () => {}, (c, x, y, s) => {
      sides.forEach((a) => disc(c, '#6f452b', x + a * 11 * s, y + 15 * s, 13 * s, 6 * s, a * 0.35));
      smile(c, '#b5404a', x, y + 17 * s, 8 * s);
      [[-19, -58, 17], [0, -66, 20], [19, -58, 17]].forEach(([a, b, r]) => disc(c, '#ffffff', x + a * s, y + b * s, r * s));
      fill(c, '#ffffff', x - 24 * s, y - 54 * s, 48 * s, 28 * s);
      fill(c, '#dfe6ec', x - 25 * s, y - 30 * s, 50 * s, 7 * s);
      poly(c, RED, [[x - 20 * s, y + 38 * s], [x + 20 * s, y + 38 * s], [x, y + 56 * s]]);
      [70, 84].forEach((b) => sides.forEach((a) => disc(c, INK, x + a * 9 * s, y + b * s, 3 * s)));
    });
  })],

  // The gate
  sentrystripes: [0, sized(86, 200, (g) => {
    fill(g, '#ffffff', 0, 0, 86, 200);
    for (let k = -1; k < 6; k++) (poly(g, RED, [[0, k * 40], [43, k * 40 + 24], [86, k * 40], [86, k * 40 + 13], [43, k * 40 + 37], [0, k * 40 + 13]]), poly(g, BLUE, [[0, k * 40 + 20], [43, k * 40 + 44], [86, k * 40 + 20], [86, k * 40 + 33], [43, k * 40 + 57], [0, k * 40 + 33]]));
  })],
  // The guard who never laughs
  sentry: [0, sized(92, 200, (g) => {
    fill(g, BLUE, 0, 0, 92, 200);
    for (let k = 0; k < 10; k++) [0, 84].forEach((x) => fill(g, k % 2 ? '#ffffff' : RED, x, k * 20, 8, 20));
    disc(g, '#24346a', 46, 52, 32);
    fill(g, '#24346a', 14, 52, 64, 148);
    fill(g, INK, 34, 160, 10, 34);
    fill(g, INK, 48, 160, 10, 34);
    fill(g, '#c9303e', 27, 100, 38, 62);
    [18, 65].forEach((x) => (fill(g, '#c9303e', x, 102, 9, 46), disc(g, '#ffffff', x + 4.5, 150, 5.5)));
    fill(g, '#ffffff', 27, 134, 38, 7);
    [108, 120, 148].forEach((y) => disc(g, GOLD, 46, y, 3));
    disc(g, SKIN, 46, 84, 14, 16);
    disc(g, INK, 46, 52, 18, 24);
    fill(g, INK, 28, 52, 36, 22);
    [40, 52].forEach((x) => disc(g, INK, x, 82, 2.2));
    fill(g, '#c25a5a', 41, 92, 10, 2.5);
    fill(g, GOLD, 32, 98, 28, 3);
    fill(g, GOLD, 20, 196, 52, 4);
  })],
  drawbridge: [0, sized(330, 295, (g) => {
    blocksIn(g, 330, 295, ['#ded3be', '#cfc3ab', '#e8dfcd'], '#b3a68c', 36, 66);
    disc(g, '#9a8d73', 165, 140, 118);
    fill(g, '#9a8d73', 47, 140, 236, 155);
    disc(g, '#7a4a2c', 165, 142, 104);
    fill(g, '#7a4a2c', 61, 142, 208, 153);
    for (let k = 0; k < 6; k++) {
      const [x, y] = [66 + k * 34, 142 - Math.sqrt(Math.max(0, 101 * 101 - (Math.abs(k - 2.5) * 34 + 14) ** 2))];
      fill(g, k % 2 ? '#a06c40' : '#b57e4c', x, y, 29, 295 - y);
    }
    [150, 236].forEach((y) => {
      fill(g, '#4a4e5a', 61, y, 208, 12);
      for (let k = 0; k < 7; k++) disc(g, '#8f96a5', 75 + k * 30, y + 6, 3.6);
    });
    [150, 180].forEach((x) => (disc(g, '#4a4e5a', x, 206, 10), disc(g, '#7a4a2c', x, 206, 5.5)));
    sides.forEach((a) => {
      const x = 165 + a * 142;
      fill(g, '#4a4e5a', x - 9, 96, 18, 32);
      fill(g, '#ffd76a', x - 6, 100, 12, 24);
      poly(g, '#4a4e5a', [[x - 13, 97], [x, 84], [x + 13, 97]]);
    });
    arms(g, 165, 78, 0.5, RED, '#e4606a', (c, x, y, s) => royal(c, GOLD, x, y, s * 0.72, null));
  })],
  castlesign: [0, sized(260, 40, (g) => {
    fill(g, WINE, 0, 0, 260, 40);
    word(g, 'ROYAL CASTLE', '#ffd35a', 28, 11, 204, 18);
    [14, 246].forEach((x) => star(g, '#ffd35a', x, 20, 9));
  })],

  // The treasury
  gobletshelf: [0, sized(290, 200, (g) => {
    boards(g, 290, 200, '#7a2140', GOLD, [62, 128, 193]);
    [[28, 1], [76, 1.05], [214, 1.05], [262, 1]].forEach(([x, s]) => cup(g, x, 62, s));
    royal(g, '#ffd35a', 145, 44, 0.95);
    [[34, '#4a90e2', '#a5cbf5'], [256, '#46c98f', '#a3ecc8']].forEach(([x, c, d]) => gem(g, c, d, x, 104, 19));
    [84, 206].forEach((x) => royal(g, '#ffd35a', x, 112, 0.82, ['#46c98f', RED, '#46c98f']));
    [[145, 100, 28, '#c98a1c'], [145, 100, 24, '#ffd35a'], [145, 100, 16, '#e3a42a']].forEach(([x, y, r, c]) => disc(g, c, x, y, r));
    star(g, '#ffd35a', 145, 101, 14);
    [[42, 193], [146, 193], [246, 193]].forEach(([x, y]) => [[-24, 0], [0, 0], [24, 0], [-12, -13], [12, -13], [0, -26]].forEach(([a, b]) => (disc(g, '#b87a14', x + a, y - 7 + b, 15, 8), disc(g, '#ffd35a', x + a, y - 9 + b, 14, 7))));
    [94, 198].forEach((x) => cup(g, x, 193, 0.95, '#dfe8f0', '#a9b8c6'));
  })],
  jewels: [0, sized(150, 160, (g) => {
    fill(g, '#3a2a6e', 0, 0, 150, 160);
    disc(g, '#4f3d90', 75, 80, 66);
    gem(g, '#e8434f', '#ff9aa2', 75, 84, 48);
    poly(g, '#ffb8bd', [[70, 44], [90, 44], [98, 66], [70, 66]]);
    [[22, 26, '#4a90e2', '#a5cbf5'], [128, 28, '#46c98f', '#a3ecc8'], [22, 136, '#ffd35a', '#fff0b8'], [128, 136, '#a06be0', '#d0b0f7']].forEach(([x, y, c, d]) => gem(g, c, d, x, y, 14));
  })],
  treasuremap: [0, sized(220, 160, (g) => {
    fill(g, '#5fb8e0', 0, 0, 220, 160);
    [[18, 24], [170, 18], [186, 132], [30, 140]].forEach(([x, y]) => fill(g, '#9fdcf2', x, y, 24, 5));
    [[96, 84, 74, 50], [146, 60, 44, 34], [60, 104, 40, 32]].forEach(([x, y, a, c]) => disc(g, '#f3dfa8', x, y, a, c));
    [[106, 76, 48, 28], [66, 104, 22, 16]].forEach(([x, y, a, c]) => disc(g, '#8fd46a', x, y, a, c));
    [[92, 76], [118, 66]].forEach(([x, y]) => poly(g, '#8f86a8', [[x - 18, y + 14], [x, y - 20], [x + 18, y + 14]]));
    [[58, 122], [72, 116], [88, 114], [104, 110], [120, 104], [134, 94]].forEach(([x, y]) => disc(g, '#8a4f26', x, y, 3.6));
    [1, -1].forEach((a) => poly(g, RED, [[158 - a * 13, 72], [158 - a * 7, 68], [158 + a * 13, 90], [158 + a * 7, 94]]));
    disc(g, CREAM, 194, 100, 17);
    poly(g, RED, [[194, 84], [199, 100], [189, 100]]);
    poly(g, INK, [[194, 116], [199, 100], [189, 100]]);
  })],
  lava: [0, (g) => {
    fill(g, '#ff8a2e');
    [[70, 80, 44, 30], [180, 60, 36, 26], [150, 160, 56, 34], [54, 190, 34, 24], [214, 206, 30, 22]].forEach(([x, y, a, c]) => (disc(g, '#ffc04a', x, y, a, c), disc(g, '#ffe58f', x + 4, y + 2, a * 0.55, c * 0.5)));
    [[120, 34, 12], [28, 130, 10], [222, 128, 12], [108, 226, 10]].forEach(([x, y, r]) => disc(g, '#e5482f', x, y, r));
  }],
});
