// The winter wonderland: a snowed-in village around a giant Christmas tree, and it keeps on snowing. The outside walls are
// painted landscapes, and there's a log cabin, a toy workshop, a gingerbread house and an ice palace to get out of the
// cold. Floor plan (28 x 20 meters):
//
//   fir forest   |  ice rink         | ice palace
//   log cabin    |  village square   | toy workshop
//   gingerbread  |  snowman meadow | frozen lake
import { building } from './building.js';
import { N, across, addPatterns, bricks, checks, dice, disc, fill, poly, slanted, word, wrap } from './textures.js';
import * as T from './things.js';

const H = 3.2;
const paper = (tex, color = '#ffffff') => ({ tex, color, world: true });
const picture = (tex) => ({ tex, color: '#ffffff', fit: true });
const glow = (color) => ({ tex: 'plain', color, glow: true });
const unseen = { solid: false };
const sides = [-1, 1];
const SNOW = '#f8fbff';
const ICE = '#cfeaf7';
const PINE = '#2f7d5e';
const RED = '#d8402f';
const GOLD = '#f2b134';
const COOKIE = '#b9703a';
const BARK = '#7a5230';
const WOOD = { tex: 'wood', color: '#b9814f' };
const DARK = { tex: 'wood', color: '#7b4a2d' };
const PALE = { tex: 'wood', color: '#e2c08f' };

const ROOMS = [
  { id: 'forest', name: 'Fir forest', x0: 0, x1: 8.5, z0: 0, z1: 6.5, open: true, wall: paper('firs'), floor: paper('snow') },
  { id: 'rink', name: 'Ice rink', x0: 8.5, x1: 19.5, z0: 0, z1: 6.5, open: true, wall: paper('village'), floor: paper('snow') },
  { id: 'palace', name: 'Ice palace', x0: 19.5, x1: 28, z0: 0, z1: 6.5, wall: paper('crystals'), front: paper('iceblocks'), floor: paper('frost'), trim: '#eaf7fd' },
  { id: 'cabin', name: 'Log cabin', x0: 0, x1: 8.5, z0: 6.5, z1: 13.5, wall: paper('plaid'), front: paper('logs'), floor: paper('boards', '#b9814f'), trim: '#6b4128' },
  { id: 'square', name: 'Village square', x0: 8.5, x1: 19.5, z0: 6.5, z1: 13.5, open: true, busy: true, wall: paper('snowbricks'), floor: paper('snowpath') },
  { id: 'workshop', name: 'Toy workshop', x0: 19.5, x1: 28, z0: 6.5, z1: 13.5, wall: paper('candystripes'), front: paper('redplanks'), floor: paper('starfloor'), trim: '#fff6e6' },
  { id: 'ginger', name: 'Gingerbread house', x0: 0, x1: 8.5, z0: 13.5, z1: 20, wall: paper('candywall'), front: paper('gingerbread'), floor: paper('waffle'), trim: '#fffaf2' },
  { id: 'meadow', name: 'Snowman meadow', x0: 8.5, x1: 18, z0: 13.5, z1: 20, open: true, wall: paper('snowfield'), floor: paper('snow') },
  { id: 'lake', name: 'Frozen lake', x0: 18, x1: 28, z0: 13.5, z1: 20, open: true, wall: paper('lakeside'), floor: paper('snow') },
];
const HEDGE = { high: 1.9, look: paper('snowhedge') };
const BLOCKS = { high: 1.9, look: paper('snowbricks') };
const LINKS = [
  ['forest', 'rink', [[2.2, 4.4, 1.9]], HEDGE],
  ['forest', 'cabin', [[3.6, 5]]],
  ['rink', 'square', [[9.4, 11.4, 1.9], [16.6, 18.6, 1.9]], BLOCKS],
  ['rink', 'palace', [[2.5, 4.1, 2.4]]],
  ['palace', 'workshop', [[22.8, 24.2]]],
  ['cabin', 'square', [[9.3, 10.7]]],
  ['cabin', 'ginger', [[5.2, 6.6]]],
  ['square', 'workshop', [[9.3, 10.7]]],
  ['square', 'meadow', [[9.4, 11.6, 1.9], [15.6, 17.4, 1.9]], BLOCKS],
  ['square', 'lake', [], BLOCKS],
  ['ginger', 'meadow', [[15.8, 17.2]]],
  ['meadow', 'lake', [[15.7, 18, 1.9]], HEDGE],
  ['workshop', 'lake', [[24.6, 26]]],
];

// ---------------------------------------------------------------- what's loose

// Three cones on top of each other, with snow on the branches. h: without its pot.
const branches = (f, y, h, r, green = PINE, n = 14) => {
  f.cyl(0, y, 0, r * 0.14, h * 0.2, BARK, unseen);
  [0, 1, 2].forEach((i) => {
    const [low, tall, wide] = [y + h * (0.14 + 0.25 * i), h * 0.4, r * (1 - i * 0.24)];
    f.cyl(0, low, 0, wide, tall, green, { r2: 0.01, solid: false, sides: n });
    f.cyl(0, low + tall * 0.44, 0, wide * 0.61, tall * 0.58, SNOW, { r2: 0.01, solid: false, sides: n });
  });
};
const fir = (pot, h = 0.95, r = 0.4, green = PINE) => (f) => {
  f.cyl(0, 0, 0, 0.15, 0.26, pot, { r2: 0.2 });
  branches(f, 0.2, h, r, green);
  f.bump(0, 0.26, 0, r * 1.5, h * 0.5, r * 1.5);
};
const christmasTree = (f) => {
  f.box(0, 0, 0, 0.42, 0.2, 0.42, picture('wrapping'));
  branches(f, 0.16, 1.4, 0.52);
  [[0.3, 0.55, 0.28, RED], [-0.34, 0.62, 0.2, GOLD], [0.02, 0.58, 0.44, '#6db3e8'], [0.2, 0.95, 0.24, GOLD], [-0.2, 1.0, 0.24, RED], [0.03, 1.3, 0.18, '#ff8fa3'], [-0.3, 0.6, -0.28, RED], [0.32, 0.6, -0.24, '#6db3e8'], [0, 0.98, -0.32, GOLD]].forEach(([x, y, z, c]) => f.ball(x, y, z, 0.055, c, unseen));
  f.ball(0, 1.63, 0, 0.09, glow('#ffe27a'), unseen);
  f.bump(0, 0.2, 0, 0.76, 0.6, 0.76);
};
const snowman = (s, scarf, hat) => (f) => {
  f.ball(0, 0.27 * s, 0, 0.31 * s, SNOW, { squash: 0.92 });
  f.ball(0, 0.68 * s, 0, 0.23 * s, SNOW, { squash: 0.95 });
  f.ball(0, 1.0 * s, 0, 0.165 * s, SNOW);
  f.cyl(0, 0.81 * s, 0, 0.175 * s, 0.07 * s, scarf, unseen);
  f.box(0.09 * s, 0.6 * s, 0.21 * s, 0.075 * s, 0.24 * s, 0.03, scarf, unseen);
  f.cyl(0, 0.92 * s, 0.22 * s, 0.032 * s, 0.17 * s, '#ff8c2e', { r2: 0.005, tilt: [0, Math.PI / 2], solid: false, sides: 10 });
  sides.forEach((a) => {
    f.ball(a * 0.06 * s, 1.05 * s, 0.145 * s, 0.02 * s, '#2b2b2f', unseen);
    f.cyl(a * 0.33 * s, 0.6 * s, 0, 0.016 * s, 0.34 * s, BARK, { ...unseen, tilt: [2, -a * 0.95], sides: 6 });
  });
  [0.58, 0.7].forEach((y) => f.ball(0, y * s, 0.225 * s, 0.022 * s, '#2b2b2f', unseen));
  if (hat === 'bucket') f.cyl(0, 1.1 * s, 0, 0.13 * s, 0.17 * s, '#6db3e8', { r2: 0.1 * s, solid: false });
  else {
    f.cyl(0, 1.12 * s, 0, 0.18 * s, 0.025 * s, hat, unseen);
    f.cyl(0, 1.14 * s, 0, 0.115 * s, 0.17 * s, hat, unseen);
    f.cyl(0, 1.15 * s, 0, 0.12 * s, 0.045 * s, scarf, unseen);
  }
};
const snowballs = (f) => [[-0.2, 0.17, 0.12], [0.2, 0.17, 0.12], [0, 0.17, -0.2], [0, 0.44, 0.02]].forEach(([x, y, z]) => f.ball(x, y, z, 0.19, SNOW));
const sled = (color) => (f) => {
  sides.forEach((a) => {
    f.box(a * 0.2, 0, 0, 0.05, 0.05, 0.92, color, unseen);
    [-0.28, 0.24].forEach((z) => f.box(a * 0.2, 0.05, z, 0.05, 0.17, 0.05, color, unseen));
    f.box(a * 0.2, 0, 0.48, 0.05, 0.36, 0.05, color, unseen);
  });
  [-0.17, 0, 0.17].forEach((x) => f.box(x, 0.22, -0.02, 0.15, 0.05, 0.94, PALE, unseen));
  f.box(0, 0.32, 0.48, 0.5, 0.05, 0.06, color, unseen);
  f.bump(0, 0, 0, 0.5, 0.28, 0.96);
};
const candyCane = (tex) => (f) => {
  f.ball(0, 0.02, 0, 0.19, SNOW, { squash: 0.5, solid: false });
  f.cyl(0, 0, 0, 0.068, 0.92, { tex, color: '#ffffff', fit: [1, 3] });
  const colors = tex === 'redcane' ? [RED, SNOW] : ['#3d9d6a', SNOW];
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI * (1 - i / 8);
    f.ball(0.16 + Math.cos(a) * 0.16, 0.92 + Math.sin(a) * 0.17, 0, 0.07, colors[(i >> 1) % 2], unseen);
  }
};
const gumdrop = (color) => (f) => {
  f.cyl(0, 0, 0, 0.3, 0.3, color, { r2: 0.21 });
  f.ball(0, 0.3, 0, 0.21, color, { squash: 0.75 });
};
const lollipop = (tex, edge) => (f) => {
  f.cyl(0, 0, 0, 0.17, 0.07, edge);
  f.cyl(0, 0.07, 0, 0.026, 0.72, SNOW, { sides: 10 });
  f.log(0, 0.98, 0, 0.29, 0.1, 'z', edge, { cap: picture(tex), sides: 28 });
};
const cookieMan = (f) => {
  const deep = 0.2;
  f.log(0, 0.86, 0, 0.19, deep, 'z', COOKIE);
  f.box(0, 0.32, 0, 0.32, 0.42, deep, COOKIE);
  f.box(0, 0.5, 0, 0.66, 0.15, deep, COOKIE);
  sides.forEach((a) => {
    f.log(a * 0.33, 0.575, 0, 0.076, deep, 'z', COOKIE, unseen);
    f.box(a * 0.1, 0.08, 0, 0.15, 0.3, deep, COOKIE);
    f.log(a * 0.11, 0.085, 0, 0.085, deep, 'z', COOKIE, unseen);
    // Icing
    f.box(a * 0.33, 0.51, 0, 0.03, 0.13, deep + 0.02, SNOW, unseen);
    f.box(a * 0.1, 0.17, 0, 0.16, 0.03, deep + 0.02, SNOW, unseen);
    f.ball(a * 0.065, 0.9, 0.1, 0.024, SNOW, unseen);
  });
  f.box(0, 0.79, 0, 0.13, 0.025, deep + 0.02, RED, unseen);
  [[0.66, RED], [0.54, GOLD], [0.42, '#3d9d6a']].forEach(([y, c]) => f.ball(0, y, 0.1, 0.03, c, unseen));
};
const mug = (f) => {
  f.cyl(0, 0, 0, 0.27, 0.5, RED);
  f.cyl(0, 0.12, 0, 0.274, 0.1, SNOW, unseen);
  f.cyl(0, 0.44, 0, 0.235, 0.065, '#5a3420', unseen);
  [[0.08, 0.05], [-0.09, 0.02], [0.01, -0.1]].forEach(([x, z]) => f.cyl(x, 0.49, z, 0.055, 0.07, SNOW, unseen));
  [0.13, 0.35].forEach((y) => f.box(0.31, y, 0, 0.12, 0.06, 0.09, RED, unseen));
  f.box(0.38, 0.13, 0, 0.06, 0.28, 0.09, RED);
};
const bear = (f) => {
  const white = '#f3f6f8';
  f.log(0, 0.42, -0.04, 0.23, 0.44, 'z', white);
  sides.forEach((a) => {
    f.ball(0, 0.42, a * 0.2 - 0.04, 0.235, white, unseen);
    [-0.24, 0.16].forEach((z) => f.cyl(a * 0.13, 0, z, 0.085, 0.34, white));
    f.ball(a * 0.11, 0.79, 0.34, 0.055, white, unseen);
    f.ball(a * 0.07, 0.7, 0.52, 0.02, '#2b2b2f', unseen);
  });
  f.ball(0, 0.64, 0.38, 0.175, white);
  f.ball(0, 0.59, 0.53, 0.09, '#e4ebef', { squash: 0.8, solid: false });
  f.ball(0, 0.62, 0.615, 0.03, '#2b2b2f', unseen);
};
const reindeer = (f) => {
  const [fur, light] = ['#a86f3d', '#ecd3a8'];
  f.log(0, 0.55, -0.06, 0.16, 0.42, 'z', fur);
  sides.forEach((a) => {
    f.ball(0, 0.55, a * 0.2 - 0.06, 0.162, fur, unseen);
    [-0.24, 0.12].forEach((z) => f.cyl(a * 0.09, 0, z, 0.04, 0.45, fur, { sides: 10 }));
    f.ball(a * 0.12, 0.99, 0.18, 0.05, fur, { ...unseen, squash: 0.6 });
    f.ball(a * 0.06, 0.98, 0.345, 0.02, '#2b2b2f', unseen);
    // Antlers
    f.cyl(a * 0.12, 1.02, 0.16, 0.02, 0.26, light, { ...unseen, tilt: [2, -a * 0.5], sides: 6 });
    f.cyl(a * 0.2, 1.14, 0.16, 0.016, 0.16, light, { ...unseen, tilt: [2, -a * 1.2], sides: 6 });
    f.cyl(a * 0.13, 1.2, 0.16, 0.016, 0.14, light, { ...unseen, tilt: [2, a * 0.25], sides: 6 });
  });
  f.cyl(0, 0.6, 0.16, 0.09, 0.34, fur, { r2: 0.075, solid: false });
  f.ball(0, 0.93, 0.23, 0.13, fur);
  f.ball(0, 0.88, 0.35, 0.08, light, unseen);
  f.ball(0, 0.91, 0.43, 0.04, RED, unseen);
  f.cyl(0, 0.66, 0.15, 0.098, 0.06, RED, unseen);
  f.ball(0, 0.62, -0.42, 0.055, SNOW, unseen);
};
const nutcracker = (coat, pants) => (f) => {
  f.box(0, 0, 0, 0.44, 0.1, 0.36, '#2f7d5e');
  sides.forEach((a) => {
    f.cyl(a * 0.08, 0.1, 0, 0.07, 0.16, '#2b2b2f', unseen);
    f.cyl(a * 0.08, 0.26, 0, 0.065, 0.2, pants, unseen);
    f.cyl(a * 0.21, 0.42, 0, 0.05, 0.32, coat, unseen);
    f.ball(a * 0.21, 0.4, 0, 0.05, '#f3d3b0', unseen);
    f.box(a * 0.21, 0.74, 0, 0.13, 0.04, 0.13, GOLD, unseen);
    f.ball(a * 0.055, 0.93, 0.115, 0.02, '#2b2b2f', unseen);
  });
  f.bump(0, 0.1, 0, 0.36, 0.7, 0.24);
  f.cyl(0, 0.44, 0, 0.16, 0.34, coat, unseen);
  f.cyl(0, 0.47, 0, 0.165, 0.05, GOLD, unseen);
  [0.58, 0.68].forEach((y) => f.ball(0, y, 0.16, 0.024, GOLD, unseen));
  f.cyl(0, 0.78, 0, 0.125, 0.22, '#f3d3b0');
  f.box(0, 0.76, 0.09, 0.15, 0.1, 0.1, SNOW, unseen);
  f.cyl(0, 1.0, 0, 0.14, 0.24, '#2b2b2f');
  f.cyl(0, 1.0, 0, 0.145, 0.04, GOLD, unseen);
  f.ball(0, 1.27, 0, 0.05, RED, unseen);
};
const toyTrain = (f) => {
  f.box(0, 0.12, 0, 0.34, 0.07, 0.94, '#2b2b2f');
  f.log(0, 0.34, 0.14, 0.15, 0.6, 'z', '#2f7d5e', { cap: { tex: 'plain', color: GOLD } });
  f.box(0, 0.19, -0.3, 0.36, 0.42, 0.3, RED);
  f.box(0, 0.61, -0.3, 0.44, 0.05, 0.38, GOLD, unseen);
  f.box(0, 0.4, -0.3, 0.364, 0.13, 0.16, '#bfe4f7', unseen);
  f.cyl(0, 0.46, 0.3, 0.045, 0.2, '#2b2b2f', { r2: 0.075, solid: false, sides: 12 });
  f.ball(0, 0.5, 0.06, 0.06, GOLD, unseen);
  sides.forEach((a) => [-0.32, 0, 0.3].forEach((z) => f.log(a * 0.18, 0.11, z, 0.11, 0.06, 'x', RED, { ...unseen, cap: { tex: 'plain', color: GOLD }, sides: 16 })));
};
const bauble = (color) => (f) => {
  f.ball(0, 0.31, 0, 0.31, color);
  f.cyl(0, 0.24, 0, 0.314, 0.12, SNOW, unseen);
  f.cyl(0, 0.6, 0, 0.09, 0.09, GOLD, unseen);
  f.ball(0, 0.72, 0, 0.045, GOLD, unseen);
};
const snowGlobe = (f) => {
  f.cyl(0, 0, 0, 0.29, 0.18, RED, { r2: 0.25 });
  f.cyl(0, 0.06, 0, 0.292, 0.05, GOLD, unseen);
  f.ball(0, 0.44, 0, 0.3, { tex: 'inglobe', color: '#ffffff', fit: [2, 1] });
};
const mailbox = (f) => {
  f.ball(0, 0.02, 0, 0.2, SNOW, { squash: 0.5, solid: false });
  f.cyl(0, 0, 0, 0.045, 0.72, DARK);
  f.box(0, 0.7, 0, 0.32, 0.2, 0.46, RED);
  f.log(0, 0.9, 0, 0.16, 0.46, 'z', RED);
  f.box(0, 0.79, 0.232, 0.22, 0.04, 0.01, '#2b2b2f', unseen);
  f.box(0.175, 0.86, -0.08, 0.02, 0.24, 0.03, GOLD, unseen);
  f.box(0.175, 1.02, -0.02, 0.02, 0.09, 0.12, GOLD, unseen);
};
const signpost = (f) => {
  f.ball(0, 0.02, 0, 0.22, SNOW, { squash: 0.5, solid: false });
  f.cyl(0, 0, 0, 0.05, 1.42, DARK);
  [[0.1, 1.08, '#3f8fd2'], [-0.1, 0.8, RED]].forEach(([x, y, c]) => {
    f.box(x, y, 0.05, 0.62, 0.2, 0.05, c, unseen);
    f.box(x + Math.sign(x) * 0.31, y + 0.03, 0.05, 0.14, 0.14, 0.048, c, { ...unseen, tilt: [2, Math.PI / 4] });
    f.box(x, y + 0.075, 0.05, 0.42, 0.05, 0.054, SNOW, unseen);
  });
  f.ball(0, 1.43, 0, 0.09, SNOW, { ...unseen, squash: 0.6 });
};
const skis = (f) => {
  f.ball(0, 0.02, 0, 0.26, SNOW, { squash: 0.5, solid: false });
  sides.forEach((a) => {
    f.box(a * 0.05, 0.02, a * 0.03, 0.1, 1.5, 0.03, a > 0 ? '#3f8fd2' : RED, { ...unseen, tilt: [2, a * 0.16] });
    f.box(a * 0.05, 0.72, a * 0.05, 0.12, 0.2, 0.05, SNOW, { ...unseen, tilt: [2, a * 0.16] });
  });
  f.bump(0, 0, 0, 0.24, 1.3, 0.2);
};
const topHat = (f) => {
  f.cyl(0, 0, 0, 0.42, 0.045, '#2f3650', unseen);
  f.cyl(0, 0, 0, 0.29, 0.46, '#2f3650', { r2: 0.31 });
  f.cyl(0, 0.05, 0, 0.299, 0.11, RED, unseen);
};
const cupcake = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.26, { tex: 'cupcase', color: '#ffffff', fit: [4, 1] }, { r2: 0.28 });
  [[0.31, 0.27], [0.43, 0.2], [0.53, 0.12]].forEach(([y, r], i) => f.ball(0, y, 0, r, i % 2 ? '#ffb3c6' : '#ff9fb8', { squash: 0.42, solid: i < 2 }));
  f.ball(0, 0.62, 0, 0.06, RED, unseen);
};
const bell = (f) => {
  f.ball(0, 0.05, 0, 0.09, '#a06a1c', unseen);
  f.cyl(0, 0.04, 0, 0.33, 0.1, GOLD, { r2: 0.27 });
  f.cyl(0, 0.14, 0, 0.27, 0.26, GOLD, { r2: 0.19 });
  f.ball(0, 0.4, 0, 0.19, GOLD, { squash: 0.7 });
  f.cyl(0, 0.52, 0, 0.05, 0.08, RED, unseen);
  sides.forEach((a) => f.ball(a * 0.1, 0.6, 0, 0.09, RED, { ...unseen, squash: 0.65 }));
};
const rockingChair = (f) => {
  f.box(0, 0.36, 0, 0.5, 0.06, 0.5, DARK);
  f.box(0, 0.42, 0, 0.46, 0.07, 0.46, RED, unseen);
  [-0.19, -0.065, 0.065, 0.19].forEach((x) => f.box(x, 0.42, -0.22, 0.06, 0.6, 0.05, DARK, unseen));
  f.box(0, 1.0, -0.22, 0.54, 0.12, 0.06, DARK, unseen);
  f.bump(0, 0.42, -0.22, 0.5, 0.68, 0.06);
  sides.forEach((a) => {
    f.box(a * 0.25, 0, 0, 0.05, 0.05, 0.86, DARK, unseen);
    [-0.2, 0.2].forEach((z) => f.box(a * 0.25, 0.05, z, 0.05, z > 0 ? 0.56 : 0.32, 0.05, DARK, unseen));
    f.box(a * 0.25, 0.6, 0, 0.07, 0.05, 0.5, DARK, unseen);
  });
};

// Everything loose in the snow. (What it all means: see the list in house.js.)
export const THINGS = {
  'plant': { name: 'little fir tree', make: fir('#c4473a'), more: [1, 2], at: 'wall' },
  'plant-tall': { name: 'fir tree', make: fir('#3f6fae', 1.35, 0.5, '#3d9270'), more: [0, 1], at: 'open' },
  'plant-lights': { name: 'Christmas tree', make: christmasTree, more: [0, 1], at: 'wall' },
  'snowman': { name: 'snowman', make: snowman(1, RED, '#2f3650'), more: [0, 1], at: 'open' },
  'snowman-green': { name: 'snowman', make: snowman(1.1, '#3d9d6a', '#8c2f39'), more: [0, 1], at: 'open' },
  'snowman-small': { name: 'little snowman', make: snowman(0.72, GOLD, 'bucket'), more: [0, 1], at: 'open' },
  'ball': { name: 'giant snowball', make: T.roundBall(0.38, SNOW), more: [0, 2], at: 'open' },
  'ball-red': { name: 'giant ornament', make: bauble(RED), more: [0, 1], at: 'top' },
  'ball-blue': { name: 'giant ornament', make: bauble('#3f8fd2'), more: [0, 1], at: 'top' },
  'ball-pile': { name: 'pile of snowballs', make: snowballs, more: [0, 1], at: 'open' },
  'sled': { name: 'sled', make: sled(RED), more: [0, 1], at: 'wall' },
  'sled-blue': { name: 'sled', make: sled('#3f8fd2'), more: [0, 1], at: 'open' },
  'present-red': { name: 'present', make: T.present(RED, '#fff6e0'), more: [0, 1], at: 'top' },
  'present-green': { name: 'present', make: T.present('#3d9d6a', '#ffd23f'), more: [0, 1], at: 'top' },
  'present-blue': { name: 'present', make: T.present('#3f8fd2', '#ffffff'), more: [0, 1], at: 'top' },
  'sweet-cane-red': { name: 'candy cane', make: candyCane('redcane'), more: [0, 1], at: 'open' },
  'sweet-cane': { name: 'candy cane', make: candyCane('greencane'), more: [0, 1], at: 'open' },
  'sweet-drop': { name: 'gumdrop', make: gumdrop('#ff6f91'), more: [0, 1], at: 'open' },
  'sweet-drop-green': { name: 'gumdrop', make: gumdrop('#7ccf8a'), more: [0, 1], at: 'open' },
  'sweet-pop': { name: 'lollipop', make: lollipop('redswirl', '#ffd9e2'), more: [0, 1], at: 'open' },
  'sweet-pop-blue': { name: 'lollipop', make: lollipop('blueswirl', '#d6ecff'), more: [0, 1], at: 'open' },
  'sweet-cookie': { name: 'gingerbread man', make: cookieMan, more: [0, 1], at: 'wall' },
  'sweet-mug': { name: 'mug of hot cocoa', make: mug, more: [0, 1], at: 'top' },
  'sweet-cupcake': { name: 'cupcake', make: cupcake, more: [0, 1], at: 'top' },
  'wood-barrel': { name: 'barrel', make: T.barrel(WOOD), more: [0, 2], at: 'wall' },
  'wood-logs': { name: 'firewood', make: T.logPile, more: [0, 1], at: 'wall' },
  'wood-stump': { name: 'tree stump', make: T.stump, more: [0, 1], at: 'open' },
  'post-lantern': { name: 'lantern', make: T.lantern('#2f3650'), more: [1, 2], at: 'top' },
  'animal-penguin': { name: 'penguin', make: T.penguin(), more: [0, 2], at: 'open' },
  'animal-scarf': { name: 'penguin', make: T.penguin(1.1, RED), more: [0, 1], at: 'open' },
  'animal-bear': { name: 'polar bear', make: bear, more: [0, 1], at: 'open' },
  'animal-deer': { name: 'reindeer', make: reindeer, more: [0, 1], at: 'open' },
  'toy-nutcracker': { name: 'nutcracker', make: nutcracker(RED, SNOW), more: [0, 1], at: 'wall' },
  'toy-nutcracker-blue': { name: 'nutcracker', make: nutcracker('#3f6fae', GOLD), more: [0, 1], at: 'wall' },
  'toy-teddy': { name: 'teddy bear', make: T.teddy('#a86f3d', '#e8c79b'), more: [0, 1], at: 'top' },
  'toy-train': { name: 'toy train', make: toyTrain, more: [0, 1], at: 'open' },
  'toy-block': { name: 'toy block', make: T.block(0.56, 1, RED), more: [0, 1], at: 'open' },
  'toy-block-green': { name: 'toy block', make: T.block(0.56, 4, '#3d9d6a'), more: [0, 1], at: 'open' },
  'toy-drum': { name: 'toy drum', make: T.drum(RED), more: [0, 1], at: 'open' },
  'toy-globe': { name: 'snow globe', make: snowGlobe, more: [0, 1], at: 'top' },
  'toy-bell': { name: 'golden bell', make: bell, more: [0, 1], at: 'top' },
  'snowman-hat': { name: 'giant top hat', make: topHat, more: [0, 1], at: 'open' },
  'present-sack': { name: 'sack of presents', make: T.sack('#b8321f'), more: [0, 1], at: 'wall' },
  'wood-crate': { name: 'wooden crate', make: T.woodenBox(0.66, 0.6), more: [0, 2], at: 'wall' },
  'ice': { name: 'block of ice', make: T.cube(0.56, picture('iceblock')), more: [0, 1], at: 'open' },
  'ice-statue': { name: 'ice sculpture', make: T.statue('#bfe3f4', [0.6, 0.45, '#e1f3fb']), more: [0, 1], at: 'wall' },
  'post-box': { name: 'mailbox', make: mailbox, more: [0, 1], at: 'wall' },
  'post-sign': { name: 'signpost', make: signpost, more: [0, 1], at: 'open' },
  'sled-skis': { name: 'pair of skis', make: skis, more: [0, 1], at: 'wall' },
  'chair': { name: 'rocking chair', make: rockingChair, more: [0, 1], at: 'wall' },
  'cone': { name: 'traffic cone', make: T.trafficCone, more: [2, 3], at: 'open' },
};

export default function winter() {
  const b = building(ROOMS, LINKS, { height: H, out: '#e4eef6' });
  const { box, cyl, log, ball, roof, bump, facing, hang, window, rug, ledge, fence, line, R } = b;
  const loose = b.loose(THINGS);

  // Snow on top of the walls outside
  [['x', 0, 0, 19.5, H], ['z', 0, 0, 6.5, H], ['x', 20, 8.5, 28, H], ['z', 28, 13.5, 20, H]].forEach((w) => ledge(...w, SNOW, { tall: 0.22, thick: 0.3 }));
  [['z', 8.5, 0, 2.2], ['z', 8.5, 4.4, 6.5], ['x', 6.5, 8.5, 9.4], ['x', 6.5, 11.4, 16.6], ['x', 6.5, 18.6, 19.5], ['x', 13.5, 8.5, 9.4], ['x', 13.5, 11.6, 15.6], ['x', 13.5, 17.4, 19.5], ['z', 18, 13.5, 15.7], ['z', 18, 18, 20]].forEach((w) => ledge(...w, 1.9, SNOW));

  // Trees you walk around, and lampposts
  const tree = (x, z, h, r, green = PINE) => {
    const f = facing(x, z);
    branches(f, 0, h, r, green, 18);
    [[0, 0.39, 0.9], [0.39, 0.25, 0.66], [0.64, 0.24, 0.4]].forEach(([y, t, w]) => b.bumpRound(x, h * y, z, r * w, h * t));
  };
  const lamppost = (x, z) => {
    cyl(x, 0, z, 0.13, 0.12, '#2f3650', unseen);
    cyl(x, 0, z, 0.045, 2.1, '#2f3650', { sides: 10 });
    box(x, 2.1, z, 0.24, 0.3, 0.24, glow('#ffe39a'), unseen);
    cyl(x, 2.4, z, 0.2, 0.16, '#2f3650', { r2: 0.03, sides: 4, solid: false });
    ball(x, 2.56, z, 0.13, SNOW, { squash: 0.5, solid: false, sides: 12 });
  };
  // A painted wall in the open, like in a theater
  const flat = (x, z, dir, w, h, tex) => {
    const f = facing(x, z, dir);
    f.box(0, 0, 0, w, h, 0.12, DARK, { sides: { [f.front]: picture(tex), [f.back]: picture(tex) } });
    f.box(0, h - 0.04, 0, w + 0.08, 0.1, 0.2, SNOW, unseen);
  };
  // A string of colored lights
  const lights = (along, pos, from, to, y, n) =>
    line(from, to, n).forEach((v, i) => ball(along === 'x' ? v : pos, y - Math.sin(((i % 6) / 6) * Math.PI) * 0.16, along === 'x' ? pos : v, 0.05, glow([RED, GOLD, '#3d9d6a', '#3f8fd2', '#ff8fa3'][i % 5]), unseen));
  // A market stall with a striped awning. goods: what's on the counter
  const stall = (x, z, dir, w, awning, sign, goods) => {
    const f = facing(x, z, dir);
    f.box(0, 0, 0.1, w, 0.85, 0.55, WOOD, { sides: { [f.front]: { ...paper('redplanks'), world: false } } });
    f.box(0, 0.85, 0.1, w + 0.1, 0.06, 0.7, PALE);
    f.box(0, 0, -0.38, w, 0.91, 0.42, WOOD); // nobody gets behind it
    f.box(0, 0, -0.62, w, 2.1, 0.08, DARK);
    sides.forEach((a) => {
      f.box(a * (w / 2 - 0.04), 0, 0.36, 0.08, 2.1, 0.08, DARK, unseen);
      f.box(a * (w / 2 - 0.04), 0, -0.4, 0.06, 2.1, 0.44, DARK);
    });
    f.roof(0, 2.05, -0.1, w + 0.36, 0.42, 1.36, 'x', { tex: awning, color: '#ffffff', fit: [Math.round(w * 1.5), 1] }, { solid: false });
    f.box(0, 1.72, 0.42, w * 0.72, 0.36, 0.05, picture(sign), unseen);
    goods(f);
  };

  // ---- fir forest, where Santa parked
  [[1.05, 1.05, 2.9, 0.95], [7.3, 1.0, 2.6, 0.85, '#3d9270'], [1.2, 5.2, 2.3, 0.75, '#3d9270'], [4.0, 4.0, 2.7, 0.9]].forEach((t) => tree(...t));
  ball(0.3, 0, 0.3, 0.55, SNOW); // no gap in the corner
  flat(2.85, 3.5, 3, 1.5, 1.75, 'firs');
  log(6.4, 0.26, 5.3, 0.27, 1.6, 'x', BARK, { cap: picture('treerings') });
  ball(6.4, 0.5, 5.3, 0.3, SNOW, { squash: 0.3, solid: false });
  const sleigh = facing(4.9, 1.1, 3);
  sides.forEach((a) => {
    sleigh.box(a * 0.42, 0, 0, 0.07, 0.07, 1.9, GOLD, unseen);
    [-0.5, 0.45].forEach((z) => sleigh.box(a * 0.42, 0.07, z, 0.05, 0.2, 0.05, GOLD, unseen));
    sleigh.ball(a * 0.42, 0.14, 0.98, 0.11, GOLD, unseen);
  });
  sleigh.bump(0, 0, -0.05, 1.0, 0.24, 1.5);
  sleigh.box(0, 0.24, -0.05, 1.0, 0.36, 1.5, RED);
  sleigh.box(0, 0.6, -0.72, 1.0, 0.56, 0.16, RED);
  sleigh.box(0, 0.6, 0.62, 1.0, 0.24, 0.16, RED);
  sides.forEach((a) => sleigh.box(a * 0.46, 0.6, -0.4, 0.08, 0.28, 0.5, RED));
  sleigh.box(0, 0.24, -0.05, 1.03, 0.07, 1.53, GOLD, unseen);
  sleigh.box(0, 1.13, -0.72, 1.06, 0.07, 0.2, GOLD, unseen);
  sleigh.box(0, 0.6, -0.4, 0.82, 0.1, 0.46, '#3d9d6a');
  // The back of the cabin
  window(1.9, 6.5, 2, 1.05, 1.1, 0.95, 'warmwindow', '#6b4128');
  window(6.4, 6.5, 2, 1.05, 1.1, 0.95, 'warmwindow', '#6b4128');
  hang(8.5, 1.2, 1, 0.5, 1.1, 1.1, 'flake', '#ffffff');
  loose('plant-tall', 3.2, 0.75);
  loose('plant', 7.85, 5.85);
  loose('wood-stump', 6.0, 3.9);
  loose('wood-stump', 2.2, 3.6);
  loose('wood-logs', 0.5, 3.3, 3);
  loose('animal-deer', 6.4, 2.3, 3);
  loose('animal-deer', 5.3, 2.7, 1);
  loose('post-lantern', 3.0, 6.0);
  loose('post-sign', 7.95, 4.75);

  // ---- ice rink: against the wall, with boards on the other side and ways in at the corners and in the middle
  box(14, 0, 2.25, 8.4, 0.02, 4.3, '#eaf6fc', { sides: { 2: paper('skated') }, solid: false });
  const boards = { sides: { 4: { tex: 'adboards', fit: [2, 1] }, 5: { tex: 'adboards', fit: [2, 1] } } };
  sides.forEach((k) => {
    box(14 + k * 2.35, 0, 4.45, 2.9, 0.42, 0.1, '#ffffff', boards);
    // Goals
    const goal = facing(14 + k * 3.75, 2.25, k < 0 ? 3 : 1);
    goal.box(0, 0.02, -0.12, 1.16, 0.76, 0.42, picture('net'));
    sides.forEach((a) => goal.box(a * 0.6, 0.02, 0.12, 0.07, 0.82, 0.07, RED, unseen));
    goal.box(0, 0.78, 0.12, 1.27, 0.07, 0.07, RED, unseen);
    // Lines on the ice
    box(14 + k * 1.5, 0.02, 2.25, 0.1, 0.004, 4.2, '#3f8fd2', unseen);
  });
  box(14, 0.02, 2.25, 0.08, 0.004, 4.2, RED, unseen);
  cyl(14, 0.02, 2.25, 0.62, 0.005, RED, { solid: false, sides: 32 });
  cyl(14, 0.02, 2.25, 0.55, 0.008, '#eaf6fc', { solid: false, sides: 32 });
  hang(14, 0, 0, 1.3, 2.4, 1.1, 'scoreboard', '#2f3650');
  [10.9, 17.1].forEach((x) => hang(x, 0, 0, 0.7, 1.3, 1.3, 'flake', '#ffffff'));
  lights('x', 0.25, 8.9, 19.1, 2.75, 31);
  stall(18.7, 5.6, 1, 1.05, 'redawning', 'skatesign', (f) => sides.forEach((a) => {
    f.box(a * 0.25, 0.91, 0.12, 0.12, 0.13, 0.26, SNOW, unseen);
    f.box(a * 0.25, 0.91, 0.2, 0.03, 0.05, 0.36, '#9fb7c4', unseen);
  }));
  [12.5, 15.5].forEach((x) => T.bench(1.3, 0.42, '#3f6fae')(facing(x, 6.15, 2)));
  loose('animal-penguin', 12.3, 2.2, 1);
  loose('animal-scarf', 15.4, 3.2, 3);
  loose('animal-penguin', 15.9, 1.2, 0);
  loose('cone', 13.1, 3.6);
  loose('cone', 14.9, 0.9);
  loose('snowman-small', 9.0, 5.9);
  loose('sweet-mug', 9.0, 4.9);
  loose('wood-barrel', 9.1, 0.7);
  loose('plant-lights', 14.0, 5.85);
  loose('ball', 11.3, 5.2);
  loose('sled', 18.9, 0.8);

  // ---- ice palace: a throne of ice
  [[21.4, 1.6], [21.4, 4.9], [25.0, 1.6], [25.0, 4.9]].forEach(([x, z]) => {
    box(x, 0, z, 0.62, 0.2, 0.62, '#e1f3fb');
    cyl(x, 0.2, z, 0.23, H - 0.4, '#a9d9f0', { r2: 0.2, sides: 6 });
    box(x, H - 0.2, z, 0.58, 0.2, 0.58, '#e1f3fb', unseen);
  });
  box(26.9, 0, 3.25, 2.0, 0.2, 2.7, '#dff2fb');
  const throne = facing(27.35, 3.25, 1, 0.2);
  throne.box(0, 0, 0, 1.05, 0.45, 0.8, '#8fcbea');
  throne.box(0, 0.45, 0, 0.8, 0.1, 0.72, '#6f7fd0');
  throne.box(0, 0.45, -0.34, 1.05, 1.15, 0.14, '#8fcbea');
  sides.forEach((a) => {
    throne.box(a * 0.46, 0.45, 0.04, 0.14, 0.3, 0.66, '#a9d9f0');
    throne.cyl(a * 0.45, 1.6, -0.34, 0.09, 0.5, ICE, { r2: 0.005, sides: 6, solid: false });
    // Spikes of ice behind it
    [[0.8, 1.9, 0.16], [1.12, 1.3, 0.13]].forEach(([d, h, r]) => throne.cyl(a * d, -0.2, -0.4, r, h, a * d > 0.9 || a * d < -0.9 ? '#8fcbea' : ICE, { r2: 0.01, sides: 6 }));
  });
  throne.cyl(0, 1.6, -0.34, 0.12, 0.75, ICE, { r2: 0.005, sides: 6, solid: false });
  box(23.3, 0, 3.25, 5.2, 0.022, 1.3, '#5b67b8', { sides: { 2: { tex: 'plain', color: '#6f7fd0' } }, solid: false });
  // Icicles
  const drip = dice(4);
  [[19.75, 0.3, 0, 1], [27.7, 0.3, 0, 1], [20.1, 0.25, 1, 0], [20.1, 6.25, 1, 0]].forEach(([x, z, dx, dz]) =>
    line(0.2, dx ? 7.2 : 5.8, dx ? 16 : 13).forEach((t) => {
      const h = 0.25 + drip() * 0.45;
      cyl(x + dx * t, H - h, z + dz * t, 0.006, h, ICE, { r2: 0.05 + drip() * 0.03, sides: 6, solid: false });
    })
  );
  hang(23.2, 0, 0, 0.6, 1.6, 1.6, 'flake', '#e1f3fb');
  hang(26.6, 0, 0, 0.6, 1.2, 1.5, 'icequeen', '#e1f3fb');
  hang(21.2, 6.5, 2, 0.6, 1.2, 1.5, 'crystalbig', '#e1f3fb');
  hang(26.2, 6.5, 2, 0.7, 1.5, 1.2, 'aurora', '#e1f3fb');
  hang(19.5, 5.4, 3, 0.7, 1.1, 1.2, 'aurora', '#e1f3fb');
  // A frozen fountain
  cyl(23.2, 0, 1.05, 0.62, 0.32, '#dff2fb', { r2: 0.68 });
  cyl(23.2, 0.32, 1.05, 0.58, 0.02, '#8fcbea', unseen);
  cyl(23.2, 0.32, 1.05, 0.1, 0.5, ICE);
  cyl(23.2, 0.8, 1.05, 0.12, 0.1, ICE, { r2: 0.34, solid: false });
  cyl(23.2, 0.9, 1.05, 0.05, 0.5, ICE, { r2: 0.01, solid: false });
  loose('ice-statue', 20.1, 0.75);
  loose('ice-statue', 20.1, 5.9);
  loose('ice-statue', 27.4, 0.75);
  loose('ice', 26.3, 5.9);
  loose('ice', 27.4, 5.6);
  loose('animal-bear', 23.4, 3.2, 3);
  loose('animal-penguin', 25.7, 5.6, 3);
  loose('post-lantern', 22.2, 1.0);
  loose('plant', 25.0, 0.7);
  loose('toy-globe', 21.4, 5.8);

  // ---- log cabin: a fire, a sofa and lots of plaid
  const hearth = facing(0.35, 10.0, 3);
  hearth.box(0, 0, 0, 2.0, 1.15, 0.54, paper('stones'));
  hearth.box(0, 0.12, 0.262, 1.05, 0.72, 0.03, '#2b2024', unseen);
  hearth.box(0, 0.14, 0.27, 0.86, 0.5, 0.03, { tex: 'fire', color: '#ffffff', fit: true, glow: true }, unseen);
  hearth.box(0, 1.15, 0.03, 2.2, 0.1, 0.68, DARK);
  hearth.box(0, 1.25, -0.08, 1.3, H - 1.25, 0.38, paper('stones'));
  [-0.75, -0.25, 0.25, 0.75].forEach((a, i) => {
    hearth.box(a, 0.86, 0.36, 0.13, 0.26, 0.05, [RED, '#3d9d6a', '#3f8fd2', GOLD][i], unseen);
    hearth.box(a + 0.05, 0.8, 0.36, 0.22, 0.11, 0.05, [RED, '#3d9d6a', '#3f8fd2', GOLD][i], unseen);
    hearth.box(a, 1.06, 0.36, 0.17, 0.07, 0.07, SNOW, unseen);
  });
  rug(2.5, 10.0, 2.2, 2.8, 'flakerug');
  T.sofa(2.0, '#3f6fae', '#335d94', [[-0.6, SNOW], [0.6, RED]])(facing(4.35, 10.0, 1));
  // Bunk bed
  const bunk = facing(1.15, 7.2, 0);
  [0, 1.15].forEach((y, i) => {
    bunk.box(0, y + 0.18, 0, 2.1, 0.14, 0.95, DARK);
    bunk.box(0, y + 0.32, 0, 2.0, 0.16, 0.87, i ? RED : '#3d9d6a', { sides: { 2: { tex: 'quilt', fit: [2, 1] } } });
    bunk.box(-0.78, y + 0.48, 0, 0.36, 0.1, 0.6, SNOW, unseen);
  });
  sides.forEach((a) => sides.forEach((c) => bunk.box(a * 1.02, 0, c * 0.45, 0.09, 1.95, 0.09, DARK)));
  bunk.box(0, 0, -0.44, 2.04, 1.33, 0.05, DARK); // nobody gets behind it
  bunk.bump(0, 0, 0, 2.0, 0.2, 0.9);
  // Kitchen corner
  T.cabinet(2.4, 0.88, 0.6, '#3d9d6a', GOLD, 4)(facing(1.45, 13.1, 2));
  box(1.45, 0.88, 13.1, 2.5, 0.06, 0.68, PALE);
  box(1.45, 1.6, 13.32, 2.3, 0.06, 0.24, DARK, unseen);
  line(0.6, 2.3, 5).forEach((x, i) => cyl(x, 1.66, 13.32, 0.07, 0.16, [RED, SNOW, '#3f8fd2', GOLD, SNOW][i], unseen));
  cyl(2.2, 0.94, 13.05, 0.14, 0.16, '#3f6fae', unseen);
  T.table(1.4, 0.85, 0.72, WOOD)(facing(4.3, 12.75));
  cyl(4.3, 0.72, 12.75, 0.24, 0.03, SNOW, unseen);
  [[-0.08, 0], [0.09, 0.05], [0.02, -0.1]].forEach(([x, z]) => cyl(4.3 + x, 0.75, 12.75 + z, 0.07, 0.03, COOKIE, unseen));
  // A bookcase and a big clock
  const books = facing(7.4, 13.3, 2);
  books.box(0, 0, 0, 1.4, 1.7, 0.32, DARK);
  [0.08, 0.62, 1.16].forEach((y, i) => books.box(0, y, 0.15, 1.28, 0.46, 0.04, { tex: i % 2 ? 'books' : 'books2', fit: true }, unseen));
  const clock = facing(8.2, 7.4, 1);
  clock.box(0, 0, 0, 0.5, 1.9, 0.34, DARK);
  clock.box(0, 1.32, 0.17, 0.4, 0.4, 0.03, { tex: 'clock', fit: true }, unseen);
  clock.box(0, 0.4, 0.17, 0.26, 0.76, 0.02, '#f0d9a8', unseen);
  clock.cyl(0, 0.52, 0.175, 0.08, 0.02, GOLD, { ...unseen, tilt: [0, Math.PI / 2] });
  window(0, 8.35, 3, 1.05, 1.0, 1.1, 'snowwindow', '#6b4128');
  window(0, 11.85, 3, 1.05, 1.0, 1.1, 'snowwindow', '#6b4128');
  hang(8.5, 12.3, 1, 1.0, 1.1, 1.0, 'deerpicture', DARK);
  hang(4.0, 13.5, 2, 1.1, 1.2, 0.9, 'firs', DARK);
  hang(7.1, 6.5, 0, 0.8, 1.5, 1.2, 'mountainpicture', DARK);
  loose('plant-lights', 0.65, 11.9);
  loose('present-red', 1.3, 12.0);
  loose('present-green', 0.7, 8.6);
  loose('chair', 6.95, 7.2, 0);
  loose('sweet-mug', 5.6, 9.2);
  loose('wood-stump', 3.2, 12.6);
  loose('sled-skis', 5.85, 6.85);
  loose('post-lantern', 7.9, 11.6);

  // ---- village square: the biggest tree of all, on a round step with presents
  cyl(14, 0, 9.0, 1.55, 0.2, '#dfeaf3', { sides: 32, solid: false });
  b.bumpRound(14, 0, 9.0, 1.55, 0.2);
  cyl(14, 0.2, 9.0, 0.3, 0.6, BARK);
  [[0.75, 1.4, 1.35], [1.5, 1.3, 1.12], [2.2, 1.2, 0.88], [2.9, 1.05, 0.62]].forEach(([y, h, r], i) => {
    cyl(14, y, 9.0, r, h, i % 2 ? '#3d9270' : PINE, { r2: 0.02, solid: false, sides: 24 });
    cyl(14, y + h * 0.5, 9.0, r * 0.53, h * 0.52, SNOW, { r2: 0.015, solid: false, sides: 24 });
    // Lights and ornaments along the edge of the branches
    line(0, Math.PI * 2, 12 - i * 2 + 1).slice(1).forEach((a, k) => {
      const [dx, dz] = [Math.cos(a + i * 0.3) * r * 0.93, Math.sin(a + i * 0.3) * r * 0.93];
      ball(14 + dx, y + 0.09, 9.0 + dz, k % 2 ? 0.06 : 0.09, k % 2 ? glow('#ffe39a') : [RED, GOLD, '#3f8fd2', '#ff8fa3'][(k / 2 + i) % 4], unseen);
    });
    b.bumpRound(14, y, 9.0, r * 0.88, 0.75);
  });
  [0, 1].forEach((k) => box(14, 3.86, 9.0, 0.32, 0.32, 0.08 + k * 0.01, glow('#ffe27a'), { ...unseen, tilt: [2, (k * Math.PI) / 4] }));
  [[9.1, 7.1], [18.9, 7.1], [18.9, 12.9], [9.1, 12.9]].forEach(([x, z]) => lamppost(x, z));
  stall(9.35, 11.9, 3, 1.5, 'greenawning', 'cocoasign', (f) => [-0.4, 0, 0.4].forEach((a) => {
    f.cyl(a, 0.91, 0.15, 0.08, 0.15, a ? RED : SNOW, unseen);
    f.cyl(a, 1.05, 0.15, 0.065, 0.02, '#5a3420', unseen);
  }));
  stall(18.65, 11.75, 1, 1.5, 'redawning', 'cookiesign', (f) => [-0.45, -0.15, 0.15, 0.45].forEach((a, i) => f.box(a, 0.91, 0.15, 0.2, 0.2 + (i % 2) * 0.1, 0.2, [RED, '#3d9d6a', GOLD, '#3f8fd2'][i], unseen)));
  T.bench(1.5, 0.45, DARK)(facing(11.6, 7.0));
  hang(8.5, 7.9, 3, 0.7, 1.0, 1.0, 'wreath', '#6b4128');
  window(19.5, 8.3, 1, 1.1, 1.0, 1.0, 'warmwindow', '#fff6e6');
  loose('present-red', 13.0, 8.2, 0, 0.2);
  loose('present-green', 15.0, 8.1, 0, 0.2);
  loose('present-blue', 12.7, 9.4, 0, 0.2);
  loose('snowman', 11.3, 9.0, 3);
  loose('present-sack', 16.7, 8.9);
  loose('sweet-cane-red', 8.9, 8.2);
  loose('post-box', 12.7, 6.95);
  loose('toy-nutcracker', 19.1, 8.7, 1);
  loose('toy-nutcracker-blue', 16.2, 6.95);
  loose('post-sign', 11.5, 11.2);

  // ---- toy workshop: a belt full of toys
  const belt = facing(24.1, 10.1);
  belt.box(0, 0, 0, 5.0, 0.56, 0.8, '#3f6fae', { sides: { 4: { tex: 'gears', fit: [6, 1] }, 5: { tex: 'gears', fit: [6, 1] } } });
  belt.box(0, 0.56, 0, 5.0, 0.05, 0.82, '#39405a');
  line(-2.2, 2.2, 10).forEach((x) => belt.box(x, 0.605, 0, 0.05, 0.012, 0.8, '#5b6484', unseen));
  T.duck(facing(22.4, 10.1, 3, 0.61));
  box(23.7, 0.61, 10.1, 0.4, 0.36, 0.4, picture('wrapping'), unseen);
  box(25.0, 0.61, 10.05, 0.34, 0.3, 0.34, { tex: 'block2', color: GOLD, fit: true }, unseen);
  // The machine they come out of
  box(27.25, 0, 10.1, 1.34, 1.9, 1.3, RED);
  box(26.56, 0.6, 10.1, 0.04, 0.7, 0.8, '#2b2b2f', unseen);
  hang(27.2, 10.67, 0, 0.7, 0.9, 0.9, 'gears', GOLD);
  cyl(27.2, 1.9, 10.1, 0.3, 0.5, GOLD, { r2: 0.14, solid: false });
  ball(27.2, 2.52, 10.1, 0.2, SNOW, unseen);
  // Workbench, shelves full of toys, rolls of paper
  T.table(2.4, 0.75, 0.8, PALE)(facing(21.4, 7.0));
  box(21.4, 0, 7.0, 2.2, 0.2, 0.6, DARK);
  [[-0.8, RED], [-0.45, '#3f8fd2'], [0.7, GOLD]].forEach(([a, c]) => cyl(21.4 + a, 0.8, 6.95, 0.09, 0.2, c, unseen));
  box(21.5, 0.8, 7.0, 0.5, 0.06, 0.12, WOOD, unseen);
  hang(21.4, 6.5, 0, 1.2, 2.0, 0.9, 'tools', DARK);
  const shelves = (x, z, dir, w) => {
    const f = facing(x, z, dir);
    f.box(0, 0, 0, w, 1.95, 0.4, PALE);
    [0.1, 0.72, 1.34].forEach((y, i) => f.box(0, y, 0.19, w - 0.14, 0.54, 0.04, { tex: i % 2 ? 'toys2' : 'toys', fit: [Math.round(w / 1.1), 1] }, unseen));
  };
  shelves(26.3, 6.8, 0, 2.6);
  shelves(27.72, 8.4, 1, 2.0);
  shelves(21.6, 13.2, 2, 3.0);
  T.table(1.6, 0.8, 0.7, '#3d9d6a')(facing(27.0, 12.9, 0));
  [['redswirl', 27.0], ['blueswirl', 27.3], ['redswirl', 27.6]].forEach(([tex, x]) => log(x, 0.79, 12.9, 0.09, 0.62, 'z', tex === 'redswirl' ? RED : '#3f8fd2', { ...unseen, cap: picture(tex), sides: 12 }));
  hang(28, 11.6, 1, 0.9, 1.1, 1.1, 'santalist', RED);
  hang(23.7, 13.5, 2, 0.9, 1.0, 1.2, 'nutpicture', GOLD);
  hang(19.5, 8.1, 3, 0.9, 1.1, 1.1, 'wreath', GOLD);
  hang(19.5, 12.1, 3, 0.7, 1.3, 1.3, 'countdown', RED);
  loose('toy-teddy', 20.5, 7.0, 0, 0.8);
  loose('toy-teddy', 20.3, 9.0, 3);
  loose('toy-train', 24.4, 11.9, 3);
  loose('toy-block', 25.8, 8.6);
  loose('toy-block-green', 25.8, 8.6, 0, 0.56);
  loose('toy-drum', 24.7, 8.4);
  loose('toy-nutcracker', 23.6, 13.0, 2);
  loose('present-sack', 20.0, 12.3);
  loose('present-green', 27.4, 11.6);
  loose('present-blue', 21.9, 11.7);
  loose('toy-bell', 20.1, 8.0);
  loose('ball-red', 21.6, 8.6);

  // ---- gingerbread house: nearly everything's sweet
  [[2.4, 15.9], [2.4, 18.4]].forEach(([x, z]) => {
    cyl(x, 0, z, 0.17, H, { tex: 'redcane', color: '#ffffff', fit: [1, 5] });
    ball(x, 0.05, z, 0.3, '#ff9fb8', { squash: 0.5, solid: false });
  });
  // The oven
  const oven = facing(0.5, 16.9, 3);
  oven.box(0, 0, 0, 1.8, 1.1, 0.84, paper('gingerbread'));
  oven.box(0, 0.25, 0.42, 0.9, 0.6, 0.03, '#4a2a18', unseen);
  oven.box(0, 0.3, 0.43, 0.74, 0.46, 0.03, { tex: 'fire', color: '#ffffff', fit: true, glow: true }, unseen);
  oven.box(0, 1.1, 0, 1.94, 0.1, 0.94, SNOW);
  oven.cyl(0, 1.2, -0.1, 0.34, H - 1.2, COOKIE, { r2: 0.24 });
  [-0.7, -0.35, 0, 0.35, 0.7].forEach((a, i) => oven.ball(a, 1.17, 0.45, 0.07, [RED, GOLD, '#7ccf8a', '#6db3e8', '#ff6f91'][i], unseen));
  // A table of cookie with sweets on it
  box(5.2, 0, 17.2, 0.7, 0.62, 0.5, COOKIE);
  box(5.2, 0.62, 17.2, 2.0, 0.1, 1.1, COOKIE);
  box(5.2, 0.7, 17.2, 2.04, 0.05, 1.14, SNOW, unseen);
  loose('sweet-cupcake', 4.7, 17.2, 0, 0.75);
  loose('sweet-mug', 5.6, 17.3, 0, 0.75);
  [[3.6, 17.6], [6.8, 17.2]].forEach(([x, z], i) => loose(i % 2 ? 'sweet-drop-green' : 'sweet-drop', x, z));
  // Shelves of chocolate and jars of candy
  const candy = facing(4.4, 19.7, 2);
  candy.box(0, 0, 0, 3.0, 1.6, 0.4, '#7a4a2e');
  [0.1, 0.62, 1.14].forEach((y, i) => candy.box(0, y, 0.19, 2.84, 0.44, 0.04, { tex: i % 2 ? 'candyjars' : 'chocolate', fit: [3, 1] }, unseen));
  // Walls of big sweets
  hang(2.0, 13.5, 0, 0.5, 1.7, 1.7, 'cookiepicture', SNOW);
  hang(0, 14.8, 3, 0.7, 1.2, 1.2, 'redswirl', SNOW);
  hang(0, 18.9, 3, 0.6, 1.2, 1.4, 'icecream', SNOW);
  hang(8.5, 14.8, 1, 0.7, 1.2, 1.2, 'blueswirl', SNOW);
  hang(8.5, 18.6, 1, 0.6, 1.4, 1.4, 'gingerman', SNOW);
  hang(7.7, 20, 2, 0.7, 1.1, 1.2, 'icecream', SNOW);
  hang(1.2, 20, 2, 0.7, 1.2, 1.2, 'cookiepicture', SNOW);
  box(3.4, 0, 14.35, 0.12, 1.7, 1.5, { tex: 'chocolate', fit: [2, 2] }); // a wall of chocolate
  loose('sweet-pop', 0.6, 14.3);
  loose('sweet-pop', 7.6, 19.2);
  loose('sweet-pop-blue', 4.2, 14.5);
  loose('sweet-cookie', 7.7, 13.95, 0);
  loose('sweet-cookie', 2.0, 19.55, 2);
  loose('sweet-cane-red', 7.75, 15.0);
  loose('sweet-cupcake', 0.7, 18.5);
  loose('wood-barrel', 0.6, 19.4);

  // ---- snowman meadow: an igloo and a snow fort
  const igloo = (x, z, r) => {
    ball(x, 0, z, r, { tex: 'igloo', color: '#ffffff', fit: [2, 2] }, { squash: 0.95, solid: false, sides: 28 });
    [[0, 0.45, 0.97], [0.42, 0.3, 0.78], [0.7, 0.18, 0.5]].forEach(([y, h, w]) => b.bumpRound(x, r * y, z, r * w, r * h));
    const f = facing(x, z, 3);
    f.log(0, 0.12, r + 0.12, 0.56, 0.7, 'z', { tex: 'snowbricks', color: '#ffffff' }, { solid: false });
    f.log(0, 0.12, r + 0.13, 0.44, 0.71, 'z', '#5b7fa8', { ...unseen });
    f.bump(0, 0, r + 0.12, 1.0, 0.58, 0.68);
  };
  igloo(10.5, 18.0, 1.35);
  // The fort: low walls of snow, and one with a window
  [[14.8, 19.0, 0.3, 1.5], [17.3, 19.0, 0.3, 1.5]].forEach(([x, z, w, d]) => box(x, 0, z, w, 0.85, d, '#ffffff', { sides: { 0: paper('snowbricks'), 1: paper('snowbricks'), 4: paper('snowbricks'), 5: paper('snowbricks') } }));
  [[15.15, 18.25, 1.0], [17.1, 18.25, 0.7]].forEach(([x, z, w]) => box(x, 0, z, w, 1.1, 0.3, '#ffffff', { sides: { 0: paper('snowbricks'), 1: paper('snowbricks'), 4: paper('snowbricks'), 5: paper('snowbricks') } }));
  cyl(17.3, 0, 18.25, 0.035, 1.9, DARK, unseen);
  box(17.02, 1.5, 18.25, 0.54, 0.36, 0.03, RED, unseen);
  flat(13.6, 16.5, 0, 1.9, 1.75, 'snowfield');
  tree(12.5, 19.3, 2.4, 0.75);
  tree(17.2, 14.4, 2.2, 0.7, '#3d9270');
  ball(9.4, 0, 14.6, 0.75, SNOW, { squash: 0.55 });
  hang(8.5, 18.6, 3, 0.8, 1.2, 1.1, 'gingerman', SNOW);
  hang(8.5, 14.6, 3, 1.2, 0.8, 0.8, 'redswirl', SNOW);
  [[11.6, 15.9], [15.7, 16.4]].forEach(([x, z]) => {
    // Snow angels
    cyl(x, 0, z, 0.2, 0.012, '#dce9f4', { solid: false });
    cyl(x, 0, z - 0.32, 0.13, 0.012, '#dce9f4', { solid: false });
    sides.forEach((a) => cyl(x + a * 0.22, 0, z - 0.05, 0.17, 0.011, '#dce9f4', { solid: false }));
    cyl(x, 0, z + 0.3, 0.26, 0.01, '#dce9f4', { solid: false });
  });
  loose('snowman', 12.4, 14.4, 0);
  loose('snowman-green', 13.4, 14.3, 0);
  loose('snowman-small', 14.3, 14.4, 0);
  loose('ball', 15.9, 16.3);
  loose('ball-pile', 16.2, 19.4);
  loose('ball-pile', 12.0, 15.9);
  loose('sled-blue', 15.0, 15.2, 1);

  // ---- frozen lake: a hut, a hole to fish in, and a boat that's stuck
  [[21.6, 16.9, 2.6], [24.6, 17.4, 2.45], [23.2, 15.9, 2.0]].forEach(([x, z, r], i) => cyl(x, 0, z, r, 0.014 + i * 0.002, '#d4ebf6', { solid: false, sides: 36, cap: { tex: 'skated', color: '#e6f3fa' } }));
  [[20.6, 17.6], [24.4, 16.2]].forEach(([x, z]) => {
    cyl(x, 0, z, 0.42, 0.05, SNOW, { solid: false, sides: 24 });
    cyl(x, 0, z, 0.32, 0.056, '#2b5f8c', { solid: false, sides: 24 });
  });
  const hut = facing(27.1, 18.7, 1);
  hut.box(0, 0, 0, 1.7, 1.9, 1.5, { tex: 'boards', color: '#5fa8b8' });
  hut.box(-0.3, 0, 0.75, 0.66, 1.5, 0.04, RED, unseen);
  hut.ball(-0.08, 0.75, 0.79, 0.04, GOLD, unseen);
  hut.box(0.45, 0.85, 0.75, 0.5, 0.5, 0.04, { tex: 'warmwindow', fit: true }, unseen);
  hut.roof(0, 1.9, 0, 2.0, 0.75, 1.8, 'z', '#8c5a3a', { end: '#5fa8b8' });
  hut.roof(0, 1.98, 0, 1.9, 0.75, 1.7, 'z', SNOW, { solid: false });
  box(21.2, 0, 14.0, 2.6, 0.2, 0.84, PALE); // a jetty
  line(20.1, 22.3, 5).forEach((x) => box(x, 0.2, 14.0, 0.04, 0.004, 0.84, '#a9845a', unseen));
  // The boat, tilted a bit
  const boat = facing(23.3, 18.9, 1);
  boat.box(0, 0, 0, 0.86, 0.4, 1.5, RED);
  boat.roof(0, 0, 0.95, 0.86, 0.001, 0.4, 'x', RED, unseen);
  boat.box(0, 0.4, 0, 0.9, 0.05, 1.54, SNOW, unseen);
  boat.box(0, 0.4, 0, 0.7, 0.055, 1.34, '#7a4a2e', unseen);
  [-0.35, 0.3].forEach((z) => boat.box(0, 0.42, z, 0.8, 0.06, 0.2, PALE, unseen));
  // Reeds
  [[18.6, 19.4], [19.1, 19.6], [27.5, 14.1]].forEach(([x, z]) => [[0, 0], [0.12, 0.08], [-0.1, 0.1], [0.05, -0.12]].forEach(([a, c], i) => {
    cyl(x + a, 0, z + c, 0.014, 0.8 + i * 0.1, '#b89a5c', { ...unseen, sides: 6 });
    cyl(x + a, 0.7 + i * 0.1, z + c, 0.035, 0.18, '#7a5230', unseen);
  }));
  flat(19.9, 18.9, 1, 1.7, 1.7, 'lakeside');
  tree(27.0, 15.9, 2.3, 0.72);
  window(20.6, 13.5, 0, 1.05, 1.1, 1.0, 'warmwindow', '#fff6e6');
  window(23.2, 13.5, 0, 1.05, 1.1, 1.0, 'warmwindow', '#fff6e6');
  hang(27.0, 13.5, 0, 0.9, 1.0, 1.0, 'wreath', '#fff6e6');
  loose('animal-bear', 22.4, 17.2, 1);
  loose('animal-penguin', 23.0, 15.9, 0);
  loose('animal-scarf', 21.6, 16.1, 3);
  loose('wood-stump', 20.6, 16.7);
  loose('wood-stump', 25.1, 16.6);
  loose('wood-barrel', 27.5, 17.3);
  loose('wood-crate', 18.55, 14.2);
  loose('post-lantern', 20.2, 14.0, 0, 0.2);
  loose('ice', 24.9, 19.4);
  loose('sled', 20.9, 17.9, 1);

  scenery(b, R);
  return b.map({
    id: 'winter',
    where: 'the winter wonderland',
    ceiling: '#eef4f8',
    things: THINGS,
    sky: { top: '#5fb0e6', low: '#fbe4ea' },
    light: { above: '#ffffff', below: '#dfe6f2', soft: 2.2, sun: '#fff0dc', bright: 1.25 },
    snow: true,
    // Everybody starts in front of the big tree.
    spawn: { x: 12.5, z: 12.5, yaw: 0 },
    cams: [
      { name: 'Village square', at: [17.2, 3.0, 13.1], to: [12.6, 0.9, 8.6] },
      { name: 'Village square 2', at: [9.0, 2.9, 7.0], to: [15, 0.7, 10.6] },
      { name: 'Fir forest', at: [8.0, 2.9, 6.0], to: [3, 0.6, 1.8] },
      { name: 'Ice rink', at: [9.0, 2.9, 6.0], to: [15, 0.3, 2.4] },
      { name: 'Ice palace', at: [20, 2.9, 3.3], to: [26, 0.7, 3.2] },
      { name: 'Log cabin', at: [8.0, 2.9, 13.0], to: [2.6, 0.5, 9.2] },
      { name: 'Toy workshop', at: [20, 2.9, 13.0], to: [25.2, 0.5, 8.6] },
      { name: 'Gingerbread house', at: [8.0, 2.9, 14.0], to: [3, 0.5, 18] },
      { name: 'Snowman meadow', at: [17.5, 2.9, 14.0], to: [11.5, 0.4, 17.4] },
      { name: 'Frozen lake', at: [18.5, 2.9, 14.0], to: [24.6, 0.3, 17.6] },
    ],
  });
}

// Roofs, mountains and more trees: only to look at.
function scenery({ box, cyl, ball, roof }, R) {
  const far = { far: true };
  // The roofs of the houses, with snow on top
  const top = (r, along, tiles, end, h) => {
    const [x, z, w, d] = [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, r.x1 - r.x0, r.z1 - r.z0];
    roof(x, H + 0.03, z, w + 0.5, h, d + 0.5, along, tiles, { far: true, end });
    roof(x, H + 0.19, z, w + 0.36, h, d + 0.36, along, SNOW, { far: true });
    return [x, z];
  };
  top(R.cabin, 'x', '#6b4128', paper('logs'), 2.1);
  top(R.workshop, 'x', '#8c2434', paper('redplanks'), 2.2);
  top(R.ginger, 'x', COOKIE, paper('gingerbread'), 2.4);
  // Gables: a clock on the workshop, and candy along the edge of the gingerbread roof
  box(19.36, 3.6, 10, 0.05, 0.9, 0.9, { tex: 'clock', fit: true }, far);
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    sides.forEach((s) => ball(8.8, H + 0.1 + 2.4 * t, 16.75 + s * 3.45 * (1 - t), 0.15, [RED, GOLD, '#7ccf8a', '#6db3e8', '#ff6f91'][i % 5], { far: true, sides: 10 }));
  }
  // Chimneys with a bit of smoke
  [[1.2, 10.0, 5.6, '#a9614a'], [25.8, 8.4, 5.4, '#a9614a'], [1.0, 17, 5.2, COOKIE]].forEach(([x, z, y, c]) => {
    box(x, H + 0.03, z, 0.7, y - H, 0.7, c, far);
    box(x, y, z, 0.86, 0.16, 0.86, SNOW, far);
    [[0, 0.6, 0.3], [0.25, 1.2, 0.42], [0.7, 1.9, 0.55]].forEach(([a, h, r]) => ball(x + a, y + h, z, r, '#ffffff', { far: true, sides: 12 }));
  });
  // The towers of the ice palace
  [[20.4, 0.9, 1.0, 2.6], [27.1, 0.9, 1.0, 3.4], [27.1, 5.6, 1.0, 2.6], [20.4, 5.6, 0.9, 1.9], [23.75, 3.2, 1.5, 4.2]].forEach(([x, z, r, h]) => {
    cyl(x, H + 0.03, z, r, h, '#a9d9f0', { far: true, sides: 8 });
    cyl(x, H + h, z, r * 1.2, r * 2.4, '#6f9fdc', { far: true, r2: 0.02, sides: 8 });
    cyl(x, H + h - 0.15, z, r * 1.12, 0.3, SNOW, { far: true, sides: 8 });
  });
  box(23.75, H + 0.03, 3.25, 8.7, 0.5, 6.7, '#cfeaf7', far);
  // Snow as far as you can see, hills, and mountains behind them
  box(14, -0.3, 10, 78, 0.2, 78, '#eef5fb', far);
  const r = dice(12);
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * Math.PI * 2;
    const [w, h] = [6 + r() * 4, 7 + r() * 5];
    const [x, z] = [14 + Math.cos(a) * 29, 10 + Math.sin(a) * 28];
    cyl(x, -1, z, w, h, i % 2 ? '#8fb0d8' : '#a5bfe2', { far: true, r2: 0.2, sides: 6 });
    cyl(x, -1 + h * 0.58, z, w * 0.45, h * 0.43, '#ffffff', { far: true, r2: 0.15, sides: 6 });
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.2;
    ball(14 + Math.cos(a) * 22, -1.2, 10 + Math.sin(a) * 18, 4.5 + r() * 2, '#f4f9fd', { far: true, squash: 0.62 });
  }
  // Trees all around, a few steps behind the walls
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + r() * 0.08;
    const [dx, dz, off] = [Math.cos(a), Math.sin(a), 2.4 + r() * 2];
    const k = Math.min((14 + off) / Math.abs(dx), (10 + off) / Math.abs(dz));
    const [x, z] = [14 + dx * k, 10 + dz * k];
    const h = 3.4 + r() * 2.4;
    [0, 1, 2].forEach((k) => {
      const [low, tall, wide] = [h * (0.1 + 0.27 * k), h * 0.42, h * 0.3 * (1 - k * 0.24)];
      cyl(x, low, z, wide, tall, i % 3 ? PINE : '#3d9270', { far: true, r2: 0.01, sides: 9 });
      cyl(x, low + tall * 0.44, z, wide * 0.61, tall * 0.58, SNOW, { far: true, r2: 0.01, sides: 9 });
    });
  }
}

// ---------------------------------------------------------------- patterns

const TREES = ['#2f7d5e', '#3d9270', '#276b50'];
const tree = (g, x, base, h, green) => {
  fill(g, BARK, x - h * 0.045, base - h * 0.12, h * 0.09, h * 0.12);
  [0, 1, 2].forEach((i) => {
    const [y, w] = [base - h * (0.1 + i * 0.26), h * (0.34 - i * 0.07)];
    const up = h * 0.38;
    poly(g, green, [[x - w, y], [x + w, y], [x, y - up]]);
    poly(g, '#ffffff', [[x - w * 0.45, y - up * 0.55], [x + w * 0.45, y - up * 0.55], [x, y - up]]);
  });
};
const mountain = (g, x, base, w, h, c) => {
  poly(g, c, [[x - w, base], [x, base - h], [x + w, base]]);
  poly(g, '#ffffff', [[x - w * 0.34, base - h * 0.66], [x, base - h], [x + w * 0.34, base - h * 0.66], [x + w * 0.16, base - h * 0.56], [x, base - h * 0.68], [x - w * 0.16, base - h * 0.56]]);
};
const flake = (g, c, x, y, r) => {
  const w = r * 0.15;
  for (let k = 0; k < 6; k++) {
    g.save();
    g.translate(x, y);
    g.rotate((k * Math.PI) / 3);
    fill(g, c, 0, -w / 2, r, w);
    g.translate(r * 0.55, 0);
    sides.forEach((s) => {
      g.save();
      g.rotate(s * 0.9);
      fill(g, c, 0, -w / 2, r * 0.38, w);
      g.restore();
    });
    g.restore();
  }
};
const house = (g, x, w, wall, top, roofed) => {
  fill(g, wall, x, top, w, 214 - top);
  poly(g, roofed, [[x - 5, top + 4], [x + w / 2, top - w * 0.62], [x + w + 5, top + 4]]);
  poly(g, '#ffffff', [[x - 5, top + 4], [x + w / 2, top - w * 0.62], [x + w + 5, top + 4], [x + w - 4, top + 4], [x + w / 2, top - w * 0.42], [x + 4, top + 4]]);
};
const swirl = (g, a, b) => {
  fill(g, a);
  for (let k = 0; k < 6; k++) {
    g.fillStyle = b;
    g.beginPath();
    for (let t = 0; t <= 20; t++) g.lineTo(128 + Math.cos(k * 1.047 + t * 0.1) * t * 9, 128 + Math.sin(k * 1.047 + t * 0.1) * t * 9);
    for (let t = 20; t >= 0; t--) g.lineTo(128 + Math.cos(k * 1.047 + 0.52 + t * 0.1) * t * 9, 128 + Math.sin(k * 1.047 + 0.52 + t * 0.1) * t * 9);
    g.fill();
  }
};
const cane = (c) => (g) => {
  fill(g, '#ffffff');
  for (let k = -1; k < 3; k++) poly(g, c, [[0, k * 128], [0, k * 128 + 64], [N, k * 128 + 64 + 128], [N, k * 128 + 128]]);
};
const awning = (c) => (g) => {
  fill(g, '#ffffff');
  fill(g, c, 0, 0, 128, N);
};
const jar = (g, x, y, c) => {
  fill(g, '#dff1fa', x, y + 14, 50, 62);
  fill(g, c, x + 4, y + 34, 42, 38);
  fill(g, '#e4573d', x + 2, y + 4, 46, 12);
};
const toy = [
  (g, x, y) => (disc(g, '#e4573d', x, y, 25), fill(g, '#ffffff', x - 25, y - 5, 50, 10)),
  (g, x, y) => (fill(g, '#3f8fd2', x - 23, y - 21, 46, 46), fill(g, '#ffd23f', x - 9, y - 7, 18, 18)),
  (g, x, y) => (disc(g, '#a86f3d', x - 16, y - 20, 9), disc(g, '#a86f3d', x + 16, y - 20, 9), disc(g, '#a86f3d', x, y, 25), disc(g, '#ecd3a8', x, y + 8, 12, 9)),
  (g, x, y) => (poly(g, '#fff6e0', [[x - 13, y + 24], [x - 13, y - 8], [x, y - 28], [x + 13, y - 8], [x + 13, y + 24]]), poly(g, '#e4573d', [[x - 10, y - 12], [x, y - 28], [x + 10, y - 12]]), disc(g, '#6aa6c9', x, y + 2, 6)),
  (g, x, y) => (fill(g, '#3d9d6a', x - 27, y - 4, 54, 28), fill(g, '#ffd23f', x - 3, y - 4, 8, 28), fill(g, '#ffd23f', x - 27, y - 14, 54, 10)),
  (g, x, y) => (disc(g, '#ffd23f', x, y + 8, 25, 17), disc(g, '#ffd23f', x + 12, y - 12, 14), poly(g, '#ff8c1a', [[x + 24, y - 14], [x + 38, y - 10], [x + 24, y - 5]])),
];
const shelf = (order) => (g) => {
  fill(g, '#5a3a24');
  fill(g, '#7b5234', 0, 0, N, 178);
  order.forEach((k, i) => [0, -N].forEach((dx) => toy[k](g, 32 + i * 64 + dx, 146)));
  fill(g, '#5a3a24', 0, 174, N, 82);
  order.forEach((k, i) => toy[(k + 3) % 6](g, 32 + i * 64, 224));
};

addPatterns({
  // Landscapes, once from the floor to the top of the wall
  firs: [H, (g) => {
    fill(g, '#bfe4f7');
    fill(g, '#dff2fb', 0, 92, N, 110);
    across(g, () => (mountain(g, 60, 196, 96, 150, '#8fb4dc'), mountain(g, 190, 196, 84, 118, '#a7c5e6')));
    fill(g, '#f7fbff', 0, 190, N, 66);
    [[26, 222, 118, 1], [92, 212, 84, 0], [158, 236, 142, 2], [220, 214, 96, 1]].forEach(([x, base, h, c]) => across(g, () => tree(g, x, base, h, TREES[c])));
  }],
  village: [H, (g) => {
    fill(g, '#ffd9cb');
    fill(g, '#ffebe0', 0, 110, N, 80);
    [[2, 58, '#e4675a', 112, '#8c2f39'], [66, 58, '#ffd166', 138, '#a86f3d'], [130, 58, '#4fa3a5', 96, '#2f5f74'], [194, 58, '#9a86cf', 128, '#5b4b8a']].forEach(([x, w, c, y, r]) => across(g, () => house(g, x, w, c, y, r)));
    [[16, 132], [40, 132], [16, 166], [80, 158], [104, 158], [144, 118], [168, 118], [144, 152], [168, 152], [208, 148], [232, 148]].forEach(([x, y]) => fill(g, '#fff3b8', x - 7, y, 15, 19));
    [[42, 182], [90, 184], [156, 182], [218, 180]].forEach(([x, y]) => fill(g, '#6b4128', x - 9, y, 19, 34));
    fill(g, '#f7fbff', 0, 212, N, 44);
  }],
  snowfield: [H, (g) => {
    fill(g, '#79c0ea');
    [[60, 58, 42], [186, 96, 34], [122, 132, 18], [16, 128, 15], [236, 34, 15]].forEach(([x, y, r]) => across(g, () => flake(g, '#ffffff', x, y, r)));
    across(g, () => disc(g, '#d7e9f6', 40, 262, 122, 92));
    across(g, () => disc(g, '#ffffff', 180, 272, 124, 82));
  }],
  lakeside: [H, (g) => {
    fill(g, '#d6dcf4');
    across(g, () => (mountain(g, 200, 190, 116, 128, '#a3b4de'), mountain(g, 74, 190, 110, 160, '#6f8cc6')));
    fill(g, '#2f6f6a', 0, 182, N, 14);
    for (let i = 0; i < 16; i++) poly(g, '#2f6f6a', [[i * 16 - 2, 186], [i * 16 + 8, 160 + (i % 3) * 7], [i * 16 + 18, 186]]);
    fill(g, '#bfe2f3', 0, 196, N, 60);
    [[40, 212, 60], [150, 226, 80], [220, 208, 40], [84, 242, 50]].forEach(([x, y, w]) => across(g, () => fill(g, '#ffffff', x - w / 2, y, w, 6)));
  }],
  // Walls
  snowbricks: [1.3, bricks('#ffffff', ['#c9e2f3', '#b7d6ec', '#dcecf8'], 4, 4)],
  iceblocks: [1.5, (g) => {
    bricks('#e6f6fd', ['#9fd1ec', '#86c0e4', '#b5def2'], 9, 4)(g);
    [[24, 14], [152, 142], [88, 78], [216, 206]].forEach(([x, y]) => poly(g, '#e6f6fd', [[x, y], [x + 14, y], [x - 2, y + 30], [x - 16, y + 30]]));
  }],
  snowhedge: [1.4, (g) => {
    fill(g, '#2f7d5e');
    const r = dice(8);
    for (let i = 0; i < 34; i++) {
      const [x, y, a, c] = [r() * N, r() * N, r() * 6, r() < 0.5 ? '#245f48' : '#45a07b'];
      wrap(g, () => disc(g, c, x, y, 24, 8, a));
    }
    [[40, 40, 34, 18], [170, 96, 40, 20], [84, 176, 36, 17], [220, 214, 30, 16]].forEach(([x, y, a, c]) => wrap(g, () => (disc(g, '#ffffff', x, y, a, c), disc(g, '#ffffff', x + a * 0.7, y + 6, a * 0.5, c * 0.7))));
    [[108, 40], [20, 120], [236, 140], [146, 218], [196, 26]].forEach(([x, y]) => disc(g, '#e4573d', x, y, 9));
  }],
  logs: [1.2, (g) => {
    for (let i = 0; i < 4; i++) {
      const y = i * 64;
      fill(g, '#a9713f', 0, y, N, 64);
      fill(g, '#c48c55', 0, y + 8, N, 16);
      fill(g, '#8c5a30', 0, y + 44, N, 14);
      fill(g, '#55361d', 0, y + 58, N, 6);
      const x = [60, 190, 120, 230][i];
      disc(g, '#8c5a30', x, y + 32, 13, 9);
      disc(g, '#6b4322', x, y + 32, 6, 4);
    }
  }],
  plaid: [0.9, (g) => {
    fill(g, '#cf3f36');
    fill(g, '#8c2430', 0, 0, N, 128);
    fill(g, '#8c2430', 0, 0, 128, N);
    fill(g, '#33191f', 0, 0, 128, 128);
    fill(g, '#ffd98a', 188, 0, 6, N);
    fill(g, '#ffd98a', 0, 188, N, 6);
  }],
  redplanks: [1.2, (g) => {
    for (let i = 0; i < 4; i++) {
      fill(g, i % 2 ? '#c23a34' : '#d24a40', i * 64, 0, 64, N);
      fill(g, '#8f2428', i * 64, 0, 5, N);
    }
    [[36, 30], [100, 160], [164, 90], [228, 214]].forEach(([x, y]) => disc(g, '#8f2428', x, y, 5));
  }],
  candystripes: [1.3, slanted([[70, '#fff6ea'], [16, '#e2493f'], [70, '#fff6ea'], [100, '#e2493f']])],
  gingerbread: [1.7, (g) => {
    fill(g, '#bb743d');
    [26, 154].forEach((y, i) => {
      const pts = [];
      for (let x = 0; x <= N; x += 8) pts.push([x, y + Math.abs(Math.sin((x / N) * Math.PI * 4)) * 22]);
      poly(g, '#ffffff', [...pts, ...pts.slice().reverse().map(([x, v]) => [x, v + 11])]);
      ['#e4573d', '#ffd23f', '#5bb450', '#6db3e8'].forEach((c, k) => disc(g, c, 32 + k * 64, y + 78 - (i ? 0 : 4), 15));
    });
  }],
  candywall: [1.5, (g) => {
    fill(g, '#ffd2de');
    [[64, 64, '#ff6f91'], [192, 192, '#59c3c3']].forEach(([x, y, c]) => ['#ffffff', c, '#ffffff', c, '#ffffff'].forEach((k, i) => disc(g, k, x, y, 50 - i * 10)));
    [[192, 64, '#ffb347'], [64, 192, '#b388eb']].forEach(([x, y, c]) => {
      poly(g, c, [[x - 48, y - 20], [x - 22, y], [x - 48, y + 20]]);
      poly(g, c, [[x + 48, y - 20], [x + 22, y], [x + 48, y + 20]]);
      disc(g, c, x, y, 27, 21);
      fill(g, '#ffffff', x - 6, y - 21, 11, 42);
    });
  }],
  crystals: [1.8, (g) => {
    const c = ['#8ecbea', '#6aa9dd', '#b9e3f5', '#8f97dd', '#a8d8ee', '#7bc0cf', '#cfeefa', '#7e8bd6'];
    const r = dice(15);
    const at = Array.from({ length: 4 }, (_, j) => Array.from({ length: 4 }, (_, i) => [i * 64 + r() * 34, j * 64 + r() * 34]));
    const p = (i, j) => [at[(j + 4) % 4][(i + 4) % 4][0] + Math.floor(i / 4) * N, at[(j + 4) % 4][(i + 4) % 4][1] + Math.floor(j / 4) * N];
    for (let j = -1; j < 5; j++) for (let i = -1; i < 5; i++) {
      const k = ((i + 4) % 4) * 5 + ((j + 4) % 4) * 3;
      poly(g, c[k % 8], [p(i, j), p(i + 1, j), p(i, j + 1)]);
      poly(g, c[(k + 3) % 8], [p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)]);
    }
  }],
  stones: [1.3, (g) => {
    fill(g, '#5c5f6b');
    [[4, 6, 76, 50, '#9aa0ad'], [86, 4, 92, 54, '#b4b9c4'], [184, 8, 66, 48, '#8a8f9d'], [0, 64, 56, 54, '#b4b9c4'], [62, 66, 84, 50, '#8a8f9d'], [152, 64, 98, 52, '#9aa0ad'], [10, 126, 100, 54, '#8a8f9d'], [116, 124, 70, 56, '#b4b9c4'], [192, 124, 60, 54, '#9aa0ad'], [2, 188, 66, 60, '#9aa0ad'], [74, 188, 90, 58, '#b4b9c4'], [170, 186, 80, 62, '#8a8f9d']].forEach(([x, y, w, h, c]) => {
      g.fillStyle = c;
      g.beginPath();
      g.roundRect(x, y, w, h, 14);
      g.fill();
    });
  }],
  // Floors
  snow: [2.6, (g) => {
    fill(g, '#f6fafe');
    [[50, 60, 46, 14], [180, 40, 34, 11], [120, 140, 52, 15], [220, 190, 40, 13], [40, 220, 44, 13]].forEach(([x, y, a, c]) => wrap(g, () => disc(g, '#e4eef7', x, y, a, c, 0.2)));
    [[96, 88], [210, 110], [20, 150], [150, 226], [84, 12]].forEach(([x, y]) => poly(g, '#d3e6f4', [[x, y - 7], [x + 3, y], [x, y + 7], [x - 3, y]]));
  }],
  snowpath: [1.7, (g) => {
    fill(g, '#eef5fb');
    [[40, 36, 30], [118, 30, 34], [200, 44, 32], [76, 104, 34], [160, 106, 34], [236, 112, 28], [38, 168, 32], [116, 174, 34], [196, 176, 32], [78, 236, 28], [160, 238, 30], [238, 232, 26]].forEach(([x, y, r], i) => wrap(g, () => disc(g, ['#c3cfdd', '#b2c1d2', '#d2dce7'][i % 3], x, y, r, r * 0.8, i)));
  }],
  frost: [2.2, (g) => {
    fill(g, '#d5ecf8');
    poly(g, '#e6f5fc', [[20, 10], [130, 30], [90, 120], [10, 100]]);
    poly(g, '#c2e1f3', [[150, 60], [246, 40], [226, 150], [140, 130]]);
    poly(g, '#e6f5fc', [[60, 150], [170, 160], [150, 246], [40, 236]]);
    [[30, 130, 90, 0.3], [180, 180, 80, -0.5], [120, 60, 60, 0.9]].forEach(([x, y, w, a]) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      fill(g, '#ffffff', 0, 0, w, 3);
      g.restore();
    });
  }],
  skated: [3, (g) => {
    fill(g, '#d9eef8');
    [[40, 60, 90, 0.4], [150, 120, 100, -0.3], [70, 190, 80, -0.8], [200, 30, 70, 0.9], [220, 220, 90, 0.2]].forEach(([x, y, w, a]) => wrap(g, () => {
      g.strokeStyle = '#ffffff';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(x, y, w, a, a + 1.1);
      g.stroke();
      g.strokeStyle = '#bfdff0';
      g.beginPath();
      g.arc(x, y, w - 9, a + 0.2, a + 1.2);
      g.stroke();
    }));
  }],
  starfloor: [1.4, checks('#f7ecd4', '#2f7d5e', 2, (g, x, y, dark) => {
    const pts = Array.from({ length: 10 }, (_, i) => [x + Math.sin((i * Math.PI) / 5) * (i % 2 ? 17 : 40), y - Math.cos((i * Math.PI) / 5) * (i % 2 ? 17 : 40)]);
    poly(g, dark ? '#ffd23f' : '#e4573d', pts);
  })],
  waffle: [0.9, (g) => {
    fill(g, '#cf8f48');
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      fill(g, '#eebb77', x * 64 + 8, y * 64 + 8, 50, 50);
      fill(g, '#e0a45c', x * 64 + 14, y * 64 + 14, 44, 44);
    }
  }],
  // On round things
  redcane: [0, cane('#e2493f')],
  greencane: [0, cane('#3d9d6a')],
  redswirl: [0, (g) => swirl(g, '#ffffff', '#e8476a')],
  blueswirl: [0, (g) => swirl(g, '#ffffff', '#3f8fd2')],
  cupcase: [0, (g) => (fill(g, '#6db3e8'), fill(g, '#ffffff', 0, 0, 100, N))],
  igloo: [0, bricks('#a9cbe4', ['#f7fbff', '#e9f3fb', '#f2f8fd'], 6, 3)],
  inglobe: [0, (g) => {
    fill(g, '#7cc3ea');
    fill(g, '#f7fbff', 0, 150, N, 106);
    tree(g, 70, 172, 96, PINE);
    house(g, 150, 60, '#e4675a', 124, '#8c2f39');
    fill(g, '#fff3b8', 170, 140, 20, 20);
    [[30, 50], [110, 80], [200, 40], [236, 96], [140, 30], [14, 110]].forEach(([x, y]) => disc(g, '#ffffff', x, y, 7));
  }],
  // Things with a picture on them
  wrapping: [0, (g) => {
    fill(g, '#3d9d6a');
    [[42, 42], [128, 42], [214, 42], [42, 214], [128, 214], [214, 214], [42, 128], [214, 128]].forEach(([x, y]) => disc(g, '#ffffff', x, y, 16));
    fill(g, '#e4573d', 108, 0, 40, N);
    fill(g, '#e4573d', 0, 108, N, 40);
  }],
  iceblock: [0, (g) => {
    fill(g, '#a9d9f0');
    fill(g, '#e6f6fd', 0, 0, N, 14);
    fill(g, '#e6f6fd', 0, 0, 14, N);
    poly(g, '#cdeaf7', [[50, 40], [120, 40], [60, 200], [30, 200]]);
    poly(g, '#8cc6e6', [[170, 80], [226, 60], [210, 220], [150, 226]]);
  }],
  redawning: [0, awning('#e2493f')],
  greenawning: [0, awning('#3d9d6a')],
  adboards: [0, (g) => {
    fill(g, '#ffffff');
    fill(g, '#3f8fd2', 0, 0, 128, N);
    fill(g, '#e4573d', 0, 0, N, 26);
    fill(g, '#e4573d', 0, 230, N, 26);
    flake(g, '#ffffff', 64, 128, 58);
    disc(g, '#ffd23f', 192, 128, 44);
  }],
  net: [0, (g) => {
    fill(g, '#9fc3da');
    for (let i = 0; i < 8; i++) {
      fill(g, '#ffffff', i * 32 + 12, 0, 7, N);
      fill(g, '#ffffff', 0, i * 32 + 12, N, 7);
    }
  }],
  scoreboard: [0, (g) => {
    fill(g, '#2f3650');
    word(g, 'HOME', '#ffffff', 18, 28, 92, 40);
    word(g, 'ICE', '#ffffff', 156, 28, 72, 40);
    fill(g, '#141829', 18, 92, 92, 120);
    fill(g, '#141829', 146, 92, 92, 120);
    word(g, '3', '#ff9f43', 40, 108, 48, 88);
    word(g, '2', '#ff9f43', 168, 108, 48, 88);
  }],
  skatesign: [0, (g) => (fill(g, '#3f6fae'), word(g, 'SKATES', '#ffffff', 16, 70, 224, 116))],
  cocoasign: [0, (g) => (fill(g, '#5a3420'), word(g, 'COCOA', '#ffe8c4', 16, 70, 224, 116))],
  cookiesign: [0, (g) => (fill(g, '#8c2434'), word(g, 'GIFTS', '#ffe8c4', 22, 70, 212, 116))],
  countdown: [0, (g) => {
    fill(g, '#fff6ea');
    fill(g, '#e2493f', 0, 0, N, 74);
    word(g, 'XMAS', '#ffffff', 40, 18, 176, 40);
    word(g, '364', '#2f3650', 34, 98, 188, 124);
  }],
  santalist: [0, (g) => {
    fill(g, '#fff6e0');
    word(g, 'NICE', '#e2493f', 58, 18, 140, 40);
    for (let i = 0; i < 5; i++) {
      fill(g, '#3d9d6a', 24, 78 + i * 34, 20, 20);
      fill(g, '#b8a27c', 60, 83 + i * 34, 90 + ((i * 53) % 80), 10);
    }
  }],
  toys: [0, shelf([0, 1, 2, 3])],
  toys2: [0, shelf([5, 4, 0, 2])],
  gears: [0, (g) => {
    fill(g, '#3f6fae');
    [[128, 128, 74, '#ffd23f'], [20, 30, 40, '#e4573d'], [236, 226, 40, '#e4573d']].forEach(([x, y, r, c]) => {
      for (let k = 0; k < 8; k++) {
        g.save();
        g.translate(x, y);
        g.rotate((k * Math.PI) / 4);
        fill(g, c, -r * 0.18, -r * 1.25, r * 0.36, r * 0.5);
        g.restore();
      }
      disc(g, c, x, y, r);
      disc(g, '#3f6fae', x, y, r * 0.42);
    });
  }],
  tools: [0, (g) => {
    fill(g, '#ecd3a8');
    // Hammer, saw, brush, wrench
    fill(g, '#8c5a30', 34, 60, 12, 150);
    fill(g, '#5d6b7a', 14, 44, 52, 28);
    poly(g, '#aab4bf', [[92, 60], [122, 60], [112, 190], [92, 190]]);
    fill(g, '#e4573d', 86, 186, 40, 36);
    fill(g, '#3f8fd2', 152, 100, 12, 110);
    fill(g, '#8c5a30', 142, 70, 32, 32);
    fill(g, '#ffd23f', 142, 46, 32, 26);
    fill(g, '#5d6b7a', 208, 80, 14, 130);
    disc(g, '#5d6b7a', 215, 62, 26);
    disc(g, '#ecd3a8', 215, 50, 12);
  }],
  chocolate: [0, (g) => {
    fill(g, '#4f2d1a');
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) {
      fill(g, '#7a4a2e', x * 85.3 + 6, y * 85.3 + 6, 74, 74);
      fill(g, '#95613d', x * 85.3 + 6, y * 85.3 + 6, 74, 12);
    }
  }],
  candyjars: [0, (g) => {
    fill(g, '#4f2d1a');
    ['#ff6f91', '#ffd23f', '#7ccf8a', '#6db3e8'].forEach((c, i) => jar(g, 7 + i * 64, 40, c));
    ['#b388eb', '#ff9f43', '#e4573d', '#59c3c3'].forEach((c, i) => jar(g, 7 + i * 64, 156, c));
  }],
  fire: [0, (g) => {
    fill(g, '#3a1512');
    [[56, 150, '#e4481f'], [128, 214, '#e4481f'], [200, 160, '#e4481f'], [70, 104, '#ff9a2e'], [132, 150, '#ff9a2e'], [190, 110, '#ff9a2e'], [104, 66, '#ffe27a'], [150, 88, '#ffe27a']].forEach(([x, h, c]) => poly(g, c, [[x - 40, 256], [x - 34, 256 - h * 0.45], [x, 256 - h], [x + 34, 256 - h * 0.45], [x + 40, 256]]));
  }],
  warmwindow: [0, (g) => {
    fill(g, '#ffe08a');
    fill(g, '#ffc85c', 0, 128, N, 128);
    disc(g, '#fff6cf', 128, 96, 62);
    poly(g, '#ffffff', [[0, 256], [0, 214], [90, 240], [170, 216], [256, 238], [256, 256]]);
  }],
  snowwindow: [0, (g) => {
    fill(g, '#8fcdf0');
    tree(g, 70, 216, 130, PINE);
    tree(g, 190, 220, 100, '#3d9270');
    fill(g, '#f7fbff', 0, 206, N, 50);
    [[30, 40], [120, 60], [200, 36], [230, 100], [150, 120], [20, 110]].forEach(([x, y]) => disc(g, '#ffffff', x, y, 8));
  }],
  flake: [0, (g) => (fill(g, '#3f7fc4'), flake(g, '#ffffff', 128, 128, 112))],
  flakerug: [0, (g) => {
    fill(g, '#e9f3fb');
    fill(g, '#3f6fae', 14, 14, 228, 228);
    fill(g, '#e9f3fb', 26, 26, 204, 204);
    fill(g, '#c8372f', 34, 34, 188, 188);
    flake(g, '#ffffff', 128, 128, 84);
  }],
  crystalbig: [0, (g) => {
    fill(g, '#5b67b8');
    [[128, 236, 60, 216, '#cfeefa', '#8ecbea'], [66, 236, 38, 130, '#b9c3f2', '#8f97dd'], [196, 236, 40, 150, '#b9e3f5', '#6aa9dd']].forEach(([x, y, w, h, a, c]) => {
      poly(g, a, [[x - w / 2, y], [x - w / 2, y - h * 0.72], [x, y - h], [x, y]]);
      poly(g, c, [[x, y], [x, y - h], [x + w / 2, y - h * 0.72], [x + w / 2, y]]);
    });
  }],
  icequeen: [0, (g) => {
    fill(g, '#6f7fd0');
    disc(g, '#8f9be0', 128, 118, 104, 110);
    poly(g, '#cfeefa', [[44, 256], [96, 176], [160, 176], [212, 256]]);
    disc(g, '#e9f6fc', 128, 140, 46, 58);
    disc(g, '#39457c', 112, 128, 5, 8);
    disc(g, '#39457c', 144, 128, 5, 8);
    poly(g, '#ffffff', [[78, 96], [70, 44], [98, 72], [112, 30], [128, 66], [144, 30], [158, 72], [186, 44], [178, 96]]);
  }],
  aurora: [0, (g) => {
    fill(g, '#28346b');
    [['#59c3c3', 60, 34], ['#7ccf8a', 92, 26], ['#b388eb', 34, 22]].forEach(([c, y, h]) => {
      const pts = [];
      for (let x = 0; x <= N; x += 8) pts.push([x, y + Math.sin((x / N) * Math.PI * 2.4) * 22]);
      poly(g, c, [...pts, ...pts.slice().reverse().map(([x, v]) => [x, v + h])]);
    });
    mountain(g, 80, 220, 90, 84, '#5b6fae');
    mountain(g, 190, 220, 90, 64, '#7285c2');
    fill(g, '#e9f3fb', 0, 212, N, 44);
  }],
  mountainpicture: [0, (g) => {
    fill(g, '#ffd59a');
    disc(g, '#fff3c4', 190, 70, 30);
    mountain(g, 90, 200, 110, 150, '#5f86bd');
    mountain(g, 200, 200, 90, 100, '#7f9fcf');
    fill(g, '#f7fbff', 0, 196, N, 60);
    tree(g, 40, 230, 80, PINE);
    tree(g, 214, 236, 92, PINE);
  }],
  deerpicture: [0, (g) => {
    fill(g, '#cfe6d8');
    disc(g, '#a86f3d', 128, 150, 44, 58);
    disc(g, '#ecd3a8', 128, 184, 28, 22);
    disc(g, '#d8402f', 128, 176, 12);
    [[106, 136], [150, 136]].forEach(([x, y]) => disc(g, '#2b2b2f', x, y, 6));
    sides.forEach((s) => {
      poly(g, '#7a5230', [[128 + s * 22, 104], [128 + s * 60, 30], [128 + s * 70, 34], [128 + s * 34, 106]]);
      poly(g, '#7a5230', [[128 + s * 44, 66], [128 + s * 92, 56], [128 + s * 92, 66], [128 + s * 42, 78]]);
      disc(g, '#a86f3d', 128 + s * 56, 112, 20, 10, s * -0.4);
    });
  }],
  wreath: [0, (g) => {
    fill(g, '#fff3dc');
    for (let k = 0; k < 16; k++) disc(g, k % 2 ? '#3d9270' : '#2f7d5e', 128 + Math.cos(k * 0.3927) * 76, 128 + Math.sin(k * 0.3927) * 76, 30);
    for (let k = 0; k < 6; k++) disc(g, '#e4573d', 128 + Math.cos(k * 1.047 + 0.3) * 78, 128 + Math.sin(k * 1.047 + 0.3) * 78, 11);
    poly(g, '#e4573d', [[128, 200], [78, 176], [78, 226]]);
    poly(g, '#e4573d', [[128, 200], [178, 176], [178, 226]]);
    disc(g, '#b8321f', 128, 200, 14);
  }],
  nutpicture: [0, (g) => {
    fill(g, '#ffd98a');
    fill(g, '#2b2b2f', 88, 26, 80, 66);
    fill(g, '#ffd23f', 88, 82, 80, 12);
    fill(g, '#f3d3b0', 92, 94, 72, 56);
    disc(g, '#2b2b2f', 112, 114, 7);
    disc(g, '#2b2b2f', 144, 114, 7);
    fill(g, '#ffffff', 100, 130, 56, 44);
    fill(g, '#e4573d', 70, 172, 116, 84);
    [190, 216, 242].forEach((y) => disc(g, '#ffd23f', 128, y, 8));
  }],
  cookiepicture: [0, (g) => {
    fill(g, '#59c3c3');
    disc(g, '#c98a4b', 128, 128, 100);
    [[96, 86, '#e4573d'], [164, 92, '#5a3420'], [120, 140, '#5a3420'], [178, 150, '#ffd23f'], [82, 160, '#5bb450'], [138, 190, '#e4573d'], [126, 60, '#6db3e8']].forEach(([x, y, c]) => disc(g, c, x, y, 15));
  }],
  icecream: [0, (g) => {
    fill(g, '#b9e6df');
    poly(g, '#d9984f', [[74, 130], [182, 130], [128, 246]]);
    disc(g, '#ff9fb8', 92, 112, 42);
    disc(g, '#fff6e0', 164, 112, 42);
    disc(g, '#7a4a2e', 128, 72, 44);
    disc(g, '#e4573d', 128, 26, 14);
  }],
  gingerman: [0, (g) => {
    fill(g, '#e2493f');
    disc(g, '#c98a4b', 128, 74, 44);
    fill(g, '#c98a4b', 94, 108, 68, 82);
    fill(g, '#c98a4b', 48, 116, 160, 32);
    sides.forEach((s) => (disc(g, '#c98a4b', 128 + s * 80, 132, 18), fill(g, '#c98a4b', 128 + s * 20 - 15, 180, 30, 46), disc(g, '#c98a4b', 128 + s * 22, 226, 19), disc(g, '#ffffff', 128 + s * 16, 66, 7)));
    fill(g, '#ffffff', 108, 90, 40, 7);
    [126, 150, 174].forEach((y, i) => disc(g, ['#ffd23f', '#ffffff', '#5bb450'][i], 128, y, 8));
  }],
});
