// The zoo: a savanna with a lion rock, a monkey house, birds in a greenhouse, penguins, fish as big as a door, a farm with
// animals to pet, and a doctor for all of them. Floor plan (28 x 20 meters):
//
//   savanna          | monkey house | bird house | reptile house
//   penguins   | plaza with a fountain    | aquarium
//   farm       | gift shop | way in        | animal doctor
import { building } from './building.js';
import { outdoors } from './outdoors.js';
import { N, addPatterns, across, checks, cloud, dice, disc, fill, poly, star, word, wrap } from './textures.js';
import * as T from './things.js';

const H = 3.2;
const paper = (tex, color = '#ffffff') => ({ tex, color, world: true });
const picture = (tex) => ({ tex, color: '#ffffff', fit: true });
const glow = (color) => ({ tex: 'plain', color, glow: true });
const lit = (tex) => ({ tex, color: '#ffffff', fit: true, glow: true });
const unseen = { solid: false };
const sides = [-1, 1];
const RED = '#d9463f';
const ORANGE = '#f08a3c';
const YELLOW = '#ffcf3f';
const GREEN = '#4f9d57';
const LIME = '#8ccf5e';
const TEAL = '#2f9d9a';
const BLUE = '#3f8fd2';
const NAVY = '#1f3a63';
const PINK = '#ff93ab';
const CREAM = '#fff4dd';
const SAND = '#e9cd97';
const STONE = '#a9a49a';
const BROWN = '#8a5a33';
const FUR = '#a8703e';
const INK = '#2b2b2f';
const WOOD = { tex: 'wood', color: '#c08a55' };
const DARK = { tex: 'wood', color: '#7b4a2d' };
const LEAVES = { tex: 'bush', color: '#ffffff' };
const PRINT = (tex, u = 2, v = 1) => ({ tex, color: '#ffffff', fit: [u, v] });

const ROOMS = [
  { id: 'savanna', name: 'Savanna', x0: 0, x1: 11, z0: 0, z1: 8, open: true, wall: paper('savannawall'), floor: paper('drygrass') },
  { id: 'monkeys', name: 'Monkey house', x0: 11, x1: 17.5, z0: 0, z1: 8, wall: paper('junglewall'), front: paper('bamboo'), floor: paper('junglefloor'), ceiling: paper('canopy'), trim: BROWN },
  { id: 'birds', name: 'Bird house', x0: 17.5, x1: 22.5, z0: 0, z1: 8, wall: paper('greenhouse'), front: paper('birdfront'), floor: paper('mosaic'), ceiling: paper('glassroof'), trim: '#ffffff' },
  { id: 'reptiles', name: 'Reptile house', x0: 22.5, x1: 28, z0: 0, z1: 8, wall: paper('scales'), floor: paper('sandtiles'), ceiling: '#d8c79a', trim: '#8a6a3a' },
  { id: 'penguins', name: 'Penguin beach', x0: 0, x1: 7.5, z0: 8, z1: 14, open: true, wall: paper('icebergs'), floor: paper('icefloor') },
  { id: 'plaza', name: 'Plaza', x0: 7.5, x1: 20.5, z0: 8, z1: 14, open: true, wall: paper('zoowall'), floor: paper('pawpath') },
  { id: 'aquarium', name: 'Aquarium', x0: 20.5, x1: 28, z0: 8, z1: 14, wall: paper('deepsea'), front: paper('aquafront'), floor: paper('seafloor'), ceiling: '#1b3f6e', trim: '#5fc7e0' },
  { id: 'farm', name: 'Farm', x0: 0, x1: 8, z0: 14, z1: 20, open: true, wall: paper('farmland'), floor: paper('farmyard') },
  { id: 'shop', name: 'Gift shop', x0: 8, x1: 13.5, z0: 14, z1: 20, wall: paper('pawstripes'), front: paper('shopfront'), floor: paper('zebrafloor'), ceiling: '#fff7e6', trim: '#ffffff' },
  { id: 'entrance', name: 'Way in', x0: 13.5, x1: 20.5, z0: 14, z1: 20, open: true, busy: true, wall: paper('zoowall'), floor: paper('pawpath') },
  { id: 'doctor', name: 'Animal doctor', x0: 20.5, x1: 28, z0: 14, z1: 20, wall: paper('vetwall'), front: paper('vetfront'), floor: paper('mintchecks'), ceiling: '#f4fbf8', trim: TEAL },
];
const POLES = { high: 1.9, look: paper('bamboo'), top: BROWN };
const LINKS = [
  ['savanna', 'monkeys', [[2.6, 4.2, 2.3]]],
  ['savanna', 'penguins', [[2.8, 4.6]], { look: paper('rocks') }],
  ['savanna', 'plaza', [[8.3, 10.2]], POLES],
  ['monkeys', 'birds', [[4.8, 6.2]]],
  ['monkeys', 'plaza', [[13.4, 15.2, 2.3]]],
  ['birds', 'reptiles', [[1.8, 3.2]]],
  ['birds', 'plaza', [[18.3, 19.7]]],
  ['reptiles', 'aquarium', [[24.6, 26.0]]],
  ['penguins', 'plaza', [[10.0, 12.0]], { look: paper('rocks') }],
  ['penguins', 'farm', [[3.2, 4.8]], { look: paper('rocks') }],
  ['plaza', 'aquarium', [[10.3, 11.9, 2.3]]],
  ['plaza', 'shop', [[10.0, 11.6, 2.3]]],
  ['plaza', 'entrance', [[15.0, 19.0]], POLES],
  ['farm', 'shop', [[16.4, 17.8]]],
  ['shop', 'entrance', [[16.4, 17.8]]],
  ['entrance', 'doctor', [[15.6, 17.0]]],
  ['aquarium', 'doctor', [[23.6, 25.0]]],
];

// ---------------------------------------------------------------- what's loose

const eyes = (f, y, z, apart, r = 0.022) => sides.forEach((a) => f.ball(a * apart, y, z, r, INK, unseen));
const palm = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.36, ORANGE, { r2: 0.26 });
  f.cyl(0, 0.34, 0, 0.06, 0.62, BROWN, { r2: 0.045 });
  for (let k = 0; k < 6; k++) f.ball(Math.cos(k * 1.047) * 0.21, 1.02 + (k % 2) * 0.07, Math.sin(k * 1.047) * 0.21, 0.2, LEAVES, { ...unseen, squash: 0.35, sides: 10 });
  f.ball(0, 1.12, 0, 0.16, LEAVES, { ...unseen, squash: 0.6 });
};
const tulips = (f) => {
  f.box(0, 0, 0, 0.62, 0.3, 0.34, PRINT('bamboo', 2, 1));
  f.box(0, 0.3, 0, 0.54, 0.02, 0.26, '#5f3b22', unseen);
  [[-0.2, 0.05, RED], [-0.07, -0.06, YELLOW], [0.07, 0.06, PINK], [0.2, -0.04, RED]].forEach(([x, z, c], i) => {
    f.cyl(x, 0.3, z, 0.014, 0.24 + (i % 2) * 0.07, GREEN, unseen);
    f.ball(x, 0.6 + (i % 2) * 0.07, z, 0.07, c, { ...unseen, squash: 1.35 });
    f.ball(x + 0.05, 0.38, z, 0.06, GREEN, { ...unseen, squash: 1.7 });
  });
  f.bump(0, 0.3, 0, 0.5, 0.36, 0.2);
};
const grass = (f) => {
  f.ball(0, 0.1, 0, 0.3, SAND, { squash: 0.4 });
  [[0, 0, 0.62], [0.13, 0.05, 0.5], [-0.13, 0.03, 0.54], [0.04, -0.13, 0.46], [-0.06, 0.14, 0.44], [0.18, -0.08, 0.36], [-0.19, -0.08, 0.38]].forEach(([x, z, h], i) => f.cyl(x, 0.12, z, 0.06, h, i % 2 ? '#c9a24a' : '#a9b04a', { ...unseen, r2: 0.004, sides: 6 }));
  f.bump(0, 0.1, 0, 0.36, 0.46, 0.3);
};
const flamingo = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.05, GREEN);
  sides.forEach((a) => f.cyl(a * 0.06, 0.05, 0, 0.016, 0.55, '#ff6f91', { ...unseen, sides: 6 }));
  f.ball(0, 0.7, -0.03, 0.2, PINK, { squash: 0.85 });
  f.ball(0, 0.75, -0.2, 0.1, '#ff7a98', unseen);
  sides.forEach((a) => f.ball(a * 0.15, 0.71, -0.05, 0.12, '#ff7a98', { ...unseen, squash: 0.8 }));
  [[0.83, 0.15, 0.065], [0.94, 0.2, 0.055], [1.05, 0.2, 0.05], [1.16, 0.16, 0.05]].forEach(([y, z, r]) => f.ball(0, y, z, r, PINK, unseen));
  f.ball(0, 1.25, 0.18, 0.08, PINK);
  f.box(0, 1.2, 0.26, 0.045, 0.06, 0.08, CREAM, unseen);
  f.box(0, 1.16, 0.3, 0.05, 0.07, 0.05, INK, unseen);
  eyes(f, 1.28, 0.23, 0.05, 0.014);
  f.bump(0, 0.05, 0, 0.2, 0.55, 0.16);
};
const parrot = (body, wing) => (f) => {
  f.cyl(0, 0, 0, 0.2, 0.05, DARK);
  f.cyl(0, 0.05, 0, 0.03, 0.72, WOOD);
  f.log(0, 0.8, 0, 0.03, 0.56, 'x', WOOD, unseen);
  f.ball(0, 0.98, 0, 0.13, body, { squash: 1.35 });
  f.ball(0, 0.98, 0.05, 0.1, YELLOW, { ...unseen, squash: 1.2 });
  f.ball(0, 1.22, 0.03, 0.105, body);
  f.box(0, 0.58, -0.12, 0.1, 0.32, 0.05, wing, unseen);
  sides.forEach((a) => {
    f.ball(a * 0.12, 0.98, -0.01, 0.07, wing, { ...unseen, squash: 2 });
    f.ball(a * 0.06, 1.24, 0.1, 0.035, '#ffffff', unseen);
    f.ball(a * 0.065, 1.245, 0.128, 0.017, INK, unseen);
  });
  f.ball(0, 1.19, 0.14, 0.05, INK, { ...unseen, squash: 1.1 });
};
const owl = (f) => {
  f.cyl(0, 0, 0, 0.23, 0.34, BROWN, { cap: picture('treerings') });
  f.ball(0, 0.56, 0, 0.2, FUR, { squash: 1.2 });
  f.ball(0, 0.53, 0.07, 0.15, '#f0d9b0', { ...unseen, squash: 1.2 });
  f.ball(0, 0.82, 0, 0.17, FUR, { squash: 0.9 });
  sides.forEach((a) => {
    f.ball(a * 0.075, 0.84, 0.125, 0.075, '#ffffff', { ...unseen, squash: 1 });
    f.ball(a * 0.07, 0.84, 0.19, 0.03, INK, unseen);
    f.cyl(a * 0.11, 0.92, 0, 0.055, 0.12, FUR, { ...unseen, r2: 0.005, sides: 6 });
    f.ball(a * 0.19, 0.56, 0, 0.09, BROWN, { ...unseen, squash: 1.7 });
  });
  f.ball(0, 0.79, 0.18, 0.03, ORANGE, { ...unseen, squash: 1.4 });
};
const nest = (f) => {
  f.cyl(0, 0, 0, 0.25, 0.22, { tex: 'straw', fit: [4, 1] }, { r2: 0.35 });
  [[-0.11, 0.05, '#cfe9f2'], [0.12, 0.04, CREAM], [0, -0.13, '#f6d7c0']].forEach(([x, z, c]) => f.ball(x, 0.3, z, 0.12, c, { ...unseen, squash: 1.25 }));
  f.bump(0, 0.22, 0, 0.44, 0.2, 0.4);
};
const bigEgg = (f) => {
  f.cyl(0, 0, 0, 0.3, 0.14, { tex: 'straw', fit: [4, 1] }, { r2: 0.34 });
  f.ball(0, 0.46, 0, 0.27, { tex: 'spottedegg', fit: [2, 1] }, { squash: 1.3 });
};
const pig = (f) => {
  f.ball(0, 0.33, -0.06, 0.25, PINK, { squash: 0.95 });
  f.ball(0, 0.42, 0.2, 0.18, PINK);
  f.log(0, 0.4, 0.36, 0.085, 0.09, 'z', '#ff7a98', unseen);
  sides.forEach((a) => {
    f.ball(a * 0.03, 0.4, 0.405, 0.016, INK, unseen);
    f.cyl(a * 0.11, 0.53, 0.18, 0.06, 0.13, '#ff7a98', { ...unseen, r2: 0.01, sides: 7 });
    [-0.18, 0.08].forEach((z) => f.cyl(a * 0.13, 0, z, 0.055, 0.18, '#ff7a98', unseen));
  });
  eyes(f, 0.48, 0.355, 0.075);
  f.ball(0, 0.42, -0.31, 0.04, '#ff7a98', unseen);
};
const sheep = (f) => {
  [[0, 0.4, 0, 0.25], [0, 0.5, -0.14, 0.18], [0.13, 0.42, -0.1, 0.17], [-0.13, 0.42, -0.1, 0.17], [0.12, 0.38, 0.1, 0.16], [-0.12, 0.38, 0.1, 0.16]].forEach(([x, y, z, r], i) => f.ball(x, y, z, r, i % 2 ? '#ffffff' : '#f3f1ea', { solid: !i, sides: 10 }));
  f.ball(0, 0.56, 0.26, 0.13, '#4a4550', { squash: 1.15 });
  f.ball(0, 0.69, 0.2, 0.11, '#ffffff', unseen);
  sides.forEach((a) => {
    f.ball(a * 0.15, 0.58, 0.22, 0.06, '#4a4550', { ...unseen, squash: 0.6 });
    f.ball(a * 0.05, 0.6, 0.37, 0.024, '#ffffff', unseen);
    f.ball(a * 0.05, 0.6, 0.387, 0.013, INK, unseen);
    [-0.14, 0.1].forEach((z) => f.cyl(a * 0.11, 0, z, 0.04, 0.22, '#4a4550', unseen));
  });
  f.bump(0, 0, -0.03, 0.46, 0.6, 0.5);
};
const chicken = (f) => {
  f.cyl(0, 0, 0, 0.24, 0.12, { tex: 'straw', fit: [3, 1] }, { r2: 0.29 });
  f.ball(0, 0.3, -0.02, 0.2, '#ffffff', { squash: 0.95 });
  f.ball(0, 0.4, -0.2, 0.1, '#ffffff', { ...unseen, squash: 1.3 });
  f.ball(0, 0.55, 0.11, 0.11, '#ffffff', { squash: 1.15 });
  [[0.69, 0.13, 0.04], [0.7, 0.07, 0.045], [0.67, 0.01, 0.035]].forEach(([y, z, r]) => f.ball(0, y, z, r, RED, unseen));
  f.ball(0, 0.54, 0.23, 0.04, ORANGE, { ...unseen, squash: 0.7 });
  f.ball(0, 0.47, 0.21, 0.035, RED, { ...unseen, squash: 1.3 });
  sides.forEach((a) => f.ball(a * 0.16, 0.32, -0.03, 0.1, '#ece7da', { ...unseen, squash: 0.8 }));
  eyes(f, 0.59, 0.2, 0.05, 0.016);
};
const calf = (f) => {
  f.ball(0, 0.5, -0.08, 0.26, PRINT('cowhide', 2, 1), { squash: 0.9 });
  sides.forEach((a) => {
    [-0.22, 0.06].forEach((z) => (f.cyl(a * 0.13, 0.06, z, 0.055, 0.34, '#ffffff', unseen), f.cyl(a * 0.13, 0, z, 0.06, 0.07, INK, unseen)));
    f.ball(a * 0.17, 0.78, 0.18, 0.075, INK, { ...unseen, squash: 0.55 });
    f.cyl(a * 0.08, 0.84, 0.17, 0.03, 0.09, '#e9dcc0', { ...unseen, r2: 0.01, sides: 7 });
    f.ball(a * 0.03, 0.63, 0.41, 0.014, INK, unseen);
  });
  f.ball(0, 0.74, 0.22, 0.15, '#ffffff');
  f.ball(0, 0.65, 0.31, 0.11, PINK, { ...unseen, squash: 0.8 });
  eyes(f, 0.79, 0.35, 0.065);
  f.ball(0.02, 0.84, 0.31, 0.05, INK, { ...unseen, squash: 0.7 });
  f.cyl(0, 0.56, 0.16, 0.12, 0.05, RED, unseen);
  f.ball(0, 0.53, 0.28, 0.05, YELLOW, unseen);
  f.bump(0, 0, -0.08, 0.36, 0.3, 0.42);
};
const milkCan = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.44, '#c7d0d8');
  f.cyl(0, 0.44, 0, 0.2, 0.12, '#b3bec8', { r2: 0.12 });
  f.cyl(0, 0.56, 0, 0.12, 0.08, '#c7d0d8');
  f.cyl(0, 0.64, 0, 0.15, 0.05, '#93a0ad');
  f.box(0, 0.14, 0.17, 0.22, 0.18, 0.07, CREAM, { ...unseen, sides: { [f.front]: picture('milklabel') } });
  sides.forEach((a) => f.box(a * 0.2, 0.34, 0, 0.05, 0.16, 0.04, '#93a0ad', unseen));
};
const lion = (f) => {
  const [skin, mane] = ['#f0b552', '#b5622a'];
  f.cyl(0, 0, -0.08, 0.22, 0.42, skin, { r2: 0.15 });
  for (let k = 0; k < 9; k++) f.ball(Math.cos(k * 0.698) * 0.17, 0.62 + Math.sin(k * 0.698) * 0.17, 0, 0.1, mane, { ...unseen, sides: 9 });
  f.ball(0, 0.62, 0.02, 0.18, mane, unseen);
  f.ball(0, 0.62, 0.1, 0.16, skin);
  f.ball(0, 0.57, 0.23, 0.075, CREAM, { ...unseen, squash: 0.8 });
  f.ball(0, 0.61, 0.295, 0.03, INK, unseen);
  eyes(f, 0.67, 0.235, 0.065);
  sides.forEach((a) => {
    f.ball(a * 0.13, 0.78, 0.07, 0.05, skin, unseen);
    f.cyl(a * 0.09, 0, 0.12, 0.05, 0.38, skin, unseen);
    f.ball(a * 0.09, 0.05, 0.17, 0.07, skin, { ...unseen, squash: 0.7 });
    f.ball(a * 0.18, 0.1, -0.06, 0.11, skin, unseen);
  });
  f.log(0.1, 0.07, -0.34, 0.03, 0.3, 'z', skin, unseen);
  f.ball(0.1, 0.09, -0.5, 0.06, mane, unseen);
  f.bump(0, 0.4, 0, 0.5, 0.42, 0.24);
};
const zebra = (f) => {
  f.ball(0, 0.55, -0.1, 0.24, PRINT('zebraprint', 2, 1), { squash: 0.92 });
  sides.forEach((a) => {
    [-0.24, 0.05].forEach((z) => (f.cyl(a * 0.11, 0.07, z, 0.05, 0.4, PRINT('zebraprint', 1, 2), unseen), f.cyl(a * 0.11, 0, z, 0.055, 0.08, INK, unseen)));
    f.ball(a * 0.07, 1.08, 0.12, 0.04, '#ffffff', { ...unseen, squash: 1.7 });
  });
  f.cyl(0, 0.6, 0.1, 0.12, 0.34, PRINT('zebraprint', 1, 2), { r2: 0.09 });
  f.ball(0, 0.96, 0.14, 0.12, '#ffffff');
  f.box(0, 0.86, 0.26, 0.13, 0.14, 0.18, '#ffffff', unseen);
  f.box(0, 0.86, 0.35, 0.14, 0.13, 0.06, INK, unseen);
  [[1.1, 0.06, 0.05], [1.02, 0.01, 0.055], [0.9, -0.02, 0.055], [0.78, -0.03, 0.055]].forEach(([y, z, r]) => f.ball(0, y, z, r, INK, unseen));
  eyes(f, 0.99, 0.23, 0.08, 0.02);
  f.cyl(0, 0.4, -0.35, 0.03, 0.22, INK, { ...unseen, sides: 6 });
  f.bump(0, 0, -0.1, 0.3, 0.4, 0.42);
};
const hippo = (f) => {
  const [skin, dark] = ['#9a8fb5', '#7d7299'];
  f.ball(0, 0.36, -0.1, 0.3, skin, { squash: 0.9 });
  f.ball(0, 0.42, 0.2, 0.2, skin);
  f.box(0, 0.24, 0.33, 0.34, 0.2, 0.2, skin, unseen);
  sides.forEach((a) => {
    f.ball(a * 0.12, 0.34, 0.42, 0.11, skin, unseen);
    f.ball(a * 0.08, 0.42, 0.46, 0.025, dark, unseen);
    f.box(a * 0.09, 0.2, 0.43, 0.05, 0.07, 0.03, '#ffffff', unseen);
    f.ball(a * 0.13, 0.6, 0.12, 0.05, dark, unseen);
    f.ball(a * 0.09, 0.56, 0.33, 0.045, '#ffffff', unseen);
    f.ball(a * 0.09, 0.565, 0.367, 0.022, INK, unseen);
    [-0.24, 0.06].forEach((z) => f.cyl(a * 0.17, 0, z, 0.08, 0.16, dark, unseen));
  });
  f.bump(0, 0, -0.05, 0.44, 0.2, 0.5);
};
const turtle = (f) => {
  f.ball(0, 0.16, -0.04, 0.34, { tex: 'shellprint', fit: [3, 1] }, { squash: 0.75 });
  f.cyl(0, 0.1, -0.04, 0.35, 0.07, '#6b8f3a', unseen);
  f.ball(0, 0.3, 0.36, 0.11, LIME);
  f.cyl(0, 0.16, 0.28, 0.07, 0.12, LIME, unseen);
  eyes(f, 0.35, 0.44, 0.05);
  sides.forEach((a) => [-0.2, 0.17].forEach((z) => f.ball(a * 0.26, 0.06, z, 0.1, LIME, { ...unseen, squash: 0.65 })));
};
const chimp = (f) => {
  const [fur, face] = ['#6b4a35', '#e3b48c'];
  f.ball(0, 0.25, 0, 0.21, fur, { squash: 1.1 });
  f.ball(0, 0.24, 0.09, 0.14, face, { ...unseen, squash: 1.1 });
  f.ball(0, 0.6, 0.02, 0.18, fur);
  f.ball(0, 0.64, 0.12, 0.1, face, unseen);
  f.ball(0, 0.54, 0.15, 0.1, face, { ...unseen, squash: 0.8 });
  sides.forEach((a) => {
    f.log(a * 0.19, 0.61, 0.02, 0.075, 0.05, 'z', fur, { ...unseen, cap: { tex: 'plain', color: face } });
    f.ball(a * 0.05, 0.66, 0.21, 0.022, INK, unseen);
    f.ball(a * 0.21, 0.34, 0.05, 0.075, fur, { ...unseen, squash: 1.7 });
    f.ball(a * 0.14, 0.07, 0.18, 0.085, face, { ...unseen, squash: 0.7 });
  });
  f.bump(0, 0.1, 0.03, 0.54, 0.45, 0.36);
  // With a banana
  [[0.16, 0.24, 0.2], [0.2, 0.31, 0.23], [0.21, 0.39, 0.23], [0.18, 0.46, 0.21]].forEach(([x, y, z]) => f.ball(x, y, z, 0.045, YELLOW, unseen));
};
const bananas = (f) => {
  f.cyl(0, 0.44, 0, 0.05, 0.16, BROWN, unseen);
  for (let k = 0; k < 6; k++) {
    const [c, s] = [Math.cos(k * 1.047), Math.sin(k * 1.047)];
    [[0.1, 0.45, 0.075], [0.18, 0.34, 0.09], [0.2, 0.2, 0.09], [0.16, 0.08, 0.075]].forEach(([r, y, q]) => f.ball(c * r, y, s * r, q, k % 2 ? YELLOW : '#f5bd2a', { ...unseen, sides: 8 }));
  }
  f.bump(0, 0, 0, 0.46, 0.5, 0.46);
};
const coconuts = (f) => {
  [[-0.17, 0.17, 0.06], [0.17, 0.17, 0.08], [0, 0.17, -0.19], [0, 0.44, 0]].forEach(([x, y, z], i) => {
    f.ball(x, y, z, 0.17, '#7a5234', i === 3 ? {} : unseen);
    [[-0.05, 0.07], [0.05, 0.07], [0, 0]].forEach(([a, c]) => f.ball(x + a, y + c, z + 0.155 - Math.abs(c) * 0.25, 0.02, '#4a2f1c', unseen));
  });
  f.bump(0, 0, -0.02, 0.62, 0.3, 0.54);
  f.ball(0.3, 0.09, 0.27, 0.12, '#ffffff', { ...unseen, squash: 0.7 });
  f.cyl(0.3, 0.0, 0.27, 0.13, 0.09, '#7a5234', unseen);
};
const bongo = (f) => {
  f.cyl(0, 0, 0, 0.24, 0.62, PRINT('tribal', 3, 1), { r2: 0.29 });
  f.cyl(0, 0.62, 0, 0.31, 0.06, CREAM);
  [0.1, 0.5].forEach((y) => f.cyl(0, y, 0, 0.255 + y * 0.08, 0.04, BROWN, unseen));
};
const fishBucket = (f) => {
  f.cyl(0, 0, 0, 0.21, 0.42, BLUE, { r2: 0.28 });
  f.cyl(0, 0.4, 0, 0.29, 0.04, '#dfe6ec', unseen);
  [[-0.1, 0.05, '#8fb3cf', 0.25], [0.1, 0.02, ORANGE, -0.3], [0, -0.1, '#a9c7de', 0]].forEach(([x, z, c, t]) => {
    f.ball(x, 0.5, z, 0.09, c, { ...unseen, squash: 1.9 });
    f.box(x, 0.64, z, 0.2, 0.1, 0.04, c, { ...unseen, tilt: [2, t] });
  });
  f.bump(0, 0.42, 0, 0.36, 0.3, 0.3);
};
const starfish = (f) => {
  f.ball(0, 0.07, 0, 0.27, STONE, { squash: 0.5 });
  for (let k = 0; k < 5; k++) f.cyl(-Math.sin(k * 1.2566) * 0.18, 0.5 + Math.cos(k * 1.2566) * 0.18 - 0.16, 0, 0.12, 0.32, ORANGE, { ...unseen, r2: 0.035, tilt: [2, k * 1.2566] });
  f.ball(0, 0.5, 0, 0.15, ORANGE, unseen);
  eyes(f, 0.54, 0.14, 0.05, 0.025);
  f.ball(0, 0.47, 0.15, 0.03, '#c25a1c', { ...unseen, squash: 0.6 });
  f.bump(0, 0.14, 0, 0.6, 0.62, 0.2);
};
const clam = (f) => {
  f.ball(0, 0.14, 0, 0.34, PRINT('scallop', 6, 1), { squash: 0.55 });
  f.ball(0, 0.27, 0.05, 0.12, glow('#fffaf0'), unseen);
  f.ball(0, 0.42, -0.14, 0.33, PRINT('scallop', 6, 1), { ...unseen, squash: 0.45, tilt: [0, -0.75] });
  f.bump(0, 0.25, -0.16, 0.5, 0.36, 0.3);
};
const chest = (f) => {
  f.box(0, 0, 0, 0.66, 0.32, 0.44, WOOD);
  f.log(0, 0.34, 0, 0.215, 0.64, 'x', WOOD, unseen);
  [-0.24, 0.24].forEach((x) => (f.log(x, 0.34, 0, 0.225, 0.08, 'x', YELLOW, unseen), f.box(x, 0, 0, 0.08, 0.33, 0.46, YELLOW, unseen)));
  f.box(0, 0.24, 0.23, 0.12, 0.15, 0.04, YELLOW, unseen);
  [[0.34, 0.2], [0.38, 0.12], [0.3, 0.3]].forEach(([x, z]) => f.cyl(x, 0, z, 0.05, 0.03, YELLOW, unseen));
  f.bump(0, 0.32, 0, 0.62, 0.2, 0.36);
};
const helmet = (f) => {
  f.cyl(0, 0, 0, 0.3, 0.12, '#b5762f', { r2: 0.25 });
  f.ball(0, 0.36, 0, 0.27, '#d9973f');
  f.log(0, 0.37, 0.22, 0.15, 0.1, 'z', '#b5762f', { ...unseen, cap: { tex: 'plain', color: '#9fdcef' } });
  f.box(0, 0.24, 0.275, 0.02, 0.27, 0.012, '#b5762f', unseen);
  f.box(0, 0.36, 0.275, 0.27, 0.02, 0.012, '#b5762f', unseen);
  sides.forEach((a) => f.log(a * 0.25, 0.37, 0, 0.09, 0.07, 'x', '#b5762f', unseen));
  f.cyl(0, 0.6, 0, 0.05, 0.08, '#b5762f', unseen);
};
const crab = (f) => {
  f.ball(0, 0.2, 0, 0.26, RED, { squash: 0.62 });
  sides.forEach((a) => {
    f.cyl(a * 0.09, 0.3, 0.1, 0.018, 0.14, RED, unseen);
    f.ball(a * 0.09, 0.47, 0.1, 0.05, '#ffffff', unseen);
    f.ball(a * 0.09, 0.475, 0.143, 0.024, INK, unseen);
    f.ball(a * 0.32, 0.24, 0.14, 0.07, RED, unseen);
    f.ball(a * 0.35, 0.36, 0.2, 0.11, RED, { ...unseen, squash: 0.9 });
    f.box(a * 0.35, 0.4, 0.25, 0.03, 0.12, 0.12, '#a82f2a', unseen);
    [-0.14, 0, 0.12].forEach((z) => f.ball(a * 0.27, 0.08, z, 0.05, '#c23a34', { ...unseen, squash: 1.4 }));
  });
  f.ball(0, 0.18, 0.25, 0.05, '#a82f2a', { ...unseen, squash: 0.5 });
  f.bump(0, 0, 0.02, 0.74, 0.36, 0.36);
};
const melon = (f) => {
  f.ball(0, 0.27, -0.07, 0.28, { tex: 'melonskin', fit: [4, 1] }, { squash: 0.95 });
  f.log(0.05, 0.14, 0.27, 0.17, 0.09, 'z', GREEN, { ...unseen, cap: picture('melonslice') });
  f.bump(0.05, 0, 0.27, 0.3, 0.28, 0.12);
};
const carrots = (f) => {
  f.box(0, 0, 0, 0.6, 0.34, 0.42, { tex: 'crate', color: '#e8cfa6', fit: true });
  [[-0.2, 0.06, 0.12], [-0.07, -0.08, -0.1], [0.06, 0.07, 0.05], [0.19, -0.05, -0.16]].forEach(([x, z, t]) => {
    f.cyl(x, 0.2, z, 0.04, 0.34, ORANGE, { ...unseen, r2: 0.08, tilt: [2, t] });
    f.ball(x - t * 0.3, 0.62, z, 0.08, LIME, { ...unseen, squash: 1.4 });
  });
  f.bump(0, 0.34, 0, 0.5, 0.32, 0.3);
};
const bowl = (f) => {
  f.cyl(0, 0, 0, 0.34, 0.2, RED, { r2: 0.28 });
  f.box(0, 0.05, 0.3, 0.26, 0.11, 0.06, CREAM, { ...unseen, sides: { [f.front]: picture('bonelabel') } });
  f.ball(0, 0.2, 0, 0.25, BROWN, { ...unseen, squash: 0.4 });
  f.log(0.02, 0.34, 0, 0.04, 0.34, 'x', '#ffffff', unseen);
  sides.forEach((a) => sides.forEach((c) => f.ball(0.02 + a * 0.18, 0.34, c * 0.045, 0.055, '#ffffff', unseen)));
  f.bump(0, 0.2, 0, 0.42, 0.17, 0.3);
};
const boots = (f) => {
  sides.forEach((a) => {
    f.cyl(a * 0.13, 0.05, -0.05, 0.095, 0.44, GREEN, unseen);
    f.cyl(a * 0.13, 0.46, -0.05, 0.105, 0.06, YELLOW, { ...unseen, cap: { tex: 'plain', color: INK } });
    f.ball(a * 0.13, 0.1, 0.08, 0.1, GREEN, { ...unseen, squash: 0.85 });
    f.box(a * 0.13, 0, 0.01, 0.2, 0.05, 0.36, YELLOW, unseen);
  });
  f.bump(0, 0, -0.05, 0.46, 0.5, 0.2);
  f.bump(0, 0, 0.1, 0.44, 0.16, 0.18);
};
const sunHat = (f) => {
  f.cyl(0, 0, 0, 0.26, 0.1, DARK);
  f.cyl(0, 0.1, 0, 0.4, 0.045, '#cbb07a');
  f.ball(0, 0.16, 0, 0.26, '#cbb07a', { squash: 0.95 });
  f.cyl(0, 0.145, 0, 0.265, 0.07, BROWN, unseen);
  f.box(0, 0.19, 0.255, 0.1, 0.08, 0.03, PRINT('leopardprint', 1, 1), unseen);
};
const travelBox = (f) => {
  f.box(0, 0, 0, 0.62, 0.56, 0.56, { tex: 'crate', color: '#e8cfa6', fit: true });
  f.box(0, 0.24, 0.281, 0.4, 0.17, 0.01, INK, unseen);
  sides.forEach((a) => f.ball(a * 0.08, 0.325, 0.27, 0.035, glow('#ffe66b'), unseen));
  f.box(0, 0.06, 0.285, 0.34, 0.12, 0.012, CREAM, { ...unseen, sides: { [f.front]: picture('uplabel') } });
};
const watering = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.34, TEAL, { r2: 0.17 });
  f.cyl(0, 0.34, 0, 0.175, 0.03, '#24807d', unseen);
  f.cyl(0.27, 0.1, 0, 0.045, 0.36, TEAL, { ...unseen, r2: 0.03, tilt: [2, -0.75] });
  f.cyl(0.41, 0.37, 0, 0.04, 0.05, YELLOW, { ...unseen, r2: 0.08, tilt: [2, -0.75] });
  [[-0.2, 0.33], [-0.27, 0.26], [-0.28, 0.17], [-0.23, 0.1]].forEach(([x, y]) => f.ball(x, y, 0, 0.035, '#24807d', unseen));
  f.log(0, 0.45, 0, 0.022, 0.24, 'x', '#24807d', unseen);
  f.bump(0.06, 0, 0, 0.6, 0.42, 0.16);
};
const panda = (f) => {
  f.ball(0, 0.22, 0, 0.21, '#ffffff', { squash: 1.05 });
  f.ball(0, 0.55, 0, 0.19, '#ffffff', { squash: 0.92 });
  f.ball(0, 0.36, 0, 0.17, INK, { ...unseen, squash: 0.5 });
  sides.forEach((a) => {
    f.ball(a * 0.14, 0.71, 0, 0.065, INK, unseen);
    f.ball(a * 0.21, 0.31, 0.06, 0.08, INK, { ...unseen, squash: 1.4 });
    f.ball(a * 0.14, 0.09, 0.17, 0.095, INK, unseen);
    f.ball(a * 0.075, 0.57, 0.155, 0.05, INK, { ...unseen, squash: 1.2 });
    f.ball(a * 0.07, 0.585, 0.2, 0.016, '#ffffff', unseen);
  });
  f.ball(0, 0.5, 0.185, 0.025, INK, unseen);
  f.bump(0, 0, 0.04, 0.54, 0.46, 0.44);
};
const viewer = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.06, NAVY);
  f.cyl(0, 0.06, 0, 0.045, 0.72, NAVY);
  f.box(0, 0.78, 0, 0.2, 0.2, 0.18, BLUE);
  sides.forEach((a) => {
    f.log(a * 0.1, 0.94, 0.02, 0.085, 0.36, 'z', BLUE, { ...unseen, cap: { tex: 'plain', color: '#bfe9f7' } });
    f.log(a * 0.1, 0.94, 0.17, 0.1, 0.07, 'z', YELLOW, { ...unseen, cap: { tex: 'plain', color: '#bfe9f7' } });
  });
  f.bump(0, 0.84, 0.02, 0.36, 0.2, 0.36);
};
const postcards = (f) => {
  f.cyl(0, 0, 0, 0.24, 0.05, INK);
  f.cyl(0, 0.05, 0, 0.03, 0.35, INK);
  f.box(0, 0.4, 0, 0.4, 0.9, 0.4, '#ffffff', { sides: Object.fromEntries([0, 1, 4, 5].map((i) => [i, picture('postcards')])) });
  f.ball(0, 1.34, 0, 0.07, RED, unseen);
};
const camera = (f) => {
  f.box(0, 0, 0, 0.62, 0.42, 0.24, INK);
  f.box(0, 0.1, 0, 0.63, 0.2, 0.25, '#8a5a33', unseen);
  f.box(0, 0.42, 0, 0.24, 0.1, 0.2, '#c7d0d8', { sides: { [f.front]: glow('#fff6c9') } });
  f.log(0, 0.2, 0.18, 0.16, 0.16, 'z', '#4a4f5a', { ...unseen, cap: { tex: 'plain', color: '#7fc4e8' } });
  f.log(0, 0.2, 0.26, 0.12, 0.04, 'z', '#c7d0d8', { ...unseen, cap: { tex: 'plain', color: '#2f5f8a' } });
  f.cyl(0.22, 0.42, 0, 0.05, 0.05, RED, unseen);
  f.bump(0, 0.05, 0.18, 0.26, 0.3, 0.16);
};
const zooBalloon = (f) => {
  f.box(0, 0, 0, 0.26, 0.18, 0.26, YELLOW);
  f.cyl(0, 0.18, 0, 0.01, 0.6, '#ffffff', { ...unseen, sides: 5 });
  f.ball(0, 1.05, 0, 0.3, { tex: 'leopardprint', fit: [3, 2] }, { squash: 1.05 });
  sides.forEach((a) => {
    f.ball(a * 0.2, 1.33, 0, 0.1, ORANGE, unseen);
    f.ball(a * 0.1, 1.12, 0.27, 0.035, INK, unseen);
  });
  f.ball(0, 1.0, 0.27, 0.09, CREAM, { ...unseen, squash: 0.7 });
  f.ball(0, 1.04, 0.35, 0.03, INK, unseen);
};
const doctorsBag = (f) => {
  f.box(0, 0, 0, 0.62, 0.34, 0.34, '#8c3a2e');
  f.box(0, 0.34, 0, 0.56, 0.07, 0.22, '#7a2f25');
  f.box(0, 0.08, 0.171, 0.24, 0.2, 0.012, '#ffffff', { ...unseen, sides: { [f.front]: picture('redcross') } });
  sides.forEach((a) => f.box(a * 0.1, 0.41, 0, 0.035, 0.1, 0.035, INK, unseen));
  f.box(0, 0.5, 0, 0.235, 0.035, 0.035, INK, unseen);
};
const scale = (f) => {
  f.box(0, 0, 0, 0.5, 0.1, 0.56, TEAL);
  f.box(0, 0.1, 0.05, 0.42, 0.025, 0.42, INK, unseen);
  f.box(0, 0.1, -0.23, 0.1, 0.9, 0.07, TEAL);
  f.log(0, 1.12, -0.2, 0.2, 0.09, 'z', TEAL, { ...unseen, cap: picture('dial') });
  f.bump(0, 0.94, -0.2, 0.36, 0.36, 0.1);
};
const bandage = (f) => {
  f.cyl(0, 0, 0, 0.29, 0.4, '#ffffff', { cap: picture('bandageroll') });
  f.box(0.2, 0, 0.27, 0.32, 0.4, 0.02, '#f1ece0', { ...unseen, tilt: [1, -0.25] });
  f.box(-0.05, 0.1, 0.285, 0.2, 0.2, 0.015, '#ffffff', { ...unseen, sides: { [f.front]: picture('redcross') } });
};
const bottle = (f) => {
  f.cyl(0, 0, 0, 0.19, 0.52, '#ffffff');
  f.cyl(0, 0.4, 0, 0.192, 0.12, '#cfeaf5', unseen);
  [0.12, 0.22, 0.32].forEach((y) => f.box(0, y, 0.185, 0.1, 0.018, 0.02, BLUE, unseen));
  f.cyl(0, 0.52, 0, 0.21, 0.08, BLUE);
  f.ball(0, 0.62, 0, 0.12, '#f3d9a8', { ...unseen, squash: 0.9 });
  f.cyl(0, 0.68, 0, 0.045, 0.12, '#f3d9a8', unseen);
  f.ball(0, 0.8, 0, 0.05, '#f3d9a8', unseen);
};
const thermometer = (f) => {
  f.box(0, 0, 0, 0.3, 0.06, 0.24, TEAL);
  f.box(0, 0.06, 0, 0.17, 1.05, 0.1, '#ffffff', { sides: { [f.front]: picture('degrees') } });
  f.ball(0, 0.17, 0.02, 0.12, RED);
  f.ball(0, 1.11, 0, 0.085, '#ffffff', { ...unseen, squash: 0.8 });
};
const pawSign = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.05, INK);
  f.cyl(0, 0.05, 0, 0.035, 0.8, '#ffffff');
  f.log(0, 1.0, 0, 0.28, 0.06, 'z', RED, { cap: picture('nofeeding') });
};
const frogBin = (f) => {
  f.cyl(0, 0, 0, 0.23, 0.58, LIME, { r2: 0.28 });
  f.ball(0, 0.58, 0, 0.28, LIME, { squash: 0.55 });
  f.box(0, 0.36, 0.235, 0.3, 0.13, 0.12, INK, unseen);
  f.ball(0, 0.17, 0.13, 0.14, '#d6f0a8', { ...unseen, squash: 1.05 });
  sides.forEach((a) => {
    f.ball(a * 0.13, 0.75, 0.08, 0.085, LIME, unseen);
    f.ball(a * 0.13, 0.76, 0.12, 0.062, '#ffffff', unseen);
    f.ball(a * 0.13, 0.76, 0.17, 0.03, INK, unseen);
  });
};
const drinking = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.06, STONE);
  f.cyl(0, 0.06, 0, 0.12, 0.6, PRINT('rocks', 2, 1), { r2: 0.15 });
  f.cyl(0, 0.66, 0, 0.2, 0.14, STONE, { r2: 0.3, cap: { tex: 'plain', color: '#7fd0ea' } });
  f.cyl(0, 0.78, -0.17, 0.025, 0.16, '#c7d0d8', unseen);
  f.ball(0, 0.94, -0.17, 0.035, '#c7d0d8', unseen);
  [[0.96, -0.1], [0.94, -0.04], [0.88, 0.02], [0.83, 0.06]].forEach(([y, z]) => f.ball(0, y, z, 0.022, '#a8e2f5', unseen));
};
const signpost = (f) => {
  f.cyl(0, 0, 0, 0.17, 0.08, STONE);
  f.cyl(0, 0.08, 0, 0.045, 1.35, BROWN);
  [[1.12, 0.09, 'toapes'], [0.86, -0.09, 'tofish'], [0.6, 0.09, 'tofarm']].forEach(([y, x, tex], i) => f.box(x, y, 0.05, 0.6, 0.2, 0.05, [YELLOW, '#8fd0ea', LIME][i], { ...unseen, sides: { [f.front]: picture(tex) } }));
  f.bump(0, 0.6, 0.04, 0.66, 0.72, 0.1);
  f.ball(0, 1.46, 0, 0.07, BROWN, unseen);
};

// Everything loose at the zoo. (What it all means: see the list in house.js.)
export const THINGS = {
  'plant': { name: 'plant', make: T.plant(TEAL, 0.9), more: [0, 1], at: 'wall' },
  'plant-palm': { name: 'little palm tree', make: palm, more: [0, 1], at: 'wall' },
  'plant-cactus': { name: 'cactus', make: T.cactus(ORANGE), more: [0, 1], at: 'open' },
  'plant-tulips': { name: 'box of tulips', make: tulips, more: [0, 1], at: 'wall' },
  'plant-grass': { name: 'tuft of dry grass', make: grass, more: [0, 1], at: 'open' },
  'bird-flamingo': { name: 'flamingo', make: flamingo, more: [0, 2], at: 'open' },
  'bird-parrot': { name: 'red parrot', make: parrot(RED, BLUE), more: [0, 1], at: 'open' },
  'bird-green': { name: 'green parrot', make: parrot(GREEN, YELLOW), more: [0, 1], at: 'open' },
  'bird-owl': { name: 'owl on a stump', make: owl, more: [0, 1], at: 'open' },
  'bird-nest': { name: 'nest with eggs', make: nest, more: [0, 1], at: 'top' },
  'bird-egg': { name: 'giant egg', make: bigEgg, more: [0, 1], at: 'open' },
  'farm-pig': { name: 'pig', make: pig, more: [0, 1], at: 'open' },
  'farm-sheep': { name: 'sheep', make: sheep, more: [0, 1], at: 'open' },
  'farm-chicken': { name: 'chicken on a nest', make: chicken, more: [0, 1], at: 'open' },
  'farm-calf': { name: 'calf with a bell', make: calf, more: [0, 1], at: 'open' },
  'farm-milk': { name: 'milk can', make: milkCan, more: [0, 1], at: 'wall' },
  'farm-hay': { name: 'bale of hay', make: T.hayBale, more: [0, 1], at: 'wall' },
  'wild-lion': { name: 'little lion', make: lion, more: [0, 1], at: 'open' },
  'wild-zebra': { name: 'little zebra', make: zebra, more: [0, 1], at: 'open' },
  'wild-hippo': { name: 'baby hippo', make: hippo, more: [0, 1], at: 'open' },
  'wild-turtle': { name: 'turtle', make: turtle, more: [0, 1], at: 'open' },
  'ape': { name: 'monkey with a banana', make: chimp, more: [0, 1], at: 'open' },
  'ape-bananas': { name: 'bunch of bananas', make: bananas, more: [0, 1], at: 'top' },
  'ape-coconuts': { name: 'pile of coconuts', make: coconuts, more: [0, 1], at: 'open' },
  'ape-tires': { name: 'pile of tires', make: T.tires(2), more: [0, 1], at: 'open' },
  'ape-drum': { name: 'jungle drum', make: bongo, more: [0, 1], at: 'open' },
  'sea-penguin': { name: 'penguin', make: T.penguin(1), more: [0, 1], at: 'open' },
  'sea-chick': { name: 'baby penguin', make: T.penguin(0.7, YELLOW), more: [0, 1], at: 'open' },
  'sea-bucket': { name: 'bucket of fish', make: fishBucket, more: [0, 1], at: 'open' },
  'sea-star': { name: 'starfish', make: starfish, more: [0, 1], at: 'open' },
  'sea-clam': { name: 'shell with a pearl', make: clam, more: [0, 1], at: 'open' },
  'sea-chest': { name: 'treasure chest', make: chest, more: [0, 1], at: 'wall' },
  'sea-helmet': { name: 'diver’s helmet', make: helmet, more: [0, 1], at: 'top' },
  'sea-crab': { name: 'giant crab', make: crab, more: [0, 1], at: 'open' },
  'food-melon': { name: 'watermelon', make: melon, more: [0, 1], at: 'top' },
  'food-carrots': { name: 'crate of carrots', make: carrots, more: [0, 1], at: 'top' },
  'food-bowl': { name: 'bowl with a bone', make: bowl, more: [0, 1], at: 'top' },
  'food-sack': { name: 'sack of feed', make: T.sack('#d9b27a', GREEN), more: [0, 1], at: 'wall' },
  'keeper-mop': { name: 'mop and bucket', make: T.mop(YELLOW), more: [0, 1], at: 'open' },
  'keeper-barrow': { name: 'wheelbarrow', make: T.wheelbarrow(GREEN, '#7a5234'), more: [0, 1], at: 'open' },
  'keeper-boots': { name: 'pair of boots', make: boots, more: [0, 1], at: 'open' },
  'keeper-hat': { name: 'safari hat', make: sunHat, more: [0, 1], at: 'top' },
  'keeper-box': { name: 'box with something in it', make: travelBox, more: [0, 2], at: 'wall' },
  'keeper-can': { name: 'watering can', make: watering, more: [0, 1], at: 'top' },
  'shop-panda': { name: 'toy panda', make: panda, more: [0, 1], at: 'top' },
  'shop-balloon': { name: 'leopard balloon', make: zooBalloon, more: [0, 1], at: 'open' },
  'shop-viewer': { name: 'big binoculars', make: viewer, more: [0, 1], at: 'open' },
  'shop-postcards': { name: 'rack of postcards', make: postcards, more: [0, 1], at: 'open' },
  'shop-camera': { name: 'giant camera', make: camera, more: [0, 1], at: 'top' },
  'vet-bag': { name: 'doctor’s bag', make: doctorsBag, more: [0, 1], at: 'top' },
  'vet-scale': { name: 'scale', make: scale, more: [0, 1], at: 'wall' },
  'vet-bandage': { name: 'giant roll of bandage', make: bandage, more: [0, 1], at: 'top' },
  'vet-bottle': { name: 'giant baby bottle', make: bottle, more: [0, 1], at: 'top' },
  'vet-thermometer': { name: 'thermometer', make: thermometer, more: [0, 1], at: 'open' },
  'sign': { name: 'sign: no feeding', make: pawSign, more: [0, 1], at: 'open' },
  'sign-bin': { name: 'frog that eats trash', make: frogBin, more: [0, 2], at: 'wall' },
  'sign-drink': { name: 'drinking fountain', make: drinking, more: [0, 1], at: 'open' },
  'sign-post': { name: 'signpost', make: signpost, more: [0, 1], at: 'open' },
  'cone': { name: 'traffic cone', make: T.trafficCone, more: [2, 3], at: 'open' },
};

export default function zoo() {
  const b = building(ROOMS, LINKS, { height: H, out: '#6f9f63' });
  const { box, cyl, log, ball, bump, bumpRound, facing, angled, hang, fence, line } = b;
  const { lamppost, flat, stall, booth } = outdoors(b);
  const loose = b.loose(THINGS);

  // A rock with flat sides. Smaller at the top, so you can see how high it is.
  const rock = (x, z, r, h, y = 0, color = STONE, top = 0.86, n = 8) => {
    cyl(x, y, z, r, h, color, { solid: false, r2: r * top, sides: n });
    [0, 1].forEach((k) => bumpRound(x, y + (h / 2) * k, z, r * (1 - (1 - top) * (0.1 + k * 0.5)), h / 2, Math.max(5, Math.round(r * 7))));
  };
  // A tree with a flat crown, high enough to walk under
  const acacia = (x, z, s = 1) => {
    cyl(x, 0, z, 0.15, 2.0, BROWN, { r2: 0.1 });
    sides.forEach((a) => cyl(x + a * 0.24, 1.75, z, 0.06, 0.75, BROWN, { ...unseen, tilt: [2, -a * 0.7] }));
    [[0, 2.6, 0, 1.0], [-0.55 * s, 2.45, 0.3, 0.75], [0.6 * s, 2.45, -0.25, 0.8]].forEach(([dx, y, dz, r]) => ball(x + dx, y, z + dz, r * s, '#86a544', { ...unseen, squash: 0.26 }));
  };
  // A tank with something in it. Its picture is the front.
  const tank = (x, z, dir, w, tex, { d = 0.75, low = 0.62, tall = 1.0, base = DARK, rim = '#6b4a2f' } = {}) => {
    const f = facing(x, z, dir);
    f.box(0, 0, 0, w, low, d, base);
    f.box(0, low, 0, w - 0.04, tall, d - 0.04, '#cfe9dd', { sides: Object.fromEntries([0, 1, 4, 5].map((i) => [i, lit(tex)])) });
    f.box(0, low + tall, 0, w, 0.16, d, rim);
    f.box(0, low - 0.02, 0, w + 0.02, 0.05, d + 0.02, rim, unseen);
  };

  // ---- the savanna: a rock for the lion, a water hole, and a car with stripes
  rock(1.55, 1.4, 1.4, 0.5, 0, '#c9a878', 0.88, 9);
  rock(1.0, 0.95, 0.82, 0.5, 0.5, '#b8946a', 0.84, 8);
  rock(3.05, 0.7, 0.55, 0.4, 0, '#b8946a', 0.8, 7);
  cyl(5.7, 0, 5.0, 1.5, 0.01, '#d9b673', { solid: false, sides: 22 });
  cyl(5.7, 0, 5.0, 1.24, 0.014, '#63c0d6', { solid: false, sides: 22 });
  cyl(5.35, 0, 4.8, 0.5, 0.017, '#8ad4e4', { solid: false, sides: 18 });
  acacia(4.9, 1.5, 1.05);
  acacia(9.6, 5.7);
  const jeep = facing(7.7, 0.86, 1);
  const stripes = PRINT('zebraprint', 2, 1);
  jeep.box(0, 0.3, 0, 1.1, 0.42, 2.3, stripes);
  jeep.box(0, 0.72, 0.78, 1.0, 0.16, 0.7, stripes);
  jeep.box(0, 0.72, -0.3, 0.94, 0.14, 0.5, BROWN, unseen);
  jeep.box(0, 0.72, -0.62, 0.94, 0.5, 0.14, BROWN);
  jeep.box(0, 0.88, 0.4, 0.96, 0.46, 0.05, '#bfe6f2', { ...unseen, tilt: [0, -0.2] });
  sides.forEach((a) => {
    jeep.box(a * 0.46, 0.72, -0.72, 0.06, 1.0, 0.06, INK, unseen);
    [-0.72, 0.72].forEach((z) => jeep.log(a * 0.5, 0.3, z, 0.3, 0.18, 'x', INK, { ...unseen, cap: picture('tire') }));
    jeep.ball(a * 0.35, 0.56, 1.16, 0.09, glow('#fff6c9'), unseen);
  });
  jeep.box(0, 1.7, -0.45, 1.06, 0.06, 0.72, YELLOW, unseen);
  jeep.box(0, 0.32, 1.17, 1.1, 0.12, 0.1, INK, unseen);
  jeep.bump(0, 0, 0, 1.1, 0.9, 2.36);
  // A giraffe that's having lunch
  const giraffe = facing(0.8, 5.7, 3);
  const spots = PRINT('giraffeprint', 2, 1);
  giraffe.ball(0, 1.18, -0.1, 0.36, spots, { ...unseen, squash: 0.85 });
  sides.forEach((a) => [-0.32, 0.12].forEach((z) => (giraffe.cyl(a * 0.18, 0.08, z, 0.06, 0.92, spots, unseen), giraffe.cyl(a * 0.18, 0, z, 0.07, 0.1, BROWN, unseen))));
  giraffe.cyl(0, 1.22, 0.4, 0.14, 1.12, PRINT('giraffeprint', 1, 2), { ...unseen, r2: 0.09, tilt: [0, 0.32] });
  giraffe.ball(0, 2.36, 0.62, 0.15, '#f2c14e', unseen);
  giraffe.ball(0, 2.29, 0.78, 0.11, '#f7dfa6', { ...unseen, squash: 0.85 });
  sides.forEach((a) => {
    giraffe.cyl(a * 0.05, 2.46, 0.58, 0.016, 0.14, BROWN, unseen);
    giraffe.ball(a * 0.05, 2.61, 0.58, 0.035, BROWN, unseen);
    giraffe.ball(a * 0.1, 2.41, 0.72, 0.026, INK, unseen);
    giraffe.ball(a * 0.17, 2.41, 0.54, 0.055, '#f2c14e', unseen);
  });
  giraffe.bump(0, 0, -0.1, 0.52, 1.44, 0.72);
  giraffe.bump(0, 1.2, 0.36, 0.28, 0.75, 0.34);
  flat(4.4, 3.2, 0, 1.7, 1.6, 'zebraflat', { edge: YELLOW, back: 'lionflat' });
  loose('wild-lion', 2.05, 1.95, 0, 0.5);
  loose('plant-grass', 4.0, 0.55);
  loose('wild-zebra', 7.1, 4.0, 1);
  loose('wild-hippo', 5.9, 5.3, 1);
  loose('wild-turtle', 2.2, 4.1, 3);
  loose('plant-grass', 0.55, 3.3);
  loose('plant-cactus', 7.4, 6.9);
  loose('shop-viewer', 7.9, 2.4);
  loose('bird-egg', 10.3, 1.0);
  loose('keeper-box', 10.4, 6.6, 1);
  loose('ape-coconuts', 0.6, 7.4);

  // ---- the monkey house: a big tree in the middle, and things to climb on
  cyl(14.2, 0, 3.9, 0.52, H, PRINT('bark', 3, 2), { solid: false, r2: 0.42, sides: 14 });
  bumpRound(14.2, 0, 3.9, 0.5, H, 5);
  for (let k = 0; k < 6; k++) ball(14.2 + Math.cos(k * 1.05 + 0.3) * 0.5, 0.08, 3.9 + Math.sin(k * 1.05 + 0.3) * 0.5, 0.22, '#7a4d2d', { squash: 0.8 });
  log(14.2, 2.35, 3.9, 0.13, 4.6, 'x', PRINT('bark', 1, 3), unseen);
  log(14.2, 2.6, 3.9, 0.11, 4.4, 'z', PRINT('bark', 1, 3), unseen);
  [[12.3, 2.55, 3.8, 0.55], [16.3, 2.6, 4.0, 0.6], [14.2, 2.75, 1.9, 0.6], [14.3, 2.8, 5.9, 0.6], [13.4, 2.85, 3.2, 0.5], [15.1, 2.85, 4.7, 0.5]].forEach(([x, y, z, r]) => ball(x, y, z, r, LEAVES, { ...unseen, squash: 0.6 }));
  [[15.75, 3.9, 'z'], [14.2, 5.6, 'x']].forEach(([x, z, way]) => {
    cyl(x, 1.3, z, 0.02, 1.1, CREAM, { ...unseen, sides: 6 });
    log(x, 1.0, z, 0.32, 0.18, way, INK, { cap: picture('tire') });
  });
  // A platform with a straw roof
  box(12.12, 0, 0.92, 2.04, 0.7, 1.68, WOOD, { sides: { 0: PRINT('bamboo', 1, 1), 4: PRINT('bamboo', 2, 1) } });
  box(12.12, 0.7, 0.92, 2.1, 0.06, 1.74, DARK);
  [[13.05, 1.68], [13.05, 0.36], [11.36, 1.68]].forEach(([x, z]) => cyl(x, 0.76, z, 0.05, 1.5, WOOD, { sides: 8 }));
  cyl(12.12, 2.2, 0.92, 1.35, 0.85, { tex: 'straw', fit: [6, 1] }, { ...unseen, r2: 0.05, sides: 12 });
  box(13.35, 0, 1.0, 0.4, 0.36, 0.9, WOOD);
  // A hut, and a shelf full of fruit
  const hut = facing(12.0, 7.25, 2);
  hut.box(0, 0, 0, 1.6, 1.5, 1.26, WOOD, { sides: { [hut.front]: picture('hut'), 0: PRINT('bamboo', 1, 1), 1: PRINT('bamboo', 1, 1) } });
  hut.roof(0, 1.5, 0, 1.9, 0.7, 1.5, 'x', { tex: 'straw', fit: [3, 1] });
  const fruit = facing(16.5, 7.68, 2);
  fruit.box(0, 0, 0, 1.75, 1.7, 0.46, DARK, { sides: { [fruit.front]: { tex: 'fruitshelf', fit: [1, 1] } } });
  hang(15.4, 0, 0, 0.8, 2.7, 1.8, 'ropenet', BROWN);
  hang(17.5, 2.2, 1, 0.9, 1.5, 1.4, 'monkeyposter', YELLOW);
  hang(11, 5.7, 3, 0.9, 1.4, 1.3, 'bananaposter', GREEN);
  [[11.6, 0.35], [13.3, 0.3], [17.2, 0.3], [17.25, 3.6], [11.25, 1.95]].forEach(([x, z], i) => {
    cyl(x, 1.5 + (i % 3) * 0.2, z, 0.022, 1.6, GREEN, { ...unseen, sides: 6 });
    [0.2, 0.55, 0.9].forEach((y) => ball(x + (y > 0.5 ? 0.07 : -0.07), 1.5 + (i % 3) * 0.2 + y, z, 0.07, LIME, { ...unseen, squash: 0.5, sides: 8 }));
  });
  loose('ape', 12.0, 0.85, 0, 0.76);
  loose('ape', 15.9, 1.7);
  loose('ape-drum', 15.3, 0.46);
  loose('ape-tires', 17.04, 0.46);
  loose('ape-coconuts', 13.0, 5.1);
  loose('ape-bananas', 16.2, 6.8);
  loose('food-melon', 12.3, 6.05, 2);
  loose('plant-palm', 11.56, 4.9);
  loose('sign-bin', 17.02, 4.1, 1);
  loose('ape-drum', 16.6, 3.2);
  loose('plant', 11.52, 2.15);

  // ---- the bird house
  cyl(20.1, 0, 3.7, 0.4, 0.5, '#e8f3f6', { r2: 0.24 });
  cyl(20.1, 0.5, 3.7, 0.36, 0.22, TEAL, { r2: 0.72, cap: { tex: 'plain', color: '#8fdcf0' } });
  cyl(20.1, 0.7, 3.7, 0.12, 0.45, '#e8f3f6');
  cyl(20.1, 1.12, 3.7, 0.12, 0.14, TEAL, { r2: 0.36, cap: { tex: 'plain', color: '#8fdcf0' } });
  bird(b, 20.1, 1.42, 3.7, 0.14, YELLOW, ORANGE, 0);
  box(20.0, 0, 0.36, 4.7, 0.42, 0.52, '#ffffff', { sides: { 4: PRINT('mosaic', 6, 1) } });
  box(20.0, 0.42, 0.36, 4.6, 0.03, 0.42, '#5f3b22', unseen);
  line(17.9, 22.1, 15).forEach((x, i) => {
    cyl(x, 0.44, 0.36 + (i % 2) * 0.1 - 0.05, 0.014, 0.2 + (i % 3) * 0.08, GREEN, unseen);
    ball(x, 0.7 + (i % 3) * 0.08, 0.36 + (i % 2) * 0.1 - 0.05, 0.085, [RED, YELLOW, PINK, '#9a7fd0'][i % 4], { ...unseen, squash: 0.8, sides: 8 });
    ball(x + 0.1, 0.5, 0.42, 0.08, LIME, { ...unseen, squash: 0.7, sides: 8 });
  });
  // Branches to sit on
  const perch = (x, z, birds) => {
    cyl(x, 0, z, 0.24, 0.14, TEAL);
    cyl(x, 0.14, z, 0.07, 2.1, BROWN, { r2: 0.05 });
    birds.forEach(([y, s, c, w], i) => {
      log(x + (i % 2 ? 0 : s * 0.24), y, z + (i % 2 ? s * 0.24 : 0), 0.03, 0.56, i % 2 ? 'z' : 'x', BROWN, unseen);
      bird(b, x + (i % 2 ? 0 : s * 0.4), y + 0.17, z + (i % 2 ? s * 0.4 : 0), 0.13, c, w, i % 2 ? 1.57 : 0);
    });
  };
  perch(18.2, 2.1, [[1.15, 1, RED, BLUE], [1.45, 1, BLUE, YELLOW], [1.8, -1, GREEN, RED]]);
  perch(22.12, 4.35, [[1.2, -1, '#ffffff', PINK], [1.5, -1, YELLOW, GREEN], [1.85, -1, ORANGE, RED]]);
  // A golden cage
  const [gx, gz] = [21.55, 7.05];
  [0, 1.75].forEach((y) => cyl(gx, y, gz, 0.74, 0.12, YELLOW, { solid: false, sides: 20 }));
  for (let k = 0; k < 16; k++) cyl(gx + Math.cos(k * 0.3927) * 0.7, 0.12, gz + Math.sin(k * 0.3927) * 0.7, 0.018, 1.65, YELLOW, { ...unseen, sides: 6 });
  cyl(gx, 1.87, gz, 0.72, 0.5, YELLOW, { solid: false, r2: 0.06, sides: 16 });
  ball(gx, 2.42, gz, 0.08, YELLOW, unseen);
  log(gx, 0.95, gz, 0.025, 1.36, 'x', BROWN, unseen);
  bird(b, gx - 0.2, 1.16, gz, 0.17, BLUE, '#ffffff', 3.4);
  bird(b, gx + 0.25, 1.13, gz, 0.15, YELLOW, ORANGE, 2.8);
  bumpRound(gx, 0, gz, 0.74, 2.3, 5);
  hang(22.5, 5.6, 1, 0.6, 1.5, 1.7, 'birdhouses', '#ffffff');
  hang(17.5, 3.4, 3, 0.9, 1.4, 1.4, 'toucanpicture', '#ffffff');
  hang(20.7, 8, 2, 1.0, 1.0, 1.2, 'eggchart', TEAL);
  loose('bird-nest', 18.0, 7.1);
  loose('bird-owl', 19.0, 3.0);
  loose('bird-parrot', 21.15, 3.1);
  loose('bird-green', 18.9, 4.6);
  loose('bird-egg', 20.6, 5.5);
  loose('bird-nest', 21.7, 1.1);
  loose('plant-tulips', 19.2, 1.15);
  loose('bird-flamingo', 20.3, 6.7, 2);

  // ---- the reptile house: tanks along two walls, and a crocodile in the middle
  [[23.42, 'frogtank'], [24.96, 'chameleontank'], [26.5, 'turtletank']].forEach(([x, tex]) => tank(x, 0.46, 0, 1.5, tex));
  [[1.6, 'snaketank'], [3.14, 'lizardtank'], [4.68, 'snaketank2'], [6.22, 'geckotank']].forEach(([z, tex]) => tank(27.54, z, 1, 1.5, tex));
  tank(27.54, 7.45, 1, 0.9, 'frogtank');
  box(27.6, 0, 0.46, 0.7, 1.78, 0.75, DARK);
  const pit = facing(24.7, 4.7, 2);
  pit.box(0, 0, 0, 1.4, 0.22, 3.0, '#c9a878', { sides: { 2: paper('rocks') } });
  pit.box(0, 0.22, 0, 1.2, 0.02, 2.8, SAND, unseen);
  const croc = '#5f9a4a';
  pit.box(0, 0.24, 0.1, 0.5, 0.26, 1.0, croc);
  [[-0.55, 0.38, 0.2, 0.42], [-0.92, 0.26, 0.15, 0.36], [-1.22, 0.14, 0.11, 0.3]].forEach(([z, w, h, d]) => pit.box(0, 0.24, z, w, h, d, croc));
  pit.box(0, 0.3, 0.78, 0.42, 0.2, 0.42, croc);
  pit.box(0, 0.26, 1.15, 0.32, 0.08, 0.5, '#4f843d');
  pit.box(0, 0.44, 1.13, 0.32, 0.08, 0.5, croc, { ...unseen, tilt: [0, -0.28] });
  pit.bump(0, 0.26, 1.13, 0.32, 0.34, 0.5);
  line(0.96, 1.36, 5).forEach((z) => sides.forEach((a) => (pit.cyl(a * 0.13, 0.34, z, 0.025, 0.07, '#ffffff', { ...unseen, r2: 0.003, sides: 6 }))));
  sides.forEach((a) => {
    pit.ball(a * 0.13, 0.55, 0.72, 0.07, croc, unseen);
    pit.ball(a * 0.13, 0.58, 0.77, 0.035, YELLOW, unseen);
    pit.ball(a * 0.13, 0.585, 0.8, 0.018, INK, unseen);
    [-0.25, 0.42].forEach((z) => pit.ball(a * 0.32, 0.3, z, 0.1, '#4f843d', { ...unseen, squash: 0.6 }));
  });
  line(-1.2, 0.5, 9).forEach((z, i) => pit.cyl(0, i > 3 ? 0.49 : 0.36 + i * 0.03, z, 0.055, 0.09, '#4f843d', { ...unseen, r2: 0.005, sides: 6 }));
  hang(22.5, 5.6, 3, 0.8, 1.5, 1.5, 'snakeposter', YELLOW);
  hang(23.5, 8, 2, 0.9, 1.4, 1.3, 'chameleonposter', '#ffffff');
  loose('wild-turtle', 23.3, 3.9);
  loose('bird-egg', 26.4, 1.5);
  loose('plant-cactus', 23.1, 6.9);
  loose('plant-grass', 26.4, 3.4);
  loose('keeper-can', 26.5, 5.3);
  loose('wild-turtle', 26.35, 6.75, 1);
  loose('food-carrots', 23.4, 1.25);
  loose('cone', 25.9, 2.3);

  // ---- the penguins' beach
  rock(1.05, 9.05, 1.0, 0.5, 0, '#d9f0fa', 0.82, 7);
  rock(0.66, 8.75, 0.66, 0.75, 0.5, '#c3e4f4', 0.55, 6);
  rock(0.62, 8.75, 0.35, 0.5, 1.25, '#ffffff', 0.35, 6);
  const [px, pz] = [3.3, 10.95];
  for (let i = 0; i < 18; i++) {
    const a = ((i + 0.5) / 18) * Math.PI * 2;
    angled(px + Math.sin(a) * 1.45, pz + Math.cos(a) * 1.45, a).box(0, 0, 0, 0.55, 0.2, 0.26, i % 2 ? '#ffffff' : '#dbeffa');
  }
  cyl(px, 0, pz, 1.38, 0.1, '#4fb4dc', { solid: false, sides: 28 });
  bumpRound(px, 0, pz, 1.36, 0.1, 9);
  rock(px - 0.35, pz - 0.3, 0.55, 0.32, 0.1, '#ffffff', 0.75, 7);
  // A slide made of ice
  box(0.72, 0, 13.25, 1.26, 1.0, 1.3, { tex: 'iceblocks', color: '#ffffff', world: true });
  box(1.55, 0, 13.25, 0.4, 0.66, 1.0, '#c3e4f4');
  box(1.95, 0, 13.25, 0.4, 0.34, 1.0, '#c3e4f4');
  box(1.78, 0.6, 13.25, 1.35, 0.07, 0.9, '#ffffff', { ...unseen, tilt: [2, -0.73] });
  // A parasol, because it's a beach
  cyl(6.6, 0, 8.45, 0.22, 0.08, '#ffffff');
  cyl(6.6, 0.08, 8.45, 0.04, 1.95, '#ffffff');
  cyl(6.6, 1.72, 8.75, 0.95, 0.42, { tex: 'redawning', color: '#ffffff', fit: [6, 1] }, { ...unseen, r2: 0.04, sides: 12 });
  const deck = facing(5.55, 8.78, 0);
  deck.box(0, 0.1, 0.1, 0.62, 0.2, 0.9, { tex: 'candystripes', color: '#ffffff', fit: [2, 2] });
  deck.box(0, 0.1, -0.42, 0.62, 0.66, 0.16, { tex: 'candystripes', color: '#ffffff', fit: [2, 2] });
  sides.forEach((a) => [-0.4, 0.45].forEach((z) => deck.box(a * 0.27, 0, z, 0.06, 0.12, 0.06, WOOD, unseen)));
  hang(0, 11.1, 3, 0.6, 1.7, 1.6, 'penguinposter', '#ffffff');
  hang(6.2, 14, 2, 0.6, 1.8, 1.5, 'fishposter', '#ffffff');
  loose('sea-penguin', 2.95, 10.65, 1, 0.42);
  loose('sea-penguin', 5.4, 10.1, 1);
  loose('sea-chick', 5.75, 11.7, 1);
  loose('sea-bucket', 5.5, 12.9);
  loose('sea-penguin', 1.0, 11.5, 3);
  loose('sea-crab', 6.7, 13.0, 2);
  loose('sea-star', 2.6, 9.0);
  loose('keeper-mop', 6.95, 9.6);
  loose('sea-chick', 2.9, 13.05);

  // ---- the plaza: an elephant in the fountain
  const [fx, fz] = [13.7, 11.1];
  cyl(fx, 0, fz, 1.2, 0.46, PRINT('rocks', 8, 1), { solid: false, sides: 24, cap: { tex: 'plain', color: '#6cc9e4' } });
  bumpRound(fx, 0, fz, 1.2, 0.46, 7);
  cyl(fx, 0.44, fz, 1.27, 0.08, '#efe6d2', { solid: false, sides: 24, cap: { tex: 'plain', color: '#efe6d2' } });
  cyl(fx, 0.46, fz, 1.05, 0.08, '#6cc9e4', { solid: false, sides: 24 });
  const spray = facing(fx, fz, 1);
  const skin = '#9fb0c4';
  spray.cyl(0, 0.5, 0, 0.46, 0.22, STONE, { r2: 0.4 });
  spray.ball(0, 1.05, -0.05, 0.4, skin, { ...unseen, squash: 0.95 });
  spray.ball(0, 1.5, 0.16, 0.29, skin, unseen);
  sides.forEach((a) => {
    spray.log(a * 0.32, 1.54, 0.08, 0.26, 0.06, 'z', skin, { ...unseen, cap: { tex: 'plain', color: '#f3b8c6' } });
    spray.ball(a * 0.12, 1.6, 0.4, 0.032, INK, unseen);
    spray.ball(a * 0.24, 0.84, 0.3, 0.16, skin, unseen);
    spray.ball(a * 0.33, 1.08, 0.2, 0.12, skin, { ...unseen, squash: 1.5 });
  });
  [[1.42, 0.46, 0.1], [1.42, 0.58, 0.09], [1.5, 0.68, 0.08], [1.62, 0.72, 0.075], [1.74, 0.7, 0.07]].forEach(([y, z, r]) => spray.ball(0, y, z, r, skin, unseen));
  [[1.92, 0.74], [2.05, 0.84], [2.1, 0.98], [2.02, 1.1], [1.85, 1.18], [1.6, 1.22], [1.3, 1.22], [1.0, 1.2], [0.75, 1.16]].forEach(([y, z]) => [-0.05, 0.05].forEach((x) => spray.ball(x, y, z, 0.045, '#c5edf9', { ...unseen, sides: 6 })));
  spray.bump(0, 0.5, 0.02, 0.8, 1.32, 0.8);
  stall(11.8, 8.76, 0, 1.9, {
    awning: 'limeawning', sign: 'signsnacks', front: PRINT('leopardprint', 3, 1), back: { tex: 'fruitshelf', color: '#ffffff', fit: [2, 1] }, dark: GREEN,
    goods: (f) => [[-0.65, ORANGE], [-0.3, LIME], [0.05, RED], [0.4, YELLOW], [0.7, PINK]].forEach(([x, c]) => (f.cyl(x, 0.91, 0.1, 0.07, 0.17, '#ffffff', { ...unseen, r2: 0.09 }), f.cyl(x, 0.95, 0.1, 0.082, 0.1, c, { ...unseen, r2: 0.092 }), f.cyl(x + 0.02, 1.06, 0.1, 0.01, 0.14, INK, { ...unseen, sides: 6 }))),
  });
  stall(13.2, 13.24, 2, 1.9, {
    awning: 'redawning', sign: 'signmasks', front: PRINT('giraffeprint', 3, 1), back: { tex: 'animalmasks', color: '#ffffff', fit: [2, 1] }, dark: BLUE,
    goods: (f) => [[-0.6, 'leopardprint'], [0, 'zebraprint'], [0.6, 'giraffeprint']].forEach(([x, tex]) => (f.ball(x, 1.05, 0.05, 0.13, PRINT(tex, 2, 1), unseen), sides.forEach((a) => f.ball(x + a * 0.1, 1.17, 0.05, 0.045, INK, unseen)))),
  });
  hang(16.75, 8, 0, 0.35, 2.3, 1.9, 'zoomap', BROWN);
  // Animals out of leaves
  const hedge = (x, z, dir) => {
    const f = facing(x, z, dir);
    f.box(0, 0, 0, 0.9, 0.16, 1.5, '#ffffff');
    [[0, 0.72, -0.25, 0.5], [0, 0.98, 0.35, 0.36]].forEach((p) => f.ball(...p, LEAVES, unseen));
    sides.forEach((a) => {
      [-0.5, 0.02].forEach((q) => f.cyl(a * 0.25, 0.16, q, 0.14, 0.4, LEAVES, unseen));
      f.ball(a * 0.34, 1.05, 0.25, 0.22, LEAVES, { ...unseen, squash: 1.1 });
    });
    [[0.82, 0.68, 0.13], [0.64, 0.74, 0.11], [0.48, 0.76, 0.1], [0.34, 0.82, 0.1]].forEach(([y, q, r]) => f.ball(0, y, q, r, LEAVES, unseen));
    f.bump(0, 0.16, -0.05, 0.9, 1.05, 1.3);
  };
  hedge(8.45, 13.1, 3);
  // Three animals on top of each other
  const totem = facing(20.07, 9.15, 1);
  [[0, LIME, INK], [0.72, FUR, '#e3b48c'], [1.44, '#f0b552', '#b5622a']].forEach(([y, c, dark], i) => {
    totem.cyl(0, y, 0, 0.34, 0.7, c, { sides: 16 });
    totem.cyl(0, y + 0.66, 0, 0.36, 0.06, BROWN, unseen);
    sides.forEach((a) => {
      totem.ball(a * 0.13, y + 0.46, 0.29, 0.08, '#ffffff', unseen);
      totem.ball(a * 0.13, y + 0.46, 0.355, 0.036, INK, unseen);
      totem.ball(a * 0.36, y + (i ? 0.5 : 0.62), 0, 0.11, i ? dark : c, unseen);
    });
    totem.box(0, y + 0.16, 0.31, 0.3, 0.1, 0.08, i ? dark : '#4f843d', unseen);
    totem.ball(0, y + 0.32, 0.34, 0.05, i ? INK : '#4f843d', unseen);
  });
  cyl(20.07, 2.16, 9.15, 0.22, 0.3, RED, { r2: 0.34, sides: 8 });
  const lamp = { color: GREEN };
  lamppost(9.25, 13.72, lamp);
  lamppost(16.0, 13.5, lamp);
  lamppost(17.95, 8.45, lamp);
  loose('bird-flamingo', 9.0, 11.9);
  loose('bird-flamingo', 9.6, 9.6);
  loose('sign-post', 11.2, 11.2);
  loose('sign-drink', 16.6, 10.9);
  loose('sign-bin', 15.6, 8.45);
  loose('shop-balloon', 16.4, 12.3);
  loose('shop-viewer', 18.0, 11.9);
  loose('cone', 15.8, 9.8);
  loose('sign-bin', 20.05, 13.1, 1);
  loose('wild-zebra', 18.2, 10.1, 1);
  loose('keeper-barrow', 11.5, 12.2);
  loose('shop-camera', 10.9, 9.9);

  // ---- the aquarium: a wall of water, and a pillar of it
  box(27.66, 0, 11, 0.52, 0.34, 5.8, NAVY);
  box(27.68, 0.34, 11, 0.48, 2.34, 5.8, NAVY, { sides: { 1: { tex: 'bigtank', color: '#ffffff', fit: [2, 1], glow: true } } });
  box(27.66, 2.68, 11, 0.52, H - 2.68, 5.8, NAVY);
  const jelly = (x, z, r) => {
    cyl(x, 0, z, r + 0.08, 0.3, NAVY, { solid: false, sides: 20 });
    cyl(x, 0.3, z, r, 2.4, { tex: 'jellytank', color: '#ffffff', fit: [2, 1], glow: true }, { solid: false, sides: 20 });
    cyl(x, 2.7, z, r + 0.08, H - 2.7, NAVY, { solid: false, sides: 20 });
    bumpRound(x, 0, z, r + 0.05, H, 5);
  };
  jelly(24.4, 11.05, 0.6);
  jelly(21.35, 8.85, 0.45);
  const pool = facing(21.75, 13.3, 2);
  pool.box(0, 0, 0, 2.2, 0.56, 1.16, PRINT('rocks', 3, 1));
  pool.box(0, 0.56, 0, 2.0, 0.02, 0.96, '#6cc9e4', unseen);
  [[-0.6, 0.15, ORANGE], [0.15, -0.2, PINK], [0.7, 0.2, YELLOW]].forEach(([x, z, c]) => {
    for (let k = 0; k < 5; k++) pool.ball(x + Math.cos(k * 1.2566) * 0.09, 0.59, z + Math.sin(k * 1.2566) * 0.09, 0.055, c, { ...unseen, squash: 0.5 });
    pool.ball(x, 0.6, z, 0.075, c, { ...unseen, squash: 0.5 });
  });
  // A whale and some fish, hanging from the ceiling
  ball(23.0, 2.72, 12.2, 0.4, '#5a8fc4', { ...unseen, squash: 0.62 });
  ball(23.0, 2.62, 12.2, 0.36, '#dff0fa', { ...unseen, squash: 0.5 });
  ball(23.5, 2.74, 12.2, 0.2, '#5a8fc4', { ...unseen, squash: 0.6 });
  sides.forEach((a) => (ball(23.78, 2.84, 12.2 + a * 0.14, 0.13, '#5a8fc4', { ...unseen, squash: 0.35 }), ball(22.72, 2.74, 12.2 + a * 0.24, 0.03, INK, unseen)));
  [[25.6, 2.55, 9.4, ORANGE], [26.1, 2.7, 12.6, YELLOW], [22.6, 2.6, 9.9, PINK]].forEach(([x, y, z, c]) => {
    ball(x, y, z, 0.16, c, { ...unseen, squash: 0.75 });
    box(x + 0.2, y - 0.09, z, 0.12, 0.18, 0.05, c, unseen);
    cyl(x, y + 0.1, z, 0.008, H - y - 0.1, '#ffffff', { ...unseen, sides: 5 });
    sides.forEach((a) => ball(x - 0.1, y + 0.03, z + a * 0.11, 0.025, INK, unseen));
  });
  hang(23.1, 8, 0, 0.8, 1.7, 1.5, 'whalepicture', '#5fc7e0');
  hang(26.4, 14, 2, 0.8, 1.6, 1.5, 'fishposter', '#5fc7e0');
  hang(20.5, 12.4, 3, 1.4, 0.7, 1.0, 'octopicture', '#5fc7e0');
  loose('sea-chest', 26.9, 8.47);
  loose('sea-clam', 22.9, 9.4);
  loose('sea-helmet', 26.4, 10.4);
  loose('sea-star', 25.9, 12.0);
  loose('sea-crab', 22.7, 11.3, 1);
  loose('sea-chest', 26.6, 13.53, 2);
  loose('sea-clam', 23.0, 12.4);
  loose('sea-helmet', 25.4, 10.0);

  // ---- the farm
  const barn = facing(1.98, 19.2, 2);
  barn.box(0, 0, 0, 3.8, 2.1, 1.44, RED, { sides: { [barn.front]: picture('barnfront'), 0: PRINT('barnwood', 1, 1), 1: PRINT('barnwood', 1, 1) } });
  barn.roof(0, 2.1, 0, 4.0, 0.95, 1.6, 'x', '#6b4a3a', { end: RED });
  const tractor = facing(6.35, 19.05, 1);
  tractor.box(0, 0.34, 0.42, 0.62, 0.5, 1.1, GREEN);
  tractor.box(0, 0.34, -0.5, 0.8, 0.34, 0.8, GREEN);
  tractor.box(0, 0.68, -0.62, 0.5, 0.1, 0.4, YELLOW, unseen);
  tractor.box(0, 0.7, -0.82, 0.5, 0.36, 0.08, YELLOW, unseen);
  tractor.box(0, 0.4, 0.98, 0.5, 0.36, 0.03, INK, unseen);
  tractor.cyl(0.18, 0.84, 0.6, 0.04, 0.5, INK, unseen);
  tractor.log(0, 0.96, 0.02, 0.16, 0.03, 'z', INK, unseen);
  sides.forEach((a) => {
    tractor.log(a * 0.52, 0.46, -0.5, 0.46, 0.24, 'x', INK, { cap: picture('bigwheel') });
    tractor.log(a * 0.4, 0.27, 0.66, 0.27, 0.18, 'x', INK, { ...unseen, cap: picture('bigwheel') });
    tractor.ball(a * 0.2, 0.68, 0.98, 0.06, glow('#fff6c9'), unseen);
    tractor.box(a * 0.36, 0.68, -0.86, 0.05, 1.0, 0.05, INK, unseen);
    tractor.box(a * 0.36, 0.68, -0.24, 0.05, 1.0, 0.05, INK, unseen);
  });
  tractor.box(0, 1.68, -0.55, 0.92, 0.07, 0.86, YELLOW, unseen);
  tractor.bump(0, 0, 0, 0.96, 0.8, 2.0);
  const [wx, wz] = [5.6, 14.75];
  cyl(wx, 0, wz, 0.55, 0.6, PRINT('rocks', 4, 1), { cap: { tex: 'plain', color: '#4a90b5' } });
  cyl(wx, 0.56, wz, 0.6, 0.08, STONE, { solid: false, cap: { tex: 'plain', color: '#4a90b5' } });
  sides.forEach((a) => box(wx + a * 0.5, 0.6, wz, 0.08, 1.05, 0.08, DARK, unseen));
  b.roof(wx, 1.62, wz, 1.4, 0.45, 1.0, 'x', { tex: 'barnwood', color: '#ffffff', fit: [3, 1] }, unseen);
  log(wx, 1.35, wz, 0.05, 0.94, 'x', WOOD, unseen);
  cyl(wx, 0.92, wz, 0.09, 0.16, BLUE, unseen);
  cyl(wx, 1.06, wz, 0.01, 0.3, CREAM, { ...unseen, sides: 5 });
  box(4.62, 0, 19.42, 1.4, 0.62, 1.0, { tex: 'straw', fit: [3, 1] });
  sides.forEach((a) => box(4.62 + a * 0.36, 0, 19.42, 0.06, 0.625, 1.02, '#b5622a', unseen));
  // The pigs' corner, with mud
  fence('x', 16.35, 0.08, 2.5, { high: 0.75, look: '#ffffff', every: 0.5, post: 0.07, rails: [0.35, 0.72], gaps: [[0.5, 2.0]] });
  fence('z', 2.5, 14.08, 16.35, { high: 0.75, look: '#ffffff', every: 0.5, post: 0.07, rails: [0.35, 0.72], gaps: [[14.45, 15.75]] });
  cyl(1.25, 0, 15.2, 0.85, 0.012, '#9a6b45', { solid: false, sides: 18 });
  cyl(1.5, 0, 15.0, 0.4, 0.015, '#85593a', { solid: false, sides: 14 });
  hang(0, 17.4, 3, 0.7, 1.4, 1.2, 'cowpicture', '#ffffff');
  loose('farm-pig', 0.5, 15.0, 0);
  loose('farm-pig', 1.25, 14.47, 1);
  loose('farm-sheep', 3.6, 16.6, 1);
  loose('farm-chicken', 7.5, 14.47);
  loose('farm-calf', 5.3, 17.0, 1);
  loose('farm-milk', 4.35, 18.6, 2);
  loose('farm-hay', 0.55, 17.9, 3);
  loose('food-sack', 7.5, 15.8, 1);
  loose('farm-chicken', 2.5, 17.6);
  loose('keeper-barrow', 6.6, 16.7);
  loose('farm-hay', 5.0, 16.0, 1);

  // ---- the gift shop
  const till = facing(11.75, 19.38, 2);
  till.box(0, 0, 0, 3.3, 0.92, 1.06, '#ffffff', { sides: { [till.front]: PRINT('leopardprint', 4, 1), 0: ORANGE, 1: ORANGE } });
  till.box(0, 0.92, 0, 3.36, 0.06, 1.12, YELLOW);
  till.box(0.75, 0.98, 0.1, 0.46, 0.2, 0.4, TEAL, unseen);
  till.box(0.75, 1.18, 0, 0.4, 0.2, 0.12, TEAL, { ...unseen, sides: { [till.front]: glow('#d6f7c9') } });
  [[-0.9, 'zebraprint'], [-0.55, 'leopardprint'], [-0.2, 'giraffeprint']].forEach(([x, tex]) => till.cyl(x, 0.98, 0.15, 0.09, 0.2, PRINT(tex, 2, 1), unseen));
  hang(11.75, 20, 2, 1.35, 2.8, 1.35, 'plushshelf', '#ffffff');
  const shelf = (x, z, dir, w, tex, n = 1) => {
    const f = facing(x, z, dir);
    f.box(0, 0, 0, w, 1.85, 0.42, '#ffffff', { sides: { [f.front]: { tex, fit: [n, 1] } } });
    f.box(0, 1.85, 0, w + 0.06, 0.08, 0.48, ORANGE);
  };
  // The biggest panda there is
  const giant = angled(8.95, 19.2, 2.5);
  giant.ball(0, 0.52, 0, 0.6, '#ffffff', { ...unseen, squash: 0.95 });
  giant.ball(0, 0.92, 0, 0.48, INK, { ...unseen, squash: 0.5 });
  giant.ball(0, 1.38, 0.04, 0.47, '#ffffff', { ...unseen, squash: 0.92 });
  giant.ball(0, 1.26, 0.48, 0.07, INK, unseen);
  sides.forEach((a) => {
    giant.ball(a * 0.35, 1.76, 0, 0.17, INK, unseen);
    giant.ball(a * 0.18, 1.44, 0.4, 0.12, INK, { ...unseen, squash: 1.25 });
    giant.ball(a * 0.17, 1.46, 0.505, 0.035, '#ffffff', unseen);
    giant.ball(a * 0.56, 0.78, 0.16, 0.2, INK, { ...unseen, squash: 1.5 });
    giant.ball(a * 0.34, 0.2, 0.5, 0.23, INK, unseen);
    giant.ball(a * 0.34, 0.2, 0.68, 0.11, '#6b6672', { ...unseen, squash: 1.1 });
  });
  giant.bump(0, 0, 0.52, 1.14, 0.42, 0.5);
  bump(8.85, 0, 19.25, 1.5, 1.1, 1.3);
  bump(8.9, 1.1, 19.2, 0.95, 0.8, 0.95);
  shelf(8.98, 14.31, 0, 1.7, 'mugshelf');
  shelf(12.56, 14.31, 0, 1.6, 'hatshelf');
  cyl(10.75, 0, 16.95, 0.62, 0.5, PRINT('pawstripes', 3, 1), { r2: 0.56 });
  cyl(10.75, 0.5, 16.95, 0.66, 0.06, ORANGE);
  hang(8, 15.5, 3, 0.8, 1.2, 1.4, 'tigerpicture', ORANGE);
  hang(13.5, 15.4, 1, 0.8, 1.2, 1.4, 'pandapicture', ORANGE);
  hang(13.5, 18.6, 1, 1.1, 1.0, 1.2, 'tigerpicture', TEAL);
  loose('shop-panda', 10.75, 16.95, 0, 0.56);
  loose('shop-postcards', 8.55, 15.6, 3);
  loose('shop-camera', 12.95, 15.85, 1);
  loose('shop-balloon', 11.95, 14.98);
  loose('shop-panda', 13.05, 18.3, 1);
  loose('shop-postcards', 10.7, 18.5);
  loose('keeper-hat', 9.75, 15.15);

  // ---- the way in
  const hutLook = { front: PRINT('bamboo', 2, 1), glass: 'zoowindow', sign: 'zootickets', roof: { tex: 'straw', fit: [4, 1] }, trim: BROWN };
  booth(19.8, 19.2, 1, hutLook);
  hang(16.9, 20, 2, 0.02, 2.9, 2.9, 'zoogate', null);
  [14.86, 19.14].forEach((x) => {
    cyl(x, 0, 14, 0.13, 3.1, PRINT('bamboo', 1, 3));
    ball(x, 3.2, 14, 0.24, LEAVES, unseen);
  });
  box(17, 2.35, 14, 4.2, 0.7, 0.14, BROWN, { ...unseen, sides: { 4: picture('zoosign'), 5: picture('zoosign') } });
  bird(b, 15.6, 3.22, 14, 0.17, RED, BLUE, 0.3);
  bird(b, 18.4, 3.22, 14, 0.17, BLUE, YELLOW, -0.3);
  hedge(14.4, 19.1, 2);
  lamppost(20.05, 14.6, lamp);
  hang(13.5, 15.2, 3, 0.55, 1.3, 1.5, 'tigerpicture', '#ffffff');
  loose('sign-post', 14.2, 14.9);
  loose('plant', 19.95, 17.9, 1);
  loose('sign', 14.4, 16.0);
  loose('plant-tulips', 18.75, 19.5, 2);
  loose('shop-viewer', 15.5, 19.48, 2);
  loose('cone', 19.7, 15.3);

  // ---- the animal doctor
  const exam = facing(24.3, 17.1, 0);
  exam.box(0, 0, 0, 1.9, 0.62, 0.74, TEAL);
  exam.box(0, 0.62, 0, 2.0, 0.14, 0.84, '#dfe8ec');
  exam.box(0, 0.76, 0, 1.9, 0.04, 0.74, '#ffffff', { ...unseen, sides: { 2: PRINT('pawstripes', 2, 1) } });
  // A tiger with a bandage
  exam.log(-0.2, 0.97, 0, 0.17, 0.62, 'x', PRINT('tigerprint', 2, 1), { ...unseen, cap: ORANGE });
  exam.ball(-0.5, 0.97, 0, 0.17, ORANGE, unseen);
  [[-0.5, 0.2], [0.04, 0.2], [-0.4, -0.2], [0.1, -0.2]].forEach(([x, z]) => exam.log(x, 0.84, z, 0.05, 0.3, 'x', ORANGE, unseen));
  exam.ball(0.28, 1.06, 0.03, 0.2, ORANGE, unseen);
  exam.cyl(0.28, 1.12, 0.03, 0.2, 0.08, '#ffffff', unseen);
  exam.ball(0.34, 1.0, 0.18, 0.08, CREAM, { ...unseen, squash: 0.8 });
  exam.ball(0.35, 1.03, 0.255, 0.028, INK, unseen);
  sides.forEach((a) => {
    exam.ball(0.28 + a * 0.13, 1.24, 0, 0.06, ORANGE, unseen);
    exam.ball(0.31 + a * 0.07, 1.09, 0.205, 0.02, INK, unseen);
  });
  exam.log(-0.78, 0.86, 0.05, 0.04, 0.34, 'x', INK, unseen);
  exam.bump(-0.1, 0.76, 0.02, 1.1, 0.48, 0.4);
  cyl(24.3, 2.45, 17.1, 0.3, 0.16, TEAL, { ...unseen, r2: 0.12, cap: glow('#fffbe0') });
  cyl(24.3, 2.6, 17.1, 0.02, H - 2.6, '#c7d0d8', { ...unseen, sides: 6 });
  T.cabinet(3.8, 0.86, 0.56, '#7fcdbb', '#ffffff', 6)(facing(25.25, 19.63, 2));
  box(25.25, 0.86, 19.63, 3.9, 0.06, 0.62, '#ffffff');
  [[23.7, RED], [23.98, YELLOW], [24.24, BLUE]].forEach(([x, c]) => (cyl(x, 0.92, 19.65, 0.1, 0.22, c, unseen), cyl(x, 1.14, 19.65, 0.07, 0.05, '#ffffff', unseen)));
  box(25.5, 0.92, 19.6, 0.8, 0.03, 0.4, '#9fd4e6', unseen);
  hang(25.25, 20, 2, 1.3, 2.6, 1.2, 'medicine', TEAL);
  const cages = facing(27.63, 18.45, 1);
  cages.box(0, 0, 0, 2.9, 1.9, 0.56, '#dfe8ec', { sides: { [cages.front]: { tex: 'cages', fit: [1, 1] } } });
  hang(25.9, 14, 0, 0.9, 1.2, 1.3, lit('xray1'), INK);
  hang(27.2, 14, 0, 0.9, 1.0, 1.3, lit('xray2'), INK);
  hang(28, 15.4, 1, 0.75, 1.5, 1.5, 'eyechart', TEAL);
  hang(22.0, 14, 0, 0.85, 1.5, 1.3, 'dogposter', TEAL);
  const desk = facing(21.45, 18.7, 0);
  desk.box(0, 0, 0, 1.5, 0.9, 0.56, '#ffffff', { sides: { [desk.front]: picture('vetsign'), [desk.back]: TEAL, 0: TEAL, 1: TEAL } });
  desk.box(0, 0.9, 0, 1.56, 0.06, 0.64, WOOD);
  desk.box(0.35, 0.96, -0.05, 0.4, 0.3, 0.05, INK, unseen);
  hang(20.5, 18.6, 3, 1.25, 0.9, 1.2, 'eyechart', TEAL);
  loose('vet-bag', 22.6, 16.3);
  loose('vet-scale', 21.2, 14.6);
  loose('vet-bandage', 26.0, 14.55);
  loose('vet-bottle', 26.95, 18.95);
  loose('vet-thermometer', 22.95, 14.5);
  loose('vet-bandage', 27.48, 14.52);
  loose('food-bowl', 22.1, 14.5);
  loose('vet-bottle', 21.2, 19.55);
  loose('keeper-box', 27.52, 16.5, 1);

  scenery(b, b.R);
  return b.map({
    id: 'zoo',
    where: 'the zoo',
    ceiling: '#f4fbf8',
    things: THINGS,
    sky: { top: '#54b4ee', low: '#e4f6ff' },
    light: { above: '#ffffff', below: '#dde6cf', soft: 2.2, sun: '#fff3d6', bright: 1.35 },
    // Everybody starts at the way in.
    spawn: { x: 15.5, z: 18.2, yaw: 0 },
    cams: [
      { name: 'Way in', at: [20.0, 2.9, 14.9], to: [16.0, 0.5, 18.4] },
      { name: 'Savanna', at: [10.5, 2.9, 0.5], to: [4.4, 0.5, 5.0] },
      { name: 'Savanna 2', at: [0.5, 2.9, 7.5], to: [6.4, 0.5, 3.0] },
      { name: 'Monkey house', at: [11.4, 2.3, 5.7], to: [15.4, 0.6, 1.8] },
      { name: 'Monkey house 2', at: [17.1, 2.1, 0.6], to: [13.2, 0.5, 6.0] },
      { name: 'Bird house', at: [17.9, 2.9, 7.6], to: [20.8, 0.5, 2.6] },
      { name: 'Reptile house', at: [22.9, 2.9, 7.6], to: [25.8, 0.5, 2.2] },
      { name: 'Penguin beach', at: [7.0, 2.9, 13.5], to: [2.4, 0.4, 10.2] },
      { name: 'Plaza', at: [8.0, 2.9, 8.5], to: [13.0, 0.5, 11.6] },
      { name: 'Plaza 2', at: [20.0, 2.9, 13.5], to: [14.6, 0.5, 10.2] },
      { name: 'Aquarium', at: [21.0, 2.9, 12.2], to: [26.0, 0.5, 10.4] },
      { name: 'Farm', at: [7.6, 2.9, 14.4], to: [2.6, 0.4, 17.6] },
      { name: 'Gift shop', at: [13.1, 2.9, 14.9], to: [9.8, 0.5, 18.0] },
      { name: 'Animal doctor', at: [20.9, 2.9, 14.5], to: [25.4, 0.5, 17.8] },
    ],
  });
}

// A bird on a branch. a: which way it looks.
function bird({ angled }, x, y, z, r, body, wing, a) {
  const f = angled(x, z, a, y);
  const small = { ...unseen, sides: 9 };
  f.ball(0, 0, 0, r * 0.86, body, { ...small, squash: 1.3 });
  f.ball(0, r * 1.45, r * 0.25, r * 0.68, body, small);
  f.cyl(0, r * 1.25, r * 0.85, r * 0.2, r * 0.42, ORANGE, { ...unseen, r2: 0.004, sides: 6 });
  f.box(0, -r * 1.9, -r * 0.55, r * 0.6, r * 1.6, r * 0.3, wing, unseen);
  sides.forEach((s) => {
    f.ball(s * r * 0.78, 0, -r * 0.1, r * 0.46, wing, { ...small, squash: 1.9 });
    f.ball(s * r * 0.34, r * 1.65, r * 0.78, r * 0.13, INK, { ...unseen, sides: 6 });
  });
}

// Behind the walls: a big top hat of trees, and animals that look over the wall. Nobody can get there.
function scenery({ box, cyl, ball, roof }, R) {
  const far = { far: true };
  const W = 28;
  const D = 20;
  box(14, -0.14, 10, 90, 0.02, 80, '#86bf6a', { ...far, solid: false });
  // The tops of the houses
  ['monkeys', 'birds', 'reptiles', 'aquarium', 'shop', 'doctor'].forEach((id) => {
    const r = R[id];
    const color = { monkeys: '#6f9f4c', birds: '#cfeef5', reptiles: '#c9a868', aquarium: '#3f8fd2', shop: '#f2a35c', doctor: '#e9f6f1' }[id];
    box((r.x0 + r.x1) / 2, H, (r.z0 + r.z1) / 2, r.x1 - r.x0, 0.12, r.z1 - r.z0, color, far);
  });
  const monkeys = R.monkeys;
  roof((monkeys.x0 + monkeys.x1) / 2, H + 0.1, 4, monkeys.x1 - monkeys.x0 + 0.6, 1.5, 8.5, 'x', { tex: 'straw', color: '#ffffff', fit: [6, 2] }, { ...far, end: '#8a5a33' });
  [[2.4, 2.3, 0.3, '#ffffff'], [2.3, 1.9, 0.8], [1.9, 1.1, 0.6], [1.1, 0.1, 0.3]].reduce((y, [r, r2, h, look]) => {
    cyl(20, y, 4, r, h, look ?? { tex: 'glassroof', color: '#ffffff', fit: [8, 1] }, { ...far, r2, sides: 16 });
    return y + h;
  }, H + 0.1);
  roof(24.25, H + 0.1, 17, 7.6, 1.2, 6.2, 'x', '#2f9d9a', { ...far, end: '#ffffff' });
  // A red cross on the doctor's roof, for the TV's look from above
  box(24.25, H + 1.0, 14.6, 0.5, 1.4, 0.1, RED, far);
  box(24.25, H + 1.45, 14.6, 1.4, 0.5, 0.1, RED, far);
  // Trees all around
  const r = dice(12);
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2;
    const [x, z] = [W / 2 + Math.cos(a) * (21 + r() * 9), D / 2 + Math.sin(a) * (16.5 + r() * 9)];
    const s = 1.7 + r() * 1.3;
    cyl(x, -0.1, z, 0.3, 3 + s, BROWN, { ...far, sides: 6 });
    ball(x, 3.4 + s, z, s, ['#5f9f54', '#74b35f', '#4f8f4c'][i % 3], { ...far, sides: 9, squash: 0.95 });
    if (i % 2) ball(x + s * 0.7, 2.9 + s, z + 0.4, s * 0.7, ['#74b35f', '#5f9f54'][i % 4 > 1 ? 1 : 0], { ...far, sides: 8 });
  }
  // Two giraffes and an elephant that are curious
  const neck = (x, z, look) => {
    cyl(x, 0, z, 0.42, 4.6, { tex: 'giraffeprint', color: '#ffffff', fit: [2, 4] }, { ...far, r2: 0.28, sides: 10 });
    ball(x, 4.8, z, 0.45, '#f2c14e', { ...far, sides: 12 });
    ball(x + look[0] * 0.45, 4.62, z + look[1] * 0.45, 0.32, '#f7dfa6', { ...far, sides: 12 });
    sides.forEach((a) => {
      const [sx, sz] = [look[1] * a, look[0] * a];
      cyl(x + sx * 0.16, 5.1, z + sz * 0.16, 0.05, 0.4, BROWN, { ...far, sides: 6 });
      ball(x + sx * 0.16, 5.55, z + sz * 0.16, 0.1, BROWN, { ...far, sides: 8 });
      ball(x + sx * 0.3 + look[0] * 0.3, 4.95, z + sz * 0.3 + look[1] * 0.3, 0.08, INK, { ...far, sides: 8 });
      ball(x + sx * 0.52, 4.95, z + sz * 0.52, 0.16, '#f2c14e', { ...far, sides: 8 });
    });
  };
  neck(3.0, -1.7, [0, 1]);
  neck(7.4, -2.6, [0, 1]);
  neck(-1.8, 5.4, [1, 0]);
  const big = '#9fb0c4';
  ball(16.6, 2.6, 22.6, 1.7, big, { ...far, sides: 16 });
  ball(16.6, 4.3, 21.7, 1.05, big, { ...far, sides: 14 });
  sides.forEach((a) => {
    ball(16.6 + a * 1.25, 4.5, 21.9, 0.85, big, { ...far, sides: 12 });
    ball(16.6 + a * 0.4, 4.6, 20.8, 0.12, INK, { ...far, sides: 8 });
  });
  [[4.05, 20.6, 0.34], [3.6, 20.5, 0.3], [3.3, 20.45, 0.26]].forEach(([y, z, q]) => ball(16.6, y, z, q, big, { ...far, sides: 10 }));
  // Hot air balloons
  [[-7, 13, -13, RED, YELLOW], [36, 15, -9, BLUE, '#ffffff'], [33, 12, 30, ORANGE, LIME]].forEach(([x, y, z, c, d]) => {
    ball(x, y, z, 2.2, c, { ...far, sides: 14, squash: 1.1 });
    cyl(x, y - 0.35, z, 2.26, 0.7, d, { ...far, sides: 14 });
    cyl(x, y - 3.1, z, 0.75, 1.0, c, { ...far, r2: 1.45, sides: 12 });
    box(x, y - 4.3, z, 0.9, 0.7, 0.9, WOOD, far);
  });
  [[-9, 15, 6, 2.2], [9, 17, -18, 2.6], [38, 16, 8, 2.4], [20, 18, 38, 2.6], [-6, 16, 30, 2]].forEach(([x, y, z, s]) => {
    ball(x, y, z, s, '#ffffff', { ...far, sides: 10, squash: 0.55 });
    ball(x + s, y - 0.3, z + 0.3, s * 0.7, '#ffffff', { ...far, sides: 9, squash: 0.55 });
    ball(x - s, y - 0.3, z, s * 0.65, '#ffffff', { ...far, sides: 9, squash: 0.55 });
  });
}

// ---------------------------------------------------------------- its patterns

const paw = (g, c, x, y, s = 1) => {
  disc(g, c, x, y + 8 * s, 17 * s, 14 * s);
  [[-21, -5], [-8, -17], [8, -17], [21, -5]].forEach(([a, b]) => disc(g, c, x + a * s, y + b * s, 6.5 * s, 8.5 * s));
};
// A pointed leaf that starts at x, y. a: which way it grows.
const leaf = (g, c, x, y, long, wide, a) => {
  const at = (t, k) => [x + t * long * Math.cos(a) - k * Math.sin(t * Math.PI) * wide * Math.sin(a), y + t * long * Math.sin(a) + k * Math.sin(t * Math.PI) * wide * Math.cos(a)];
  const steps = Array.from({ length: 13 }, (_, k) => k / 12);
  poly(g, c, [...steps.map((t) => at(t, 1)), ...steps.reverse().map((t) => at(t, -1))]);
};
const fish = (g, c, x, y, s = 1, way = 1, band = '#ffffff') => {
  poly(g, c, [[x - way * 24 * s, y], [x - way * 50 * s, y - 20 * s], [x - way * 50 * s, y + 20 * s]]);
  disc(g, c, x, y, 33 * s, 21 * s);
  fill(g, band, x - 5 * s, y - 20 * s, 10 * s, 40 * s);
  disc(g, '#ffffff', x + way * 18 * s, y - 5 * s, 7 * s);
  disc(g, INK, x + way * 19 * s, y - 5 * s, 3.6 * s);
};
const sun = (g, c, x, y, r) => {
  for (let k = 0; k < 12; k++) poly(g, c, [[x + Math.cos(k * 0.5236 - 0.13) * r * 1.1, y + Math.sin(k * 0.5236 - 0.13) * r * 1.1], [x + Math.cos(k * 0.5236) * r * 1.55, y + Math.sin(k * 0.5236) * r * 1.55], [x + Math.cos(k * 0.5236 + 0.13) * r * 1.1, y + Math.sin(k * 0.5236 + 0.13) * r * 1.1]]);
  disc(g, c, x, y, r);
};
const stare = (g, x, y, s, apart, r = 6) => sides.forEach((a) => (disc(g, '#ffffff', x + a * apart * s, y, r * 1.5 * s), disc(g, INK, x + a * apart * s, y + s, r * s)));
const smile = (g, c, x, y, r, thick = 0.62) => {
  g.fillStyle = c;
  g.beginPath();
  g.arc(x, y, r, 0.35, Math.PI - 0.35);
  g.arc(x, y - r * (1 - thick) * 0.9, r * 0.98, Math.PI - 0.42, 0.42, true);
  g.fill();
};
// Faces of animals, big and flat. At s = 1 they're about 120 wide.
const FACES = {
  lion: (g, x, y, s) => {
    for (let k = 0; k < 11; k++) disc(g, k % 2 ? '#b5622a' : '#c9722f', x + Math.cos(k * 0.571) * 42 * s, y + Math.sin(k * 0.571) * 42 * s, 20 * s);
    sides.forEach((a) => disc(g, '#f0b552', x + a * 33 * s, y - 34 * s, 13 * s));
    disc(g, '#f0b552', x, y, 42 * s);
    disc(g, CREAM, x, y + 19 * s, 23 * s, 16 * s);
    stare(g, x, y - 9 * s, s, 17);
    poly(g, INK, [[x - 10 * s, y + 7 * s], [x + 10 * s, y + 7 * s], [x, y + 18 * s]]);
    smile(g, INK, x, y + 15 * s, 13 * s);
  },
  tiger: (g, x, y, s) => {
    sides.forEach((a) => (disc(g, ORANGE, x + a * 36 * s, y - 36 * s, 17 * s), disc(g, CREAM, x + a * 36 * s, y - 36 * s, 8 * s)));
    disc(g, ORANGE, x, y, 53 * s, 48 * s);
    sides.forEach((a) => [[-12, 24], [6, 26], [23, 22]].forEach(([b, w]) => poly(g, INK, [[x + a * 53 * s, y + (b - 6) * s], [x + a * (53 - w) * s, y + b * s], [x + a * 50 * s, y + (b + 6) * s]])));
    [-15, 0, 15].forEach((b) => poly(g, INK, [[x + (b - 5) * s, y - (48 - Math.abs(b) * 0.2) * s], [x + (b + 5) * s, y - (48 - Math.abs(b) * 0.2) * s], [x + b * 0.8 * s, y - 24 * s]]));
    disc(g, '#ffffff', x, y + 21 * s, 27 * s, 17 * s);
    stare(g, x, y - 7 * s, s, 19);
    poly(g, PINK, [[x - 9 * s, y + 9 * s], [x + 9 * s, y + 9 * s], [x, y + 19 * s]]);
    smile(g, INK, x, y + 17 * s, 13 * s);
  },
  panda: (g, x, y, s) => {
    sides.forEach((a) => disc(g, INK, x + a * 38 * s, y - 36 * s, 18 * s));
    disc(g, '#ffffff', x, y, 53 * s, 48 * s);
    sides.forEach((a) => disc(g, INK, x + a * 20 * s, y - 4 * s, 13 * s, 17 * s, a * 0.5));
    sides.forEach((a) => (disc(g, '#ffffff', x + a * 18 * s, y - 6 * s, 6 * s), disc(g, INK, x + a * 18 * s, y - 5 * s, 3 * s)));
    disc(g, INK, x, y + 14 * s, 9 * s, 6 * s);
    smile(g, INK, x, y + 16 * s, 13 * s);
  },
  monkey: (g, x, y, s) => {
    sides.forEach((a) => (disc(g, '#7a4d2d', x + a * 50 * s, y - 2 * s, 18 * s), disc(g, '#f0c9a0', x + a * 50 * s, y - 2 * s, 10 * s)));
    disc(g, '#7a4d2d', x, y - 4 * s, 48 * s);
    sides.forEach((a) => disc(g, '#f0c9a0', x + a * 16 * s, y - 10 * s, 19 * s, 21 * s));
    disc(g, '#f0c9a0', x, y + 18 * s, 34 * s, 24 * s);
    stare(g, x, y - 10 * s, s, 16);
    sides.forEach((a) => disc(g, '#7a4d2d', x + a * 5 * s, y + 9 * s, 2.6 * s));
    smile(g, RED, x, y + 14 * s, 21 * s, 0.9);
  },
  zebra: (g, x, y, s) => {
    sides.forEach((a) => (leaf(g, '#ffffff', x + a * 22 * s, y - 34 * s, 38 * s, 11 * s, -1.57 + a * 0.45), leaf(g, INK, x + a * 24 * s, y - 40 * s, 24 * s, 6 * s, -1.57 + a * 0.45)));
    disc(g, '#ffffff', x, y - 4 * s, 37 * s, 50 * s);
    [-9, 0, 9].forEach((b) => disc(g, INK, x + b * s, y - 52 * s, 7 * s, 13 * s));
    sides.forEach((a) => [[-26, 20], [-2, 15], [14, 17]].forEach(([b, w]) => poly(g, INK, [[x + a * 37 * s, y + (b - 6) * s], [x + a * (37 - w) * s, y + (b + 2) * s], [x + a * 36 * s, y + (b + 5) * s]])));
    disc(g, '#4a4a55', x, y + 38 * s, 29 * s, 21 * s);
    sides.forEach((a) => disc(g, INK, x + a * 10 * s, y + 34 * s, 4 * s));
    stare(g, x, y - 12 * s, s, 16, 5.5);
    smile(g, '#ffffff', x, y + 40 * s, 12 * s);
  },
  giraffe: (g, x, y, s) => {
    sides.forEach((a) => {
      fill(g, '#f2c14e', x + a * 14 * s - 3.5 * s, y - 62 * s, 7 * s, 24 * s);
      disc(g, BROWN, x + a * 14 * s, y - 63 * s, 7 * s);
      leaf(g, '#f2c14e', x + a * 26 * s, y - 24 * s, 34 * s, 10 * s, a > 0 ? -0.35 : Math.PI + 0.35);
    });
    disc(g, '#f2c14e', x, y - 8 * s, 34 * s, 42 * s);
    [[-20, -30, 8], [21, -28, 7], [0, -38, 7], [-25, 4, 7], [26, 2, 8]].forEach(([a, b, r]) => disc(g, '#b5762f', x + a * s, y + b * s, r * s, r * 0.85 * s));
    disc(g, '#f7dfa6', x, y + 28 * s, 32 * s, 23 * s);
    sides.forEach((a) => disc(g, BROWN, x + a * 11 * s, y + 21 * s, 4 * s));
    stare(g, x, y - 12 * s, s, 17);
    smile(g, BROWN, x, y + 28 * s, 15 * s);
  },
  elephant: (g, x, y, s) => {
    sides.forEach((a) => (disc(g, '#8b9db3', x + a * 44 * s, y - 6 * s, 32 * s, 38 * s), disc(g, '#f3b8c6', x + a * 46 * s, y - 4 * s, 20 * s, 26 * s)));
    disc(g, '#a9b9cb', x, y - 6 * s, 40 * s, 42 * s);
    fill(g, '#a9b9cb', x - 11 * s, y + 6 * s, 22 * s, 48 * s);
    disc(g, '#a9b9cb', x + 7 * s, y + 54 * s, 18 * s, 11 * s);
    [14, 26, 38].forEach((b) => fill(g, '#8b9db3', x - 11 * s, y + b * s, 22 * s, 3.5 * s));
    sides.forEach((a) => leaf(g, '#ffffff', x + a * 16 * s, y + 18 * s, 24 * s, 5 * s, 1.57 - a * 0.35));
    stare(g, x, y - 12 * s, s, 20);
  },
  frog: (g, x, y, s) => {
    sides.forEach((a) => disc(g, LIME, x + a * 27 * s, y - 32 * s, 19 * s));
    disc(g, LIME, x, y + 4 * s, 55 * s, 42 * s);
    disc(g, '#d6f0a8', x, y + 24 * s, 40 * s, 20 * s);
    sides.forEach((a) => (disc(g, '#ffffff', x + a * 27 * s, y - 34 * s, 13 * s), disc(g, INK, x + a * 27 * s, y - 32 * s, 6.5 * s), disc(g, PINK, x + a * 38 * s, y + 6 * s, 8 * s, 6 * s)));
    smile(g, '#3d6b2f', x, y - 6 * s, 30 * s, 0.7);
  },
  cow: (g, x, y, s) => {
    sides.forEach((a) => (leaf(g, INK, x + a * 30 * s, y - 20 * s, 38 * s, 12 * s, a > 0 ? -0.1 : Math.PI + 0.1), leaf(g, CREAM, x + a * 20 * s, y - 38 * s, 22 * s, 6 * s, -1.57 + a * 0.5)));
    disc(g, '#ffffff', x, y - 6 * s, 38 * s, 44 * s);
    disc(g, INK, x + 20 * s, y - 20 * s, 17 * s, 20 * s);
    disc(g, PINK, x, y + 30 * s, 35 * s, 22 * s);
    sides.forEach((a) => disc(g, '#c9566f', x + a * 13 * s, y + 26 * s, 5 * s));
    stare(g, x, y - 12 * s, s, 18);
    smile(g, '#c9566f', x, y + 30 * s, 13 * s);
  },
  dog: (g, x, y, s) => {
    disc(g, '#d9a566', x, y, 46 * s, 44 * s);
    sides.forEach((a) => disc(g, '#8a5a33', x + a * 44 * s, y - 6 * s, 15 * s, 31 * s, -a * 0.25));
    disc(g, '#fbe7c6', x, y + 20 * s, 26 * s, 20 * s);
    stare(g, x, y - 9 * s, s, 18);
    disc(g, INK, x, y + 9 * s, 11 * s, 8 * s);
    disc(g, PINK, x, y + 35 * s, 8 * s, 12 * s);
    smile(g, INK, x, y + 14 * s, 15 * s);
  },
  penguin: (g, x, y, s) => {
    sides.forEach((a) => (disc(g, NAVY, x + a * 40 * s, y + 8 * s, 10 * s, 30 * s, a * 0.35), disc(g, ORANGE, x + a * 17 * s, y + 58 * s, 15 * s, 7 * s)));
    disc(g, NAVY, x, y, 39 * s, 58 * s);
    disc(g, '#ffffff', x, y + 14 * s, 28 * s, 40 * s);
    sides.forEach((a) => disc(g, '#ffffff', x + a * 12 * s, y - 22 * s, 15 * s));
    sides.forEach((a) => disc(g, INK, x + a * 12 * s, y - 22 * s, 5 * s));
    poly(g, ORANGE, [[x - 11 * s, y - 14 * s], [x + 11 * s, y - 14 * s], [x, y + 3 * s]]);
  },
  toucan: (g, x, y, s) => {
    disc(g, INK, x - 14 * s, y + 10 * s, 36 * s, 46 * s);
    disc(g, INK, x - 4 * s, y - 28 * s, 28 * s);
    disc(g, '#ffffff', x + 6 * s, y - 12 * s, 21 * s, 24 * s);
    disc(g, ORANGE, x + 40 * s, y - 30 * s, 38 * s, 17 * s, 0.15);
    disc(g, YELLOW, x + 30 * s, y - 35 * s, 28 * s, 9 * s, 0.1);
    disc(g, INK, x + 72 * s, y - 24 * s, 8 * s, 9 * s);
    disc(g, BLUE, x + 4 * s, y - 34 * s, 11 * s);
    disc(g, '#ffffff', x + 4 * s, y - 34 * s, 7 * s);
    disc(g, INK, x + 4 * s, y - 34 * s, 4 * s);
    leaf(g, BLUE, x - 34 * s, y - 4 * s, 62 * s, 15 * s, 1.75);
    leaf(g, RED, x - 26 * s, y + 46 * s, 34 * s, 8 * s, 1.9);
  },
};
const portrait = (back, kind, { s = 1.45, y = 134, rays = 'rgba(255,255,255,0.3)' } = {}) => (g) => {
  fill(g, back);
  for (let k = 0; k < 16; k += 2) poly(g, rays, [[128, y], [128 + Math.cos(k * 0.3927) * 260, y + Math.sin(k * 0.3927) * 260], [128 + Math.cos((k + 1) * 0.3927) * 260, y + Math.sin((k + 1) * 0.3927) * 260]]);
  FACES[kind](g, 128, y, s);
};
const poster = (back, kind, text, c = '#ffffff') => (g) => {
  portrait(back, kind, { s: 1.2, y: 108 })(g);
  fill(g, INK, 0, 206, N, 50);
  word(g, text, c, 24, 217, 208, 28);
};
// A shelf with rows of faces on it
const faces = (back, board, list, n = 3) => (g) => {
  const s = N / n;
  fill(g, back);
  list.forEach((kind, i) => FACES[kind](g, ((i % n) + 0.5) * s, Math.floor(i / n) * s + s * 0.5, s / 146));
  if (board) for (let k = 1; k <= n; k++) fill(g, board, 0, k * s - 9, N, 9);
};
// Behind the glass of a tank
const terrarium = (back, ground, plants, draw) => (g) => {
  fill(g, back);
  plants.forEach(([c, x, y, long, wide, a]) => leaf(g, c, x, y, long, wide, a));
  fill(g, ground, 0, 206, N, 50);
  for (let k = 0; k < 5; k++) disc(g, ground, k * 60 + 8, 208, 34, 12);
  draw(g);
  poly(g, 'rgba(255,255,255,0.28)', [[24, 0], [66, 0], [0, 150], [0, 54]]);
};
const curl = (g, c, spots, pts, r) => {
  pts.forEach(([x, y]) => disc(g, c, x, y, r));
  pts.forEach(([x, y], i) => i % 3 === 1 && disc(g, spots, x, y, r * 0.55));
};
const snake = (g, c, spots, x, y, w, high, r, turns = 2) => {
  const pts = Array.from({ length: 60 }, (_, i) => [x + (w * i) / 59, y + Math.sin((i / 59) * Math.PI * 2 * turns) * high]);
  curl(g, c, spots, pts.filter((_, i) => i % 1 === 0), r);
  const [hx, hy] = pts[59];
  poly(g, RED, [[hx + r, hy - 2], [hx + r * 2.3, hy - 8], [hx + r * 2.0, hy], [hx + r * 2.3, hy + 8], [hx + r, hy + 2]]);
  disc(g, c, hx + r * 0.4, hy, r * 1.35, r * 1.15);
  disc(g, '#ffffff', hx + r * 0.7, hy - r * 0.4, r * 0.42);
  disc(g, INK, hx + r * 0.8, hy - r * 0.4, r * 0.22);
};
const lizard = (g, c, back, x, y, s) => {
  for (let k = 0; k < 14; k++) disc(g, c, x - 40 * s - k * 6 * s, y + Math.sin(k * 0.45) * 16 * s, (13 - k * 0.85) * s);
  [[-26, 24, 0.9], [22, 24, 2.2], [-26, -20, -0.9], [22, -20, -2.2]].forEach(([a, b]) => (disc(g, c, x + a * s, y + b * s, 9 * s, 14 * s, a * b > 0 ? -0.5 : 0.5), disc(g, c, x + a * 1.25 * s, y + b * 1.6 * s, 10 * s, 6 * s)));
  disc(g, c, x, y, 46 * s, 20 * s);
  disc(g, c, x + 54 * s, y - 4 * s, 22 * s, 16 * s);
  [-28, -8, 12].forEach((a) => disc(g, back, x + a * s, y - 3 * s, 8 * s, 10 * s));
  disc(g, '#ffffff', x + 60 * s, y - 9 * s, 6 * s);
  disc(g, INK, x + 61 * s, y - 9 * s, 3 * s);
};
const tree = (g, x, y, s, c) => {
  fill(g, '#8a5a33', x - 5 * s, y - 34 * s, 10 * s, 40 * s);
  disc(g, c, x, y - 58 * s, 36 * s, 34 * s);
};
const acaciaShape = (g, x, y, s, c = '#6f8f3a') => {
  fill(g, '#7a4d2d', x - 4 * s, y - 46 * s, 8 * s, 48 * s);
  poly(g, '#7a4d2d', [[x - 3 * s, y - 28 * s], [x - 30 * s, y - 52 * s], [x - 22 * s, y - 54 * s], [x + 3 * s, y - 34 * s], [x + 24 * s, y - 56 * s], [x + 32 * s, y - 54 * s], [x + 3 * s, y - 22 * s]]);
  disc(g, c, x - 20 * s, y - 56 * s, 36 * s, 12 * s);
  disc(g, c, x + 18 * s, y - 62 * s, 38 * s, 13 * s);
};
const arrow = (back, kind, text) => (g) => {
  fill(g, back);
  poly(g, '#ffffff', [[168, 60], [206, 60], [206, 20], [250, 128], [206, 236], [206, 196], [168, 196]]);
  FACES[kind](g, 62, 112, 0.8);
  if (text) word(g, text, INK, 20, 196, 120, 40);
};

addPatterns({
  // The savanna: a low sun, hills, flat trees and high grass
  savannawall: [H, (g) => {
    [['#ffe9b0', 0, 60], ['#ffdb8f', 60, 40], ['#ffc873', 100, 60]].forEach(([c, y, h]) => fill(g, c, 0, y, N, h));
    sun(g, '#ff9d4a', 176, 78, 27);
    across(g, () => (disc(g, '#dba05a', 40, 190, 96, 44), disc(g, '#cf9350', 180, 196, 110, 40)));
    fill(g, '#d9b25a', 0, 178, N, 78);
    acaciaShape(g, 62, 180, 1.15);
    acaciaShape(g, 214, 186, 0.7, '#87a544');
    for (let k = 0; k < 16; k++) poly(g, k % 2 ? '#c99a3f' : '#b5882f', [[k * 16, N], [k * 16 + 8 + (k % 3) * 3 - 3, 196 + (k % 4) * 9], [k * 16 + 16, N]]);
  }],
  drygrass: [2.4, (g) => {
    const r = dice(5);
    fill(g, '#e3c57c');
    for (let i = 0; i < 16; i++) {
      const [x, y, s] = [r() * N, r() * N, 16 + r() * 20];
      wrap(g, () => disc(g, i % 2 ? '#d8b769' : '#eccf8a', x, y, s * 1.4, s * 0.8));
    }
    for (let i = 0; i < 9; i++) {
      const [x, y] = [r() * N, r() * N];
      wrap(g, () => [-0.5, 0, 0.5].forEach((a) => leaf(g, '#a9a04a', x, y, 26, 4, -1.57 + a)));
    }
  }],
  // The jungle: big leaves everywhere, vines, and a few flowers
  junglewall: [H, (g) => {
    fill(g, '#1f6b45');
    across(g, () => {
      [[30, 90, 0.6], [120, 40, 2.4], [150, 130, 0.3], [70, 190, -0.5], [220, 200, 3.6], [236, 70, 2.2], [20, 20, 0.9]].forEach(([x, y, a], i) => {
        const c = ['#3f9a5c', '#2f8a50', '#57b36c'][i % 3];
        leaf(g, c, x, y, 104, 34, a);
        leaf(g, '#8fd08a', x, y, 100, 3, a);
      });
    });
    [[52, 150], [196, 150]].forEach(([x, h], i) => (fill(g, '#8a6a3a', x, 0, 7, h + i * 40), [30, 70, 110].forEach((y) => (leaf(g, '#7cc66f', x + 3, y, 26, 8, 0.5), leaf(g, '#7cc66f', x + 3, y + 16, 26, 8, Math.PI - 0.5)))));
    [[104, 108, PINK], [214, 150, YELLOW], [24, 216, ORANGE]].forEach(([x, y, c]) => {
      for (let k = 0; k < 5; k++) disc(g, c, x + Math.cos(k * 1.2566) * 13, y + Math.sin(k * 1.2566) * 13, 11);
      disc(g, '#fff4dd', x, y, 8);
    });
    fill(g, '#5a4128', 0, 236, N, 20);
    for (let k = 0; k < 10; k++) leaf(g, '#57b36c', k * 26 + 4, 244, 30, 8, -1.3 - (k % 3) * 0.25);
  }],
  bamboo: [1.3, (g) => {
    for (let k = 0; k < 6; k++) {
      const [x, w] = [k * 42.67, 42.67];
      fill(g, '#8a9a45', x, 0, w, N);
      fill(g, k % 2 ? '#c9cf74' : '#b9c465', x + 2, 0, w - 4, N);
      fill(g, '#e2e39a', x + 9, 0, 7, N);
      [40 + (k % 3) * 34, 168 + (k % 3) * 34].forEach((y) => (fill(g, '#8a9a45', x + 1, y, w - 2, 7), fill(g, '#e2e39a', x + 1, y + 7, w - 2, 4)));
    }
  }],
  junglefloor: [2.2, (g) => {
    const r = dice(23);
    fill(g, '#8f6d47');
    for (let i = 0; i < 12; i++) {
      const [x, y, s] = [r() * N, r() * N, 16 + r() * 18];
      wrap(g, () => disc(g, i % 2 ? '#84623e' : '#9b7852', x, y, s * 1.4, s * 0.9));
    }
    for (let i = 0; i < 12; i++) {
      const [x, y, a] = [r() * N, r() * N, r() * 6.3];
      wrap(g, () => leaf(g, ['#6f9f4c', '#8fb85a', '#d9a03f'][i % 3], x, y, 40, 11, a));
    }
  }],
  canopy: [2.6, (g) => {
    const r = dice(9);
    fill(g, '#2f7d4f');
    for (let i = 0; i < 26; i++) {
      const [x, y, a] = [r() * N, r() * N, r() * 6.3];
      wrap(g, () => leaf(g, ['#3f9a5c', '#57b36c', '#27704a', '#8fd08a'][i % 4], x, y, 70, 20, a));
    }
    [[60, 70], [190, 180]].forEach(([x, y]) => wrap(g, () => disc(g, '#fff6c4', x, y, 14)));
  }],
  // The bird house is made of glass: panes in white frames, with plants behind them
  greenhouse: [H, (g) => {
    fill(g, '#ffffff');
    [0, 1].forEach((k) => {
      const x = k * 128 + 6;
      fill(g, '#bfe9f7', x, 8, 116, 66);
      fill(g, '#a9e0f2', x, 82, 116, 74);
      fill(g, '#8fd3b0', x, 164, 116, 58);
      cloud(g, x + 58, 42, 1);
      [[18, 0.0], [44, -0.35], [72, 0.3], [98, 0]].forEach(([a, t], i) => leaf(g, ['#4aa564', '#6fbf6a', '#3f9a5c', '#7cc66f'][(i + k) % 4], x + a, 222, 104 - (i % 2) * 26, 17, -1.57 + t));
      disc(g, [RED, YELLOW][k], x + 34, 126, 13);
      disc(g, CREAM, x + 34, 126, 5);
    });
    fill(g, '#ffffff', 0, 74, N, 8);
    fill(g, '#ffffff', 0, 156, N, 8);
    fill(g, TEAL, 0, 222, N, 34);
    for (let k = 0; k < 8; k++) disc(g, '#ffffff', k * 32 + 16, 239, 8);
  }],
  birdfront: [H, (g) => {
    fill(g, '#ffd166');
    for (let k = 0; k < 4; k++) fill(g, '#ffdf8f', k * 64, 40, 32, 176);
    [[64, 108, RED, BLUE, 1], [192, 108, TEAL, ORANGE, -1]].forEach(([x, y, c, w, a]) => {
      disc(g, '#ffffff', x, y, 47);
      disc(g, '#bfe9f7', x, y, 40);
      disc(g, c, x - a * 4, y + 6, 21, 17);
      disc(g, c, x + a * 14, y - 12, 13);
      leaf(g, w, x - a * 4, y + 2, 34, 9, a > 0 ? 2.8 : 0.35);
      poly(g, INK, [[x + a * 25, y - 16], [x + a * 38, y - 11], [x + a * 25, y - 7]]);
      disc(g, INK, x + a * 17, y - 14, 3);
      fill(g, '#8a5a33', x - 40, y + 24, 80, 6);
    });
    fill(g, TEAL, 0, 0, N, 40);
    for (let k = 0; k < 8; k++) disc(g, TEAL, k * 32 + 16, 40, 16, 13);
    fill(g, TEAL, 0, 212, N, 44);
    for (let k = 0; k < 4; k++) poly(g, YELLOW, [[k * 64 + 32, 218], [k * 64 + 50, 234], [k * 64 + 32, 250], [k * 64 + 14, 234]]);
  }],
  mosaic: [2, (g) => {
    fill(g, '#e9f5f3');
    const s = 16;
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const d = Math.hypot(((x + 0.5) % 8) - 4, ((y + 0.5) % 8) - 4);
        const odd = (Math.floor(x / 8) + Math.floor(y / 8)) % 2;
        fill(g, d < 1.2 ? YELLOW : d < 2.7 ? (odd ? '#5fc3bd' : '#ff9d8f') : d < 3.6 ? '#ffffff' : (x + y) % 2 ? '#a9ded8' : '#8fd3cc', x * s + 1, y * s + 1, s - 2, s - 2);
      }
  }],
  glassroof: [1.6, (g) => {
    fill(g, '#ffffff');
    [[6, 6], [134, 6], [6, 134], [134, 134]].forEach(([x, y], i) => (fill(g, i % 3 ? '#bfe9f7' : '#cdf0fa', x, y, 116, 116), poly(g, '#e4f8fd', [[x + 20, y], [x + 50, y], [x, y + 50], [x, y + 20]])));
  }],
  // The reptile house is one big snake: scales in rows, with a row of diamonds
  scales: [H, (g) => {
    fill(g, '#4f7d3a');
    for (let j = 8; j >= -1; j--)
      across(g, () => {
        for (let i = 0; i < 8; i++) {
          const [x, y] = [i * 32 + (j % 2 ? 16 : 0), j * 30];
          disc(g, '#3f6a30', x, y + 3, 17.5, 28);
          disc(g, j === 3 || j === 4 ? ((i + (j === 4 ? 0 : 0)) % 2 ? YELLOW : '#e2873c') : (i + j) % 3 === 0 ? '#8fbf5e' : '#6fa04a', x, y, 15.5, 27);
        }
      });
    fill(g, '#8a6a3a', 0, 238, N, 18);
    for (let k = 0; k < 8; k++) poly(g, YELLOW, [[k * 32, 238], [k * 32 + 32, 238], [k * 32 + 16, 254]]);
  }],
  sandtiles: [1.8, (g) => {
    fill(g, '#cfae72');
    [[0, 0], [128, 0], [0, 128], [128, 128]].forEach(([x, y], i) => fill(g, i % 3 ? '#ecd39c' : '#e4c88c', x + 3, y + 3, 122, 122));
    [[64, 64], [192, 192]].forEach(([x, y]) => (disc(g, '#cfae72', x, y, 34), disc(g, '#ecd39c', x, y, 26), disc(g, '#cfae72', x, y, 17), disc(g, '#ecd39c', x, y, 9)));
  }],
  // The penguins' beach: icebergs in a dark blue sea
  icebergs: [H, (g) => {
    fill(g, '#a9ddf5');
    fill(g, '#c9ecfb', 0, 70, N, 60);
    cloud(g, 200, 32, 1.1);
    across(g, () => {
      poly(g, '#ffffff', [[6, 178], [30, 92], [58, 70], [84, 104], [112, 178]]);
      poly(g, '#a4d4ee', [[58, 70], [84, 104], [112, 178], [66, 178]]);
      poly(g, '#ffffff', [[128, 178], [150, 122], [178, 100], [206, 58], [236, 124], [250, 178]]);
      poly(g, '#a4d4ee', [[206, 58], [236, 124], [250, 178], [196, 178]]);
    });
    fill(g, '#2f86bd', 0, 176, N, 80);
    for (let k = 0; k < 5; k++) across(g, () => (disc(g, '#ffffff', k * 51.2 + 24, 180, 20, 8), disc(g, '#5fb0dc', k * 51.2 + 4, 206, 21, 6), disc(g, '#1f6d9f', k * 51.2 + 30, 230, 24, 7)));
    fill(g, '#ffffff', 0, 244, N, 12);
  }],
  icefloor: [2.6, (g) => {
    fill(g, '#dff2fb');
    [[0, 0, [[20, 10], [110, 26], [96, 98], [30, 112]]], [0, 0, [[140, 40], [236, 16], [244, 96], [160, 120]]], [0, 0, [[14, 146], [98, 134], [122, 220], [40, 240]]], [0, 0, [[150, 150], [230, 140], [240, 226], [176, 246]]]].forEach(([, , p], i) => poly(g, i % 2 ? '#ffffff' : '#c6e6f5', p));
    [[124, 124, 16], [250, 128, 12], [126, 4, 10], [6, 250, 10]].forEach(([x, y, r]) => wrap(g, () => star(g, '#ffffff', x, y, r, 6)));
  }],
  // Around the plaza: trees over a painted wall with paws
  zoowall: [H, (g) => {
    fill(g, '#a9ddf5');
    cloud(g, 128, 26, 0.9);
    across(g, () => [[20, 112, 44, '#5fa75a'], [84, 102, 38, '#7cc06a'], [140, 114, 42, '#4f9850'], [204, 100, 46, '#74b862']].forEach(([x, y, r, c]) => disc(g, c, x, y, r)));
    fill(g, CREAM, 0, 128, N, 128);
    fill(g, ORANGE, 0, 128, N, 13);
    fill(g, '#ffffff', 0, 141, N, 5);
    paw(g, TEAL, 64, 186, 1.35);
    paw(g, RED, 192, 186, 1.35);
    fill(g, GREEN, 0, 232, N, 24);
    for (let k = 0; k < 16; k++) leaf(g, '#74b862', k * 16 + 8, 246, 24, 6, -1.57 + ((k % 3) - 1) * 0.35);
  }],
  pawpath: [2.4, (g) => {
    fill(g, '#f0dcb2');
    [[60, 60, 40], [190, 50, 46], [70, 190, 48], [200, 186, 42], [128, 122, 30], [4, 126, 26], [128, 250, 24]].forEach(([x, y, r]) => wrap(g, () => disc(g, '#ead2a2', x, y, r, r * 0.8)));
    [[62, 64], [188, 48], [74, 192], [204, 182]].forEach(([x, y]) => paw(g, '#d8bb85', x, y, 0.85));
  }],
  rocks: [2.2, (g) => {
    fill(g, '#6f6b66');
    const r = dice(31);
    [[30, 28, 40, 26], [102, 24, 34, 24], [172, 30, 38, 28], [236, 24, 32, 22], [0, 84, 34, 28], [66, 82, 34, 30], [134, 88, 36, 28], [204, 84, 36, 30], [34, 142, 38, 28], [108, 146, 38, 28], [180, 144, 36, 27], [246, 144, 30, 28], [6, 202, 34, 30], [74, 204, 36, 29], [146, 204, 38, 29], [214, 202, 34, 29], [44, 252, 32, 16], [116, 254, 34, 16], [186, 252, 34, 16]].forEach(([x, y, a, c]) => {
      const col = ['#b5afa6', '#a39d94', '#c4beb4', '#968f86'][Math.floor(r() * 4)];
      wrap(g, () => (disc(g, col, x, y, a, c), disc(g, 'rgba(255,255,255,0.22)', x - a * 0.2, y - c * 0.3, a * 0.55, c * 0.4)));
    });
  }],
  // The aquarium: deep blue, with seaweed, corals and fish
  deepsea: [H, (g) => {
    [['#2f86bd', 0, 56], ['#2573aa', 56, 60], ['#1c5f94', 116, 60], ['#174f7f', 176, 80]].forEach(([c, y, h]) => fill(g, c, 0, y, N, h));
    [[40, 30, 7], [58, 52, 4], [206, 22, 6], [128, 78, 5], [236, 66, 4], [142, 60, 8]].forEach(([x, y, s]) => (disc(g, '#8fd0ee', x, y, s), disc(g, '#2f86bd', x + 1, y + 1, s * 0.6)));
    fish(g, ORANGE, 70, 98, 1.05);
    fish(g, YELLOW, 196, 126, 0.95, -1, ORANGE);
    [[24, 108], [52, 76], [226, 118], [160, 60]].forEach(([x, h], i) => { for (let k = 0; k < 7; k++) leaf(g, i % 2 ? '#3fb07a' : '#2f9a68', x, 246 - (k * h) / 7, 30, 9, -1.57 + (k % 2 ? 0.7 : -0.7)); });
    [[104, PINK], [120, PINK], [136, PINK]].forEach(([x, c], k) => (fill(g, c, x - 6, 190 - (k % 2) * 16, 12, 60), disc(g, c, x, 190 - (k % 2) * 16, 11)));
    across(g, () => (disc(g, '#e4c88c', 60, 262, 80, 24), disc(g, '#d8b978', 190, 264, 90, 26)));
  }],
  aquafront: [H, (g) => {
    fill(g, '#3f8fd2');
    [0, 1, 2, 3].forEach((j) => across(g, () => { for (let k = 0; k < 4; k++) disc(g, ['#5fa8e0', '#4f9bd8', '#3585c6', '#2b76b5'][j], k * 64 + (j % 2) * 32, 76 + j * 52, 38, 26); }));
    fish(g, YELLOW, 78, 120, 1.35);
    fish(g, '#ff8f7a', 200, 178, 1.05, -1);
    fill(g, '#ffffff', 0, 0, N, 34);
    for (let k = 0; k < 8; k++) disc(g, '#ffffff', k * 32 + 16, 34, 16, 12);
    fill(g, NAVY, 0, 236, N, 20);
  }],
  seafloor: [2.4, (g) => {
    fill(g, '#2f6d9c');
    [[40, 40, 56], [170, 60, 62], [90, 160, 60], [220, 190, 56]].forEach(([x, y, r]) => wrap(g, () => (disc(g, '#3a7cad', x, y, r, r * 0.62), disc(g, '#2f6d9c', x, y + 4, r * 0.72, r * 0.4))));
    [[120, 100], [240, 120], [30, 230], [150, 230]].forEach(([x, y]) => wrap(g, () => star(g, '#8fc4e4', x, y, 12)));
  }],
  // The farm: fields in stripes, a barn far away, and a white fence
  farmland: [H, (g) => {
    fill(g, '#9fdaf5');
    cloud(g, 60, 36, 1.2);
    cloud(g, 200, 54, 0.9);
    across(g, () => (disc(g, '#8ccf6a', 60, 176, 120, 66), disc(g, '#74b858', 206, 186, 96, 60)));
    [[0.0, '#e2c454'], [0.5, '#e2c454'], [1.0, '#e2c454']].forEach(([t]) => leaf(g, '#e2c454', 150 + t * 44, 206, 70, 8, -1.2 - t * 0.3));
    fill(g, '#d9463f', 32, 112, 52, 40);
    poly(g, '#8c3a2e', [[24, 114], [40, 90], [76, 90], [92, 114]]);
    fill(g, '#ffffff', 48, 126, 20, 26);
    poly(g, '#d9463f', [[50, 128], [58, 139], [66, 128]]);
    poly(g, '#d9463f', [[50, 150], [58, 139], [66, 150]]);
    [[116, 146, 0.55], [232, 142, 0.6]].forEach(([x, y, s]) => tree(g, x, y, s, '#4f9850'));
    fill(g, '#7cc05e', 0, 196, N, 60);
    for (let k = 0; k < 4; k++) (fill(g, '#ffffff', k * 64 + 22, 176, 18, 70), poly(g, '#ffffff', [[k * 64 + 22, 177], [k * 64 + 31, 164], [k * 64 + 40, 177]]));
    [194, 222].forEach((y) => fill(g, '#ffffff', 0, y, N, 11));
  }],
  farmyard: [2.3, (g) => {
    const r = dice(44);
    fill(g, '#a4c96f');
    for (let i = 0; i < 14; i++) {
      const [x, y, s] = [r() * N, r() * N, 16 + r() * 20];
      wrap(g, () => disc(g, i % 2 ? '#98bd63' : '#b1d47d', x, y, s * 1.4, s * 0.85));
    }
    for (let i = 0; i < 18; i++) {
      const [x, y, a] = [r() * N, r() * N, r() * 3];
      wrap(g, () => leaf(g, '#ecd27a', x, y, 26, 3, a));
    }
  }],
  // The gift shop
  pawstripes: [1.6, (g) => {
    [0, 1].forEach((k) => (fill(g, k ? '#ffb469' : CREAM, k * 128, 0, 128, N), paw(g, k ? CREAM : '#ffb469', k * 128 + 64, k ? 196 : 68, 1.25), paw(g, k ? '#ffa24a' : '#ffe0b5', k * 128 + 64, k ? 68 : 196, 1.25)));
  }],
  shopfront: [H, (g) => {
    fill(g, '#ff9d8f');
    [0, 1].forEach((k) => {
      const x = k * 128;
      fill(g, '#ffffff', x + 12, 66, 104, 108);
      fill(g, k ? '#ffe9a8' : '#c9ecfb', x + 20, 74, 88, 92);
      FACES[k ? 'giraffe' : 'panda'](g, x + 64, k ? 128 : 122, 0.62);
    });
    fill(g, TEAL, 0, 0, N, 26);
    for (let k = 0; k < 8; k++) (fill(g, k % 2 ? '#ffffff' : TEAL, k * 32, 20, 32, 20), disc(g, k % 2 ? '#ffffff' : TEAL, k * 32 + 16, 40, 16, 12));
    fill(g, '#e8786a', 0, 196, N, 60);
    for (let k = 0; k < 4; k++) paw(g, '#ff9d8f', k * 64 + 32, 226, 0.75);
  }],
  zebrafloor: [2.2, (g) => {
    fill(g, '#fdfaf2');
    for (let k = 0; k < 4; k++)
      wrap(g, () => {
        g.fillStyle = '#8a8592';
        g.beginPath();
        for (let x = 0; x <= N; x += 8) g.lineTo(x, k * 64 + 16 + Math.sin((x / N) * Math.PI * 2 + k * 1.3) * 15);
        for (let x = N; x >= 0; x -= 8) g.lineTo(x, k * 64 + 40 + Math.sin((x / N) * Math.PI * 2 + k * 1.3 + 0.7) * 13);
        g.fill();
      });
  }],
  // The animal doctor
  vetwall: [H, (g) => {
    fill(g, '#d3f1e8');
    [[64, 44], [192, 116]].forEach(([x, y]) => paw(g, '#8fd6c6', x, y, 1.3));
    [[192, 44], [64, 116]].forEach(([x, y]) => {
      fill(g, '#ffffff', x - 24, y - 7, 48, 14);
      sides.forEach((a) => sides.forEach((c) => disc(g, '#ffffff', x + a * 26, y + c * 8, 11)));
    });
    fill(g, TEAL, 0, 160, N, 10);
    fill(g, '#ffffff', 0, 170, N, 86);
    for (let k = 0; k < 8; k++) fill(g, '#bfe6dc', k * 32, 170, 16, 86);
    fill(g, TEAL, 0, 242, N, 14);
  }],
  vetfront: [H, (g) => {
    fill(g, '#ffffff');
    for (let k = 0; k < 8; k++) fill(g, '#e6f4f0', k * 32, 0, 16, N);
    [[64, 100], [192, 100]].forEach(([x, y], k) => {
      disc(g, TEAL, x, y, 48);
      disc(g, '#ffffff', x, y, 40);
      if (k) FACES.dog(g, x, y, 0.62);
      else (fill(g, RED, x - 9, y - 28, 18, 56), fill(g, RED, x - 28, y - 9, 56, 18));
    });
    fill(g, TEAL, 0, 0, N, 28);
    fill(g, TEAL, 0, 192, N, 64);
    for (let k = 0; k < 4; k++) paw(g, '#5fc3bd', k * 64 + 32, 222, 0.8);
  }],
  mintchecks: [1.3, checks('#ffffff', '#b5e4d8')],

  // Fur, feathers and scales
  zebraprint: [0, (g) => {
    fill(g, '#ffffff');
    for (let k = 0; k < 5; k++)
      across(g, () => {
        g.fillStyle = INK;
        g.beginPath();
        for (let y = 0; y <= N; y += 8) g.lineTo(k * 51.2 + 6 + Math.sin(y / 34 + k) * 10, y);
        for (let y = N; y >= 0; y -= 8) g.lineTo(k * 51.2 + 28 + Math.sin(y / 34 + k + 0.6) * 9, y);
        g.fill();
      });
  }],
  giraffeprint: [0, (g) => {
    fill(g, '#f7dfa6');
    [[34, 34, 26], [98, 26, 24], [164, 36, 27], [226, 28, 24], [6, 92, 22], [66, 92, 28], [132, 96, 27], [198, 94, 27], [32, 156, 27], [98, 160, 26], [166, 158, 28], [230, 156, 25], [4, 220, 25], [66, 222, 27], [132, 224, 26], [198, 222, 28]].forEach(([x, y, r], i) =>
      wrap(g, () => poly(g, i % 2 ? '#c9822f' : '#b5702a', Array.from({ length: 6 }, (_, k) => [x + Math.cos(k * 1.047 + i) * r * (1 + (k % 2) * 0.14), y + Math.sin(k * 1.047 + i) * r])))
    );
  }],
  leopardprint: [0, (g) => {
    fill(g, '#f7bf5e');
    [[36, 34], [104, 22], [172, 40], [236, 22], [10, 96], [74, 90], [138, 98], [206, 92], [40, 158], [106, 156], [172, 160], [240, 150], [8, 222], [74, 220], [138, 224], [206, 220]].forEach(([x, y], i) => wrap(g, () => (disc(g, '#6b3f22', x, y, 21, 18), disc(g, '#d98a35', x + 1, y, 12, 10), fill(g, '#f7bf5e', x + (i % 2 ? 8 : -20), y - 5, 13, 9))));
  }],
  tigerprint: [0, (g) => {
    fill(g, ORANGE);
    for (let k = 0; k < 6; k++)
      across(g, () => {
        const x = k * 42.67 + 12;
        poly(g, INK, [[x - 9, 0], [x + 9, 0], [x + 3, 110 + (k % 2) * 30]]);
        poly(g, INK, [[x + 12, N], [x + 30, N], [x + 20, 150 + (k % 2) * 26]]);
      });
  }],
  cowhide: [0, (g) => {
    fill(g, '#ffffff');
    [[48, 60, 44, 34], [92, 84, 28, 26], [190, 40, 36, 28], [168, 168, 48, 36], [206, 194, 30, 28], [40, 200, 34, 26], [120, 250, 24, 20]].forEach(([x, y, a, c]) => wrap(g, () => disc(g, INK, x, y, a, c, 0.4)));
  }],
  shellprint: [0, (g) => {
    fill(g, '#4f7d3a');
    [[64, 64], [192, 64], [0, 160], [128, 160], [64, 256], [192, 256], [0, -32], [128, -32]].forEach(([x, y], i) => across(g, () => (poly(g, i % 2 ? '#a9c95e' : '#8fb84e', Array.from({ length: 6 }, (_, k) => [x + Math.cos(k * 1.047 + 0.52) * 58, y + Math.sin(k * 1.047 + 0.52) * 52])), poly(g, '#6b8f3a', Array.from({ length: 6 }, (_, k) => [x + Math.cos(k * 1.047 + 0.52) * 28, y + Math.sin(k * 1.047 + 0.52) * 25])))));
  }],
  spottedegg: [0, (g) => {
    fill(g, '#cfeee6');
    [[40, 60, 22, TEAL], [128, 40, 16, ORANGE], [208, 80, 24, TEAL], [80, 130, 18, ORANGE], [160, 140, 22, TEAL], [30, 190, 20, ORANGE], [110, 206, 24, TEAL], [220, 196, 18, ORANGE]].forEach(([x, y, r, c]) => across(g, () => disc(g, c, x, y, r)));
  }],
  bark: [0, (g) => {
    fill(g, '#7a4d2d');
    for (let k = 0; k < 8; k++) (fill(g, k % 2 ? '#8f5f39' : '#6b4226', k * 32 + 4, 0, 20, N), fill(g, '#a3714a', k * 32 + 9, (k * 60) % 200, 6, 74));
    [[70, 90], [200, 190]].forEach(([x, y]) => (disc(g, '#5a3720', x, y, 20, 28), disc(g, '#8f5f39', x, y, 11, 17)));
  }],

  // On the loose things
  milklabel: [0, (g) => {
    fill(g, CREAM);
    FACES.cow(g, 128, 96, 1.15);
    word(g, 'MILK', BLUE, 44, 192, 168, 44);
  }],
  tribal: [0, (g) => {
    fill(g, '#b5442f');
    fill(g, YELLOW, 0, 0, N, 40);
    fill(g, YELLOW, 0, 216, N, 40);
    for (let k = 0; k < 4; k++) (poly(g, INK, [[k * 64, 40], [k * 64 + 32, 4], [k * 64 + 64, 40]]), poly(g, INK, [[k * 64, 216], [k * 64 + 32, 252], [k * 64 + 64, 216]]));
    for (let k = 0; k < 2; k++) (poly(g, '#fff4dd', [[k * 128 + 64, 58], [k * 128 + 116, 128], [k * 128 + 64, 198], [k * 128 + 12, 128]]), poly(g, TEAL, [[k * 128 + 64, 86], [k * 128 + 95, 128], [k * 128 + 64, 170], [k * 128 + 33, 128]]));
  }],
  scallop: [0, (g) => {
    fill(g, '#ffb9a8');
    fill(g, '#ff9d8f', 0, 0, 60, N);
    fill(g, '#ffe0d6', 128, 0, 60, N);
  }],
  melonskin: [0, (g) => {
    fill(g, '#57a653');
    fill(g, '#2f7d3f', 0, 0, 90, N);
    [20, 90, 160, 230].forEach((y) => (disc(g, '#2f7d3f', 96, y, 22, 24), disc(g, '#2f7d3f', 252, y + 30, 20, 22)));
  }],
  melonslice: [0, (g) => {
    fill(g, GREEN);
    disc(g, '#ffffff', 128, 128, 114);
    disc(g, '#f0565b', 128, 128, 102);
    for (let k = 0; k < 9; k++) disc(g, INK, 128 + Math.cos(k * 0.698) * 62, 128 + Math.sin(k * 0.698) * 62, 6, 9, k * 0.698 + 1.57);
  }],
  bonelabel: [0, (g) => {
    fill(g, CREAM);
    fill(g, '#ffffff', 60, 108, 136, 40);
    fill(g, BROWN, 64, 112, 128, 32);
    sides.forEach((a) => sides.forEach((c) => disc(g, BROWN, 128 + a * 70, 128 + c * 20, 26)));
  }],
  uplabel: [0, (g) => {
    fill(g, CREAM);
    [68, 188].forEach((x) => (poly(g, RED, [[x, 30], [x + 44, 110], [x - 44, 110]]), fill(g, RED, x - 16, 110, 32, 110)));
  }],
  postcards: [0, (g) => {
    fill(g, '#3b3f4a');
    ['lion', 'panda', 'frog', 'giraffe', 'elephant', 'monkey', 'penguin', 'tiger'].forEach((kind, i) => {
      const [x, y] = [(i % 2) * 124 + 8, Math.floor(i / 2) * 62 + 7];
      fill(g, '#ffffff', x, y, 116, 54);
      fill(g, ['#8fd0ea', '#ffd166', '#ffb9a8', '#a9ded8'][(i + Math.floor(i / 2)) % 4], x + 4, y + 4, 108, 46);
      FACES[kind](g, x + 58, y + 28, 0.33);
    });
  }],
  redcross: [0, (g) => {
    fill(g, '#ffffff');
    fill(g, RED, 98, 36, 60, 184);
    fill(g, RED, 36, 98, 184, 60);
  }],
  dial: [0, (g) => {
    disc(g, '#ffffff', 128, 128, 128);
    for (let k = 0; k < 12; k++) disc(g, INK, 128 + Math.cos(k * 0.5236) * 98, 128 + Math.sin(k * 0.5236) * 98, 7);
    poly(g, RED, [[120, 136], [178, 58], [142, 140]]);
    disc(g, RED, 130, 134, 15);
  }],
  bandageroll: [0, (g) => {
    disc(g, '#ffffff', 128, 128, 128);
    [108, 84, 60, 36].forEach((r) => (disc(g, '#cfc8b8', 128, 128, r), disc(g, '#ffffff', 128, 128, r - 9)));
    disc(g, '#b5ad9c', 128, 128, 14);
  }],
  degrees: [0, (g) => {
    fill(g, '#ffffff');
    fill(g, INK, 104, 14, 48, 242);
    fill(g, '#ffffff', 110, 20, 36, 236);
    fill(g, RED, 110, 104, 36, 152);
    for (let k = 0; k < 9; k++) fill(g, INK, 164, 28 + k * 24, k % 2 ? 34 : 62, 7);
  }],
  nofeeding: [0, (g) => {
    disc(g, RED, 128, 128, 128);
    disc(g, '#ffffff', 128, 128, 100);
    [[96, 150, -0.9], [112, 158, -1.2], [130, 160, -1.5]].forEach(([x, y, a]) => leaf(g, YELLOW, x, y, 84, 15, a));
    fill(g, BROWN, 128, 66, 18, 16);
    poly(g, RED, [[44, 66], [66, 44], [212, 190], [190, 212]]);
  }],
  toapes: [0, arrow(YELLOW, 'monkey')],
  tofish: [0, (g) => {
    fill(g, '#8fd0ea');
    poly(g, '#ffffff', [[88, 60], [50, 60], [50, 20], [6, 128], [50, 236], [50, 196], [88, 196]]);
    fish(g, ORANGE, 184, 128, 1.45, -1);
  }],
  tofarm: [0, arrow(LIME, 'cow')],

  // Pictures
  zebraflat: [0, (g) => {
    fill(g, '#ffd98a');
    sun(g, '#ff9d4a', 206, 58, 24);
    disc(g, '#dba05a', 128, 230, 170, 60);
    FACES.zebra(g, 108, 116, 1.35);
    for (let k = 0; k < 12; k++) leaf(g, k % 2 ? '#8fa83f' : '#b5a03a', k * 23, 262, 74 + (k % 3) * 12, 9, -1.57 + ((k % 5) - 2) * 0.12);
  }],
  lionflat: [0, (g) => {
    fill(g, '#9fdaf5');
    disc(g, '#e3c57c', 128, 240, 180, 76);
    FACES.lion(g, 132, 118, 1.35);
    for (let k = 0; k < 12; k++) leaf(g, k % 2 ? '#c99a3f' : '#b5882f', k * 23, 262, 70 + (k % 3) * 12, 9, -1.57 + ((k % 5) - 2) * 0.12);
  }],
  hut: [0, (g) => {
    fill(g, '#c08a55');
    for (let k = 0; k < 8; k++) fill(g, k % 2 ? '#b57d49' : '#cb9763', k * 32, 0, 29, N);
    disc(g, '#4a2f1c', 128, 124, 58);
    fill(g, '#4a2f1c', 70, 124, 116, 132);
    FACES.monkey(g, 128, 186, 0.75);
    [30, 226].forEach((x) => disc(g, YELLOW, x, 60, 14));
  }],
  fruitshelf: [0, (g) => {
    fill(g, '#5f3b22');
    [[RED, ORANGE, LIME], [YELLOW, '#8f73cf', RED], [LIME, PINK, ORANGE]].forEach((row, j) => {
      row.forEach((c, i) => {
        fill(g, ['#8a5a33', '#7a4d2d'][(i + j) % 2], i * 85.3 + 4, j * 85.3 + 6, 78, 66);
        [[18, 50], [40, 50], [62, 50], [28, 32], [52, 32]].forEach(([x, y]) => disc(g, c, i * 85.3 + x + 3, j * 85.3 + y + 4, 14));
      });
      fill(g, '#c08a55', 0, j * 85.3 + 74, N, 12);
    });
  }],
  ropenet: [0, (g) => {
    fill(g, '#2f7d4f');
    for (let k = -4; k < 9; k++) {
      poly(g, '#e9cd97', [[k * 51, 0], [k * 51 + 12, 0], [k * 51 + 268, N], [k * 51 + 256, N]]);
      poly(g, '#d9b673', [[k * 51 + 12, 0], [k * 51, 0], [k * 51 - 256, N], [k * 51 - 244, N]]);
    }
    fill(g, '#b5884a', 0, 0, N, 14);
  }],
  monkeyposter: [0, poster('#7cc66f', 'monkey', 'BANANA', YELLOW)],
  bananaposter: [0, (g) => {
    fill(g, '#57b36c');
    disc(g, '#8fd08a', 128, 128, 104);
    [[70, 190, -1.0], [92, 206, -1.25], [118, 212, -1.55], [146, 208, -1.9]].forEach(([x, y, a], i) => (leaf(g, '#d9a01f', x, y, 150, 25, a), leaf(g, i % 2 ? '#ffdb5e' : YELLOW, x + 3, y - 4, 142, 19, a)));
    fill(g, BROWN, 116, 44, 26, 24);
  }],
  birdhouses: [0, (g) => {
    fill(g, '#9fdaf5');
    [[60, 104, RED, '#ffffff'], [184, 84, YELLOW, TEAL], [66, 226, TEAL, YELLOW], [190, 210, PINK, RED]].forEach(([x, y, c, top]) => {
      fill(g, BROWN, x - 4, y, 8, 40);
      fill(g, c, x - 32, y - 50, 64, 58);
      poly(g, top, [[x - 44, y - 46], [x, y - 88], [x + 44, y - 46]]);
      disc(g, INK, x, y - 28, 13);
      fill(g, BROWN, x - 4, y - 10, 8, 10);
    });
  }],
  toucanpicture: [0, (g) => {
    fill(g, '#ffd166');
    [[0, 60, 0.5], [20, 230, -0.6], [256, 200, 3.6], [240, 30, 2.6]].forEach(([x, y, a]) => leaf(g, '#57b36c', x, y, 120, 26, a));
    FACES.toucan(g, 116, 128, 1.3);
    fill(g, BROWN, 20, 204, 216, 13);
  }],
  eggchart: [0, (g) => {
    fill(g, '#fffaf0');
    ['#cfeee6', '#ffd8a8', '#f6c1cf', '#c9dcf7', '#fff1a8', '#d9c7ef'].forEach((c, i) => {
      const [x, y] = [(i % 3) * 82 + 46, Math.floor(i / 3) * 112 + 74];
      disc(g, INK, x, y, 33, 44);
      disc(g, c, x, y, 30, 41);
      [[-10, -14], [10, 4], [-8, 18], [12, -22]].forEach(([a, b]) => disc(g, [TEAL, RED, PINK, BLUE, ORANGE, '#8f73cf'][i], x + a, y + b, 6));
    });
  }],
  frogtank: [0, terrarium('#a9ded8', '#7a5a3a', [['#3f9a5c', 30, 220, 150, 22, -1.4], ['#57b36c', 226, 220, 170, 24, -1.75], ['#3f9a5c', 196, 220, 110, 18, -1.3]], (g) => (disc(g, STONE, 124, 214, 74, 26), FACES.frog(g, 122, 156, 0.95)))],
  chameleontank: [0, terrarium('#ffe3a8', '#8a6a3a', [['#57b36c', 236, 210, 170, 24, -1.9], ['#3f9a5c', 20, 214, 140, 20, -1.3]], (g) => {
    fill(g, '#7a4d2d', 0, 166, N, 16);
    lizard(g, '#4fc07a', '#ff9d5c', 130, 138, 1.05);
  })],
  turtletank: [0, terrarium('#8fd0ea', '#e4c88c', [['#3fb07a', 24, 216, 130, 14, -1.45], ['#3fb07a', 44, 216, 90, 12, -1.7]], (g) => {
    disc(g, LIME, 202, 158, 24, 20);
    [[82, 196], [160, 198]].forEach(([x, y]) => disc(g, LIME, x, y, 18, 13));
    disc(g, '#4f7d3a', 122, 156, 68, 48);
    [[122, 140, 24], [84, 158, 18], [160, 158, 18], [122, 186, 15]].forEach(([x, y, r]) => poly(g, '#a9c95e', Array.from({ length: 6 }, (_, k) => [x + Math.cos(k * 1.047) * r, y + Math.sin(k * 1.047) * r * 0.85])));
    disc(g, INK, 210, 152, 4.5);
  })],
  snaketank: [0, terrarium('#f7e3a8', '#d9a866', [['#6fa04a', 236, 212, 120, 16, -1.7]], (g) => snake(g, '#d9463f', YELLOW, 34, 150, 168, 34, 17))],
  snaketank2: [0, terrarium('#c9ecd9', '#7a5a3a', [['#3f9a5c', 24, 214, 150, 22, -1.3], ['#57b36c', 60, 214, 100, 16, -1.6]], (g) => {
    fill(g, '#7a4d2d', 0, 108, N, 15);
    snake(g, '#8f73cf', '#ffd1e0', 40, 116, 156, 30, 16, 1.5);
  })],
  lizardtank: [0, terrarium('#ffcf9a', '#c98d4a', [['#57a653', 214, 216, 70, 18, -1.57], ['#57a653', 236, 216, 46, 14, -1.3]], (g) => (disc(g, '#b5764a', 118, 210, 92, 32), lizard(g, '#3f8fd2', '#fff4dd', 128, 162, 1.05)))],
  geckotank: [0, terrarium('#d9c7ef', '#6b4a7a', [['#57b36c', 20, 214, 160, 22, -1.35], ['#3f9a5c', 240, 214, 130, 20, -1.8]], (g) => lizard(g, YELLOW, INK, 134, 140, 1.15))],
  snakeposter: [0, (g) => {
    fill(g, '#ffd166');
    disc(g, '#ffdf8f', 128, 116, 100);
    curl(g, GREEN, LIME, Array.from({ length: 70 }, (_, i) => [128 + Math.cos(i * 0.25) * (22 + i * 0.95), 116 + Math.sin(i * 0.25) * (22 + i * 0.95)]), 14);
    disc(g, GREEN, 128, 116, 26, 21);
    stare(g, 128, 110, 1, 12, 5);
    fill(g, INK, 0, 214, N, 42);
    word(g, 'HISS', '#ffffff', 62, 223, 132, 24);
  }],
  chameleonposter: [0, (g) => {
    ['#ff9d8f', '#ffd166', '#8fd08a', '#8fd0ea'].forEach((c, k) => fill(g, c, 0, k * 64, N, 64));
    lizard(g, '#8f73cf', '#ffd1e0', 126, 128, 1.35);
  }],
  penguinposter: [0, (g) => {
    fill(g, '#3f8fd2');
    [[40, 40], [210, 30], [128, 20], [226, 110], [28, 120]].forEach(([x, y]) => star(g, '#ffffff', x, y, 10, 6));
    disc(g, '#ffffff', 128, 246, 170, 44);
    FACES.penguin(g, 88, 150, 1.05);
    FACES.penguin(g, 184, 170, 0.78);
  }],
  fishposter: [0, (g) => {
    fill(g, '#5fc7e0');
    [[70, 58, RED, 1], [182, 98, YELLOW, -1], [76, 146, '#8f73cf', 1], [180, 194, ORANGE, -1]].forEach(([x, y, c, way]) => fish(g, c, x, y, 1.25, way));
  }],
  limeawning: [2.4, (g) => {
    for (let k = 0; k < 4; k++) fill(g, k % 2 ? '#ffffff' : '#7cc05e', k * 64, 0, 64, N);
  }],
  signsnacks: [0, (g) => (fill(g, '#7cc05e'), fill(g, '#ffffff', 8, 14, 240, 228), word(g, 'SNACKS', RED, 24, 66, 208, 124))],
  signmasks: [0, (g) => (fill(g, RED), fill(g, '#ffffff', 8, 14, 240, 228), word(g, 'MASKS', NAVY, 28, 66, 200, 124))],
  animalmasks: [0, faces('#ffe9b8', null, ['tiger', 'panda', 'frog', 'lion'], 2)],
  zoomap: [0, (g) => {
    fill(g, '#a4d47d');
    fill(g, '#f0dcb2', 0, 108, N, 34);
    fill(g, '#f0dcb2', 112, 40, 30, 190);
    fill(g, '#ecd27a', 8, 8, 92, 86);
    fill(g, '#5fb0dc', 156, 152, 92, 92);
    fill(g, '#dff2fb', 8, 156, 92, 88);
    fill(g, '#3f9a5c', 156, 8, 92, 86);
    FACES.lion(g, 54, 52, 0.62);
    FACES.monkey(g, 202, 52, 0.62);
    FACES.penguin(g, 54, 198, 0.6);
    fish(g, ORANGE, 208, 198, 0.95);
    disc(g, RED, 127, 226, 12);
    poly(g, RED, [[116, 230], [138, 230], [127, 250]]);
    disc(g, '#ffffff', 127, 226, 5);
  }],
  bigtank: [0, (g) => {
    [['#5fb8e0', 0, 60], ['#3f9fd0', 60, 60], ['#2f86bd', 120, 60], ['#2573aa', 180, 76]].forEach(([c, y, h]) => fill(g, c, 0, y, N, h));
    // A shark, and everybody else
    disc(g, '#8fa3b5', 140, 78, 70, 25);
    poly(g, '#8fa3b5', [[128, 58], [150, 22], [164, 60]]);
    poly(g, '#8fa3b5', [[78, 78], [38, 44], [50, 80], [40, 112]]);
    disc(g, '#e6eef4', 146, 90, 56, 13);
    disc(g, INK, 186, 70, 5);
    poly(g, '#8fa3b5', [[130, 92], [110, 126], [154, 96]]);
    fish(g, ORANGE, 62, 152, 0.8);
    fish(g, YELLOW, 200, 146, 0.7, -1, ORANGE);
    fish(g, PINK, 130, 176, 0.6);
    fish(g, '#8f73cf', 226, 38, 0.5, -1);
    [[14, 90], [34, 60], [236, 100], [176, 54]].forEach(([x, h], i) => { for (let k = 0; k < 6; k++) leaf(g, i % 2 ? '#3fb07a' : '#2f9a68', x, 246 - (k * h) / 6, 28, 8, -1.57 + (k % 2 ? 0.7 : -0.7)); });
    [[96, '#ff8f7a'], [110, '#ff8f7a'], [124, '#ff8f7a']].forEach(([x, c], k) => (fill(g, c, x - 5, 212 - (k % 2) * 12, 10, 40), disc(g, c, x, 212 - (k % 2) * 12, 9)));
    across(g, () => (disc(g, '#ecd39c', 60, 262, 80, 24), disc(g, '#e0c283', 190, 264, 90, 26)));
  }],
  jellytank: [0, (g) => {
    fill(g, '#2f3f8f');
    fill(g, '#3a56a8', 0, 0, N, 90);
    [[60, 66, '#ff9dc4', 1], [186, 120, '#a9e4ff', 1.1], [70, 196, '#d9b8ff', 0.85]].forEach(([x, y, c, s]) => {
      [-22, -8, 8, 22].forEach((a, i) => { for (let k = 0; k < 8; k++) disc(g, c, x + a * s + Math.sin(k * 0.9 + i) * 4, y + k * 6 * s, 3.4 * s); });
      disc(g, c, x, y, 34 * s, 27 * s);
      fill(g, 'rgba(255,255,255,0.35)', x - 20 * s, y - 14 * s, 12 * s, 9 * s);
    });
    [[130, 40, 6], [220, 40, 5], [128, 180, 7], [230, 210, 5], [20, 130, 5]].forEach(([x, y, r]) => disc(g, '#8fb4ff', x, y, r));
  }],
  whalepicture: [0, (g) => {
    fill(g, '#c9ecfb');
    disc(g, '#3f7fc0', 120, 142, 92, 62);
    disc(g, '#e4f3fb', 112, 168, 74, 32);
    poly(g, '#3f7fc0', [[190, 132], [244, 74], [236, 122], [252, 150], [204, 168]]);
    disc(g, INK, 62, 126, 8);
    [[96, 60, -2.1], [104, 58, -1.57], [112, 60, -1.0]].forEach(([x, y, a]) => leaf(g, '#5fb8e0', x, y, 44, 9, a));
    fill(g, '#3f9fd0', 0, 206, N, 50);
    for (let k = 0; k < 5; k++) disc(g, '#3f9fd0', k * 58 + 12, 208, 30, 14);
  }],
  octopicture: [0, (g) => {
    fill(g, '#ffd8a8');
    for (let k = 0; k < 8; k++) for (let j = 0; j < 9; j++) disc(g, '#c9566f', 128 + (k - 3.5) * (16 + j * 3.2), 144 + j * 11 + Math.sin(j * 0.9 + k) * 5, 13 - j * 0.9);
    disc(g, '#e0708a', 128, 98, 66, 62);
    stare(g, 128, 98, 1.6, 15, 6.5);
    smile(g, INK, 128, 112, 20);
  }],
  barnfront: [0, (g) => {
    fill(g, RED);
    for (let k = 0; k < 16; k++) fill(g, '#c23a34', k * 16, 0, 3, N);
    fill(g, '#ffffff', 78, 76, 100, 180);
    fill(g, '#a82f2a', 86, 84, 84, 172);
    [[86, 84, 170, 170], [86, 170, 170, 256]].forEach(([x, y, x2, y2]) => (poly(g, '#ffffff', [[x, y], [x + 11, y], [x2, y2], [x2 - 11, y2]]), poly(g, '#ffffff', [[x2, y], [x2 - 11, y], [x, y2], [x + 11, y2]])));
    fill(g, '#ffffff', 86, 164, 84, 9);
    [[14, 88], [194, 88]].forEach(([x, y], k) => (fill(g, '#ffffff', x, y, 48, 60), fill(g, '#4a2f1c', x + 6, y + 6, 36, 48), FACES[k ? 'cow' : 'dog'](g, x + 24, y + 34, 0.32)));
    fill(g, '#ffffff', 0, 0, N, 12);
    disc(g, '#ffffff', 128, 40, 24);
    disc(g, '#4a2f1c', 128, 40, 18);
  }],
  barnwood: [0, (g) => {
    fill(g, RED);
    for (let k = 0; k < 8; k++) fill(g, k % 2 ? '#c23a34' : '#e0544c', k * 32, 0, 28, N);
    fill(g, '#ffffff', 0, 0, N, 14);
    fill(g, '#ffffff', 0, 242, N, 14);
  }],
  bigwheel: [0, (g) => {
    fill(g, INK);
    disc(g, INK, 128, 128, 128);
    disc(g, YELLOW, 128, 128, 74);
    disc(g, '#d9a01f', 128, 128, 52);
    disc(g, YELLOW, 128, 128, 24);
    for (let k = 0; k < 6; k++) disc(g, INK, 128 + Math.cos(k * 1.047) * 38, 128 + Math.sin(k * 1.047) * 38, 6);
  }],
  cowpicture: [0, portrait('#8ccf6a', 'cow', { y: 128 })],
  plushshelf: [0, faces('#fff1cf', '#f08a3c', ['panda', 'elephant', 'tiger', 'frog', 'lion', 'monkey', 'dog', 'giraffe', 'zebra'])],
  mugshelf: [0, (g) => {
    fill(g, '#d3f1e8');
    [0, 1, 2].forEach((j) => {
      [0, 1, 2, 3].forEach((i) => {
        const [x, y, c] = [i * 64 + 26, j * 85.3 + 40, [RED, YELLOW, TEAL, PINK, ORANGE, BLUE][(i + j * 2) % 6]];
        disc(g, c, x + 20, y + 8, 14);
        disc(g, '#d3f1e8', x + 20, y + 8, 7);
        fill(g, c, x - 18, y - 16, 36, 48);
        paw(g, '#ffffff', x, y + 6, 0.5);
      });
      fill(g, '#ffffff', 0, j * 85.3 + 72, N, 14);
    });
  }],
  hatshelf: [0, (g) => {
    fill(g, '#ffe0b5');
    [0, 1, 2].forEach((j) => {
      [0, 1, 2].forEach((i) => {
        const [x, y, c] = [i * 85.3 + 42, j * 85.3 + 62, [GREEN, '#cbb07a', RED, YELLOW, '#cbb07a'][(i + j * 2) % 5]];
        disc(g, c, x, y - 12, 24, 27);
        fill(g, '#ffe0b5', x - 30, y, 60, 14);
        disc(g, c, x, y, 38, 9);
        fill(g, INK, x - 23, y - 14, 46, 8);
      });
      fill(g, '#ffffff', 0, j * 85.3 + 72, N, 14);
    });
  }],
  tigerpicture: [0, portrait('#5fc3bd', 'tiger', { y: 130 })],
  pandapicture: [0, portrait('#8ccf6a', 'panda', { y: 134 })],
  zoowindow: [0, (g) => {
    fill(g, '#8a5a33');
    fill(g, '#bfe9f7', 20, 24, 216, 180);
    FACES.giraffe(g, 128, 136, 1.05);
    fill(g, '#ffffff', 60, 206, 136, 34);
    fill(g, INK, 100, 214, 56, 12);
  }],
  zootickets: [0, (g) => (fill(g, GREEN), fill(g, CREAM, 8, 30, 240, 196), word(g, 'TICKETS', RED, 26, 74, 204, 108))],
  zoogate: [0, (g) => {
    fill(g, '#a9ddf5');
    disc(g, '#7cc06a', 40, 110, 62);
    disc(g, '#5fa75a', 220, 104, 66);
    fill(g, '#f0dcb2', 48, 168, 160, 88);
    fill(g, BROWN, 28, 58, 26, 198);
    fill(g, BROWN, 202, 58, 26, 198);
    fill(g, GREEN, 14, 24, 228, 56);
    fill(g, CREAM, 22, 32, 212, 40);
    word(g, 'WELCOME', RED, 52, 40, 152, 24);
    [20, 236].forEach((x) => disc(g, '#74b862', x, 52, 24));
    FACES.elephant(g, 94, 180, 0.72);
    FACES.lion(g, 172, 190, 0.6);
    for (let k = 0; k < 6; k++) (fill(g, '#3b4a5a', 58 + k * 26, 196, 7, 60), disc(g, YELLOW, 61 + k * 26, 194, 7));
    fill(g, '#3b4a5a', 54, 214, 148, 7);
  }],
  // (Six times as wide as it's high, so everything on it is drawn narrow.)
  zoosign: [0, (g) => {
    fill(g, '#8a5a33');
    fill(g, '#a8703e', 5, 24, 246, 208);
    ['Z', 'O', 'O'].forEach((l, i) => word(g, l, [RED, YELLOW, '#5fc3bd'][i], 84 + i * 32, 52, 24, 152));
    [[36, CREAM], [60, LIME], [196, ORANGE], [220, CREAM]].forEach(([x, c]) => {
      disc(g, c, x, 150, 8.5, 42);
      [[-10, 0], [-3.5, -34], [3.5, -34], [10, 0]].forEach(([a, y]) => disc(g, c, x + a, 104 + y, 3, 24));
    });
  }],
  medicine: [0, (g) => {
    fill(g, '#eaf7f3');
    [0, 1, 2].forEach((j) => {
      for (let i = 0; i < 5; i++) {
        const [x, c, tall] = [i * 50 + 28, [RED, YELLOW, BLUE, LIME, '#8f73cf', ORANGE][(i * 2 + j) % 6], (i + j) % 2];
        const base = j * 85.3 + 74;
        fill(g, c, x - 16, base - (tall ? 52 : 38), 32, tall ? 52 : 38);
        fill(g, '#ffffff', x - 10, base - (tall ? 64 : 50), 20, 13);
        fill(g, '#ffffff', x - 16, base - 28, 32, 14);
      }
      fill(g, '#5fc3bd', 0, j * 85.3 + 74, N, 11);
    });
  }],
  cages: [0, (g) => {
    fill(g, '#8fa3b5');
    ['dog', 'panda', 'frog', 'monkey', 'tiger', 'penguin'].forEach((kind, i) => {
      const [x, y] = [(i % 3) * 85.3 + 5, Math.floor(i / 3) * 128 + 7];
      fill(g, ['#ffd8a8', '#cfeee6', '#f6c1cf'][(i * 2 + Math.floor(i / 3)) % 3], x, y, 75, 114);
      FACES[kind](g, x + 38, y + 72, 0.56);
      for (let k = 0; k < 5; k++) fill(g, '#5a6b7a', x + 4 + k * 16, y, 4, 114);
      fill(g, '#5a6b7a', x, y + 24, 75, 4);
    });
  }],
  xray1: [0, (g) => {
    fill(g, '#16324f');
    const c = '#cdeeff';
    fill(g, c, 62, 104, 132, 12);
    for (let k = 0; k < 5; k++) (disc(g, c, 84 + k * 22, 110, 7, 14), fill(g, c, 80 + k * 22, 116, 6, 40 - Math.abs(k - 2) * 6));
    disc(g, c, 204, 92, 26, 21);
    disc(g, '#16324f', 210, 88, 7);
    fill(g, c, 212, 100, 26, 10);
    [[74, 130], [98, 132], [160, 130], [182, 128]].forEach(([x, y]) => (fill(g, c, x, y, 9, 74), disc(g, c, x + 5, 206, 11, 7)));
    for (let k = 0; k < 6; k++) disc(g, c, 52 - k * 8, 104 - k * 9, 5);
  }],
  xray2: [0, (g) => {
    fill(g, '#16324f');
    const c = '#cdeeff';
    leaf(g, c, 60, 128, 150, 5, 0);
    for (let k = 0; k < 7; k++) sides.forEach((a) => leaf(g, c, 78 + k * 16, 128, 48 - Math.abs(k - 2) * 6, 4, a * 1.2));
    disc(g, c, 196, 128, 36, 30);
    disc(g, '#16324f', 206, 118, 9);
    poly(g, c, [[70, 128], [26, 84], [36, 128], [26, 172]]);
  }],
  eyechart: [0, (g) => {
    fill(g, '#ffffff');
    paw(g, INK, 128, 48, 1.7);
    [74, 128, 182].forEach((x) => paw(g, INK, x, 122, 1.05));
    [56, 104, 152, 200].forEach((x) => paw(g, TEAL, x, 176, 0.8));
    [48, 80, 112, 144, 176, 208].forEach((x) => paw(g, RED, x, 224, 0.55));
  }],
  dogposter: [0, poster('#ffb9a8', 'dog', 'GOOD DOG', YELLOW)],
  vetsign: [0, (g) => {
    fill(g, TEAL);
    fill(g, '#ffffff', 10, 12, 236, 232);
    fill(g, RED, 48, 74, 28, 108);
    fill(g, RED, 20, 114, 84, 28);
    word(g, 'VET', TEAL, 122, 78, 104, 100);
  }],
});
