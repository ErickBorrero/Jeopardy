// The carnival: it's early in the evening, and the lights just went on. There's a big top with a ring, a carousel you can stand
// on, booths along the midway, and a funhouse where nothing is straight. Floor plan (28 x 20 meters):
//
//   big top            | carousel     | funhouse
//   dressing room | midway                 | arcade
//   circus train    | food tent | ticket gate | fortune teller
import { building } from './building.js';
import { outdoors } from './outdoors.js';
import { N, addPatterns, bud, checks, dice, disc, fill, poly, star, word, wrap } from './textures.js';
import * as T from './things.js';

const H = 3.2;
const paper = (tex, color = '#ffffff') => ({ tex, color, world: true });
const picture = (tex) => ({ tex, color: '#ffffff', fit: true });
const glow = (color) => ({ tex: 'plain', color, glow: true });
const unseen = { solid: false };
const sides = [-1, 1];
const RED = '#d8343f';
const GOLD = '#ffc93c';
const TEAL = '#2fa8a0';
const NAVY = '#2b2f5e';
const PINK = '#ff8fb3';
const PURPLE = '#6b4fa3';
const ORANGE = '#f58a3c';
const CREAM = '#fff3dc';
const BLUE = '#3f7fc4';
const INK = '#2b2b2f';
const WOOD = { tex: 'wood', color: '#b9814f' };
const DARK = { tex: 'wood', color: '#7b4a2d' };
const LEAVES = { tex: 'bush', color: '#ffffff' };
const COLORS = [RED, GOLD, TEAL, PINK, BLUE, ORANGE, PURPLE];
const GLOWS = ['#fff2a8', '#ffb3d1', '#a8e6ff', '#ffd1a0'].map(glow);

const ROOMS = [
  { id: 'bigtop', name: 'Big top', x0: 0, x1: 11, z0: 0, z1: 9, wall: paper('bigtopwall'), front: paper('redtent'), floor: paper('sawdust'), ceiling: paper('tentroof'), trim: GOLD },
  { id: 'carousel', name: 'Carousel', x0: 11, x1: 19.5, z0: 0, z1: 9, open: true, wall: paper('fairground'), floor: paper('fairfloor') },
  { id: 'funhouse', name: 'Funhouse', x0: 19.5, x1: 28, z0: 0, z1: 9, wall: paper('swirls'), front: paper('funfront'), floor: paper('crazyfloor'), ceiling: paper('swirls', '#d9c8f0'), trim: TEAL },
  { id: 'dressing', name: 'Clowns’ dressing room', x0: 0, x1: 5.5, z0: 9, z1: 14, wall: paper('bigdots'), front: paper('redtent'), floor: { tex: 'boards', color: '#c98f5a', world: true }, trim: RED },
  { id: 'midway', name: 'Midway', x0: 5.5, x1: 21.5, z0: 9, z1: 14, open: true, wall: paper('fairground'), floor: paper('fairfloor') },
  { id: 'arcade', name: 'Arcade', x0: 21.5, x1: 28, z0: 9, z1: 14, wall: paper('arcadewall'), front: paper('arcadefront'), floor: paper('neoncarpet'), ceiling: '#2b2f5e', trim: PINK },
  { id: 'train', name: 'Circus train', x0: 0, x1: 8.5, z0: 14, z1: 20, open: true, wall: paper('fairground'), floor: paper('fairgrass') },
  { id: 'food', name: 'Food tent', x0: 8.5, x1: 14.5, z0: 14, z1: 20, wall: paper('snackwall'), front: paper('bluetent'), floor: paper('lemonchecks'), ceiling: paper('tentroof', '#fff0c9'), trim: '#ffffff' },
  { id: 'gate', name: 'Ticket gate', x0: 14.5, x1: 21.5, z0: 14, z1: 20, open: true, busy: true, wall: paper('fairground'), floor: paper('fairfloor') },
  { id: 'fortune', name: 'Fortune teller’s tent', x0: 21.5, x1: 28, z0: 14, z1: 20, wall: paper('moons'), front: paper('purpletent'), floor: paper('starcarpet'), ceiling: '#3a2a66', trim: GOLD },
];
const PLANKS = { high: 1.9, look: paper('fairplanks') };
const LINKS = [
  ['bigtop', 'carousel', [[3.4, 5.6, 2.5]]],
  ['bigtop', 'dressing', [[2.6, 4.2]]],
  ['bigtop', 'midway', [[6.1, 7.9, 2.3]]],
  ['carousel', 'funhouse', [[3.4, 5.2, 2.2]]], // right through the clown's mouth
  ['carousel', 'midway', [[12.6, 17.9]], PLANKS],
  ['funhouse', 'midway', [[20, 21.2]]],
  ['funhouse', 'arcade', [[24.2, 25.6]]],
  ['dressing', 'midway', [[10.8, 12.2]]],
  ['dressing', 'train', [[2.2, 3.6]]],
  ['midway', 'arcade', [[10.8, 12.2]]],
  ['midway', 'train', [[6.2, 7.8]], PLANKS],
  ['midway', 'food', [[10.6, 12.4, 2.3]]],
  ['midway', 'gate', [[15.6, 20]], PLANKS],
  ['train', 'food', [[16.2, 17.6]]],
  ['food', 'gate', [[16.2, 17.6]]],
  ['gate', 'fortune', [[15.6, 17]]],
  ['arcade', 'fortune', [[23.4, 24.8]]],
];

// ---------------------------------------------------------------- what's loose

const topiary = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.28, CREAM, { r2: 0.25 });
  f.cyl(0, 0.26, 0, 0.035, 0.9, '#8a5a33', { ...unseen, sides: 8 });
  [[0.52, 0.27], [0.93, 0.21], [1.24, 0.14]].forEach(([y, r]) => f.ball(0, y, 0, r, LEAVES, unseen));
};
const flowerTub = (f) => {
  f.cyl(0, 0, 0, 0.3, 0.32, { tex: 'fairplanks', fit: [3, 1] }, { r2: 0.35 });
  f.ball(0, 0.36, 0, 0.32, LEAVES, { ...unseen, squash: 0.6 });
  [[0, 0.58, 0], [0.2, 0.5, 0.12], [-0.2, 0.5, 0.1], [0.05, 0.47, 0.26], [-0.1, 0.49, -0.22], [0.2, 0.47, -0.16], [-0.27, 0.42, -0.08]].forEach(([x, y, z], i) => {
    f.ball(x, y, z, 0.08, [RED, PINK, GOLD][i % 3], { ...unseen, squash: 0.7 });
    f.ball(x, y + 0.045, z, 0.03, i % 3 === 2 ? ORANGE : GOLD, unseen);
  });
};
const beanbag = (f) => {
  f.ball(0, 0.22, 0, 0.36, TEAL, { squash: 0.62 });
  f.ball(0, 0.42, -0.14, 0.24, TEAL, { squash: 0.85 });
};
const popcorn = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.55, { tex: 'popcornbox', fit: [4, 1] }, { r2: 0.28, sides: 4 });
  [[0, 0.6, 0, 0.14], [0.16, 0.57, 0.1, 0.1], [-0.15, 0.58, 0.12, 0.11], [0.14, 0.58, -0.14, 0.11], [-0.15, 0.57, -0.13, 0.1], [0.02, 0.7, 0.06, 0.1], [-0.09, 0.67, -0.05, 0.09]].forEach(([x, y, z, r], i) => f.ball(x, y, z, r, i % 3 ? '#fff6d6' : '#ffe08a', unseen));
  f.bump(0, 0.55, 0, 0.5, 0.18, 0.5);
};
const cottonCandy = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.06, GOLD);
  f.cyl(0, 0.05, 0, 0.05, 0.6, CREAM, { r2: 0.13 });
  [[0, 0.82, 0, 0.27], [0.12, 0.72, 0.08, 0.2], [-0.13, 0.74, -0.05, 0.2], [0.03, 1.02, 0.02, 0.2], [-0.05, 0.9, 0.12, 0.2]].forEach(([x, y, z, r], i) => f.ball(x, y, z, r, i % 2 ? '#ffb3d1' : PINK, i ? unseen : {}));
};
const candyApple = (f) => {
  f.ball(0, 0.32, 0, 0.32, RED);
  f.cyl(0, 0.6, 0, 0.04, 0.4, '#e2c08f', { sides: 10 });
  f.cyl(0, 0.0, 0, 0.27, 0.12, '#a8202c', { ...unseen, r2: 0.3 });
  f.ball(0.13, 0.48, 0.2, 0.06, '#ff9aa0', { ...unseen, squash: 1.3 });
};
const iceCream = (f) => {
  f.cyl(0, 0, 0, 0.24, 0.16, BLUE, { r2: 0.2 });
  f.cyl(0, 0.1, 0, 0.09, 0.52, { tex: 'waffle', color: '#ffffff', fit: [3, 1] }, { r2: 0.22 });
  [[0, 0.7, 0, 0.23, PINK], [0, 0.95, 0, 0.2, CREAM], [0, 1.17, 0, 0.15, '#8a5236']].forEach(([x, y, z, r, c]) => f.ball(x, y, z, r, c));
  f.ball(0, 1.34, 0, 0.06, RED, unseen);
};
const hotDog = (f) => {
  sides.forEach((a) => {
    f.log(0, 0.16, a * 0.12, 0.16, 0.66, 'x', '#e0a45c');
    sides.forEach((c) => f.ball(c * 0.33, 0.16, a * 0.12, 0.16, '#e0a45c', unseen));
  });
  f.log(0, 0.29, 0, 0.11, 0.84, 'x', '#b5452f', unseen);
  sides.forEach((c) => f.ball(c * 0.42, 0.29, 0, 0.11, '#b5452f', unseen));
  for (let i = 0; i < 8; i++) f.box(-0.32 + i * 0.09, 0.385, 0, 0.11, 0.035, 0.035, GOLD, { ...unseen, tilt: [1, i % 2 ? 0.8 : -0.8] });
  f.bump(0, 0.3, 0, 0.9, 0.1, 0.2);
};
const soda = (f) => {
  f.cyl(0, 0, 0, 0.17, 0.56, { tex: 'candystripes', color: '#ffffff', fit: [2, 1] }, { r2: 0.23 });
  f.cyl(0, 0.56, 0, 0.25, 0.05, '#ffffff');
  f.cyl(0.08, 0.6, 0, 0.022, 0.32, RED, { ...unseen, tilt: [2, -0.2], sides: 8 });
};
const pie = (f) => {
  f.cyl(0, 0, 0, 0.34, 0.05, '#dfe6ec', { r2: 0.38 });
  f.cyl(0, 0.05, 0, 0.3, 0.13, '#d99a55', { r2: 0.35 });
  f.ball(0, 0.18, 0, 0.31, '#fffaf0', { squash: 0.5 });
  [0, 1, 2, 3, 4, 5].forEach((k) => f.ball(Math.cos(k * 1.05) * 0.24, 0.22, Math.sin(k * 1.05) * 0.24, 0.08, '#ffffff', unseen));
  f.ball(0, 0.38, 0, 0.07, RED, unseen);
};
const octopus = (f) => {
  f.ball(0, 0.42, 0, 0.27, '#9a6fd0', { squash: 1.05 });
  for (let k = 0; k < 8; k++) f.ball(Math.cos(k * 0.785 + 0.39) * 0.24, 0.1, Math.sin(k * 0.785 + 0.39) * 0.24, 0.1, k % 2 ? '#9a6fd0' : '#b48be0', unseen);
  sides.forEach((a) => {
    f.ball(a * 0.1, 0.48, 0.22, 0.06, '#ffffff', unseen);
    f.ball(a * 0.1, 0.48, 0.265, 0.03, INK, unseen);
    f.ball(a * 0.17, 0.4, 0.2, 0.035, PINK, unseen);
  });
  f.bump(0, 0, 0, 0.5, 0.24, 0.5);
};
const fishBowl = (f) => {
  f.box(0, 0, 0, 0.42, 0.12, 0.42, DARK);
  f.ball(0, 0.4, 0, 0.29, { tex: 'fishbowl', fit: [2, 1] });
  f.cyl(0, 0.62, 0, 0.17, 0.07, '#d7f1fa', unseen);
};
const podium = (f) => {
  f.cyl(0, 0, 0, 0.42, 0.44, { tex: 'podium', fit: [3, 1] }, { r2: 0.35, cap: RED });
  f.cyl(0, 0.44, 0, 0.37, 0.04, GOLD);
  f.cyl(0, 0, 0, 0.44, 0.05, GOLD, unseen);
};
const pins = (f) => {
  f.cyl(0, 0, 0, 0.33, 0.05, NAVY);
  [[0, 0.16, RED], [-0.15, -0.1, GOLD], [0.15, -0.1, BLUE]].forEach(([x, z, c]) => {
    f.cyl(x, 0.05, z, 0.05, 0.32, CREAM, { r2: 0.1, sides: 14, solid: false });
    f.cyl(x, 0.16, z, 0.078, 0.1, c, { r2: 0.095, sides: 14, solid: false });
    f.ball(x, 0.4, z, 0.1, c, { ...unseen, squash: 0.9 });
    f.cyl(x, 0.46, z, 0.045, 0.2, CREAM, { ...unseen, r2: 0.03, sides: 10 });
    f.ball(x, 0.68, z, 0.045, c, unseen);
  });
  f.bump(0, 0.05, 0, 0.5, 0.64, 0.48);
};
const unicycle = (f) => {
  f.box(0, 0, 0, 0.36, 0.04, 0.42, NAVY);
  f.log(0, 0.31, 0, 0.27, 0.06, 'x', INK, { cap: picture('wheel') });
  sides.forEach((a) => {
    f.box(a * 0.06, 0.31, 0, 0.03, 0.46, 0.05, RED, unseen);
    f.box(a * 0.13, 0.28, a * 0.1, 0.12, 0.03, 0.08, INK, unseen);
  });
  f.cyl(0, 0.75, 0, 0.03, 0.2, '#c3ccd6');
  f.box(0, 0.94, 0, 0.15, 0.08, 0.34, GOLD);
};
const hoop = (f) => {
  f.cyl(0, 0, 0, 0.24, 0.06, RED);
  f.cyl(0, 0.05, 0, 0.035, 0.42, GOLD);
  for (let k = 0; k < 18; k++) f.ball(Math.sin(k * 0.349) * 0.35, 0.82 + Math.cos(k * 0.349) * 0.35, 0, 0.066, k % 2 ? GOLD : RED, unseen);
  f.bump(0, 0.44, 0, 0.76, 0.78, 0.12);
};
const cannonballs = (f) => {
  [[-0.17, 0.17, 0.1], [0.17, 0.17, 0.1], [0, 0.17, -0.19], [0, 0.44, 0]].forEach(([x, y, z]) => f.ball(x, y, z, 0.17, '#33363f', y > 0.3 ? {} : unseen));
  f.bump(0, 0, -0.02, 0.62, 0.3, 0.56);
  f.ball(-0.06, 0.52, 0.12, 0.03, '#8794a6', unseen);
};
const barbell = (f) => {
  f.log(0, 0.23, 0, 0.035, 0.8, 'x', '#c3ccd6');
  sides.forEach((a) => {
    f.ball(a * 0.29, 0.23, 0, 0.23, '#33363f');
    f.box(a * 0.29, 0.16, 0.2, 0.26, 0.14, 0.05, '#ffffff', { ...unseen, sides: { [f.front]: picture('heavy') } });
  });
};
const megaphone = (f) => {
  f.cyl(0, 0, 0, 0.3, 0.05, GOLD, { r2: 0.29 });
  f.cyl(0, 0.05, 0, 0.28, 0.5, RED, { r2: 0.1 });
  f.cyl(0, 0.22, 0, 0.225, 0.12, CREAM, { ...unseen, r2: 0.182 });
  f.cyl(0, 0.55, 0, 0.12, 0.05, GOLD);
  f.box(0, 0.2, 0.27, 0.05, 0.22, 0.05, INK, unseen);
};
const clownShoes = (f) => {
  sides.forEach((a) => {
    const c = a > 0 ? RED : BLUE;
    f.ball(a * 0.18, 0.13, 0.2, 0.17, c, { squash: 0.8, solid: false });
    f.box(a * 0.18, 0.02, -0.08, 0.22, 0.17, 0.44, c, unseen);
    f.box(a * 0.18, 0, 0, 0.26, 0.05, 0.62, GOLD, unseen);
    f.cyl(a * 0.18, 0.18, -0.2, 0.11, 0.17, c, unseen);
    f.cyl(a * 0.18, 0.35, -0.2, 0.12, 0.05, GOLD, { ...unseen, cap: { tex: 'plain', color: INK } });
    [0, 0.1].forEach((z) => f.box(a * 0.18, 0.18, z - 0.02, 0.18, 0.035, 0.035, '#ffffff', unseen));
  });
  f.bump(0, 0, 0.02, 0.62, 0.26, 0.68);
  f.bump(0, 0.26, -0.2, 0.6, 0.14, 0.24);
};
const jackInTheBox = (f) => {
  f.box(0, 0, 0, 0.5, 0.46, 0.5, { tex: 'jackbox', fit: true });
  f.box(0, 0.62, -0.28, 0.5, 0.46, 0.04, GOLD, { ...unseen, tilt: [0, -0.35] });
  [0, 1, 2, 3].forEach((i) => f.cyl(i % 2 ? 0.03 : -0.03, 0.46 + i * 0.075, 0, 0.11, 0.05, i % 2 ? CREAM : TEAL, unseen));
  f.ball(0, 0.9, 0, 0.16, '#ffe0c2');
  sides.forEach((a) => {
    f.ball(a * 0.16, 0.92, -0.02, 0.09, ORANGE, unseen);
    f.ball(a * 0.055, 0.95, 0.14, 0.025, INK, unseen);
  });
  f.ball(0, 0.89, 0.17, 0.045, RED, unseen);
  f.cyl(0, 1.02, 0, 0.12, 0.24, PURPLE, { ...unseen, r2: 0.01 });
  f.ball(0, 1.27, 0, 0.045, GOLD, unseen);
  f.bump(0, 0.46, 0, 0.26, 0.3, 0.26);
};
const balloons = (f) => {
  f.box(0, 0, 0, 0.3, 0.2, 0.3, { tex: 'jackbox', fit: true });
  [[0, 1.5, 0, RED], [0.2, 1.28, 0.08, GOLD], [-0.2, 1.3, 0.05, BLUE], [0.05, 1.22, -0.2, PINK], [-0.04, 1.14, 0.22, TEAL]].forEach(([x, y, z, c]) => {
    f.ball(x, y, z, 0.17, c, { squash: 1.15, solid: y > 1.4 });
    f.cyl(x * 0.55, 0.2, z * 0.55, 0.008, y - 0.38, '#ffffff', { ...unseen, sides: 5 });
  });
  f.bump(0, 1.0, 0, 0.62, 0.42, 0.62);
};
const wig = (f) => {
  f.cyl(0, 0, 0, 0.19, 0.05, DARK);
  f.cyl(0, 0.05, 0, 0.05, 0.4, DARK);
  f.ball(0, 0.58, 0, 0.17, '#ffe0c2', { squash: 1.15 });
  [[0, 0.79, 0, 0.14], [0.13, 0.74, 0, 0.13], [-0.13, 0.74, 0, 0.13], [0.2, 0.6, -0.02, 0.13], [-0.2, 0.6, -0.02, 0.13], [0, 0.7, -0.13, 0.15], [0.1, 0.56, -0.13, 0.13], [-0.1, 0.56, -0.13, 0.13]].forEach(([x, y, z, r], i) => f.ball(x, y, z, r, COLORS[i % 6], unseen));
  f.bump(0, 0.46, -0.04, 0.5, 0.44, 0.36);
};
const horn = (f) => {
  f.ball(0, 0.17, 0, 0.17, INK);
  f.cyl(0, 0.3, 0, 0.05, 0.32, GOLD);
  f.ball(0, 0.47, 0, 0.075, GOLD, unseen);
  f.cyl(0, 0.6, 0, 0.06, 0.26, GOLD, { r2: 0.22, cap: { tex: 'plain', color: '#a87f1c' } });
};
const seal = (f) => {
  f.ball(0, 0.24, -0.12, 0.24, '#5d7a9c', { squash: 0.92 });
  f.ball(0, 0.42, 0.02, 0.17, '#5d7a9c', { ...unseen, squash: 1.2 });
  f.ball(0, 0.62, 0.1, 0.14, '#5d7a9c');
  f.ball(0, 0.6, 0.21, 0.075, '#a9bfd6', unseen);
  f.ball(0, 0.63, 0.28, 0.03, INK, unseen);
  sides.forEach((a) => {
    f.ball(a * 0.07, 0.68, 0.2, 0.022, INK, unseen);
    f.ball(a * 0.23, 0.07, 0.1, 0.13, '#4b6585', { ...unseen, squash: 0.35 });
    f.ball(a * 0.09, 0.08, -0.4, 0.1, '#4b6585', { ...unseen, squash: 0.4 });
  });
  f.ball(0, 0.88, 0.14, 0.15, { tex: 'beach', fit: true });
};
const poodle = (f) => {
  f.ball(0, 0.44, -0.04, 0.18, PINK);
  f.ball(0, 0.52, 0.12, 0.15, '#ffb3d1', unseen);
  f.cyl(0, 0.52, 0.16, 0.06, 0.2, PINK, unseen);
  f.ball(0, 0.76, 0.2, 0.12, PINK);
  f.ball(0, 0.88, 0.17, 0.12, '#ffb3d1');
  f.ball(0, 0.73, 0.32, 0.06, PINK, unseen);
  f.ball(0, 0.755, 0.375, 0.025, INK, unseen);
  sides.forEach((a) => {
    f.ball(a * 0.13, 0.72, 0.17, 0.08, '#ffb3d1', { ...unseen, squash: 1.4 });
    f.ball(a * 0.05, 0.79, 0.3, 0.02, INK, unseen);
    [-0.14, 0.1].forEach((z) => {
      f.cyl(a * 0.1, 0.05, z, 0.035, 0.3, PINK, { ...unseen, sides: 8 });
      f.ball(a * 0.1, 0.08, z, 0.08, '#ffb3d1', { ...unseen, squash: 0.9 });
    });
  });
  f.cyl(0, 0.5, -0.24, 0.025, 0.2, PINK, { ...unseen, tilt: [0, -0.5], sides: 8 });
  f.ball(0, 0.72, -0.31, 0.09, '#ffb3d1', unseen);
  f.bump(0, 0, -0.02, 0.3, 0.3, 0.36);
};
const elephant = (f) => {
  const skin = '#8fa3bd';
  f.ball(0, 0.5, -0.08, 0.27, skin);
  sides.forEach((a) => [-0.22, 0.08].forEach((z) => f.cyl(a * 0.14, 0, z, 0.085, 0.36, skin, { solid: false, sides: 12 })));
  f.ball(0, 0.68, 0.24, 0.2, skin);
  sides.forEach((a) => {
    f.log(a * 0.22, 0.72, 0.18, 0.17, 0.05, 'z', skin, { ...unseen, cap: { tex: 'plain', color: '#f3b8c6' } });
    f.ball(a * 0.08, 0.76, 0.4, 0.024, INK, unseen);
    f.cyl(a * 0.09, 0.5, 0.4, 0.02, 0.12, '#ffffff', { ...unseen, sides: 8 });
  });
  [[0.6, 0.43, 0.075], [0.5, 0.47, 0.065], [0.4, 0.48, 0.06], [0.31, 0.5, 0.055], [0.26, 0.57, 0.05]].forEach(([y, z, r]) => f.ball(0, y, z, r, skin, unseen));
  f.box(0, 0.7, -0.08, 0.36, 0.08, 0.36, RED, unseen);
  f.box(0, 0.68, -0.08, 0.4, 0.05, 0.4, GOLD, unseen);
  f.cyl(0, 0.86, 0.2, 0.08, 0.14, GOLD, { ...unseen, r2: 0.01 });
  f.bump(0, 0, -0.08, 0.44, 0.3, 0.5);
};
const monkey = (f) => {
  f.ball(0, 0.24, 0, 0.19, RED, { squash: 1.1 });
  f.ball(0, 0.56, 0.02, 0.16, '#8a5a36');
  f.ball(0, 0.52, 0.12, 0.1, '#e8b98a', { ...unseen, squash: 0.8 });
  f.ball(0, 0.6, 0.13, 0.085, '#e8b98a', unseen);
  f.cyl(0, 0.68, 0.02, 0.1, 0.14, TEAL, { ...unseen, r2: 0.08 });
  f.ball(0, 0.83, 0.02, 0.025, GOLD, unseen);
  sides.forEach((a) => {
    f.log(a * 0.17, 0.57, 0.02, 0.06, 0.05, 'z', '#8a5a36', { ...unseen, cap: { tex: 'plain', color: '#e8b98a' } });
    f.ball(a * 0.045, 0.62, 0.2, 0.02, INK, unseen);
    f.ball(a * 0.19, 0.34, 0.1, 0.06, '#8a5a36', unseen);
    f.log(a * 0.14, 0.34, 0.24, 0.13, 0.025, 'x', GOLD, unseen);
    f.ball(a * 0.12, 0.05, 0.14, 0.08, '#8a5a36', { ...unseen, squash: 0.7 });
  });
};
const peanuts = (f) => {
  T.sack('#d9b27a', RED)(f);
  [[0.26, 0.06, 0.2, 0.3], [-0.24, 0.06, 0.22, 1.2], [0.02, 0.06, 0.3, 2]].forEach(([x, y, z]) => sides.forEach((a) => f.ball(x + a * 0.045, y, z, 0.05, '#e0a45c', unseen)));
};
const ticketRolls = (f) => {
  [[0, 0, RED, 0.3], [0.03, 0.2, BLUE, 0.27]].forEach(([x, y, c, r]) => {
    f.cyl(x, y, 0, r, 0.19, c, { cap: picture('ticketroll') });
    f.cyl(x, y + 0.055, 0, r + 0.003, 0.08, CREAM, unseen);
  });
  f.box(0.24, 0.04, 0.33, 0.36, 0.12, 0.02, RED, { ...unseen, sides: { [f.front]: picture('ticket') }, tilt: [1, -0.3] });
};
const arrow = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.06, NAVY);
  f.cyl(0, 0.06, 0, 0.035, 0.75, NAVY);
  f.box(0, 0.78, 0, 0.62, 0.42, 0.08, GOLD, { sides: { [f.front]: picture('arrowsign'), [f.back]: picture('arrowsign') } });
  sides.forEach((a) => [0, 1, 2, 3].forEach((i) => f.ball(-0.24 + i * 0.16, a > 0 ? 1.2 : 0.78, 0, 0.035, glow('#fff2a8'), unseen)));
};
const pinwheel = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.06, TEAL);
  f.cyl(0, 0.06, 0, 0.03, 1.0, '#ffffff');
  for (let k = 0; k < 6; k++) f.box(Math.cos(k * 1.047 + 0.3) * 0.19, 0.98 + Math.sin(k * 1.047 + 0.3) * 0.19, 0.05, 0.3, 0.17, 0.03, COLORS[k], { ...unseen, tilt: [2, k * 1.047 + 0.75] });
  f.ball(0, 1.065, 0.09, 0.05, '#ffffff', unseen);
  f.bump(0, 0.78, 0.04, 0.6, 0.6, 0.12);
};
const popcornCart = (f) => {
  f.box(0, 0.2, 0, 0.62, 0.36, 0.42, RED, { sides: { [f.front]: picture('popsign'), [f.back]: picture('popsign') } });
  f.box(0, 0.56, 0, 0.56, 0.4, 0.36, { tex: 'poppile', fit: true });
  sides.forEach((a) => sides.forEach((c) => f.box(a * 0.28, 0.56, c * 0.18, 0.035, 0.42, 0.035, GOLD, unseen)));
  f.roof(0, 0.98, 0, 0.72, 0.18, 0.52, 'x', { tex: 'redawning', color: '#ffffff', fit: [2, 1] });
  sides.forEach((a) => f.log(a * 0.33, 0.17, 0, 0.17, 0.04, 'x', GOLD, { ...unseen, cap: picture('wheel') }));
  f.bump(0, 0, 0, 0.6, 0.22, 0.34);
};
const funnyMirror = (f) => {
  f.box(0, 0, 0, 0.6, 0.1, 0.34, PURPLE);
  f.box(0, 0.1, 0, 0.6, 1.3, 0.09, GOLD, { sides: { [f.front]: picture('mirror1'), [f.back]: { tex: 'plain', color: PURPLE } } });
  f.ball(0, 1.42, 0, 0.09, RED, unseen);
};
const crystalBall = (f) => {
  f.cyl(0, 0, 0, 0.36, 0.5, { tex: 'starcloth', fit: [3, 1] }, { r2: 0.28 });
  f.cyl(0, 0.5, 0, 0.14, 0.07, GOLD, { r2: 0.1 });
  f.ball(0, 0.72, 0, 0.18, glow('#a8e6ff'));
  f.ball(0.06, 0.79, 0.12, 0.04, glow('#ffffff'), unseen);
};
const rabbitHat = (f) => {
  f.cyl(0, 0, 0, 0.23, 0.42, INK, { r2: 0.28 });
  f.cyl(0, 0.32, 0, 0.275, 0.07, RED, { ...unseen, r2: 0.285 });
  f.cyl(0, 0.42, 0, 0.4, 0.045, INK);
  f.ball(0, 0.56, 0, 0.15, '#ffffff');
  sides.forEach((a) => {
    f.ball(a * 0.07, 0.8, -0.02, 0.05, '#ffffff', { ...unseen, squash: 3.2 });
    f.ball(a * 0.07, 0.79, 0.015, 0.03, PINK, { ...unseen, squash: 3.6 });
    f.ball(a * 0.055, 0.6, 0.13, 0.02, INK, unseen);
    f.ball(a * 0.16, 0.47, 0.17, 0.06, '#ffffff', { ...unseen, squash: 0.7 });
  });
  f.ball(0, 0.555, 0.15, 0.025, PINK, unseen);
  f.bump(0, 0.68, -0.02, 0.24, 0.26, 0.1);
};
const potion = (f) => {
  f.ball(0, 0.24, 0, 0.25, '#57c785', { squash: 0.95 });
  f.cyl(0, 0.44, 0, 0.08, 0.2, '#8fe0b0');
  f.cyl(0, 0.63, 0, 0.09, 0.08, '#a8703e');
  f.cyl(0, 0.42, 0, 0.1, 0.05, GOLD, unseen);
  [[0.1, 0.32, 0.2, 0.035], [-0.09, 0.2, 0.22, 0.045], [0.02, 0.38, 0.2, 0.025]].forEach(([x, y, z, r]) => f.ball(x, y, z, r, '#c9f7da', unseen));
};
const candle = (f) => {
  f.cyl(0, 0, 0, 0.24, 0.05, GOLD, { r2: 0.27 });
  f.cyl(0, 0.05, 0, 0.13, 0.62, CREAM);
  [0.4, 1.9, 3.3, 4.8].forEach((a, i) => f.ball(Math.cos(a) * 0.12, 0.6 - i * 0.05, Math.sin(a) * 0.12, 0.045, '#ffffff', { ...unseen, squash: 1.8 }));
  f.ball(0, 0.78, 0, 0.065, glow('#ffb63d'), { ...unseen, squash: 1.7 });
  f.ball(0, 0.75, 0.03, 0.035, glow('#fff2a8'), { ...unseen, squash: 1.6 });
};

// Everything loose at the fair. (What it all means: see the list in house.js.)
export const THINGS = {
  'plant': { name: 'plant', make: T.plant(RED, 0.9), more: [0, 1], at: 'wall' },
  'plant-topiary': { name: 'round little tree', make: topiary, more: [0, 1], at: 'wall' },
  'plant-tub': { name: 'tub of flowers', make: flowerTub, more: [0, 1], at: 'wall' },
  'seat': { name: 'stool', make: T.stool(RED), more: [0, 1], at: 'open' },
  'seat-chair': { name: 'chair', make: T.chair(BLUE), more: [0, 1], at: 'open' },
  'seat-bean': { name: 'beanbag', make: beanbag, more: [0, 1], at: 'open' },
  'seat-cushions': { name: 'pile of cushions', make: T.cushions, more: [0, 1], at: 'wall' },
  'sweet-popcorn': { name: 'giant popcorn', make: popcorn, more: [0, 1], at: 'top' },
  'sweet-cotton': { name: 'cotton candy', make: cottonCandy, more: [0, 1], at: 'open' },
  'sweet-apple': { name: 'candy apple', make: candyApple, more: [0, 1], at: 'top' },
  'sweet-cone': { name: 'ice cream cone', make: iceCream, more: [0, 1], at: 'open' },
  'sweet-hotdog': { name: 'giant hot dog', make: hotDog, more: [0, 1], at: 'top' },
  'sweet-soda': { name: 'giant soda', make: soda, more: [0, 1], at: 'top' },
  'sweet-pie': { name: 'cream pie', make: pie, more: [0, 1], at: 'top' },
  'prize-bear': { name: 'teddy bear', make: T.teddy('#b48be0', '#efe0ff'), more: [0, 1], at: 'open' },
  'prize-duck': { name: 'giant rubber duck', make: T.duck, more: [0, 1], at: 'open' },
  'prize-octopus': { name: 'toy octopus', make: octopus, more: [0, 1], at: 'open' },
  'prize-fish': { name: 'goldfish in a bowl', make: fishBowl, more: [0, 1], at: 'top' },
  'prize-ball': { name: 'beach ball', make: T.roundBall(0.3, { tex: 'beach', fit: true }), more: [0, 1], at: 'open' },
  'show-podium': { name: 'elephant’s stool', make: podium, more: [0, 1], at: 'open' },
  'show-drum': { name: 'drum', make: T.drum(RED), more: [0, 1], at: 'open' },
  'show-pins': { name: 'set of juggling pins', make: pins, more: [0, 1], at: 'open' },
  'show-unicycle': { name: 'unicycle', make: unicycle, more: [0, 1], at: 'wall' },
  'show-hoop': { name: 'hoop to jump through', make: hoop, more: [0, 1], at: 'open' },
  'show-cannonballs': { name: 'pile of cannonballs', make: cannonballs, more: [0, 1], at: 'open' },
  'show-barbell': { name: 'strongman’s barbell', make: barbell, more: [0, 1], at: 'open' },
  'show-light': { name: 'searchlight', make: T.searchlight(GOLD), more: [0, 1], at: 'open' },
  'show-megaphone': { name: 'megaphone', make: megaphone, more: [0, 1], at: 'top' },
  'clown-shoes': { name: 'pair of clown shoes', make: clownShoes, more: [0, 1], at: 'open' },
  'clown-hat': { name: 'giant party hat', make: T.partyHat(TEAL), more: [0, 1], at: 'top' },
  'clown-box': { name: 'jack-in-the-box', make: jackInTheBox, more: [0, 1], at: 'open' },
  'clown-balloons': { name: 'bunch of balloons', make: balloons, more: [0, 1], at: 'open' },
  'clown-wig': { name: 'clown’s wig', make: wig, more: [0, 1], at: 'top' },
  'clown-horn': { name: 'giant horn', make: horn, more: [0, 1], at: 'top' },
  'animal-seal': { name: 'seal with a ball', make: seal, more: [0, 1], at: 'open' },
  'animal-poodle': { name: 'pink poodle', make: poodle, more: [0, 1], at: 'open' },
  'animal-elephant': { name: 'little elephant', make: elephant, more: [0, 1], at: 'open' },
  'animal-monkey': { name: 'monkey with cymbals', make: monkey, more: [0, 1], at: 'open' },
  'pack-hay': { name: 'bale of hay', make: T.hayBale, more: [0, 2], at: 'wall' },
  'pack-trunk': { name: 'suitcase', make: T.suitcase(PURPLE, GOLD), more: [0, 1], at: 'wall' },
  'pack-barrel': { name: 'barrel', make: T.barrel(WOOD, '#c99a2e'), more: [0, 1], at: 'wall' },
  'pack-peanuts': { name: 'sack of peanuts', make: peanuts, more: [0, 1], at: 'wall' },
  'pack-crate': { name: 'wooden crate', make: T.woodenBox(0.62, 0.56), more: [0, 2], at: 'wall' },
  'stand-gum': { name: 'gumball machine', make: T.gumballs(RED), more: [0, 1], at: 'wall' },
  'stand-tickets': { name: 'pile of ticket rolls', make: ticketRolls, more: [0, 1], at: 'top' },
  'stand-arrow': { name: 'arrow with lights', make: arrow, more: [0, 1], at: 'open' },
  'stand-pinwheel': { name: 'giant pinwheel', make: pinwheel, more: [0, 1], at: 'open' },
  'stand-popcorn': { name: 'popcorn cart', make: popcornCart, more: [0, 1], at: 'wall' },
  'stand-mirror': { name: 'funny mirror', make: funnyMirror, more: [0, 1], at: 'wall' },
  'stand-trash': { name: 'trash can', make: T.trashCan(TEAL, '#1f7a74'), more: [0, 2], at: 'wall' },
  'magic-ball': { name: 'crystal ball', make: crystalBall, more: [0, 1], at: 'open' },
  'magic-hat': { name: 'hat with a rabbit in it', make: rabbitHat, more: [0, 1], at: 'top' },
  'magic-potion': { name: 'magic potion', make: potion, more: [0, 1], at: 'top' },
  'magic-candle': { name: 'giant candle', make: candle, more: [0, 1], at: 'top' },
  'magic-lantern': { name: 'lantern', make: T.lantern(PURPLE), more: [0, 1], at: 'top' },
  'cone': { name: 'traffic cone', make: T.trafficCone, more: [2, 3], at: 'open' },
};

export default function carnival() {
  const b = building(ROOMS, LINKS, { height: H, out: '#c23a45' });
  const { box, cyl, log, ball, bumpRound, facing, angled, hang, rug, line, wall } = b;
  const { lamppost, lights, flat, stall } = outdoors(b);
  const loose = b.loose(THINGS);

  // ---- the big top: a ring with a curb around it, a grandstand, and a corner for the band
  const [rx, rz] = [6.3, 4.5];
  for (let i = 0; i < 20; i++) {
    if ([19, 0, 4, 5].includes(i)) continue; // the ways in
    const a = ((i + 0.5) / 20) * Math.PI * 2;
    angled(rx + Math.sin(a) * 2.35, rz + Math.cos(a) * 2.35, a).box(0, 0, 0, 0.78, 0.22, 0.3, i % 2 ? RED : BLUE, { sides: { 2: GOLD } });
  }
  cyl(rx, 0, rz, 2.2, 0.012, '#f0cd92', { solid: false, sides: 28, cap: picture('ringstar') });
  [0.3, 0.6, 0.9].forEach((h, i) => box(1.27 - i * 0.475, 0, 4.5, 0.475, h, 7.2, [BLUE, RED, NAVY][i], { sides: { 0: { tex: 'bunting', fit: [8, 1], color: '#ffffff' }, 2: [BLUE, RED, NAVY][i] } }));
  [[3.3, 1.5], [9.3, 1.5], [3.3, 7.5], [9.3, 7.5]].forEach(([x, z]) => cyl(x, 0, z, 0.09, H, { tex: 'redcane', color: '#ffffff', fit: [1, 3] }));
  hang(6.3, 0, 0, 0.02, 3.6, 2.9, 'stagecurtain', GOLD);
  hang(3.0, 0, 0, 0.9, 1.1, 1.5, 'lionposter', GOLD);
  hang(9.9, 9, 2, 0.95, 1.1, 1.5, 'clownposter', GOLD);
  hang(5.2, 9, 2, 0.95, 1.1, 1.5, 'acrobatposter', GOLD);
  box(10.2, 0, 1.0, 1.4, 0.4, 1.84, RED, { sides: { 1: { tex: 'podium', fit: [3, 1] }, 4: { tex: 'podium', fit: [2, 1] }, 2: WOOD } });
  [5.6, 7.0].forEach((x) => cyl(x, 2.3, 4.5, 0.012, H - 2.3, CREAM, { ...unseen, sides: 5 }));
  log(6.3, 2.3, 4.5, 0.03, 1.6, 'x', GOLD, unseen);
  // The cannon for the flying clown
  const cannon = facing(10.05, 7.75, 2);
  cannon.box(0, 0.12, -0.05, 0.5, 0.4, 1.1, GOLD);
  sides.forEach((a) => cannon.log(a * 0.33, 0.34, 0.05, 0.34, 0.12, 'x', RED, { cap: picture('wheel') }));
  cannon.cyl(0, 0.33, 0.12, 0.23, 1.35, { tex: 'podium', color: '#ffffff', fit: [3, 1] }, { r2: 0.3, tilt: [0, 0.95], cap: { tex: 'plain', color: INK } });
  cannon.bump(0, 0.5, 0.1, 0.55, 0.55, 1.05);
  loose('show-podium', 5.45, 3.7);
  loose('show-hoop', 7.15, 3.6);
  loose('animal-elephant', 6.4, 5.3, 3);
  loose('show-pins', 5.2, 5.3);
  loose('animal-seal', 7.5, 4.95, 1);
  loose('show-light', 2.2, 0.55);
  loose('show-drum', 10.35, 0.9, 1, 0.4);
  loose('show-unicycle', 8.3, 0.58);
  loose('show-cannonballs', 8.95, 8.45);
  loose('show-light', 10.4, 2.75, 1);
  loose('pack-hay', 5.15, 8.5, 2);
  loose('show-barbell', 2.6, 3.1);
  loose('sweet-popcorn', 2.4, 6.6);
  loose('prize-ball', 4.3, 0.6);

  // ---- the carousel
  const [cx, cz] = [15.25, 4.25];
  const glowing = (r, y, n, x = cx, z = cz) => line(0, n - 1, n).forEach((k) => ball(x + Math.sin((k / n) * Math.PI * 2) * r, y, z + Math.cos((k / n) * Math.PI * 2) * r, 0.05, glow(k % 2 ? '#fff2a8' : '#ffb3d1'), { ...unseen, sides: 6 }));
  cyl(cx, 0, cz, 2.3, 0.2, GOLD, { solid: false, sides: 32, cap: picture('ridefloor') });
  cyl(cx, 0.03, cz, 2.33, 0.12, { tex: 'diamondband', color: '#ffffff', fit: [16, 1] }, { solid: false, sides: 32 });
  bumpRound(cx, 0, cz, 2.3, 0.2);
  cyl(cx, 0.2, cz, 0.72, 2.35, { tex: 'ridemirrors', color: '#ffffff', fit: [6, 1] }, { solid: false, sides: 24 });
  bumpRound(cx, 0.2, cz, 0.76, 4, 7);
  cyl(cx, 2.5, cz, 2.42, 0.36, { tex: 'riderim', color: '#ffffff', fit: [12, 1] }, { solid: false, sides: 32 });
  cyl(cx, 2.86, cz, 2.52, 1.25, { tex: 'tentroof', color: '#ffffff', fit: [8, 1] }, { solid: false, sides: 32, r2: 0.06 });
  ball(cx, 4.2, cz, 0.17, GOLD, unseen);
  glowing(2.46, 2.5, 24);
  const horse = (x, z, a, color, mane, saddle) => {
    const f = angled(x, z, a, 0.2);
    f.cyl(0, 0, 0, 0.028, 2.32, GOLD, unseen);
    f.box(0, 0.5, 0, 0.27, 0.28, 0.6, color, unseen);
    [[0, 0.64, -0.3, 0.165], [0, 0.65, 0.3, 0.155], [0, 0.82, 0.39, 0.13], [0, 0.97, 0.45, 0.12], [0, 1.08, 0.5, 0.125]].forEach((p) => f.ball(...p, color, { ...unseen, sides: 10 }));
    f.box(0, 0.95, 0.63, 0.15, 0.15, 0.24, color, unseen);
    [[0, 1.2, 0.42, 0.065], [0, 1.1, 0.35, 0.075], [0, 0.97, 0.3, 0.08], [0, 0.84, 0.23, 0.08], [0, 0.66, -0.48, 0.085], [0, 0.53, -0.55, 0.075], [0, 0.41, -0.57, 0.06]].forEach((p) => f.ball(...p, mane, { ...unseen, sides: 8 }));
    f.box(0, 0.52, -0.03, 0.29, 0.2, 0.3, saddle, unseen);
    f.box(0, 0.76, -0.03, 0.3, 0.06, 0.28, GOLD, unseen);
    sides.forEach((s) => {
      f.ball(s * 0.06, 1.21, 0.5, 0.035, color, { ...unseen, squash: 1.7 });
      f.ball(s * 0.08, 1.07, 0.58, 0.02, INK, unseen);
      f.cyl(s * 0.09, 0.12, 0.25, 0.042, 0.42, color, unseen);
      f.cyl(s * 0.09, 0.12, -0.27, 0.042, 0.42, color, unseen);
    });
    f.bump(0, 0.1, 0, 0.3, 0.74, 0.86);
    f.bump(0, 0.84, 0.48, 0.22, 0.38, 0.34);
  };
  [['#ffffff', PINK, RED], ['#8a5a36', CREAM, TEAL], ['#ffb3d1', '#ffffff', PURPLE], ['#5d7a9c', GOLD, RED], ['#ffffff', TEAL, BLUE], [GOLD, RED, NAVY]].forEach((c, k) => {
    const a = (k / 6) * Math.PI * 2 + 0.26;
    horse(cx + Math.sin(a) * 1.52, cz + Math.cos(a) * 1.52, a + Math.PI / 2, ...c);
  });
  // A cart for cotton candy
  const cart = facing(12.05, 0.72, 0);
  cart.box(0, 0.22, 0, 1.2, 0.68, 0.62, PINK, { sides: { [cart.front]: picture('cottonsign') } });
  cart.box(0, 0.9, 0, 1.3, 0.06, 0.72, '#ffffff');
  cart.box(0, 0, 0, 1.0, 0.24, 0.5, INK);
  sides.forEach((a) => {
    cart.log(a * 0.42, 0.26, 0.34, 0.25, 0.06, 'z', GOLD, { ...unseen, cap: picture('wheel') });
    cart.box(a * 0.58, 0.96, -0.28, 0.05, 1.1, 0.05, GOLD, unseen);
  });
  cart.roof(0, 2.02, -0.02, 1.5, 0.34, 1.0, 'x', { tex: 'pinkawning', color: '#ffffff', fit: [2, 1] }, unseen);
  [[-0.4, PINK], [-0.05, '#a8d8f0'], [0.35, PINK]].forEach(([x, c]) => {
    cart.cyl(x, 0.96, 0.02, 0.03, 0.3, CREAM, unseen);
    cart.ball(x, 1.4, 0.02, 0.17, c, { ...unseen, squash: 1.25 });
  });
  cart.bump(0, 0.96, 0, 1.1, 0.7, 0.4);
  // The funhouse: you walk in through the clown's mouth
  const face = facing(19.42, 4.3, 1);
  sides.forEach((a) => {
    face.log(a * 0.62, 2.78, 0.03, 0.3, 0.06, 'z', '#ffffff', unseen);
    face.log(a * 0.56, 2.74, 0.07, 0.13, 0.06, 'z', INK, unseen);
    face.box(a * 1.0, 0, 0.05, 0.2, 2.2, 0.08, RED, unseen);
    face.log(a * 1.42, 1.5, 0.01, 0.27, 0.02, 'z', PINK, unseen);
    [[1.35, 2.62, 0.3], [1.6, 2.95, 0.26], [1.18, 2.98, 0.22]].forEach(([x, y, r]) => face.ball(a * x, y, 0.05, r, ORANGE, unseen));
  });
  face.box(0, 2.18, 0.05, 2.2, 0.16, 0.08, RED, unseen);
  face.ball(0, 2.5, 0.12, 0.22, RED, unseen);
  lamppost(11.4, 8.6, { color: RED });
  lamppost(19.0, 8.5, { color: RED });
  hang(18.0, 0, 0, 0.75, 1.3, 1.7, 'ridetickets', GOLD);
  loose('prize-bear', 14.3, 0.6);
  loose('sweet-cotton', 17.0, 0.7);
  loose('stand-arrow', 18.75, 2.6, 1);
  loose('plant-tub', 11.55, 2.4, 3);
  loose('stand-pinwheel', 18.7, 6.4);
  loose('clown-balloons', 11.9, 6.7);
  loose('animal-poodle', 13.0, 7.9, 3);
  loose('sweet-soda', 15.0, 7.7);
  loose('stand-trash', 18.4, 8.55, 2);
  loose('cone', 16.6, 7.5);

  // ---- the funhouse: walls that lead nowhere, and mirrors that make you look funny
  wall('z', 22.35, 0.08, 2.9, H, paper('crazyzig'), paper('crazydots'), [], TEAL);
  wall('x', 6.2, 21.7, 24.1, H, paper('crazydots'), paper('crazystripes'), [], TEAL);
  wall('z', 25.35, 1.7, 5.3, H, paper('crazystripes'), paper('crazyzig'), [], TEAL);
  hang(22.35, 1.45, 3, 0.35, 0.95, 2.1, 'wavymirror1', RED);
  hang(28, 2.6, 1, 0.35, 0.95, 2.1, 'wavymirror2', GOLD);
  hang(28, 4.6, 1, 0.35, 0.95, 2.1, 'wavymirror1', PURPLE);
  hang(25.35, 3.4, 1, 0.35, 0.95, 2.1, 'wavymirror2', RED);
  hang(23.85, 0, 0, 0.45, 1.9, 1.9, 'spiral', TEAL);
  hang(20.9, 0, 0, 0.6, 1.7, 1.5, 'upsidedown', GOLD);
  hang(22.9, 6.2, 0, 0.7, 1.2, 1.4, 'spiral', GOLD);
  hang(19.5, 7.4, 3, 0.8, 1.3, 1.3, 'upsidedown', RED);
  // A pool full of balls
  box(27.0, 0, 8.0, 1.84, 0.34, 1.84, BLUE, { sides: { 1: { tex: 'bunting', fit: [2, 1] }, 5: { tex: 'bunting', fit: [2, 1] }, 2: GOLD } });
  box(27.0, 0.34, 8.0, 1.6, 0.012, 1.6, '#ffffff', { ...unseen, sides: { 2: picture('ballpit') } });
  // A jack-in-the-box as big as a closet
  const jack = facing(27.2, 0.8, 0);
  jack.box(0, 0, 0, 1.0, 0.9, 1.0, { tex: 'jackbox', color: '#ffffff', fit: true });
  [0, 1, 2, 3].forEach((i) => jack.cyl(0, 0.9 + i * 0.1, 0, 0.24 - i * 0.01, 0.07, i % 2 ? CREAM : TEAL, unseen));
  jack.cyl(0, 0.9, 0, 0.2, 0.42, TEAL);
  jack.ball(0, 1.58, 0, 0.33, '#ffe0c2');
  jack.ball(0, 1.56, 0.33, 0.09, RED, unseen);
  sides.forEach((a) => {
    [[0.32, 1.66, 0.16], [0.3, 1.46, 0.13]].forEach(([x, y, r]) => jack.ball(a * x, y, -0.04, r, ORANGE, unseen));
    jack.ball(a * 0.12, 1.68, 0.29, 0.045, INK, unseen);
  });
  jack.cyl(0, 1.84, 0, 0.24, 0.5, PURPLE, { ...unseen, r2: 0.02 });
  jack.ball(0, 2.37, 0, 0.08, GOLD, unseen);
  loose('clown-box', 20.1, 1.5, 3);
  loose('clown-shoes', 21.6, 0.7);
  loose('stand-mirror', 23.0, 5.7, 2);
  loose('seat-bean', 24.6, 0.8);
  loose('prize-ball', 23.2, 3.9);
  loose('clown-hat', 20.2, 6.2);
  loose('clown-horn', 22.3, 8.4);
  loose('stand-mirror', 23.2, 6.65);
  loose('prize-octopus', 27.4, 5.9, 1);
  loose('seat-bean', 25.95, 6.3);
  loose('clown-balloons', 24.7, 2.4);

  // ---- where the clowns get dressed
  const vanity = facing(0.36, 11.5, 3);
  vanity.box(0, 0, 0, 3.1, 0.72, 0.54, '#ffffff', { sides: { [vanity.front]: { tex: 'bunting', fit: [4, 1] } } });
  vanity.box(0, 0.72, 0, 3.2, 0.05, 0.62, GOLD);
  [-1.05, 0, 1.05].forEach((x, i) => {
    hang(0, 11.5 - x, 3, 0.95, 0.72, 0.92, 'facemirror', RED);
    [[-0.42, 0.1], [-0.42, 0.5], [-0.42, 0.9], [0.42, 0.1], [0.42, 0.5], [0.42, 0.9], [0, 1.03]].forEach(([a, y]) => vanity.ball(x + a, 0.98 + y, -0.255, 0.035, glow('#fff2a8'), unseen));
    vanity.cyl(x - 0.3, 0.77, 0.08, 0.05, 0.12, [RED, TEAL, PURPLE][i], unseen);
    vanity.ball(x + 0.25, 0.82, 0.1, 0.05, RED, unseen);
  });
  // Costumes on a rail
  const rack = facing(1.3, 9.4, 0);
  rack.log(0, 1.62, 0, 0.025, 1.9, 'x', GOLD, unseen);
  sides.forEach((a) => rack.box(a * 0.93, 0, 0, 0.06, 1.65, 0.4, DARK, unseen));
  line(-0.75, 0.75, 7).forEach((x, i) => {
    rack.box(x, 0.62, 0, 0.17, 0.95, 0.4, [{ tex: 'dots', color: '#ffffff' }, RED, { tex: 'redcane', color: '#ffffff', fit: true }, TEAL, { tex: 'dots', color: '#ffd873' }, PURPLE, { tex: 'candystripes', color: '#ffffff', fit: true }][i], unseen);
    rack.box(x, 0.3, 0, 0.12, 0.34, 0.3, [GOLD, NAVY, RED, GOLD, BLUE, PINK, TEAL][i], unseen);
  });
  rack.bump(0, 0, 0, 1.9, 1.62, 0.42);
  const wardrobe = facing(5.14, 13.2, 1);
  wardrobe.box(0, 0, 0, 1.3, 2.0, 0.54, PURPLE, { sides: { [wardrobe.front]: picture('stardoors') } });
  wardrobe.box(0, 2.0, 0, 1.4, 0.1, 0.62, GOLD);
  rug(2.9, 11.5, 2.4, 1.8, 'starrug', RED);
  hang(5.5, 10.0, 1, 0.95, 1.0, 1.4, 'clownposter', GOLD);
  hang(1.1, 14, 2, 0.9, 1.3, 1.3, 'masks', GOLD);
  hang(4.6, 14, 2, 1.0, 0.8, 1.1, 'lionposter', RED);
  loose('seat', 1.1, 10.4);
  loose('seat', 1.1, 12.5);
  loose('clown-wig', 4.7, 9.65);
  loose('clown-shoes', 1.9, 11.7, 3);
  loose('clown-hat', 0.6, 13.45);
  loose('pack-trunk', 1.35, 13.65, 2);
  loose('clown-horn', 4.4, 13.5);
  loose('seat-cushions', 3.0, 12.1);

  // ---- the midway: four booths, and a bell to ring if you're strong
  const prizes = { tex: 'prizewall', color: '#ffffff', fit: [2, 1] };
  stall(9.1, 9.76, 0, 1.9, {
    awning: 'redawning', sign: 'signrings', front: { tex: 'boothfront', color: '#ffffff', fit: [3, 1] }, back: prizes, dark: RED,
    goods: (f) => [-0.6, -0.2, 0.2, 0.6].forEach((x, i) => {
      f.cyl(x, 0.91, 0, 0.07, 0.22, i % 2 ? TEAL : BLUE, unseen);
      f.cyl(x, 1.13, 0, 0.03, 0.14, i % 2 ? TEAL : BLUE, unseen);
      if (i === 1) f.cyl(x, 1.02, 0, 0.12, 0.03, RED, unseen);
    }),
  });
  stall(11.1, 9.76, 0, 1.7, {
    awning: 'tealawning', sign: 'signdarts', front: { tex: 'boothfront', color: '#ffffff', fit: [3, 1] }, back: picture('balloonwall'), dark: TEAL,
    goods: (f) => [-0.5, -0.3, 0.3, 0.5].forEach((x, i) => {
      f.log(x, 0.94, 0.1, 0.015, 0.26, 'z', '#dfe6ec', unseen);
      f.box(x, 0.915, 0.24, 0.07, 0.05, 0.09, [RED, GOLD][i % 2], unseen);
    }),
  });
  stall(9.1, 13.24, 2, 2.0, {
    awning: 'tealawning', sign: 'signducks', front: { tex: 'boothwaves', color: '#ffffff', fit: [3, 1] }, back: prizes, dark: BLUE,
    goods: (f) => {
      f.box(0, 0.91, 0.08, 1.8, 0.05, 0.5, '#5fb8e0', unseen);
      [[-0.65, 0.1], [-0.3, 0], [0.05, 0.14], [0.4, 0.02], [0.72, 0.12]].forEach(([x, z], i) => {
        f.ball(x, 1.02, z, 0.09, i === 2 ? PINK : GOLD, { ...unseen, squash: 0.8 });
        f.ball(x + 0.05, 1.12, z, 0.06, i === 2 ? PINK : GOLD, unseen);
        f.ball(x + 0.115, 1.11, z, 0.024, ORANGE, unseen);
      });
    },
  });
  stall(14.0, 13.24, 2, 1.9, {
    awning: 'redawning', sign: 'signcans', front: { tex: 'boothfront', color: '#ffffff', fit: [3, 1] }, back: prizes, dark: PURPLE,
    goods: (f) => [[-0.2, 0], [0, 0], [0.2, 0], [-0.1, 1], [0.1, 1], [0, 2]].forEach(([x, k], i) => f.cyl(x, 0.91 + k * 0.17, 0, 0.09, 0.165, [RED, GOLD, BLUE][i % 3], { ...unseen, cap: { tex: 'plain', color: '#dfe6ec' } })),
  });
  const striker = facing(19.0, 9.6, 0);
  striker.box(0, 0, 0, 0.95, 0.2, 0.95, RED);
  striker.box(0, 0.2, -0.36, 0.5, 2.6, 0.14, NAVY, { sides: { [striker.front]: picture('strikerboard') } });
  striker.cyl(0, 0.2, 0.2, 0.17, 0.12, GOLD, unseen);
  striker.log(0, 2.86, -0.3, 0.25, 0.14, 'z', GOLD, unseen);
  flat(20.85, 13.78, 2, 1.1, 1.75, 'strongman', { wood: DARK, edge: GOLD, back: 'strongman' });
  lamppost(12.28, 9.45, { color: RED });
  lamppost(15.28, 13.55, { color: RED });
  [8.0, 12.3, 16.6, 20.6].forEach((x) => lights('z', x, 9.2, 13.8, 2.95, 13, GLOWS));
  loose('stand-popcorn', 8.3, 11.6, 3);
  loose('prize-duck', 11.9, 12.6);
  loose('sweet-hotdog', 13.4, 10.2);
  loose('prize-fish', 10.1, 11.7);
  loose('sweet-cone', 15.0, 11.4);
  loose('stand-arrow', 17.6, 12.4, 2);
  loose('sweet-apple', 14.2, 11.75);
  loose('stand-tickets', 19.7, 12.5);
  loose('cone', 16.0, 10.2);
  loose('prize-bear', 18.3, 11.0);
  loose('stand-trash', 19.7, 10.45);
  loose('seat-chair', 12.4, 11.3);

  // ---- the arcade
  const machine = (x, z, dir, color, screen) => {
    const f = facing(x, z, dir);
    f.box(0, 0, 0, 0.76, 0.92, 0.72, color, { sides: { [f.front]: { tex: 'coinslot', color, fit: true } } });
    f.box(0, 0.92, 0.06, 0.76, 0.08, 0.6, INK);
    f.box(0, 1.0, -0.17, 0.76, 0.72, 0.38, color, { sides: { [f.front]: { tex: screen, fit: true, glow: true } } });
    f.box(0, 1.72, -0.08, 0.76, 0.2, 0.56, color, { sides: { [f.front]: { tex: 'gametitle', fit: true, glow: true } } });
    f.cyl(-0.16, 1.0, 0.2, 0.015, 0.09, '#dfe6ec', unseen);
    f.ball(-0.16, 1.11, 0.2, 0.035, RED, unseen);
    [0.08, 0.18, 0.28].forEach((a, i) => f.cyl(a, 1.0, 0.2, 0.03, 0.025, [GOLD, TEAL, PINK][i], unseen));
  };
  line(9.5, 13.52, 6).forEach((z, i) => machine(27.55, z, 1, [RED, TEAL, PURPLE, ORANGE, BLUE, PINK][i], ['game1', 'game2', 'game3'][i % 3]));
  [[24.63, 11.2, 1, BLUE, 'game2'], [24.63, 11.98, 1, PINK, 'game3'], [25.37, 11.2, 3, GOLD, 'game1'], [25.37, 11.98, 3, TEAL, 'game2']].forEach((m) => machine(...m));
  box(25, 0, 11.59, 0.6, 1.94, 1.5, INK);
  const claw = facing(22.15, 9.6, 0);
  claw.box(0, 0, 0, 0.98, 0.78, 0.9, PINK, { sides: { [claw.front]: { tex: 'coinslot', color: PINK, fit: true } } });
  claw.box(0, 0.78, 0, 0.94, 1.0, 0.86, '#bfe9f7', { sides: Object.fromEntries([0, 1, 4, 5].map((i) => [i, { tex: 'clawtoys', fit: true, glow: true }])) });
  claw.box(0, 1.78, 0, 0.98, 0.22, 0.9, RED, { sides: { [claw.front]: { tex: 'gametitle', fit: true, glow: true } } });
  const shelf = facing(22.45, 13.7, 2);
  shelf.box(0, 0, 0, 1.6, 1.75, 0.42, NAVY, { sides: { [shelf.front]: { tex: 'prizewall', fit: [2, 1] } } });
  hang(26.8, 9, 0, 1.2, 1.2, 1.1, 'game3', INK);
  hang(28, 11.5, 1, 2.2, 3.4, 0.66, { tex: 'arcadesign', fit: true, glow: true }, INK);
  hang(26.4, 14, 2, 1.1, 1.3, 1.2, 'game1', INK);
  hang(23.3, 9, 0, 1.2, 0.9, 1.1, 'game2', INK);
  loose('stand-gum', 25.4, 13.6, 2);
  loose('seat', 26.7, 10.0);
  loose('seat', 23.8, 11.6);
  loose('stand-tickets', 23.2, 12.6);
  loose('sweet-soda', 26.5, 12.7);
  loose('prize-octopus', 22.0, 13.1, 3);
  loose('stand-gum', 23.2, 9.5);

  // ---- the circus train
  const engine = facing(6.75, 19.32, 3);
  engine.box(0, 0.2, 0, 1.0, 0.24, 2.4, INK);
  engine.log(0, 0.84, 0.4, 0.4, 1.4, 'z', BLUE, { ...unseen, cap: { tex: 'plain', color: GOLD } });
  [0, 0.7].forEach((z) => engine.log(0, 0.84, z, 0.415, 0.08, 'z', GOLD, unseen));
  engine.box(0, 0.44, -0.72, 1.04, 1.2, 0.86, RED, { sides: Object.fromEntries([engine.front, engine.back, 0, 1, 4, 5].map((i) => [i, { tex: 'traincab', color: '#ffffff', fit: true }])) });
  engine.box(0, 1.64, -0.72, 1.16, 0.1, 1.04, GOLD);
  engine.cyl(0, 1.2, 0.78, 0.1, 0.42, INK, { r2: 0.19 });
  engine.cyl(0, 1.62, 0.78, 0.2, 0.05, GOLD, unseen);
  engine.ball(0, 1.24, 0.24, 0.17, GOLD, unseen);
  engine.ball(0, 0.92, 1.12, 0.12, glow('#fff2a8'), unseen);
  engine.bump(0, 0.44, 0.35, 0.86, 0.82, 1.4);
  engine.box(0, 0.04, 1.2, 0.9, 0.24, 0.16, RED, unseen);
  [-0.85, -0.2, 0.42, 0.95].forEach((z, i) => engine.log(0.5, i < 2 ? 0.3 : 0.22, z, i < 2 ? 0.3 : 0.22, 0.1, 'x', GOLD, { ...unseen, cap: picture('wheel') }));
  // The lion's wagon, and the giraffe's
  const wagon = (x, color, trim) => {
    const f = facing(x, 19.32, 3);
    f.box(0, 0.24, 0, 1.04, 0.26, 2.2, color, { sides: { 0: trim, 1: trim, 4: trim, 5: trim } });
    [-0.7, 0.7].forEach((z) => f.log(0.5, 0.24, z, 0.24, 0.1, 'x', GOLD, { ...unseen, cap: picture('wheel') }));
    f.box(0, 0, 0, 0.8, 0.24, 1.0, INK);
    f.box(0, 1.62, 0, 1.12, 0.14, 2.3, color);
    f.box(0, 1.76, 0, 0.8, 0.12, 2.0, GOLD);
    return f;
  };
  const wood = { tex: 'bunting', color: '#ffffff', fit: [3, 1] };
  const cage = wagon(4.1, RED, wood);
  line(-1.05, 1.05, 11).forEach((z) => cage.cyl(0.48, 0.5, z, 0.022, 1.12, GOLD, unseen));
  cage.box(-0.46, 0.5, 0, 0.08, 1.12, 2.2, '#f3c98b', unseen);
  sides.forEach((a) => cage.box(0, 0.5, a * 1.08, 1.0, 1.12, 0.05, '#f3c98b', unseen));
  cage.bump(0, 0.5, 0, 1.04, 1.12, 2.2);
  cage.ball(-0.05, 0.82, -0.25, 0.3, '#e9a640', { ...unseen, squash: 0.9 });
  [[0.3, 1.12, 0], [0.18, 1.32, 0.12], [0.18, 1.32, -0.12], [0.1, 1.05, 0.26], [0.1, 1.05, -0.26], [0.05, 1.22, 0]].forEach(([, y, z]) => cage.ball(0.02, y, z + 0.28, 0.2, '#a8562a', unseen));
  cage.ball(0.14, 1.14, 0.28, 0.2, '#f0b552', unseen);
  cage.ball(0.32, 1.08, 0.28, 0.08, CREAM, unseen);
  cage.ball(0.39, 1.12, 0.28, 0.035, INK, unseen);
  sides.forEach((a) => cage.ball(0.3, 1.21, 0.28 + a * 0.08, 0.024, INK, unseen));
  const giraffe = wagon(1.55, TEAL, wood);
  giraffe.box(0, 0.5, 0, 1.0, 1.12, 2.16, TEAL, { sides: { 0: picture('wagonside'), 1: picture('wagonside'), 4: picture('wagonside'), 5: picture('wagonside') } });
  giraffe.cyl(0, 1.7, 0.2, 0.13, 0.95, { tex: 'giraffe', color: '#ffffff', fit: [2, 2] }, { r2: 0.1 });
  giraffe.ball(0, 2.68, 0.26, 0.17, '#f2c14e', unseen);
  giraffe.ball(0, 2.62, 0.42, 0.12, '#f7dfa6', unseen);
  sides.forEach((a) => {
    giraffe.cyl(a * 0.06, 2.8, 0.2, 0.018, 0.14, '#8a5a36', unseen);
    giraffe.ball(a * 0.06, 2.95, 0.2, 0.035, '#8a5a36', unseen);
    giraffe.ball(a * 0.12, 2.74, 0.36, 0.028, INK, unseen);
    giraffe.ball(a * 0.19, 2.72, 0.16, 0.06, '#f2c14e', unseen);
  });
  [18.85, 19.75].forEach((z) => box(4.25, 0, z, 8.3, 0.03, 0.08, '#8794a6', unseen));
  // An elephant that waits for its turn
  const big = facing(1.05, 16.3, 3);
  const skin = '#8fa3bd';
  big.ball(0, 0.98, -0.22, 0.6, skin, unseen);
  big.ball(0, 1.32, 0.42, 0.4, skin, unseen);
  sides.forEach((a) => {
    [-0.52, 0.08].forEach((z) => big.cyl(a * 0.3, 0, z, 0.17, 0.72, skin, unseen));
    [-0.52, 0.08].forEach((z) => big.cyl(a * 0.3, 0, z, 0.18, 0.07, CREAM, unseen));
    big.log(a * 0.45, 1.36, 0.3, 0.34, 0.08, 'z', skin, { ...unseen, cap: { tex: 'plain', color: '#f3b8c6' } });
    big.ball(a * 0.17, 1.46, 0.74, 0.045, INK, unseen);
    big.cyl(a * 0.17, 0.98, 0.74, 0.04, 0.26, '#ffffff', unseen);
  });
  [[1.16, 0.8, 0.15], [0.98, 0.88, 0.135], [0.8, 0.92, 0.125], [0.62, 0.96, 0.115], [0.47, 1.04, 0.105], [0.42, 1.16, 0.1]].forEach(([y, z, r]) => big.ball(0, y, z, r, skin, unseen));
  big.box(0, 1.35, -0.24, 0.8, 0.22, 0.7, RED, unseen);
  big.box(0, 1.3, -0.24, 0.86, 0.1, 0.78, GOLD, unseen);
  big.cyl(0, 1.68, 0.38, 0.17, 0.32, GOLD, { ...unseen, r2: 0.02 });
  big.bump(0, 0, -0.22, 1.0, 1.55, 1.12);
  big.bump(0, 0, 0.56, 0.74, 1.7, 0.5);
  big.bump(0, 0.3, 0.98, 0.26, 0.9, 0.36);
  hang(4.9, 14, 0, 0.95, 1.2, 1.5, 'lionposter', GOLD);
  hang(1.1, 14, 0, 0.95, 1.1, 1.5, 'acrobatposter', GOLD);
  lamppost(8.15, 18.45, { color: RED });
  loose('pack-peanuts', 0.55, 14.48);
  loose('pack-hay', 0.55, 18.0, 3);
  loose('animal-monkey', 3.2, 16.4, 1);
  loose('pack-crate', 5.55, 14.45);
  loose('pack-barrel', 4.1, 14.48);
  loose('pack-trunk', 5.9, 17.9, 2);
  loose('animal-poodle', 5.2, 16.2, 3);
  loose('plant', 7.95, 15.3, 1);
  loose('pack-hay', 2.9, 18.1, 2);
  loose('cone', 7.0, 17.3);
  loose('show-podium', 3.9, 17.6);

  // ---- the food tent
  const bar = facing(11.5, 19.36, 2);
  bar.box(0, 0, 0, 5.82, 0.9, 1.1, '#ffffff', { sides: { [bar.front]: { tex: 'snackfront', fit: [6, 1] } } });
  bar.box(0, 0.9, 0.02, 5.82, 0.06, 1.14, GOLD);
  const popper = facing(9.6, 19.45, 2, 0.96);
  popper.box(0, 0, 0, 0.8, 0.14, 0.6, RED);
  popper.box(0, 0.14, 0, 0.74, 0.62, 0.54, '#ffffff', { sides: Object.fromEntries([0, 1, 4, 5].map((i) => [i, { tex: 'poppile', fit: true, glow: true }])) });
  popper.box(0, 0.76, 0, 0.8, 0.14, 0.6, RED);
  const sodas = facing(13.3, 19.5, 2, 0.96);
  sodas.box(0, 0, 0, 1.1, 0.72, 0.5, TEAL, { sides: { [sodas.front]: picture('sodataps') } });
  bar.box(0.55, 0.96, 0.1, 0.9, 0.12, 0.4, '#dfe6ec', unseen);
  [-0.08, 0.04, 0.16].forEach((z) => bar.log(0.55, 1.1, 0.06 + z, 0.045, 0.7, 'x', '#b5452f', unseen));
  [-0.9, -0.62, -0.34].forEach((x, i) => {
    bar.cyl(x, 0.96, 0.2, 0.09, 0.2, { tex: 'candystripes', color: '#ffffff', fit: [2, 1] }, { ...unseen, r2: 0.12 });
    bar.ball(x, 1.2, 0.2, 0.11, ['#fff6d6', PINK, '#fff6d6'][i], { ...unseen, squash: 0.8 });
  });
  hang(11.5, 20, 2, 1.72, 2.4, 1.2, 'foodmenu', RED);
  [[9.75, 15.45], [13.3, 15.45], [11.5, 17.0]].forEach(([x, z], i) => {
    cyl(x, 0, z, 0.26, 0.05, INK);
    cyl(x, 0.05, z, 0.06, 0.62, INK);
    cyl(x, 0.67, z, 0.5, 0.06, [RED, BLUE, GOLD][i], { cap: picture('tabletop') });
    cyl(x + 0.18, 0.73, z + 0.1, 0.05, 0.12, { tex: 'candystripes', color: '#ffffff', fit: [2, 1] }, unseen);
    cyl(x - 0.16, 0.73, z - 0.08, 0.13, 0.02, '#ffffff', unseen);
    ball(x - 0.16, 0.78, z - 0.08, 0.06, i % 2 ? PINK : ORANGE, unseen);
  });
  hang(8.5, 14.9, 3, 1.0, 0.8, 1.1, 'conepicture', '#ffffff');
  hang(8.5, 18.2, 3, 1.1, 0.8, 1.0, 'popcornpicture', '#ffffff');
  hang(14.5, 14.9, 1, 1.0, 0.8, 1.1, 'popcornpicture', '#ffffff');
  hang(14.5, 18.2, 1, 1.1, 0.8, 1.0, 'conepicture', '#ffffff');
  loose('seat', 12.5, 15.8);
  loose('seat-chair', 10.6, 15.4, 1);
  loose('seat', 10.7, 17.4);
  loose('seat-chair', 12.5, 17.1, 1);
  loose('sweet-cone', 9.1, 14.6);
  loose('sweet-hotdog', 13.9, 14.55);
  loose('sweet-pie', 9.1, 18.4);
  loose('sweet-popcorn', 13.9, 18.3);
  loose('stand-trash', 12.5, 18.35, 2);

  // ---- the ticket gate, where everybody comes in
  const booth = (x, z, dir) => {
    const f = facing(x, z, dir);
    f.box(0, 0, 0, 1.1, 0.95, 1.0, '#ffffff', { sides: Object.fromEntries([0, 1, 4, 5].map((i) => [i, { tex: 'boothfront', fit: [2, 1] }])) });
    f.box(0, 0.95, 0.04, 1.2, 0.06, 1.12, GOLD);
    f.box(0, 1.01, 0, 1.0, 0.84, 0.9, NAVY, { sides: Object.fromEntries([0, 1, 4, 5].map((i) => [i, picture('ticketwindow')])) });
    f.box(0, 1.85, 0, 1.2, 0.24, 1.1, RED, { sides: { [f.front]: picture('ticketsign') } });
    f.cyl(0, 2.09, 0, 0.72, 0.62, { tex: 'tentroof', color: '#ffffff', fit: [4, 1] }, { sides: 4, r2: 0.04 });
    f.ball(0, 2.76, 0, 0.09, GOLD, unseen);
  };
  booth(20.75, 19.2, 1);
  booth(15.25, 19.35, 3);
  hang(18.1, 20, 2, 0.02, 2.9, 2.9, 'bigentrance', null);
  [15.42, 20.18].forEach((x) => {
    cyl(x, 0, 14, 0.11, 3.1, { tex: 'redcane', color: '#ffffff', fit: [1, 3] });
    ball(x, 3.2, 14, 0.17, GOLD, unseen);
  });
  box(17.8, 2.32, 14, 4.6, 0.66, 0.14, RED, { ...unseen, sides: { 4: picture('carnivalsign'), 5: picture('carnivalsign') } });
  [2.32, 2.98].forEach((y) => line(15.6, 20.0, 16).forEach((x, i) => ball(x, y, 14, 0.05, glow(i % 2 ? '#fff2a8' : '#ffd1e0'), { ...unseen, sides: 6 })));
  lamppost(21.05, 14.5, { color: RED });
  loose('stand-tickets', 20.9, 17.7);
  loose('plant-topiary', 14.95, 15.0);
  loose('plant-topiary', 19.6, 19.5, 2);
  loose('clown-balloons', 16.7, 19.5);
  loose('cone', 20.55, 15.05);
  loose('stand-pinwheel', 14.95, 18.3);

  // ---- the fortune teller
  const table = facing(24.8, 17.1);
  table.cyl(0, 0, 0, 0.66, 0.68, { tex: 'starcloth', color: '#ffffff', fit: [6, 1] }, { r2: 0.6 });
  table.cyl(0, 0.68, 0, 0.62, 0.04, PURPLE, { cap: picture('zodiac') });
  table.cyl(0, 0.72, -0.05, 0.16, 0.08, GOLD, { ...unseen, r2: 0.1 });
  table.ball(0, 0.96, -0.05, 0.2, glow('#a8e6ff'), unseen);
  table.ball(0.07, 1.04, 0.09, 0.04, glow('#ffffff'), unseen);
  [[-0.34, 0.22], [-0.12, 0.36], [0.14, 0.36], [0.36, 0.2]].forEach(([x, z], i) => table.box(x, 0.72, z, 0.13, 0.012, 0.2, i % 2 ? RED : GOLD, unseen));
  const divan = facing(27.42, 17.3, 1);
  divan.box(0, 0, 0, 2.1, 0.4, 0.92, { tex: 'starcloth', color: '#ffffff', fit: [4, 1] });
  divan.box(0, 0.4, -0.38, 2.1, 0.42, 0.16, PURPLE);
  sides.forEach((a) => divan.box(a * 0.98, 0.4, 0, 0.14, 0.2, 0.9, GOLD));
  [[-0.6, PINK], [0, TEAL], [0.6, RED]].forEach(([x, c]) => divan.box(x, 0.4, -0.2, 0.42, 0.32, 0.16, c, unseen));
  const cures = facing(24.75, 19.69, 2);
  cures.box(0, 0, 0, 2.2, 1.85, 0.44, '#4a2f6b', { sides: { [cures.front]: { tex: 'potionshelf', fit: [2, 1] } } });
  cures.box(0, 1.85, 0, 2.3, 0.1, 0.5, GOLD);
  [[21.86, 14.36], [27.64, 14.36], [21.86, 19.64], [27.64, 19.64]].forEach(([x, z]) => {
    cyl(x, 0, z, 0.27, H, { tex: 'curtain', color: '#b48be0' }, { sides: 18 });
    cyl(x, 1.2, z, 0.29, 0.1, GOLD, { ...unseen, sides: 18 });
  });
  [[22.9, 16.2, 2.62], [23.6, 18.2, 2.42], [26.1, 15.6, 2.5], [26.3, 18.3, 2.68], [24.8, 17.1, 2.35], [22.7, 18.9, 2.7]].forEach(([x, z, y], i) => {
    cyl(x, y, z, 0.008, H - y, GOLD, { ...unseen, sides: 5 });
    ball(x, y, z, i === 4 ? 0.13 : 0.08, glow(['#fff2a8', '#ffb3d1', '#a8e6ff'][i % 3]), unseen);
  });
  hang(21.5, 18.4, 3, 1.0, 0.75, 1.25, 'tarot1', GOLD);
  hang(28, 15.3, 1, 1.0, 0.75, 1.25, 'tarot2', GOLD);
  hang(28, 18.95, 1, 1.0, 0.7, 1.2, 'tarot3', GOLD);
  hang(26.2, 14, 0, 0.9, 1.4, 1.4, 'zodiac', GOLD);
  hang(22.9, 20, 2, 1.0, 0.75, 1.25, 'tarot2', GOLD);
  loose('magic-ball', 22.4, 18.2);
  loose('magic-candle', 26.5, 19.3);
  loose('magic-candle', 22.75, 14.75);
  loose('magic-hat', 25.8, 14.7);
  loose('magic-potion', 23.1, 19.4);
  loose('magic-lantern', 27.2, 15.6);
  loose('seat-cushions', 23.2, 16.6);
  loose('seat-cushions', 25.0, 18.5);
  loose('prize-fish', 26.2, 17.5);

  scenery(b, b.R);
  return b.map({
    id: 'carnival',
    where: 'the carnival',
    things: THINGS,
    sky: { top: '#4a3f94', low: '#ffb38a' },
    light: { above: '#fff4ea', below: '#d9cfe6', soft: 2.2, sun: '#ffe0b8', bright: 1.2 },
    // Everybody starts at the ticket gate.
    spawn: { x: 16.6, z: 18.2, yaw: 0 },
    cams: [
      { name: 'Ticket gate', at: [21.1, 2.9, 15.0], to: [16.5, 0.5, 18.6] },
      { name: 'Big top', at: [10.5, 2.9, 6.3], to: [5.2, 0.4, 3.6] },
      { name: 'Big top 2', at: [0.5, 2.95, 6.2], to: [7.2, 0.4, 3.8] },
      { name: 'Carousel', at: [12.1, 2.9, 8.5], to: [15.8, 0.5, 3.2] },
      { name: 'Carousel 2', at: [18.5, 2.9, 0.5], to: [14.4, 0.5, 5.8] },
      { name: 'Funhouse', at: [19.9, 2.9, 8.6], to: [23.6, 0.5, 6.4] },
      { name: 'Funhouse 2', at: [25.0, 2.9, 5.8], to: [22.8, 0.4, 0.8] },
      { name: 'Clowns’ dressing room', at: [5.1, 2.9, 9.5], to: [1.6, 0.5, 12.4] },
      { name: 'Midway', at: [6.0, 2.9, 13.6], to: [12.5, 0.5, 11.0] },
      { name: 'Midway 2', at: [21.1, 2.9, 13.2], to: [14.6, 0.5, 10.4] },
      { name: 'Arcade', at: [22.0, 2.9, 13.4], to: [25.8, 0.5, 10.6] },
      { name: 'Circus train', at: [8.1, 2.9, 14.5], to: [3.4, 0.5, 18.2] },
      { name: 'Food tent', at: [14.1, 2.9, 14.4], to: [10.6, 0.5, 17.6] },
      { name: 'Fortune teller’s tent', at: [22.3, 2.9, 14.8], to: [25.6, 0.4, 18.0] },
    ],
  });
}

// The roofs of the tents, the hat of the clown, and the rides behind the fence: a Ferris wheel and a roller coaster.
function scenery({ box, cyl, ball, roof }, R) {
  const far = { far: true };
  const tent = (r, along, stripes, h) => {
    const [x, z, w, d] = [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, r.x1 - r.x0, r.z1 - r.z0];
    box(x, H + 0.03, z, w + 0.1, 0.24, d + 0.1, GOLD, far);
    roof(x, H + 0.2, z, w + 0.4, h, d + 0.4, along, stripes, far);
    return [x, z, H + 0.2 + h];
  };
  const flag = (x, y, z, c) => {
    cyl(x, y - 0.3, z, 0.05, 1.5, CREAM, { far: true, sides: 6 });
    box(x + 0.36, y + 0.75, z, 0.7, 0.42, 0.04, c, far);
  };
  const stripes = (tex, n) => ({ tex, color: '#ffffff', fit: [n, 1] });
  const [bx, bz, by] = tent(R.bigtop, 'x', stripes('redawning', 7), 3.1);
  [-4.2, 0, 4.2].forEach((dx, i) => flag(bx + dx, by, bz, [GOLD, RED, BLUE][i]));
  tent(R.dressing, 'x', stripes('redawning', 4), 1.7);
  const [ox, oz, oy] = tent(R.food, 'x', stripes('blueawning', 4), 2.2);
  flag(ox, oy, oz, GOLD);
  const [tx, tz, ty] = tent(R.fortune, 'x', stripes('purpleawning', 4), 2.2);
  ball(tx, ty + 0.25, tz, 0.35, glow('#fff2a8'), far);
  // The funhouse and the arcade have a flat roof
  box(23.75, H + 0.03, 4.5, 8.7, 0.7, 9.2, TEAL, { far: true, sides: { 0: { tex: 'bunting', fit: [6, 1] }, 1: { tex: 'bunting', fit: [6, 1] }, 4: { tex: 'bunting', fit: [6, 1] }, 5: { tex: 'bunting', fit: [6, 1] } } });
  box(24.75, H + 0.03, 11.5, 6.7, 0.5, 5.1, NAVY, far);
  // The clown's hat, and what's left of its head
  cyl(20.1, H + 0.7, 4.3, 1.15, 2.4, { tex: 'dots', color: '#ffd873', fit: [6, 2] }, { far: true, r2: 0.05 });
  ball(20.1, H + 3.15, 4.3, 0.36, RED, far);
  cyl(20.1, H + 0.62, 4.3, 1.5, 0.16, PURPLE, far);
  // A Ferris wheel: 14 cabins on two rings, with lights
  const [wx, wy, wz, wr] = [21, 6.6, -9, 5.6];
  [-0.5, 0.5].forEach((dz) => {
    for (let k = 0; k < 28; k++) {
      const a = ((k + 0.5) / 28) * Math.PI * 2;
      box(wx + Math.cos(a) * wr, wy + Math.sin(a) * wr - 0.07, wz + dz, 1.28, 0.14, 0.12, CREAM, { far: true, tilt: [2, a + Math.PI / 2] });
    }
    for (let k = 0; k < 7; k++) box(wx, wy - 0.05, wz + dz, wr * 2, 0.1, 0.08, '#e3d8f2', { far: true, tilt: [2, (k / 7) * Math.PI] });
    sides.forEach((s) => box(wx + s * 1.7, wy / 2 - 0.5, wz + dz * 1.8, 0.26, wy + 1.3, 0.26, RED, { far: true, tilt: [2, s * 0.47] }));
  });
  cyl(wx, wy - 0.4, wz + 0.6, 0.6, 0.3, GOLD, { far: true, tilt: [0, Math.PI / 2] });
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    const [x, y] = [wx + Math.cos(a) * wr, wy + Math.sin(a) * wr];
    cyl(x, y - 0.95, wz, 0.52, 0.5, COLORS[k % 7], { far: true, r2: 0.6, sides: 12 });
    cyl(x, y - 0.1, wz, 0.66, 0.3, COLORS[(k + 3) % 7], { far: true, r2: 0.05, sides: 12 });
    sides.forEach((s) => box(x + s * 0.5, y - 0.5, wz, 0.06, 0.45, 0.06, CREAM, far));
    ball(x, y, wz + 0.62, 0.14, glow(k % 2 ? '#fff2a8' : '#ffb3d1'), far);
    ball(wx + Math.cos(a + 0.22) * wr, wy + Math.sin(a + 0.22) * wr, wz + 0.62, 0.1, glow('#a8e6ff'), far);
  }
  // A roller coaster around the corner in the east
  const track = Array.from({ length: 41 }, (_, i) => {
    const t = i / 40;
    return [30 + 6 * t + 2.4 * Math.sin(t * 9), 3.4 + 2.6 * Math.sin(t * 13 + 0.6) + 1.4 * Math.sin(t * 5), -6 + 32 * t];
  });
  track.slice(1).forEach(([x, y, z], i) => {
    const [px, py, pz] = track[i];
    const long = Math.hypot(z - pz, y - py) + 0.15;
    box((x + px) / 2, (y + py) / 2 - 0.1, (z + pz) / 2, 1.1, 0.2, long, i % 2 ? RED : '#ff7a6b', { far: true, tilt: [0, -Math.atan2(y - py, z - pz)] });
    if (i % 2) cyl(x, -0.3, z, 0.1, y + 0.2, CREAM, { far: true, sides: 6 });
  });
  [17, 18, 19].forEach((i, k) => {
    const [x, y, z] = track[i];
    box(x, y + 0.1, z, 0.9, 0.55, 0.7, [GOLD, TEAL, PURPLE][k], far);
    ball(x, y + 0.85, z, 0.24, '#ffe0c2', far);
  });
  // More tents in the distance, trees, and a balloon in the sky
  box(14, -0.3, 10, 90, 0.2, 90, '#7fb069', far);
  cyl(14, -0.2, 10, 24, 0.06, '#dcb98a', { far: true, sides: 32 });
  [[-7, 3, 4.6, RED], [-8, 14, 3.6, BLUE], [4, 27, 4.4, PURPLE], [15, 28.5, 3.8, RED], [26, 27.5, 4.4, TEAL], [2, -8.5, 4, TEAL], [10, -9.5, 3.2, PINK]].forEach(([x, z, s, c]) => {
    cyl(x, -0.2, z, s * 0.8, s * 0.55, CREAM, { far: true, sides: 14 });
    cyl(x, s * 0.35, z, s * 0.9, s * 0.62, c, { far: true, r2: 0.08, sides: 14 });
    cyl(x, s * 0.35 - 0.14, z, s * 0.92, 0.2, GOLD, { far: true, sides: 14 });
    flag(x, s * 0.97 + 0.2, z, GOLD);
  });
  const r = dice(31);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + r() * 0.2;
    const s = 1.6 + r() * 1.2;
    const [x, z] = [14 + Math.cos(a) * (26 + r() * 4), 10 + Math.sin(a) * (25 + r() * 4)];
    cyl(x, -0.3, z, 0.24, s * 1.2, '#8a5a33', { far: true, sides: 7 });
    ball(x, s * 1.5, z, s, i % 3 ? '#4f8f58' : '#5fa066', { far: true, sides: 10 });
  }
  ball(-10, 14, -12, 3.2, { tex: 'balloonstripes', color: '#ffffff', fit: [3, 1] }, { far: true, squash: 1.12, sides: 24 });
  box(-10, 8.7, -12, 1.1, 0.9, 1.1, WOOD, far);
  sides.forEach((s) => box(-10 + s * 0.7, 10.6, -12, 0.05, 2.4, 0.05, CREAM, { far: true, tilt: [2, -s * 0.3] }));
  // Fireworks
  [[2, 15, -20, PINK], [33, 13, -14, '#fff2a8'], [-14, 12, 12, '#a8e6ff'], [30, 14, 30, PINK]].forEach(([x, y, z, c], i) => {
    for (let k = 0; k < 26; k++) {
      const [a, up] = [k * 2.4, 1 - (2 * (k + 0.5)) / 26];
      const flat = Math.sqrt(1 - up * up);
      [1.4, 2.3].forEach((s, j) => ball(x + Math.cos(a) * flat * s, y + up * s, z + Math.sin(a) * flat * s, j ? 0.13 : 0.08, glow((k + i) % 3 ? c : '#ffffff'), { far: true, sides: 6 }));
    }
  });
}

// ---------------------------------------------------------------- patterns

// The side of a tent: stripes with a scalloped edge along the top, and a dark hem
const tentside = (c, edge) => (g) => {
  fill(g, '#fff3dc');
  [0, 2].forEach((k) => fill(g, c, k * 64, 0, 64, N));
  fill(g, edge, 0, 0, N, 20);
  for (let k = 0; k < 8; k++) disc(g, k % 2 ? '#fff3dc' : edge, k * 32 + 16, 20, 16, 14);
  fill(g, edge, 0, 240, N, 16);
};
const awning = (c) => (g) => {
  fill(g, '#ffffff');
  fill(g, c, 0, 0, 128, N);
};
const bulbs = (g, x, y, w, h, n, m, r = 5) => {
  const at = [];
  for (let i = 0; i < n; i++) at.push([x + (w * i) / (n - 1), y], [x + (w * i) / (n - 1), y + h]);
  for (let i = 1; i < m - 1; i++) at.push([x, y + (h * i) / (m - 1)], [x + w, y + (h * i) / (m - 1)]);
  at.forEach(([a, c], i) => disc(g, i % 2 ? '#fff2a8' : '#ffffff', a, c, r));
};
const swirl = (g, a, c, x = 128, y = 128, s = 9, turns = 20) => {
  disc(g, a, x, y, s * turns);
  for (let k = 0; k < 6; k++) {
    g.fillStyle = c;
    g.beginPath();
    for (let t = 0; t <= turns; t++) g.lineTo(x + Math.cos(k * 1.047 + t * 0.12) * t * s, y + Math.sin(k * 1.047 + t * 0.12) * t * s);
    for (let t = turns; t >= 0; t--) g.lineTo(x + Math.cos(k * 1.047 + 0.52 + t * 0.12) * t * s, y + Math.sin(k * 1.047 + 0.52 + t * 0.12) * t * s);
    g.fill();
  }
};
// A band across the middle that goes up and down, for mirrors and floors
const wave = (g, c, y, h, high, times, shift = 0) => {
  g.fillStyle = c;
  g.beginPath();
  for (let x = 0; x <= N; x += 4) g.lineTo(x, y + Math.sin((x / N) * Math.PI * 2 * times + shift) * high);
  for (let x = N; x >= 0; x -= 4) g.lineTo(x, y + h + Math.sin((x / N) * Math.PI * 2 * times + shift) * high);
  g.fill();
};
const sign = (color, edge, lines) => (g) => {
  fill(g, edge);
  fill(g, color, 12, 12, 232, 232);
  bulbs(g, 6, 6, 244, 244, 13, 13);
  lines.forEach((l) => word(g, ...l));
};
const poster = (back, top, bottom, draw) => (g) => {
  fill(g, back);
  for (let k = 0; k < 16; k++) if (k % 2) poly(g, 'rgba(255,255,255,0.28)', [[128, 140], [128 + Math.cos(k * 0.3927) * 260, 140 + Math.sin(k * 0.3927) * 260], [128 + Math.cos((k + 1) * 0.3927) * 260, 140 + Math.sin((k + 1) * 0.3927) * 260]]);
  draw(g);
  fill(g, INK, 0, 0, N, 44);
  word(g, top, GOLD, 24, 11, 208, 24);
  fill(g, INK, 0, 216, N, 40);
  word(g, bottom, '#ffffff', 40, 226, 176, 20);
};
const clownFace = (g, x, y, s) => {
  [[-52, -10, 28], [52, -10, 28], [-46, -40, 24], [46, -40, 24]].forEach(([a, c, r]) => disc(g, ORANGE, x + a * s, y + c * s, r * s));
  disc(g, '#ffe9d6', x, y, 52 * s, 58 * s);
  disc(g, '#ffffff', x, y + 26 * s, 36 * s, 22 * s);
  disc(g, RED, x, y + 28 * s, 26 * s, 13 * s);
  disc(g, '#ffffff', x, y + 21 * s, 26 * s, 9 * s);
  disc(g, RED, x, y + 2 * s, 13 * s);
  [-20, 20].forEach((a) => (poly(g, TEAL, [[x + a * s - 9 * s, y - 16 * s], [x + a * s, y - 44 * s], [x + a * s + 9 * s, y - 16 * s]]), disc(g, '#ffffff', x + a * s, y - 14 * s, 9 * s, 12 * s), disc(g, INK, x + a * s, y - 12 * s, 5 * s, 7 * s)));
  poly(g, PURPLE, [[x - 30 * s, y - 50 * s], [x + 30 * s, y - 50 * s], [x, y - 112 * s]]);
  disc(g, GOLD, x, y - 112 * s, 10 * s);
};
// A game for the arcade: a dark screen with big square dots
const pixels = (g, c, x, y, s, rows) => rows.forEach((row, j) => [...row].forEach((v, i) => v === '#' && fill(g, c, x + i * s, y + j * s, s, s)));
const game = (back, draw) => (g) => {
  fill(g, back);
  draw(g);
  fill(g, INK, 0, 0, N, 10);
  fill(g, INK, 0, 246, N, 10);
};
const bearShape = (g, c, x, y, s) => {
  disc(g, c, x - 13 * s, y - 15 * s, 8 * s);
  disc(g, c, x + 13 * s, y - 15 * s, 8 * s);
  disc(g, c, x, y, 19 * s, 18 * s);
  disc(g, c, x, y + 30 * s, 20 * s, 20 * s);
  disc(g, '#ffffff', x, y + 6 * s, 8 * s, 6 * s);
  [-7, 7].forEach((a) => disc(g, INK, x + a * s, y - 4 * s, 2.6 * s));
  disc(g, INK, x, y + 4 * s, 2.8 * s);
};
const tarot = (c, name, draw) => (g) => {
  fill(g, GOLD);
  fill(g, c, 14, 14, 228, 228);
  fill(g, GOLD, 24, 24, 208, 3);
  fill(g, GOLD, 24, 196, 208, 3);
  draw(g);
  word(g, name, GOLD, 60, 206, 136, 22);
  [[36, 38], [220, 38], [36, 184], [220, 184]].forEach(([x, y]) => star(g, GOLD, x, y, 10));
};
const bottle = (g, c, x, base, s, tall) => {
  fill(g, '#a8703e', x - 7 * s, base - (tall ? 82 : 66) * s, 14 * s, 12 * s);
  fill(g, '#d7f1fa', x - 6 * s, base - (tall ? 72 : 56) * s, 12 * s, 24 * s);
  if (tall) fill(g, c, x - 15 * s, base - 52 * s, 30 * s, 52 * s);
  else disc(g, c, x, base - 24 * s, 24 * s);
  disc(g, 'rgba(255,255,255,0.55)', x - 8 * s, base - 28 * s, 4 * s, 9 * s);
};

addPatterns({
  // Inside the big top: wide stripes with a dark blue band full of stars
  bigtopwall: [H, (g) => {
    [0, 1, 2, 3].forEach((k) => fill(g, k % 2 ? '#fff3dc' : '#e8505a', k * 64, 0, 64, N));
    fill(g, NAVY, 0, 168, N, 88);
    fill(g, GOLD, 0, 162, N, 8);
    [32, 96, 160, 224].forEach((x, i) => star(g, i % 2 ? '#ffffff' : GOLD, x, 212, 25));
    for (let k = 0; k < 8; k++) disc(g, GOLD, k * 32 + 16, 0, 16, 20);
  }],
  redtent: [H, tentside(RED, GOLD)],
  bluetent: [H, tentside(BLUE, GOLD)],
  purpletent: [H, tentside(PURPLE, PINK)],
  sawdust: [2.2, (g) => {
    const r = dice(41);
    fill(g, '#e2b878');
    for (let i = 0; i < 26; i++) {
      const [x, y, s] = [r() * N, r() * N, 8 + r() * 18];
      wrap(g, () => disc(g, ['#d8ab69', '#ecc88e', '#d2a463'][i % 3], x, y, s * 1.4, s));
    }
  }],
  tentroof: [2.4, awning('#ef5a63')],
  // The fairground at dusk: a purple sky with tents and a wheel, hills, and a wooden fence along the bottom
  fairground: [H, (g) => {
    [['#6a55b8', 0, 46], ['#8c63bd', 46, 34], ['#c375b4', 80, 30], ['#f0919b', 110, 30], ['#ffb87f', 140, 40]].forEach(([c, y, h]) => fill(g, c, 0, y, N, h));
    [[30, 16], [92, 34], [150, 12], [214, 26], [184, 50]].forEach(([x, y]) => star(g, '#fff2a8', x, y, 6));
    // The wheel
    disc(g, '#fff3dc', 196, 104, 42);
    disc(g, '#b06bb6', 196, 104, 37);
    for (let k = 0; k < 4; k++) poly(g, '#fff3dc', [[196 + Math.cos(k * 0.785) * 39 - 1.5, 104 + Math.sin(k * 0.785) * 39], [196 + Math.cos(k * 0.785) * 39 + 1.5, 104 + Math.sin(k * 0.785) * 39 + 2], [196 - Math.cos(k * 0.785) * 39 + 1.5, 104 - Math.sin(k * 0.785) * 39], [196 - Math.cos(k * 0.785) * 39 - 1.5, 104 - Math.sin(k * 0.785) * 39 - 2]]);
    for (let k = 0; k < 8; k++) disc(g, COLORS[k % 7], 196 + Math.cos(k * 0.785) * 40, 104 + Math.sin(k * 0.785) * 40, 8);
    poly(g, '#fff3dc', [[190, 104], [202, 104], [220, 178], [212, 178], [196, 116], [180, 178], [172, 178]]);
    // Tents
    [[60, 176, 52, RED], [128, 176, 34, TEAL]].forEach(([x, y, w, c]) => {
      fill(g, '#fff3dc', x - w * 0.8, y - w * 0.7, w * 1.6, w * 0.7);
      [-0.8, -0.16, 0.48].forEach((k) => fill(g, c, x + w * k, y - w * 0.7, w * 0.32, w * 0.7));
      poly(g, c, [[x - w, y - w * 0.66], [x, y - w * 1.6], [x + w, y - w * 0.66]]);
      poly(g, '#fff3dc', [[x - w * 0.33, y - w * 0.66], [x, y - w * 1.6], [x + w * 0.33, y - w * 0.66]]);
      poly(g, GOLD, [[x, y - w * 1.6], [x, y - w * 1.95], [x + w * 0.36, y - w * 1.78]]);
    });
    // Hills and the fence
    disc(g, '#5f9a5f', 40, 214, 110, 48);
    disc(g, '#6fab66', 190, 220, 120, 52);
    disc(g, '#5f9a5f', 40 + N, 214, 110, 48);
    fill(g, '#6fab66', 0, 206, N, 50);
    for (let k = 0; k < 8; k++) {
      const c = k % 2 ? '#ffffff' : '#ff9aa0';
      fill(g, c, k * 32 + 3, 206, 26, 50);
      poly(g, c, [[k * 32 + 3, 207], [k * 32 + 16, 194], [k * 32 + 29, 207]]);
    }
    fill(g, '#f6d5cf', 0, 218, N, 7);
  }],
  fairfloor: [2, (g) => {
    fill(g, '#e9cfa8');
    [[0, 0], [128, 128]].forEach(([x, y]) => fill(g, '#e2c395', x, y, 128, 128));
    [[64, 64], [192, 192]].forEach(([x, y]) => star(g, '#d9b27f', x, y, 34));
    [[190, 50, RED], [40, 186, TEAL], [206, 88, GOLD], [66, 220, PINK], [150, 28, BLUE]].forEach(([x, y, c]) => fill(g, c, x, y, 10, 10));
  }],
  fairgrass: [2.2, (g) => {
    const r = dice(17);
    fill(g, '#7fb069');
    for (let i = 0; i < 18; i++) {
      const [x, y, s] = [r() * N, r() * N, 14 + r() * 20];
      wrap(g, () => disc(g, i % 2 ? '#8cbd74' : '#74a55f', x, y, s * 1.3, s * 0.8));
    }
    for (let i = 0; i < 7; i++) {
      const [x, y] = [r() * N, r() * N];
      wrap(g, () => (disc(g, '#ffffff', x, y, 8), disc(g, GOLD, x, y, 3.5)));
    }
  }],
  fairplanks: [1.6, (g) => {
    [RED, '#fff3dc', TEAL, '#fff3dc'].forEach((c, k) => (fill(g, c, k * 64, 0, 64, N), fill(g, 'rgba(0,0,0,0.12)', k * 64 + 60, 0, 4, N)));
    fill(g, GOLD, 0, 34, N, 14);
    fill(g, GOLD, 0, 204, N, 14);
  }],
  swirls: [1.9, (g) => {
    fill(g, '#ffe27a');
    [[64, 64, '#ff8fb3', '#fff3dc'], [192, 64, '#5cc7bf', '#fff3dc'], [64, 192, '#8f73cf', '#fff3dc'], [192, 192, '#ff9d5c', '#fff3dc']].forEach(([x, y, a, c]) => swirl(g, a, c, x, y, 2.9, 20));
  }],
  // The funhouse from outside: big slanted shapes in every color
  funfront: [H, (g) => {
    ['#ff8fb3', '#ffc93c', '#5cc7bf', '#8f73cf'].forEach((c, k) => poly(g, c, [[k * 64, 0], [k * 64 + 64, 0], [k * 64 + 96, 128], [k * 64 + 64, N], [k * 64, N], [k * 64 + 32, 128]]));
    poly(g, '#ff8fb3', [[0, 128], [32, 128], [0, N]]);
    poly(g, '#8f73cf', [[0, 0], [32, 128], [0, N]]);
    [[80, 60], [208, 60], [16, 190], [144, 190]].forEach(([x, y]) => star(g, '#fff3dc', x, y, 22));
    fill(g, NAVY, 0, 238, N, 18);
  }],
  crazyfloor: [2.6, (g) => {
    fill(g, '#fff3dc');
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < 8; i++) {
        if ((i + j) % 2) continue;
        const at = (a, c) => [a * 32 + Math.sin((c / 4) * Math.PI) * 11, c * 32 + Math.sin((a / 4) * Math.PI) * 11];
        wrap(g, () => poly(g, NAVY, [at(i, j), at(i + 0.5, j), at(i + 1, j), at(i + 1, j + 0.5), at(i + 1, j + 1), at(i + 0.5, j + 1), at(i, j + 1), at(i, j + 0.5)]));
      }
  }],
  crazyzig: [1.4, (g) => {
    fill(g, '#ffc93c');
    [0, 1, 2, 3].forEach((k) => wrap(g, () => poly(g, k % 2 ? '#ff8fb3' : '#2fa8a0', [[0, k * 64], [64, k * 64 + 40], [128, k * 64], [192, k * 64 + 40], [256, k * 64], [256, k * 64 + 34], [192, k * 64 + 74], [128, k * 64 + 34], [64, k * 64 + 74], [0, k * 64 + 34]])));
  }],
  crazydots: [1.5, (g) => {
    fill(g, '#8f73cf');
    [[64, 64, '#ffc93c'], [192, 64, '#ff8fb3'], [64, 192, '#5cc7bf'], [192, 192, '#fff3dc']].forEach(([x, y, c]) => (disc(g, c, x, y, 52), disc(g, '#8f73cf', x, y, 34), disc(g, c, x, y, 17)));
  }],
  crazystripes: [1.6, (g) => {
    fill(g, '#fff3dc');
    [['#ff9d5c', 0], ['#5cc7bf', 64], ['#ff8fb3', 128], ['#8f73cf', 192]].forEach(([c, x]) => {
      g.save();
      g.translate(x, 0);
      g.fillStyle = c;
      g.beginPath();
      for (let y = 0; y <= N; y += 4) g.lineTo(8 + Math.sin((y / N) * Math.PI * 4) * 8, y);
      for (let y = N; y >= 0; y -= 4) g.lineTo(44 + Math.sin((y / N) * Math.PI * 4) * 8, y);
      g.fill();
      g.restore();
    });
  }],
  bigdots: [1.7, (g) => {
    fill(g, '#fff3dc');
    [[0, 0, RED], [128, 0, TEAL], [64, 128, GOLD], [192, 128, PURPLE]].forEach(([x, y, c]) => wrap(g, () => disc(g, c, x + 32, y + 64, 40)));
  }],
  // The arcade: dark blue, with neon shapes and a grid that runs to the horizon
  arcadewall: [H, (g) => {
    fill(g, '#2b2f5e');
    [[40, 50, '#ff5fa2'], [168, 40, '#46d5e0'], [104, 104, '#ffd84a'], [224, 100, '#ff5fa2']].forEach(([x, y, c], i) => {
      if (i % 2) (disc(g, c, x, y, 25), disc(g, '#2b2f5e', x, y, 17));
      else (poly(g, c, [[x, y - 28], [x + 28, y + 22], [x - 28, y + 22]]), poly(g, '#2b2f5e', [[x, y - 12], [x + 14, y + 14], [x - 14, y + 14]]));
    });
    [[14, 110], [140, 72], [200, 60], [70, 20], [236, 34]].forEach(([x, y]) => fill(g, '#ffffff', x, y, 7, 7));
    fill(g, '#46d5e0', 0, 152, N, 6);
    fill(g, '#41317c', 0, 158, N, 98);
    for (let k = 0; k < 4; k++) fill(g, '#8a5fd0', k * 64 + 28, 158, 7, 98);
    [186, 220].forEach((y) => fill(g, '#8a5fd0', 0, y, N, 6));
  }],
  arcadefront: [H, (g) => {
    fill(g, '#ff8fb3');
    for (let k = 0; k < 4; k++) fill(g, k % 2 ? '#ffc93c' : '#46d5e0', k * 64 + 8, 60, 48, 48), fill(g, '#ffffff', k * 64 + 20, 72, 24, 24);
    fill(g, '#2b2f5e', 0, 0, N, 40);
    for (let k = 0; k < 8; k++) disc(g, '#fff2a8', k * 32 + 16, 20, 7);
    fill(g, '#6b4fa3', 0, 128, N, 128);
    for (let k = 0; k < 8; k++) fill(g, k % 2 ? '#7d61b8' : '#5d4394', k * 32, 128, 32, 128);
    fill(g, '#ffffff', 0, 122, N, 8);
  }],
  neoncarpet: [2, (g) => {
    fill(g, '#2f2a5c');
    const r = dice(77);
    for (let i = 0; i < 12; i++) {
      const [x, y, c] = [r() * N, r() * N, ['#ff5fa2', '#46d5e0', '#ffd84a', '#8a5fd0'][i % 4]];
      wrap(g, () => (i % 3 === 0 ? disc(g, c, x, y, 13) : i % 3 === 1 ? poly(g, c, [[x, y - 16], [x + 15, y + 11], [x - 15, y + 11]]) : fill(g, c, x, y, 30, 9)));
    }
  }],
  snackwall: [1.5, (g) => {
    fill(g, '#ffe9b8');
    [[64, 64], [192, 192]].forEach(([x, y]) => (disc(g, '#ffffff', x, y - 18, 34, 26), poly(g, RED, [[x - 34, y - 14], [x + 34, y - 14], [x + 22, y + 44], [x - 22, y + 44]]), fill(g, '#ffffff', x - 11, y - 14, 9, 58), fill(g, '#ffffff', x + 5, y - 14, 9, 58)));
    [[192, 64], [64, 192]].forEach(([x, y]) => (poly(g, '#d99a55', [[x - 22, y - 4], [x + 22, y - 4], [x, y + 52]]), disc(g, x > 100 ? PINK : TEAL, x, y - 18, 30, 28)));
  }],
  lemonchecks: [1.2, checks('#fffbe8', '#ffd75e')],
  moons: [2, (g) => {
    fill(g, '#4b3a8c');
    [[64, 64], [192, 192]].forEach(([x, y]) => (disc(g, '#ffd873', x, y, 40), disc(g, '#4b3a8c', x + 18, y - 8, 34)));
    [[192, 64, 26], [64, 192, 26], [128, 128, 12], [0, 128, 12], [128, 0, 12]].forEach(([x, y, s]) => wrap(g, () => star(g, '#fff3dc', x, y, s)));
  }],
  starcarpet: [2.2, (g) => {
    fill(g, '#8c2f52');
    [[0, 0], [128, 128]].forEach(([x, y]) => wrap(g, () => (disc(g, '#e0a13c', x, y, 52), disc(g, '#8c2f52', x, y, 43), star(g, '#e0a13c', x, y, 32, 8))));
    [[128, 0], [0, 128]].forEach(([x, y]) => wrap(g, () => star(g, '#c9566f', x, y, 38, 4)));
  }],

  // On the loose things
  popcornbox: [0, (g) => {
    fill(g, '#ffffff');
    [0, 1].forEach((k) => fill(g, RED, k * 128, 0, 64, N));
    disc(g, GOLD, 128, 140, 58, 46);
    word(g, 'POP', RED, 92, 122, 72, 38);
  }],
  fishbowl: [0, (g) => {
    fill(g, '#a8def2');
    fill(g, '#e8d49a', 0, 196, N, 60);
    [[90, 116, ORANGE], [196, 146, GOLD]].forEach(([x, y, c]) => (disc(g, c, x, y, 34, 21), poly(g, c, [[x + 26, y], [x + 58, y - 22], [x + 58, y + 22]]), disc(g, '#ffffff', x - 16, y - 5, 7), disc(g, INK, x - 17, y - 5, 3.5)));
    fill(g, '#3d9d6a', 20, 140, 10, 62);
    fill(g, '#3d9d6a', 38, 160, 10, 42);
  }],
  podium: [0, (g) => {
    fill(g, RED);
    star(g, GOLD, 128, 136, 88);
    fill(g, '#fff3dc', 0, 0, N, 22);
    fill(g, '#fff3dc', 0, 234, N, 22);
  }],
  wheel: [0, (g) => {
    fill(g, INK);
    disc(g, INK, 128, 128, 128);
    disc(g, GOLD, 128, 128, 106);
    disc(g, RED, 128, 128, 88);
    for (let k = 0; k < 4; k++) poly(g, GOLD, [[128 + Math.cos(k * 0.785 + 0.1) * 90, 128 + Math.sin(k * 0.785 + 0.1) * 90], [128 + Math.cos(k * 0.785 - 0.1) * 90, 128 + Math.sin(k * 0.785 - 0.1) * 90], [128 - Math.cos(k * 0.785 + 0.1) * 90, 128 - Math.sin(k * 0.785 + 0.1) * 90], [128 - Math.cos(k * 0.785 - 0.1) * 90, 128 - Math.sin(k * 0.785 - 0.1) * 90]]);
    disc(g, INK, 128, 128, 26);
  }],
  heavy: [0, (g) => (fill(g, '#fff3dc'), word(g, '100', INK, 40, 70, 176, 116))],
  jackbox: [0, (g) => {
    fill(g, RED);
    fill(g, TEAL, 16, 16, 224, 224);
    [[72, 72, GOLD], [184, 72, PINK], [72, 184, PINK], [184, 184, GOLD]].forEach(([x, y, c]) => disc(g, c, x, y, 30));
    star(g, '#ffffff', 128, 128, 48);
  }],
  ticketroll: [0, (g) => {
    fill(g, '#f3c98b');
    [112, 92, 72, 52].forEach((r, i) => disc(g, i % 2 ? '#fff3dc' : '#e2ab66', 128, 128, r));
    disc(g, INK, 128, 128, 26);
  }],
  ticket: [0, (g) => {
    fill(g, RED);
    fill(g, '#ff8a80', 22, 34, 212, 188);
    word(g, 'ADMIT', '#ffffff', 40, 62, 176, 56);
    word(g, 'ONE', '#ffffff', 68, 142, 120, 56);
  }],
  arrowsign: [0, (g) => {
    fill(g, GOLD);
    fill(g, RED, 14, 20, 228, 216);
    poly(g, '#ffffff', [[40, 96], [140, 96], [140, 56], [220, 128], [140, 200], [140, 160], [40, 160]]);
  }],
  popsign: [0, (g) => (fill(g, RED), fill(g, '#fff3dc', 24, 62, 208, 132), word(g, 'POP', RED, 52, 88, 152, 80))],
  poppile: [0, (g) => {
    const r = dice(6);
    fill(g, '#ffe9b0');
    for (let i = 0; i < 46; i++) disc(g, ['#fffbe8', '#ffd873', '#fff3cc'][i % 3], r() * N, 60 + r() * 200, 15 + r() * 9);
    fill(g, '#cfeefa', 0, 0, N, 62);
  }],
  mirror1: [0, (g) => {
    fill(g, '#bfe6f2');
    poly(g, '#dff5fb', [[30, 0], [96, 0], [0, 180], [0, 60]]);
    poly(g, '#dff5fb', [[150, 0], [180, 0], [40, N], [10, N]]);
    bud(g, 150, 170, 1.0, '#ffffff', INK);
    disc(g, '#ffffff', 150, 190, 74, 46);
    [128, 172].forEach((x) => disc(g, INK, x, 160, 5, 8));
  }],
  starcloth: [0, (g) => {
    fill(g, '#6b4fa3');
    [[64, 70], [192, 150]].forEach(([x, y]) => star(g, GOLD, x, y, 40));
    [[190, 50], [60, 176]].forEach(([x, y]) => star(g, '#fff3dc', x, y, 20));
    fill(g, GOLD, 0, 228, N, 28);
    for (let k = 0; k < 8; k++) disc(g, '#6b4fa3', k * 32 + 16, 228, 12, 10);
  }],

  // What's painted on everything else
  ringstar: [0, (g) => {
    fill(g, '#f0cd92');
    disc(g, '#e5bb78', 128, 128, 122);
    disc(g, '#f0cd92', 128, 128, 108);
    star(g, '#dba75f', 128, 128, 92);
  }],
  bunting: [0, (g) => {
    fill(g, '#fff3dc');
    [[0, RED], [128, TEAL]].forEach(([x, c]) => poly(g, c, [[x, 30], [x + 128, 30], [x + 64, 210]]));
    fill(g, NAVY, 0, 0, N, 32);
  }],
  stagecurtain: [0, (g) => {
    for (let k = 0; k < 10; k++) fill(g, k % 2 ? '#b8242f' : '#d8343f', k * 25.6, 0, 26, N);
    fill(g, '#1f2247', 88, 70, 80, 186);
    poly(g, '#b8242f', [[88, 70], [120, 70], [88, 220]]);
    poly(g, '#b8242f', [[168, 70], [136, 70], [168, 220]]);
    star(g, '#fff2a8', 128, 150, 18);
    for (let k = 0; k < 6; k++) disc(g, '#a01c27', k * 51.2, 54, 27, 34);
    fill(g, GOLD, 0, 0, N, 56);
    word(g, 'CIRCUS', RED, 48, 12, 160, 32);
    fill(g, GOLD, 0, 244, N, 12);
  }],
  lionposter: [0, poster('#f58a3c', 'ROAR!', 'TONIGHT', (g) => {
    for (let k = 0; k < 12; k++) disc(g, '#a8562a', 128 + Math.cos(k * 0.5236) * 56, 130 + Math.sin(k * 0.5236) * 56, 24);
    disc(g, '#f0b552', 128, 130, 56);
    [-38, 38].forEach((a) => disc(g, '#f0b552', 128 + a, 86, 15));
    disc(g, '#fff3dc', 128, 154, 30, 22);
    poly(g, INK, [[114, 136], [142, 136], [128, 152]]);
    disc(g, '#8a2f2a', 128, 170, 14, 9);
    [-22, 22].forEach((a) => disc(g, INK, 128 + a, 118, 7, 9));
  })],
  clownposter: [0, poster('#5cc7bf', 'CLOWNS', 'HA HA HA', (g) => clownFace(g, 128, 156, 0.9))],
  acrobatposter: [0, poster('#8f73cf', 'WOW!', 'NO NET', (g) => {
    fill(g, '#ffffff', 70, 44, 4, 70);
    fill(g, '#ffffff', 182, 44, 4, 70);
    fill(g, GOLD, 60, 112, 136, 8);
    disc(g, PINK, 128, 166, 20, 34);
    [-14, 14].forEach((a) => (poly(g, PINK, [[128 + a, 150], [128 + a * 3.4, 114], [128 + a * 3.9, 120], [128 + a * 1.6, 160]]), poly(g, PINK, [[128 + a * 0.4, 190], [128 + a * 2.6, 212], [128 + a * 1.7, 216], [128, 198]])));
    disc(g, '#ffe0c2', 128, 124, 19);
    disc(g, '#8a5a36', 128, 113, 18, 12);
  })],
  diamondband: [0, (g) => (fill(g, RED), poly(g, GOLD, [[128, 20], [230, 128], [128, 236], [26, 128]]))],
  ridefloor: [0, (g) => {
    fill(g, '#c98f5a');
    [118, 96, 74, 52].forEach((r, i) => disc(g, i % 2 ? '#c98f5a' : '#b87c48', 128, 128, r));
    for (let k = 0; k < 8; k++) star(g, GOLD, 128 + Math.cos(k * 0.785) * 107, 128 + Math.sin(k * 0.785) * 107, 8);
  }],
  ridemirrors: [0, (g) => {
    fill(g, '#fff3dc');
    fill(g, GOLD, 0, 0, 20, N);
    fill(g, RED, 44, 26, 188, 204);
    disc(g, GOLD, 138, 100, 74);
    disc(g, '#bfe6f2', 138, 100, 62);
    poly(g, '#e6f7fc', [[118, 46], [148, 46], [104, 148], [84, 130]]);
    star(g, GOLD, 138, 204, 20);
  }],
  riderim: [0, (g) => {
    fill(g, '#fff3dc');
    disc(g, RED, 128, 20, 128, 190);
    disc(g, GOLD, 128, 90, 44, 50);
    fill(g, GOLD, 0, 0, N, 24);
  }],
  pinkawning: [0, awning('#ff8fb3')],
  tealawning: [0, awning('#2fa8a0')],
  blueawning: [0, awning('#3f7fc4')],
  purpleawning: [0, awning('#6b4fa3')],
  cottonsign: [0, (g) => {
    fill(g, '#ffd9e8');
    [[48, 90], [208, 90]].forEach(([x, y]) => (poly(g, '#ffffff', [[x - 12, y + 30], [x + 12, y + 30], [x, y + 110]]), disc(g, '#ff8fb3', x, y, 38, 42)));
    word(g, 'SWEET', RED, 92, 62, 74, 40);
    star(g, GOLD, 128, 160, 34);
  }],
  ridetickets: [0, sign(NAVY, GOLD, [['RIDES', '#ffd873', 56, 36, 144, 40], ['1', '#ffffff', 60, 100, 24, 44], ['TICKET', PINK, 104, 104, 104, 36], ['HOLD ON!', '#ffffff', 48, 176, 160, 30]])],
  wavymirror1: [0, (g) => {
    fill(g, '#bfe6f2');
    [30, 110, 190].forEach((y, i) => wave(g, i % 2 ? '#d7f1fa' : '#a8d9ea', y, 34, 12, 1, i));
    // Thin in the middle, wide at both ends
    disc(g, '#ffffff', 128, 66, 52, 34);
    disc(g, '#ffffff', 128, 128, 20, 60);
    disc(g, '#ffffff', 128, 204, 58, 36);
    [104, 152].forEach((x) => (disc(g, '#ffffff', x, 26, 12, 26), disc(g, INK, x, 64, 7, 5)));
    disc(g, INK, 128, 80, 12, 4);
  }],
  wavymirror2: [0, (g) => {
    fill(g, '#cfe3f7');
    [20, 100, 180].forEach((y, i) => wave(g, i % 2 ? '#e3f0fb' : '#b5d1ee', y, 36, 14, 1, i * 2));
    // As tall as a tree, with a big belly
    disc(g, '#ffffff', 128, 156, 76, 58);
    disc(g, '#ffffff', 128, 78, 26, 58);
    [116, 140].forEach((x) => (disc(g, '#ffffff', x, 18, 7, 22), disc(g, INK, x, 56, 4, 9)));
    disc(g, INK, 128, 80, 8, 4);
  }],
  spiral: [0, (g) => (fill(g, '#fff3dc'), swirl(g, '#fff3dc', '#d8343f', 128, 128, 6.2, 20), disc(g, NAVY, 128, 128, 12))],
  upsidedown: [0, (g) => {
    fill(g, '#ffd873');
    fill(g, '#7fb069', 0, 0, N, 60);
    disc(g, '#ffffff', 70, 214, 34, 16);
    g.save();
    g.translate(128, 128);
    g.rotate(Math.PI);
    bud(g, 0, 4, 1.05, '#5cc7bf', INK);
    g.restore();
  }],
  ballpit: [0, (g) => {
    const r = dice(9);
    fill(g, NAVY);
    for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) disc(g, COLORS[Math.floor(r() * 7)], i * 30 + (j % 2) * 15, j * 30 + 8, 17);
  }],
  facemirror: [0, (g) => {
    fill(g, '#bfe6f2');
    poly(g, '#e6f7fc', [[40, 0], [120, 0], [0, 190], [0, 70]]);
    clownFace(g, 142, 160, 0.86);
  }],
  stardoors: [0, (g) => {
    fill(g, '#6b4fa3');
    [[12, 0], [132, 0]].forEach(([x]) => (fill(g, '#7d61b8', x, 14, 112, 228), star(g, GOLD, x + 56, 90, 40), star(g, PINK, x + 56, 184, 24)));
    fill(g, GOLD, 114, 116, 8, 34);
    fill(g, GOLD, 134, 116, 8, 34);
  }],
  starrug: [0, (g) => {
    fill(g, RED);
    fill(g, '#fff3dc', 14, 14, 228, 228);
    fill(g, NAVY, 26, 26, 204, 204);
    star(g, GOLD, 128, 134, 92);
    [[52, 52], [204, 52], [52, 204], [204, 204]].forEach(([x, y]) => disc(g, PINK, x, y, 14));
  }],
  masks: [0, (g) => {
    fill(g, '#2fa8a0');
    [[84, 104, '#ffd873', 1], [172, 152, '#ff8fb3', -1]].forEach(([x, y, c, up]) => {
      disc(g, c, x, y, 54, 64);
      [-20, 20].forEach((a) => disc(g, INK, x + a, y - 16, 10, 13));
      disc(g, INK, x, y + (up > 0 ? 22 : 36), 28, 18);
      disc(g, c, x, y + (up > 0 ? 12 : 46), 30, 17);
    });
  }],
  boothfront: [0, (g) => {
    fill(g, '#fff3dc');
    fill(g, RED, 0, 0, 85, N);
    fill(g, GOLD, 170, 0, 86, N);
    fill(g, NAVY, 0, 0, N, 26);
    fill(g, NAVY, 0, 230, N, 26);
    star(g, NAVY, 128, 128, 34);
  }],
  boothwaves: [0, (g) => {
    fill(g, '#cfeefa');
    wave(g, '#5fb8e0', 90, 180, 18, 2);
    wave(g, '#3f7fc4', 150, 120, 18, 2, 1.5);
    disc(g, GOLD, 128, 84, 30, 20);
    disc(g, GOLD, 148, 60, 16);
    poly(g, ORANGE, [[162, 58], [178, 62], [162, 67]]);
    disc(g, INK, 152, 56, 3);
  }],
  prizewall: [0, (g) => {
    fill(g, '#ffd9e8');
    [84, 168, 252].forEach((y) => fill(g, '#8a5a33', 0, y, N, 10));
    [[34, 38, '#b48be0'], [128, 206, '#7ccf8a'], [214, 122, '#f2c14e']].forEach(([x, y, c]) => bearShape(g, c, x, y, 0.92));
    [[106, 52, GOLD], [30, 136, PINK], [204, 220, GOLD]].forEach(([x, y, c]) => (disc(g, c, x, y + 8, 28, 20), disc(g, c, x + 14, y - 16, 15), poly(g, ORANGE, [[x + 26, y - 20], [x + 40, y - 15], [x + 26, y - 9]]), disc(g, INK, x + 17, y - 20, 3)));
    [[180, 52], [118, 136], [40, 220]].forEach(([x, y]) => (disc(g, RED, x, y, 27), poly(g, '#ffffff', [[x - 9, y - 26], [x + 9, y - 26], [x + 9, y + 26], [x - 9, y + 26]])));
    star(g, TEAL, 236, 52, 18);
  }],
  signrings: [0, sign(RED, GOLD, [['RING', '#ffffff', 60, 44, 136, 70], ['TOSS', '#ffd873', 60, 142, 136, 70]])],
  signdarts: [0, sign('#1f7a74', GOLD, [['POP A', '#ffffff', 52, 44, 152, 70], ['BALLOON', '#ffd873', 32, 142, 192, 70]])],
  signducks: [0, sign(BLUE, GOLD, [['LUCKY', '#ffffff', 48, 44, 160, 70], ['DUCKS', '#ffd873', 48, 142, 160, 70]])],
  // Balloons to throw darts at
  balloonwall: [0, (g) => {
    fill(g, NAVY);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) {
      const [x, y] = [21 + i * 42.6, 40 + j * 42];
      disc(g, COLORS[(i * 2 + j * 3) % 7], x, y, 16, 18);
      disc(g, '#ffffff', x - 5, y - 6, 3.5, 5);
    }
    fill(g, '#8a5a33', 0, 196, N, 60);
  }],
  signcans: [0, sign(PURPLE, GOLD, [['KNOCK', '#ffffff', 44, 44, 168, 70], ['EM DOWN', '#ffd873', 32, 142, 192, 70]])],
  strikerboard: [0, (g) => {
    fill(g, '#fff3dc');
    ['#d8343f', '#f58a3c', '#ffc93c', '#8ccf6a', '#5cc7bf'].forEach((c, k) => fill(g, c, 20, 30 + k * 44, 216, 40));
    fill(g, INK, 116, 20, 24, 230);
    ['100', '80', '60', '40', '20'].forEach((t, k) => word(g, t, '#ffffff', 30, 42 + k * 44, t.length * 22, 18));
    disc(g, RED, 128, 178, 20, 8);
    star(g, GOLD, 128, 16, 16);
  }],
  // Put your face in it: a strong man with a hole for a head
  strongman: [0, (g) => {
    fill(g, '#ffb38a');
    fill(g, '#7fb069', 0, 206, N, 50);
    fill(g, INK, 20, 50, 216, 8);
    [36, 220].forEach((x) => (disc(g, INK, x, 54, 34), word(g, '100', '#ffffff', x - 17, 47, 34, 14)));
    [-1, 1].forEach((a) => (poly(g, '#ffe0c2', [[128 + a * 34, 118], [128 + a * 74, 58], [128 + a * 90, 62], [128 + a * 48, 146]]), poly(g, INK, [[128 + a * 4, 196], [128 + a * 28, 196], [128 + a * 30, 244], [128 + a * 10, 244]])));
    disc(g, '#ffe0c2', 128, 132, 46, 36);
    poly(g, RED, [[90, 142], [166, 142], [158, 206], [98, 206]]);
    fill(g, GOLD, 96, 182, 64, 14);
    disc(g, '#ffe0c2', 128, 84, 32, 32);
    disc(g, NAVY, 128, 84, 23, 25);
  }],
  coinslot: [0, (g) => {
    fill(g, '#ffffff');
    fill(g, '#b9b9c4', 28, 40, 200, 190);
    fill(g, INK, 40, 52, 176, 166);
    [84, 172].forEach((x) => (fill(g, '#dfe6ec', x - 24, 76, 48, 64), fill(g, INK, x - 3, 88, 6, 34)));
    fill(g, GOLD, 60, 168, 136, 26);
  }],
  gametitle: [0, (g) => {
    fill(g, '#ff5fa2');
    fill(g, '#ffd84a', 0, 0, N, 30);
    fill(g, '#ffd84a', 0, 226, N, 30);
    word(g, 'PLAY!', '#ffffff', 34, 72, 188, 112);
  }],
  // Three games of our own: falling stars, a race, and a Bud that jumps
  game1: [0, game('#141a45', (g) => {
    [[40, 40], [200, 60], [120, 90], [70, 140], [220, 150], [30, 200]].forEach(([x, y], i) => star(g, ['#ffd84a', '#ff5fa2', '#46d5e0'][i % 3], x, y, 15));
    pixels(g, '#ffffff', 96, 182, 12, ['..#..', '.###.', '#####', '#.#.#']);
    [[122, 130], [122, 158]].forEach(([x, y]) => fill(g, '#ffd84a', x, y, 8, 16));
    word(g, '9250', '#46d5e0', 158, 20, 78, 18);
  })],
  game2: [0, game('#3d9d6a', (g) => {
    poly(g, '#555d6b', [[100, 90], [156, 90], [240, 246], [16, 246]]);
    [[128, 100, 5, 16], [128, 134, 8, 24], [128, 184, 12, 40]].forEach(([x, y, w, h]) => fill(g, '#ffffff', x - w / 2, y, w, h));
    fill(g, '#7fd0ff', 0, 10, N, 80);
    disc(g, '#ffd84a', 200, 44, 20);
    pixels(g, '#ff5a45', 58, 190, 11, ['.####.', '######', '#.##.#']);
    pixels(g, '#ffd84a', 150, 128, 8, ['.##.', '####']);
  })],
  game3: [0, game('#6b4fd0', (g) => {
    [[0, 206, 110], [146, 206, 110], [60, 140, 80], [170, 96, 70]].forEach(([x, y, w]) => (fill(g, '#ffd84a', x, y, w, 14), fill(g, '#c98f2a', x, y + 14, w, 12)));
    bud(g, 96, 106, 0.5, '#ffffff', INK);
    [[190, 70], [214, 70], [40, 180], [200, 180]].forEach(([x, y]) => disc(g, '#ff5fa2', x, y, 9));
    word(g, 'LV 3', '#ffffff', 20, 24, 74, 20);
  })],
  clawtoys: [0, (g) => {
    fill(g, '#d5f2fb');
    fill(g, '#8794a6', 122, 0, 12, 60);
    poly(g, '#8794a6', [[104, 60], [152, 60], [168, 104], [156, 108], [142, 74], [114, 74], [100, 108], [88, 104]]);
    [[40, 196, '#b48be0'], [120, 206, '#ff9d5c'], [204, 194, '#7ccf8a'], [80, 238, '#ff8fb3'], [168, 240, '#5fb8e0']].forEach(([x, y, c]) => bearShape(g, c, x, y - 12, 1.05));
  }],
  arcadesign: [0, (g) => (fill(g, '#1f2247'), fill(g, '#ff5fa2', 8, 20, 240, 216), fill(g, '#1f2247', 14, 40, 228, 176), word(g, 'ARCADE', '#46d5e0', 32, 70, 192, 116))],
  traincab: [0, (g) => {
    fill(g, RED);
    fill(g, GOLD, 14, 14, 228, 8);
    fill(g, GOLD, 14, 234, 228, 8);
    [[34, 46], [138, 46]].forEach(([x, y]) => (fill(g, GOLD, x - 6, y - 6, 96, 96), fill(g, '#bfe6f2', x, y, 84, 84)));
    word(g, 'NO 7', GOLD, 68, 168, 120, 44);
  }],
  wagonside: [0, (g) => {
    fill(g, TEAL);
    fill(g, GOLD, 10, 14, 236, 228);
    fill(g, '#ffb38a', 20, 24, 216, 208);
    fill(g, '#e2b878', 20, 180, 216, 52);
    // The rest of a giraffe
    disc(g, '#f2c14e', 128, 128, 54, 34);
    [[90, 140], [108, 146], [150, 146], [168, 140]].forEach(([x, y]) => fill(g, '#f2c14e', x - 6, y, 12, 66));
    [[104, 118, 11], [134, 112, 13], [154, 134, 10], [120, 142, 9]].forEach(([x, y, r]) => disc(g, '#a8703e', x, y, r));
    fill(g, '#f2c14e', 116, 20, 24, 90);
    [[122, 44, 7], [134, 74, 8]].forEach(([x, y, r]) => disc(g, '#a8703e', x, y, r));
  }],
  giraffe: [0, (g) => {
    fill(g, '#f2c14e');
    [[50, 50, 34], [170, 80, 38], [90, 170, 40], [214, 196, 30], [30, 226, 22]].forEach(([x, y, r]) => disc(g, '#a8703e', x, y, r, r * 0.85));
  }],
  snackfront: [0, (g) => {
    fill(g, '#ffffff');
    fill(g, BLUE, 0, 0, 128, N);
    fill(g, GOLD, 0, 0, N, 22);
    disc(g, '#fff3dc', 64, 134, 44);
    poly(g, RED, [[40, 130], [88, 130], [80, 172], [48, 172]]);
    disc(g, '#ffe9b0', 64, 122, 26, 14);
    poly(g, '#d99a55', [[166, 132], [218, 132], [192, 204]]);
    disc(g, PINK, 192, 116, 30);
  }],
  sodataps: [0, (g) => {
    fill(g, TEAL);
    ['#d8343f', '#ffc93c', '#8ccf6a'].forEach((c, k) => (fill(g, c, 18 + k * 78, 30, 64, 88), fill(g, '#ffffff', 34 + k * 78, 52, 32, 40), fill(g, INK, 44 + k * 78, 118, 12, 26)));
    fill(g, INK, 10, 196, 236, 44);
  }],
  foodmenu: [0, (g) => {
    fill(g, NAVY);
    word(g, 'YUM YUM', '#ffd873', 44, 18, 168, 34);
    [['HOT DOG', '3'], ['POPCORN', '2'], ['ICE CREAM', '4'], ['SODA', '1']].forEach(([t, p], k) => {
      word(g, t, '#ffffff', 26, 76 + k * 42, t.length * 17, 22);
      word(g, p, PINK, 206, 74 + k * 42, 18, 26);
    });
  }],
  tabletop: [0, (g) => {
    fill(g, '#fff3dc');
    for (let k = 0; k < 12; k += 2) poly(g, '#ffd75e', [[128, 128], [128 + Math.cos(k * 0.5236) * 190, 128 + Math.sin(k * 0.5236) * 190], [128 + Math.cos((k + 1) * 0.5236) * 190, 128 + Math.sin((k + 1) * 0.5236) * 190]]);
    disc(g, '#ffffff', 128, 128, 30);
  }],
  conepicture: [0, (g) => {
    fill(g, '#a8dfe0');
    poly(g, '#d99a55', [[84, 122], [172, 122], [128, 244]]);
    [[104, 140, 128, 216], [152, 140, 128, 216]].forEach(([x, y, a, c]) => poly(g, '#b87c3c', [[x - 3, y], [x + 3, y], [a + 2, c], [a - 2, c]]));
    disc(g, '#8a5236', 96, 98, 40);
    disc(g, '#ffffff', 160, 98, 40);
    disc(g, '#ff8fb3', 128, 58, 42);
    disc(g, RED, 128, 16, 13);
  }],
  popcornpicture: [0, (g) => {
    fill(g, '#ffd9e8');
    [[90, 84], [128, 62], [166, 84], [106, 100], [150, 100], [128, 92], [76, 108], [180, 108]].forEach(([x, y], i) => disc(g, i % 2 ? '#fffbe8' : '#ffe08a', x, y, 28));
    poly(g, '#ffffff', [[62, 112], [194, 112], [172, 238], [84, 238]]);
    [[62, 112, 88, 101], [115, 141, 119, 137], [167, 194, 155, 172]].forEach(([a, c, d, e]) => poly(g, RED, [[a, 112], [c, 112], [e, 238], [d, 238]]));
  }],
  ticketwindow: [0, (g) => {
    fill(g, NAVY);
    fill(g, '#ffe9b0', 26, 26, 204, 204);
    bud(g, 128, 172, 1.25, '#5cc7bf', INK);
    fill(g, RED, 74, 36, 108, 18);
    fill(g, RED, 92, 20, 72, 22);
    fill(g, '#8a5a33', 26, 198, 204, 32);
    fill(g, '#fff3dc', 92, 186, 72, 14);
  }],
  ticketsign: [0, (g) => (fill(g, RED), fill(g, GOLD, 0, 0, N, 26), fill(g, GOLD, 0, 230, N, 26), word(g, 'TICKETS', '#ffffff', 28, 66, 200, 124))],
  // The way in from the street: two towers with an arch, and stars in it
  bigentrance: [0, (g) => {
    fill(g, '#6a55b8');
    fill(g, '#f0919b', 0, 150, N, 106);
    [[14, RED], [186, RED]].forEach(([x, c]) => {
      fill(g, '#fff3dc', x, 64, 56, 192);
      [0, 2].forEach((k) => fill(g, c, x + k * 18.7, 64, 18.7, 192));
      poly(g, GOLD, [[x - 8, 66], [x + 28, 8], [x + 64, 66]]);
    });
    fill(g, NAVY, 70, 60, 116, 50);
    word(g, 'EXIT', '#ffd873', 84, 72, 88, 26);
    [0, 1, 2, 3].forEach((k) => fill(g, k % 2 ? '#e2b878' : '#d8a866', 70 + k * 29, 110, 29, 146));
    fill(g, GOLD, 122, 168, 12, 24);
    fill(g, '#8a5a33', 126.5, 110, 3, 146);
    [[90, 26], [128, 38], [166, 26]].forEach(([x, y]) => star(g, '#fff2a8', x, y, 10));
  }],
  carnivalsign: [0, (g) => {
    fill(g, GOLD);
    fill(g, RED, 4, 24, 248, 208);
    word(g, 'CARNIVAL', '#fff3dc', 34, 62, 188, 132);
    [18, 238].forEach((x) => star(g, GOLD, x, 128, 13));
  }],
  zodiac: [0, (g) => {
    fill(g, '#3a2a66');
    disc(g, GOLD, 128, 128, 116);
    disc(g, '#3a2a66', 128, 128, 108);
    disc(g, GOLD, 128, 128, 72);
    disc(g, '#4b3a8c', 128, 128, 66);
    for (let k = 0; k < 12; k++) (k % 2 ? star(g, '#ffffff', 128 + Math.cos(k * 0.5236) * 90, 128 + Math.sin(k * 0.5236) * 90, 12) : disc(g, PINK, 128 + Math.cos(k * 0.5236) * 90, 128 + Math.sin(k * 0.5236) * 90, 8));
    star(g, GOLD, 128, 128, 56, 8);
    disc(g, '#ffe9b0', 128, 128, 24);
  }],
  tarot1: [0, tarot('#2b2f5e', 'THE SUN', (g) => {
    star(g, GOLD, 128, 112, 78, 12);
    disc(g, '#ffe9b0', 128, 112, 40);
    [-14, 14].forEach((a) => disc(g, INK, 128 + a, 106, 4, 6));
    disc(g, RED, 128, 124, 14, 8);
    disc(g, '#ffe9b0', 128, 119, 15, 7);
  })],
  tarot2: [0, tarot('#5a2f6b', 'THE MOON', (g) => {
    disc(g, '#ffe9b0', 120, 112, 62);
    disc(g, '#5a2f6b', 148, 98, 54);
    [[176, 74, 14], [190, 130, 10], [150, 150, 9]].forEach(([x, y, r]) => star(g, '#ffffff', x, y, r));
  })],
  tarot3: [0, tarot('#1f6b66', 'THE HAND', (g) => {
    disc(g, '#ffe0c2', 128, 142, 38, 40);
    [[98, 98, -0.3], [114, 80, -0.1], [134, 76, 0.05], [154, 86, 0.2]].forEach(([x, y, a]) => disc(g, '#ffe0c2', x, y, 9, 32, a));
    disc(g, '#ffe0c2', 170, 132, 9, 26, 0.9);
    disc(g, '#ffffff', 128, 142, 24, 14);
    disc(g, PURPLE, 128, 142, 11);
    disc(g, INK, 128, 142, 5);
  })],
  potionshelf: [0, (g) => {
    fill(g, '#3a2452');
    [84, 168, 252].forEach((y) => fill(g, '#8a5a33', 0, y, N, 10));
    [[34, 84, '#57c785', 0], [92, 84, '#ff8fb3', 1], [150, 84, '#ffd873', 0], [214, 84, '#5fb8e0', 1], [40, 168, '#ff9d5c', 1], [104, 168, '#8f73cf', 0], [168, 168, '#57c785', 1], [222, 168, '#ff5a45', 0], [34, 252, '#5fb8e0', 0], [98, 252, '#ffd873', 1], [158, 252, '#ff8fb3', 0], [220, 252, '#8f73cf', 1]].forEach(([x, y, c, tall]) => bottle(g, c, x, y, 0.92, tall));
  }],
  balloonstripes: [0, (g) => [RED, GOLD, TEAL, '#fff3dc'].forEach((c, k) => fill(g, c, k * 64, 0, 64, N))],
});
