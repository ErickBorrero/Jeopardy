// Small town: Acorn Hill, in the fall, on the day of the acorn festival. Floor plan (28 x 20 meters):
//
//   diner | toy store | movie theater | fire station
//   Main Street
//   backyard | town square | car wash
//   grocery store | barbershop | post office | bowling alley
import { building } from './building.js';
import { outdoors } from './outdoors.js';
import { N, across, addPatterns, arrow, bricks, checks, cloud, dice, disc, donut, fill, frontal, leaf, mug, note, path, poly, rounded, say, shelves, sized, slanted, smile, sock, star, stare, sun, wedge, wrap } from './textures.js';
import * as T from './things.js';

const H = 3.2;
const paper = (tex, color = '#ffffff') => ({ tex, color, world: true });
const picture = (tex) => ({ tex, color: '#ffffff', fit: true });
const glow = (color) => ({ tex: 'plain', color, glow: true });
const lit = (tex) => ({ tex, color: '#ffffff', fit: true, glow: true });
const PRINT = (tex, u = 2, v = 1, color = '#ffffff') => ({ tex, color, fit: [u, v] });
const around = (look) => Object.fromEntries([0, 1, 4, 5].map((i) => [i, look])); // the four sides of a box
const unseen = { solid: false };
const soft = { solid: false, sides: 10 }; // for round things that are small, or half hidden
const sides = [-1, 1];
const RED = '#d9412f';
const ORANGE = '#f28a2e';
const YELLOW = '#f7c035';
const GOLD = '#e3ae34';
const GREEN = '#4f9a4a';
const PINE = '#2c6b4a';
const LIME = '#a5d14f';
const TEAL = '#2aa5a0';
const SKY = '#8fd0ee';
const BLUE = '#2f6fc0';
const NAVY = '#263a66';
const PURPLE = '#7b4fb5';
const PINK = '#ff8fb0';
const CREAM = '#fff3da';
const STEEL = '#c6ced8';
const GRAY = '#7e8898';
const INK = '#26262f';
const BROWN = '#8a5532';
const WOOD = { tex: 'wood', color: '#c98a4e' };
const DARK = { tex: 'wood', color: '#7a4a2e' };
const LEAVES = ['#e8582a', '#f28a2e', '#f7c035', '#cf4630'];

const ROOMS = [
  { id: 'diner', name: 'Diner', x0: 0, x1: 7.5, z0: 0, z1: 6, wall: paper('dinerwall'), front: paper('dinerfront'), floor: paper('dinerfloor'), ceiling: '#fdf3e6', trim: RED },
  { id: 'toys', name: 'Toy store', x0: 7.5, x1: 14, z0: 0, z1: 6, wall: paper('toywall'), front: paper('toyfront'), floor: paper('toyfloor'), ceiling: '#fff8ec', trim: YELLOW },
  { id: 'movies', name: 'Movie theater', x0: 14, x1: 21, z0: 0, z1: 6, wall: paper('moviewall'), front: paper('moviefront'), floor: paper('moviecarpet'), ceiling: '#2f2552', trim: GOLD },
  { id: 'fire', name: 'Fire station', x0: 21, x1: 28, z0: 0, z1: 6, wall: paper('firewall'), front: paper('firefront'), floor: paper('firefloor'), ceiling: '#eef2f5', trim: '#ffffff' },
  { id: 'street', name: 'Main Street', x0: 0, x1: 28, z0: 6, z1: 9.8, open: true, busy: true, wall: paper('townhills'), floor: paper('townwalk') },
  { id: 'yard', name: 'Backyard', x0: 0, x1: 8.5, z0: 9.8, z1: 14.4, open: true, wall: paper('gardenfence'), floor: paper('fallgrass') },
  { id: 'square', name: 'Town square', x0: 8.5, x1: 19.5, z0: 9.8, z1: 14.4, open: true, wall: paper('mumhedge'), floor: paper('leafpath') },
  { id: 'wash', name: 'Car wash', x0: 19.5, x1: 28, z0: 9.8, z1: 14.4, wall: paper('washwall'), front: paper('washfront'), floor: paper('washfloor'), ceiling: '#e6f6fb', trim: BLUE },
  { id: 'grocer', name: 'Grocery store', x0: 0, x1: 8.5, z0: 14.4, z1: 20, wall: paper('grocerwall'), front: paper('grocerfront'), floor: paper('grocerfloor'), ceiling: '#f7fbef', trim: GREEN },
  { id: 'barber', name: 'Barbershop', x0: 8.5, x1: 13.5, z0: 14.4, z1: 20, wall: paper('barberwall'), front: paper('barberfront'), floor: paper('barberfloor'), ceiling: '#fbfdff', trim: BLUE },
  { id: 'post', name: 'Post office', x0: 13.5, x1: 19.5, z0: 14.4, z1: 20, wall: paper('postwall'), front: paper('postfront'), floor: paper('postfloor'), ceiling: '#fff8ea', trim: NAVY },
  { id: 'bowling', name: 'Bowling alley', x0: 19.5, x1: 28, z0: 14.4, z1: 20, wall: paper('bowlwall'), floor: paper('bowlfloor'), ceiling: '#2c2450', trim: PINK },
];
const LINKS = [
  ['diner', 'toys', [[1.4, 2.8]]],
  ['toys', 'movies', [[3.2, 4.6]]],
  ['movies', 'fire', [[1.4, 2.8]]],
  ['diner', 'street', [[4.6, 6.0]]],
  ['toys', 'street', [[10.2, 11.6]]],
  ['movies', 'street', [[16.0, 17.6, 2.3]]],
  ['fire', 'street', [[22.6, 25.0, 2.4]]],
  ['street', 'yard', [[3.4, 4.8]], { high: 1.9, from: { street: paper('gardenfence') }, top: '#ffffff' }],
  ['street', 'square', [[10.0, 12.4], [15.6, 18.0]], { high: 1.9, from: { street: paper('mumhedge') }, top: '#5f9a45' }],
  ['street', 'wash', [[22.4, 24.4, 2.4]]],
  ['yard', 'square', [[11.2, 12.8]], { high: 1.9, top: '#ffffff' }],
  ['square', 'wash', [[11.2, 12.6]]],
  ['yard', 'grocer', [[5.6, 7.0]]],
  ['square', 'barber', [[10.2, 11.6]]],
  ['square', 'post', [[15.6, 17.0]]],
  ['wash', 'bowling', [[24.6, 26.0]]],
  ['grocer', 'barber', [[16.4, 17.8]]],
  ['barber', 'post', [[15.6, 17.0]]],
  ['post', 'bowling', [[17.0, 18.4]]],
];

// ---------------------------------------------------------------- what's loose

const eyes = (f, y, z, apart, r = 0.022) => sides.forEach((a) => f.ball(a * apart, y, z, r, INK, unseen));
// Big eyes, to look surprised with
const goggles = (f, y, z, apart, r = 0.05) => sides.forEach((a) => (f.ball(a * apart, y, z, r, '#ffffff', unseen), f.ball(a * apart, y, z + r * 0.72, r * 0.5, INK, unseen)));

const dinerStool = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.05, STEEL);
  f.cyl(0, 0.05, 0, 0.05, 0.47, STEEL, unseen);
  f.cyl(0, 0.2, 0, 0.14, 0.03, STEEL, unseen);
  f.cyl(0, 0.52, 0, 0.23, 0.06, '#ffffff');
  f.cyl(0, 0.58, 0, 0.22, 0.07, TEAL, { r2: 0.19 });
  f.bump(0, 0.05, 0, 0.34, 0.5, 0.34);
};
const jukebox = (f) => {
  f.box(0, 0, 0, 0.7, 0.84, 0.42, RED, { sides: { [f.front]: picture('jukefront') } });
  f.log(0, 0.84, 0, 0.35, 0.42, 'z', RED, { cap: picture('juketop') });
  f.box(0, 0, 0, 0.74, 0.08, 0.46, INK);
  sides.forEach((a) => f.box(a * 0.31, 0.12, 0.215, 0.05, 0.68, 0.03, glow(a > 0 ? '#ffd34d' : '#53e0ff'), unseen));
};
const milkshake = (f) => {
  f.cyl(0, 0, 0, 0.15, 0.05, '#ffffff');
  f.cyl(0, 0.05, 0, 0.06, 0.07, '#ffffff', unseen);
  f.cyl(0, 0.12, 0, 0.13, 0.42, PRINT('shakeglass', 2, 1), { r2: 0.2 });
  f.ball(0, 0.56, 0, 0.19, '#fffdf5', { ...soft, squash: 0.62 });
  f.ball(0.03, 0.67, 0, 0.13, '#fffdf5', { ...soft, squash: 0.7 });
  f.ball(-0.02, 0.78, 0.02, 0.055, RED, unseen);
  f.cyl(0.11, 0.55, -0.03, 0.02, 0.34, TEAL, { ...unseen, tilt: [2, -0.25], sides: 6 });
  f.bump(0, 0, 0, 0.32, 0.12, 0.32);
  f.bump(0, 0.54, 0, 0.32, 0.18, 0.32);
};
const burger = (f) => {
  f.cyl(0, 0, 0, 0.27, 0.1, '#d98f45', { r2: 0.31 });
  f.cyl(0, 0.1, 0, 0.325, 0.035, LIME, unseen);
  f.cyl(0, 0.13, 0, 0.31, 0.08, '#6b3a22');
  f.box(0, 0.205, 0, 0.5, 0.015, 0.5, '#ffb92e', { ...unseen, tilt: [1, 0.78] });
  f.cyl(0, 0.21, 0, 0.3, 0.035, RED, unseen);
  f.ball(0, 0.245, 0, 0.32, '#dd9a4c', { ...unseen, squash: 0.62, sides: 14 });
  for (let i = 0; i < 9; i++) f.ball(Math.cos(i * 2.4) * (0.08 + i * 0.018), 0.43 - i * 0.008, Math.sin(i * 2.4) * (0.08 + i * 0.018), 0.018, '#fff3d6', { ...unseen, sides: 5 });
  f.bumpRound(0, 0.1, 0, 0.31, 0.24);
  f.bump(0, 0.3, 0, 0.36, 0.12, 0.36);
};
const fries = (f) => {
  f.box(0, 0, 0, 0.42, 0.34, 0.24, RED, { sides: { [f.front]: picture('friesbox'), [f.back]: picture('friesbox') } });
  [[-0.16, 0.05, 0.3], [-0.11, -0.05, 0.36], [-0.05, 0.04, 0.4], [0.01, -0.04, 0.33], [0.06, 0.05, 0.42], [0.11, -0.04, 0.36], [0.16, 0.04, 0.3], [-0.02, 0.0, 0.29]].forEach(([x, z, h], i) => {
    f.box(x, 0.3, z, 0.055, h, 0.055, i % 2 ? '#ffd257' : '#f7c035', { ...unseen, tilt: [2, -x * 0.9] });
  });
  f.bump(0, 0.34, 0, 0.4, 0.26, 0.2);
};
const pancakes = (f) => {
  f.cyl(0, 0, 0, 0.32, 0.035, '#ffffff', { cap: { tex: 'plain', color: SKY } });
  [[0, 0], [0.02, -0.015], [-0.02, 0.01], [0.015, 0.02], [-0.01, -0.01]].forEach(([x, z], i) => f.cyl(x, 0.035 + i * 0.062, z, 0.26, 0.06, i % 2 ? '#e2a55a' : '#cf8b40'));
  f.cyl(0, 0.345, 0, 0.2, 0.012, '#8f4a1c', unseen);
  [[0.2, 0.14, 0.1], [-0.1, 0.23, 0.15], [-0.23, -0.09, 0.09], [0.1, -0.23, 0.13]].forEach(([x, z, l]) => f.ball(x, 0.34 - l * 0.6, z, 0.045, '#8f4a1c', { ...unseen, squash: l * 14, sides: 7 }));
  f.box(0, 0.355, 0, 0.12, 0.06, 0.12, '#ffe27a', { ...unseen, tilt: [1, 0.4] });
};

const dino = (f) => {
  const skin = '#58b368';
  sides.forEach((a) => {
    f.cyl(a * 0.1, 0, 0.0, 0.07, 0.24, '#46985a', { ...unseen, r2: 0.09 });
    f.box(a * 0.1, 0, 0.08, 0.12, 0.05, 0.14, '#46985a', unseen);
    f.box(a * 0.17, 0.36, 0.17, 0.05, 0.05, 0.13, '#46985a', { ...unseen, tilt: [0, 0.4] });
  });
  f.ball(0, 0.32, -0.02, 0.2, skin, { sides: 14, squash: 1.05 });
  f.ball(0, 0.3, 0.07, 0.15, '#d8f2a8', { ...soft, squash: 1.1 });
  f.ball(0, 0.57, 0.08, 0.15, skin, { ...soft, squash: 0.9 });
  f.box(0, 0.5, 0.2, 0.2, 0.12, 0.2, skin, unseen);
  f.box(0, 0.505, 0.205, 0.17, 0.03, 0.2, '#ffffff', unseen);
  goggles(f, 0.67, 0.13, 0.075, 0.045);
  [[-0.2, 0.24, 0.12], [-0.32, 0.18, 0.085], [-0.42, 0.13, 0.055]].forEach(([z, y, r]) => f.ball(0, y, z, r, skin, soft));
  [[0.7, -0.02], [0.58, -0.12], [0.45, -0.21], [0.3, -0.31]].forEach(([y, z]) => f.cyl(0, y, z, 0.045, 0.09, ORANGE, { ...unseen, r2: 0.005, sides: 5, tilt: [0, -0.6] }));
  f.bump(0, 0, 0, 0.32, 0.14, 0.3);
  f.bump(0, 0.48, 0.1, 0.24, 0.24, 0.32);
  f.bump(0, 0.05, -0.32, 0.16, 0.22, 0.24);
};
const spinningTop = (f) => {
  f.cyl(0, 0, 0, 0.03, 0.24, BLUE, { ...unseen, r2: 0.27 });
  f.cyl(0, 0.24, 0, 0.27, 0.08, YELLOW);
  f.cyl(0, 0.32, 0, 0.27, 0.13, PRINT('topswirl', 2, 1), { r2: 0.07 });
  f.cyl(0, 0.45, 0, 0.025, 0.12, STEEL, unseen);
  f.ball(0, 0.6, 0, 0.06, RED, unseen);
  f.bump(0, 0, 0, 0.36, 0.24, 0.36);
};
const ringStack = (f) => {
  f.cyl(0, 0, 0, 0.27, 0.05, WOOD);
  [[0.265, RED], [0.235, ORANGE], [0.205, YELLOW], [0.175, GREEN], [0.145, BLUE]].forEach(([r, c], i) => {
    f.cyl(0, 0.05 + i * 0.1, 0, r * 0.88, 0.05, c, { r2: r });
    f.cyl(0, 0.1 + i * 0.1, 0, r, 0.05, c, { r2: r * 0.88 });
  });
  f.ball(0, 0.62, 0, 0.09, PURPLE, unseen);
  eyes(f, 0.64, 0.085, 0.03, 0.014);
};
const toyPlane = (f) => {
  f.log(0, 0.24, 0, 0.12, 0.56, 'z', RED, { cap: { tex: 'plain', color: YELLOW } });
  f.ball(0, 0.24, 0.27, 0.12, YELLOW, soft);
  f.box(0, 0.2, 0.06, 0.86, 0.035, 0.22, CREAM);
  sides.forEach((a) => {
    f.cyl(a * 0.3, 0.232, 0.06, 0.07, 0.008, BLUE, unseen);
    f.log(a * 0.13, 0.07, 0.12, 0.07, 0.05, 'x', INK, unseen);
    f.box(a * 0.13, 0.1, 0.12, 0.02, 0.1, 0.03, STEEL, unseen);
  });
  f.box(0, 0.27, -0.24, 0.34, 0.03, 0.12, CREAM, unseen);
  f.box(0, 0.28, -0.25, 0.03, 0.18, 0.12, BLUE, unseen);
  f.box(0, 0.12, 0.4, 0.05, 0.24, 0.02, WOOD, { ...unseen, tilt: [2, 0.5] });
  f.ball(0, 0.38, 0.02, 0.07, '#f3d9b8', unseen);
  f.box(0, 0.4, 0.05, 0.13, 0.03, 0.06, INK, unseen);
  f.bump(0, 0, 0.1, 0.32, 0.13, 0.2);
  f.bump(0, 0.3, -0.05, 0.16, 0.12, 0.4);
};
const pullDog = (f) => {
  f.box(0, 0.09, -0.02, 0.2, 0.05, 0.62, WOOD);
  sides.forEach((a) => [-0.22, 0.2].forEach((z) => (f.log(a * 0.12, 0.09, z, 0.09, 0.05, 'x', RED, unseen), f.log(a * 0.122, 0.09, z, 0.035, 0.055, 'x', YELLOW, unseen))));
  f.log(0, 0.28, -0.04, 0.12, 0.44, 'z', '#a9683a', { cap: { tex: 'plain', color: '#8a5532' } });
  [-0.14, -0.04, 0.06].forEach((z) => f.log(0, 0.28, z, 0.127, 0.03, 'z', YELLOW, unseen));
  f.ball(0, 0.4, 0.24, 0.12, '#a9683a', soft);
  f.box(0, 0.33, 0.35, 0.09, 0.08, 0.13, '#c98a5a', unseen);
  f.ball(0, 0.4, 0.41, 0.03, INK, unseen);
  sides.forEach((a) => f.box(a * 0.115, 0.28, 0.22, 0.035, 0.17, 0.1, '#6b3f22', unseen));
  eyes(f, 0.44, 0.335, 0.05, 0.02);
  f.cyl(0, 0.36, -0.28, 0.018, 0.14, '#8a5532', { ...unseen, tilt: [0, -0.6], sides: 6 });
  f.bump(0, 0, 0, 0.24, 0.12, 0.6);
  f.bump(0, 0.28, 0.27, 0.2, 0.22, 0.24);
};
const dollhouse = (f) => {
  f.box(0, 0, 0, 0.66, 0.5, 0.36, '#ffffff', { sides: { [f.front]: picture('dollrooms'), 0: '#f7a8c0', 1: '#f7a8c0', [f.back]: '#f7a8c0' } });
  f.roof(0, 0.5, 0, 0.78, 0.3, 0.44, 'z', { tex: 'rooftiles', color: '#8fd0ee', fit: [2, 1] }, { end: '#ffd9e4' });
  f.box(0.2, 0.62, -0.08, 0.09, 0.22, 0.09, RED, unseen);
  f.cyl(0, 0.62, 0.222, 0.055, 0.012, YELLOW, { ...unseen, tilt: [0, Math.PI / 2] });
};

const movieSeat = (f) => {
  f.box(0, 0, -0.04, 0.42, 0.3, 0.32, INK);
  f.box(0, 0.3, 0.02, 0.46, 0.12, 0.46, '#c22f3a');
  f.box(0, 0.42, -0.2, 0.46, 0.46, 0.12, '#c22f3a');
  f.box(0, 0.5, -0.135, 0.34, 0.3, 0.02, '#dd5a5e', unseen);
  sides.forEach((a) => f.box(a * 0.27, 0.18, 0, 0.07, 0.4, 0.44, GOLD));
  f.box(0, 0.76, -0.135, 0.12, 0.07, 0.015, GOLD, unseen);
};
const filmCamera = (f) => {
  [[0, -0.2], [-0.17, 0.13], [0.17, 0.13]].forEach(([x, z]) => f.cyl(x * 0.62, 0, z * 0.62, 0.02, 0.66, DARK, { ...unseen, tilt: [x ? 2 : 0, x ? x * 1.6 : z * 1.6], sides: 6 }));
  f.cyl(0, 0.6, 0, 0.07, 0.07, INK, unseen);
  f.box(0, 0.67, 0, 0.2, 0.24, 0.36, '#3b3f55');
  f.box(0.103, 0.71, 0, 0.01, 0.16, 0.24, GOLD, unseen);
  f.log(0, 0.8, 0.25, 0.07, 0.16, 'z', INK, { ...unseen, cap: { tex: 'plain', color: SKY } });
  f.log(0, 1.01, 0.09, 0.12, 0.07, 'x', INK, { ...unseen, cap: picture('reelface') });
  f.log(0, 1.01, -0.14, 0.12, 0.07, 'x', INK, { ...unseen, cap: picture('reelface') });
  f.bump(0, 0, 0, 0.38, 0.67, 0.36);
  f.bump(0, 0.9, -0.02, 0.18, 0.22, 0.4);
};
const filmReel = (f) => {
  f.log(0, 0.37, 0, 0.32, 0.12, 'z', STEEL, { cap: picture('reelface') });
  f.box(0, 0, 0, 0.44, 0.07, 0.26, INK);
  f.box(0.3, 0.03, 0.0, 0.03, 0.34, 0.09, INK, { ...unseen, tilt: [2, -0.18] });
  f.bump(0, 0.07, 0, 0.44, 0.58, 0.16);
};
const clapper = (f) => {
  f.box(0, 0, 0, 0.5, 0.06, 0.24, '#4a4e60');
  f.box(0, 0.06, 0, 0.66, 0.42, 0.06, INK, { sides: { [f.front]: picture('clapface'), [f.back]: picture('clapface') } });
  f.box(0.02, 0.54, 0, 0.66, 0.08, 0.06, INK, { solid: true, tilt: [2, 0.16], sides: { [f.front]: picture('clapstripes'), [f.back]: picture('clapstripes') } });
};
const movieGlasses = (f) => {
  f.box(0, 0, 0.2, 0.78, 0.34, 0.05, '#ffffff', { sides: { [f.front]: picture('glasses3d'), [f.back]: picture('glasses3d') } });
  sides.forEach((a) => {
    f.box(a * 0.37, 0.17, -0.03, 0.035, 0.08, 0.42, '#ffffff');
    f.box(a * 0.37, 0.03, -0.24, 0.035, 0.2, 0.06, '#ffffff', { solid: true, tilt: [0, 0.3] });
  });
  f.bump(0, 0, -0.03, 0.74, 0.17, 0.42);
};
const alien = (f) => {
  const skin = '#86d65a';
  sides.forEach((a) => {
    f.ball(a * 0.08, 0.05, 0.05, 0.085, STEEL, { ...unseen, squash: 0.6 });
    f.ball(a * 0.2, 0.33, 0.07, 0.055, skin, { ...unseen, squash: 1.7 });
    f.cyl(a * 0.09, 0.72, 0, 0.014, 0.13, skin, { ...unseen, tilt: [2, -a * 0.4], sides: 5 });
    f.ball(a * 0.13, 0.86, 0, 0.04, glow('#ffe35a'), unseen);
  });
  f.cyl(0, 0.07, 0, 0.17, 0.34, STEEL, { r2: 0.12 });
  f.cyl(0, 0.2, 0, 0.16, 0.05, RED, unseen);
  f.ball(0, 0.56, 0, 0.2, skin, { sides: 14, squash: 0.95 });
  [-0.1, 0, 0.1].forEach((x, i) => (f.ball(x, i === 1 ? 0.65 : 0.58, i === 1 ? 0.16 : 0.155, 0.05, '#ffffff', unseen), f.ball(x, i === 1 ? 0.65 : 0.58, i === 1 ? 0.2 : 0.195, 0.024, INK, unseen)));
  f.box(0, 0.46, 0.175, 0.1, 0.022, 0.03, INK, unseen);
};

const dalmatian = (f) => {
  f.ball(0, 0.23, -0.05, 0.2, PRINT('dalmatianspots', 2, 1), { squash: 1.15 });
  sides.forEach((a) => {
    f.cyl(a * 0.09, 0, 0.13, 0.045, 0.3, '#ffffff', unseen);
    f.ball(a * 0.09, 0.04, 0.18, 0.06, '#ffffff', { ...unseen, squash: 0.65 });
    f.ball(a * 0.15, 0.07, -0.02, 0.09, '#ffffff', { ...unseen, squash: 0.75 });
    f.box(a * 0.155, 0.4, 0.07, 0.04, 0.17, 0.1, INK, unseen);
  });
  f.ball(0, 0.52, 0.08, 0.15, '#ffffff', { squash: 0.95 });
  f.ball(0.06, 0.58, 0.185, 0.035, INK, { ...unseen, squash: 1.2 });
  f.box(0, 0.44, 0.23, 0.12, 0.09, 0.12, '#ffffff', unseen);
  f.ball(0, 0.53, 0.295, 0.032, INK, unseen);
  eyes(f, 0.57, 0.215, 0.055, 0.02);
  f.box(0, 0.36, 0.08, 0.24, 0.05, 0.22, RED, unseen);
  // It's in the fire brigade
  f.cyl(0, 0.62, 0.06, 0.18, 0.025, RED, unseen);
  f.ball(0, 0.64, 0.05, 0.13, RED, { ...soft, squash: 0.75 });
  f.box(0, 0.65, 0.17, 0.08, 0.08, 0.02, GOLD, unseen);
  [[0.0, 0.08, -0.26], [0.06, 0.12, -0.32], [0.09, 0.19, -0.35]].forEach(([x, y, z]) => f.ball(x, y, z, 0.04, '#ffffff', unseen));
  f.bump(0, 0, 0.12, 0.26, 0.36, 0.18);
};
const hoseReel = (f) => {
  f.box(0, 0, 0, 0.56, 0.05, 0.36, INK);
  sides.forEach((a) => f.box(0, 0.05, a * 0.15, 0.09, 0.32, 0.04, RED, unseen));
  f.log(0, 0.34, 0, 0.27, 0.24, 'z', '#e6c25a', { cap: picture('hosecoil') });
  f.cyl(0.29, 0.03, 0.06, 0.04, 0.26, '#e6c25a', unseen);
  f.cyl(0.29, 0.27, 0.06, 0.05, 0.12, GOLD, { ...unseen, r2: 0.03 });
  f.bump(0, 0.05, 0, 0.44, 0.52, 0.28);
};
const bootsAndPants = (f) => {
  sides.forEach((a) => {
    f.cyl(a * 0.12, 0, 0, 0.1, 0.2, INK, unseen);
    f.box(a * 0.12, 0, 0.1, 0.18, 0.1, 0.18, INK, unseen);
    f.box(a * 0.12, 0, 0.02, 0.2, 0.03, 0.34, GOLD, unseen);
    f.cyl(a * 0.11, 0.18, 0, 0.14, 0.26, '#e6b13a', { ...unseen, r2: 0.12 });
    f.cyl(a * 0.11, 0.22, 0, 0.144, 0.05, STEEL, unseen);
    f.box(a * 0.1, 0.54, 0, 0.05, 0.13, 0.2, RED, unseen);
  });
  f.cyl(0, 0.42, 0, 0.21, 0.13, '#e6b13a', { ...unseen, cap: { tex: 'plain', color: '#8a6414' } });
  f.bump(0, 0, 0.03, 0.42, 0.56, 0.32);
};
const fireHelmet = (f) => {
  f.cyl(0, 0, 0, 0.34, 0.045, RED);
  f.box(0, 0.01, -0.27, 0.4, 0.035, 0.22, RED, unseen);
  f.ball(0, 0.04, 0, 0.26, RED, { ...unseen, squash: 1.05, sides: 14 });
  f.box(0, 0.27, 0, 0.05, 0.07, 0.34, GOLD, unseen);
  [-0.12, 0.12].forEach((x) => f.box(x, 0.2, 0, 0.03, 0.06, 0.3, '#b03022', unseen));
  f.box(0, 0.06, 0.27, 0.22, 0.27, 0.03, GOLD, { solid: true, tilt: [0, -0.16], sides: { [f.front]: picture('firebadge') } });
  f.bump(0, 0.04, 0, 0.42, 0.24, 0.42);
};
const stepLadder = (f) => {
  sides.forEach((a) => {
    f.box(a * 0.22, 0, 0.14, 0.05, 1.12, 0.05, YELLOW, { ...unseen, tilt: [0, -0.18] });
    f.box(a * 0.2, 0, -0.16, 0.035, 1.08, 0.035, STEEL, { ...unseen, tilt: [0, 0.18] });
  });
  [0.2, 0.44, 0.68, 0.92].forEach((y) => f.box(0, y, 0.245 - y * 0.18, 0.42, 0.035, 0.13, STEEL, unseen));
  f.box(0, 1.08, 0.02, 0.48, 0.05, 0.24, RED);
  f.bump(0, 0, 0, 0.48, 1.08, 0.46);
};

const carCart = (f) => {
  // A car to sit in, with the basket on its roof
  f.box(0, 0.08, 0.06, 0.46, 0.26, 0.74, RED, { sides: { [f.front]: picture('tinygrille'), 0: picture('cartdoor'), 1: picture('cartdoor') } });
  f.box(0, 0.34, 0.06, 0.4, 0.06, 0.56, INK);
  f.box(0, 0.4, 0.02, 0.48, 0.32, 0.6, STEEL, { sides: { ...around(PRINT('cartwire', 2, 1)), 2: '#8b95a5' } });
  sides.forEach((a) => {
    [-0.2, 0.3].forEach((z) => (f.log(a * 0.23, 0.09, z, 0.09, 0.05, 'x', INK, unseen), f.log(a * 0.233, 0.09, z, 0.045, 0.055, 'x', YELLOW, unseen)));
    f.box(a * 0.2, 0.62, -0.34, 0.03, 0.2, 0.03, STEEL, { ...unseen, tilt: [0, -0.6] });
    f.ball(a * 0.15, 0.24, 0.43, 0.045, glow('#fff2b0'), unseen);
  });
  f.log(0, 0.8, -0.4, 0.028, 0.44, 'x', RED, unseen);
  f.box(-0.1, 0.66, 0.12, 0.18, 0.24, 0.13, YELLOW, unseen);
  f.ball(0.1, 0.74, 0.14, 0.09, ORANGE, unseen);
  f.box(0.1, 0.66, -0.1, 0.13, 0.26, 0.13, SKY, unseen);
  f.ball(-0.1, 0.74, -0.1, 0.09, GREEN, unseen);
  f.bump(0, 0, 0.06, 0.46, 0.1, 0.72);
  f.bump(0, 0.72, 0.02, 0.38, 0.16, 0.42);
};
const canTower = (f) => [[-0.22, 0], [0, 0], [0.22, 0], [-0.11, 1], [0.11, 1], [0, 2]].forEach(([x, row], i) => {
  f.cyl(x, row * 0.21, 0, 0.108, 0.2, PRINT(['tomatocan', 'peascan', 'peachcan'][i % 3], 2, 1), { solid: false });
  f.cyl(x, row * 0.21 + 0.195, 0, 0.102, 0.015, STEEL, unseen);
  f.bump(x, row * 0.21, 0, 0.215, 0.21, 0.21);
});
const cerealBox = (f) => {
  f.box(0, 0, 0, 0.52, 0.74, 0.24, ORANGE, { sides: { [f.front]: picture('cerealfront'), [f.back]: picture('cerealfront'), 0: PRINT('cerealside', 1, 1), 1: PRINT('cerealside', 1, 1), 2: '#ffd9a0' } });
};
const breadLoaf = (f) => {
  f.box(0, 0, 0, 0.7, 0.2, 0.34, '#c9833c');
  f.log(0, 0.22, 0, 0.19, 0.7, 'x', '#c9833c', { cap: { tex: 'plain', color: '#f6dca6' } });
  sides.forEach((a) => f.box(a * 0.351, 0.02, 0, 0.004, 0.2, 0.3, '#f6dca6', unseen));
  [-0.2, 0, 0.2].forEach((x) => f.log(x, 0.225, 0, 0.192, 0.045, 'x', '#f0c884', unseen));
};
const jamJar = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.36, PRINT('jamlabel', 2, 1));
  f.cyl(0, 0.36, 0, 0.17, 0.03, '#ffffff', unseen);
  f.cyl(0, 0.38, 0, 0.22, 0.05, { tex: 'gingham', color: RED, fit: [4, 0.4] }, { cap: { tex: 'gingham', color: RED, fit: [2, 2] } });
  f.cyl(0, 0.43, 0, 0.2, 0.04, { tex: 'gingham', color: RED, fit: [4, 0.4] }, { r2: 0.12, cap: { tex: 'gingham', color: RED, fit: [2, 2] } });
};
const pineapple = (f) => {
  f.cyl(0, 0, 0, 0.13, 0.13, PRINT('pineskin', 3, 0.6), { r2: 0.19 });
  f.cyl(0, 0.13, 0, 0.19, 0.27, PRINT('pineskin', 3, 1.2), { r2: 0.185 });
  f.cyl(0, 0.4, 0, 0.185, 0.12, PRINT('pineskin', 3, 0.5), { r2: 0.1 });
  for (let i = 0; i < 7; i++) f.cyl(Math.cos(i * 0.9) * 0.05, 0.5, Math.sin(i * 0.9) * 0.05, 0.05, 0.3, i % 2 ? GREEN : '#6fb85a', { ...unseen, r2: 0.004, sides: 5, tilt: [i % 2 ? 0 : 2, (i % 4 < 2 ? 1 : -1) * 0.34] });
  f.cyl(0, 0.52, 0, 0.06, 0.4, '#6fb85a', { ...unseen, r2: 0.004, sides: 5 });
  goggles(f, 0.32, 0.17, 0.065, 0.045);
  f.bump(0, 0.5, 0, 0.22, 0.3, 0.22);
};

const barberChair = (f) => {
  f.cyl(0, 0, 0, 0.25, 0.05, STEEL);
  f.cyl(0, 0.05, 0, 0.07, 0.28, STEEL, unseen);
  f.box(0, 0.33, 0.02, 0.5, 0.12, 0.48, RED);
  f.box(0, 0.45, -0.21, 0.46, 0.42, 0.1, RED, { solid: true, tilt: [0, 0.1] });
  f.box(0, 0.88, -0.26, 0.26, 0.15, 0.09, RED, { solid: true, tilt: [0, 0.1] });
  sides.forEach((a) => {
    f.box(a * 0.28, 0.42, 0.0, 0.06, 0.05, 0.42, STEEL, unseen);
    f.box(a * 0.28, 0.59, 0.0, 0.08, 0.06, 0.4, '#ffffff', unseen);
    f.box(a * 0.28, 0.42, 0.12, 0.04, 0.2, 0.04, STEEL, unseen);
  });
  f.box(0, 0.12, 0.33, 0.34, 0.04, 0.16, STEEL, { solid: true, tilt: [0, -0.3] });
  f.box(0, 0.12, 0.24, 0.05, 0.24, 0.05, STEEL, unseen);
  f.bump(0, 0.05, 0.04, 0.4, 0.28, 0.42);
  f.bump(0, 0.45, 0, 0.62, 0.2, 0.42);
};
const barberPole = (f) => {
  f.cyl(0, 0, 0, 0.18, 0.09, NAVY);
  f.cyl(0, 0.09, 0, 0.14, 0.07, STEEL);
  f.cyl(0, 0.16, 0, 0.115, 0.7, PRINT('polestripes', 1, 2));
  f.cyl(0, 0.86, 0, 0.14, 0.07, STEEL);
  f.ball(0, 1.0, 0, 0.12, '#ffffff', soft);
  f.bump(0, 0.93, 0, 0.2, 0.18, 0.2);
};
const giantComb = (f) => {
  f.box(0, 0, 0, 0.42, 0.06, 0.22, INK);
  f.box(-0.12, 0.06, 0, 0.09, 0.94, 0.06, PINK);
  for (let i = 0; i < 11; i++) f.box(0.05, 0.1 + i * 0.081, 0, 0.26, 0.04, 0.045, PINK, unseen);
  f.bump(0.05, 0.06, 0, 0.26, 0.92, 0.06);
};
const giantScissors = (f) => {
  f.box(0, 0, 0, 0.34, 0.08, 0.22, WOOD);
  sides.forEach((a) => {
    f.box(a * 0.035, 0.08, a * 0.02, 0.09, 0.5, 0.03, STEEL, { ...unseen, tilt: [2, a * 0.1] });
    f.box(a * -0.06, 0.52, a * 0.02, 0.05, 0.2, 0.035, RED, { ...unseen, tilt: [2, a * 0.45] });
    f.log(a * 0.14, 0.82, a * 0.02, 0.115, 0.05, 'z', RED, { ...unseen, cap: picture('scissorring') });
  });
  f.cyl(0, 0.52, 0.045, 0.035, 0.02, GOLD, { ...unseen, tilt: [0, Math.PI / 2] });
  f.bump(0, 0.08, 0, 0.2, 0.5, 0.1);
  f.bump(0, 0.58, 0, 0.46, 0.34, 0.12);
};
const hoodDryer = (f) => {
  f.cyl(0, 0, 0, 0.24, 0.05, STEEL);
  f.cyl(0, 0.05, -0.08, 0.035, 0.86, STEEL, unseen);
  f.box(0, 0.6, -0.08, 0.12, 0.16, 0.1, '#ffffff', { ...unseen, sides: { [f.front]: '#53c7c0' } });
  f.cyl(0, 0.8, 0.03, 0.24, 0.2, PINK, { r2: 0.25, cap: { tex: 'plain', color: '#7a4a5c' } });
  f.ball(0, 1.0, 0.03, 0.25, PINK, { ...unseen, squash: 0.75, sides: 14 });
  f.box(0, 1.03, 0.27, 0.16, 0.05, 0.03, '#ffffff', unseen);
  f.ball(0, 1.2, 0.03, 0.04, '#ffffff', unseen);
  f.bump(0, 0.05, -0.02, 0.36, 0.75, 0.34);
  f.bump(0, 1.0, 0.03, 0.4, 0.18, 0.4);
};
const bigWig = (f) => {
  f.cyl(0, 0, 0, 0.17, 0.05, DARK);
  f.cyl(0, 0.05, 0, 0.05, 0.2, WOOD, unseen);
  f.ball(0, 0.38, 0, 0.16, '#f0cfa8', { squash: 1.1 });
  const curls = [[0, 0.62, 0, 0.17], [-0.14, 0.55, 0.05, 0.12], [0.14, 0.55, 0.05, 0.12], [-0.19, 0.42, -0.02, 0.11], [0.19, 0.42, -0.02, 0.11], [0, 0.5, -0.13, 0.15], [-0.08, 0.7, 0.03, 0.11], [0.09, 0.71, 0, 0.11], [0, 0.6, 0.13, 0.1]];
  curls.forEach(([x, y, z, r], i) => f.ball(x, y, z, r, i % 2 ? '#8f5fd0' : PURPLE, soft));
  smile3d(f, 0.31, 0.155);
  f.bump(0, 0.05, 0, 0.24, 0.2, 0.24);
  f.bump(0, 0.36, 0, 0.5, 0.42, 0.34);
};
// Eyes and a little smile. y: where it is
const smile3d = (f, y, z, apart = 0.06) => {
  eyes(f, y + 0.1, z, apart, 0.02);
  f.box(0, y - 0.012, z, 0.052, 0.018, 0.02, INK, unseen);
  sides.forEach((a) => f.box(a * 0.038, y, z, 0.038, 0.018, 0.02, INK, { ...unseen, tilt: [2, a * 0.75] }));
};

const parcel = (f) => {
  f.box(0, 0, 0, 0.56, 0.42, 0.42, '#d9a86c', { sides: { [f.front]: picture('parcelface'), [f.back]: picture('parcelface'), 2: '#e2b77e' } });
  f.box(0, 0.001, 0, 0.09, 0.424, 0.424, '#f2dfb4', unseen);
  f.box(0, 0.42, 0, 0.18, 0.03, 0.05, RED, unseen);
  sides.forEach((a) => f.box(a * 0.09, 0.43, 0, 0.14, 0.07, 0.035, RED, { ...unseen, tilt: [2, a * 0.5] }));
};
const giantLetter = (f) => {
  f.box(0, 0, 0, 0.5, 0.05, 0.24, WOOD);
  f.box(0, 0.05, 0, 0.78, 0.52, 0.07, '#fffaf0', { sides: { [f.front]: picture('letterface'), [f.back]: picture('letterback') } });
};
const houseMail = (f) => {
  f.box(0, 0, 0, 0.26, 0.05, 0.26, '#6fae4a');
  f.box(0, 0, 0, 0.09, 0.72, 0.09, WOOD);
  f.box(0, 0.72, 0, 0.28, 0.16, 0.46, BLUE);
  f.log(0, 0.88, 0, 0.14, 0.46, 'z', BLUE, { cap: { tex: 'plain', color: '#ffffff' } });
  f.box(0, 0.73, 0.232, 0.26, 0.15, 0.01, '#ffffff', unseen);
  f.ball(0, 0.86, 0.24, 0.022, INK, unseen);
  f.box(0.155, 0.84, -0.04, 0.02, 0.2, 0.03, RED, unseen);
  f.box(0.155, 0.98, 0.02, 0.02, 0.08, 0.13, RED, unseen);
  f.box(-0.02, 0.8, 0.27, 0.18, 0.02, 0.1, '#fffaf0', unseen);
  f.bump(0, 0.05, 0, 0.18, 0.67, 0.18);
};
const mailSack = (f) => {
  f.ball(0, 0.26, 0, 0.27, '#d6bd8c', { squash: 0.98 });
  f.cyl(0, 0.42, 0, 0.17, 0.12, '#d6bd8c', { r2: 0.14 });
  f.cyl(0, 0.5, 0, 0.15, 0.03, BLUE, unseen);
  f.cyl(0, 0.53, 0, 0.14, 0.09, '#d6bd8c', { ...unseen, r2: 0.2, cap: { tex: 'plain', color: '#8f7647' } });
  [[-0.07, 0.03, 0.3], [0.06, 0.05, -0.25], [0.01, -0.06, 0.05]].forEach(([x, z, a], i) => f.box(x, 0.54, z, 0.17, 0.22, 0.015, ['#ffffff', '#ffe3c4', '#e3f0fb'][i], { ...unseen, tilt: [2, a] }));
  f.box(0, 0.18, 0.262, 0.24, 0.17, 0.02, '#ffffff', { ...unseen, sides: { [f.front]: picture('sacklabel') } });
  f.bump(0, 0.5, 0, 0.28, 0.2, 0.24);
};
const rubberStamp = (f) => {
  f.box(0, 0, 0, 0.5, 0.05, 0.34, RED);
  f.box(0, 0.05, 0, 0.5, 0.12, 0.34, WOOD, { sides: { [f.front]: picture('stampface') } });
  f.cyl(0, 0.17, 0, 0.1, 0.09, DARK, { r2: 0.06 });
  f.cyl(0, 0.26, 0, 0.06, 0.16, DARK, unseen);
  f.ball(0, 0.5, 0, 0.13, DARK, soft);
  f.bump(0, 0.26, 0, 0.2, 0.36, 0.2);
};
const snailMail = (f) => {
  const skin = '#e6c890';
  f.log(0, 0.09, 0.05, 0.09, 0.66, 'z', skin, { cap: { tex: 'plain', color: skin } });
  f.log(0, 0.32, -0.08, 0.23, 0.2, 'x', '#c9763a', { cap: { tex: 'spiral', color: '#ffffff', fit: true } });
  f.ball(0, 0.2, 0.36, 0.12, skin, soft);
  sides.forEach((a) => {
    f.cyl(a * 0.05, 0.28, 0.37, 0.016, 0.16, skin, { ...unseen, sides: 5, tilt: [2, -a * 0.2] });
    f.ball(a * 0.07, 0.47, 0.37, 0.042, '#ffffff', unseen);
    f.ball(a * 0.07, 0.47, 0.405, 0.02, INK, unseen);
  });
  f.box(0, 0.16, 0.475, 0.09, 0.018, 0.015, INK, unseen);
  f.box(0, 0.54, -0.08, 0.16, 0.13, 0.24, BLUE, unseen);
  [[-0.03, 0], [0.03, 0.05]].forEach(([x, z]) => f.box(x, 0.6, z - 0.08, 0.015, 0.13, 0.16, '#fffaf0', unseen));
  f.bump(0, 0, 0.36, 0.2, 0.32, 0.2);
};

const bowlingPin = (f) => {
  f.cyl(0, 0, 0, 0.11, 0.14, '#fffdf8', { r2: 0.165 });
  f.cyl(0, 0.14, 0, 0.165, 0.16, '#fffdf8', { r2: 0.17 });
  f.cyl(0, 0.3, 0, 0.17, 0.24, '#fffdf8', { r2: 0.09 });
  f.cyl(0, 0.54, 0, 0.09, 0.1, RED, { r2: 0.075 });
  f.cyl(0, 0.64, 0, 0.075, 0.03, '#fffdf8', unseen);
  f.ball(0, 0.76, 0, 0.115, '#fffdf8', { squash: 1.05 });
  smile3d(f, 0.71, 0.11, 0.045);
};
const bowlingBall = (f) => {
  f.cyl(0, 0, 0, 0.21, 0.07, GOLD);
  f.ball(0, 0.32, 0, 0.27, PRINT('bowlswirl', 2, 1, '#58b4ff'));
  [[0, 0.555, 0.1], [-0.06, 0.55, 0.0], [0.06, 0.55, 0.0]].forEach(([x, y, z]) => f.ball(x, y, z, 0.035, INK, unseen));
};
const bowlingShoes = (f) => sides.forEach((a) => {
  f.box(a * 0.13, 0, 0, 0.21, 0.04, 0.56, CREAM);
  f.box(a * 0.13, 0.04, 0, 0.19, 0.1, 0.5, a > 0 ? RED : BLUE);
  f.ball(a * 0.13, 0.12, 0.16, 0.095, a > 0 ? BLUE : RED, { ...unseen, squash: 0.8 });
  f.box(a * 0.13, 0.12, -0.14, 0.19, 0.21, 0.22, a > 0 ? BLUE : RED);
  f.box(a * 0.13, 0.33, -0.14, 0.13, 0.012, 0.16, INK, unseen);
  [0.0, 0.07].forEach((z) => f.box(a * 0.13, 0.17 - z * 0.3, z + 0.02, 0.13, 0.02, 0.02, '#ffffff', unseen));
});
const bowlingBag = (f) => {
  f.box(0, 0, 0, 0.62, 0.28, 0.32, TEAL, { sides: { [f.front]: picture('bagpin'), [f.back]: picture('bagpin') } });
  f.log(0, 0.28, 0, 0.16, 0.62, 'x', TEAL, { cap: { tex: 'plain', color: '#ffffff' } });
  f.box(0, 0.4, 0, 0.5, 0.05, 0.04, GOLD, unseen);
  sides.forEach((a) => f.box(a * 0.13, 0.42, 0, 0.035, 0.12, 0.035, INK, unseen));
  f.box(0, 0.52, 0, 0.29, 0.035, 0.04, INK, unseen);
};
const pinCup = (f) => {
  f.box(0, 0, 0, 0.32, 0.14, 0.28, DARK, { sides: { [f.front]: picture('winnerplate') } });
  f.cyl(0, 0.14, 0, 0.12, 0.05, GOLD, { r2: 0.06 });
  f.cyl(0, 0.19, 0, 0.04, 0.09, GOLD, unseen);
  f.cyl(0, 0.28, 0, 0.08, 0.2, GOLD, { r2: 0.18 });
  sides.forEach((a) => (f.box(a * 0.21, 0.42, 0, 0.09, 0.03, 0.03, GOLD, unseen), f.box(a * 0.25, 0.32, 0, 0.03, 0.12, 0.03, GOLD, unseen)));
  f.cyl(0, 0.48, 0, 0.06, 0.14, '#fff0b8', { r2: 0.085 });
  f.cyl(0, 0.62, 0, 0.085, 0.11, '#fff0b8', { ...unseen, r2: 0.04 });
  f.ball(0, 0.78, 0, 0.06, '#fff0b8', unseen);
  f.bump(0, 0.14, 0, 0.2, 0.14, 0.2);
  f.bump(0, 0.62, 0, 0.14, 0.2, 0.14);
};
const sudsBucket = (f) => {
  f.cyl(0, 0, 0, 0.21, 0.4, BLUE, { r2: 0.27 });
  f.cyl(0, 0.36, 0, 0.275, 0.05, '#ffffff', unseen);
  [[0, 0.42, 0, 0.16], [-0.15, 0.42, 0.06, 0.1], [0.15, 0.43, -0.03, 0.11], [0.04, 0.43, 0.16, 0.1], [-0.05, 0.43, -0.15, 0.11], [0.05, 0.56, 0.02, 0.09]].forEach(([x, y, z, r]) => f.ball(x, y, z, r, '#f3fbff', soft));
  f.box(-0.12, 0.5, 0.06, 0.2, 0.1, 0.14, YELLOW, { ...unseen, tilt: [2, 0.4] });
  f.bump(0, 0.4, 0, 0.44, 0.16, 0.42);
};
const giantSponge = (f) => {
  f.box(0, 0, 0, 0.62, 0.24, 0.38, PRINT('sponge', 2, 1, YELLOW));
  f.box(0, 0.24, 0, 0.62, 0.1, 0.38, GREEN);
  [[-0.2, 0.05, 0.1], [-0.08, -0.03, 0.12], [0.06, 0.07, 0.08], [0.0, 0.1, 0.07], [-0.24, -0.08, 0.07]].forEach(([x, z, r]) => f.ball(x, 0.35, z, r, '#f3fbff', soft));
};
const washBrush = (f) => {
  f.cyl(0, 0, 0, 0.27, 0.08, STEEL);
  [[0.08, RED], [0.33, '#ffffff'], [0.58, RED], [0.83, '#ffffff']].forEach(([y, c]) => f.cyl(0, y, 0, 0.27, 0.25, c === RED ? { tex: 'bristles', color: RED, fit: [3, 1] } : { tex: 'bristles', color: SKY, fit: [3, 1] }));
  f.cyl(0, 1.08, 0, 0.1, 0.1, STEEL);
};
const gasPump = (f) => {
  f.box(0, 0, 0, 0.54, 0.08, 0.36, INK);
  f.box(0, 0.08, 0, 0.5, 1.06, 0.32, RED, { sides: { [f.front]: picture('pumpface') } });
  f.box(0, 1.14, 0, 0.42, 0.06, 0.26, STEEL);
  f.log(0, 1.34, 0, 0.16, 0.16, 'z', '#ffffff', { cap: lit('pumpglobe') });
  f.box(0.262, 0.62, 0.02, 0.03, 0.2, 0.08, INK, unseen);
  f.cyl(0.275, 0.16, 0.06, 0.018, 0.5, INK, { ...unseen, sides: 6 });
  f.bump(0, 1.2, 0, 0.27, 0.28, 0.16);
};
const pedalCar = (f) => {
  f.box(0, 0.1, 0, 0.42, 0.2, 0.92, TEAL);
  f.box(0, 0.3, 0.22, 0.36, 0.1, 0.44, TEAL, { sides: { [f.front]: picture('tinygrille') } });
  f.box(0, 0.3, -0.36, 0.38, 0.2, 0.12, TEAL);
  f.box(0, 0.3, -0.14, 0.32, 0.03, 0.3, CREAM, unseen);
  f.box(0, 0.4, 0.05, 0.34, 0.13, 0.02, SKY, { ...unseen, tilt: [0, -0.35] });
  f.log(0, 0.48, -0.06, 0.08, 0.025, 'z', INK, unseen);
  sides.forEach((a) => {
    [-0.28, 0.28].forEach((z) => (f.log(a * 0.22, 0.13, z, 0.13, 0.07, 'x', INK, unseen), f.log(a * 0.223, 0.13, z, 0.07, 0.075, 'x', YELLOW, unseen)));
    f.ball(a * 0.13, 0.34, 0.45, 0.05, glow('#fff2b0'), unseen);
    f.box(a * 0.212, 0.17, -0.02, 0.005, 0.08, 0.5, YELLOW, unseen);
  });
  f.bump(0, 0, 0, 0.48, 0.1, 0.8);
};
const freshener = (f) => {
  f.box(0, 0, 0, 0.4, 0.06, 0.26, WOOD);
  f.box(0, 0.06, 0, 0.14, 0.14, 0.07, PINE);
  [[0.18, 0.66, 0.42], [0.4, 0.56, 0.4], [0.62, 0.44, 0.38]].forEach(([y, w, h]) => f.roof(0, y, 0, w, h, 0.08, 'z', GREEN));
  f.cyl(0, 0.98, 0, 0.012, 0.17, '#ffffff', { ...unseen, sides: 5 });
  smile3d(f, 0.38, 0.045, 0.08);
};

const lawnChair = (f) => {
  const pipe = '#d5dce4';
  f.box(0, 0.28, 0.02, 0.5, 0.04, 0.46, { tex: 'webbing', color: '#ffffff', fit: true });
  f.box(0, 0.32, -0.23, 0.5, 0.52, 0.04, { tex: 'webbing', color: '#ffffff', fit: true }, { solid: true, tilt: [0, -0.16] });
  sides.forEach((a) => {
    f.box(a * 0.27, 0, 0.18, 0.035, 0.5, 0.035, pipe, unseen);
    f.box(a * 0.27, 0, -0.18, 0.035, 0.5, 0.035, pipe, unseen);
    f.box(a * 0.27, 0.48, 0.0, 0.06, 0.035, 0.46, GREEN, unseen);
    f.box(a * 0.27, 0.0, 0.0, 0.035, 0.035, 0.42, pipe, unseen);
    f.box(a * 0.265, 0.3, -0.24, 0.035, 0.56, 0.035, pipe, { ...unseen, tilt: [0, -0.16] });
  });
  f.bump(0, 0, 0, 0.56, 0.3, 0.44);
};
const kettleGrill = (f) => {
  [[-0.16, 0.12], [0.16, 0.12], [0, -0.17]].forEach(([x, z]) => f.cyl(x, 0, z, 0.022, 0.46, STEEL, { ...unseen, sides: 6 }));
  sides.forEach((a) => f.log(a * 0.16, 0.07, 0.13, 0.07, 0.04, 'x', INK, unseen));
  f.cyl(0, 0.2, 0, 0.17, 0.02, STEEL, unseen);
  f.ball(0, 0.62, 0, 0.28, RED, { sides: 14, squash: 0.8 });
  f.cyl(0, 0.6, 0, 0.29, 0.035, INK, unseen);
  f.box(0, 0.84, 0, 0.14, 0.05, 0.05, DARK, unseen);
  sides.forEach((a) => f.box(a * 0.31, 0.6, 0, 0.09, 0.04, 0.16, DARK, unseen));
  f.log(0.1, 0.83, 0.03, 0.028, 0.16, 'x', '#c4552f', { ...unseen, sides: 7 });
  f.bump(0, 0, 0, 0.38, 0.44, 0.36);
  f.bump(0, 0.8, 0, 0.3, 0.08, 0.26);
};
const mower = (f) => {
  f.box(0, 0.08, 0.08, 0.46, 0.14, 0.56, RED);
  f.box(0, 0.22, 0.12, 0.24, 0.12, 0.26, INK);
  f.cyl(0, 0.34, 0.12, 0.1, 0.05, STEEL, unseen);
  f.box(0, 0.12, -0.3, 0.36, 0.3, 0.26, { tex: 'webbing', color: '#ffffff', fit: true });
  sides.forEach((a) => {
    [-0.12, 0.28].forEach((z) => (f.log(a * 0.25, 0.09, z, 0.09, 0.05, 'x', INK, unseen), f.log(a * 0.253, 0.09, z, 0.045, 0.055, 'x', YELLOW, unseen)));
    f.box(a * 0.17, 0.2, -0.32, 0.03, 0.74, 0.03, STEEL, { ...unseen, tilt: [0, -0.62] });
  });
  f.log(0, 0.9, -0.5, 0.025, 0.4, 'x', INK, unseen);
  f.box(0.02, 0.222, 0.32, 0.1, 0.03, 0.06, LIME, unseen);
  f.bump(0, 0, 0, 0.46, 0.12, 0.6);
};
const dogHouse = (f) => {
  f.box(0, 0, 0, 0.62, 0.42, 0.6, { tex: 'gardenfence', color: '#f3b27a', fit: [1, 0.5] }, { sides: { [f.front]: picture('doghousefront') } });
  f.roof(0, 0.42, 0, 0.76, 0.32, 0.7, 'z', { tex: 'rooftiles', color: RED, fit: [2, 1] }, { end: '#f3b27a' });
  f.box(0, 0.45, 0.352, 0.24, 0.05, 0.012, '#ffffff', unseen);
  [-0.13, 0.13].forEach((x) => (f.ball(x, 0.45, 0.356, 0.028, '#ffffff', unseen), f.ball(x, 0.5, 0.356, 0.028, '#ffffff', unseen)));
};
const birdHouse = (f) => {
  f.box(0, 0, 0, 0.34, 0.05, 0.34, GREEN);
  f.box(0, 0.05, 0, 0.09, 0.7, 0.09, WOOD, unseen);
  f.box(0, 0.75, 0, 0.36, 0.32, 0.32, SKY);
  f.roof(0, 1.07, 0, 0.5, 0.22, 0.42, 'z', PINK, { end: SKY });
  f.cyl(0, 0.92, 0.163, 0.075, 0.012, INK, { ...unseen, tilt: [0, Math.PI / 2] });
  f.log(0, 0.8, 0.22, 0.014, 0.12, 'z', WOOD, unseen);
  // Who lives there
  f.ball(0, 1.32, 0, 0.075, BLUE, unseen);
  f.ball(0, 1.41, 0.03, 0.055, BLUE, unseen);
  f.cyl(0, 1.39, 0.1, 0.018, 0.05, YELLOW, { ...unseen, r2: 0.003, sides: 5, tilt: [0, Math.PI / 2] });
  eyes(f, 1.43, 0.075, 0.025, 0.012);
  f.bump(0, 0.05, 0, 0.2, 0.7, 0.2);
  f.bump(0, 1.25, 0, 0.16, 0.2, 0.18);
};
const lemonade = (f) => {
  f.box(0, 0, 0, 0.92, 0.58, 0.36, YELLOW, { sides: { [f.front]: picture('lemonsign'), 2: CREAM } });
  f.box(0, 0.58, 0, 0.98, 0.04, 0.42, CREAM);
  sides.forEach((a) => f.box(a * 0.43, 0.62, -0.12, 0.05, 0.62, 0.05, WOOD, unseen));
  f.box(0, 1.2, -0.08, 0.98, 0.18, 0.18, { tex: 'gingham', color: YELLOW, fit: [4, 0.8] });
  f.cyl(-0.18, 0.62, 0.02, 0.1, 0.24, '#ffe989', { r2: 0.12 });
  f.cyl(-0.18, 0.84, 0.02, 0.11, 0.02, '#ffffff', unseen);
  [[0.06, 0.06], [0.2, 0.0], [0.32, 0.07]].forEach(([x, z]) => f.cyl(x, 0.62, z, 0.04, 0.12, '#fff4b8', { ...unseen, r2: 0.05 }));
  f.bump(0, 0.62, -0.12, 0.92, 0.6, 0.12);
};

const pumpkinFace = (f) => {
  f.ball(0, 0.27, 0, 0.35, { tex: 'pumpkinskin', color: '#ffffff', fit: [2, 1] }, { squash: 0.8 });
  f.cyl(0, 0.52, 0, 0.05, 0.13, '#5f7a35', { ...unseen, r2: 0.03, tilt: [2, 0.2], sides: 7 });
  f.box(0.1, 0.55, 0.02, 0.14, 0.015, 0.1, GREEN, { ...unseen, tilt: [2, -0.3] });
  sides.forEach((a) => f.cyl(a * 0.13, 0.32, 0.31, 0.055, 0.04, INK, { ...unseen, sides: 3, tilt: [0, Math.PI / 2] }));
  [[-0.15, 0.225, 0.4], [-0.075, 0.185, 0.18], [0, 0.17, 0], [0.075, 0.185, -0.18], [0.15, 0.225, -0.4]].forEach(([x, y, a], i) => f.box(x, y, i % 2 ? 0.325 : i === 2 ? 0.335 : 0.3, 0.085, 0.045, 0.04, i % 2 ? '#fff3c4' : INK, { ...unseen, tilt: [2, -a] }));
};
const giantAcorn = (f) => {
  f.cyl(0, 0, 0, 0.03, 0.12, '#b9742f', { ...unseen, r2: 0.12 });
  f.ball(0, 0.32, 0, 0.26, '#c9853c', { sides: 14, squash: 1.05 });
  f.cyl(0, 0.38, 0, 0.29, 0.06, PRINT('acorncap', 4, 0.5), {});
  f.ball(0, 0.43, 0, 0.29, PRINT('acorncap', 4, 1), { ...unseen, squash: 0.62, sides: 14 });
  f.cyl(0, 0.58, 0, 0.03, 0.14, '#6b4526', { ...unseen, tilt: [2, 0.25], sides: 6 });
  goggles(f, 0.31, 0.235, 0.075, 0.045);
  f.box(0, 0.2, 0.238, 0.09, 0.02, 0.02, INK, unseen);
  f.bump(0, 0.44, 0, 0.42, 0.16, 0.42);
  f.bump(0, 0, 0, 0.22, 0.14, 0.22);
};
const leafPile = (f) => {
  f.ball(0, 0, 0, 0.45, PRINT('leafheap', 3, 2), { ...soft, squash: 0.8 });
  f.ball(-0.2, 0.02, 0.12, 0.25, PRINT('leafheap', 2, 1), { ...soft, squash: 0.9 });
  f.ball(0.22, 0.02, -0.1, 0.24, PRINT('leafheap', 2, 1), { ...soft, squash: 0.9 });
  const r = dice(11);
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4;
    const at = 0.1 + (i / 16) * 0.33;
    f.box(Math.cos(a) * at, 0.37 - at * at * 1.5, Math.sin(a) * at, 0.11, 0.012, 0.11, LEAVES[i % 4], { ...unseen, tilt: [i % 2 ? 0 : 2, (r() - 0.5) * 1.4] });
  }
  f.bump(0, 0, 0, 0.78, 0.2, 0.72);
  f.bump(0, 0.2, 0, 0.5, 0.16, 0.46);
};
const cornStalks = (f) => {
  f.cyl(0, 0, 0, 0.27, 0.5, PRINT('cornstalk', 3, 1), { r2: 0.13 });
  f.cyl(0, 0.5, 0, 0.13, 0.6, PRINT('cornstalk', 2, 1), { r2: 0.27 });
  f.cyl(0, 0.46, 0, 0.15, 0.1, RED, unseen);
  for (let i = 0; i < 7; i++) f.box(Math.cos(i * 0.9) * 0.2, 0.98, Math.sin(i * 0.9) * 0.2, 0.05, 0.36, 0.03, i % 2 ? '#d9b65c' : '#b9a24a', { ...unseen, tilt: [i % 2 ? 0 : 2, (i % 4 < 2 ? 1 : -1) * 0.4] });
  [[0.13, 0.72, 0.12, 0.2], [-0.12, 0.8, 0.13, -0.2], [0.02, 0.62, 0.17, 0]].forEach(([x, y, z, t]) => f.cyl(x, y, z, 0.05, 0.2, { tex: 'corncob', color: '#ffffff', fit: [2, 2] }, { ...unseen, r2: 0.03, tilt: [2, t] }));
  f.bump(0, 1.1, 0, 0.42, 0.16, 0.42);
};
const scareCrow = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.08, '#d9b65c', { r2: 0.14 });
  f.box(0, 0.05, 0, 0.07, 0.45, 0.07, WOOD, unseen);
  f.box(0, 0.42, 0, 0.32, 0.16, 0.2, BLUE);
  f.box(0, 0.56, 0, 0.34, 0.36, 0.21, { tex: 'plaid', color: '#ffffff', fit: true });
  f.box(0, 0.79, 0, 0.84, 0.12, 0.13, { tex: 'plaid', color: '#ffffff', fit: [2, 0.4] });
  sides.forEach((a) => {
    [-0.04, 0.04].forEach((y) => f.box(a * 0.48, 0.83 + y, 0, 0.13, 0.025, 0.03, YELLOW, { ...unseen, tilt: [2, a * y * 5] }));
    f.box(a * 0.1, 0.5, 0.107, 0.05, 0.42, 0.012, BLUE, unseen);
    f.box(a * 0.1, 0.33, 0, 0.1, 0.1, 0.12, YELLOW, unseen);
  });
  f.ball(0, 1.06, 0, 0.16, '#e9cf9a');
  f.cyl(0, 1.16, 0, 0.26, 0.025, '#b8823c', unseen);
  f.cyl(0, 1.18, 0, 0.14, 0.16, '#b8823c', { r2: 0.1 });
  f.cyl(0, 1.19, 0, 0.143, 0.04, RED, unseen);
  smile3d(f, 1.0, 0.148, 0.055);
  f.cyl(0, 1.06, 0.18, 0.022, 0.08, ORANGE, { ...unseen, r2: 0.003, sides: 5, tilt: [0, Math.PI / 2] });
  // Somebody who isn't scared at all
  f.ball(0.32, 0.97, 0, 0.075, INK, { ...unseen, squash: 0.9 });
  f.ball(0.32, 1.06, 0.03, 0.05, INK, unseen);
  f.cyl(0.32, 1.05, 0.1, 0.018, 0.07, YELLOW, { ...unseen, r2: 0.003, sides: 5, tilt: [0, Math.PI / 2] });
  f.box(0.32, 0.95, -0.09, 0.07, 0.025, 0.1, INK, unseen);
  f.bump(0, 0.08, 0, 0.18, 0.36, 0.18);
  f.bump(0.32, 0.9, 0, 0.14, 0.2, 0.18);
};
const prizePie = (f) => {
  f.cyl(0, 0, 0, 0.25, 0.1, STEEL, { r2: 0.34 });
  f.cyl(0, 0.1, 0, 0.36, 0.05, '#d99a4a');
  f.ball(0, 0.12, 0, 0.33, PRINT('pietop', 1, 1), { ...soft, squash: 0.35 });
  for (let i = 0; i < 10; i++) f.ball(Math.cos(i * 0.628) * 0.335, 0.14, Math.sin(i * 0.628) * 0.335, 0.05, '#e8b066', { ...unseen, sides: 6 });
  // It won
  f.cyl(0, 0.22, 0, 0.012, 0.22, WOOD, { ...unseen, sides: 5 });
  sides.forEach((a) => f.box(a * 0.05, 0.26, 0, 0.06, 0.16, 0.015, BLUE, { ...unseen, tilt: [2, a * 0.25] }));
  f.log(0, 0.46, 0, 0.11, 0.04, 'z', BLUE, { ...unseen, cap: picture('ribbonface') });
  f.bump(0, 0.15, 0, 0.44, 0.1, 0.44);
  f.bump(0, 0.25, 0, 0.24, 0.31, 0.2);
};

const mayor = (f) => {
  const fur = '#c4662c';
  sides.forEach((a) => {
    f.ball(a * 0.11, 0.05, 0.1, 0.09, fur, { ...unseen, squash: 0.6 });
    f.ball(a * 0.16, 0.3, 0.1, 0.055, fur, { ...unseen, squash: 1.5 });
    f.cyl(a * 0.1, 0.66, 0, 0.045, 0.12, fur, { ...unseen, r2: 0.012, sides: 6 });
  });
  f.ball(0, 0.25, 0, 0.19, fur, { squash: 1.3 });
  f.ball(0, 0.25, 0.07, 0.14, CREAM, { ...soft, squash: 1.35 });
  f.ball(0, 0.57, 0.03, 0.15, fur, { squash: 0.92 });
  sides.forEach((a) => f.ball(a * 0.06, 0.53, 0.14, 0.06, CREAM, unseen));
  f.ball(0, 0.565, 0.195, 0.026, INK, unseen);
  eyes(f, 0.62, 0.16, 0.065, 0.024);
  f.box(0, 0.445, 0.17, 0.05, 0.05, 0.02, '#ffffff', unseen);
  // The mayor's sash, and a hat
  f.box(0, 0.25, 0.02, 0.09, 0.44, 0.39, RED, { ...unseen, tilt: [2, 0.62] });
  f.cyl(0, 0.7, 0.02, 0.17, 0.025, INK, unseen);
  f.cyl(0, 0.72, 0.02, 0.11, 0.2, INK);
  f.cyl(0, 0.73, 0.02, 0.114, 0.045, GOLD, unseen);
  // An acorn
  f.ball(0.02, 0.29, 0.23, 0.06, '#c9853c', { ...unseen, squash: 1.15 });
  f.ball(0.02, 0.33, 0.23, 0.066, '#6b4526', { ...unseen, squash: 0.6 });
  // The tail
  [[0.2, -0.24, 0.12], [0.38, -0.31, 0.16], [0.6, -0.3, 0.17], [0.78, -0.22, 0.13]].forEach(([y, z, r]) => f.ball(0, y, z, r, '#d97a3a', soft));
  f.bump(0, 0.1, -0.29, 0.26, 0.72, 0.26);
  f.bump(0, 0, 0.08, 0.36, 0.1, 0.24);
};
const raccoon = (f) => {
  f.cyl(0, 0, 0, 0.23, 0.46, PRINT('canribs', 3, 1), { r2: 0.27 });
  f.cyl(0, 0.44, 0, 0.29, 0.04, STEEL, unseen);
  f.ball(0, 0.62, 0.03, 0.18, '#8b93a1', { squash: 0.88 });
  f.box(0, 0.61, 0.165, 0.27, 0.085, 0.05, INK, unseen);
  sides.forEach((a) => {
    f.ball(a * 0.07, 0.655, 0.18, 0.032, '#ffffff', unseen);
    f.ball(a * 0.07, 0.655, 0.205, 0.018, INK, unseen);
    f.cyl(a * 0.12, 0.73, 0, 0.05, 0.09, '#6b7280', { ...unseen, r2: 0.012, sides: 6 });
    f.ball(a * 0.17, 0.49, 0.2, 0.05, '#6b7280', { ...unseen, squash: 0.7 });
  });
  f.ball(0, 0.56, 0.2, 0.065, '#ffffff', { ...unseen, squash: 0.8 });
  f.ball(0, 0.585, 0.26, 0.025, INK, unseen);
  // The lid's a hat
  f.cyl(0.02, 0.76, 0, 0.26, 0.035, STEEL, { ...unseen, tilt: [2, 0.16] });
  f.box(0.02, 0.79, 0, 0.13, 0.045, 0.03, INK, { ...unseen, tilt: [2, 0.16] });
  f.bump(0, 0.74, 0, 0.44, 0.09, 0.44);
};
const hedgehog = (f) => {
  f.ball(0, 0.24, -0.04, 0.27, '#7a5233', { sides: 14, squash: 0.88 });
  // Its spikes: rows that fan out over its back, and more at the end
  const spike = (x, y, z, tilt, i) => f.cyl(x, 0.24 + y - 0.07, -0.04 + z, 0.045, 0.14, i % 2 ? '#5d3d25' : '#a5754a', { ...unseen, r2: 0.002, sides: 4, tilt });
  [-0.17, -0.07, 0.03, 0.12].forEach((z, row) => {
    const r = Math.sqrt(1 - (z / 0.27) ** 2) * 0.29;
    for (let i = 0; i < 7 - (row % 2); i++) {
      const a = (i - 3 + (row % 2) / 2) * 0.42;
      spike(Math.sin(a) * r, Math.cos(a) * r * 0.88, z, [2, -a], i + row);
    }
  });
  [-0.13, 0, 0.13].forEach((x, row) => [0.95, 1.35, 1.75].forEach((a, i) => {
    const r = Math.sqrt(1 - (x / 0.27) ** 2) * 0.29;
    spike(x, Math.cos(a) * r * 0.88, -Math.sin(a) * r, [0, -a], i + row);
  }));
  f.ball(0, 0.2, 0.19, 0.14, '#ecc99a', { ...soft, squash: 0.95 });
  f.ball(0, 0.2, 0.33, 0.055, '#ecc99a', unseen);
  f.ball(0, 0.215, 0.38, 0.03, INK, unseen);
  eyes(f, 0.27, 0.295, 0.06, 0.022);
  sides.forEach((a) => (f.ball(a * 0.12, 0.04, 0.16, 0.05, '#ecc99a', { ...unseen, squash: 0.7 }), f.ball(a * 0.12, 0.33, 0.17, 0.04, '#ecc99a', unseen)));
  f.ball(0, 0.56, -0.04, 0.1, RED, soft);
  f.cyl(0, 0.63, -0.04, 0.01, 0.07, '#6b4526', { ...unseen, sides: 5 });
  f.box(0.04, 0.67, -0.04, 0.08, 0.012, 0.05, GREEN, { ...unseen, tilt: [2, 0.4] });
  f.bump(0, 0, 0.2, 0.24, 0.32, 0.24);
  f.bump(0, 0.44, -0.04, 0.26, 0.2, 0.24);
};
const skunk = (f) => {
  sides.forEach((a) => {
    f.ball(a * 0.1, 0.05, 0.08, 0.08, INK, { ...unseen, squash: 0.6 });
    f.ball(a * 0.15, 0.29, 0.1, 0.05, INK, { ...unseen, squash: 1.5 });
    f.ball(a * 0.11, 0.66, 0.02, 0.05, INK, unseen);
  });
  f.ball(0, 0.25, 0, 0.19, '#33333d', { squash: 1.2 });
  f.ball(0, 0.24, 0.07, 0.13, '#ffffff', { ...soft, squash: 1.35 });
  f.ball(0, 0.55, 0.03, 0.15, '#33333d', { squash: 0.92 });
  [-1, -0.5, 0, 0.5, 1].forEach((a) => f.box(0, 0.53 + Math.cos(a) * 0.138, 0.03 + Math.sin(a) * 0.15, 0.06, 0.03, 0.085, '#ffffff', { ...unseen, tilt: [0, a] }));
  f.ball(0, 0.52, 0.17, 0.055, '#ffffff', unseen);
  f.ball(0, 0.54, 0.22, 0.026, PINK, unseen);
  eyes(f, 0.6, 0.165, 0.07, 0.024);
  [[0.16, -0.22, 0.11], [0.36, -0.32, 0.15], [0.6, -0.33, 0.18], [0.82, -0.24, 0.16]].forEach(([y, z, r], i) => {
    f.ball(0, y, z, r, '#33333d', soft);
    f.ball(0, y + (i > 2 ? 0.05 : 0.01), z - 0.055, r * 0.8, '#ffffff', soft);
  });
  // A flower, to make up for it
  f.cyl(0.18, 0.28, 0.2, 0.012, 0.26, GREEN, { ...unseen, sides: 5 });
  for (let i = 0; i < 5; i++) f.ball(0.18 + Math.cos(i * 1.257) * 0.05, 0.58 + Math.sin(i * 1.257) * 0.05, 0.2, 0.034, PINK, { ...unseen, sides: 6 });
  f.ball(0.18, 0.58, 0.22, 0.03, YELLOW, unseen);
  f.bump(0, 0.05, -0.3, 0.3, 0.84, 0.28);
  f.bump(0, 0, 0.06, 0.32, 0.1, 0.22);
};
const turkey = (f) => {
  [[-1.15, RED], [-0.77, ORANGE], [-0.38, YELLOW], [0, RED], [0.38, YELLOW], [0.77, ORANGE], [1.15, RED]].forEach(([a, c]) => {
    f.box(Math.sin(a) * 0.29, 0.36 + Math.cos(a) * 0.29 - 0.17, -0.15, 0.15, 0.36, 0.03, c, { ...unseen, tilt: [2, -a] });
    f.box(Math.sin(a) * 0.4, 0.36 + Math.cos(a) * 0.4 - 0.05, -0.145, 0.11, 0.1, 0.035, CREAM, { ...unseen, tilt: [2, -a] });
  });
  f.ball(0, 0.3, 0, 0.21, '#8a4b2a', { sides: 14, squash: 1.02 });
  sides.forEach((a) => {
    f.ball(a * 0.19, 0.3, 0.02, 0.1, '#6b3820', { ...soft, squash: 1.2 });
    f.cyl(a * 0.08, 0, 0.03, 0.02, 0.14, ORANGE, { ...unseen, sides: 5 });
    f.box(a * 0.08, 0, 0.07, 0.09, 0.02, 0.13, ORANGE, unseen);
  });
  f.cyl(0, 0.42, 0.13, 0.06, 0.18, '#8a4b2a', { ...unseen, r2: 0.05 });
  f.ball(0, 0.63, 0.14, 0.09, '#8a4b2a', unseen);
  f.cyl(0, 0.61, 0.25, 0.03, 0.09, YELLOW, { ...unseen, r2: 0.003, sides: 5, tilt: [0, Math.PI / 2] });
  f.ball(0.02, 0.54, 0.235, 0.028, RED, { ...unseen, squash: 1.7 });
  goggles(f, 0.67, 0.21, 0.045, 0.028);
  // Ready for the festival
  f.cyl(0, 0.7, 0.13, 0.1, 0.015, INK, unseen);
  f.cyl(0, 0.71, 0.13, 0.065, 0.1, INK, { ...unseen, r2: 0.055 });
  f.box(0, 0.72, 0.194, 0.04, 0.035, 0.01, GOLD, unseen);
  f.bump(0, 0.02, -0.15, 0.78, 0.76, 0.06);
  f.bump(0, 0, 0.03, 0.26, 0.12, 0.22);
  f.bump(0, 0.5, 0.14, 0.18, 0.31, 0.18);
};

const kidBike = (f) => {
  [-0.3, 0.3].forEach((z) => {
    f.log(0, 0.2, z, 0.2, 0.05, 'x', INK, { solid: false, cap: { tex: 'spokes', color: '#ffffff', fit: true } });
    f.log(0, 0.2, z, 0.04, 0.08, 'x', YELLOW, unseen);
  });
  sides.forEach((a) => f.log(a * 0.14, 0.07, -0.3, 0.07, 0.03, 'x', INK, unseen));
  f.box(0, 0.06, -0.3, 0.26, 0.02, 0.03, STEEL, unseen);
  f.box(0, 0.36, 0.0, 0.05, 0.05, 0.5, TEAL, { ...unseen, tilt: [0, -0.16] });
  f.box(0, 0.23, -0.02, 0.045, 0.045, 0.46, TEAL, { ...unseen, tilt: [0, -0.4] });
  f.box(0, 0.2, -0.21, 0.045, 0.32, 0.045, TEAL, { ...unseen, tilt: [0, -0.18] });
  f.box(0, 0.2, 0.26, 0.045, 0.46, 0.045, TEAL, { ...unseen, tilt: [0, -0.18] });
  f.box(0, 0.51, -0.22, 0.15, 0.06, 0.22, INK, unseen);
  f.log(0, 0.66, 0.2, 0.02, 0.44, 'x', STEEL, unseen);
  sides.forEach((a) => {
    f.log(a * 0.19, 0.66, 0.2, 0.03, 0.1, 'x', RED, unseen);
    [0, 1, 2].forEach((i) => f.box(a * 0.25, 0.53, 0.17 + i * 0.03, 0.012, 0.13, 0.012, [PINK, YELLOW, SKY][i], unseen));
  });
  f.box(0, 0.47, 0.38, 0.26, 0.17, 0.17, '#e9c48a', unseen);
  f.ball(0.02, 0.66, 0.38, 0.07, ORANGE, unseen);
  f.bump(0, 0, 0, 0.3, 0.4, 0.96);
  f.bump(0, 0.4, -0.21, 0.16, 0.17, 0.24);
  f.bump(0, 0.4, 0.31, 0.42, 0.3, 0.3);
};
const streetSign = (f) => {
  f.cyl(0, 0, 0, 0.18, 0.06, STEEL);
  f.cyl(0, 0.06, 0, 0.035, 1.5, STEEL, unseen);
  f.box(0, 1.34, 0.045, 0.62, 0.16, 0.03, GREEN, { sides: { [f.front]: picture('mainstreet'), [f.back]: picture('mainstreet') } });
  f.box(0, 1.14, 0, 0.03, 0.16, 0.56, GREEN, { sides: { 0: picture('nutavenue'), 1: picture('nutavenue'), 4: PINE, 5: PINE } });
  f.ball(0, 1.58, 0, 0.05, YELLOW, unseen);
  f.bump(0, 0.06, 0, 0.2, 1.08, 0.2);
  f.bump(0, 1.5, 0, 0.12, 0.12, 0.12);
};
const coinWhale = (f) => {
  f.box(0, 0, 0, 0.56, 0.2, 0.8, YELLOW, { sides: { [f.front]: picture('coinslot'), 0: PRINT('ridestripes', 2, 1), 1: PRINT('ridestripes', 2, 1) } });
  f.cyl(0, 0.2, 0, 0.07, 0.12, STEEL, unseen);
  f.ball(0, 0.54, 0.06, 0.27, BLUE, { sides: 14, squash: 0.9 });
  f.ball(0, 0.47, 0.1, 0.24, '#dff3ff', { ...soft, squash: 0.85 });
  [[0.5, -0.2, 0.17], [0.56, -0.32, 0.11], [0.65, -0.4, 0.07]].forEach(([y, z, r]) => f.ball(0, y, z, r, BLUE, soft));
  sides.forEach((a) => {
    f.ball(a * 0.1, 0.74, -0.42, 0.09, BLUE, { ...unseen, squash: 0.45 });
    f.ball(a * 0.27, 0.42, 0.08, 0.09, BLUE, { ...unseen, squash: 0.4 });
    f.ball(a * 0.17, 0.6, 0.25, 0.045, '#ffffff', unseen);
    f.ball(a * 0.18, 0.6, 0.285, 0.024, INK, unseen);
  });
  f.box(0, 0.76, -0.02, 0.24, 0.06, 0.24, RED, unseen);
  f.box(0, 0.8, -0.13, 0.22, 0.13, 0.05, RED, unseen);
  f.cyl(0, 0.76, 0.17, 0.02, 0.14, SKY, { ...unseen, sides: 6 });
  sides.forEach((a) => f.ball(a * 0.05, 0.91, 0.17, 0.05, '#dff3ff', unseen));
  f.bump(0, 0.2, 0, 0.36, 0.16, 0.44);
  f.bump(0, 0.36, -0.28, 0.26, 0.4, 0.3);
  f.bump(0, 0.76, 0.0, 0.24, 0.18, 0.36);
};
const paperStack = (f) => {
  f.box(0, 0, 0, 0.56, 0.36, 0.42, PRINT('paperedges', 1, 1), { sides: { 2: picture('frontpage') } });
  f.box(0, 0.001, 0, 0.03, 0.363, 0.425, RED, unseen);
  f.box(0, 0.001, 0, 0.565, 0.363, 0.03, RED, unseen);
};
const pieBoard = (f) => sides.forEach((a) => {
  f.box(0, 0, a * 0.13, 0.5, 0.92, 0.04, WOOD, { solid: true, tilt: [0, -a * 0.15], sides: { [a > 0 ? f.front : f.back]: picture('pieboard') } });
  f.box(a * 0.22, 0.24, 0, 0.02, 0.02, 0.2, STEEL, unseen);
  if (a > 0) f.bump(0, 0, 0, 0.5, 0.88, 0.2);
});

const mums = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.28, { tex: 'basketweave', color: '#ffffff', fit: [3, 1] }, { r2: 0.25 });
  f.ball(0, 0.4, 0, 0.32, PRINT('mumflowers', 3, 2), { squash: 0.72 });
};
const littleMaple = (f) => {
  f.box(0, 0, 0, 0.4, 0.32, 0.4, WOOD);
  f.box(0, 0.3, 0, 0.34, 0.04, 0.34, BROWN, unseen);
  f.cyl(0, 0.32, 0, 0.045, 0.5, '#7a5233', unseen);
  [[0, 0.98, 0, 0.28, 1], [-0.16, 0.86, 0.06, 0.2, 0], [0.16, 0.88, -0.05, 0.2, 2], [0.02, 1.2, 0.0, 0.19, 1]].forEach(([x, y, z, r, c]) => f.ball(x, y, z, r, { tex: 'mapleleaves', color: ['#ffd27a', '#ffffff', '#ffb08a'][c], fit: [2, 1] }, unseen));
  f.bump(0, 0.32, 0, 0.18, 0.38, 0.18);
  f.bump(0, 0.7, 0, 0.56, 0.62, 0.5);
};
const flowerBox = (f) => {
  f.box(0, 0, 0, 0.9, 0.3, 0.3, '#ffffff', { sides: { ...around(PRINT('gardenfence', 1.5, 0.3)), 2: BROWN } });
  [-0.34, -0.17, 0, 0.17, 0.34].forEach((x, i) => {
    f.ball(x, 0.34, i % 2 ? 0.04 : -0.04, 0.13, PINE, { ...soft, squash: 0.8 });
    f.ball(x - 0.02, 0.46, i % 2 ? 0.06 : -0.02, 0.09, [RED, YELLOW, PINK, ORANGE, PURPLE][i], { ...unseen, squash: 0.8 });
    f.ball(x - 0.02, 0.53, i % 2 ? 0.06 : -0.02, 0.035, i % 2 ? BROWN : '#ffe27a', unseen);
  });
  f.bump(0, 0.3, 0, 0.84, 0.22, 0.26);
};
const ketchup = (f) => [[-0.13, RED], [0.13, YELLOW]].forEach(([x, c]) => {
  f.cyl(x, 0, 0, 0.12, 0.42, c, { r2: 0.115 });
  f.cyl(x, 0.42, 0, 0.115, 0.07, c, { ...unseen, r2: 0.05 });
  f.cyl(x, 0.49, 0, 0.05, 0.11, c, { ...unseen, r2: 0.012 });
  sides.forEach((a) => f.ball(x + a * 0.04, 0.3, 0.115, 0.018, INK, unseen));
  f.box(x, 0.2, 0.115, 0.06, 0.016, 0.02, INK, unseen);
  f.bump(x, 0.42, 0, 0.14, 0.18, 0.14);
});

// What can be loose here, and what you can turn into in Prop Hunt. more: how many extra ones a round gets, at least and at most.
// at: where those go: anywhere on the floor, with their back to a wall, or on something.
export const THINGS = {
  'diner': { name: 'diner stool', make: dinerStool, more: [0, 1], at: 'open' },
  'diner-jukebox': { name: 'jukebox', make: jukebox, more: [0, 1], at: 'wall' },
  'diner-burger': { name: 'giant burger', make: burger, more: [0, 1], at: 'top' },
  'diner-shake': { name: 'giant milkshake', make: milkshake, more: [0, 1], at: 'top' },
  'diner-fries': { name: 'giant fries', make: fries, at: 'open' },
  'diner-pancakes': { name: 'stack of pancakes', make: pancakes, more: [0, 1], at: 'top' },
  'diner-ketchup': { name: 'ketchup and mustard', make: ketchup, at: 'top' },
  'toy': { name: 'toy dinosaur', make: dino, more: [0, 1], at: 'open' },
  'toy-top': { name: 'spinning top', make: spinningTop, more: [0, 1], at: 'open' },
  'toy-rings': { name: 'stack of rings', make: ringStack, more: [0, 1], at: 'open' },
  'toy-plane': { name: 'toy airplane', make: toyPlane, at: 'open' },
  'toy-dog': { name: 'wiener dog on wheels', make: pullDog, more: [0, 1], at: 'open' },
  'toy-house': { name: 'dollhouse', make: dollhouse, more: [0, 1], at: 'wall' },
  'movie': { name: 'movie theater seat', make: movieSeat, more: [0, 1], at: 'open' },
  'movie-camera': { name: 'movie camera', make: filmCamera, at: 'open' },
  'movie-reel': { name: 'film reel', make: filmReel, more: [0, 1], at: 'wall' },
  'movie-clapper': { name: 'clapperboard', make: clapper, more: [0, 1], at: 'wall' },
  'movie-glasses': { name: 'giant 3D glasses', make: movieGlasses, more: [0, 1], at: 'open' },
  'movie-alien': { name: 'little alien', make: alien, more: [0, 1], at: 'open' },
  'fire': { name: 'fire hydrant', make: T.hydrant(YELLOW, '#c98a1c', RED), more: [0, 1], at: 'open' },
  'fire-dog': { name: 'firehouse dog', make: dalmatian, more: [0, 1], at: 'open' },
  'fire-hose': { name: 'fire hose', make: hoseReel, more: [0, 1], at: 'wall' },
  'fire-boots': { name: 'firefighter’s boots', make: bootsAndPants, at: 'open' },
  'fire-helmet': { name: 'fire helmet', make: fireHelmet, more: [0, 1], at: 'top' },
  'fire-ladder': { name: 'stepladder', make: stepLadder, at: 'open' },
  'shop': { name: 'car-shaped shopping cart', make: carCart, more: [0, 1], at: 'open' },
  'shop-cans': { name: 'tower of cans', make: canTower, more: [0, 1], at: 'wall' },
  'shop-cereal': { name: 'giant box of cereal', make: cerealBox, more: [0, 1], at: 'wall' },
  'shop-bread': { name: 'loaf of bread', make: breadLoaf, at: 'top' },
  'shop-jam': { name: 'jar of jam', make: jamJar, more: [0, 1], at: 'top' },
  'shop-pineapple': { name: 'surprised pineapple', make: pineapple, more: [0, 1], at: 'open' },
  'barber': { name: 'barber’s chair', make: barberChair, more: [0, 1], at: 'open' },
  'barber-pole': { name: 'barber pole', make: barberPole, more: [0, 1], at: 'open' },
  'barber-comb': { name: 'giant comb', make: giantComb, more: [0, 1], at: 'wall' },
  'barber-scissors': { name: 'giant scissors', make: giantScissors, at: 'wall' },
  'barber-dryer': { name: 'hair dryer', make: hoodDryer, more: [0, 1], at: 'open' },
  'barber-wig': { name: 'purple wig', make: bigWig, more: [0, 1], at: 'open' },
  'mail': { name: 'parcel', make: parcel, more: [0, 1], at: 'open' },
  'mail-letter': { name: 'giant letter', make: giantLetter, more: [0, 1], at: 'wall' },
  'mail-box': { name: 'mailbox on a post', make: houseMail, more: [0, 1], at: 'open' },
  'mail-sack': { name: 'sack of mail', make: mailSack, more: [0, 1], at: 'open' },
  'mail-stamp': { name: 'giant rubber stamp', make: rubberStamp, at: 'open' },
  'mail-snail': { name: 'snail with the mail', make: snailMail, more: [0, 1], at: 'open' },
  'bowl': { name: 'happy bowling pin', make: bowlingPin, more: [0, 1], at: 'open' },
  'bowl-ball': { name: 'bowling ball', make: bowlingBall, more: [0, 1], at: 'open' },
  'bowl-shoes': { name: 'bowling shoes', make: bowlingShoes, more: [0, 1], at: 'open' },
  'bowl-bag': { name: 'bowling bag', make: bowlingBag, more: [0, 1], at: 'open' },
  'bowl-cup': { name: 'bowling trophy', make: pinCup, at: 'top' },
  'wash': { name: 'bucket of suds', make: sudsBucket, more: [0, 1], at: 'open' },
  'wash-sponge': { name: 'giant sponge', make: giantSponge, more: [0, 1], at: 'open' },
  'wash-brush': { name: 'car wash brush', make: washBrush, more: [0, 1], at: 'open' },
  'wash-pump': { name: 'gas pump', make: gasPump, more: [0, 1], at: 'wall' },
  'wash-car': { name: 'pedal car', make: pedalCar, more: [0, 1], at: 'open' },
  'wash-tree': { name: 'giant air freshener', make: freshener, at: 'wall' },
  'yard': { name: 'lawn chair', make: lawnChair, more: [0, 1], at: 'open' },
  'yard-grill': { name: 'grill', make: kettleGrill, more: [0, 1], at: 'open' },
  'yard-mower': { name: 'lawn mower', make: mower, more: [0, 1], at: 'open' },
  'yard-dog': { name: 'dog house', make: dogHouse, more: [0, 1], at: 'open' },
  'yard-bird': { name: 'birdhouse', make: birdHouse, at: 'open' },
  'yard-lemonade': { name: 'lemonade stand', make: lemonade, more: [0, 1], at: 'wall' },
  'fall': { name: 'smiling pumpkin', make: pumpkinFace, more: [0, 1], at: 'open' },
  'fall-acorn': { name: 'giant acorn', make: giantAcorn, more: [0, 1], at: 'open' },
  'fall-leaves': { name: 'pile of leaves', make: leafPile, more: [0, 1], at: 'open' },
  'fall-corn': { name: 'corn stalks', make: cornStalks, more: [0, 1], at: 'open' },
  'fall-scarecrow': { name: 'scarecrow', make: scareCrow, at: 'open' },
  'fall-pie': { name: 'prize pie', make: prizePie, more: [0, 1], at: 'top' },
  'critter': { name: 'mayor of Acorn Hill', make: mayor, more: [0, 1], at: 'open' },
  'critter-raccoon': { name: 'raccoon in a trash can', make: raccoon, more: [0, 1], at: 'open' },
  'critter-hedgehog': { name: 'hedgehog with an apple', make: hedgehog, more: [0, 1], at: 'open' },
  'critter-skunk': { name: 'skunk with a flower', make: skunk, more: [0, 1], at: 'open' },
  'critter-turkey': { name: 'turkey with a hat', make: turkey, more: [0, 1], at: 'open' },
  'street': { name: 'little bicycle', make: kidBike, more: [0, 1], at: 'open' },
  'street-sign': { name: 'street sign', make: streetSign, more: [0, 1], at: 'open' },
  'street-whale': { name: 'coin-operated whale', make: coinWhale, more: [0, 1], at: 'open' },
  'street-papers': { name: 'stack of newspapers', make: paperStack, more: [0, 1], at: 'open' },
  'street-board': { name: 'sign with today’s pie', make: pieBoard, at: 'open' },
  'street-trash': { name: 'trash can', make: T.trashCan(PINE, '#1d4a34'), more: [0, 1], at: 'open' },
  'street-cone': { name: 'traffic cone', make: T.trafficCone, more: [1, 2], at: 'open' },
  'plant': { name: 'potted plant', make: T.plant(ORANGE), more: [0, 1], at: 'wall' },
  'plant-mums': { name: 'basket of flowers', make: mums, more: [0, 1], at: 'open' },
  'plant-maple': { name: 'little maple tree', make: littleMaple, more: [0, 1], at: 'open' },
  'plant-box': { name: 'flower box', make: flowerBox, more: [0, 1], at: 'wall' },
};

export default function town() {
  const b = building(ROOMS, LINKS, { height: H, out: '#a9b7a0' });
  const { box, cyl, ball, log, bump, bumpRound, facing, hang, window, rug, line } = b;
  const { lamppost, flat, stall } = outdoors(b);
  const loose = b.loose(THINGS);

  // Something flat and tall against a wall. tex: its front, n times next to each other
  const cupboard = (x, z, dir, w, tex, { h = 2, d = 0.42, wood = DARK, top = WOOD, n = 1 } = {}) => {
    const f = facing(x, z, dir);
    f.box(0, 0, 0, w, h, d, wood, { sides: { [f.front]: { tex, color: '#ffffff', fit: [n, 1] } } });
    f.box(0, h, 0, w, 0.08, d, top);
  };
  // A long seat against a wall. n: for how many people
  const longSeat = (x, z, dir, w, n, base, seat, back) => {
    const f = facing(x, z, dir);
    f.box(0, 0, 0, w, 0.38, 0.5, base);
    f.box(0, 0.38, 0, w, 0.06, 0.5, seat, { sides: { 2: { ...seat, fit: [n, 1] }, [f.front]: base } });
    f.box(0, 0.44, -0.2, w, 0.24, 0.1, back, { sides: { [f.front]: { ...back, fit: [n, 1] } } });
  };
  const bench = (x, z, dir, w) => {
    const f = facing(x, z, dir);
    f.box(0, 0, 0, w, 0.4, 0.46, DARK, { sides: { [f.front]: PRINT('benchfront', Math.round(w), 1) } });
    f.box(0, 0.4, 0, w + 0.04, 0.05, 0.48, WOOD, { sides: { 2: PRINT('benchslats', 1, 1) } });
  };
  const tube = (x, z, w = 1.4, d = 0.2) => box(x, H - 0.06, z, w, 0.06, d, glow('#fffbe6'), unseen);
  const lampshade = (x, z, y, color, r = 0.24) => {
    cyl(x, y, z, r, 0.2, color, { ...unseen, r2: 0.06, sides: 12 });
    cyl(x, y + 0.02, z, r * 0.6, 0.02, glow('#fff3c4'), { ...unseen, sides: 10 });
    cyl(x, y + 0.2, z, 0.012, H - y - 0.2, INK, { ...unseen, sides: 5 });
  };
  // A maple tree in a corner. dx, dz: the way its branches grow, away from the walls
  const cornerMaple = (x, z, dx, dz) => {
    cyl(x, 0, z, 0.17, 2.1, '#7a5233', { r2: 0.11 });
    [[0.3, 2.62, 0.3, 0.66], [0.92, 2.42, 0.24, 0.44], [0.24, 2.4, 0.92, 0.44], [0.78, 2.36, 0.78, 0.4]].forEach(([a, y, c, r], i) => {
      ball(x + dx * a, y, z + dz * c, r, { tex: 'mapleleaves', color: ['#ffffff', '#ffd27a', '#ffb08a', '#ffffff'][i], fit: [3, 2] }, { ...unseen, squash: 0.78, sides: 11 });
    });
  };

  // ---- the diner
  cupboard(3.3, 0.29, 0, 3.8, 'dinerback', { wood: RED, top: STEEL });
  hang(3.3, 0, 0, 2.3, 3.5, 0.68, 'dinermenu', RED);
  const bar = facing(3.3, 1.76);
  bar.box(0, 0, 0, 3.8, 0.86, 0.5, STEEL, { sides: { [bar.front]: PRINT('counterfront', 4, 1), [bar.back]: picture('counterback'), 0: PRINT('counterfront', 0.5, 1), 1: PRINT('counterfront', 0.5, 1) } });
  bar.box(0, 0.86, 0, 3.92, 0.05, 0.62, '#ffffff', { sides: { 2: PRINT('counterspecks', 6, 1) } });
  bar.cyl(-0.5, 0.91, 0, 0.2, 0.03, '#ffffff', unseen);
  bar.cyl(-0.5, 0.94, 0, 0.15, 0.13, '#f7a8c0', { ...unseen, cap: picture('icingpink') });
  bar.ball(-0.5, 1.1, 0, 0.035, RED, unseen);
  bar.box(0.25, 0.91, 0, 0.2, 0.15, 0.12, STEEL, { ...unseen, sides: { [bar.front]: '#ffffff', [bar.back]: '#ffffff' } });
  bar.cyl(1.72, 0.91, 0.06, 0.09, 0.16, INK, { ...unseen, r2: 0.07 });
  bar.cyl(1.72, 1.07, 0.06, 0.08, 0.03, ORANGE, unseen);
  // Two booths, back to back
  const booth = facing(1.95, 5.37, 2);
  [-1.76, 0, 1.76].forEach((x) => booth.box(x, 0, 0, 0.14, 1.02, 1.1, RED, { sides: { ...around(PRINT('boothback', 2, 1, '#f0564a')), 2: STEEL } }));
  [-1.46, -0.3, 0.3, 1.46].forEach((x) => booth.box(x, 0, 0, 0.46, 0.42, 1.1, RED, { sides: { [booth.front]: PRINT('checkbw', 1, 1), 2: PRINT('boothback', 1, 2, '#f0564a') } }));
  sides.forEach((a) => {
    booth.box(a * 0.88, 0, 0, 0.69, 0.7, 1.1, STEEL, { sides: { [booth.front]: PRINT('checkbw', 1.5, 1.5) } });
    booth.box(a * 0.88, 0.7, 0, 0.69, 0.05, 1.12, STEEL, { sides: { 2: picture('boothtable') } });
  });
  window(1.0, 6, 2, 1.22, 1.3, 1.05, 'mainview', STEEL);
  window(2.9, 6, 2, 1.22, 1.3, 1.05, 'mainview', STEEL);
  hang(0, 3.2, 3, 1.32, 1.8, 1.25, lit('neoneat'), INK);
  hang(6.4, 0, 0, 0.62, 1.5, 1.75, 'pieposter', RED);
  hang(7.5, 4.4, 1, 0.95, 2.0, 1.3, 'dinerphotos', INK);
  [2.0, 3.3, 4.6].forEach((x) => lampshade(x, 1.76, 2.3, TEAL));
  [1.1, 2.8].forEach((x) => lampshade(x, 5.3, 2.4, RED));
  tube(5.9, 3.4);
  tube(2.6, 3.4);
  loose('diner', 2.1, 2.44);
  loose('diner', 3.2, 2.44);
  loose('diner', 4.3, 2.44);
  loose('diner-shake', 2.15, 1.76, 0, 0.91);
  loose('diner-burger', 4.35, 1.76, 0, 0.91);
  loose('diner-jukebox', 0.46, 3.4, 3);
  loose('diner-fries', 6.0, 3.5);
  loose('diner-pancakes', 6.55, 4.9);
  loose('street-trash', 7.04, 0.5, 1);

  // ---- the toy store
  cupboard(9.28, 0.29, 0, 2.9, 'toyshelf', { wood: BLUE, top: YELLOW });
  cupboard(12.2, 0.29, 0, 2.9, 'gameshelf', { wood: BLUE, top: YELLOW });
  hang(10.74, 0, 0, 2.32, 3.7, 0.68, 'toybanner', RED);
  const trains = facing(10.75, 3.0);
  trains.box(0, 0, 0, 2.0, 0.44, 1.2, GREEN, { sides: around(PRINT('toyblocks', 2, 0.5)) });
  trains.box(0, 0.44, 0, 2.08, 0.06, 1.28, WOOD, { sides: { 2: picture('traintable') } });
  // A little train on it, and a little town
  [[-0.42, RED], [-0.17, YELLOW], [0.08, BLUE]].forEach(([x, c], i) => {
    trains.box(x, 0.53, 0.42, 0.2, 0.1, 0.12, c, unseen);
    if (i === 0) trains.cyl(x - 0.05, 0.62, 0.42, 0.03, 0.08, INK, { ...unseen, sides: 7 });
    if (i === 0) trains.box(x + 0.06, 0.62, 0.42, 0.08, 0.08, 0.12, RED, unseen);
  });
  [[-0.35, 0.02, RED], [0.2, -0.12, SKY], [0.5, 0.05, YELLOW]].forEach(([x, z, c]) => {
    trains.box(x, 0.5, z, 0.2, 0.13, 0.16, '#ffffff', unseen);
    trains.roof(x, 0.63, z, 0.24, 0.1, 0.2, 'x', c, unseen);
  });
  [[-0.08, 0.1], [-0.6, -0.2], [0.78, -0.1]].forEach(([x, z]) => trains.cyl(x, 0.5, z, 0.07, 0.2, GREEN, { ...unseen, r2: 0.005, sides: 7 }));
  cupboard(7.79, 4.5, 3, 2.2, 'teddyshelf', { wood: PINK, top: '#ffffff' });
  const till = facing(12.8, 5.6, 2);
  till.box(0, 0, 0, 1.8, 0.7, 0.6, RED, { sides: { [till.front]: PRINT('toyblocks', 2, 1), 1: PRINT('toyblocks', 0.6, 1) } });
  till.box(0, 0.7, 0, 1.84, 0.06, 0.64, YELLOW);
  till.box(-0.5, 0.76, 0, 0.42, 0.28, 0.36, TEAL, { ...unseen, sides: { [till.front]: picture('cashregister') } });
  till.cyl(0.35, 0.76, 0, 0.1, 0.18, SKY, { ...unseen, r2: 0.12 });
  [[-0.03, RED], [0.03, YELLOW], [0.0, GREEN]].forEach(([x, c], i) => till.ball(0.35 + x, 0.98 + i * 0.05, (i - 1) * 0.04, 0.045, c, unseen));
  window(9.15, 6, 2, 1.0, 1.5, 1.15, 'mainview', YELLOW);
  hang(14, 1.75, 1, 0.7, 1.9, 1.7, 'robotposter', BLUE);
  // A toy airplane that's circling under the ceiling
  log(12.6, 2.72, 3.0, 0.1, 0.62, 'x', YELLOW, unseen);
  box(12.5, 2.74, 3.0, 0.2, 0.025, 0.9, RED, unseen);
  box(12.88, 2.76, 3.0, 0.1, 0.02, 0.34, RED, unseen);
  box(12.9, 2.78, 3.0, 0.1, 0.16, 0.02, RED, unseen);
  cyl(12.6, 2.8, 3.0, 0.008, H - 2.8, INK, { ...unseen, sides: 4 });
  [[9.2, 1.7], [12.0, 1.7], [10.9, 4.9]].forEach(([x, z]) => tube(x, z));
  loose('toy', 9.3, 1.75);
  loose('toy-top', 12.5, 1.75);
  loose('toy-rings', 11.2, 2.95, 0, 0.5);
  loose('toy-dog', 9.1, 4.0, 3);
  loose('toy-plane', 12.9, 2.75, 1);
  loose('toy-house', 9.2, 5.54, 2);
  loose('street-whale', 12.6, 4.3, 1);
  loose('plant-mums', 13.54, 0.96, 1);

  // ---- the movie theater
  hang(17.5, 0, 0, 0.72, 4.4, 2.1, lit('moviescreen'), INK);
  sides.forEach((a) => box(17.5 + a * 2.83, 0, 0.17, 1.1, 2.96, 0.18, '#a8222f', { sides: { 4: picture('velvet') } }));
  box(17.5, 2.9, 0.17, 6.8, 0.26, 0.2, '#a8222f', { sides: { 4: PRINT('pelmet', 6, 1) } });
  // Rows of seats, for a full house
  const seats = (z, n, w) => {
    const f = facing(17.6, z, 2);
    f.box(0, 0, 0.0, w, 0.36, 0.5, INK);
    f.box(0, 0.36, 0.02, w, 0.08, 0.5, '#c22f3a', { sides: { 2: PRINT('seatcushions', n, 1) } });
    f.box(0, 0.44, -0.2, w, 0.44, 0.12, '#a8222f', { sides: { [f.front]: PRINT('seatbacks', n, 1), [f.back]: PRINT('seatbehind', n, 1) } });
  };
  seats(2.1, 5, 2.8);
  seats(3.55, 5, 2.8);
  const pop = facing(19.76, 5.57, 2);
  pop.box(0, 0, 0, 2.3, 0.88, 0.64, RED, { sides: { [pop.front]: PRINT('popbar', 2, 1), 0: PRINT('popbar', 0.6, 1), 1: PRINT('popbar', 0.6, 1) } });
  pop.box(0, 0.88, 0, 2.36, 0.05, 0.68, GOLD);
  pop.box(-0.62, 0.93, -0.04, 0.62, 0.62, 0.46, RED, { sides: around(lit('popglass')) });
  pop.box(-0.62, 1.55, -0.04, 0.68, 0.1, 0.5, RED);
  pop.box(0.32, 0.93, -0.04, 0.62, 0.42, 0.36, '#ffffff', { sides: { [pop.front]: picture('cinemataps') } });
  [[0.8, RED], [0.95, SKY], [0.86, YELLOW]].forEach(([x, c], i) => pop.box(x, 0.93 + (i > 1 ? 0.12 : 0), 0.02, 0.13, 0.12, 0.2, c, unseen));
  hang(19.6, 6, 2, 1.9, 2.3, 0.95, lit('snackmenu'), GOLD);
  [[14, 1.0, 3, 'filmduck'], [14, 2.45, 3, 'filmcheese'], [21, 3.6, 1, 'filmpie'], [15.05, 6, 2, 'filmsock']].forEach(([x, z, dir, tex]) => hang(x, z, dir, 0.62, 1.08, 1.6, tex, GOLD));
  // Stars on the ceiling
  const dots = dice(9);
  for (let i = 0; i < 26; i++) box(14.3 + dots() * 6.4, H - 0.02, 0.6 + dots() * 5.1, 0.05, 0.02, 0.05, glow(i % 3 ? '#fff3c4' : '#ffb3d0'), { ...unseen, tilt: [1, dots() * 3] });
  loose('movie', 15.86, 2.1, 2);
  loose('movie', 19.34, 3.55, 2);
  loose('movie-alien', 17.6, 1.05);
  loose('movie-camera', 14.94, 5.06);
  loose('movie-glasses', 15.75, 3.6, 2);
  loose('movie-reel', 20.54, 0.75, 1);
  loose('movie-clapper', 20.54, 4.72, 1);
  loose('street-trash', 18.0, 4.6);

  // ---- the fire station
  const truck = facing(23.9, 1.7);
  truck.box(0, 0.24, -0.5, 1.3, 0.94, 2.2, RED, { sides: { 0: picture('truckside'), 1: picture('truckside'), 2: '#c23a2a' } });
  truck.box(0, 0.24, 1.1, 1.3, 1.22, 1.0, RED, { sides: { 0: picture('truckdoor'), 1: picture('truckdoor'), [truck.front]: picture('truckface') } });
  truck.box(0, 1.18, -0.52, 0.62, 0.1, 2.1, STEEL, { sides: { 2: PRINT('rungs', 1, 7) } });
  truck.box(0, 1.46, 1.05, 0.9, 0.11, 0.24, STEEL, unseen);
  sides.forEach((a) => {
    truck.box(a * 0.27, 1.46, 1.05, 0.3, 0.15, 0.26, glow(a > 0 ? '#ff5a4a' : '#4aa8ff'), unseen);
    [-1.05, 1.02].forEach((z) => (truck.log(a * 0.58, 0.28, z, 0.28, 0.16, 'x', INK, unseen), truck.log(a * 0.585, 0.28, z, 0.15, 0.17, 'x', STEEL, unseen)));
    truck.ball(a * 0.47, 0.56, 1.6, 0.085, glow('#fff2b0'), unseen);
  });
  truck.bump(0, 0, 0, 1.3, 0.24, 3.2);
  cupboard(27.71, 1.75, 1, 2.7, 'coatlockers', { wood: YELLOW, top: RED, n: 3 });
  // The pole they slide down
  cyl(25.8, 0, 4.7, 0.05, H, GOLD, { sides: 10 });
  cyl(25.8, 0, 4.7, 0.55, 0.03, RED, { ...unseen, cap: picture('landingmat') });
  cyl(25.8, H - 0.03, 4.7, 0.5, 0.03, INK, unseen);
  hang(22.0, 0, 0, 0.6, 1.5, 1.7, 'hosewall', RED);
  hang(25.9, 0, 0, 0.62, 1.9, 1.65, 'firedogposter', RED);
  hang(26.6, 6, 2, 0.95, 2.2, 1.45, 'townmap', WOOD);
  hang(21, 4.5, 3, 0.75, 1.9, 1.55, 'catboard', WOOD);
  [[22.2, 2.9], [25.8, 2.9]].forEach(([x, z]) => tube(x, z, 0.24, 1.6));
  loose('fire', 25.05, 2.85);
  loose('fire-dog', 25.05, 1.5, 3);
  loose('fire-hose', 21.46, 0.62, 3);
  loose('fire-ladder', 26.4, 0.46);
  loose('fire-boots', 27.4, 3.75, 1);
  loose('fire-helmet', 22.2, 3.8);
  loose('street-cone', 21.6, 5.4);
  loose('critter-raccoon', 27.4, 5.5, 2);

  // ---- Main Street, where everybody starts
  rug(14, 7.93, 27.8, 1.7, PRINT('townroad', 9, 1), '#c9ced6');
  box(12.2, 0, 7.93, 1.6, 0.03, 1.66, INK, { ...unseen, sides: { 2: picture('crosswalk') } });
  hang(5.3, 6, 0, 2.34, 2.7, 0.76, lit('dinersign'), STEEL);
  hang(2.35, 6, 0, 0.72, 2.7, 1.4, 'dinerwindow', STEEL);
  hang(10.9, 6, 0, 2.34, 2.7, 0.76, 'toysign', YELLOW);
  hang(8.8, 6, 0, 0.66, 2.0, 1.45, 'toywindow', RED);
  hang(12.75, 6, 0, 0.66, 1.7, 1.45, 'toywindowb', RED);
  const front = facing(16.8, 6.28);
  front.box(0, 2.42, 0, 3.3, 0.7, 0.4, GOLD, { sides: { [front.front]: lit('marquee'), 0: lit('marqueeend'), 1: lit('marqueeend') } });
  [[14.9, 'filmpie'], [18.75, 'filmduck'], [20.05, 'filmsock']].forEach(([x, tex]) => hang(x, 6, 0, 0.6, 1.08, 1.6, tex, GOLD));
  hang(23.8, 6, 0, 2.5, 2.9, 0.6, 'firesign', '#ffffff');
  hang(26.6, 6, 0, 0.72, 1.9, 1.45, 'firewindow', '#ffffff');
  hang(23.4, 9.8, 2, 2.5, 2.6, 0.62, lit('washsign'), BLUE);
  hang(26.2, 9.8, 2, 0.7, 2.4, 1.4, 'bubblewindow', '#ffffff');
  hang(20.95, 9.8, 2, 0.6, 1.8, 1.6, 'washprices', YELLOW);
  hang(14.0, 9.8, 2, 0.44, 2.4, 1.2, 'acornday', ORANGE);
  hang(7.2, 9.8, 2, 0.5, 1.3, 1.1, 'lostacorn', WOOD);
  bench(7.0, 6.33, 0, 1.5);
  [[3.1, 6.95], [18.2, 6.95], [25.4, 6.95]].forEach(([x, z]) => lamppost(x, z, { color: PINE }));
  // A banner between two of them, over the street
  [6.95, 9.4].forEach((z) => lamppost(9.45, z, { color: PINE }));
  box(9.45, 2.12, 8.18, 0.04, 0.56, 2.32, ORANGE, { ...unseen, sides: { 0: picture('streetbanner'), 1: picture('streetbanner') } });
  // Cars at the curb: a farmer's truck full of pumpkins, and a van that sells donuts
  const pickup = facing(7.15, 8.4, 3);
  pickup.box(0, 0.18, 0, 1.1, 0.42, 2.5, TEAL, { sides: { 4: picture('pickupside'), 5: picture('pickupside'), [pickup.front]: picture('pickupface'), [pickup.back]: picture('pickupback') } });
  pickup.box(0, 0.6, 0.2, 1.0, 0.48, 0.86, TEAL, { sides: { ...around(picture('carglass')), 2: TEAL } });
  sides.forEach((a) => pickup.box(a * 0.51, 0.6, -0.74, 0.08, 0.2, 1.02, WOOD, unseen));
  pickup.box(0, 0.6, -1.21, 1.1, 0.2, 0.08, WOOD, unseen);
  pickup.bump(0, 0.6, -0.74, 1.1, 0.2, 1.02);
  [[-0.27, -0.45, 0.19], [0.17, -0.5, 0.21], [-0.2, -0.88, 0.22], [0.24, -0.93, 0.18], [0.0, -0.68, 0.17]].forEach(([x, z, r], i) => {
    pickup.ball(x, 0.76 + (i > 3 ? 0.17 : 0), z, r, { tex: 'pumpkinskin', color: '#ffffff', fit: [2, 1] }, { ...unseen, squash: 0.82, sides: 12 });
    pickup.cyl(x, 0.9 + (i > 3 ? 0.17 : 0), z, 0.025, 0.09, '#5f7a35', { ...unseen, sides: 5 });
  });
  pickup.bump(0, 0.8, -0.7, 0.8, 0.16, 0.8);
  const van = facing(20.2, 8.4, 1);
  van.box(0, 0.18, -0.3, 1.14, 1.26, 1.9, PINK, { sides: { 4: picture('donutvan'), 5: picture('donutvan'), [van.back]: picture('vanback'), 2: '#ffc4d4' } });
  van.box(0, 0.18, 0.95, 1.14, 0.86, 0.6, PINK, { sides: { [van.front]: picture('vanface'), 4: picture('vancab'), 5: picture('vancab') } });
  van.cyl(0, 1.44, -0.3, 0.4, 0.2, '#d99a4a', { cap: picture('icingpink') });
  [[pickup, 0.52, 0.82, -0.78, 0.22], [van, 0.54, 0.85, -0.85, 0.22]].forEach(([f, x, z1, z2, r]) => sides.forEach((a) => [z1, z2].forEach((z) => {
    f.log(a * x, r, z, r, 0.12, 'x', INK, unseen);
    f.log(a * x, r, z, r * 0.52, 0.13, 'x', STEEL, unseen);
  })));
  pickup.bump(0, 0, 0, 1.1, 0.18, 2.5);
  van.bump(0, 0, 0, 1.14, 0.18, 2.5);
  // The town's clock
  cyl(21.95, 0, 6.95, 0.13, 0.14, PINE, unseen);
  cyl(21.95, 0, 6.95, 0.055, 2.1, PINE, { sides: 10 });
  box(21.95, 2.1, 6.95, 0.5, 0.5, 0.5, GOLD, { ...unseen, sides: around(lit('townclock')) });
  cyl(21.95, 2.6, 6.95, 0.34, 0.2, PINE, { ...unseen, sides: 4, r2: 0.03 });
  loose('street-sign', 0.5, 9.3);
  loose('fall-corn', 0.6, 6.7);
  loose('street-whale', 0.8, 8.1, 3);
  loose('street-trash', 3.9, 6.5);
  loose('street-board', 2.7, 9.35, 2);
  loose('street-papers', 9.75, 6.46);
  loose('fall', 16.3, 8.1);
  loose('street', 17.4, 7.1, 1);
  loose('mail-box', 19.4, 6.4);
  loose('critter', 22.7, 8.3, 1);
  loose('fall-leaves', 24.6, 8.2);
  loose('critter-turkey', 26.0, 8.4, 1);
  loose('plant-maple', 27.4, 8.8, 2);
  loose('plant-mums', 27.4, 6.46);

  // ---- the backyard
  [1.2, 3.8].forEach((x) => (cyl(x, 0, 12.6, 0.045, 1.78, '#ffffff', { sides: 8 }), box(x, 1.66, 12.6, 0.05, 0.05, 0.4, '#ffffff', unseen)));
  box(2.5, 1.62, 12.6, 2.6, 0.015, 0.015, INK, unseen);
  [[1.87, 'sunsheet'], [3.13, 'quilt']].forEach(([x, tex]) => {
    box(x, 0.12, 12.6, 1.12, 1.5, 0.05, '#ffffff', { sides: { 4: PRINT(tex, 1, 1.35), 5: PRINT(tex, 1, 1.35) } });
    bump(x, 0, 12.6, 1.12, 0.14, 0.05);
    sides.forEach((a) => box(x + a * 0.42, 1.58, 12.6, 0.035, 0.1, 0.075, WOOD, unseen));
  });
  // A trampoline
  cyl(0.72, 0.36, 10.52, 0.62, 0.09, BLUE, { solid: false, sides: 18, cap: picture('trampoline') });
  for (let i = 0; i < 8; i++) cyl(0.72 + Math.cos(i * 0.785) * 0.56, 0, 10.52 + Math.sin(i * 0.785) * 0.56, 0.025, 0.36, STEEL, { ...unseen, sides: 6 });
  bumpRound(0.72, 0, 10.52, 0.62, 0.45);
  const picnic = facing(6.3, 12.0);
  picnic.box(0, 0, 0, 1.4, 0.66, 0.7, WOOD, { sides: around(PRINT('benchfront', 1, 1)) });
  picnic.box(0, 0.66, 0, 1.5, 0.05, 0.74, WOOD, { sides: { 2: picture('picniccloth') } });
  sides.forEach((a) => {
    picnic.box(0, 0, a * 0.5, 1.4, 0.36, 0.26, DARK);
    picnic.box(0, 0.36, a * 0.5, 1.5, 0.05, 0.28, WOOD, { sides: { 2: PRINT('benchslats', 1, 1) } });
  });
  picnic.cyl(-0.35, 0.71, 0.05, 0.1, 0.2, '#ffe989', { ...unseen, r2: 0.12 });
  [[0.0, 0.18], [0.14, -0.15]].forEach(([x, z]) => picnic.cyl(x, 0.71, z, 0.04, 0.1, SKY, { ...unseen, r2: 0.05 }));
  picnic.cyl(0.45, 0.71, 0, 0.18, 0.05, '#ffffff', { ...unseen, cap: { tex: 'plain', color: '#c4552f' } });
  // A bed full of vegetables
  const veg = facing(6.85, 10.14);
  veg.box(0, 0, 0, 2.9, 0.24, 0.5, WOOD, { sides: { 2: PRINT('soil', 3, 0.5) } });
  line(-1.25, 1.25, 7).forEach((x, i) => {
    if (i % 3 === 0) return veg.ball(x, 0.32, 0, 0.14, LIME, { squash: 0.8, sides: 10 }), veg.ball(x, 0.34, 0, 0.1, '#d5ef9a', { ...unseen, sides: 8 });
    if (i % 3 === 1) return veg.ball(x, 0.32, 0.02, 0.15, { tex: 'pumpkinskin', color: '#ffffff', fit: [2, 1] }, { squash: 0.8, sides: 11 }), veg.cyl(x, 0.42, 0.02, 0.02, 0.07, '#5f7a35', { ...unseen, sides: 5 });
    return [-0.1, 0.03, 0.14].forEach((z, k) => (veg.cyl(x + (k - 1) * 0.06, 0.22, z, 0.03, 0.05, ORANGE, { ...unseen, sides: 6 }), veg.cyl(x + (k - 1) * 0.06, 0.26, z, 0.04, 0.14, GREEN, { ...unseen, r2: 0.07, sides: 5 })));
  });
  // A maple with a tire swing
  cornerMaple(8.07, 13.97, -1, -1);
  log(7.35, 0.68, 13.45, 0.27, 0.17, 'z', INK, { cap: picture('tireface') });
  bump(7.35, 0, 13.45, 0.46, 0.44, 0.15);
  box(7.35, 0.92, 13.45, 0.03, 1.5, 0.03, '#d9b65c', unseen);
  hang(2.5, 14.4, 2, 2.0, 1.6, 0.7, 'grocerback', GREEN);
  loose('yard', 2.9, 11.4, 3);
  loose('yard-grill', 5.35, 13.05);
  loose('yard-mower', 2.55, 13.94, 1);
  loose('yard-dog', 0.9, 13.94, 2);
  loose('yard-lemonade', 4.35, 13.94, 2);
  loose('fall-leaves', 1.86, 10.35);
  loose('critter-hedgehog', 7.65, 10.85, 3);

  // ---- the town square
  // The founder of Acorn Hill
  const STONE = '#cfd3da';
  const BRONZE = '#c08a3e';
  cyl(13.9, 0, 12.1, 0.85, 0.3, STONE, { solid: false, sides: 20, cap: picture('monumenttop') });
  bumpRound(13.9, 0, 12.1, 0.85, 0.3, 7);
  cyl(13.9, 0.3, 12.1, 0.56, 0.4, PRINT('monumentplaque', 2, 1), { solid: false, sides: 20, cap: { tex: 'plain', color: '#e6e9ee' } });
  bumpRound(13.9, 0.3, 12.1, 0.56, 0.4, 5);
  const founder = facing(13.9, 12.1, 2, 0.7);
  sides.forEach((a) => (founder.ball(a * 0.15, 0.07, 0.06, 0.13, BRONZE, { ...unseen, squash: 0.6 }), founder.ball(a * 0.2, 0.46, 0.16, 0.075, BRONZE, { ...unseen, squash: 1.5 }), founder.cyl(a * 0.12, 1.02, -0.02, 0.055, 0.15, BRONZE, { ...unseen, r2: 0.012, sides: 7 })));
  founder.ball(0, 0.36, -0.02, 0.25, BRONZE, { squash: 1.3 });
  founder.ball(0, 0.84, 0.02, 0.2, BRONZE, { squash: 0.95 });
  founder.ball(0, 0.82, 0.18, 0.075, BRONZE, unseen);
  founder.ball(0, 0.85, 0.255, 0.03, '#6b4a1c', unseen);
  sides.forEach((a) => founder.ball(a * 0.085, 0.9, 0.18, 0.03, '#6b4a1c', unseen));
  founder.ball(0, 0.4, 0.28, 0.19, '#e0a850', { ...unseen, squash: 1.15 });
  founder.ball(0, 0.52, 0.28, 0.21, PRINT('acorncap', 4, 1), { ...unseen, squash: 0.6 });
  founder.cyl(0, 0.63, 0.28, 0.022, 0.09, '#6b4a1c', { ...unseen, sides: 6 });
  [[0.18, -0.3, 0.15], [0.42, -0.38, 0.2], [0.74, -0.38, 0.22], [1.0, -0.28, 0.17]].forEach(([y, z, r]) => founder.ball(0, y, z, r, '#d39c4c', unseen));
  founder.bump(0, 0, -0.34, 0.32, 1.12, 0.3);
  founder.bump(0, 0, 0.26, 0.34, 0.62, 0.3);
  // Pie and cider
  stall(18.2, 13.66, 2, 1.7, {
    awning: 'redawning',
    sign: 'piesign',
    front: picture('stallpumpkins'),
    back: picture('ciderrack'),
    goods: (f) => {
      [-0.55, -0.1].forEach((x, i) => {
        f.cyl(x, 0.91, 0.16, 0.15, 0.07, STEEL, { ...unseen, r2: 0.2 });
        f.cyl(x, 0.98, 0.16, 0.2, 0.04, '#d99a4a', { ...unseen, cap: picture('pietop') });
        if (i) f.cyl(x, 1.02, 0.16, 0.012, 0.16, WOOD, { ...unseen, sides: 5 });
      });
      f.log(0.5, 1.1, 0.05, 0.18, 0.34, 'x', WOOD, { ...unseen, cap: { tex: 'plain', color: '#e2c08f' } });
      f.box(0.5, 0.91, 0.05, 0.3, 0.06, 0.3, DARK, unseen);
      [0.42, 0.58].forEach((x) => f.log(x, 1.1, 0.05, 0.184, 0.03, 'x', INK, unseen));
      [[0.28, 0.3], [0.5, 0.32], [0.7, 0.29]].forEach(([x, z]) => f.cyl(x, 0.91, z, 0.045, 0.1, ORANGE, { ...unseen, r2: 0.055 }));
    },
  });
  // Straw, with pumpkins on top
  const straw = { tex: 'strawbale', color: '#ffffff', fit: [2, 1] };
  box(9.12, 0, 10.2, 1.06, 0.42, 0.6, '#f0cf6a', { sides: { ...around(straw), 2: straw } });
  box(8.98, 0.42, 10.16, 0.72, 0.36, 0.5, '#f0cf6a', { sides: { ...around(straw), 2: straw } });
  [[8.82, 0.78, 10.16, 0.17], [9.16, 0.78, 10.2, 0.13], [9.5, 0.42, 10.24, 0.13]].forEach(([x, y, z, r]) => {
    ball(x, y + r * 0.7, z, r, { tex: 'pumpkinskin', color: '#ffffff', fit: [2, 1] }, { ...unseen, squash: 0.82, sides: 12 });
    cyl(x, y + r * 1.35, z, 0.02, 0.07, '#5f7a35', { ...unseen, sides: 5 });
  });
  // The biggest pumpkin of the year
  box(18.84, 0, 10.46, 1.16, 0.12, 1.16, WOOD, { sides: { 2: PRINT('benchslats', 1, 2) } });
  ball(18.84, 0.56, 10.46, 0.56, { tex: 'pumpkinskin', color: '#ffffff', fit: [2, 1] }, { solid: false, squash: 0.8, sides: 20 });
  bumpRound(18.84, 0.12, 10.46, 0.58, 0.86, 5);
  cyl(18.84, 0.94, 10.46, 0.07, 0.2, '#5f7a35', { ...unseen, r2: 0.045, tilt: [2, 0.25], sides: 7 });
  log(18.36, 0.72, 10.88, 0.14, 0.03, 'z', BLUE, { ...unseen, cap: picture('ribbonface') });
  cornerMaple(9.0, 13.95, 1, -1);
  flat(14.0, 9.98, 0, 1.9, 1.5, 'welcomesign', { edge: { tex: 'wood', color: '#7a4a2e' } });
  bench(13.6, 14.08, 2, 1.9);
  [12.72, 15.28].forEach((x) => lamppost(x, 10.2, { color: PINE }));
  hang(10.9, 14.4, 2, 2.34, 2.5, 0.72, 'barbersign', NAVY);
  hang(12.72, 14.4, 2, 0.74, 1.15, 1.35, 'barberwindow', NAVY);
  hang(14.45, 14.4, 2, 0.74, 1.5, 1.35, 'postwindow', NAVY);
  hang(16.3, 14.4, 2, 2.34, 2.5, 0.72, 'postsign', NAVY);
  hang(19.5, 13.35, 1, 2.1, 1.3, 0.8, 'washarrow', BLUE);
  cyl(11.92, 0, 14.14, 0.17, 0.22, NAVY);
  cyl(11.92, 0.22, 14.14, 0.13, 1.5, PRINT('polestripes', 1, 3));
  cyl(11.92, 1.72, 14.14, 0.17, 0.12, NAVY, unseen);
  ball(11.92, 1.94, 14.14, 0.13, '#ffffff', unseen);
  loose('fall-acorn', 11.0, 12.6);
  loose('fall', 9.95, 13.0);
  loose('fall-scarecrow', 15.6, 12.1);
  loose('fall-corn', 17.2, 11.6);
  loose('critter', 12.3, 12.4);
  loose('critter-skunk', 16.6, 13.0);
  loose('critter-turkey', 10.5, 11.35);
  loose('plant-maple', 15.4, 13.3);

  // ---- the car wash
  const brush = (x, z) => {
    cyl(x, 0, z, 0.36, 0.08, STEEL, { solid: false, sides: 16 });
    [[0.08, RED], [0.55, SKY], [1.02, RED], [1.49, SKY]].forEach(([y, c]) => cyl(x, y, z, 0.36, 0.47, { tex: 'bristles', color: c, fit: [4, 1] }, { solid: false, sides: 16, cap: { tex: 'plain', color: c } }));
    bumpRound(x, 0, z, 0.38, 1.96, 7);
    cyl(x, 1.96, z, 0.07, H - 1.96, STEEL, { ...unseen, sides: 8 });
  };
  brush(19.99, 13.92);
  brush(23.21, 13.92);
  brush(21.2, 11.05);
  brush(25.3, 11.8);
  // A very clean car
  const beetle = facing(21.6, 13.75, 1);
  beetle.box(0, 0.16, 0, 1.12, 0.46, 2.36, YELLOW, { sides: { 4: picture('soapside'), 5: picture('soapside'), [beetle.front]: picture('soapface'), [beetle.back]: YELLOW } });
  beetle.box(0, 0.62, -0.1, 0.96, 0.42, 1.2, YELLOW, { sides: { ...around(picture('carglass')), 2: YELLOW } });
  beetle.bump(0, 0, 0, 1.12, 0.16, 2.36);
  sides.forEach((a) => [0.74, -0.76].forEach((z) => (beetle.log(a * 0.52, 0.22, z, 0.22, 0.12, 'x', INK, unseen), beetle.log(a * 0.52, 0.22, z, 0.12, 0.13, 'x', '#ffffff', unseen))));
  const foam = dice(21);
  for (let i = 0; i < 20; i++) {
    const up = i % 3 === 0;
    beetle.ball((foam() - 0.5) * (up ? 0.8 : 1.0), up ? 1.04 : 0.62, up ? (foam() - 0.5) * 1.0 - 0.1 : (i % 2 ? 0.62 + foam() * 0.46 : -0.8 - foam() * 0.3), 0.08 + foam() * 0.08, '#f3fbff', { ...unseen, sides: 9 });
  }
  hang(21.6, 14.4, 2, 1.25, 2.3, 1.6, 'washcurtain', BLUE);
  log(21.6, 2.95, 13.75, 0.18, 1.0, 'z', { tex: 'bristles', color: RED, fit: [3, 1] }, unseen);
  cupboard(27.71, 12.2, 1, 2.7, 'soapmachine', { wood: BLUE, top: YELLOW, n: 2 });
  box(26.7, 0, 10.2, 1.7, 0.58, 0.62, TEAL, { sides: { 4: PRINT('towelbin', 1, 1), 1: TEAL } });
  box(26.7, 0.58, 10.2, 1.7, 0.08, 0.62, '#ffffff', { sides: { 2: picture('towelrolls') } });
  rug(23.4, 11.35, 1.7, 2.8, 'washlane', '#ffffff');
  hang(20.95, 9.8, 0, 0.7, 1.9, 1.5, 'washsteps', BLUE);
  hang(26.7, 9.8, 0, 0.9, 1.9, 1.3, 'duckcar', YELLOW);
  hang(27.0, 14.4, 2, 0.8, 1.4, 1.5, 'freshenerboard', GREEN);
  [[21.4, 12.3], [25.0, 12.9]].forEach(([x, z]) => tube(x, z, 1.8, 0.24));
  loose('wash', 24.05, 13.94);
  loose('wash-sponge', 22.5, 12.4);
  loose('wash-brush', 19.96, 10.26);
  loose('wash-pump', 27.54, 13.94, 1);
  loose('wash-car', 23.4, 11.6);
  loose('street-trash', 26.4, 13.0);
  loose('wash-tree', 24.96, 10.26);

  // ---- the grocery store
  const fruit = facing(2.5, 14.77);
  fruit.box(0, 0, 0, 4.8, 0.62, 0.56, WOOD, { sides: { [fruit.front]: PRINT('fruitcrates', 5, 1), 0: PRINT('fruitcrates', 0.6, 1), 1: PRINT('fruitcrates', 0.6, 1) } });
  fruit.box(0, 0.62, 0, 4.84, 0.06, 0.6, DARK, { sides: { 2: picture('fruitbeds') } });
  [[-1.92, RED], [-0.96, ORANGE], [0, '#f3d24a'], [0.96, PURPLE], [1.92, LIME]].forEach(([x, c]) => [[-0.24, -0.08], [0, -0.12], [0.24, -0.08], [-0.12, 0.1], [0.12, 0.1]].forEach(([a, z]) => fruit.ball(x + a, 0.74, z, 0.1, c, { ...unseen, sides: 8 })));
  const aisle = facing(3.2, 17.3, 1);
  aisle.box(0, 0, 0, 2.4, 1.42, 0.5, STEEL, { sides: { [aisle.front]: PRINT('grocershelf', 2, 1), [aisle.back]: PRINT('snackshelf', 2, 1), 4: picture('aisleend'), 5: picture('aisleend') } });
  aisle.box(0, 1.42, 0, 2.4, 0.06, 0.5, GREEN);
  cupboard(1.9, 19.71, 2, 3.6, 'dairyfridge', { wood: '#ffffff', top: SKY, n: 2 });
  cupboard(0.29, 17.2, 3, 2.0, 'cerealshelf', { wood: GREEN, top: '#ffffff' });
  const pay = facing(6.3, 18.75, 1);
  pay.box(0, 0, 0, 1.9, 0.7, 0.6, GREEN, { sides: around(PRINT('checkoutfront', 2, 1)) });
  pay.box(0, 0.7, 0, 1.94, 0.05, 0.64, INK, { sides: { 2: picture('groceryshopping') } });
  pay.box(-0.62, 0.75, 0, 0.42, 0.28, 0.4, RED, { ...unseen, sides: { [pay.front]: picture('cashregister') } });
  pay.cyl(-0.86, 0.75, -0.2, 0.025, 1.0, STEEL, { ...unseen, sides: 6 });
  pay.box(-0.86, 1.72, -0.2, 0.3, 0.3, 0.08, GREEN, { ...unseen, sides: { [pay.front]: lit('laneone'), [pay.back]: lit('laneone') } });
  cupboard(8.21, 15.3, 1, 1.5, 'breadshelf');
  hang(5.0, 20, 2, 0.8, 1.9, 1.35, 'squashposter', GREEN);
  hang(7.4, 20, 2, 0.85, 1.4, 1.3, 'cartsign', GREEN);
  hang(3.2, 14.4, 0, 1.05, 3.0, 0.9, 'fruitbanner', GREEN);
  hang(8.5, 18.95, 1, 0.75, 1.3, 1.5, 'mooposter', GREEN);
  [[1.8, 17.3], [4.8, 17.3], [7.4, 17.3]].forEach(([x, z]) => tube(x, z, 0.2, 1.8));
  loose('shop', 5.35, 16.5, 2);
  loose('shop-cans', 4.3, 19.54, 2);
  loose('shop-cereal', 5.3, 19.54, 2);
  loose('shop-jam', 1.5, 15.4);
  loose('shop-pineapple', 8.04, 18.5, 1);
  loose('shop-bread', 3.8, 17.6, 3);
  loose('fall-pie', 6.3, 18.9, 1, 0.75);
  loose('street-trash', 7.42, 14.96);

  // ---- the barbershop
  const vanity = facing(11.0, 19.66, 2);
  vanity.box(0, 0, 0, 4.82, 0.7, 0.5, NAVY, { sides: { [vanity.front]: PRINT('vanityfront', 6, 1) } });
  vanity.box(0, 0.7, 0, 4.82, 0.06, 0.52, '#ffffff');
  [[-2.1, TEAL], [-1.95, PINK], [-0.75, YELLOW], [0.72, RED], [0.86, LIME], [2.12, PURPLE]].forEach(([x, c]) => (vanity.cyl(x, 0.76, -0.08, 0.05, 0.15, c, { ...unseen, sides: 10 }), vanity.cyl(x, 0.91, -0.08, 0.02, 0.06, '#ffffff', { ...unseen, sides: 6 })));
  [9.5, 11.0, 12.5].forEach((x, i) => hang(x, 20, 2, 1.02, 0.95, 1.4, ['mirrorlion', 'mirrorsheep', 'mirrorpoodle'][i], GOLD));
  longSeat(8.85, 15.35, 3, 1.6, 3, DARK, { tex: 'boothback', color: '#8fc4ff' }, { tex: 'boothback', color: '#8fc4ff' });
  hang(8.5, 15.35, 3, 0.95, 1.4, 1.2, 'mustaches', NAVY);
  cupboard(12.6, 14.69, 0, 1.4, 'tonics', { wood: NAVY, top: '#ffffff' });
  hang(13.5, 18.3, 1, 0.75, 1.6, 1.7, 'haircuts', RED);
  hang(9.35, 14.4, 0, 0.75, 0.95, 1.4, 'combposter', RED);
  hang(8.5, 18.7, 3, 0.75, 1.1, 1.5, 'wigposter', NAVY);
  [[10.0, 17.2], [12.0, 17.2]].forEach(([x, z]) => tube(x, z, 0.24, 1.8));
  loose('barber', 9.5, 18.6, 2);
  loose('barber', 11.0, 18.6, 2);
  loose('barber', 12.5, 18.6, 2);
  loose('barber-pole', 12.4, 17.4);
  loose('barber-wig', 10.4, 17.0);
  loose('barber-dryer', 9.7, 16.1);
  loose('plant', 13.04, 19.0, 1);

  // ---- the post office
  const desk = facing(16.3, 18.1, 2);
  desk.box(0, 0, 0, 3.0, 0.88, 0.56, NAVY, { sides: { ...around(PRINT('postcounter', 0.6, 1)), [desk.front]: PRINT('postcounter', 3, 1) } });
  desk.box(0, 0.88, 0, 3.1, 0.06, 0.64, WOOD);
  // Who works here
  desk.ball(0.5, 1.12, -0.05, 0.17, '#8fa3bf', { squash: 1.1 });
  desk.ball(0.5, 1.38, 0.0, 0.12, '#7288a8', unseen);
  desk.cyl(0.5, 1.36, 0.14, 0.03, 0.1, ORANGE, { ...unseen, r2: 0.004, sides: 6, tilt: [0, Math.PI / 2] });
  sides.forEach((a) => (desk.ball(0.5 + a * 0.06, 1.42, 0.09, 0.028, '#ffffff', unseen), desk.ball(0.5 + a * 0.06, 1.42, 0.112, 0.014, INK, unseen), desk.ball(0.5 + a * 0.16, 1.12, 0.0, 0.08, '#7288a8', { ...unseen, squash: 1.3 })));
  desk.cyl(0.5, 1.46, 0.0, 0.11, 0.08, BLUE, unseen);
  desk.box(0.5, 1.46, 0.1, 0.16, 0.02, 0.1, INK, unseen);
  desk.box(-0.6, 0.94, 0, 0.36, 0.14, 0.3, STEEL, { ...unseen, sides: { [desk.front]: picture('postscale') } });
  desk.box(-0.6, 1.08, 0, 0.42, 0.03, 0.34, '#ffffff', unseen);
  desk.box(-0.58, 1.11, 0, 0.26, 0.17, 0.2, '#d9a86c', unseen);
  desk.cyl(1.2, 0.94, 0.06, 0.07, 0.02, INK, unseen);
  desk.ball(1.2, 0.96, 0.06, 0.06, GOLD, unseen);
  cupboard(16.3, 19.71, 2, 3.6, 'pigeonholes', { wood: WOOD, top: DARK, n: 2 });
  hang(13.5, 18.5, 3, 0.4, 2.3, 1.7, 'poboxes', GOLD);
  cupboard(19.21, 15.65, 1, 2.0, 'parcelshelf');
  hang(14.55, 14.4, 0, 0.85, 1.25, 1.5, 'stampsquirrel', '#ffffff');
  hang(18.05, 14.4, 0, 0.85, 1.25, 1.5, 'stamppie', '#ffffff');
  hang(19.5, 19.2, 1, 0.85, 1.0, 1.4, 'zipposter', NAVY);
  rug(16.3, 16.2, 2.2, 1.3, 'mailrug', GOLD);
  [[15.0, 16.4], [17.6, 16.4], [16.3, 18.9]].forEach(([x, z], i) => tube(x, z, i > 1 ? 1.8 : 0.24, i > 1 ? 0.2 : 1.8));
  loose('mail', 15.0, 16.95, 1);
  loose('mail-sack', 17.3, 16.6);
  loose('mail-snail', 15.9, 16.0, 1);
  loose('mail-letter', 13.96, 14.86, 3);
  loose('mail-stamp', 13.96, 19.55);
  loose('mail-box', 17.9, 14.86);
  loose('plant', 19.04, 19.5, 1);

  // ---- the bowling alley
  box(25.55, 0, 18.05, 4.7, 0.012, 3.68, '#3a3358', unseen);
  [16.85, 18.05, 19.25].forEach((z, i) => {
    box(25.55, 0, z, 4.7, 0.028, 0.98, '#e0a860', { ...unseen, sides: { 2: picture('bowllane') } });
    // The pins
    [[0, 0], [1, -0.5], [1, 0.5], [2, -1], [2, 0], [2, 1]].forEach(([row, c]) => {
      const [x, pz] = [27.22 + row * 0.18, z + c * 0.22];
      cyl(x, 0.028, pz, 0.05, 0.2, '#fffdf8', { ...unseen, r2: 0.03, sides: 9 });
      cyl(x, 0.2, pz, 0.036, 0.025, RED, { ...unseen, sides: 8 });
      ball(x, 0.27, pz, 0.045, '#fffdf8', { ...unseen, sides: 8 });
    });
    bump(27.41, 0, z, 0.46, 0.32, 0.54);
    box(23.3, 2.34, z, 0.07, 0.5, 0.96, INK, { ...unseen, sides: { 1: lit(['scoreone', 'scoretwo', 'scorethree'][i]), 0: '#4a4170' } });
    sides.forEach((a) => cyl(23.3, 2.84, z + a * 0.36, 0.012, H - 2.84, INK, { ...unseen, sides: 5 }));
  });
  hang(28, 18.05, 1, 0.66, 3.6, 1.5, 'bowlmask', PINK);
  const back = facing(22.5, 18.05, 1);
  back.box(0, 0, 0, 1.3, 0.44, 0.56, PURPLE, { sides: around(PRINT('ballreturn', 1, 1)) });
  back.box(0, 0.44, 0, 1.36, 0.06, 0.6, INK);
  [[-0.46, RED], [-0.16, TEAL], [0.14, YELLOW], [0.44, PINK]].forEach(([x, c]) => back.ball(x, 0.61, 0, 0.13, { tex: 'bowlswirl', color: c, fit: [2, 1] }, { ...unseen, sides: 12 }));
  back.bump(0, 0.5, 0, 1.1, 0.2, 0.22);
  longSeat(20.9, 19.66, 2, 2.6, 5, INK, { tex: 'boothback', color: '#ffb0d0' }, { tex: 'boothback', color: '#ffb0d0' });
  hang(20.9, 20, 2, 0.98, 2.2, 1.35, 'bowlposter', PINK);
  cupboard(19.79, 15.6, 3, 2.1, 'shoerack', { wood: INK, top: PINK, n: 2 });
  hang(22.5, 14.4, 0, 1.12, 2.5, 1.3, lit('neonstrike'), INK);
  cupboard(27.12, 14.69, 0, 1.56, 'bowltrophies', { wood: PURPLE, top: GOLD });
  cyl(21.9, 0, 15.7, 0.36, 0.66, TEAL, { r2: 0.38 });
  cyl(21.9, 0.66, 15.7, 0.42, 0.05, '#ffffff', { cap: picture('snacktable') });
  lampshade(21.9, 15.7, 2.35, PINK);
  [[20.9, 18.4], [23.9, 15.4]].forEach(([x, z]) => tube(x, z, 1.4, 0.2));
  loose('bowl', 23.2, 15.2);
  loose('bowl-ball', 24.4, 18.05);
  loose('bowl-shoes', 24.1, 15.7);
  loose('bowl-bag', 20.7, 18.4, 3);
  loose('bowl-cup', 21.9, 15.7, 3, 0.71);
  loose('bowl', 25.9, 16.85, 1);
  loose('bowl-ball', 25.3, 19.25);
  loose('diner-shake', 26.7, 15.6);
  loose('plant-box', 22.75, 19.54, 2);

  scenery(b, b.R);
  return b.map({
    id: 'town',
    where: 'the small town',
    ceiling: '#fff8ec',
    things: THINGS,
    sky: { top: '#69bdf0', low: '#fdf1dc' },
    light: { above: '#ffffff', below: '#ead9c0', soft: 2.2, sun: '#ffe2b0', bright: 1.4 },
    // Everybody starts on the crosswalk of Main Street, and looks at the toy store.
    spawn: { x: 12.0, z: 8.9, yaw: 0 },
    cams: [
      { name: 'Main Street', at: [0.4, 2.9, 7.2], to: [6.0, 0.3, 8.0] },
      { name: 'Main Street 2', at: [27.6, 2.9, 8.6], to: [21.6, 0.3, 7.6] },
      { name: 'Main Street 3', at: [18.4, 2.9, 9.4], to: [13.4, 0.3, 7.4] },
      { name: 'Diner', at: [7.1, 2.9, 5.6], to: [3.2, 0.4, 2.8] },
      { name: 'Toy store', at: [8.2, 2.9, 1.0], to: [11.4, 0.4, 3.9] },
      { name: 'Movie theater', at: [14.5, 2.9, 5.6], to: [17.8, 0.5, 2.4] },
      { name: 'Movie theater 2', at: [20.6, 2.9, 0.7], to: [17.4, 0.4, 3.9] },
      { name: 'Fire station', at: [27.5, 2.9, 5.6], to: [24.2, 0.5, 2.6] },
      { name: 'Fire station 2', at: [21.5, 2.9, 5.6], to: [23.9, 0.5, 2.4] },
      { name: 'Backyard', at: [0.4, 2.9, 10.2], to: [4.4, 0.3, 12.8] },
      { name: 'Town square', at: [8.9, 2.9, 11.6], to: [13.4, 0.4, 12.4] },
      { name: 'Town square 2', at: [19.0, 2.9, 12.0], to: [14.6, 0.4, 12.0] },
      { name: 'Car wash', at: [27.5, 2.9, 10.2], to: [23.0, 0.4, 12.6] },
      { name: 'Grocery store', at: [8.0, 2.9, 19.5], to: [4.0, 0.4, 16.9] },
      { name: 'Barbershop', at: [13.0, 2.9, 15.5], to: [10.6, 0.4, 18.0] },
      { name: 'Post office', at: [19.0, 2.9, 17.0], to: [15.8, 0.4, 17.2] },
      { name: 'Bowling alley', at: [20.2, 2.9, 14.9], to: [24.2, 0.3, 17.8] },
    ],
  });
}

// What's behind the walls: the upstairs of the shops, a church, a water tower, a farm, and hills full of trees in the fall
function scenery({ box, cyl, ball, roof, line }, R) {
  const far = { far: true };
  const top = H + 0.12;
  Object.values(R).forEach((r) => !r.open && box((r.x0 + r.x1) / 2, H + 0.06, (r.z0 + r.z1) / 2, r.x1 - r.x0, 0.06, r.z1 - r.z0, '#cdbfa8', far));
  // A shop's upstairs, where people live. n: how many windows wide
  const upstairs = (id, h, color, edge, n) => {
    const { x0, x1, z0, z1 } = R[id];
    const [x, z, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0 - 0.06, z1 - z0 - 0.06];
    const look = (k) => ({ tex: 'upstairs', color, fit: [k, 1] });
    box(x, top, z, w, h, d, color, { ...far, sides: { 0: look(2), 1: look(2), 2: '#b9a893', 4: look(n), 5: look(n) } });
    box(x, top + h, z, w + 0.36, 0.2, d + 0.36, edge, far);
    return [x, top + h + 0.2, z];
  };
  // A giant milkshake on the diner
  const [dx, dy, dz] = upstairs('diner', 2.3, '#ffd6c9', RED, 3);
  cyl(dx, dy, dz + 1.4, 0.75, 0.2, '#ffffff', { ...far, sides: 14 });
  cyl(dx, dy + 0.2, dz + 1.4, 0.62, 2.0, '#ff9fbe', { ...far, sides: 14, r2: 0.95 });
  ball(dx, dy + 2.25, dz + 1.4, 0.95, '#fffdf5', { ...far, sides: 14, squash: 0.6 });
  ball(dx - 0.1, dy + 2.95, dz + 1.4, 0.28, RED, { ...far, sides: 10 });
  cyl(dx + 0.45, dy + 2.0, dz + 1.3, 0.1, 1.9, TEAL, { ...far, sides: 8, tilt: [2, -0.25] });
  // A giant teddy bear on the toy store
  const [tx, ty, tz] = upstairs('toys', 1.9, '#ffe49a', BLUE, 3);
  ball(tx, ty + 0.75, tz + 1.5, 0.85, '#c98a4e', { ...far, sides: 14 });
  ball(tx, ty + 0.7, tz + 1.95, 0.55, '#f0cf9a', { ...far, sides: 12 });
  ball(tx, ty + 1.95, tz + 1.5, 0.65, '#c98a4e', { ...far, sides: 14 });
  ball(tx, ty + 1.82, tz + 2.05, 0.26, '#f0cf9a', { ...far, sides: 10 });
  ball(tx, ty + 1.92, tz + 2.28, 0.09, INK, { ...far, sides: 8 });
  sides.forEach((a) => {
    ball(tx + a * 0.5, ty + 2.45, tz + 1.5, 0.24, '#c98a4e', { ...far, sides: 9 });
    ball(tx + a * 0.24, ty + 2.08, tz + 2.08, 0.07, INK, { ...far, sides: 7 });
    ball(tx + a * 0.85, ty + 0.95, tz + 1.75, 0.3, '#c98a4e', { ...far, sides: 9 });
    ball(tx + a * 0.55, ty + 0.25, tz + 2.2, 0.36, '#c98a4e', { ...far, sides: 9 });
    ball(tx + a * 0.55, ty + 0.3, tz + 2.5, 0.2, '#f0cf9a', { ...far, sides: 8 });
  });
  // The movie theater's tall sign
  const [mx, my, mz] = upstairs('movies', 2.6, '#c9b3ee', GOLD, 3);
  box(mx, top, mz + 3.2, 1.0, 4.4, 0.5, RED, { ...far, sides: { 4: lit('moviestower'), 5: RED } });
  cyl(mx, top + 4.55, mz + 3.05, 0.62, 0.24, GOLD, { ...far, sides: 5, tilt: [0, Math.PI / 2] });
  box(mx, my, mz, 2.6, 0.9, 3.0, '#a98fd6', far);
  // The fire station's bell tower
  upstairs('fire', 1.7, '#ff9a86', '#ffffff', 3);
  box(25.9, top + 1.9, 3.4, 1.9, 1.5, 1.9, '#e8604c', far);
  sides.forEach((a) => sides.forEach((c) => box(25.9 + a * 0.75, top + 3.4, 3.4 + c * 0.75, 0.2, 1.3, 0.2, '#ffffff', far)));
  cyl(25.9, top + 3.75, 3.4, 0.42, 0.6, GOLD, { ...far, sides: 12, r2: 0.2 });
  cyl(25.9, top + 4.7, 3.4, 1.35, 1.1, '#b8322b', { ...far, sides: 4, r2: 0.03 });
  // On the other side of the square
  upstairs('grocer', 1.8, '#d5efb4', GREEN, 4);
  ball(4.2, top + 2.95, 16.4, 1.1, RED, { ...far, sides: 14, squash: 0.95 });
  cyl(4.2, top + 3.85, 16.4, 0.09, 0.6, BROWN, { ...far, sides: 6 });
  ball(4.65, top + 4.2, 16.4, 0.4, GREEN, { ...far, sides: 8, squash: 0.35 });
  upstairs('barber', 2.4, '#bfe0f6', NAVY, 2);
  cyl(11, top + 2.6, 15.9, 0.55, 0.3, NAVY, { ...far, sides: 14 });
  cyl(11, top + 2.9, 15.9, 0.42, 2.0, PRINT('polestripes', 1, 2), { ...far, sides: 14 });
  ball(11, top + 5.2, 15.9, 0.48, '#ffffff', { ...far, sides: 12 });
  const [px, py, pz] = upstairs('post', 1.9, '#ffe9bf', '#ffffff', 2);
  roof(px, py, pz, 6.2, 1.5, 5.8, 'z', { tex: 'rooftiles', color: '#5f8fd0', fit: [6, 2] }, { ...far, end: '#fff6e0' });
  cyl(px, py + 1.4, pz - 2.2, 0.05, 2.4, '#ffffff', { ...far, sides: 6 });
  box(px + 0.75, py + 2.9, pz - 2.2, 1.5, 0.85, 0.05, BLUE, { ...far, sides: { 4: picture('acornflag'), 5: picture('acornflag') } });
  // A bowling pin that you can see from the highway
  upstairs('bowling', 1.5, '#b9a5ea', PINK, 4);
  [[0, 0.5, 0.95], [1, 0.95, 0.52]].forEach(([k, r, r2]) => cyl(23.6, top + 1.7 + k * 0.9, 16.6, r, k ? 1.5 : 0.9, '#fffdf8', { ...far, sides: 14, r2 }));
  cyl(23.6, top + 4.1, 16.6, 0.52, 0.5, RED, { ...far, sides: 14, r2: 0.42 });
  ball(23.6, top + 5.1, 16.6, 0.66, '#fffdf8', { ...far, sides: 14 });
  // Soap bubbles over the car wash
  box(23.75, top, 12.1, 8.6, 0.3, 4.6, BLUE, far);
  [[21.2, 0.9, 12.6, 0.75], [22.6, 1.5, 11.6, 0.95], [24.4, 0.85, 12.4, 0.65], [25.8, 1.6, 12.0, 0.8], [26.9, 0.8, 11.4, 0.55], [23.6, 2.7, 12.4, 0.5], [21.4, 2.5, 11.8, 0.4]].forEach(([x, y, z, r], i) => ball(x, top + y, z, r, ['#d8f3ff', '#c3ebff', '#eafaff'][i % 3], { ...far, sides: 12 }));

  // Meadows, and the road that Main Street goes on with
  box(14, -0.36, 10, 150, 0.05, 150, '#c3cf6a', far);
  [-31, 59].forEach((x) => box(x, -0.3, 7.9, 60, 0.04, 3.4, '#6b7280', far));
  [-31, 59].forEach((x) => line(x - 27, x + 27, 14).forEach((v) => box(v, -0.27, 7.9, 1.8, 0.02, 0.2, YELLOW, far)));
  const home = (x, z, color, tiles, s = 1) => {
    const look = { tex: 'homefront', color, fit: true };
    box(x, -0.3, z, 5.2 * s, 4.0 * s, 4.8 * s, color, { ...far, sides: around(look) });
    roof(x, 3.7 * s, z, 6.0 * s, 2.5 * s, 5.6 * s, 'z', tiles, { ...far, end: color });
    box(x + 1.4 * s, 4.4 * s, z, 0.6 * s, 2.0 * s, 0.6 * s, '#b9705a', far);
  };
  [[-6.6, 13.4, '#ffe3a3', '#b8574a', 1.05], [-7.2, 20.4, '#cfe6f3', '#5a6fa8', 1.15], [-7.4, 1.0, '#f7c9b8', '#6b5a8e', 1.15], [-14, 27, '#d9ecbf', '#b8574a', 1.3], [35.4, 1.4, '#cfe6f3', '#b8574a', 1.15], [35.0, 14.4, '#ffe3a3', '#5a6fa8', 1.1], [35.6, 21.4, '#f3cfe2', '#6b8e5a', 1.15]].forEach((h) => home(...h));
  [[1.5, 27, '#f7c9b8', '#5a6fa8', 1.25], [10.5, 27.6, '#ffe3a3', '#6b8e5a', 1.3], [19.5, 27, '#d9ecbf', '#b8574a', 1.25], [28.5, 27.6, '#cfe6f3', '#6b5a8e', 1.3]].forEach((h) => home(...h));
  // The church
  box(5, -0.3, -10, 6.4, 5.6, 9, '#fffaf0', { ...far, sides: { 0: PRINT('churchwall', 3, 1), 1: PRINT('churchwall', 3, 1), 4: PRINT('churchwall', 2, 1) } });
  roof(5, 5.3, -10, 7.2, 3.2, 9.6, 'z', { tex: 'rooftiles', color: '#7d8ba3', fit: [8, 3] }, { ...far, end: '#fffaf0' });
  box(5, -0.3, -4.9, 2.6, 9.6, 2.6, '#fffaf0', { ...far, sides: around(PRINT('churchwall', 1, 2)) });
  box(5, 9.3, -4.9, 3.0, 0.24, 3.0, '#e9dcc3', far);
  box(5, 9.54, -4.9, 2.0, 1.7, 2.0, '#fffaf0', { ...far, sides: around(picture('townclock')) });
  cyl(5, 11.24, -4.9, 1.45, 4.6, '#6f86a8', { ...far, sides: 8, r2: 0.04 });
  ball(5, 15.9, -4.9, 0.22, GOLD, { ...far, sides: 8 });
  // The water tower
  sides.forEach((a) => sides.forEach((c) => box(31 + a * 1.7, -0.3, -9 + c * 1.7, 0.32, 9.4, 0.32, '#dfe6ec', { ...far })));
  [3, 6.2].forEach((y) => (sides.forEach((a) => box(31, y, -9 + a * 1.7, 3.6, 0.16, 0.16, '#dfe6ec', far)), sides.forEach((a) => box(31 + a * 1.7, y, -9, 0.16, 0.16, 3.6, '#dfe6ec', far))));
  cyl(31, 9.0, -9, 1.6, 1.0, '#8fd0ee', { ...far, sides: 18, r2: 3.0 });
  cyl(31, 10.0, -9, 3.0, 3.1, PRINT('watertower', 2, 1), { ...far, sides: 18 });
  cyl(31, 13.1, -9, 3.2, 1.7, '#e8604c', { ...far, sides: 18, r2: 0.15 });
  ball(31, 15.0, -9, 0.3, GOLD, { ...far, sides: 8 });
  // The farm, with a silo
  const barn = (x, z) => {
    box(x, -0.3, z, 8, 5, 6.4, '#c9402f', { ...far, sides: { 4: picture('farmbarn'), 5: picture('farmbarn'), 0: picture('farmbarn'), 1: picture('farmbarn') } });
    roof(x, 4.7, z, 9, 3.2, 7.2, 'x', { tex: 'rooftiles', color: '#8a94a6', fit: [6, 2] }, { ...far, end: '#c9402f' });
    cyl(x + 6.4, -0.3, z, 1.5, 8.6, '#e6e9ee', { ...far, sides: 14 });
    ball(x + 6.4, 8.3, z, 1.5, '#8a94a6', { ...far, sides: 14 });
  };
  barn(17, -17);
  // Hills, and trees that turn every color
  [[-28, -36, 24, 9, '#d9893a'], [6, -46, 30, 11, '#c9a43e'], [42, -40, 26, 10, '#cf6b33'], [70, -8, 24, 8, '#d9a03a'], [-46, 4, 24, 8, '#c9a43e'], [66, 34, 26, 9, '#cf6b33'], [-34, 44, 26, 9, '#d9893a'], [16, 62, 32, 10, '#c9a43e']].forEach(([x, z, q, h, c]) => ball(x, -1, z, q, c, { ...far, squash: h / q, sides: 16 }));
  const r = dice(77);
  for (let i = 0; i < 54; i++) {
    const a = (i / 54) * Math.PI * 2 + r() * 0.09;
    const [x, z, s] = [14 + Math.cos(a) * (22 + r() * 7), 10 + Math.sin(a) * (16.5 + r() * 7), 1.3 + r() * 1.1];
    if (Math.abs(z - 7.9) < 3.4 || (Math.abs(x - 5) < 5.4 && z < 0) || (Math.abs(x - 31) < 4.4 && z < 0)) continue;
    cyl(x, -0.3, z, 0.24, s * 1.5, '#7a5233', { ...far, sides: 6 });
    ball(x, s * 1.95, z, s, LEAVES[i % 4], { ...far, sides: 10 });
    if (i % 2) ball(x + s * 0.6, s * 1.6, z + 0.3, s * 0.62, LEAVES[(i + 1) % 4], { ...far, sides: 9 });
  }
  // Somebody's flying over the parade
  const fur = '#d9772f';
  ball(16.5, 14.6, -13, 2.0, fur, { ...far, sides: 16, squash: 1.2 });
  ball(16.5, 14.5, -11.9, 1.4, CREAM, { ...far, sides: 14, squash: 1.25 });
  ball(16.5, 18.0, -12.7, 1.6, fur, { ...far, sides: 16, squash: 0.95 });
  ball(16.5, 17.6, -11.2, 0.62, CREAM, { ...far, sides: 12 });
  ball(16.5, 17.95, -10.6, 0.22, INK, { ...far, sides: 9 });
  sides.forEach((a) => {
    ball(16.5 + a * 0.62, 18.5, -11.35, 0.24, INK, { ...far, sides: 9 });
    cyl(16.5 + a * 0.95, 19.1, -12.7, 0.5, 1.3, fur, { ...far, sides: 9, r2: 0.1 });
    ball(16.5 + a * 2.0, 15.4, -12.1, 0.62, fur, { ...far, sides: 10 });
    ball(16.5 + a * 1.1, 12.3, -11.8, 0.85, fur, { ...far, sides: 10, squash: 0.7 });
  });
  [[13.0, -15.2, 1.2], [14.8, -16.0, 1.7], [17.2, -16.0, 1.9], [19.4, -15.2, 1.4]].forEach(([y, z, q]) => ball(16.5, y, z, q, '#e8904a', { ...far, sides: 12 }));
  [-1.2, 1.2].forEach((a) => box(16.5 + a, 6.0, -12, 0.05, 6.6, 0.05, INK, far));
  // Geese on their way south
  [[0, 0], [-1.3, 0.9], [1.3, 0.9], [-2.6, 1.8], [2.6, 1.8], [-3.9, 2.7], [3.9, 2.7]].forEach(([a, c]) => {
    ball(-9 + a, 17 - c * 0.12, 30 + c, 0.3, '#5a5148', { ...far, sides: 8, squash: 0.7 });
    sides.forEach((s) => box(-9 + a + s * 0.5, 17.05 - c * 0.12, 30 + c, 0.8, 0.05, 0.3, '#6b6158', { ...far, tilt: [2, s * 0.35] }));
  });
  [[-12, 17, -16, 2.5], [26, 21, -24, 2.9], [46, 18, 6, 2.5], [22, 18, 42, 2.8], [-18, 19, 18, 2.4], [4, 20, 44, 2.2]].forEach(([x, y, z, s]) => {
    ball(x, y, z, s, '#ffffff', { ...far, sides: 10, squash: 0.55 });
    ball(x + s, y - 0.3, z + 0.3, s * 0.7, '#ffffff', { ...far, sides: 9, squash: 0.55 });
    ball(x - s, y - 0.3, z, s * 0.65, '#ffffff', { ...far, sides: 9, squash: 0.55 });
  });
}

// ---------------------------------------------------------------- what's drawn on it all

const FUR = '#c4662c';
const RAINBOW = [RED, ORANGE, YELLOW, LIME, TEAL, '#3fa9e0', PURPLE, PINK];
// Points around x, y, turned and s times as big
const put = (pts, x, y, s = 1, turn = 0) => pts.map(([a, b]) => [x + (a * Math.cos(turn) - b * Math.sin(turn)) * s, y + (a * Math.sin(turn) + b * Math.cos(turn)) * s]);

// A maple leaf, about 80 wide
const MAPLE = [[0, -44], [9, -28], [20, -34], [17, -12], [32, -24], [36, -14], [46, -14], [38, 2], [42, 8], [18, 20], [20, 28], [3, 25], [3, 46], [-3, 46], [-3, 25], [-20, 28], [-18, 20], [-42, 8], [-38, 2], [-46, -14], [-36, -14], [-32, -24], [-17, -12], [-20, -34], [-9, -28]];
const maple = (g, c, x, y, s = 1, turn = 0) => poly(g, c, put(MAPLE, x, y, s, turn));
// An acorn, about 80 high
const acorn = (g, x, y, s = 1, turn = 0, nut = '#d08a3c', cap = '#6b4526') => {
  const at = (pts) => put(pts, x, y, s, turn);
  const [[nx, ny], [cx, cy]] = at([[0, 8], [0, -10]]);
  path(g, cap, at([[0, -24], [3, -34], [9, -40]]), 6 * s);
  disc(g, nut, nx, ny, 25 * s, 27 * s, turn);
  poly(g, nut, at([[-14, 26], [0, 42], [14, 26]]));
  poly(g, '#eab268', at([[-14, 2], [-8, 2], [-7, 20], [-11, 16]]));
  disc(g, cap, cx, cy, 31 * s, 13 * s, turn);
  poly(g, cap, at([[-31, -10], [-22, -24], [0, -30], [22, -24], [31, -10]]));
  [[-16, -14], [0, -18], [16, -14], [-8, -7], [8, -7]].forEach((p) => disc(g, '#8f6238', ...at([p])[0], 3.6 * s));
};
const pumpkin = (g, x, y, s = 1, happy = false) => {
  path(g, '#5f7a35', put([[0, -26], [2, -38], [10, -44]], x, y, s), 9 * s);
  [[-26, 22], [26, 22], [-14, 22], [14, 22]].forEach(([a, r], i) => disc(g, i > 1 ? '#f28a2e' : '#dd7420', x + a * s, y, r * s, 30 * s));
  disc(g, '#ffa445', x, y, 15 * s, 31 * s);
  if (!happy) return;
  sides.forEach((a) => poly(g, INK, put([[a * 8, -4], [a * 24, -4], [a * 16, -17]], x, y, s)));
  poly(g, INK, put([[-26, 6], [-14, 10], [-10, 6], [-4, 11], [4, 11], [10, 6], [14, 10], [26, 6], [14, 22], [-14, 22]], x, y, s));
};
// The face of a squirrel, about 90 wide
const squirrelFace = (g, x, y, s = 1, fur = FUR) => {
  sides.forEach((a) => {
    poly(g, fur, put([[a * 10, -30], [a * 31, -56], [a * 41, -14]], x, y, s));
    poly(g, '#f3b88a', put([[a * 20, -30], [a * 30, -44], [a * 35, -20]], x, y, s));
  });
  disc(g, fur, x, y, 42 * s, 38 * s);
  sides.forEach((a) => disc(g, CREAM, x + a * 14 * s, y + 14 * s, 18 * s, 15 * s));
  stare(g, x, y - 9 * s, s, 18, 7.5);
  rounded(g, '#ffffff', x - 7 * s, y + 20 * s, 6.5 * s, 14 * s, 2 * s);
  rounded(g, '#ffffff', x + 0.5 * s, y + 20 * s, 6.5 * s, 14 * s, 2 * s);
  path(g, INK, put([[-14, 17], [-7, 21], [0, 16], [7, 21], [14, 17]], x, y, s), 3.4 * s);
  disc(g, INK, x, y + 7 * s, 7 * s, 5.5 * s);
};
// All of it, about 170 high, with its tail to the right and an acorn in its hands
const squirrel = (g, x, y, s = 1, { fur = FUR, tail = '#e08a4a', flip = 1, nut = true } = {}) => {
  path(g, tail, put([[30, 64], [58, 52], [66, 22], [58, -10], [62, -40], [80, -52]].map(([a, b]) => [a * flip, b]), x, y, s), 42 * s);
  path(g, '#f6b985', put([[48, 40], [56, 18], [50, -10], [56, -36]].map(([a, b]) => [a * flip, b]), x, y, s), 12 * s);
  disc(g, fur, x, y + 40 * s, 36 * s, 42 * s);
  disc(g, CREAM, x, y + 46 * s, 23 * s, 32 * s);
  sides.forEach((a) => disc(g, fur, x + a * 22 * s, y + 82 * s, 19 * s, 9 * s));
  squirrelFace(g, x, y - 22 * s, s * 0.95, fur);
  if (nut) acorn(g, x, y + 46 * s, s * 0.62);
  sides.forEach((a) => path(g, fur, put([[a * 32, 26], [a * 34, 44], [a * 17, 50]], x, y, s), 14 * s));
};
const heart = (g, c, x, y, s = 1) => {
  sides.forEach((a) => disc(g, c, x + a * 10 * s, y - 6 * s, 12 * s));
  poly(g, c, put([[-20.5, 0], [20.5, 0], [0, 25]], x, y, s));
};
// A burger, about 110 wide
const burgerPic = (g, x, y, s = 1) => {
  disc(g, '#e0a050', x, y - 12 * s, 54 * s, 36 * s);
  rounded(g, '#d98f45', x - 52 * s, y + 22 * s, 104 * s, 20 * s, 9 * s);
  path(g, LIME, put([[-50, -6], [-36, 2], [-20, -5], [-4, 3], [12, -5], [28, 3], [42, -5], [52, -1]], x, y, s), 11 * s);
  rounded(g, '#6b3a22', x - 54 * s, y + 4 * s, 108 * s, 17 * s, 8 * s);
  poly(g, YELLOW, put([[-40, 4], [40, 4], [22, 18], [4, 6], [-16, 17]], x, y, s));
  [[-30, -28], [-10, -38], [12, -34], [31, -26], [2, -23], [-18, -20]].forEach(([a, b]) => disc(g, CREAM, x + a * s, y + b * s, 4.2 * s, 2.8 * s, a / 50));
};
// A tall milkshake with cream on top, about 130 high
const shakePic = (g, c, x, y, s = 1) => {
  path(g, TEAL, put([[8, -40], [22, -74]], x, y, s), 7 * s);
  [[-14, -34, 17], [13, -34, 17], [0, -46, 15]].forEach(([a, b, r]) => disc(g, '#ffffff', x + a * s, y + b * s, r * s));
  disc(g, RED, x - 4 * s, y - 62 * s, 8 * s);
  poly(g, c, put([[-29, -28], [29, -28], [17, 40], [-17, 40]], x, y, s));
  poly(g, '#ffffff', put([[-20, -20], [-13, -20], [-10, 32], [-14, 32]], x, y, s));
  fill(g, '#ffffff', x - 5 * s, y + 40 * s, 10 * s, 14 * s);
  rounded(g, '#ffffff', x - 22 * s, y + 52 * s, 44 * s, 9 * s, 4 * s);
};
// A piece of pie from the side, about 110 wide
const pieSlice = (g, x, y, s = 1, filling = '#c9303c') => {
  poly(g, '#d99a4a', put([[-56, 26], [40, 26], [48, 34], [-48, 34]], x, y, s));
  poly(g, filling, put([[-56, 26], [-52, -2], [42, -14], [42, 26]], x, y, s));
  poly(g, '#eab565', put([[-58, 0], [-6, -34], [50, -22], [50, -6]], x, y, s));
  rounded(g, '#d99a4a', x + 36 * s, y - 28 * s, 20 * s, 62 * s, 9 * s);
  [[-30, 12], [-8, 16], [14, 8], [28, 18]].forEach(([a, b]) => disc(g, 'rgba(255,255,255,0.35)', x + a * s, y + b * s, 6 * s));
  path(g, '#c4823a', put([[-24, -10], [0, -22]], x, y, s), 4 * s);
  path(g, '#c4823a', put([[4, -12], [24, -20]], x, y, s), 4 * s);
};
// A pie from above
const pieRound = (g, x, y, r, filling = '#c9303c', crust = '#e0a552') => {
  for (let i = 0; i < 16; i++) disc(g, crust, x + Math.cos(i * 0.3927) * r * 0.9, y + Math.sin(i * 0.3927) * r * 0.9, r * 0.2);
  disc(g, '#c98a3c', x, y, r * 0.86);
  disc(g, filling, x, y, r * 0.78);
  [-0.42, 0, 0.42].forEach((a) => {
    const long = Math.sqrt(0.6 - a * a) * r;
    path(g, crust, [[x + a * r, y - long], [x + a * r, y + long]], r * 0.17);
    path(g, crust, [[x - long, y + a * r], [x + long, y + a * r]], r * 0.17);
  });
};
const rubberDuck = (g, x, y, s = 1, flip = 1) => {
  const at = (pts) => put(pts.map(([a, b]) => [a * flip, b]), x, y, s);
  poly(g, YELLOW, at([[-52, -4], [-30, 6], [20, 0], [44, 8], [36, 34], [-24, 36], [-44, 20]]));
  disc(g, YELLOW, x + 2 * s * flip, y + 18 * s, 42 * s, 22 * s);
  disc(g, YELLOW, x + 20 * s * flip, y - 20 * s, 27 * s);
  disc(g, '#e39d1c', x - 6 * s * flip, y + 16 * s, 20 * s, 11 * s, -0.2 * flip);
  poly(g, ORANGE, at([[42, -24], [66, -18], [64, -8], [40, -10]]));
  disc(g, INK, x + 28 * s * flip, y - 27 * s, 4.6 * s);
  disc(g, '#ffffff', x + 29.5 * s * flip, y - 29 * s, 1.7 * s);
};
// A little car from the side, about 110 wide
const autoPic = (g, c, x, y, s = 1, flip = 1) => {
  const at = (pts) => put(pts.map(([a, b]) => [a * flip, b]), x, y, s);
  poly(g, c, at([[-30, -8], [-18, -32], [16, -32], [30, -8]]));
  poly(g, '#cdeeff', at([[-22, -9], [-13, -26], [-3, -26], [-3, -9]]));
  poly(g, '#cdeeff', at([[2, -9], [2, -26], [13, -26], [22, -9]]));
  rounded(g, c, x - 54 * s, y - 10 * s, 108 * s, 26 * s, 9 * s);
  disc(g, '#fff2b0', x + 48 * s * flip, y - 1 * s, 5 * s);
  sides.forEach((a) => (disc(g, INK, x + a * 30 * s, y + 16 * s, 13 * s), disc(g, STEEL, x + a * 30 * s, y + 16 * s, 6 * s)));
};
// A little house, about 80 wide. y: where it stands
const cottage = (g, wall, tiles, x, y, s = 1) => {
  fill(g, '#b9705a', x + 16 * s, y - 88 * s, 12 * s, 30 * s);
  fill(g, wall, x - 32 * s, y - 50 * s, 64 * s, 50 * s);
  poly(g, tiles, put([[-42, -46], [0, -86], [42, -46]], x, y, s));
  fill(g, '#7a4a2e', x - 9 * s, y - 28 * s, 18 * s, 28 * s);
  sides.forEach((a) => fill(g, '#fff2b0', x + a * 21 * s - 6 * s, y - 38 * s, 12 * s, 13 * s));
};
const roundTree = (g, c, x, y, s = 1, light = null) => {
  fill(g, '#7a5233', x - 5 * s, y - 34 * s, 10 * s, 34 * s);
  [[0, -66, 30], [-22, -50, 21], [22, -50, 21]].forEach(([a, b, r]) => disc(g, c, x + a * s, y + b * s, r * s));
  if (light) [[-10, -76, 7], [12, -62, 6], [-20, -50, 5], [2, -52, 5]].forEach(([a, b, r]) => disc(g, light, x + a * s, y + b * s, r * s));
};
const applePic = (g, c, x, y, s = 1, light = '#ff8f7a') => {
  path(g, '#6b4526', put([[0, -18], [3, -32]], x, y, s), 5 * s);
  leaf(g, GREEN, x + 3 * s, y - 26 * s, 24 * s, 8 * s, -0.4);
  sides.forEach((a) => disc(g, c, x + a * 11 * s, y, 19 * s, 23 * s));
  disc(g, light, x - 15 * s, y - 8 * s, 5 * s, 8 * s, 0.4);
};
const letterPic = (g, x, y, w, h, c = '#ffffff', line = '#c9bfae', seal = null) => {
  fill(g, c, x - w / 2, y - h / 2, w, h);
  path(g, line, [[x - w / 2 + 3, y - h / 2 + 3], [x, y + h * 0.1], [x + w / 2 - 3, y - h / 2 + 3]], Math.max(2.4, h * 0.07));
  if (seal) heart(g, seal, x, y + h * 0.06, h / 90);
};
// A bowling pin, about 120 high
const pinPic = (g, x, y, s = 1, face = false, c = '#fffdf8') => {
  disc(g, c, x, y - 40 * s, 15 * s, 18 * s);
  poly(g, c, put([[-10, -36], [10, -36], [10, -16], [24, 16], [22, 42], [12, 60], [-12, 60], [-22, 42], [-24, 16], [-10, -16]], x, y, s));
  disc(g, c, x, y + 26 * s, 25 * s, 30 * s);
  [-26, -17].forEach((b) => fill(g, RED, x - 10.5 * s, y + b * s, 21 * s, 5 * s));
  if (face) (stare(g, x, y + 12 * s, s, 9, 4.6), smile(g, INK, x, y + 26 * s, 11 * s, 0.7));
};
const bowlBall = (g, c, x, y, r, face = false) => {
  disc(g, c, x, y, r);
  disc(g, 'rgba(255,255,255,0.35)', x - r * 0.42, y - r * 0.46, r * 0.24, r * 0.14, -0.7);
  if (face) (stare(g, x, y - r * 0.1, r / 34, 11, 5), smile(g, INK, x, y + r * 0.22, r * 0.4, 0.7));
  else [[0.1, -0.42], [0.36, -0.28], [0.16, -0.08]].forEach(([a, b]) => disc(g, INK, x + a * r, y + b * r, r * 0.11));
};
const teddyPic = (g, x, y, s = 1, fur = '#c98a4e', light = '#f0cf9a') => {
  sides.forEach((a) => (disc(g, fur, x + a * 24 * s, y - 40 * s, 13 * s), disc(g, light, x + a * 24 * s, y - 40 * s, 7 * s)));
  sides.forEach((a) => (disc(g, fur, x + a * 32 * s, y + 18 * s, 12 * s, 17 * s, a * -0.5), disc(g, fur, x + a * 20 * s, y + 52 * s, 16 * s, 13 * s), disc(g, light, x + a * 20 * s, y + 54 * s, 8 * s, 7 * s)));
  disc(g, fur, x, y + 26 * s, 29 * s, 31 * s);
  disc(g, light, x, y + 29 * s, 18 * s, 20 * s);
  disc(g, fur, x, y - 18 * s, 31 * s, 28 * s);
  disc(g, light, x, y - 9 * s, 14 * s, 11 * s);
  disc(g, INK, x, y - 13 * s, 5.5 * s, 4 * s);
  sides.forEach((a) => disc(g, INK, x + a * 12 * s, y - 23 * s, 3.8 * s));
  path(g, INK, put([[-6, -5], [0, -2], [6, -5]], x, y, s), 2.4 * s);
};
const robotPic = (g, c, x, y, s = 1) => {
  fill(g, STEEL, x - 2 * s, y - 66 * s, 4 * s, 14 * s);
  disc(g, RED, x, y - 68 * s, 6 * s);
  sides.forEach((a) => (fill(g, STEEL, x + (a * 40 - 6) * s, y + 2 * s, 12 * s, 30 * s), disc(g, c, x + a * 40 * s, y + 36 * s, 9 * s), rounded(g, INK, x + (a * 17 - 11) * s, y + 44 * s, 22 * s, 16 * s, 4 * s)));
  rounded(g, c, x - 27 * s, y - 54 * s, 54 * s, 42 * s, 8 * s);
  rounded(g, c, x - 34 * s, y - 8 * s, 68 * s, 54 * s, 8 * s);
  rounded(g, '#ffffff', x - 21 * s, y - 46 * s, 42 * s, 18 * s, 7 * s);
  sides.forEach((a) => disc(g, INK, x + a * 10 * s, y - 37 * s, 5.5 * s));
  [-14, -7, 0, 7, 14].forEach((a) => fill(g, INK, x + (a - 2) * s, y - 23 * s, 4 * s, 6 * s));
  rounded(g, '#ffffff', x - 20 * s, y + 4 * s, 40 * s, 26 * s, 5 * s);
  [[-11, RED], [0, YELLOW], [11, GREEN]].forEach(([a, k]) => disc(g, k, x + a * s, y + 17 * s, 4.4 * s));
};
const rocketPic = (g, x, y, s = 1, c = RED, turn = 0) => {
  const at = (pts) => put(pts, x, y, s, turn);
  poly(g, YELLOW, at([[-11, 40], [11, 40], [0, 70]]));
  poly(g, ORANGE, at([[-6, 40], [6, 40], [0, 56]]));
  sides.forEach((a) => poly(g, c, at([[a * 16, 8], [a * 36, 46], [a * 14, 40]])));
  poly(g, '#ffffff', at([[0, -58], [12, -40], [19, -14], [18, 18], [13, 42], [-13, 42], [-18, 18], [-19, -14], [-12, -40]]));
  poly(g, c, at([[0, -58], [12, -40], [15, -30], [-15, -30], [-12, -40]]));
  const [wx, wy] = at([[0, -8]])[0];
  disc(g, NAVY, wx, wy, 11 * s);
  disc(g, '#8fd8ff', wx, wy, 7.5 * s);
};
const popcornPic = (g, x, y, s = 1) => {
  [[-24, -34, 13], [-8, -42, 15], [12, -40, 14], [26, -31, 12], [-16, -26, 13], [4, -26, 15], [20, -22, 12]].forEach(([a, b, r], i) => (disc(g, '#fff6d8', x + a * s, y + b * s, r * s), disc(g, '#f7c95a', x + (a + 3) * s, y + (b + 3) * s, r * 0.36 * s, r * 0.26 * s, i)));
  [0, 1, 2, 3, 4].forEach((i) => poly(g, i % 2 ? '#ffffff' : RED, put([[-34 + i * 13.6, -20], [-20.4 + i * 13.6, -20], [-15 + i * 10, 44], [-25 + i * 10, 44]], x, y, s)));
};
const bubble = (g, x, y, r, c = '#bfe9fb', edge = '#ffffff') => {
  disc(g, edge, x, y, r);
  disc(g, c, x, y, r * 0.86);
  disc(g, '#ffffff', x - r * 0.38, y - r * 0.4, r * 0.24, r * 0.13, -0.7);
  disc(g, '#ffffff', x + r * 0.42, y + r * 0.44, r * 0.09);
};
// Mustaches. kind: 0 a big one that curls up, 1 a bushy one, 2 a thin one
const mustache = (g, c, x, y, s = 1, kind = 0) => {
  if (kind === 0) sides.forEach((a) => (disc(g, c, x + a * 15 * s, y, 18 * s, 11 * s, a * 0.25), path(g, c, put([[a * 26, 5], [a * 40, 4], [a * 48, -7], [a * 43, -16], [a * 36, -13]], x, y, s), 8 * s)));
  if (kind === 1) sides.forEach((a) => (disc(g, c, x + a * 17 * s, y + 2 * s, 22 * s, 14 * s, a * 0.45), disc(g, c, x + a * 33 * s, y + 13 * s, 12 * s, 9 * s, a * 0.8)));
  if (kind === 2) sides.forEach((a) => path(g, c, put([[a * 3, -2], [a * 18, 0], [a * 34, 8], [a * 48, 6]], x, y, s), 7 * s));
};
// Scissors, open, about 100 high
const snips = (g, c, hole, x, y, s = 1, turn = 0) => {
  sides.forEach((a) => {
    poly(g, STEEL, put([[a * -2, 4], [a * 18, -52], [a * 9, -54], [a * -7, 0]], x, y, s, turn));
    const [cx, cy] = put([[a * -15, 28]], x, y, s, turn)[0];
    path(g, c, put([[a * 1, 2], [a * -9, 16]], x, y, s, turn), 8 * s);
    disc(g, c, cx, cy, 15 * s, 18 * s, turn + a * 0.4);
    disc(g, hole, cx, cy, 8 * s, 11 * s, turn + a * 0.4);
  });
};
const combPic = (g, c, x, y, s = 1, turn = 0) => {
  poly(g, c, put([[-46, -14], [46, -14], [46, 0], [-46, 0]], x, y, s, turn));
  for (let i = 0; i < 10; i++) poly(g, c, put([[-46 + i * 9.6, -2], [-40.4 + i * 9.6, -2], [-40.4 + i * 9.6, 18], [-46 + i * 9.6, 18]], x, y, s, turn));
};

addPatterns({
  // ---- walls and floors
  dinerwall: [H, (g) => {
    fill(g, '#bfe8df');
    const cherries = (x, y) => {
      path(g, GREEN, [[x - 15, y + 12], [x - 4, y - 16], [x + 4, y - 26]], 4.5);
      path(g, GREEN, [[x + 17, y + 8], [x + 8, y - 14], [x + 4, y - 26]], 4.5);
      leaf(g, GREEN, x + 4, y - 26, 30, 9, 0.25);
      [[-16, 16], [18, 12]].forEach(([a, b]) => (disc(g, RED, x + a, y + b, 16), disc(g, '#ff9a8a', x + a - 5, y + b - 6, 4)));
    };
    across(g, () => {
      cherries(44, 52);
      cherries(172, 88);
      [[108, 32], [236, 34], [106, 100], [232, 116]].forEach(([x, y], i) => star(g, i % 2 ? '#ffffff' : TEAL, x, y, i % 2 ? 16 : 20, 4));
    });
    fill(g, '#ffffff', 0, 132, N, 28);
    fill(g, RED, 0, 138, N, 16);
    for (let y = 0; y < 3; y++) for (let x = 0; x < 8; x++) fill(g, (x + y) % 2 ? '#ffffff' : INK, x * 32, 160 + y * 29, 32, 29);
    fill(g, RED, 0, 247, N, 9);
  }],
  dinerfront: [H, (g) => {
    fill(g, CREAM);
    across(g, () => {
      [[64, 60], [192, 60]].forEach(([x, y], i) => {
        for (let k = 0; k < 8; k++) path(g, i ? TEAL : RED, [[x, y], [x + Math.cos(k * 0.785) * (k % 2 ? 26 : 42), y + Math.sin(k * 0.785) * (k % 2 ? 26 : 42)]], 5);
        for (let k = 0; k < 8; k++) disc(g, i ? YELLOW : TEAL, x + Math.cos(k * 0.785) * (k % 2 ? 26 : 42), y + Math.sin(k * 0.785) * (k % 2 ? 26 : 42), k % 2 ? 6 : 9);
        disc(g, i ? TEAL : RED, x, y, 13);
      });
    });
    [[122, RED], [138, '#ffffff'], [148, TEAL], [164, '#ffffff']].forEach(([y, c]) => fill(g, c, 0, y, N, 16));
    for (let x = 0; x < 16; x++) fill(g, x % 2 ? '#e4e9ee' : '#b9c4cf', x * 16, 174, 16, 82);
    fill(g, RED, 0, 244, N, 12);
  }],
  dinerfloor: [2.2, checks('#fff3da', '#2aa5a0', 2, (g, x, y, dark) => {
    if (dark) star(g, '#7fd1c6', x, y, 44, 4);
    else disc(g, RED, x, y, 12);
  })],
  // The toy store: what's in the toy box, over a row of blocks
  toywall: [H, (g) => {
    fill(g, '#ffd968');
    across(g, () => {
      // A kite
      poly(g, RED, [[46, 14], [76, 50], [46, 94], [16, 50]]);
      poly(g, '#ffffff', [[46, 14], [76, 50], [46, 50]]);
      poly(g, '#ffffff', [[46, 50], [46, 94], [16, 50]]);
      path(g, BLUE, [[46, 94], [54, 112], [42, 126], [52, 146]], 4);
      [[54, 112], [42, 128]].forEach(([x, y]) => poly(g, BLUE, [[x - 11, y - 6], [x + 11, y + 6], [x + 11, y - 6], [x - 11, y + 6]]));
      // A beach ball
      disc(g, '#ffffff', 132, 116, 36);
      [0, 2.094, 4.189].forEach((a, i) => poly(g, [RED, BLUE, GREEN][i], [[132, 116], ...Array.from({ length: 7 }, (_, k) => [132 + Math.cos(a + k * 0.174) * 36, 116 + Math.sin(a + k * 0.174) * 36])]));
      disc(g, YELLOW, 132, 116, 8);
      // A sailboat
      poly(g, GREEN, [[176, 80], [248, 80], [234, 106], [190, 106]]);
      fill(g, BROWN, 208, 14, 5, 66);
      poly(g, '#ffffff', [[216, 16], [216, 72], [246, 72]]);
      poly(g, ORANGE, [[205, 28], [205, 72], [180, 72]]);
      star(g, TEAL, 112, 36, 20);
      star(g, PURPLE, 210, 142, 16);
    });
    [[0, RED, 'A'], [64, BLUE, 'B'], [128, GREEN, 'C'], [192, PURPLE, 'D']].forEach(([x, c, l]) => {
      fill(g, c, x, 178, 64, 78);
      fill(g, CREAM, x + 9, 187, 46, 54);
      say(g, l, c, x + 32, 196, 36);
    });
    fill(g, '#ffffff', 0, 172, N, 7);
  }],
  toyfront: [H, (g) => {
    for (let x = 0; x < 8; x++) fill(g, x % 2 ? '#ffffff' : '#ffd257', x * 32, 0, 32, N);
    RAINBOW.slice(0, 8).forEach((c, i) => (disc(g, c, 16 + i * 32, 100, 14), disc(g, '#ffffff', 11 + i * 32, 95, 3.6)));
    fill(g, RED, 0, 176, N, 80);
    for (let i = 0; i < 9; i++) disc(g, RED, i * 32, 176, 16);
    [32, 96, 160, 224].forEach((x, i) => star(g, i % 2 ? '#ffffff' : YELLOW, x, 214, 20));
    fill(g, BLUE, 0, 246, N, 10);
  }],
  toyfloor: [2.6, (g) => {
    // Pieces of a puzzle
    const colors = [['#ff9b85', '#ffe08a'], ['#8fd0ee', '#b5dc8a']];
    colors.forEach((row, y) => row.forEach((c, x) => fill(g, c, x * 128, y * 128, 128, 128)));
    wrap(g, () => {
      [[128, 64, colors[0][0]], [0, 64, colors[0][1]], [128, 192, colors[1][1]], [0, 192, colors[1][0]]].forEach(([x, y, c], i) => (disc(g, c, x + (i > 1 ? -14 : 14), y, 21), fill(g, c, x - 12, y - 12, 24, 24)));
      [[64, 128, colors[0][0]], [64, 0, colors[1][0]], [192, 128, colors[1][1]], [192, 0, colors[0][1]]].forEach(([x, y, c], i) => (disc(g, c, x, y + (i > 1 ? -14 : 14), 21), fill(g, c, x - 12, y - 12, 24, 24)));
    });
  }],
  // The movies: golden fans over red velvet
  moviewall: [H, (g) => {
    fill(g, '#4b2c6b');
    const fan = (x, y) => [[60, '#e3ae34'], [53, '#4b2c6b'], [44, '#b98a2a'], [37, '#4b2c6b'], [27, '#e3ae34'], [20, '#a8222f'], [9, '#ffe08a']].forEach(([r, c]) => disc(g, c, x, y, r));
    [48, 100, 152].forEach((y, row) => (row % 2 ? [0, 128, 256] : [64, 192]).forEach((x) => fan(x, y + 12)));
    fill(g, '#a8222f', 0, 164, N, 92);
    for (let i = 0; i < 8; i++) fill(g, '#8c1a27', i * 32, 176, 14, 80);
    fill(g, GOLD, 0, 164, N, 12);
    for (let i = 0; i < 16; i++) disc(g, '#fff3c4', 8 + i * 16, 170, 4);
    fill(g, GOLD, 0, 248, N, 8);
  }],
  moviefront: [H, (g) => {
    fill(g, '#1f8587');
    for (let i = 0; i < 4; i++) {
      const x = i * 64 + 32;
      [[30, '#f3dfa6'], [22, '#1f8587'], [14, GOLD]].forEach(([r, c]) => (fill(g, c, x - r, 40 + (30 - r), r * 2, 140), disc(g, c, x, 40 + (30 - r), r)));
      star(g, '#fff3c4', x, 24, 11, 4);
    }
    fill(g, '#f3dfa6', 0, 176, N, 10);
    fill(g, '#15686b', 0, 186, N, 70);
    for (let i = -1; i < 9; i++) poly(g, GOLD, [[i * 32, 246], [i * 32 + 16, 196], [i * 32 + 32, 246], [i * 32 + 24, 246], [i * 32 + 16, 216], [i * 32 + 8, 246]]);
    fill(g, '#f3dfa6', 0, 248, N, 8);
  }],
  moviecarpet: [2.8, (g) => {
    fill(g, '#2c2458');
    wrap(g, () => {
      path(g, PINK, [[10, 46], [28, 30], [46, 46], [64, 30], [82, 46]], 9);
      path(g, '#36c5c0', [[176, 214], [194, 198], [212, 214], [230, 198], [248, 214]], 9);
      path(g, YELLOW, [[196, 40], [214, 26], [232, 40], [220, 58], [204, 54]], 8);
      path(g, ORANGE, [[34, 186], [34, 214], [58, 220], [72, 200]], 9);
      [[60, 116, '#36c5c0'], [196, 128, PINK]].forEach(([x, y, c]) => (disc(g, c, x, y, 26), disc(g, '#2c2458', x, y, 18), disc(g, YELLOW, x, y, 9)));
      star(g, YELLOW, 126, 40, 24);
      star(g, PINK, 118, 224, 19);
      poly(g, '#7b5fd0', [[118, 108], [148, 158], [90, 158]]);
      poly(g, '#7b5fd0', [[232, 72], [252, 108], [214, 104]]);
      [[14, 90], [98, 78], [164, 82], [150, 190], [16, 240], [90, 176], [246, 158], [170, 12]].forEach(([x, y], i) => disc(g, [ORANGE, '#ffffff', LIME][i % 3], x, y, 6.5));
    });
  }],
  // The fire station: what a firefighter needs, over red bricks
  firewall: [H, (g) => {
    fill(g, '#fdf1dc');
    const helmet = (x, y) => {
      disc(g, RED, x, y - 8, 28, 26);
      fill(g, '#fdf1dc', x - 40, y + 1, 80, 30);
      rounded(g, '#b8322b', x - 40, y - 5, 80, 12, 6);
      poly(g, YELLOW, [[x - 11, y - 24], [x + 11, y - 24], [x + 9, y - 6], [x, y + 2], [x - 9, y - 6]]);
    };
    across(g, () => {
      helmet(46, 60);
      // A bell
      disc(g, YELLOW, 128, 82, 25);
      poly(g, YELLOW, [[103, 82], [153, 82], [163, 112], [93, 112]]);
      disc(g, '#c98a1c', 128, 118, 8);
      disc(g, '#c98a1c', 128, 54, 6);
      // A ladder
      [194, 226].forEach((x) => fill(g, BLUE, x, 14, 8, 110));
      [26, 48, 70, 92, 112].forEach((y) => fill(g, BLUE, 194, y, 38, 7));
      [[84, 26], [88, 104], [168, 34], [172, 104], [18, 112], [248, 60]].forEach(([x, y]) => (disc(g, '#58b9ec', x, y + 4, 9), poly(g, '#58b9ec', [[x - 8, y + 1], [x, y - 16], [x + 8, y + 1]])));
    });
    fill(g, '#ffffff', 0, 136, N, 14);
    fill(g, INK, 0, 141, N, 4);
    fill(g, '#f0d6bd', 0, 150, N, 106);
    for (let row = 0; row < 4; row++) for (let k = -1; k < 4; k++) fill(g, [RED, '#c43a2b', '#e0533f'][(row * 2 + k + 3) % 3], k * 64 + (row % 2) * 32 + 2.5, 152 + row * 26, 59, 21.5);
  }],
  firefront: [1.7, bricks('#f3dcc6', ['#d9412f', '#c43a2b', '#e0533f'], 4, 4)],
  firefloor: [3, (g) => {
    fill(g, '#c5ccd4');
    [0, 128].forEach((a) => (fill(g, '#aab4bf', 0, a, N, 5), fill(g, '#aab4bf', a, 0, 5, N)));
    for (let y = 0; y < 8; y++) [54, 176].forEach((x) => poly(g, '#8b96a4', [[x, y * 32 + 4], [x + 26, y * 32 + 16], [x + 26, y * 32 + 26], [x, y * 32 + 14]]));
    disc(g, '#8fcfee', 128, 74, 32, 20);
    disc(g, '#8fcfee', 152, 88, 18, 12);
    disc(g, '#d8f1fb', 118, 68, 12, 5);
    star(g, RED, 130, 196, 30);
    star(g, '#ffffff', 130, 196, 17);
  }],
  // Both ends of Main Street: the road goes on into the hills
  townhills: [H, (g) => {
    fill(g, '#9fd9f3');
    fill(g, '#cdeaf3', 0, 84, N, 80);
    across(g, () => {
      cloud(g, 52, 40, 1.2);
      cloud(g, 206, 62, 0.9);
      disc(g, '#e9b04a', 20, 190, 92, 80);
      disc(g, '#d9803a', 214, 196, 104, 84);
      disc(g, '#c9612f', 96, 206, 66, 66);
      fill(g, '#a9bf52', 0, 176, N, 80);
      [[16, 180, 1.05, RED], [58, 172, 0.7, YELLOW], [86, 164, 0.42, ORANGE], [170, 164, 0.42, RED], [200, 174, 0.72, ORANGE], [244, 184, 1.0, YELLOW]].forEach(([x, y, s, c]) => roundTree(g, c, x, y, s));
    });
    poly(g, '#6b7280', [[56, 256], [200, 256], [137, 162], [119, 162]]);
    sides.forEach((a) => poly(g, '#e6dccb', [[128 + a * 72, 256], [128 + a * 86, 256], [128 + a * 11, 162], [128 + a * 9, 162]]));
    [[250, 226, 10, 8], [216, 200, 7, 5.6], [192, 181, 4.8, 3.8], [175, 167, 3, 2.4]].forEach(([y1, y2, a, c]) => poly(g, YELLOW, [[128 - a / 2, y1], [128 + a / 2, y1], [128 + c / 2, y2], [128 - c / 2, y2]]));
  }],
  townwalk: [2.8, (g) => {
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) (fill(g, '#b9ae9c', x * 85.34, y * 85.34, 86, 86), fill(g, ['#e2d8c6', '#d6cab6', '#ebe2d2'][(x * 2 + y) % 3], x * 85.34 + 2, y * 85.34 + 2, 81.4, 81.4));
    wrap(g, () => {
      maple(g, '#e8582a', 40, 46, 0.72, 0.4);
      maple(g, YELLOW, 204, 122, 0.8, 2.2);
      maple(g, ORANGE, 96, 206, 0.66, -0.7);
      // Somebody had chalk
      path(g, '#ffffff', [[128, 14], [140, 46], [112, 26], [146, 26], [116, 46], [128, 14]], 4);
      path(g, '#7fc6ea', [[196, 206], [212, 196], [226, 206], [222, 224], [206, 226], [200, 214], [212, 210]], 5);
    });
  }],
  // The fence around the yard, and who's behind it
  gardenfence: [H, (g) => {
    fill(g, '#aee0f5');
    across(g, () => {
      cloud(g, 150, 24, 0.9);
      roundTree(g, ORANGE, 14, 116, 1.0);
      cottage(g, '#ffe3a3', RED, 74, 116, 1.0);
      roundTree(g, RED, 134, 116, 0.86);
      cottage(g, '#cfe6f3', '#5a6fa8', 190, 116, 0.94);
    });
    fill(g, '#5f8a3f', 0, 116, N, 140);
    [140, 214].forEach((y) => fill(g, '#d5dce4', 0, y, N, 14));
    for (let i = 0; i < 8; i++) poly(g, '#ffffff', [[i * 32 + 3, 256], [i * 32 + 3, 118], [i * 32 + 16, 104], [i * 32 + 29, 118], [i * 32 + 29, 256]]);
    across(g, () => [[48, 172, 1], [176, 190, 0.86]].forEach(([x, y, s]) => {
      // Sunflowers
      fill(g, GREEN, x - 3.5, y, 7, 256 - y);
      leaf(g, GREEN, x, y + 52, 34, 10, -0.6);
      leaf(g, GREEN, x, y + 60, 34, 10, Math.PI + 0.6);
      for (let k = 0; k < 12; k++) leaf(g, YELLOW, x, y, 32 * s, 7 * s, k * 0.5236);
      disc(g, '#7a4a2e', x, y, 14 * s);
      disc(g, '#5d3620', x, y, 8 * s);
    }));
  }],
  fallgrass: [3, (g) => {
    fill(g, '#93bf52');
    const r = dice(31);
    wrap(g, () => {
      [[40, 60], [190, 30], [110, 150], [230, 170], [30, 220], [150, 236]].forEach(([x, y]) => disc(g, '#a6cf62', x, y, 34, 22));
    });
    for (let i = 0; i < 26; i++) {
      const [x, y] = [r() * N, r() * N];
      wrap(g, () => [-6, 0, 6].forEach((a) => poly(g, '#76a23c', [[x + a - 3, y], [x + a * 1.9, y - 15], [x + a + 3, y]])));
    }
    wrap(g, () => {
      maple(g, RED, 58, 70, 0.66, 0.5);
      maple(g, ORANGE, 188, 58, 0.74, -0.6);
      maple(g, YELLOW, 122, 178, 0.7, 2.4);
      maple(g, '#c9462c', 226, 206, 0.56, 1.4);
      maple(g, YELLOW, 28, 176, 0.5, -1.8);
    });
  }],
  mumhedge: [H, (g) => {
    fill(g, '#4d8a3f');
    const r = dice(12);
    for (let i = 0; i < 46; i++) {
      const [x, y, c] = [r() * N, r() * N, i % 2 ? '#5f9e4a' : '#3f7836'];
      wrap(g, () => disc(g, c, x, y, 20, 14));
    }
    across(g, () => [[36, 136, ORANGE], [104, 168, YELLOW], [172, 130, '#c9462c'], [232, 176, PURPLE], [40, 214, PINK], [142, 226, ORANGE], [208, 232, YELLOW]].forEach(([x, y, c]) => {
      for (let k = 0; k < 9; k++) disc(g, c, x + Math.cos(k * 0.698) * 15, y + Math.sin(k * 0.698) * 15, 8.6);
      disc(g, c, x, y, 15);
      disc(g, 'rgba(255,255,255,0.45)', x, y, 9);
      disc(g, c, x, y, 5);
    }));
  }],
  leafpath: [2.6, (g) => {
    fill(g, '#b7a58c');
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const c = ['#dcc9a8', '#d0ba96', '#e6d6ba'][(x * 2 + y * 3) % 3];
      if ((x + y) % 2) [0, 32].forEach((a) => fill(g, c, x * 64 + 2, y * 64 + a + 2, 60, 28));
      else [0, 32].forEach((a) => fill(g, c, x * 64 + a + 2, y * 64 + 2, 28, 60));
    }
    wrap(g, () => {
      maple(g, ORANGE, 66, 54, 0.72, 0.3);
      maple(g, RED, 196, 100, 0.8, 1.9);
      maple(g, YELLOW, 92, 196, 0.76, -0.8);
      acorn(g, 214, 214, 0.5, 1.1);
    });
  }],
  // The car wash: ducks on the waves
  washwall: [H, (g) => {
    fill(g, '#a5e3f4');
    across(g, () => {
      [[36, 40, 30], [112, 74, 20], [206, 48, 36], [156, 24, 13], [78, 110, 14], [250, 108, 15]].forEach(([x, y, r]) => bubble(g, x, y, r, '#c9f1fb'));
      rubberDuck(g, 148, 134, 0.82);
    });
    const wave = (c, y, h, move) => {
      fill(g, c, 0, y, N, 256 - y);
      across(g, () => [0, 64, 128, 192].forEach((x) => disc(g, c, x + move, y + 3, 26, h)));
    };
    wave('#4fb3e6', 170, 16, 10);
    wave('#2f86cf', 200, 14, 40);
    wave('#24639f', 230, 11, 8);
  }],
  washfront: [H, (g) => {
    fill(g, '#ffffff');
    for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) if ((x + y) % 2) fill(g, '#d3effa', x * 42.67, y * 32, 42.67, 32);
    across(g, () => [[60, 60, 34], [190, 86, 27], [126, 30, 16], [236, 34, 15]].forEach(([x, y, r]) => bubble(g, x, y, r, '#8ed8f2', '#4fb3e6')));
    fill(g, YELLOW, 0, 148, N, 20);
    fill(g, BLUE, 0, 168, N, 88);
    across(g, () => [0, 64, 128, 192].forEach((x) => disc(g, '#4fb3e6', x + 32, 214, 30, 16)));
    across(g, () => [0, 64, 128, 192].forEach((x) => disc(g, BLUE, x + 32, 222, 30, 16)));
  }],
  washfloor: [2.6, (g) => {
    fill(g, '#6f98b8');
    for (let i = 0; i < 4; i++) (fill(g, '#5d86a6', 0, i * 64, N, 5), fill(g, '#5d86a6', i * 64, 0, 5, N));
    wrap(g, () => {
      [[66, 60, 40, 24], [98, 74, 24, 15], [200, 180, 44, 26], [170, 196, 22, 14]].forEach(([x, y, a, c]) => disc(g, '#a9dcf0', x, y, a, c));
      [[54, 54, 15, 6], [190, 172, 17, 7]].forEach(([x, y, a, c]) => disc(g, '#eafaff', x, y, a, c));
      [[176, 46, 15], [198, 58, 9], [48, 196, 13], [70, 206, 18], [60, 178, 8]].forEach(([x, y, r]) => bubble(g, x, y, r, '#dff5fd'));
    });
  }],
  // The grocery store
  grocerwall: [H, (g) => {
    fill(g, '#fff4d4');
    across(g, () => {
      applePic(g, RED, 40, 58, 1.35);
      // A pear, a carrot and an eggplant
      disc(g, LIME, 112, 96, 25, 27);
      disc(g, LIME, 112, 66, 15, 20);
      path(g, BROWN, [[112, 48], [116, 36]], 5);
      disc(g, '#dcf2a0', 102, 88, 5, 10);
      poly(g, ORANGE, [[156, 36], [184, 28], [196, 96], [190, 104]]);
      [[170, 30, -1.9], [170, 30, -1.4], [170, 30, -2.4]].forEach(([x, y, a]) => leaf(g, GREEN, x, y, 28, 8, a));
      [[168, 54], [178, 74]].forEach(([x, y]) => path(g, '#c96a1c', [[x, y], [x + 12, y - 3]], 4));
      disc(g, PURPLE, 230, 82, 21, 33, 0.25);
      disc(g, '#a77fd6', 222, 72, 5, 14, 0.25);
      poly(g, GREEN, [[222, 54], [238, 40], [252, 56], [242, 60], [236, 54], [230, 62]]);
    });
    fill(g, GREEN, 0, 144, N, 14);
    for (let i = 0; i < 8; i++) fill(g, i % 2 ? '#ffffff' : '#a9d47c', i * 32, 158, 32, 90);
    fill(g, GREEN, 0, 247, N, 9);
  }],
  grocerfront: [H, (g) => {
    for (let i = 0; i < 8; i++) (fill(g, i % 2 ? '#a5d17c' : '#94c46b', 0, i * 32, N, 32), fill(g, '#79a955', 0, i * 32 + 28, N, 4));
    across(g, () => [[52, 66, 0], [180, 98, 1], [116, 178, 2], [236, 206, 0]].forEach(([x, y, k]) => {
      if (k === 0) return applePic(g, RED, x, y, 1.2);
      for (let i = 0; i < 9; i++) leaf(g, '#ffffff', x, y, 32, 8, i * 0.698);
      disc(g, YELLOW, x, y, 11);
    }));
  }],
  grocerfloor: [2, checks('#fbf7ea', '#cfe5b0', 2, (g, x, y, dark) => {
    if (dark) (leaf(g, '#8fc05e', x - 24, y + 12, 52, 14, -0.45), path(g, '#cfe5b0', [[x - 20, y + 10], [x + 18, y - 8]], 3));
    else sides.forEach((a) => sides.forEach((c) => disc(g, '#e4dfc8', x + a * 44, y + c * 44, 7)));
  })],
  // The barbershop
  barberwall: [H, (g) => {
    fill(g, '#dcedf9');
    across(g, () => {
      mustache(g, '#6b3f22', 58, 46, 1.05, 0);
      snips(g, RED, '#dcedf9', 176, 64, 0.95, 0.35);
      combPic(g, TEAL, 74, 108, 0.86, -0.18);
      mustache(g, INK, 218, 118, 0.7, 1);
      star(g, '#ffffff', 124, 36, 13, 4);
      star(g, '#ffffff', 240, 40, 13, 4);
      star(g, '#ffffff', 142, 118, 11, 4);
    });
    fill(g, '#ffffff', 0, 146, N, 34);
    for (let i = -2; i < 9; i++) poly(g, i % 2 ? BLUE : RED, [[i * 32 + 6, 180], [i * 32 + 24, 180], [i * 32 + 58, 146], [i * 32 + 40, 146]]);
    fill(g, NAVY, 0, 180, N, 76);
    for (let i = 0; i < 4; i++) (rounded(g, '#35508a', i * 64 + 8, 190, 48, 50, 8), disc(g, '#dcedf9', i * 64 + 32, 215, 6));
    fill(g, GOLD, 0, 180, N, 5);
  }],
  barberfront: [1.7, bricks('#dbe7f3', ['#3d649f', '#30548c', '#4a74b0'], 9, 4)],
  barberfloor: [1.8, (g) => {
    fill(g, '#ffffff');
    wrap(g, () => [[64, 64], [192, 192]].forEach(([x, y]) => poly(g, '#2f4676', [[x, y - 62], [x + 62, y], [x, y + 62], [x - 62, y]])));
    wrap(g, () => [[192, 64], [64, 192]].forEach(([x, y]) => (poly(g, '#8fb7de', [[x, y - 62], [x + 62, y], [x, y + 62], [x - 62, y]]), poly(g, '#ffffff', [[x, y - 34], [x + 34, y], [x, y + 34], [x - 34, y]]))));
    wrap(g, () => [[0, 0], [128, 0], [0, 128], [128, 128]].forEach(([x, y]) => poly(g, RED, [[x, y - 15], [x + 15, y], [x, y + 15], [x - 15, y]])));
  }],
  // The post office: letters that can fly
  postwall: [H, (g) => {
    fill(g, '#fdeec6');
    const flying = (x, y, s, seal) => {
      sides.forEach((a) => [[0, 46], [9, 38], [18, 28]].forEach(([d, l]) => leaf(g, '#8fc4ea', x + a * 26 * s, y + (d - 8) * s, l * s, 8 * s, a > 0 ? -0.45 : Math.PI + 0.45)));
      letterPic(g, x, y, 62 * s, 42 * s, '#ffffff', '#b9ae9c', seal);
    };
    across(g, () => {
      flying(66, 50, 0.98, RED);
      flying(194, 92, 0.98, BLUE);
      [[176, 26, ORANGE], [40, 112, TEAL]].forEach(([x, y, c]) => {
        // A stamp
        for (let k = 0; k < 6; k++) (disc(g, '#ffffff', x - 25 + k * 10, y - 19, 4.6), disc(g, '#ffffff', x - 25 + k * 10, y + 19, 4.6));
        for (let k = 0; k < 4; k++) sides.forEach((a) => disc(g, '#ffffff', x + a * 26, y - 13 + k * 9, 4.6));
        fill(g, '#ffffff', x - 26, y - 19, 52, 38);
        fill(g, c, x - 20, y - 14, 40, 28);
        star(g, '#ffffff', x, y, 12);
      });
    });
    fill(g, '#ffffff', 0, 146, N, 32);
    for (let i = -1; i < 9; i++) poly(g, i % 2 ? BLUE : RED, [[i * 32 + 4, 178], [i * 32 + 22, 178], [i * 32 + 40, 146], [i * 32 + 22, 146]]);
    fill(g, NAVY, 0, 178, N, 78);
    [32, 96, 160, 224].forEach((x, i) => star(g, i % 2 ? GOLD : '#ffffff', x, 218, 19));
  }],
  postfront: [2, (g) => {
    fill(g, '#c2a672');
    for (let row = 0; row < 4; row++) for (let k = -1; k < 2; k++) {
      const [x, y] = [k * 128 + (row % 2) * 64, row * 64];
      fill(g, ['#f3e2b8', '#ead4a2', '#f8ecca'][(row * 2 + k + 3) % 3], x + 3, y + 3, 122, 58);
      if (k === 1 || (row % 2 && k < 0)) continue;
      if ((row + k) % 2) star(g, '#d9bb7c', x + 64, y + 32, 15);
    }
  }],
  postfloor: [2.4, checks('#f7e6c4', '#d07a4e', 2, (g, x, y, dark) => {
    star(g, dark ? '#e59a6c' : '#e3ae34', x, y, 46, 4);
    star(g, dark ? '#f7e6c4' : '#d07a4e', x, y, 22, 4);
  })],
  // The bowling alley, where it's always Friday night
  bowlwall: [H, (g) => {
    fill(g, '#3b2a70');
    across(g, () => {
      path(g, '#36d6cf', [[4, 34], [26, 14], [48, 34], [70, 14], [92, 34]], 9);
      pinPic(g, 128, 74, 0.86);
      bowlBall(g, PINK, 50, 92, 32);
      poly(g, YELLOW, [[196, 14], [232, 66], [172, 62]]);
      poly(g, '#3b2a70', [[198, 28], [218, 58], [184, 56]]);
      star(g, ORANGE, 208, 112, 25);
      [[104, 128], [168, 22], [246, 98], [164, 104], [10, 128]].forEach(([x, y], i) => disc(g, [PINK, '#36d6cf', YELLOW][i % 3], x, y, 7));
    });
    fill(g, PINK, 0, 150, N, 8);
    fill(g, '#241a4a', 0, 158, N, 98);
    [[0, '#36d6cf'], [26, YELLOW], [52, PINK]].forEach(([d, c]) => across(g, () => path(g, c, [[0, 196 + d], [32, 176 + d], [64, 196 + d], [96, 176 + d], [128, 196 + d], [160, 176 + d], [192, 196 + d], [224, 176 + d], [256, 196 + d]], 9)));
  }],
  bowlfloor: [2.8, (g) => {
    fill(g, '#4b3a8a');
    wrap(g, () => {
      [[64, 64, PINK, '#4b3a8a'], [192, 192, '#36c5c0', '#4b3a8a']].forEach(([x, y, c, d]) => [[52, c], [40, d], [28, YELLOW], [16, d]].forEach(([r, k]) => disc(g, k, x, y, r)));
      star(g, '#ffffff', 192, 64, 30, 4);
      star(g, ORANGE, 64, 192, 30, 4);
      [[128, 128], [0, 0], [128, 0], [0, 128]].forEach(([x, y], i) => poly(g, i % 2 ? '#7b63c4' : '#36c5c0', [[x, y - 17], [x + 17, y], [x, y + 17], [x - 17, y]]));
    });
  }],
});

// Little lamps all around a sign of w by h
const lamps = (g, w, h, gap, c = '#fff3c4', r = 3) => {
  const n = Math.round((w - gap) / gap);
  const m = Math.round((h - gap) / gap);
  for (let i = 0; i <= n; i++) [gap / 2, h - gap / 2].forEach((y) => disc(g, c, gap / 2 + (i * (w - gap)) / n, y, r));
  for (let i = 1; i < m; i++) [gap / 2, w - gap / 2].forEach((x) => disc(g, c, x, gap / 2 + (i * (h - gap)) / m, r));
};
const bearFace = (g, x, y, s = 1, fur = '#a9683a', light = '#e8c08c') => {
  sides.forEach((a) => (disc(g, fur, x + a * 27 * s, y - 25 * s, 13 * s), disc(g, light, x + a * 27 * s, y - 25 * s, 7 * s)));
  disc(g, fur, x, y, 36 * s, 33 * s);
  disc(g, light, x, y + 11 * s, 17 * s, 13 * s);
  disc(g, INK, x, y + 5 * s, 7 * s, 5 * s);
  stare(g, x, y - 8 * s, s, 14, 5);
  smile(g, INK, x, y + 12 * s, 9 * s, 0.7);
};
const bunnyFace = (g, x, y, s = 1, fur = '#ffffff', light = '#ffb8cc') => {
  sides.forEach((a) => (disc(g, fur, x + a * 14 * s, y - 46 * s, 10 * s, 28 * s, a * 0.16), disc(g, light, x + a * 14 * s, y - 46 * s, 5 * s, 20 * s, a * 0.16)));
  disc(g, fur, x, y, 33 * s, 30 * s);
  stare(g, x, y - 5 * s, s, 13, 5);
  disc(g, light, x, y + 6 * s, 5 * s, 4 * s);
  fill(g, '#ffffff', x - 4 * s, y + 13 * s, 8 * s, 9 * s);
  path(g, INK, put([[-9, 11], [0, 14], [9, 11]], x, y, s), 2.6 * s);
};
// A curtain with checks along the top. n: how many squares
const checked = (g, c, x, y, w, h, n) => {
  fill(g, '#ffffff', x, y, w, h);
  for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) if ((i + k) % 2) fill(g, c, x + (i * w) / n, y + (k * h) / 2, w / n, h / 2);
};
const boomerang = (g, c, x, y, s, turn) => path(g, c, put([[-16, 10], [0, -10], [18, 6]], x, y, s, turn), 9 * s);

addPatterns({
  // ---- the diner
  // The kitchen, with the cook looking through the window
  dinerback: [0, sized(380, 200, (g) => {
    fill(g, '#e4f3f0', 0, 0, 380, 200);
    for (let i = 0; i < 20; i++) fill(g, '#cfe6e2', i * 19, 0, 1.6, 130);
    for (let i = 0; i < 7; i++) fill(g, '#cfe6e2', 0, i * 19, 380, 1.6);
    // The cook
    fill(g, STEEL, 122, 12, 136, 106);
    fill(g, '#ffcf7a', 130, 20, 120, 84);
    [142, 160, 220, 238].forEach((x, i) => (fill(g, '#ffffff', x - 7, 20, 14, 19), fill(g, i % 2 ? RED : TEAL, x - 4, 25, 8, 2.6), fill(g, GRAY, x - 4, 31, 8, 2.6)));
    rounded(g, '#ffffff', 160, 88, 60, 24, 9);
    bearFace(g, 190, 74, 0.82);
    fill(g, '#ffffff', 171, 34, 38, 14);
    [[173, 32], [190, 27], [207, 32]].forEach(([x, y]) => disc(g, '#ffffff', x, y, 12));
    fill(g, '#b7c1cc', 122, 102, 136, 9);
    burgerPic(g, 146, 89, 0.29);
    disc(g, GOLD, 234, 97, 11, 9);
    fill(g, STEEL, 222, 98, 24, 5);
    // Shelves with dishes and pies
    [[8, 106], [266, 106]].forEach(([x, w]) => [58, 112].forEach((y) => fill(g, RED, x, y, w, 7)));
    [[24, PINK], [52, '#8a5532'], [80, YELLOW]].forEach(([x, c]) => shakePic(g, c, x + 8, 30, 0.42));
    [[22, 5], [58, 7], [94, 4]].forEach(([x, n]) => { for (let i = 0; i < n; i++) disc(g, i % 2 ? '#ffffff' : SKY, x + 2, 108 - i * 5, 16, 5); });
    [[292, '#c9303c'], [344, '#7b4fb5']].forEach(([x, c]) => {
      disc(g, '#ffffff', x, 54, 25, 4);
      disc(g, 'rgba(255,255,255,0.7)', x, 48, 23, 27);
      pieSlice(g, x, 44, 0.32, c);
    });
    [286, 318, 350].forEach((x, i) => mug(g, [RED, TEAL, ORANGE][i], x, 92, 0.66));
    // The bottom: drawers and an oven
    fill(g, RED, 0, 130, 380, 70);
    fill(g, STEEL, 0, 126, 380, 8);
    [[8, 80], [96, 60], [224, 60], [292, 80]].forEach(([x, w]) => [140, 169].forEach((y) => (rounded(g, '#f0675a', x, y, w, 24, 5), rounded(g, '#ffffff', x + w / 2 - 12, y + 9, 24, 5, 2))));
    rounded(g, INK, 162, 139, 56, 54, 6);
    rounded(g, '#ffb347', 169, 151, 42, 34, 5);
    pieRound(g, 190, 169, 14, '#c9303c');
    [174, 185, 196, 207].forEach((x) => disc(g, STEEL, x, 145, 2.6));
  })],
  dinermenu: [0, sized(350, 68, (g) => {
    fill(g, '#2f3a3a', 0, 0, 350, 68);
    burgerPic(g, 34, 34, 0.46);
    say(g, 'BURGER', '#ffffff', 98, 14, 16);
    say(g, '5', YELLOW, 98, 39, 18);
    shakePic(g, PINK, 158, 39, 0.44);
    say(g, 'SHAKE', '#ffffff', 206, 14, 16);
    say(g, '3', YELLOW, 206, 39, 18);
    pieSlice(g, 268, 35, 0.44);
    say(g, 'PIE', '#ffffff', 318, 14, 16);
    say(g, '4', YELLOW, 318, 39, 18);
  })],
  counterfront: [0, sized(95, 86, (g) => {
    fill(g, RED, 0, 0, 95, 86);
    poly(g, '#ffffff', [[47.5, 13], [84, 43], [47.5, 73], [11, 43]]);
    poly(g, TEAL, [[47.5, 22], [73, 43], [47.5, 64], [22, 43]]);
    star(g, '#ffffff', 47.5, 43, 14, 4);
    [0, 95].forEach((x) => (poly(g, '#ffffff', [[x, 28], [x + 14, 43], [x, 58], [x - 14, 43]]), disc(g, RED, x, 43, 5)));
    [0, 78].forEach((y) => (fill(g, '#dfe5ea', 0, y, 95, 8), fill(g, '#9fabb8', 0, y + 3, 95, 2)));
  })],
  // What the people behind the counter need
  counterback: [0, sized(380, 86, (g) => {
    fill(g, '#dfe5ea', 0, 0, 380, 86);
    [[6, 116], [132, 116], [258, 116]].forEach(([x, w], i) => {
      fill(g, '#3f5560', x, 6, w, 74);
      fill(g, '#dfe5ea', x, 42, w, 5);
      if (i === 1) return [0, 1, 2, 3].forEach((k) => (rounded(g, [RED, YELLOW, '#ffffff', TEAL][k], x + 8 + k * 27, 14, 20, 28, 4), rounded(g, [PINK, '#ffffff', ORANGE, LIME][k], x + 8 + k * 27, 54, 20, 26, 4)));
      [0, 1, 2, 3].forEach((k) => mug(g, [RED, YELLOW, TEAL, ORANGE][(k + i) % 4], x + 14 + k * 27, 32, 0.4));
      [0, 1, 2].forEach((k) => { for (let n = 0; n < 4; n++) disc(g, n % 2 ? '#ffffff' : SKY, x + 20 + k * 37, 78 - n * 5, 15, 4.4); });
    });
  })],
  counterspecks: [0, (g) => {
    fill(g, '#fdf6e8');
    wrap(g, () => [[50, 56, TEAL, 0.2], [176, 40, RED, 2.4], [116, 140, YELLOW, 1.2], [220, 156, TEAL, -0.8], [44, 206, RED, -1.9], [160, 226, PINK, 0.5]].forEach(([x, y, c, a]) => boomerang(g, c, x, y, 1.5, a)));
  }],
  // Something padded. It gets its color from where it's used
  boothback: [0, (g) => {
    for (let i = 0; i < 4; i++) {
      fill(g, '#c9c9d0', i * 64, 0, 64, N);
      fill(g, '#e6e6ea', i * 64 + 6, 0, 52, N);
      fill(g, '#ffffff', i * 64 + 14, 0, 24, N);
      [40, 128, 216].forEach((y) => disc(g, '#a9a9b4', i * 64, y, 7));
      [40, 128, 216].forEach((y) => disc(g, '#a9a9b4', i * 64 + 64, y, 7));
    }
  }],
  boothtable: [0, sized(69, 112, (g) => {
    fill(g, '#ffffff', 0, 0, 69, 112);
    [[8, 14, 0.4], [60, 58, 2], [10, 88, 1.2], [62, 102, -0.6], [58, 10, 2.6]].forEach(([x, y, a], i) => boomerang(g, i % 2 ? '#ffb3a6' : '#a9ded8', x, y, 0.42, a));
    [30, 82].forEach((y) => {
      rounded(g, TEAL, 12, y - 17, 45, 34, 4);
      disc(g, '#ffffff', 34, y, 14);
      disc(g, '#e3e8ec', 34, y, 10);
      fill(g, STEEL, 52, y - 11, 2.4, 22);
      fill(g, STEEL, 15, y - 11, 2.4, 22);
    });
    disc(g, RED, 34, 56, 5.4);
    disc(g, YELLOW, 45, 56, 5.4);
  })],
  neoneat: [0, sized(180, 125, (g) => {
    fill(g, '#241f3d', 0, 0, 180, 125);
    path(g, YELLOW, [[16, 22], [16, 108], [122, 108]], 6);
    path(g, YELLOW, [[16, 16], [164, 16], [164, 62]], 6);
    poly(g, YELLOW, [[122, 92], [122, 122], [148, 107]]);
    say(g, 'EAT', '#ff5fa2', 90, 32, 56);
    say(g, 'EAT', '#ffc2dc', 90, 34.5, 51, 118);
    [[30, 94], [48, 94], [66, 94], [84, 94]].forEach(([x, y]) => disc(g, '#53e0ff', x, y, 4));
    pieSlice(g, 160, 92, 0.22);
  })],
  pieposter: [0, sized(150, 175, (g) => {
    fill(g, '#fff0c9', 0, 0, 150, 175);
    for (let k = 0; k < 14; k++) poly(g, '#ffd98a', [[75, 104], [75 + Math.cos(k * 0.4488) * 150, 104 + Math.sin(k * 0.4488) * 150], [75 + Math.cos(k * 0.4488 + 0.2244) * 150, 104 + Math.sin(k * 0.4488 + 0.2244) * 150]]);
    say(g, 'HAVE A', '#8a4b2a', 75, 12, 15);
    pieSlice(g, 76, 96, 1.14, '#7b4fb5');
    stare(g, 58, 108, 1, 11, 5);
    smile(g, INK, 58, 117, 9, 0.7);
    say(g, 'SLICE!', RED, 75, 143, 22);
  })],
  // Regulars
  dinerphotos: [0, sized(200, 130, (g) => {
    fill(g, '#cfeae4', 0, 0, 200, 130);
    const photo = (x, y, w, h, back, edge) => (fill(g, edge, x, y, w, h), fill(g, back, x + 5, y + 5, w - 10, h - 10));
    photo(8, 8, 62, 66, '#ffd257', INK);
    squirrelFace(g, 39, 44, 0.54);
    photo(78, 8, 56, 50, '#ffc2d4', GOLD);
    bunnyFace(g, 106, 42, 0.4);
    photo(142, 8, 50, 66, '#8fd0ee', INK);
    burgerPic(g, 167, 42, 0.32);
    photo(8, 82, 62, 42, '#b9dd8a', GOLD);
    autoPic(g, RED, 39, 103, 0.42);
    photo(78, 66, 56, 58, '#ffb066', INK);
    bearFace(g, 106, 97, 0.54);
    photo(142, 82, 50, 42, '#f6efe0', RED);
    heart(g, RED, 167, 101, 0.7);
  })],
  dinersign: [0, sized(270, 76, (g) => {
    fill(g, '#c9322a', 0, 0, 270, 76);
    rounded(g, CREAM, 11, 11, 248, 54, 14);
    lamps(g, 270, 76, 11.5, '#ffe08a', 3);
    [36, 234].forEach((x, i) => acorn(g, x, 39, 0.5, i ? 0.3 : -0.3));
    say(g, 'ACORN DINER', RED, 135, 26, 25, 158);
  })],
  dinerwindow: [0, sized(270, 140, (g) => {
    fill(g, '#ffe2a6', 0, 0, 270, 140);
    fill(g, '#ffcf7a', 0, 96, 270, 44);
    [68, 202].forEach((x) => (fill(g, INK, x - 1.5, 26, 3, 14), poly(g, TEAL, [[x - 7, 38], [x + 7, 38], [x + 20, 54], [x - 20, 54]]), disc(g, '#fff6cf', x, 55, 9, 5)));
    // Three friends with milkshakes
    [[42, '#5f9fd6'], [135, RED], [228, LIME]].forEach(([x, c]) => disc(g, c, x, 126, 28, 30));
    bunnyFace(g, 42, 88, 0.68);
    squirrelFace(g, 135, 84, 0.68);
    bearFace(g, 228, 86, 0.72);
    fill(g, '#ffffff', 0, 122, 270, 18);
    fill(g, RED, 0, 128, 270, 12);
    [[88, PINK], [182, '#8a5532']].forEach(([x, c]) => shakePic(g, c, x, 99, 0.46));
    checked(g, RED, 0, 0, 270, 26, 18);
    [0, 1, 2, 3, 4, 5, 6, 7, 8].forEach((i) => disc(g, i % 2 ? '#ffffff' : RED, 15 + i * 30, 26, 15, 7));
  })],
  // What you see from inside: the other side of Main Street
  mainview: [0, sized(130, 105, (g) => {
    fill(g, '#aee0f5', 0, 0, 130, 105);
    cloud(g, 30, 16, 0.6);
    cloud(g, 98, 11, 0.45);
    [[4, 34, 38, '#ffd6c9', RED, TEAL], [44, 26, 42, '#ffe49a', BLUE, ORANGE], [88, 36, 40, '#cfe6b4', GREEN, PURPLE]].forEach(([x, y, w, c, roof, shade]) => {
      fill(g, c, x, y, w, 60);
      fill(g, roof, x - 2, y - 5, w + 4, 7);
      sides.forEach((a) => fill(g, '#6f93b8', x + w / 2 + a * 9 - 4.5, y + 8, 9, 11));
      fill(g, '#ffffff', x + 4, y + 30, w - 8, 18);
      for (let i = 0; i < 5; i++) fill(g, i % 2 ? '#ffffff' : shade, x + 2 + (i * (w - 4)) / 5, y + 24, (w - 4) / 5, 8);
    });
    fill(g, '#e2d8c6', 0, 82, 130, 23);
    fill(g, '#6b7280', 0, 90, 130, 15);
    roundTree(g, ORANGE, 86, 88, 0.62);
    autoPic(g, RED, 36, 88, 0.46);
  })],

  // ---- the toy store
  toyshelf: [0, sized(290, 200, (g) => {
    shelves(g, 290, 200, '#fff0c4', BLUE, [62, 129, 193]);
    teddyPic(g, 34, 34, 0.42);
    rocketPic(g, 80, 32, 0.46);
    robotPic(g, TEAL, 128, 32, 0.44);
    rubberDuck(g, 180, 45, 0.44);
    [[214, RED, 'A'], [240, GREEN, 'B'], [227, YELLOW, 'C']].forEach(([x, c, l], i) => (fill(g, c, x, i > 1 ? 14 : 39, 23, 23), say(g, l, '#ffffff', x + 11.5, i > 1 ? 19 : 44, 13)));
    disc(g, PINK, 273, 50, 11);
    // A drum, a xylophone, a train
    fill(g, RED, 18, 94, 48, 34);
    [18, 36, 54].forEach((x) => poly(g, YELLOW, [[x, 124], [x + 6, 98], [x + 12, 124], [x + 8, 124], [x + 6, 108], [x + 4, 124]]));
    [90, 122].forEach((y) => fill(g, '#ffffff', 15, y, 54, 6));
    path(g, BROWN, [[28, 90], [56, 78]], 3.4);
    path(g, BROWN, [[56, 90], [28, 78]], 3.4);
    RAINBOW.slice(0, 6).forEach((c, i) => rounded(g, c, 84 + i * 10, 88 + i * 2.6, 8, 40 - i * 5.2, 3));
    [[158, GREEN], [198, YELLOW], [236, BLUE]].forEach(([x, c], i) => {
      fill(g, c, x, 100, 34, 20);
      if (!i) (fill(g, RED, x + 1, 82, 14, 20), fill(g, INK, x + 22, 86, 7, 14), disc(g, '#ffffff', x + 27, 79, 6));
      if (i) disc(g, [0, ORANGE, PINK][i], x + 17, 98, 11, 8);
      [8, 26].forEach((d) => (disc(g, INK, x + d, 122, 6.4), disc(g, '#ffffff', x + d, 122, 2.6)));
      if (i) fill(g, INK, x - 6, 112, 8, 3);
    });
    // A ball, a car, a doll's house, a top
    disc(g, BLUE, 36, 170, 22);
    star(g, YELLOW, 36, 170, 15);
    autoPic(g, RED, 104, 178, 0.66);
    cottage(g, '#ffc2d4', PURPLE, 178, 193, 0.56);
    poly(g, ORANGE, [[208, 164], [250, 164], [229, 192]]);
    disc(g, YELLOW, 229, 163, 21, 7);
    fill(g, INK, 227, 146, 4, 14);
    disc(g, RED, 229, 145, 5);
    [[270, 183, GREEN], [270, 165, RED], [270, 149, YELLOW]].forEach(([x, y, c], i) => disc(g, c, x, y, 13 - i * 3, 9));
  })],
  gameshelf: [0, sized(290, 200, (g) => {
    shelves(g, 290, 200, '#dff0ff', BLUE, [62, 129, 193]);
    const game = (x, y, w, h, c) => (fill(g, c, x, y, w, h), fill(g, 'rgba(255,255,255,0.3)', x, y, w, 4));
    game(12, 10, 58, 52, RED);
    say(g, 'BINGO', '#ffffff', 41, 17, 10);
    [0, 1, 2].forEach((i) => [0, 1].forEach((k) => (disc(g, '#ffffff', 26 + i * 15, 37 + k * 14, 6), disc(g, [BLUE, YELLOW, GREEN][(i + k) % 3], 26 + i * 15, 37 + k * 14, 3.4))));
    game(78, 16, 64, 46, YELLOW);
    rubberDuck(g, 110, 36, 0.36);
    say(g, 'DUCKS', RED, 110, 51, 7);
    game(150, 8, 54, 54, PURPLE);
    squirrelFace(g, 177, 32, 0.38);
    say(g, 'NUTS!', '#ffffff', 177, 49, 9);
    game(212, 14, 66, 48, GREEN);
    // Who's in the lead
    [[224, 48], [236, 38], [250, 44], [262, 32]].forEach(([x, y], i) => (disc(g, '#ffffff', x, y, 7), disc(g, [RED, BLUE, YELLOW, ORANGE][i], x, y, 4)));
    say(g, 'RACE', '#ffffff', 245, 19, 8);
    // Boxes lying on top of each other
    [[14, 112, 84, 16, BLUE, 'CHECKERS'], [20, 95, 74, 16, ORANGE, 'DOMINO'], [16, 78, 80, 16, TEAL, 'MEMORY']].forEach(([x, y, w, h, c, t]) => (game(x, y, w, h, c), say(g, t, '#ffffff', x + w / 2, y + 5, 7)));
    // Puzzles with a picture
    game(108, 74, 78, 54, '#ffffff');
    fill(g, SKY, 112, 78, 70, 40);
    roundTree(g, ORANGE, 132, 118, 0.42);
    cottage(g, CREAM, RED, 160, 118, 0.4);
    say(g, '100', INK, 147, 120, 6.4);
    game(196, 74, 78, 54, '#ffffff');
    fill(g, '#ffc2d4', 200, 78, 70, 40);
    bunnyFace(g, 235, 105, 0.4);
    say(g, '500', INK, 235, 120, 6.4);
    // Dice, cards and a big checkerboard
    [[14, 156, RED], [44, 164, BLUE]].forEach(([x, y, c], i) => (rounded(g, c, x, y, 28, 193 - y, 5), [[7, 7], [21, 7], [14, 15], [7, 23], [21, 23]].forEach(([a, k]) => (i ? k < 24 : 1) && disc(g, '#ffffff', x + a, y + k, 2.6))));
    fill(g, INK, 84, 138, 54, 55);
    for (let i = 0; i < 5; i++) for (let k = 0; k < 5; k++) if ((i + k) % 2 === 0) fill(g, '#ffffff', 86 + i * 10, 141 + k * 10, 10, 10);
    [[150, -0.2, RED], [166, 0, INK], [182, 0.2, RED]].forEach(([x, a, c]) => {
      poly(g, '#ffffff', put([[-14, -22], [14, -22], [14, 22], [-14, 22]], x + 4, 168, 1, a));
      heart(g, c, x + 4, 168, 0.5);
    });
    game(212, 140, 66, 53, PINK);
    [0, 1, 2, 3].forEach((i) => disc(g, RAINBOW[i * 2], 224 + i * 14, 156, 5.4));
    say(g, 'TWIRL', '#ffffff', 245, 171, 11);
  })],
  teddyshelf: [0, sized(220, 200, (g) => {
    shelves(g, 220, 200, '#ffe3ec', '#ffffff', [94, 193]);
    // A panda, a rabbit, a frog
    sides.forEach((a) => disc(g, INK, 40 + a * 19, 30, 10));
    disc(g, '#ffffff', 40, 52, 29, 27);
    sides.forEach((a) => (disc(g, INK, 40 + a * 11, 48, 8, 9, a * -0.5), disc(g, '#ffffff', 40 + a * 11, 47, 3.4)));
    disc(g, INK, 40, 58, 4.4, 3.2);
    disc(g, INK, 40, 88, 22, 12);
    bunnyFace(g, 110, 66, 0.74, '#d9b8f2', '#ff9fc0');
    disc(g, '#d9b8f2', 110, 92, 18, 10);
    disc(g, '#6fbf5a', 180, 62, 31, 24);
    sides.forEach((a) => (disc(g, '#6fbf5a', 180 + a * 17, 40, 12), disc(g, '#ffffff', 180 + a * 17, 38, 8), disc(g, INK, 180 + a * 17, 39, 4)));
    smile(g, INK, 180, 62, 15, 0.6);
    disc(g, '#6fbf5a', 180, 90, 24, 8);
    // An octopus, a teddy, an elephant
    [-24, -8, 8, 24].forEach((a) => disc(g, ORANGE, 40 + a, 184, 9, 13));
    disc(g, ORANGE, 40, 152, 30, 31);
    stare(g, 40, 150, 1, 11, 5.4);
    smile(g, INK, 40, 163, 8, 0.7);
    teddyPic(g, 110, 152, 0.72);
    sides.forEach((a) => (disc(g, '#8fa9c8', 180 + a * 26, 146, 15, 19), disc(g, '#ffc2d4', 180 + a * 26, 147, 9, 12)));
    disc(g, '#8fa9c8', 180, 148, 22, 24);
    disc(g, '#8fa9c8', 180, 183, 24, 11);
    path(g, '#7c97b8', [[180, 154], [180, 170], [190, 178]], 10);
    sides.forEach((a) => disc(g, INK, 180 + a * 9, 144, 3.4));
  })],
  toybanner: [0, sized(370, 68, (g) => {
    fill(g, '#ffffff', 0, 0, 370, 68);
    for (let i = 0; i < 37; i++) if (i % 2) [0, 62].forEach((y) => fill(g, RED, i * 10, y, 10, 6));
    [[30, RED], [52, YELLOW], [318, BLUE], [340, GREEN]].forEach(([x, c], i) => (path(g, INK, [[x, 40], [x + (i % 2 ? -3 : 3), 56]], 1.6), disc(g, c, x, 28 + (i % 2) * 5, 11, 13), disc(g, '#ffffff', x - 4, 23 + (i % 2) * 5, 2.4, 3.4)));
    [...'PLEASE PLAY!'].forEach((l, i) => say(g, l, RAINBOW[i % 8], 82 + i * 18.6, 21, 26));
  })],
  toysign: [0, sized(270, 76, (g) => {
    fill(g, YELLOW, 0, 0, 270, 76);
    fill(g, BLUE, 6, 6, 258, 64);
    [...'TOYS'].forEach((l, i) => {
      const [x, y] = [84 + i * 35, i % 2 ? 14 : 20];
      fill(g, [RED, ORANGE, GREEN, PURPLE][i], x - 16, y, 33, 42);
      fill(g, CREAM, x - 11.5, y + 5, 24, 32);
      say(g, l, [RED, ORANGE, GREEN, PURPLE][i], x + 0.5, y + 10, 22);
    });
    teddyPic(g, 35, 38, 0.44);
    disc(g, '#ffffff', 236, 38, 21);
    [0, 2.094, 4.189].forEach((a, i) => poly(g, [RED, YELLOW, GREEN][i], [[236, 38], ...Array.from({ length: 7 }, (_, k) => [236 + Math.cos(a + k * 0.174) * 21, 38 + Math.sin(a + k * 0.174) * 21])]));
  })],
  toyblocks: [0, (g) => {
    const block = (x, y, c, draw) => {
      fill(g, c, x, y, 128, 128);
      fill(g, 'rgba(0,0,0,0.12)', x, y, 128, 4);
      fill(g, 'rgba(0,0,0,0.12)', x, y, 4, 128);
      fill(g, CREAM, x + 20, y + 20, 88, 88);
      draw(x + 64, y + 64);
    };
    block(0, 0, YELLOW, (x, y) => say(g, 'X', BLUE, x, y - 30, 60));
    block(128, 0, GREEN, (x, y) => applePic(g, RED, x, y + 6, 1.25));
    block(0, 128, RED, (x, y) => say(g, 'A', RED, x, y - 30, 60));
    block(128, 128, BLUE, (x, y) => star(g, BLUE, x, y + 2, 38));
  }],
  traintable: [0, sized(208, 128, (g) => {
    fill(g, '#8cc46a', 0, 0, 208, 128);
    disc(g, '#7ab657', 60, 40, 30, 18);
    path(g, '#7fc6ea', [[208, 24], [168, 34], [150, 60], [118, 66], [96, 84], [92, 128]], 13);
    // The rails go around
    const loop = Array.from({ length: 49 }, (_, i) => [104 + Math.cos(i * 0.1309) * 88, 64 + Math.sin(i * 0.1309) * 46]);
    loop.forEach(([x, y], i) => i % 2 && path(g, '#8a5532', [[104 + (x - 104) * 0.92, 64 + (y - 64) * 0.88], [104 + (x - 104) * 1.08, 64 + (y - 64) * 1.12]], 4));
    [0.95, 1.05].forEach((k) => path(g, '#5d6675', loop.map(([x, y]) => [104 + (x - 104) * k, 64 + (y - 64) * k]), 2));
    [[24, 18], [186, 112], [20, 108], [120, 36]].forEach(([x, y], i) => disc(g, i % 2 ? GREEN : ORANGE, x, y, 9));
    fill(g, '#d9cfc0', 82, 58, 24, 14);
  })],
  robotposter: [0, sized(190, 170, (g) => {
    fill(g, '#2f3f7a', 0, 0, 190, 170);
    [[24, 30], [164, 26], [20, 92], [170, 100], [140, 60], [48, 58], [158, 142], [30, 138]].forEach(([x, y], i) => star(g, i % 2 ? YELLOW : '#ffffff', x, y, i % 3 ? 7 : 11, i % 2 ? 5 : 4));
    disc(g, '#4a5fa8', 95, 104, 68, 62);
    robotPic(g, ORANGE, 95, 80, 0.98);
    say(g, 'BEEP!', '#ffffff', 95, 148, 16);
    say(g, 'BOOP', YELLOW, 40, 106, 9);
    say(g, 'BOOP', YELLOW, 152, 70, 9);
  })],
  // Tea for three
  toywindow: [0, sized(200, 145, (g) => {
    fill(g, '#bfe3f5', 0, 0, 200, 145);
    [[24, 34, RED], [178, 42, YELLOW], [150, 26, GREEN]].forEach(([x, y, c]) => (path(g, INK, [[x, y + 12], [x + 4, y + 34]], 1.4), disc(g, c, x, y, 13, 16), disc(g, '#ffffff', x - 4, y - 6, 3, 4.4)));
    fill(g, '#e9a7bd', 0, 118, 200, 27);
    teddyPic(g, 42, 86, 0.66);
    teddyPic(g, 158, 86, 0.66, '#8fa9c8', '#dfeaf6');
    bunnyFace(g, 100, 72, 0.6);
    fill(g, '#ffffff', 60, 98, 80, 9);
    poly(g, '#ffffff', [[66, 107], [134, 107], [126, 130], [74, 130]]);
    for (let i = 0; i < 5; i++) disc(g, RED, 74 + i * 13, 114, 3.4);
    // A teapot and cups
    disc(g, TEAL, 100, 90, 11, 9);
    path(g, TEAL, [[110, 90], [119, 83]], 4);
    disc(g, YELLOW, 100, 80, 3);
    [76, 124].forEach((x) => (fill(g, YELLOW, x - 6, 88, 12, 10), disc(g, YELLOW, x + 7, 92, 3)));
    for (let i = 0; i < 10; i++) (fill(g, i % 2 ? '#ffffff' : RED, i * 20, 0, 20, 12), disc(g, i % 2 ? '#ffffff' : RED, i * 20 + 10, 12, 10, 6));
  })],
  toywindowb: [0, sized(170, 145, (g) => {
    fill(g, '#352a6b', 0, 0, 170, 145);
    [[20, 40], [64, 30], [110, 52], [152, 34], [28, 84], [146, 88]].forEach(([x, y], i) => star(g, i % 2 ? '#ffffff' : YELLOW, x, y, 6, 4));
    disc(g, '#f3dfa6', 128, 62, 17);
    disc(g, '#d9c07a', 122, 57, 4);
    disc(g, '#d9c07a', 133, 67, 5);
    rocketPic(g, 72, 76, 0.86, RED, 0.18);
    // A little train goes around it
    fill(g, GREEN, 0, 128, 170, 17);
    [[24, BLUE], [54, YELLOW], [84, RED], [120, TEAL]].forEach(([x, c], i) => (fill(g, c, x - 13, 108, 26, 15), [-7, 7].forEach((a) => disc(g, INK, x + a, 125, 5)), i > 2 && (fill(g, RED, x - 12, 96, 12, 14), fill(g, INK, x + 5, 98, 5, 12), disc(g, '#ffffff', x + 9, 91, 5))));
    for (let i = 0; i < 9; i++) (fill(g, i % 2 ? '#ffffff' : BLUE, i * 19, 0, 19, 12), disc(g, i % 2 ? '#ffffff' : BLUE, i * 19 + 9.5, 12, 9.5, 6));
  })],
});

const mouseFace = (g, x, y, s = 1, fur = '#aab3c2') => {
  sides.forEach((a) => (disc(g, fur, x + a * 28 * s, y - 24 * s, 21 * s), disc(g, '#ffb8c8', x + a * 28 * s, y - 24 * s, 13 * s)));
  disc(g, fur, x, y, 31 * s, 28 * s);
  stare(g, x, y - 6 * s, s, 12, 5);
  disc(g, '#ff7f9c', x, y + 7 * s, 5 * s, 4 * s);
  smile(g, INK, x, y + 10 * s, 9 * s, 0.7);
};
// The dog of the fire station. hat: it wears its helmet
const spottedDog = (g, x, y, s = 1, hat = true) => {
  sides.forEach((a) => disc(g, INK, x + a * 36 * s, y + 2 * s, 12 * s, 25 * s, a * -0.25));
  disc(g, '#ffffff', x, y, 34 * s, 35 * s);
  disc(g, INK, x + 13 * s, y - 9 * s, 12 * s, 14 * s, 0.3);
  [[-20, -18, 5], [-12, 22, 3.4], [22, 18, 4]].forEach(([a, b, r]) => disc(g, INK, x + a * s, y + b * s, r * s));
  stare(g, x, y - 7 * s, s, 13, 5);
  disc(g, '#ffffff', x, y + 14 * s, 18 * s, 13 * s);
  disc(g, INK, x, y + 7 * s, 8 * s, 6 * s);
  smile(g, INK, x, y + 14 * s, 10 * s, 0.7);
  disc(g, '#ff8f9f', x + 2 * s, y + 24 * s, 5 * s, 6 * s);
  if (!hat) return;
  disc(g, RED, x, y - 30 * s, 30 * s, 24 * s);
  rounded(g, '#b8322b', x - 41 * s, y - 32 * s, 82 * s, 11 * s, 5 * s);
  poly(g, YELLOW, put([[-10, -50], [10, -50], [9, -30], [0, -22], [-9, -30]], x, y, s));
};
const catFace = (g, c, x, y, s = 1, dark = 'rgba(0,0,0,0.25)') => {
  sides.forEach((a) => poly(g, c, put([[a * 6, -22], [a * 30, -44], [a * 32, -8]], x, y, s)));
  disc(g, c, x, y, 34 * s, 29 * s);
  [-9, 0, 9].forEach((a) => fill(g, dark, x + (a - 2) * s, y - 28 * s, 4 * s, 10 * s));
  stare(g, x, y - 5 * s, s, 14, 5.4);
  disc(g, '#ff8fa6', x, y + 6 * s, 4 * s, 3 * s);
  smile(g, INK, x, y + 9 * s, 8 * s, 0.7);
  sides.forEach((a) => [-3, 4].forEach((b) => path(g, '#ffffff', put([[a * 18, 8 + b * 0.4], [a * 38, 6 + b]], x, y, s), 2 * s)));
};
const flame = (g, x, y, s = 1) => {
  poly(g, RED, put([[0, -36], [12, -16], [18, -22], [24, 6], [14, 26], [-14, 26], [-24, 6], [-14, -8]], x, y, s));
  poly(g, YELLOW, put([[2, -8], [12, 8], [8, 24], [-9, 24], [-12, 8]], x, y, s));
};
const drop = (g, c, x, y, s = 1) => (disc(g, c, x, y + 4 * s, 9 * s), poly(g, c, put([[-8, 1], [0, -16], [8, 1]], x, y, s)));

addPatterns({
  // ---- the movie theater
  moviescreen: [0, sized(440, 210, (g) => {
    fill(g, '#ff9d5c', 0, 0, 440, 210);
    fill(g, '#ffc46b', 0, 78, 440, 132);
    disc(g, '#fff0b8', 318, 92, 62);
    // The city
    [[0, 96, 44], [44, 128, 38], [82, 84, 40], [122, 118, 46], [168, 140, 40], [208, 110, 44], [252, 138, 40], [292, 100, 42], [334, 130, 38], [372, 90, 36], [408, 122, 32]].forEach(([x, y, w], i) => {
      fill(g, i % 2 ? '#5a3f8a' : '#4a3376', x, y, w, 210 - y);
      for (let k = 0; k < 6; k++) for (let j = 0; j < 2; j++) if ((i + k + j) % 3) fill(g, '#ffd97a', x + 8 + j * (w - 24), y + 9 + k * 16, 8, 8);
    });
    // Super Squirrel: with a cape, and its tail behind it
    path(g, '#e08a4a', [[150, 122], [112, 124], [84, 104], [70, 70], [44, 62]], 36);
    path(g, '#f6b985', [[126, 122], [96, 108], [80, 76]], 10);
    poly(g, RED, [[262, 84], [206, 58], [120, 46], [88, 18], [98, 62], [80, 92], [138, 90], [226, 122]]);
    disc(g, '#2f6fc0', 208, 116, 54, 27, -0.12);
    sides.forEach((a) => path(g, FUR, [[160, 120 + a * 10], [128, 130 + a * 14]], 17));
    path(g, FUR, [[244, 104], [320, 82]], 18);
    disc(g, FUR, 326, 80, 13);
    star(g, YELLOW, 208, 116, 17);
    squirrelFace(g, 268, 82, 0.86);
    // Nobody knows who it is
    [250, 286].forEach((x) => disc(g, RED, x, 74, 17, 13));
    fill(g, RED, 256, 68, 24, 10);
    [250, 286].forEach((x) => (disc(g, '#ffffff', x, 75, 9), disc(g, INK, x + 2, 76, 5)));
    fill(g, '#2f2257', 0, 154, 440, 50);
    say(g, 'SUPER SQUIRREL', '#ffffff', 220, 163, 32, 390);
  })],
  // The curtain next to the screen, with a golden rope around it
  velvet: [0, sized(110, 296, (g) => {
    fill(g, '#a8222f', 0, 0, 110, 296);
    [6, 28, 50, 72, 94].forEach((x) => (fill(g, '#c9353f', x, 0, 9, 296), fill(g, '#7d1622', x + 14, 0, 5, 296)));
    fill(g, '#8c1a27', 0, 186, 110, 6);
    fill(g, GOLD, 0, 172, 110, 14);
    [10, 28, 46, 64, 82, 100].forEach((x) => fill(g, '#b98a2a', x, 172, 4, 14));
    disc(g, GOLD, 55, 180, 11);
    poly(g, GOLD, [[47, 188], [63, 188], [68, 226], [42, 226]]);
    [48, 55, 62].forEach((x) => fill(g, '#b98a2a', x - 1, 196, 2, 30));
    fill(g, GOLD, 0, 286, 110, 10);
  })],
  pelmet: [0, sized(113, 26, (g) => {
    fill(g, '#8c1a27', 0, 0, 113, 26);
    sides.forEach((a) => (disc(g, '#c22f3a', 56.5 + a * 28.2, -4, 26, 24), disc(g, GOLD, 56.5 + a * 28.2, -8, 23, 18), disc(g, '#c22f3a', 56.5 + a * 28.2, -9, 21, 15)));
    [0, 56.5, 113].forEach((x) => (fill(g, GOLD, x - 2, 0, 4, 18), disc(g, GOLD, x, 20, 4)));
  })],
  seatcushions: [0, sized(56, 50, (g) => {
    fill(g, '#6b1420', 0, 0, 56, 50);
    rounded(g, '#d9434a', 6, 3, 44, 44, 9);
    rounded(g, '#e8686a', 13, 9, 30, 32, 8);
    [0, 56].forEach((x) => fill(g, GOLD, x - 3, 4, 6, 40));
  })],
  seatbacks: [0, sized(56, 44, (g) => {
    fill(g, '#6b1420', 0, 0, 56, 44);
    rounded(g, '#d9434a', 5, 3, 46, 41, 11);
    [18, 28, 38].forEach((x) => fill(g, '#b8303a', x - 1, 10, 2, 34));
    rounded(g, GOLD, 21, 5, 14, 7, 3);
  })],
  seatbehind: [0, sized(56, 44, (g) => {
    fill(g, '#4a0e18', 0, 0, 56, 44);
    rounded(g, '#a8222f', 4, 3, 48, 38, 10);
    star(g, GOLD, 28, 22, 12);
  })],
  popbar: [0, sized(115, 88, (g) => {
    for (let i = 0; i < 6; i++) fill(g, i % 2 ? '#ffffff' : RED, i * 19.17, 0, 19.2, 88);
    disc(g, GOLD, 57.5, 44, 36);
    disc(g, '#2f2552', 57.5, 44, 32);
    popcornPic(g, 57.5, 45, 0.52);
    fill(g, GOLD, 0, 0, 115, 5);
    fill(g, GOLD, 0, 82, 115, 6);
  })],
  popglass: [0, (g) => {
    fill(g, '#ffe9a8');
    fill(g, '#ffd36b', 0, 0, N, 70);
    // The pot that hangs in it, and what jumped out
    fill(g, STEEL, 122, 0, 12, 40);
    rounded(g, '#9aa6b5', 84, 34, 88, 46, 14);
    fill(g, '#6f7d8f', 76, 34, 104, 9);
    const r = dice(3);
    for (let i = 0; i < 46; i++) {
      const [x, y] = [r() * 250 + 3, 148 + r() * 104];
      disc(g, i % 3 ? '#fffbe8' : '#ffefc0', x, y, 19);
      disc(g, '#f3b640', x + 4, y + 4, 6, 4, i);
    }
    [[52, 110], [206, 104], [128, 118], [36, 60], [222, 56]].forEach(([x, y]) => (disc(g, '#fffbe8', x, y, 13), disc(g, '#f3b640', x + 3, y + 3, 5, 3)));
    [0, N - 9].forEach((x) => fill(g, RED, x, 0, 9, N));
    fill(g, RED, 0, 0, N, 10);
  }],
  cinemataps: [0, sized(62, 42, (g) => {
    fill(g, '#e6ebf0', 0, 0, 62, 42);
    [RED, ORANGE, LIME, PURPLE].forEach((c, i) => {
      rounded(g, c, 4 + i * 14.2, 4, 12, 13, 3);
      disc(g, '#ffffff', 10 + i * 14.2, 10.5, 3);
      fill(g, INK, 8 + i * 14.2, 17, 4, 6);
    });
    fill(g, '#9aa6b5', 3, 34, 56, 5);
    poly(g, RED, [[20, 24], [30, 24], [28, 34], [22, 34]]);
    fill(g, '#ffffff', 21, 27, 8, 3);
  })],
  snackmenu: [0, sized(230, 95, (g) => {
    fill(g, '#241d49', 0, 0, 230, 95);
    lamps(g, 230, 95, 11, '#ffd97a', 2.4);
    popcornPic(g, 46, 40, 0.42);
    poly(g, RED, [[103, 22], [129, 22], [125, 58], [107, 58]]);
    fill(g, '#ffffff', 105, 32, 22, 9);
    path(g, '#ffffff', [[116, 22], [121, 12]], 3);
    rounded(g, PINK, 164, 24, 44, 18, 8);
    [164, 208].forEach((x) => poly(g, PINK, [[x, 33], [x + (x < 180 ? -13 : 13), 23], [x + (x < 180 ? -13 : 13), 43]]));
    [176, 188, 199].forEach((x) => fill(g, '#ffffff', x - 2, 24, 4, 18));
    path(g, YELLOW, [[160, 53], [208, 53]], 8);
    [168, 178, 188, 198].forEach((x) => fill(g, RED, x, 49, 4, 8));
    [[46, 'POPCORN'], [116, 'SODA'], [184, 'CANDY']].forEach(([x, t]) => say(g, t, '#ffffff', x, 68, 11, 62));
  })],
  // What's on
  filmduck: [0, sized(108, 160, (g) => {
    fill(g, '#22305c', 0, 0, 108, 160);
    disc(g, '#ffe9a8', 54, 74, 40);
    for (let i = 0; i < 14; i++) path(g, '#6f87c4', [[(i * 37) % 108, (i * 53) % 128 + 18], [(i * 37) % 108 - 5, (i * 53) % 128 + 30]], 1.8);
    rubberDuck(g, 50, 92, 0.86);
    // It has a hat, so it's a detective
    fill(g, '#6b4a2e', 40, 59, 58, 6);
    rounded(g, '#6b4a2e', 50, 40, 36, 22, 7);
    fill(g, INK, 50, 53, 36, 5);
    say(g, 'WHO TOOK', '#ffffff', 54, 9, 13, 92);
    say(g, 'THE BREAD', YELLOW, 54, 134, 15, 96);
  })],
  filmcheese: [0, sized(108, 160, (g) => {
    fill(g, '#2b2160', 0, 0, 108, 160);
    [[14, 34], [92, 28], [30, 58], [86, 66], [12, 84], [98, 96]].forEach(([x, y], i) => star(g, i % 2 ? '#ffffff' : YELLOW, x, y, 5, 4));
    disc(g, '#ffc93c', 54, 150, 62, 48);
    [[30, 124, 9], [78, 120, 7], [52, 138, 12], [88, 142, 9], [18, 144, 7]].forEach(([x, y, r]) => disc(g, '#e89f1f', x, y, r, r * 0.7));
    // An astronaut
    rounded(g, '#e9eef3', 36, 80, 36, 30, 9);
    sides.forEach((a) => (rounded(g, '#e9eef3', 54 + a * 11 - 7, 104, 14, 16, 4), path(g, '#e9eef3', [[54 + a * 16, 88], [54 + a * 29, 98 - a * 14]], 10)));
    disc(g, '#e9eef3', 54, 62, 31, 29);
    disc(g, '#7fc6ea', 54, 62, 25, 23);
    mouseFace(g, 54, 66, 0.56);
    fill(g, RED, 45, 92, 18, 5);
    say(g, 'MOON', '#ffffff', 54, 9, 17);
    say(g, 'CHEESE', '#7a3f10', 54, 139, 13, 74);
  })],
  filmpie: [0, sized(108, 160, (g) => {
    fill(g, '#4aa87a', 0, 0, 108, 160);
    for (let k = 0; k < 12; k++) poly(g, '#5fbf8d', [[54, 76], [54 + Math.cos(k * 0.5236) * 130, 76 + Math.sin(k * 0.5236) * 130], [54 + Math.cos(k * 0.5236 + 0.26) * 130, 76 + Math.sin(k * 0.5236 + 0.26) * 130]]);
    // It walks over the houses
    [[-22, 4], [20, -3]].forEach(([a, b]) => (path(g, '#c98a3c', [[54 + a * 0.8, 92], [54 + a, 118 + b]], 9), disc(g, RED, 54 + a - 3, 122 + b, 12, 6)));
    sides.forEach((a) => path(g, '#c98a3c', [[54 + a * 36, 78], [54 + a * 48, 62]], 8));
    pieRound(g, 54, 72, 35, '#7b4fb5');
    [38, 70].forEach((x) => (disc(g, '#ffffff', x, 62, 10), disc(g, INK, x, 64, 5)));
    [[28, 50, 46, 56], [80, 50, 62, 56]].forEach(([a, b, c, d]) => path(g, '#5d3620', [[a, b], [c, d]], 5));
    disc(g, INK, 54, 84, 13, 9);
    [47, 54, 61].forEach((x) => poly(g, '#ffffff', [[x - 3.4, 76], [x + 3.4, 76], [x, 83]]));
    [[12, 0.4], [94, 0.44], [66, 0.32]].forEach(([x, s], i) => cottage(g, [CREAM, '#ffd6c9', '#cfe6f3'][i], [BLUE, RED, PURPLE][i], x, 144, s));
    fill(g, '#2c6b4a', 0, 140, 108, 20);
    say(g, 'ATTACK OF', '#ffffff', 54, 9, 12, 92);
    say(g, 'THE PIE', YELLOW, 54, 143, 13);
  })],
  filmsock: [0, sized(108, 160, (g) => {
    fill(g, '#5d86b8', 0, 0, 108, 160);
    fill(g, '#3f628e', 0, 112, 108, 48);
    for (let i = 0; i < 18; i++) path(g, '#a9c8e6', [[(i * 41) % 108, (i * 29) % 104 + 26], [(i * 41) % 108 - 4, (i * 29) % 104 + 37]], 1.8);
    disc(g, '#86a9d0', 56, 124, 42, 9);
    // The other one is gone
    sock(g, RED, '#ffffff', 48, 80, 0.98);
    stare(g, 50, 76, 1, 7, 4.4);
    path(g, INK, [[44, 90], [50, 87], [56, 90]], 2.6);
    drop(g, '#d8f1fb', 62, 88, 0.42);
    say(g, 'THE LOST', '#ffffff', 54, 9, 13, 90);
    say(g, 'SOCK', YELLOW, 54, 136, 18);
  })],
  marquee: [0, sized(330, 70, (g) => {
    fill(g, '#a8222f', 0, 0, 330, 70);
    fill(g, '#fffbe8', 10, 10, 310, 50);
    lamps(g, 330, 70, 10, '#ffe08a', 3.2);
    [31, 41, 51].forEach((y) => fill(g, '#e3dcc6', 10, y + 5, 310, 1.4));
    say(g, 'TODAY', RED, 165, 15, 11);
    say(g, 'SUPER SQUIRREL', INK, 165, 32, 22, 252);
    [28, 302].forEach((x) => acorn(g, x, 38, 0.44));
  })],
  marqueeend: [0, sized(40, 70, (g) => {
    fill(g, '#a8222f', 0, 0, 40, 70);
    fill(g, '#fffbe8', 9, 10, 22, 50);
    lamps(g, 40, 70, 10, '#ffe08a', 3.2);
    star(g, RED, 20, 36, 11);
  })],
  moviestower: [0, sized(50, 220, (g) => {
    fill(g, '#a8222f', 0, 0, 50, 220);
    lamps(g, 50, 220, 8, '#ffe08a', 2.4);
    [...'MOVIES'].forEach((l, i) => say(g, l, i % 2 ? '#fff3c4' : '#ffffff', 25, 14 + i * 33.5, 26, 26));
  })],

  // ---- the fire station
  truckside: [0, sized(220, 94, (g) => {
    fill(g, RED, 0, 0, 220, 94);
    [[8, 60], [80, 60], [152, 60]].forEach(([x, w]) => {
      fill(g, '#b8322b', x - 2, 8, w + 4, 46);
      fill(g, '#dfe5ea', x, 10, w, 42);
      for (let i = 1; i < 6; i++) fill(g, '#aab4bf', x, 10 + i * 7, w, 2);
      fill(g, INK, x + w / 2 - 8, 46, 16, 3);
    });
    fill(g, '#ffffff', 0, 60, 220, 12);
    say(g, 'ACORN HILL FIRE', RED, 110, 62, 8, 130);
    for (let i = -1; i < 14; i++) poly(g, YELLOW, [[i * 18, 94], [i * 18 + 9, 94], [i * 18 + 19, 80], [i * 18 + 10, 80]]);
  })],
  truckdoor: [0, sized(100, 122, (g) => {
    fill(g, RED, 0, 0, 100, 122);
    rounded(g, INK, 12, 10, 76, 48, 8);
    rounded(g, '#a9dcf0', 16, 14, 68, 40, 6);
    poly(g, '#d8f1fb', [[26, 54], [44, 14], [56, 14], [38, 54]]);
    [12, 86].forEach((x) => fill(g, '#b8322b', x, 58, 2, 50));
    fill(g, '#ffffff', 0, 60, 100, 12);
    disc(g, YELLOW, 50, 76, 17);
    disc(g, RED, 50, 76, 14);
    say(g, '1', '#ffffff', 50, 67, 18);
    [26, 74].forEach((x) => fill(g, STEEL, x - 7, 88, 14, 4));
    for (let i = -1; i < 7; i++) poly(g, YELLOW, [[i * 18, 122], [i * 18 + 9, 122], [i * 18 + 19, 108], [i * 18 + 10, 108]]);
  })],
  truckface: [0, sized(130, 122, (g) => {
    fill(g, RED, 0, 0, 130, 122);
    rounded(g, INK, 8, 8, 114, 48, 8);
    rounded(g, '#a9dcf0', 12, 12, 106, 40, 6);
    poly(g, '#d8f1fb', [[22, 52], [44, 12], [58, 12], [36, 52]]);
    // The dog drives
    spottedDog(g, 88, 42, 0.42, false);
    [40, 92].forEach((x) => path(g, INK, [[x, 53], [x + 16, 40]], 2));
    rounded(g, '#ffffff', 34, 62, 62, 17, 4);
    say(g, 'FIRE', RED, 65, 65, 11);
    fill(g, STEEL, 36, 84, 58, 18);
    for (let i = 0; i < 7; i++) fill(g, '#6f7d8f', 40 + i * 7.6, 86, 3.6, 14);
    fill(g, '#dfe5ea', 0, 106, 130, 16);
    fill(g, '#9fabb8', 0, 112, 130, 3);
  })],
  rungs: [0, sized(62, 30, (g) => {
    fill(g, '#c23a2a', 0, 0, 62, 30);
    fill(g, '#eef2f6', 4, 10, 54, 9);
    [0, 53].forEach((x) => fill(g, '#dfe5ea', x, 0, 9, 30));
  })],
  coatlockers: [0, sized(90, 200, (g) => {
    fill(g, '#ffe08a', 0, 0, 90, 200);
    fill(g, '#c98a1c', 0, 0, 5, 200);
    fill(g, '#c98a1c', 85, 0, 5, 200);
    fill(g, '#c98a1c', 0, 46, 90, 6);
    // A helmet, a coat and boots
    disc(g, RED, 45, 32, 22, 19);
    fill(g, '#ffe08a', 14, 38, 62, 8);
    rounded(g, '#b8322b', 14, 34, 62, 9, 4);
    poly(g, YELLOW, [[38, 20], [52, 20], [50, 34], [45, 39], [40, 34]]);
    fill(g, STEEL, 42, 52, 6, 12);
    poly(g, '#3d4152', [[32, 62], [58, 62], [74, 76], [78, 128], [66, 130], [64, 146], [26, 146], [24, 130], [12, 128], [16, 76]]);
    [96, 132].forEach((y) => (fill(g, YELLOW, 24, y, 42, 9), fill(g, STEEL, 24, y + 3, 42, 3)));
    sides.forEach((a) => fill(g, YELLOW, 45 + a * 27 - 6, 114, 12, 7));
    fill(g, '#dfe5ea', 43, 64, 4, 82);
    sides.forEach((a) => (rounded(g, INK, 45 + a * 17 - 9, 156, 18, 36, 4), disc(g, INK, 45 + a * 21, 188, 14, 7), fill(g, YELLOW, 45 + a * 17 - 9, 162, 18, 5)));
  })],
  landingmat: [0, (g) => {
    fill(g, RED);
    disc(g, '#ffffff', 128, 128, 92);
    disc(g, RED, 128, 128, 66);
    sides.forEach((a) => (disc(g, YELLOW, 128 + a * 21, 120, 14, 25), disc(g, YELLOW, 128 + a * 21, 158, 11, 10)));
  }],
  hosewall: [0, sized(150, 170, (g) => {
    fill(g, '#f3dcc6', 0, 0, 150, 170);
    [[40, 48], [110, 48]].forEach(([x, y], i) => {
      [[34, '#e6c25a'], [28, '#c99a34'], [23, '#e6c25a'], [17, '#c99a34'], [12, '#e6c25a'], [7, '#f3dcc6']].forEach(([r, c]) => disc(g, i ? { '#e6c25a': '#e0675a', '#c99a34': '#b8402f' }[c] ?? c : c, x, y, r));
      fill(g, INK, x - 3, y - 14, 6, 10);
      path(g, i ? '#e0675a' : '#e6c25a', [[x + 30, y + 10], [x + 31, y + 40]], 6);
      poly(g, GOLD, [[x + 27, y + 40], [x + 35, y + 40], [x + 39, y + 54], [x + 23, y + 54]]);
    });
    // An axe and an extinguisher
    path(g, '#8a5532', [[22, 160], [66, 116]], 7);
    poly(g, RED, [[54, 108], [74, 128], [84, 104], [80, 98]]);
    poly(g, STEEL, [[84, 104], [80, 98], [76, 88], [92, 104]]);
    rounded(g, RED, 104, 122, 26, 42, 7);
    fill(g, '#ffffff', 104, 136, 26, 13);
    fill(g, INK, 113, 112, 8, 10);
    path(g, INK, [[118, 114], [134, 114], [138, 132]], 4);
  })],
  firedogposter: [0, sized(190, 165, (g) => {
    fill(g, '#8fd0ee', 0, 0, 190, 165);
    for (let k = 0; k < 12; k++) poly(g, '#a9dcf5', [[128, 84], [128 + Math.cos(k * 0.5236) * 200, 84 + Math.sin(k * 0.5236) * 200], [128 + Math.cos(k * 0.5236 + 0.26) * 200, 84 + Math.sin(k * 0.5236 + 0.26) * 200]]);
    spottedDog(g, 130, 96, 1.16);
    [['STOP', RED], ['DROP', ORANGE], ['ROLL', GREEN]].forEach(([t, c], i) => (rounded(g, '#ffffff', 9, 18 + i * 45, 66, 36, 7), say(g, t, c, 42, 26 + i * 45, 20)));
  })],
  townmap: [0, sized(220, 145, (g) => {
    fill(g, '#cfe3a6', 0, 0, 220, 145);
    path(g, '#8fcfee', [[-6, 30], [40, 38], [70, 20], [120, 26], [160, 12], [226, 20]], 13);
    [[[-6, 74], [226, 74]], [[62, -6], [62, 151]], [[150, 30], [150, 151]], [[62, 116], [226, 116]]].forEach((l) => path(g, '#ffffff', l, 11));
    [[22, 58, '#ffd6c9'], [40, 58, '#ffe49a'], [86, 58, '#c9b3ee'], [108, 58, '#ff9a86'], [130, 58, '#ffe49a'], [176, 58, '#bfe0f6'], [200, 58, '#ffd6c9'], [22, 100, '#d5efb4'], [40, 100, '#bfe0f6'], [176, 102, '#ffe9bf'], [200, 102, '#d5efb4'], [20, 134, '#ffd6c9'], [42, 134, '#ffe49a'], [84, 136, '#bfe0f6'], [108, 136, '#ffd6c9'], [130, 136, '#d5efb4']].forEach(([x, y, c]) => (fill(g, c, x - 7, y - 10, 14, 10), poly(g, '#b8574a', [[x - 9, y - 9], [x, y - 18], [x + 9, y - 9]])));
    fill(g, '#9cc76a', 74, 84, 66, 26);
    [[84, 96], [100, 102], [116, 95], [130, 101]].forEach(([x, y], i) => disc(g, LEAVES[i], x, y, 6));
    [[180, 38], [198, 42], [100, 44], [14, 14], [160, 136]].forEach(([x, y], i) => disc(g, i % 2 ? GREEN : ORANGE, x, y, 6));
    // You are here
    poly(g, RED, [[96, 40], [120, 40], [108, 62]]);
    disc(g, RED, 108, 34, 13);
    disc(g, '#ffffff', 108, 34, 6);
    say(g, 'ACORN HILL', INK, 178, 124, 9, 68);
  })],
  catboard: [0, sized(190, 155, (g) => {
    fill(g, '#e2b980', 0, 0, 190, 155);
    say(g, 'CATS SAVED', '#5d3620', 95, 9, 15, 160);
    [[34, 58, ORANGE, '#ffffff'], [95, 58, '#7f8a9a', '#ffe08a'], [156, 58, '#3d3f4d', '#ffc2d4'], [34, 118, '#fff3da', '#a9dcf0'], [95, 118, '#c98a5a', '#d5efb4']].forEach(([x, y, c, back], i) => {
      fill(g, '#ffffff', x - 27, y - 27, 54, 54);
      fill(g, back === '#ffffff' ? '#ffd6c9' : back, x - 23, y - 23, 46, 46);
      catFace(g, c, x, y + 6, 0.58);
      disc(g, i % 2 ? RED : BLUE, x, y - 26, 3.4);
    });
    rounded(g, RED, 130, 92, 52, 52, 8);
    say(g, '27', '#ffffff', 156, 104, 28);
  })],
  firesign: [0, sized(290, 60, (g) => {
    fill(g, '#ffffff', 0, 0, 290, 60);
    fill(g, RED, 4, 4, 282, 52);
    [30, 260].forEach((x) => (disc(g, '#ffffff', x, 30, 20), flame(g, x, 33, 0.48)));
    say(g, 'FIRE STATION', '#ffffff', 145, 18, 24, 182);
  })],
  firewindow: [0, sized(190, 145, (g) => {
    fill(g, '#ffe3a6', 0, 0, 190, 145);
    fill(g, '#e9b98a', 0, 116, 190, 29);
    // The pole, a coat on a hook, and the dog who waits for a call
    fill(g, GOLD, 30, 0, 8, 126);
    disc(g, RED, 34, 126, 24, 7);
    fill(g, '#8a5532', 128, 26, 54, 6);
    poly(g, '#3d4152', [[146, 32], [166, 32], [178, 42], [180, 92], [132, 92], [134, 42]]);
    [62, 82].forEach((y) => fill(g, YELLOW, 133, y, 46, 6));
    spottedDog(g, 88, 90, 0.92);
    rounded(g, RED, 40, 131, 96, 14, 6);
  })],

  // ---- Main Street
  townroad: [0, sized(309, 170, (g) => {
    fill(g, '#6b7280', 0, 0, 309, 170);
    [[40, 40], [130, 130], [220, 30], [280, 120], [70, 110]].forEach(([x, y]) => disc(g, '#757d8c', x, y, 24, 10));
    [6, 158].forEach((y) => fill(g, '#f3f4f6', 0, y, 309, 6));
    [30, 184].forEach((x) => fill(g, YELLOW, x, 80, 94, 10));
    disc(g, '#565d6b', 154, 40, 20);
    disc(g, '#7f8898', 154, 40, 15);
    [-8, 0, 8].forEach((a) => fill(g, '#565d6b', 143, 38.4 + a, 22, 3));
  })],
  crosswalk: [0, sized(160, 166, (g) => {
    fill(g, '#6b7280', 0, 0, 160, 166);
    [8, 40, 72, 104, 136].forEach((y) => fill(g, '#ffffff', 6, y, 148, 20));
  })],
  acornday: [0, sized(240, 120, (g) => {
    fill(g, '#ffe3a3', 0, 0, 240, 120);
    fill(g, ORANGE, 0, 92, 240, 28);
    [[16, 20, RED, 0.3], [222, 18, ORANGE, -0.4], [20, 74, YELLOW, 1.2], [220, 76, RED, 2]].forEach(([x, y, c, a]) => maple(g, c, x, y, 0.5, a));
    squirrel(g, 50, 56, 0.5, { flip: -1 });
    [92, 208].forEach((x, i) => pumpkin(g, x, 86, 0.42, !i));
    say(g, 'ACORN', '#8a4b2a', 148, 14, 24);
    say(g, 'DAY', RED, 148, 44, 34);
    say(g, 'TODAY!', '#ffffff', 120, 99, 14);
  })],
  streetbanner: [0, sized(232, 56, (g) => {
    fill(g, '#ffffff', 0, 0, 232, 56);
    fill(g, ORANGE, 0, 5, 232, 46);
    [26, 206].forEach((x, i) => (maple(g, i ? RED : YELLOW, x, 26, 0.5, i ? -0.3 : 0.3), acorn(g, x, 33, 0.38)));
    say(g, 'ACORN FEST', '#ffffff', 116, 17, 23, 140);
  })],
  lostacorn: [0, sized(130, 110, (g) => {
    fill(g, '#e2b980', 0, 0, 130, 110);
    fill(g, '#ffffff', 28, 8, 74, 96);
    disc(g, RED, 65, 10, 3.6);
    say(g, 'LOST', RED, 65, 18, 17);
    acorn(g, 65, 64, 0.62);
    say(g, 'MY LUNCH', INK, 65, 89, 9, 60);
    [[5, 14, 18, 24, YELLOW], [6, 58, 17, 28, '#a9dcf0'], [108, 20, 17, 26, PINK], [107, 66, 18, 24, LIME]].forEach(([x, y, w, h, c]) => (fill(g, c, x, y, w, h), [0, 1, 2].forEach((i) => fill(g, 'rgba(0,0,0,0.3)', x + 3, y + 6 + i * 5, w - 6, 1.8)), disc(g, BLUE, x + w / 2, y + 1, 2.2)));
  })],
  washsign: [0, sized(260, 62, (g) => {
    fill(g, BLUE, 0, 0, 260, 62);
    [[16, 16, 11], [34, 46, 9], [236, 14, 9], [248, 38, 7]].forEach(([x, y, r]) => bubble(g, x, y, r, '#8ed8f2'));
    rubberDuck(g, 40, 31, 0.38);
    say(g, 'CAR WASH', '#ffffff', 136, 18, 25, 134);
    autoPic(g, YELLOW, 226, 46, 0.4);
  })],
  bubblewindow: [0, sized(240, 140, (g) => {
    fill(g, '#cdeffb', 0, 0, 240, 140);
    fill(g, '#7fa9c6', 0, 112, 240, 28);
    [[18, RED], [214, SKY]].forEach(([x, c]) => { for (let i = 0; i < 7; i++) (fill(g, c, x - 16, i * 17, 34, 13), fill(g, c === RED ? '#f0675a' : '#b9e6f7', x - 10, i * 17 + 13, 22, 4)); });
    autoPic(g, PINK, 118, 98, 1.12);
    [[66, 66, 15], [92, 54, 18], [122, 48, 20], [152, 56, 16], [172, 74, 13], [58, 92, 11], [184, 98, 10]].forEach(([x, y, r]) => disc(g, '#ffffff', x, y, r));
    [[50, 26, 12], [146, 20, 9], [184, 32, 14], [96, 16, 7]].forEach(([x, y, r]) => bubble(g, x, y, r, '#a5e3f4'));
  })],
  washprices: [0, sized(180, 160, (g) => {
    fill(g, YELLOW, 0, 0, 180, 160);
    fill(g, '#ffffff', 7, 7, 166, 146);
    [['WASH', '5'], ['WAX', '8'], ['DUCK', 'FREE']].forEach(([t, p], i) => {
      fill(g, [BLUE, TEAL, RED][i], 7, 10 + i * 48, 166, 40);
      say(g, t, '#ffffff', 82, 21 + i * 48, 18);
      say(g, p, '#ffe08a', 143, 21 + i * 48, 18, 42);
    });
    autoPic(g, YELLOW, 27, 28, 0.32);
    star(g, '#ffffff', 27, 78, 13, 4);
    rubberDuck(g, 27, 126, 0.3);
  })],
  pickupside: [0, sized(250, 42, (g) => {
    fill(g, TEAL, 0, 0, 250, 42);
    fill(g, '#ffffff', 0, 14, 250, 7);
    [44, 206].forEach((x) => disc(g, '#1c6f6c', x, 42, 27));
    [96, 154].forEach((x) => fill(g, '#1c6f6c', x, 0, 2, 42));
    [104, 142].forEach((x) => fill(g, STEEL, x - 1, 6, 9, 3));
    say(g, 'FARM', '#ffffff', 125, 26, 11);
  })],
  pickupface: [0, sized(110, 42, (g) => {
    fill(g, TEAL, 0, 0, 110, 42);
    [16, 94].forEach((x) => (disc(g, STEEL, x, 15, 11), disc(g, '#fff2b0', x, 15, 8)));
    rounded(g, STEEL, 32, 6, 46, 18, 5);
    for (let i = 0; i < 5; i++) fill(g, '#5d6675', 37 + i * 8, 9, 4, 12);
    fill(g, '#e4e9ee', 0, 30, 110, 8);
    fill(g, YELLOW, 42, 28, 26, 11);
    say(g, 'PIE', INK, 55, 30.5, 6);
  })],
  pickupback: [0, sized(110, 42, (g) => {
    fill(g, TEAL, 0, 0, 110, 42);
    [10, 100].forEach((x) => fill(g, RED, x - 5, 6, 10, 15));
    say(g, 'PUMPKINS', '#ffffff', 55, 8, 11, 66);
    fill(g, '#e4e9ee', 0, 30, 110, 8);
  })],
  donutvan: [0, sized(190, 126, (g) => {
    fill(g, PINK, 0, 0, 190, 126);
    fill(g, '#fff6e0', 32, 30, 126, 50);
    fill(g, '#8a5532', 32, 53, 126, 4);
    [[52, RED], [80, '#ffffff'], [108, '#8a4a2a'], [138, YELLOW]].forEach(([x, c], i) => (donut(g, x, 42, 10, c, '#fff6e0'), donut(g, x, 68, 10, [PURPLE, YELLOW, RED, '#ffffff'][i], '#fff6e0')));
    for (let i = 0; i < 9; i++) (fill(g, i % 2 ? '#ffffff' : RED, 25 + i * 15.6, 16, 15.7, 11), disc(g, i % 2 ? '#ffffff' : RED, 32.8 + i * 15.6, 27, 7.8, 5));
    say(g, 'DONUTS', '#ffffff', 95, 91, 20);
    [41, 149].forEach((x) => disc(g, '#d9607f', x, 130, 27, 18));
  })],
  vanback: [0, sized(114, 126, (g) => {
    fill(g, PINK, 0, 0, 114, 126);
    donut(g, 57, 48, 34, '#ffffff', PINK);
    fill(g, '#d9607f', 56, 0, 2, 12);
    fill(g, '#d9607f', 56, 84, 2, 28);
    [12, 102].forEach((x) => fill(g, RED, x - 6, 88, 12, 16));
    say(g, 'YUM', '#ffffff', 57, 90, 14);
    fill(g, '#e4e9ee', 0, 112, 114, 10);
  })],
  vancab: [0, sized(60, 86, (g) => {
    fill(g, PINK, 0, 0, 60, 86);
    rounded(g, '#a9dcf0', 8, 7, 44, 36, 6);
    poly(g, '#d8f1fb', [[18, 43], [30, 7], [38, 7], [26, 43]]);
    fill(g, '#ffffff', 0, 50, 60, 7);
    fill(g, STEEL, 24, 62, 12, 4);
  })],
  vanface: [0, sized(114, 86, (g) => {
    fill(g, PINK, 0, 0, 114, 86);
    rounded(g, '#a9dcf0', 8, 6, 98, 38, 8);
    poly(g, '#d8f1fb', [[22, 44], [40, 6], [54, 6], [36, 44]]);
    [18, 96].forEach((x) => (disc(g, '#ffffff', x, 58, 11), disc(g, '#fff2b0', x, 58, 8)));
    path(g, '#ffffff', [[38, 55], [47, 62], [57, 64], [67, 62], [76, 55]], 5);
    fill(g, '#e4e9ee', 0, 73, 114, 9);
  })],
  townclock: [0, (g) => {
    fill(g, GOLD);
    disc(g, '#fffbe8', 128, 128, 112);
    for (let i = 0; i < 12; i++) {
      const [c, s] = [Math.cos(i * 0.5236), Math.sin(i * 0.5236)];
      path(g, INK, [[128 + c * (i % 3 ? 94 : 84), 128 + s * (i % 3 ? 94 : 84)], [128 + c * 102, 128 + s * 102]], i % 3 ? 6 : 11);
    }
    path(g, INK, [[128, 128], [172, 100]], 15);
    path(g, INK, [[128, 128], [78, 74]], 10);
    disc(g, RED, 128, 128, 13);
  }],
});

// Fruit and vegetables in a crate or on a shelf: a few round ones on top of each other
const heap = (g, c, x, y, r, n = 3) => {
  for (let row = 0; row < n; row++) for (let i = 0; i < n - row; i++) {
    const [a, b] = [x + (i - (n - row - 1) / 2) * r * 1.9, y - r - row * r * 1.62];
    disc(g, c, a, b, r);
    disc(g, 'rgba(255,255,255,0.4)', a - r * 0.35, b - r * 0.35, r * 0.24);
  }
};
const bottle = (g, c, x, y, s = 1, top = '#ffffff') => {
  rounded(g, c, x - 9 * s, y - 34 * s, 18 * s, 34 * s, 4 * s);
  poly(g, c, put([[-9, -30], [-4, -44], [4, -44], [9, -30]], x, y, s));
  fill(g, top, x - 5 * s, y - 50 * s, 10 * s, 8 * s);
};
const can = (g, c, x, y, s = 1) => {
  fill(g, c, x - 11 * s, y - 28 * s, 22 * s, 28 * s);
  [0, 25].forEach((b) => fill(g, STEEL, x - 11 * s, y - (28 - b) * s, 22 * s, 3 * s));
  disc(g, '#ffffff', x, y - 14 * s, 7 * s);
  disc(g, c, x, y - 14 * s, 3.6 * s);
};
const loafPic = (g, x, y, s = 1, c = '#c9833c') => {
  rounded(g, c, x - 26 * s, y - 22 * s, 52 * s, 22 * s, 7 * s);
  disc(g, c, x, y - 18 * s, 26 * s, 12 * s);
  [-13, 0, 13].forEach((a) => path(g, '#f0c884', put([[a - 3, -25], [a + 3, -16]], x, y, s), 4 * s));
};
// The head of a pigeon that brings the mail, from the front
const pigeon = (g, x, y, s = 1, hat = true) => {
  disc(g, '#8fa3bf', x, y + 34 * s, 34 * s, 32 * s);
  disc(g, '#7fb8a8', x, y + 13 * s, 21 * s, 14 * s);
  disc(g, '#7288a8', x, y - 6 * s, 25 * s, 24 * s);
  stare(g, x, y - 10 * s, s, 11, 5.4);
  poly(g, ORANGE, put([[-8, -2], [8, -2], [0, 13]], x, y, s));
  if (!hat) return;
  disc(g, BLUE, x, y - 26 * s, 24 * s, 13 * s);
  rounded(g, '#1f4f96', x - 27 * s, y - 27 * s, 54 * s, 8 * s, 4 * s);
  letterPic(g, x, y - 33 * s, 15 * s, 10 * s);
};
const lionFace = (g, x, y, s = 1, mane = '#b8652a') => {
  for (let i = 0; i < 14; i++) disc(g, mane, x + Math.cos(i * 0.4488) * 34 * s, y + Math.sin(i * 0.4488) * 34 * s, 13 * s);
  disc(g, mane, x, y, 34 * s);
  sides.forEach((a) => disc(g, '#e8a94a', x + a * 23 * s, y - 23 * s, 9 * s));
  disc(g, '#e8a94a', x, y, 28 * s, 27 * s);
  disc(g, '#f7dca8', x, y + 11 * s, 14 * s, 11 * s);
  stare(g, x, y - 6 * s, s, 11, 5);
  poly(g, '#8a4b2a', put([[-6, 3], [6, 3], [0, 10]], x, y, s));
  smile(g, INK, x, y + 11 * s, 8 * s, 0.7);
};
const sheepFace = (g, x, y, s = 1, wool = '#ffffff') => {
  [[0, -34, 21], [-22, -26, 18], [22, -26, 18], [-34, -4, 16], [34, -4, 16], [-28, 16, 13], [28, 16, 13]].forEach(([a, b, r]) => disc(g, wool, x + a * s, y + b * s, r * s));
  sides.forEach((a) => disc(g, '#4a4650', x + a * 28 * s, y + 2 * s, 12 * s, 6 * s, a * 0.4));
  disc(g, '#4a4650', x, y + 6 * s, 21 * s, 27 * s);
  disc(g, wool, x, y - 21 * s, 18 * s, 10 * s);
  stare(g, x, y - 1 * s, s, 10, 4.8);
  smile(g, '#ffffff', x, y + 15 * s, 7 * s, 0.7);
};
const airTree = (g, c, x, y, s = 1) => {
  path(g, '#ffffff', put([[0, -46], [0, -62]], x, y, s), 2.6 * s);
  fill(g, '#7a4a2e', x - 5 * s, y + 24 * s, 10 * s, 12 * s);
  [[-46, 15], [-26, 21], [-6, 27]].forEach(([b, w]) => poly(g, c, put([[0, b], [w, b + 32], [-w, b + 32]], x, y, s)));
};

addPatterns({
  // ---- the backyard and the town square
  sunsheet: [0, (g) => {
    fill(g, '#8fd0ee');
    sun(g, YELLOW, 128, 112, 50);
    stare(g, 128, 104, 2, 10, 4.6);
    smile(g, INK, 128, 120, 20, 0.7);
    [[32, 214], [226, 222], [34, 30], [226, 34]].forEach(([x, y]) => cloud(g, x, y, 0.9));
  }],
  trampoline: [0, (g) => {
    fill(g, BLUE);
    disc(g, '#2a2f3d', 128, 128, 96);
    star(g, YELLOW, 128, 128, 58);
    for (let i = 0; i < 16; i++) path(g, '#ffffff', [[128 + Math.cos(i * 0.3927) * 98, 128 + Math.sin(i * 0.3927) * 98], [128 + Math.cos(i * 0.3927) * 112, 128 + Math.sin(i * 0.3927) * 112]], 6);
  }],
  picniccloth: [0, sized(150, 74, (g) => {
    fill(g, '#ffffff', 0, 0, 150, 74);
    for (let i = 0; i < 10; i++) for (let k = 0; k < 5; k++) if (i % 2 || k % 2) fill(g, i % 2 && k % 2 ? RED : '#f2a39b', i * 15, k * 14.8, 15, 14.8);
    [[24, 18], [24, 56], [126, 18], [126, 56]].forEach(([x, y], i) => {
      disc(g, '#ffffff', x, y, 13);
      if (i % 2) (poly(g, '#ff6f61', put([[-9, -4], [9, -4], [0, 9]], x, y)), path(g, GREEN, put([[-9, -5], [9, -5]], x, y), 3), [[-3, 0], [3, 0]].forEach(([a, b]) => disc(g, INK, x + a, y + b, 1.2)));
      else (poly(g, '#f0c884', put([[-9, 7], [9, 7], [9, -9]], x, y)), poly(g, LIME, put([[-7, 6], [8, 6], [8, -7]], x, y)), poly(g, '#f8dca8', put([[-4, 6], [8, 6], [8, -5]], x, y)));
    });
  })],
  soil: [0, (g) => {
    fill(g, '#6b4526');
    [32, 96, 160, 224].forEach((y) => fill(g, '#7f5531', 0, y - 14, N, 28));
    const r = dice(8);
    for (let i = 0; i < 40; i++) disc(g, i % 2 ? '#563619' : '#96683f', r() * N, r() * N, 5, 4);
  }],
  grocerback: [0, sized(160, 70, (g) => {
    fill(g, GREEN, 0, 0, 160, 70);
    fill(g, CREAM, 6, 6, 148, 58);
    applePic(g, RED, 27, 38, 0.66);
    say(g, 'GROCERY', GREEN, 88, 16, 15, 84);
    say(g, 'STORE', ORANGE, 82, 39, 15);
    arrow(g, RED, 134, 47, 0.52);
  })],
  tireface: [0, (g) => {
    fill(g, '#33363f');
    disc(g, '#4d515e', 128, 128, 112);
    disc(g, '#33363f', 128, 128, 94);
    disc(g, YELLOW, 128, 128, 66);
    stare(g, 128, 114, 3.4, 7, 3.6);
    smile(g, INK, 128, 136, 34, 0.7);
  }],
  monumenttop: [0, (g) => {
    fill(g, '#d9dde3');
    [[112, '#b3bac4'], [104, '#e6e9ee'], [96, '#b3bac4'], [90, '#d9dde3']].forEach(([r, c]) => disc(g, c, 128, 128, r));
    for (let i = 0; i < 12; i++) disc(g, GOLD, 128 + Math.cos(i * 0.5236) * 104, 128 + Math.sin(i * 0.5236) * 104, 5);
  }],
  monumentplaque: [0, frontal(sized(176, 40, (g) => {
    fill(g, '#d9dde3', 0, 0, 176, 40);
    [44, 132].forEach((x) => star(g, '#b3bac4', x, 20, 9));
    rounded(g, GOLD, 54, 5, 68, 30, 4);
    say(g, 'SIR NUTTY', '#6b4a1c', 88, 11, 7, 58);
    say(g, 'BEST MAYOR', '#6b4a1c', 88, 23, 6, 58);
    [0, 176].forEach((x) => (acorn(g, x, 21, 0.36), sides.forEach((a) => leaf(g, '#b3bac4', x + a * 12, 30, 16, 4, a > 0 ? -0.7 : Math.PI + 0.7))));
  }))],
  acorncap: [0, (g) => {
    fill(g, '#6b4526');
    for (let row = 0; row < 8; row++) for (let i = -1; i < 9; i++) {
      const [x, y] = [i * 32 + (row % 2) * 16, row * 34];
      disc(g, '#4f3018', x, y + 3, 17, 25);
      disc(g, row % 2 ? '#8f6238' : '#a3713f', x, y, 15, 22);
    }
  }],
  piesign: [0, sized(122, 36, (g) => {
    fill(g, CREAM, 0, 0, 122, 36);
    [18, 104].forEach((x) => pieSlice(g, x, 18, 0.27));
    say(g, 'PIE', RED, 61, 8, 20);
  })],
  stallpumpkins: [0, sized(170, 85, (g) => {
    fill(g, '#d99a5a', 0, 0, 170, 85);
    for (let i = 0; i < 9; i++) fill(g, '#b87a40', i * 21.25 - 1, 0, 2, 85);
    [[26, 62, 0.72], [144, 62, 0.72], [85, 64, 0.76]].forEach(([x, y, s], i) => pumpkin(g, x, y, s, i > 1));
    [[56, 70, 0.42], [116, 70, 0.42]].forEach(([x, y, s]) => pumpkin(g, x, y, s));
    say(g, 'HOT CIDER', '#ffffff', 85, 8, 13, 116);
  })],
  ciderrack: [0, sized(170, 210, (g) => {
    fill(g, '#d99a5a', 0, 0, 170, 210);
    for (let i = 0; i < 9; i++) fill(g, '#c98a48', i * 21.25 - 1, 0, 2, 210);
    [84, 144, 202].forEach((y) => fill(g, '#7a4a2e', 0, y, 170, 8));
    // Pies, cider and apples
    [[36, '#c9303c'], [85, '#7b4fb5'], [134, '#e08a2e']].forEach(([x, c]) => pieRound(g, x, 58, 23, c));
    [20, 46, 72, 98, 124, 150].forEach((x, i) => bottle(g, i % 2 ? '#d98a2e' : '#b8621c', x, 144, 0.98, i % 2 ? RED : GREEN));
    [[34, RED], [85, LIME], [136, RED]].forEach(([x, c]) => heap(g, c, x, 202, 8.6, 3));
    say(g, 'SWEET', '#ffffff', 85, 10, 14);
  })],
  pietop: [0, (g) => {
    fill(g, '#c9303c');
    [32, 96, 160, 224].forEach((a) => (fill(g, '#e0a552', a - 13, 0, 26, N), fill(g, '#e9b566', 0, a - 13, N, 26)));
    [32, 96, 160, 224].forEach((x, i) => [32, 96, 160, 224].forEach((y, k) => (i + k) % 2 && fill(g, '#e0a552', x - 13, y - 20, 26, 40)));
  }],
  strawbale: [0, (g) => {
    fill(g, '#f0cf6a');
    const r = dice(19);
    for (let i = 0; i < 70; i++) {
      const [x, y, a] = [r() * N, r() * N, (r() - 0.5) * 0.7];
      wrap(g, () => path(g, ['#fbe59a', '#d9ae44', '#e6bd55'][i % 3], [[x - Math.cos(a) * 26, y - Math.sin(a) * 26], [x + Math.cos(a) * 26, y + Math.sin(a) * 26]], 6));
    }
    [62, 194].forEach((x) => fill(g, '#c4552f', x - 5, 0, 10, N));
  }],
  ribbonface: [0, (g) => {
    fill(g, BLUE);
    disc(g, '#ffffff', 128, 128, 88);
    disc(g, GOLD, 128, 128, 76);
    say(g, '1', '#ffffff', 128, 76, 104);
  }],
  welcomesign: [0, sized(190, 150, (g) => {
    fill(g, '#3f7f4a', 0, 0, 190, 150);
    fill(g, CREAM, 5, 5, 180, 140);
    fill(g, '#3f7f4a', 9, 9, 172, 132);
    disc(g, '#8fd0ee', 52, 90, 40);
    fill(g, '#3f7f4a', 9, 128, 90, 13);
    squirrel(g, 48, 88, 0.5);
    [[22, 25, RED, 0.3], [168, 25, ORANGE, -0.4]].forEach(([x, y, c, a]) => maple(g, c, x, y, 0.26, a));
    say(g, 'WELCOME TO', '#ffffff', 95, 19, 13, 116);
    say(g, 'ACORN', YELLOW, 137, 54, 21, 78);
    say(g, 'HILL', YELLOW, 137, 82, 21, 78);
    say(g, '2741 NUTS', '#ffffff', 137, 116, 9, 70);
  })],
  barbersign: [0, sized(250, 72, (g) => {
    fill(g, '#ffffff', 0, 0, 250, 72);
    for (let i = -1; i < 17; i++) [[0, 9], [63, 72]].forEach(([a, b]) => poly(g, i % 2 ? BLUE : RED, [[i * 16, b], [i * 16 + 9, b], [i * 16 + 18, a], [i * 16 + 9, a]]));
    [30, 220].forEach((x, i) => snips(g, RED, '#ffffff', x, 36, 0.46, i ? -0.35 : 0.35));
    say(g, 'BARBER', NAVY, 125, 21, 30, 132);
  })],
  barberwindow: [0, sized(115, 135, (g) => {
    fill(g, '#cfe8f7', 0, 0, 115, 135);
    fill(g, '#a9c9e0', 0, 104, 115, 31);
    // Somebody with curlers in
    disc(g, RED, 57, 122, 40, 30);
    lionFace(g, 57, 72, 0.96);
    [[-32, -26], [-14, -40], [14, -40], [32, -26]].forEach(([a, b], i) => (rounded(g, i % 2 ? PINK : LIME, 57 + a - 10, 72 + b - 6, 20, 12, 5), fill(g, '#ffffff', 57 + a - 1, 72 + b - 6, 2, 12)));
    for (let i = 0; i < 6; i++) (fill(g, [RED, '#ffffff', BLUE][i % 3], i * 19.2, 0, 19.2, 12), disc(g, [RED, '#ffffff', BLUE][i % 3], i * 19.2 + 9.6, 12, 9.6, 6));
  })],
  postwindow: [0, sized(150, 135, (g) => {
    fill(g, '#ffe9bf', 0, 0, 150, 135);
    // Holes for letters, and the one who puts them in
    for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) (fill(g, '#c98a4e', 5 + i * 24, 18 + k * 22, 21, 19), (i + k) % 3 && fill(g, ['#ffffff', '#a9dcf0', '#ffc2d4'][(i * 2 + k) % 3], 7 + i * 24, 23 + k * 22, 17, 14));
    pigeon(g, 75, 80, 1.05);
    fill(g, NAVY, 0, 118, 150, 17);
    [[30, 110, RED], [122, 109, BLUE]].forEach(([x, y, c]) => letterPic(g, x, y, 30, 20, '#ffffff', '#b9ae9c', c));
    for (let i = 0; i < 8; i++) (fill(g, i % 2 ? '#ffffff' : BLUE, i * 18.75, 0, 18.8, 11), disc(g, i % 2 ? '#ffffff' : BLUE, i * 18.75 + 9.4, 11, 9.4, 6));
  })],
  postsign: [0, sized(250, 72, (g) => {
    fill(g, NAVY, 0, 0, 250, 72);
    [0, 66].forEach((y) => { for (let i = 0; i < 16; i++) fill(g, i % 2 ? RED : '#ffffff', i * 15.7, y, 15.8, 6); });
    [30, 220].forEach((x) => {
      sides.forEach((a) => [[0, 20], [6, 15]].forEach(([d, l]) => leaf(g, '#8fc4ea', x + a * 11, 32 + d, l, 4, a > 0 ? -0.45 : Math.PI + 0.45)));
      letterPic(g, x, 37, 28, 19, '#ffffff', '#b9ae9c', RED);
    });
    say(g, 'POST OFFICE', '#ffffff', 125, 25, 21, 124);
  })],
  washarrow: [0, sized(130, 80, (g) => {
    fill(g, YELLOW, 0, 0, 130, 80);
    fill(g, BLUE, 5, 5, 120, 70);
    arrow(g, '#ffffff', 32, 40, 0.86, Math.PI);
    say(g, 'WASH', '#ffffff', 90, 14, 14);
    autoPic(g, YELLOW, 90, 54, 0.5, -1);
    [[62, 36, 4], [112, 36, 5], [72, 40, 3]].forEach(([x, y, r]) => bubble(g, x, y, r, '#8ed8f2'));
  })],
  polestripes: [0, slanted([[43, RED], [43, '#ffffff'], [42, BLUE], [43, '#ffffff'], [43, RED], [42, '#ffffff']])],

  // ---- the car wash
  bristles: [0, (g) => {
    for (let i = 0; i < 8; i++) (fill(g, '#d3d3da', i * 32, 0, 32, N), fill(g, '#ffffff', i * 32 + 5, 0, 13, N));
    for (let i = 0; i < 8; i++) fill(g, '#a9a9b4', i * 32, (i % 2) * 40, 4, 180);
    fill(g, 'rgba(0,0,0,0.16)', 0, 0, N, 12);
  }],
  soapside: [0, sized(236, 46, (g) => {
    fill(g, YELLOW, 0, 0, 236, 46);
    fill(g, '#ffffff', 0, 17, 236, 6);
    [44, 194].forEach((x) => disc(g, '#c98a1c', x, 42, 28));
    [82, 150].forEach((x) => fill(g, '#d9a024', x, 0, 2, 46));
    fill(g, INK, 113, 7, 12, 3);
    say(g, 'BUBBLES', RED, 117, 29, 9, 56);
  })],
  soapface: [0, sized(112, 46, (g) => {
    fill(g, YELLOW, 0, 0, 112, 46);
    [18, 94].forEach((x) => (disc(g, '#ffffff', x, 16, 12), disc(g, '#fff2b0', x, 16, 9), disc(g, INK, x, 17, 3.6)));
    path(g, INK, [[38, 18], [46, 25], [56, 27], [66, 25], [74, 18]], 4);
    fill(g, '#e4e9ee', 0, 35, 112, 8);
  })],
  washcurtain: [0, sized(230, 160, (g) => {
    fill(g, '#dff5fd', 0, 0, 230, 160);
    for (let i = 0; i < 10; i++) (fill(g, [BLUE, '#ffffff', '#4fb3e6'][i % 3], i * 23, 14, 21, 132 + (i % 3) * 7), fill(g, 'rgba(0,0,0,0.12)', i * 23 + 16, 14, 5, 132 + (i % 3) * 7));
    fill(g, STEEL, 0, 6, 230, 10);
    [[34, 58, 15], [86, 102, 19], [150, 56, 21], [198, 110, 16], [116, 40, 9], [60, 134, 9], [172, 134, 8]].forEach(([x, y, r]) => bubble(g, x, y, r, '#c9f1fb'));
  })],
  soapmachine: [0, sized(135, 200, (g) => {
    fill(g, '#e9eef3', 0, 0, 135, 200);
    fill(g, BLUE, 0, 0, 135, 34);
    say(g, 'SOAP', '#ffffff', 67, 9, 17);
    // Everything's going around in there
    disc(g, '#9aa6b5', 67, 90, 47);
    disc(g, '#4fb3e6', 67, 90, 39);
    [[52, 76, 13], [84, 84, 16], [62, 108, 15], [88, 112, 9], [44, 98, 8], [72, 66, 8]].forEach(([x, y, r]) => bubble(g, x, y, r, '#c9f1fb'));
    rubberDuck(g, 68, 92, 0.34);
    [[22, RED], [44, YELLOW], [66, GREEN], [88, PURPLE]].forEach(([x, c]) => (disc(g, '#ffffff', x, 154, 9), disc(g, c, x, 154, 6.6)));
    rounded(g, INK, 102, 144, 24, 20, 3);
    say(g, '25', LIME, 114, 149, 10);
    fill(g, TEAL, 0, 172, 135, 28);
    for (let i = 0; i < 6; i++) fill(g, '#1f8583', 10 + i * 20, 178, 14, 16);
    fill(g, '#b7c1cc', 0, 0, 3, 200);
    fill(g, '#b7c1cc', 132, 0, 3, 200);
  })],
  towelbin: [0, sized(170, 58, (g) => {
    fill(g, TEAL, 0, 0, 170, 58);
    [[8, YELLOW, PINK], [63, '#ffffff', SKY], [118, RED, LIME]].forEach(([x, a, c]) => {
      fill(g, '#16706c', x, 8, 44, 42);
      [0, 1, 2, 3].forEach((i) => rounded(g, i % 2 ? a : c, x + 3, 12 + i * 9.4, 38, 8.4, 3.6));
    });
  })],
  towelrolls: [0, sized(170, 62, (g) => {
    fill(g, '#ffffff', 0, 0, 170, 62);
    [[0, YELLOW], [1, SKY], [2, PINK], [3, LIME], [4, ORANGE]].forEach(([i, c]) => {
      rounded(g, c, 8 + i * 32, 8, 26, 46, 8);
      [16, 44].forEach((y) => fill(g, '#ffffff', 8 + i * 32, y, 26, 3));
    });
  })],
  washlane: [0, sized(170, 280, (g) => {
    fill(g, '#54809f', 0, 0, 170, 280);
    [0, 156].forEach((x) => { for (let i = -1; i < 10; i++) poly(g, YELLOW, [[x, i * 32 + 22], [x + 14, i * 32], [x + 14, i * 32 + 16], [x, i * 32 + 38]]); });
    [56, 114].forEach((x) => fill(g, '#dfe5ea', x - 7, 0, 14, 280));
    [64, 150, 236].forEach((y) => arrow(g, '#ffffff', 85, y, 1, Math.PI / 2));
  })],
  washsteps: [0, sized(190, 150, (g) => {
    fill(g, '#ffffff', 0, 0, 190, 150);
    [[0, '#a5e3f4'], [1, '#ffe08a'], [2, '#ffc2d4']].forEach(([i, c]) => {
      fill(g, c, 6 + i * 61, 38, 56, 106);
      disc(g, BLUE, 34 + i * 61, 54, 11);
      say(g, String(i + 1), '#ffffff', 34 + i * 61, 48, 12);
    });
    say(g, 'SOAP RINSE DRY', BLUE, 95, 13, 13, 170);
    // Soap, water, and a towel
    [[22, 92, 13], [42, 86, 11], [34, 110, 15], [50, 112, 8]].forEach(([x, y, r]) => bubble(g, x, y, r, '#dff5fd', '#4fb3e6'));
    fill(g, STEEL, 82, 72, 26, 9);
    [[86, 98], [95, 92], [104, 98], [90, 118], [100, 116]].forEach(([x, y]) => drop(g, '#2f86cf', x, y, 0.72));
    rounded(g, RED, 138, 78, 36, 48, 5);
    [86, 114].forEach((y) => fill(g, '#ffffff', 138, y, 36, 5));
    star(g, YELLOW, 170, 78, 10, 4);
  })],
  duckcar: [0, sized(190, 130, (g) => {
    fill(g, '#ffd968', 0, 0, 190, 130);
    for (let k = 0; k < 14; k++) poly(g, '#ffe597', [[95, 78], [95 + Math.cos(k * 0.4488) * 160, 78 + Math.sin(k * 0.4488) * 160], [95 + Math.cos(k * 0.4488 + 0.2244) * 160, 78 + Math.sin(k * 0.4488 + 0.2244) * 160]]);
    // Bathtub with wheels, and the duck drives
    rubberDuck(g, 92, 48, 0.8);
    rounded(g, '#ffffff', 30, 66, 130, 34, 16);
    rounded(g, '#dfe5ea', 24, 62, 142, 9, 4);
    [[56, 102], [134, 102]].forEach(([x, y]) => (disc(g, INK, x, y, 16), disc(g, RED, x, y, 8)));
    [[34, 54, 9], [48, 46, 7], [146, 54, 8], [158, 44, 6], [24, 38, 5]].forEach(([x, y, r]) => bubble(g, x, y, r, '#c9f1fb', '#4fb3e6'));
    say(g, 'HONK!', RED, 158, 14, 12);
  })],
  freshenerboard: [0, sized(140, 150, (g) => {
    fill(g, CREAM, 0, 0, 140, 150);
    fill(g, GREEN, 0, 0, 140, 30);
    say(g, 'SMELLS', '#ffffff', 70, 8, 14);
    [[38, 62, GREEN, 'PINE'], [102, 62, ORANGE, 'PIE'], [38, 118, PINK, 'ROSE'], [102, 118, '#8a7a5a', 'SOCK']].forEach(([x, y, c, t]) => (airTree(g, c, x, y, 0.46), say(g, t, INK, x, y + 20, 9)));
  })],

  // ---- the grocery store
  fruitcrates: [0, sized(96, 62, (g) => {
    fill(g, '#8a5532', 0, 0, 96, 62);
    [3, 23, 43].forEach((y) => fill(g, '#dba96a', 2, y, 92, 16));
    [6, 80].forEach((x) => fill(g, '#c18d50', x, 0, 10, 62));
    rounded(g, '#ffffff', 27, 10, 42, 40, 6);
    applePic(g, RED, 48, 33, 0.52);
  })],
  fruitbeds: [0, sized(484, 60, (g) => {
    [[0, '#7a2a1c'], [1, '#a85a18'], [2, '#a5831f'], [3, '#4a2f72'], [4, '#5f8a2a']].forEach(([i, c]) => {
      fill(g, '#c18d50', i * 96.8, 0, 96.8, 60);
      fill(g, c, i * 96.8 + 4, 4, 88.8, 52);
      for (let k = 0; k < 7; k++) for (let j = 0; j < 4; j++) disc(g, [RED, ORANGE, '#f3d24a', PURPLE, LIME][i], i * 96.8 + 12 + k * 11.2 + (j % 2) * 5.6, 11.5 + j * 12.4, 5.4);
    });
  })],
  grocershelf: [0, sized(120, 142, (g) => {
    shelves(g, 120, 142, '#fff6dc', '#9aa6b5', [42, 90, 136]);
    [[20, RED], [44, GREEN], [68, YELLOW], [92, RED]].forEach(([x, c]) => can(g, c, x + 4, 42, 0.98));
    // Jars and bottles
    [[20, '#c9303c'], [50, '#7b4fb5'], [80, '#e08a2e']].forEach(([x, c]) => (rounded(g, c, x - 11, 58, 24, 32, 5), fill(g, '#ffffff', x - 11, 68, 24, 12), fill(g, STEEL, x - 9, 53, 20, 6)));
    bottle(g, GREEN, 104, 90, 0.78, RED);
    [[8, BLUE, 'RICE'], [44, PINK, 'OATS'], [80, ORANGE, 'NUTS']].forEach(([x, c, t]) => (fill(g, c, x, 100, 32, 36), say(g, t, '#ffffff', x + 16, 107, 7, 26), disc(g, '#ffffff', x + 16, 125, 6)));
  })],
  snackshelf: [0, sized(120, 142, (g) => {
    shelves(g, 120, 142, '#e9f3d8', '#9aa6b5', [42, 90, 136]);
    // Bags of chips, cookies and candy
    [[24, RED], [60, BLUE], [96, YELLOW]].forEach(([x, c]) => (poly(g, c, [[x - 13, 10], [x + 13, 10], [x + 11, 26], [x + 14, 42], [x - 14, 42], [x - 11, 26]]), fill(g, '#ffffff', x - 13, 9, 26, 3), disc(g, '#ffe08a', x, 28, 8, 5.4, 0.4)));
    [[10, PURPLE], [64, TEAL]].forEach(([x, c]) => (fill(g, c, x, 58, 46, 32), [0, 1, 2].forEach((i) => (disc(g, '#d99a4a', x + 10 + i * 13, 74, 6), disc(g, '#5d3620', x + 9 + i * 13, 72, 1.6), disc(g, '#5d3620', x + 12 + i * 13, 76, 1.6)))));
    [[18, PINK], [42, LIME], [66, ORANGE], [90, SKY]].forEach(([x, c]) => (rounded(g, c, x - 9, 104, 24, 32, 9), fill(g, '#ffffff', x - 9, 117, 24, 7)));
  })],
  aisleend: [0, sized(50, 142, (g) => {
    fill(g, GREEN, 0, 0, 50, 142);
    disc(g, '#ffffff', 25, 24, 16);
    say(g, '4', GREEN, 25, 14, 20);
    fill(g, '#ffffff', 6, 50, 38, 84);
    [[60, RED], [82, YELLOW], [104, RED]].forEach(([y, c]) => [15, 35].forEach((x) => can(g, c, x, y + 22, 0.68)));
  })],
  dairyfridge: [0, sized(180, 200, (g) => {
    fill(g, '#ffffff', 0, 0, 180, 200);
    [6, 93].forEach((x) => {
      fill(g, '#b9e2f3', x, 8, 81, 150);
      [54, 104, 152].forEach((y) => fill(g, '#ffffff', x, y, 81, 5));
    });
    fill(g, '#7f8a9a', 86, 60, 3, 50);
    fill(g, '#7f8a9a', 91, 60, 3, 50);
    // Milk, cheese, eggs and juice
    [18, 42, 66].forEach((x, i) => (fill(g, '#ffffff', x - 8, 24, 18, 30), poly(g, i % 2 ? RED : BLUE, [[x - 8, 24], [x + 1, 13], [x + 10, 24]]), disc(g, i % 2 ? RED : BLUE, x + 1, 39, 6)));
    wedge(g, 104, 54, 30, 24);
    wedge(g, 140, 54, 30, 24, '#ffe08a', '#e3bb4a');
    [16, 34, 52, 70].forEach((x) => (disc(g, '#f3dcc0', x, 92, 7, 9), rounded(g, '#8fa3bf', x - 9, 94, 18, 10, 3)));
    [[108, ORANGE], [132, '#c9303c'], [156, LIME]].forEach(([x, c]) => bottle(g, c, x, 104, 0.8, '#ffffff'));
    [[18, PINK], [40, SKY], [62, YELLOW]].forEach(([x, c]) => (poly(g, c, [[x - 10, 132], [x + 10, 132], [x + 8, 152], [x - 8, 152]]), fill(g, '#ffffff', x - 11, 129, 22, 4)));
    [106, 142].forEach((x) => (rounded(g, YELLOW, x, 134, 28, 18, 3), fill(g, '#ffffff', x, 140, 28, 5)));
    fill(g, '#8fa3bf', 0, 164, 180, 36);
    for (let i = 0; i < 9; i++) fill(g, '#6f86a8', 8 + i * 19, 172, 12, 20);
  })],
  cerealshelf: [0, sized(200, 200, (g) => {
    shelves(g, 200, 200, '#fff0c4', GREEN, [64, 128, 193]);
    const box = (x, y, c, t, draw) => (fill(g, c, x, y - 52, 40, 52), say(g, t, '#ffffff', x + 20, y - 47, 9, 34), disc(g, '#ffffff', x + 20, y - 17, 14), draw(x + 20, y - 17));
    [0, 1, 2].forEach((row) => [0, 1, 2, 3].forEach((i) => {
      const k = (row * 2 + i) % 4;
      box(12 + i * 46, 64 + row * 64.5, [RED, PURPLE, ORANGE, BLUE][k], ['NUTS', 'MOON', 'BUZZ', 'STAR'][k], [
        (x, y) => acorn(g, x, y, 0.24),
        (x, y) => (disc(g, YELLOW, x, y, 9), disc(g, '#ffffff', x + 4, y - 2, 8)),
        (x, y) => (disc(g, YELLOW, x, y, 9, 6), [-4, 1].forEach((a) => fill(g, INK, x + a, y - 5.6, 2.6, 11))),
        (x, y) => star(g, RED, x, y, 10),
      ][k]);
    }));
  })],
  checkoutfront: [0, sized(95, 70, (g) => {
    fill(g, GREEN, 0, 0, 95, 70);
    fill(g, '#ffffff', 6, 8, 83, 54);
    [[14, RED], [30, YELLOW], [46, PURPLE], [62, SKY], [77, ORANGE]].forEach(([x, c], i) => [12, 38].forEach((y, k) => (rounded(g, (i + k) % 2 ? c : RAINBOW[(i + 3 + k) % 8], x - 4, y, 12, 20, 3), fill(g, '#ffffff', x - 4, y + 8, 12, 4))));
  })],
  groceryshopping: [0, sized(64, 194, (g) => {
    fill(g, '#2f3440', 0, 0, 64, 194);
    for (let i = 0; i < 12; i++) fill(g, '#3d4352', 0, i * 17, 64, 2);
    // Things that somebody bought: bananas, milk, carrots, bread
    [-6, 0, 6].forEach((a) => path(g, YELLOW, [[16 + a, 150], [18 + a, 162], [26 + a, 170]], 6));
    rounded(g, '#ffffff', 36, 146, 18, 28, 3);
    disc(g, BLUE, 45, 160, 5);
    rounded(g, '#c9833c', 12, 112, 38, 18, 8);
    [22, 32, 42].forEach((x) => path(g, '#f0c884', [[x - 2, 116], [x + 2, 126]], 3));
    [[18, 88, RED], [32, 92, RED], [46, 86, LIME]].forEach(([x, y, c]) => disc(g, c, x, y, 7.4));
    fill(g, ORANGE, 6, 68, 52, 6);
  })],
  laneone: [0, (g) => {
    fill(g, GREEN);
    disc(g, '#ffffff', 128, 128, 100);
    say(g, '1', GREEN, 128, 66, 124);
  }],
  breadshelf: [0, sized(150, 200, (g) => {
    shelves(g, 150, 200, '#f6dcae', '#8a5532', [58, 122, 193]);
    [[34, '#c9833c'], [84, '#a9632a'], [126, '#d9a04e']].forEach(([x, c], i) => loafPic(g, x, 58, i > 1 ? 0.68 : 0.86, c));
    // Pretzels and buns
    [30, 74, 118].forEach((x) => (path(g, '#a9632a', [[x - 14, 114], [x + 8, 88], [x + 14, 80], [x + 6, 74], [x, 84], [x - 6, 74], [x - 14, 80], [x - 8, 88], [x + 14, 114]], 6), [[-10, 80], [10, 80], [0, 100]].forEach(([a, y]) => disc(g, '#ffffff', x + a, y, 1.8))));
    // Baguettes in a basket
    [[36, -0.22], [52, -0.08], [68, 0.05], [84, 0.18]].forEach(([x, a]) => {
      path(g, '#d9a04e', put([[0, 24], [0, -34]], x, 166, 1, a), 14);
      [-24, -10, 4].forEach((b) => path(g, '#f6dca6', put([[-3, b + 3], [3, b - 3]], x, 166, 1, a), 3));
    });
    poly(g, '#8a5532', [[20, 160], [100, 160], [92, 193], [28, 193]]);
    [168, 180].forEach((y) => fill(g, '#b87a40', 24, y, 72, 4));
    [[122, 184], [122, 168]].forEach(([x, y], i) => (disc(g, '#d9a04e', x - (i ? 0 : 9), y, 11, 8), i || disc(g, '#d9a04e', x + 10, y, 11, 8)));
  })],
  squashposter: [0, sized(190, 135, (g) => {
    fill(g, '#cfe6a8', 0, 0, 190, 135);
    // A squash that's strong
    disc(g, ORANGE, 142, 94, 34, 32);
    disc(g, ORANGE, 142, 58, 20, 28);
    path(g, '#5f7a35', [[142, 32], [146, 22]], 8);
    sides.forEach((a) => path(g, ORANGE, [[142 + a * 28, 84], [142 + a * 44, 74], [142 + a * 38, 54]], 10));
    sides.forEach((a) => disc(g, '#ffa445', 142 + a * 41, 68, 9, 8));
    stare(g, 142, 62, 1, 8, 5);
    smile(g, INK, 142, 74, 9, 0.7);
    [['EAT', RED], ['MORE', ORANGE], ['SQUASH', GREEN]].forEach(([t, c], i) => say(g, t, c, 50, 18 + i * 36, 22, 84));
  })],
  cartsign: [0, sized(140, 130, (g) => {
    fill(g, '#ffffff', 0, 0, 140, 130);
    fill(g, GREEN, 0, 0, 140, 30);
    say(g, 'NO RACING', '#ffffff', 70, 8, 14, 124);
    // A cart that goes too fast
    [48, 60, 72].forEach((y, i) => path(g, '#a9dcf0', [[8 + i * 6, y + 6], [34 + i * 5, y + 6]], 5));
    path(g, INK, [[44, 46], [54, 46], [66, 88], [114, 88]], 5);
    poly(g, STEEL, [[56, 52], [122, 52], [114, 80], [64, 80]]);
    [66, 80, 94, 108].forEach((x) => fill(g, '#ffffff', x, 54, 3, 24));
    [72, 108].forEach((x) => (disc(g, INK, x, 98, 8), disc(g, YELLOW, x, 98, 3.4)));
    [[74, 46, RED], [90, 44, YELLOW], [105, 46, LIME]].forEach(([x, y, c]) => disc(g, c, x, y, 8));
    say(g, 'SLOW!', RED, 70, 111, 13);
  })],
  fruitbanner: [0, sized(300, 90, (g) => {
    fill(g, GREEN, 0, 0, 300, 90);
    for (let i = 0; i < 15; i++) disc(g, '#ffffff', 10 + i * 20, 90, 10, 9);
    applePic(g, RED, 36, 46, 0.92);
    // Grapes
    [[0, 0], [14, 0], [28, 0], [7, 12], [21, 12], [14, 24]].forEach(([a, b]) => disc(g, '#a77fd6', 252 + a, 36 + b, 8));
    path(g, BROWN, [[266, 30], [268, 18]], 4);
    say(g, 'FRESH', '#ffffff', 146, 12, 24);
    say(g, 'TODAY', YELLOW, 146, 45, 24);
  })],
  mooposter: [0, sized(130, 150, (g) => {
    fill(g, '#8fd0ee', 0, 0, 130, 150);
    fill(g, '#93bf52', 0, 110, 130, 40);
    // A cow with a glass
    sides.forEach((a) => (disc(g, '#ffffff', 58 + a * 38, 56, 15, 8, a * 0.4), poly(g, '#e8dcc0', put([[a * 18, -30], [a * 28, -46], [a * 28, -26]], 58, 70))));
    disc(g, '#ffffff', 58, 72, 32, 36);
    disc(g, INK, 40, 58, 12, 15, 0.4);
    disc(g, '#ffb8c8', 58, 96, 25, 16);
    [50, 66].forEach((x) => disc(g, '#d9708a', x, 94, 3.4));
    stare(g, 58, 68, 1, 13, 5);
    smile(g, INK, 58, 101, 9, 0.7);
    poly(g, '#dff5fd', [[94, 78], [118, 78], [114, 116], [98, 116]]);
    poly(g, '#ffffff', [[95, 88], [117, 88], [114, 116], [98, 116]]);
    path(g, RED, [[108, 88], [114, 60]], 4);
    say(g, 'MOO!', '#ffffff', 65, 10, 20);
    say(g, 'MILK', '#ffffff', 65, 127, 15);
  })],
});

const poodleFace = (g, x, y, s = 1, fur = '#ffd0e0') => {
  [[0, -44, 24], [-20, -36, 17], [20, -36, 17], [0, -26, 20]].forEach(([a, b, r]) => disc(g, fur, x + a * s, y + b * s, r * s));
  sides.forEach((a) => [[34, 0, 14], [38, 17, 15], [33, 32, 12]].forEach(([d, b, r]) => disc(g, fur, x + a * d * s, y + b * s, r * s)));
  disc(g, '#fff3f7', x, y, 27 * s, 29 * s);
  stare(g, x, y - 5 * s, s, 11, 5);
  disc(g, '#ffffff', x, y + 14 * s, 14 * s, 10 * s);
  disc(g, INK, x, y + 8 * s, 6 * s, 4.6 * s);
  smile(g, INK, x, y + 13 * s, 8 * s, 0.7);
};
// What somebody sees in the barber's mirror
const mirror = (g, w, h) => {
  fill(g, '#bfe3f5', 0, 0, w, h);
  poly(g, '#d8f0fb', [[w * 0.05, h], [w * 0.55, 0], [w * 0.8, 0], [w * 0.3, h]]);
  poly(g, '#d8f0fb', [[w * 0.45, h], [w * 0.95, 0], [w, 0], [w, h * 0.05], [w * 0.55, h]]);
};
// The cape that you wear for a haircut
const cape = (g, c, x, y, s = 1) => {
  poly(g, c, put([[-14, 0], [14, 0], [46, 60], [-46, 60]], x, y, s));
  [-24, 0, 24].forEach((a) => poly(g, 'rgba(255,255,255,0.4)', put([[a * 0.4 - 3, 6], [a * 0.4 + 3, 6], [a * 1.2 + 6, 60], [a * 1.2 - 6, 60]], x, y, s)));
  rounded(g, '#ffffff', x - 17 * s, y - 4 * s, 34 * s, 9 * s, 4 * s);
};
// A stamp of w by h, with teeth all around
const stamp = (g, w, h, c, step = 10) => {
  fill(g, '#cbb68c', 0, 0, w, h);
  fill(g, '#ffffff', 6, 6, w - 12, h - 12);
  const [n, m] = [Math.round((w - 12) / step), Math.round((h - 12) / step)];
  for (let i = 0; i <= n; i++) [6, h - 6].forEach((y) => disc(g, '#cbb68c', 6 + (i * (w - 12)) / n, y, step * 0.27));
  for (let i = 0; i <= m; i++) [6, w - 6].forEach((x) => disc(g, '#cbb68c', x, 6 + (i * (h - 12)) / m, step * 0.27));
  fill(g, c, 15, 15, w - 30, h - 30);
};
const shoePic = (g, a, b, x, y, s = 1, flip = 1) => {
  const at = (pts) => put(pts.map(([p, q]) => [p * flip, q]), x, y, s);
  poly(g, a, at([[-26, -24], [-6, -24], [2, -10], [24, -4], [30, 8], [-28, 8]]));
  poly(g, b, at([[-6, -24], [2, -10], [12, -7], [6, 8], [-12, 8]]));
  poly(g, '#8a5532', at([[-29, 8], [31, 8], [31, 13], [-29, 13]]));
  [[-3, -18], [1, -12]].forEach(([p, q]) => path(g, '#ffffff', at([[p - 5, q + 2], [p + 4, q - 1]]), 2.4 * s));
};
const cupPic = (g, c, x, y, s = 1) => {
  sides.forEach((a) => (disc(g, c, x + a * 19 * s, y - 38 * s, 10 * s), disc(g, '#4b3a8a', x + a * 19 * s, y - 38 * s, 5 * s)));
  poly(g, c, put([[-20, -54], [20, -54], [13, -26], [-13, -26]], x, y, s));
  fill(g, c, x - 4 * s, y - 27 * s, 8 * s, 16 * s);
  rounded(g, '#6b4526', x - 16 * s, y - 13 * s, 32 * s, 13 * s, 2 * s);
  star(g, '#ffffff', x, y - 41 * s, 8 * s);
};
// How the game over a lane is going
const scores = (who, score, c, lane) => (g) => {
  fill(g, '#1f1840', 0, 0, 96, 50);
  fill(g, c, 0, 0, 96, 4);
  say(g, who, '#ffffff', 28, 10, 11);
  say(g, score, c, 70, 9, 15);
  for (let k = 0; k < 6; k++) {
    fill(g, '#4b3f86', 5 + k * 14.6, 30, 13, 14);
    if ((k + lane) % 3 !== 1) say(g, 'X', '#53e0ff', 11.5 + k * 14.6, 33, 8);
    else fill(g, '#ffd34d', 8 + k * 14.6, 36, 7, 2);
  }
};

addPatterns({
  // ---- the barbershop
  vanityfront: [0, sized(80, 70, (g) => {
    fill(g, NAVY, 0, 0, 80, 70);
    rounded(g, '#ffffff', 5, 6, 70, 18, 4);
    disc(g, GOLD, 40, 15, 4);
    rounded(g, '#dcedf9', 5, 29, 33, 36, 4);
    rounded(g, '#dcedf9', 42, 29, 33, 36, 4);
    [33, 47].forEach((x) => disc(g, GOLD, x, 47, 3));
  })],
  mirrorlion: [0, sized(95, 140, (g) => {
    mirror(g, 95, 140);
    cape(g, RED, 47, 104, 0.9);
    lionFace(g, 47, 66, 0.9);
    // It has a braid, with a bow
    sides.forEach((a) => (disc(g, '#b8652a', 47 + a * 33, 98, 8), disc(g, '#b8652a', 47 + a * 34, 110, 6.6), poly(g, PINK, put([[-8, -6], [8, 6], [8, -6], [-8, 6]], 47 + a * 34, 118))));
    poly(g, PINK, put([[-15, -9], [0, 0], [-15, 9]], 47, 26));
    poly(g, PINK, put([[15, -9], [0, 0], [15, 9]], 47, 26));
    disc(g, '#ff6f98', 47, 26, 4.6);
  })],
  mirrorsheep: [0, sized(95, 140, (g) => {
    mirror(g, 95, 140);
    cape(g, BLUE, 47, 104, 0.9);
    sheepFace(g, 47, 72, 0.86);
    // All the colors of the shop at once
    [[-30, -16], [-22, -30], [-9, -39], [6, -40], [20, -32], [30, -18], [0, -26], [-14, -22], [14, -22]].forEach(([a, b], i) => disc(g, RAINBOW[i % 8], 47 + a, 72 + b, 10.5));
  })],
  mirrorpoodle: [0, sized(95, 140, (g) => {
    mirror(g, 95, 140);
    cape(g, TEAL, 47, 106, 0.9);
    poodleFace(g, 47, 76, 0.82);
    [[-12, -52], [12, -52], [0, -60]].forEach(([a, b]) => disc(g, '#ffd0e0', 47 + a, 76 + b, 12));
    poly(g, RED, put([[-11, -7], [0, 0], [-11, 7]], 66, 30));
    poly(g, RED, put([[11, -7], [0, 0], [11, 7]], 66, 30));
  })],
  mustaches: [0, sized(140, 120, (g) => {
    fill(g, CREAM, 0, 0, 140, 120);
    fill(g, NAVY, 0, 0, 140, 26);
    say(g, 'PICK ONE', '#ffffff', 70, 7, 12);
    [[36, 44, INK, 0], [104, 42, '#a9632a', 1], [36, 74, '#e0a552', 1], [104, 74, INK, 2], [36, 104, RED, 0], [104, 102, '#9aa6b5', 1]].forEach(([x, y, c, k]) => mustache(g, c, x, y, 0.56, k));
  })],
  tonics: [0, sized(140, 200, (g) => {
    shelves(g, 140, 200, '#dcedf9', NAVY, [58, 120, 193]);
    [[24, RED], [50, TEAL], [76, YELLOW], [102, PURPLE]].forEach(([x, c], i) => bottle(g, c, x + 4, 58, i % 2 ? 0.84 : 0.98, GOLD));
    // Combs in blue water, and a brush
    [[32, PINK], [80, YELLOW]].forEach(([x, c]) => {
      fill(g, '#d8f0fb', x - 14, 76, 28, 44);
      fill(g, '#58b9ec', x - 14, 88, 28, 32);
      combPic(g, c, x - 4, 88, 0.4, 1.5);
      combPic(g, RED, x + 7, 90, 0.4, 1.66);
      fill(g, STEEL, x - 16, 74, 32, 5);
    });
    rounded(g, '#a9632a', 104, 78, 14, 24, 6);
    fill(g, '#a9632a', 108, 100, 6, 20);
    for (let i = 0; i < 5; i++) fill(g, INK, 117, 81 + i * 4, 8, 2);
    [[14, 172, RED], [14, 152, '#ffffff'], [58, 172, SKY], [58, 152, PINK], [100, 172, '#ffffff'], [100, 152, YELLOW]].forEach(([x, y, c]) => (rounded(g, c, x, y, 34, 19, 6), fill(g, 'rgba(0,0,0,0.12)', x + 24, y + 3, 3, 13)));
  })],
  haircuts: [0, sized(160, 170, (g) => {
    fill(g, '#ffffff', 0, 0, 160, 170);
    fill(g, RED, 0, 0, 160, 28);
    say(g, 'HAIRCUTS', '#ffffff', 80, 7, 14);
    const face = (x, y, c) => (disc(g, c, x, y, 15, 17), sides.forEach((a) => disc(g, INK, x + a * 5.5, y - 2, 2)), smile(g, INK, x, y + 4, 6, 0.7));
    // Spikes, curls, a bowl, a mohawk, a tower and none at all
    [-14, -7, 0, 7, 14].forEach((a) => poly(g, '#a9632a', [[30 + a - 6, 54], [30 + a + 6, 54], [30 + a * 1.4, 34]]));
    face(30, 64, '#f0c89a');
    [[-13, -4], [-9, -15], [0, -19], [9, -15], [13, -4]].forEach(([a, b]) => disc(g, ORANGE, 80 + a, 64 + b, 8.6));
    face(80, 65, '#ffdcc0');
    disc(g, INK, 130, 56, 19, 17);
    face(130, 66, '#d9a37a');
    fill(g, INK, 113, 52, 34, 9);
    face(30, 134, '#d9a37a');
    poly(g, LIME, [[25, 118], [35, 118], [38, 96], [30, 92], [22, 96]]);
    [[0, -22, 13], [0, -34, 11], [0, -44, 8]].forEach(([a, b, r]) => disc(g, PURPLE, 80 + a, 136 + b, r));
    face(80, 135, '#f0c89a');
    face(130, 132, '#8fd17a');
    ['1', '2', '3', '4', '5', '6'].forEach((t, i) => say(g, t, BLUE, 12 + (i % 3) * 50, 74 + Math.floor(i / 3) * 74, 9));
  })],
  combposter: [0, sized(95, 140, (g) => {
    fill(g, '#ffe08a', 0, 0, 95, 140);
    for (let i = 0; i < 9; i++) poly(g, '#ffd15e', [[i * 24 - 60, 140], [i * 24 - 48, 140], [i * 24 + 22, 0], [i * 24 + 10, 0]]);
    rounded(g, TEAL, 22, 34, 24, 76, 6);
    for (let i = 0; i < 7; i++) rounded(g, TEAL, 40, 36 + i * 10.6, 34, 6.4, 3);
    stare(g, 34, 60, 1, 6, 4);
    smile(g, '#ffffff', 34, 70, 7, 0.7);
    say(g, 'COMB', RED, 47, 10, 17);
    say(g, 'ON IN!', RED, 47, 118, 13);
  })],
  wigposter: [0, sized(110, 150, (g) => {
    fill(g, '#ffc2d4', 0, 0, 110, 150);
    for (let k = 0; k < 12; k++) poly(g, '#ffd3e0', [[55, 80], [55 + Math.cos(k * 0.5236) * 140, 80 + Math.sin(k * 0.5236) * 140], [55 + Math.cos(k * 0.5236 + 0.26) * 140, 80 + Math.sin(k * 0.5236 + 0.26) * 140]]);
    // There's room for a bird in there
    [[0, -14, 25], [-16, 2, 20], [16, 2, 20], [-6, -34, 18], [10, -36, 16], [0, -50, 12]].forEach(([a, b, r]) => disc(g, PURPLE, 55 + a, 84 + b, r));
    [[-12, -8, 8], [10, -24, 7], [6, 2, 8], [-2, -42, 5]].forEach(([a, b, r]) => disc(g, '#a077d6', 55 + a, 84 + b, r));
    disc(g, '#f0c89a', 55, 104, 18, 20);
    stare(g, 55, 100, 1, 7, 3.6);
    smile(g, INK, 55, 110, 7, 0.7);
    disc(g, '#5d3620', 72, 62, 13, 5);
    disc(g, SKY, 72, 54, 8);
    disc(g, INK, 75, 52, 1.6);
    poly(g, ORANGE, [[79, 52], [87, 55], [79, 57]]);
    say(g, 'BIG HAIR', RED, 55, 130, 12, 92);
  })],

  // ---- the post office
  postcounter: [0, sized(100, 88, (g) => {
    fill(g, NAVY, 0, 0, 100, 88);
    fill(g, '#ffffff', 0, 74, 100, 14);
    for (let i = 0; i < 6; i++) poly(g, i % 2 ? BLUE : RED, [[i * 16.67, 88], [i * 16.67 + 9, 88], [i * 16.67 + 15, 74], [i * 16.67 + 6, 74]]);
    rounded(g, '#35508a', 12, 10, 76, 54, 7);
    letterPic(g, 50, 37, 50, 33, '#ffe9bf', '#c9a45e', RED);
  })],
  postscale: [0, sized(36, 14, (g) => {
    fill(g, STEEL, 0, 0, 36, 14);
    fill(g, '#ffffff', 5, 2.5, 26, 9);
    for (let i = 0; i < 7; i++) fill(g, INK, 7 + i * 3.6, 3, 0.9, i % 3 ? 3 : 5);
    path(g, RED, [[18, 11], [23, 4]], 1.4);
  })],
  pigeonholes: [0, sized(180, 200, (g) => {
    fill(g, '#c98a4e', 0, 0, 180, 200);
    const mail = ['#ffffff', '#a9dcf0', '#ffc2d4', '#ffe08a', '#c9ecae'];
    const r = dice(14);
    for (let y = 0; y < 6; y++) for (let x = 0; x < 5; x++) {
      const [a, b] = [5 + x * 34.6, 5 + y * 32.6];
      fill(g, '#6b4526', a, b, 31, 27.6);
      if (x === 3 && y === 2) (sides.forEach((s) => (disc(g, '#ffffff', a + 15.5 + s * 6, b + 14, 5), disc(g, INK, a + 15.5 + s * 6, b + 15, 2.6))));
      else for (let i = 0, n = Math.floor(r() * 4) + 1; i < n; i++) fill(g, mail[Math.floor(r() * 5)], a + 3 + i * 5.6, b + 5 + (i % 2) * 3, 5, 22.6 - (i % 2) * 3);
    }
  })],
  poboxes: [0, sized(230, 170, (g) => {
    fill(g, '#a87a1e', 0, 0, 230, 170);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) {
      const [a, b] = [4 + x * 37.4, 4 + y * 41];
      const open = x === 4 && y === 1;
      fill(g, open ? '#3a2a18' : (x + y) % 2 ? '#f0c65a' : '#e3ae34', a, b, 35, 38);
      if (open) (mouseFace(g, a + 17.5, b + 25, 0.42), fill(g, '#f7d98a', a - 9, b, 8, 38));
      else (say(g, String(y * 6 + x + 1), '#6b4a1c', a + 17.5, b + 6, 12), disc(g, '#6b4a1c', a + 17.5, b + 27, 3.4), fill(g, '#6b4a1c', a + 16.2, b + 28, 2.6, 6));
    }
  })],
  parcelshelf: [0, sized(200, 200, (g) => {
    shelves(g, 200, 200, '#fbe6bd', '#8a5532', [62, 128, 193]);
    const box = (x, y, w, h, c, ribbon) => {
      fill(g, c, x, y - h, w, h);
      if (!ribbon) return;
      fill(g, ribbon, x + w / 2 - 4, y - h, 8, h);
      fill(g, ribbon, x, y - h / 2 - 4, w, 8);
    };
    box(12, 62, 52, 42, '#d9a86c', RED);
    box(70, 62, 38, 28, '#c4935a', BLUE);
    box(74, 34, 30, 18, '#e6bd84');
    box(116, 62, 72, 48, '#d9a86c');
    say(g, 'OOPS', RED, 152, 30, 13);
    path(g, INK, [[118, 48], [130, 54], [124, 60]], 2);
    // Somebody's in there
    box(12, 128, 70, 52, '#c4935a');
    [[26, 88], [47, 88], [68, 88]].forEach(([x, y]) => disc(g, '#5d3620', x, y, 3));
    fill(g, '#3a2414', 24, 100, 46, 16);
    sides.forEach((a) => (disc(g, '#ffffff', 47 + a * 9, 108, 6), disc(g, INK, 47 + a * 9, 108, 3)));
    box(90, 128, 44, 34, PINK, '#ffffff');
    box(140, 128, 48, 46, '#d9a86c', GREEN);
    box(12, 193, 46, 30, '#e6bd84', PURPLE);
    box(16, 162, 38, 24, '#d9a86c');
    fill(g, SKY, 26, 144, 14, 11);
    box(64, 193, 74, 50, '#d9a86c');
    [84, 118].forEach((x) => arrow(g, INK, x, 170, 0.56, -Math.PI / 2));
    box(146, 193, 42, 42, TEAL, YELLOW);
  })],
  stampsquirrel: [0, sized(125, 150, (g) => {
    stamp(g, 125, 150, '#8fd0ee');
    disc(g, '#c9ecae', 62, 140, 56, 26);
    fill(g, '#ffffff', 0, 135, 125, 9);
    squirrel(g, 54, 82, 0.58);
    say(g, '5', '#ffffff', 29, 22, 20);
  })],
  stamppie: [0, sized(125, 150, (g) => {
    stamp(g, 125, 150, '#ff9b85');
    pieRound(g, 62, 86, 36, '#7b4fb5');
    [-14, 0, 14].forEach((a) => path(g, '#ffffff', [[54 + a, 46], [57 + a, 40], [54 + a, 34], [57 + a, 28]], 3));
    say(g, '3', '#ffffff', 99, 23, 20);
  })],
  zipposter: [0, sized(100, 140, (g) => {
    fill(g, BLUE, 0, 0, 100, 140);
    [46, 62, 78, 94].forEach((y, i) => path(g, '#8fc4ea', [[4, y], [24 + (i % 2) * 6, y]], 4));
    // It flies so fast that it needs goggles
    sides.forEach((a) => leaf(g, '#a9bbd4', 56, 82, 46, 12, a > 0 ? -0.35 : Math.PI + 0.35));
    pigeon(g, 56, 62, 0.72, false);
    fill(g, INK, 38, 52, 36, 5);
    sides.forEach((a) => (disc(g, INK, 56 + a * 9, 55, 8.4), disc(g, '#ffe08a', 56 + a * 9, 55, 6), disc(g, INK, 56 + a * 9, 55, 2.6)));
    letterPic(g, 56, 101, 28, 18, '#ffffff', '#b9ae9c', RED);
    say(g, 'FAST', YELLOW, 50, 10, 18);
    say(g, 'MAIL', '#ffffff', 50, 116, 16);
  })],
  mailrug: [0, sized(220, 130, (g) => {
    fill(g, '#ffffff', 0, 0, 220, 130);
    for (let i = -1; i < 16; i++) [[0, 12], [118, 130]].forEach(([a, b]) => poly(g, i % 2 ? BLUE : RED, [[i * 15.7, b], [i * 15.7 + 9, b], [i * 15.7 + 18, a], [i * 15.7 + 9, a]]));
    for (let i = 0; i < 8; i++) [0, 208].forEach((x) => fill(g, i % 2 ? BLUE : RED, x, 14 + i * 13, 12, 8));
    fill(g, '#ffe9bf', 20, 20, 180, 90);
    path(g, '#d9b36a', [[22, 22], [110, 76], [198, 22]], 5);
    path(g, '#d9b36a', [[22, 108], [84, 62]], 4);
    path(g, '#d9b36a', [[198, 108], [136, 62]], 4);
    heart(g, RED, 110, 70, 1.25);
  })],

  // ---- the bowling alley
  bowllane: [0, sized(470, 98, (g) => {
    fill(g, '#e2ab63', 0, 0, 470, 98);
    for (let i = 0; i < 8; i++) fill(g, i % 2 ? '#d99c50' : '#ebba78', 0, 10 + i * 9.75, 470, 9.75);
    [0, 89].forEach((y) => fill(g, '#5d5478', 0, y, 470, 9));
    [[196, 49], [180, 34], [180, 64], [164, 20], [164, 78]].forEach(([x, y]) => poly(g, '#8a4b1c', [[x, y - 5], [x + 18, y], [x, y + 5]]));
    [[70, 26], [70, 42], [70, 56], [70, 72]].forEach(([x, y]) => disc(g, '#8a4b1c', x, y, 2.6));
    fill(g, INK, 6, 9, 5, 80);
    fill(g, '#c9853c', 380, 9, 90, 80);
  })],
  scoreone: [0, sized(96, 50, scores('BEAR', '147', RED, 0))],
  scoretwo: [0, sized(96, 50, scores('DUCK', '162', YELLOW, 1))],
  scorethree: [0, sized(96, 50, scores('SOCK', '3', PINK, 2))],
  bowlmask: [0, sized(360, 150, (g) => {
    fill(g, '#3b2a70', 0, 0, 360, 150);
    for (let k = 0; k < 16; k++) poly(g, k % 2 ? '#54409c' : '#6a50b8', [[180, 92], [180 + Math.cos(k * 0.3927) * 280, 92 + Math.sin(k * 0.3927) * 280], [180 + Math.cos(k * 0.3927 + 0.3927) * 280, 92 + Math.sin(k * 0.3927 + 0.3927) * 280]]);
    [[46, 96, 0.92], [96, 104, 0.76], [314, 96, 0.92], [264, 104, 0.76]].forEach(([x, y, s]) => pinPic(g, x, y - 14, s, true));
    star(g, YELLOW, 180, 92, 66, 9);
    bowlBall(g, PINK, 180, 92, 38, true);
    say(g, 'LETS ROLL!', '#ffffff', 180, 7, 20);
  })],
  ballreturn: [0, sized(130, 44, (g) => {
    fill(g, PURPLE, 0, 0, 130, 44);
    fill(g, PINK, 0, 26, 130, 7);
    fill(g, YELLOW, 0, 33, 130, 4);
    [18, 65, 112].forEach((x) => star(g, '#ffffff', x, 14, 9));
  })],
  // A bowling ball: it gets its color from where it's used
  bowlswirl: [0, (g) => {
    fill(g, '#e4e4ea');
    wrap(g, () => {
      path(g, '#ffffff', [[0, 70], [40, 50], [84, 76], [128, 108], [172, 90], [214, 58], [256, 70]], 22);
      path(g, '#bdbdc9', [[0, 170], [50, 192], [100, 170], [150, 150], [200, 176], [256, 170]], 16);
    });
    [[52, 88], [76, 92], [62, 116]].forEach(([x, y]) => disc(g, INK, x, y, 8, 10));
  }],
  bowlposter: [0, sized(220, 135, (g) => {
    fill(g, '#ffd257', 0, 0, 220, 135);
    for (let i = 0; i < 12; i++) poly(g, '#ffc22e', [[i * 40 - 120, 135], [i * 40 - 100, 135], [i * 40 + 20, 0], [i * 40, 0]]);
    [[14, 58], [22, 76], [14, 94]].forEach(([x, y]) => path(g, '#ffffff', [[x, y], [x + 24, y]], 6));
    bowlBall(g, BLUE, 76, 78, 34, true);
    // The pins see it coming
    [[142, 78, 0.8], [176, 70, 0.8], [206, 80, 0.8]].forEach(([x, y, s]) => {
      pinPic(g, x, y, s);
      stare(g, x, y + 10, s, 9, 4.4);
      disc(g, INK, x, y + 26 * s, 5 * s, 6.4 * s);
    });
    say(g, 'UH OH!', RED, 78, 11, 22);
    say(g, 'FRIDAY NIGHT', INK, 78, 118, 9);
  })],
  shoerack: [0, sized(105, 200, (g) => {
    shelves(g, 105, 200, '#4b3a8a', '#241a4a', [46, 94, 142, 193]);
    [[RED, '#ffffff'], [BLUE, YELLOW], [PINK, TEAL], [GREEN, '#ffffff']].forEach(([a, c], i) => {
      const y = [46, 94, 142, 193][i];
      shoePic(g, a, c, 30, y - 11, 0.68);
      shoePic(g, a, c, 76, y - 11, 0.68);
      say(g, String(i * 2 + 3), '#ffffff', 53, y - 37, 8);
    });
  })],
  neonstrike: [0, sized(250, 130, (g) => {
    fill(g, '#1a1436', 0, 0, 250, 130);
    // A ball between the pins, out of light
    [[62, 72, 24, '#53e0ff'], [62, 72, 17, '#1a1436']].forEach(([x, y, r, c]) => disc(g, c, x, y, r));
    [[56, 64], [66, 62], [62, 73]].forEach(([x, y]) => disc(g, '#53e0ff', x, y, 3));
    [48, 72, 96].forEach((y, i) => path(g, '#ff5fa2', [[8 + i * 3, y], [26 + i * 2, y]], 5));
    [[112, 74, -0.5], [142, 60, 0.1], [172, 76, 0.55]].forEach(([x, y, a]) => {
      const pin = [[0, -34], [8, -28], [6, -14], [13, 6], [10, 24], [-10, 24], [-13, 6], [-6, -14], [-8, -28], [0, -34]];
      path(g, '#fff3c4', put(pin, x, y, 1, a), 5);
      path(g, '#ff5a4a', put([[-6, -16], [6, -16]], x, y, 1, a), 5);
    });
    [[208, 46], [226, 66], [206, 88]].forEach(([x, y], i) => star(g, i % 2 ? '#ff5fa2' : YELLOW, x, y, 14, 4));
    say(g, 'STRIKE!', '#ff8fc0', 125, 106, 17);
  })],
  bowltrophies: [0, sized(156, 200, (g) => {
    shelves(g, 156, 200, '#4b3a8a', '#e3ae34', [68, 134, 193]);
    [[32, GOLD, 0.92], [78, '#dfe5ea', 0.76], [122, '#c98a4e', 0.76]].forEach(([x, c, s]) => cupPic(g, c, x, 68, s));
    pinPic(g, 30, 107, 0.42, true, GOLD);
    fill(g, '#ffffff', 54, 88, 44, 42);
    fill(g, '#8fd0ee', 58, 92, 36, 34);
    rubberDuck(g, 75, 110, 0.3);
    pinPic(g, 122, 107, 0.42, true, GOLD);
    [[30, RED], [66, TEAL], [102, PINK], [134, YELLOW]].forEach(([x, c], i) => bowlBall(g, c, x, 178, i > 2 ? 12 : 15, !(i % 2)));
  })],
  snacktable: [0, (g) => {
    fill(g, '#fdf6e8');
    wrap(g, () => [[60, 52, TEAL, 0.2], [196, 70, PINK, 2.4], [70, 206, PINK, 1.2], [206, 196, TEAL, -0.8]].forEach(([x, y, c, a]) => boomerang(g, c, x, y, 1.2, a)));
    disc(g, '#ffffff', 128, 128, 58);
    disc(g, RED, 128, 128, 48);
    [[-22, -10], [4, -24], [20, 2], [-6, 16], [-26, 14], [14, 24]].forEach(([a, c], i) => poly(g, '#f3b640', put([[0, -15], [14, 11], [-14, 11]], 128 + a, 128 + c, 1, i)));
  }],
});

addPatterns({
  // ---- what's loose
  jukefront: [0, sized(70, 84, (g) => {
    fill(g, RED, 0, 0, 70, 84);
    rounded(g, YELLOW, 8, 4, 54, 34, 6);
    rounded(g, '#352a6b', 11, 7, 48, 28, 5);
    [[22, 21, PINK], [48, 21, '#36c5c0']].forEach(([x, y, c]) => (disc(g, INK, x, y, 10), disc(g, c, x, y, 4.4), disc(g, INK, x, y, 1.4)));
    for (let i = 0; i < 6; i++) fill(g, i % 2 ? '#ffffff' : '#36c5c0', 11 + i * 8, 41, 8, 6);
    // Where the music comes out
    fill(g, '#8c1a27', 11, 51, 48, 27);
    for (let i = 0; i < 6; i++) fill(g, YELLOW, 14 + i * 7.6, 51, 3.4, 27);
    disc(g, '#ffffff', 35, 64, 9);
    note(g, INK, 32, 69, 0.24);
  })],
  juketop: [0, (g) => {
    fill(g, RED);
    [[116, YELLOW], [100, ORANGE], [84, PINK], [66, '#36c5c0'], [46, '#fff3c4']].forEach(([r, c]) => disc(g, c, 128, 128, r));
    star(g, RED, 128, 104, 22);
  }],
  shakeglass: [0, (g) => {
    fill(g, '#ff9fbe');
    fill(g, '#ffc4d6', 0, 0, N, 40);
    [28, 156].forEach((x) => fill(g, '#ffffff', x, 30, 18, 190));
    [92, 220].forEach((x) => (disc(g, '#e0567f', x, 110, 15), disc(g, GREEN, x, 95, 9, 5)));
    fill(g, '#ffffff', 0, 232, N, 24);
  }],
  friesbox: [0, sized(42, 34, (g) => {
    fill(g, RED, 0, 0, 42, 34);
    [5, 34].forEach((x) => fill(g, '#ffffff', x, 0, 3, 34));
    disc(g, YELLOW, 21, 18, 12.5);
    stare(g, 21, 15.5, 1, 4.6, 2.4);
    smile(g, INK, 21, 20, 5.4, 0.7);
  })],
  topswirl: [0, slanted([[64, RED], [32, '#ffffff'], [64, BLUE], [32, '#ffffff'], [64, GREEN]])],
  dollrooms: [0, sized(66, 50, (g) => {
    [[0, 0, '#ffe08a'], [33, 0, '#bfe3f5'], [0, 25, '#c9ecae'], [33, 25, '#ffc2d4']].forEach(([x, y, c]) => fill(g, c, x, y, 33, 25));
    // A bed, a bath, a kitchen and a sofa
    rounded(g, PURPLE, 5, 14, 22, 8, 2);
    fill(g, '#ffffff', 5, 12, 7, 6);
    fill(g, BROWN, 3, 8, 3, 15);
    rounded(g, '#ffffff', 39, 13, 21, 9, 4);
    [[43, 11], [48, 9], [53, 11]].forEach(([x, y]) => disc(g, '#ffffff', x, y, 3));
    fill(g, RED, 4, 36, 10, 12);
    fill(g, INK, 6, 40, 6, 5);
    fill(g, '#ffffff', 17, 39, 12, 9);
    path(g, YELLOW, [[23, 26], [23, 31]], 1.4);
    disc(g, YELLOW, 23, 32, 3);
    rounded(g, TEAL, 39, 38, 21, 9, 3);
    rounded(g, TEAL, 41, 32, 17, 9, 3);
    fill(g, '#ffffff', 0, 23.5, 66, 3);
    fill(g, '#ffffff', 31.5, 0, 3, 50);
    [0, 63].forEach((x) => fill(g, '#ffffff', x, 0, 3, 50));
    fill(g, '#ffffff', 0, 47.5, 66, 2.5);
  })],
  reelface: [0, (g) => {
    fill(g, '#aab4c2');
    disc(g, '#d5dbe3', 128, 128, 116);
    for (let i = 0; i < 5; i++) disc(g, INK, 128 + Math.sin(i * 1.257) * 68, 128 - Math.cos(i * 1.257) * 68, 28);
    disc(g, RED, 128, 128, 22);
  }],
  clapface: [0, sized(66, 42, (g) => {
    fill(g, INK, 0, 0, 66, 42);
    for (let i = 0; i < 6; i++) poly(g, '#ffffff', [[i * 13 - 3, 7], [i * 13 + 4, 7], [i * 13 + 9, 0], [i * 13 + 2, 0]]);
    [18, 30].forEach((y) => fill(g, '#ffffff', 4, y, 58, 1));
    say(g, 'SQUIRREL', '#ffffff', 33, 10.5, 5.5, 50);
    say(g, 'TAKE', YELLOW, 20, 21.5, 6);
    say(g, '99', YELLOW, 47, 21, 7);
    say(g, 'NUTS', '#ffffff', 33, 33, 6);
  })],
  clapstripes: [0, sized(66, 8, (g) => {
    fill(g, INK, 0, 0, 66, 8);
    for (let i = 0; i < 6; i++) poly(g, '#ffffff', [[i * 13 - 3, 0], [i * 13 + 4, 0], [i * 13 + 9, 8], [i * 13 + 2, 8]]);
  })],
  glasses3d: [0, sized(78, 34, (g) => {
    fill(g, '#ffffff', 0, 0, 78, 34);
    [[5, RED, '#ff8a7a'], [43, '#2f6fc0', '#7fb6ee']].forEach(([x, c, light]) => (rounded(g, c, x, 6, 30, 21, 6), poly(g, light, [[x + 8, 27], [x + 17, 6], [x + 22, 6], [x + 13, 27]])));
    say(g, '3D', INK, 39, 28.4, 4.4);
  })],
  dalmatianspots: [0, (g) => {
    fill(g, '#ffffff');
    wrap(g, () => [[30, 60, 15], [82, 120, 19], [150, 70, 17], [212, 130, 20], [120, 180, 14], [40, 184, 17], [186, 200, 13], [96, 40, 11], [236, 50, 12], [166, 130, 9]].forEach(([x, y, r]) => disc(g, INK, x, y, r * 0.72, r)));
  }],
  hosecoil: [0, (g) => {
    fill(g, '#c99a34');
    [[120, '#e6c25a'], [104, '#b98a2a'], [92, '#e6c25a'], [76, '#b98a2a'], [64, '#e6c25a'], [48, '#b98a2a'], [38, RED], [16, '#ffffff']].forEach(([r, c]) => disc(g, c, 128, 128, r));
  }],
  firebadge: [0, sized(22, 27, (g) => {
    fill(g, GOLD, 0, 0, 22, 27);
    rounded(g, '#fff3c4', 2.5, 2.5, 17, 22, 3);
    flame(g, 11, 14, 0.27);
  })],
  tinygrille: [0, sized(46, 24, (g) => {
    fill(g, '#dfe5ea', 0, 0, 46, 24);
    rounded(g, '#4d5566', 5, 5, 36, 14, 5);
    for (let i = 0; i < 5; i++) fill(g, '#dfe5ea', 10 + i * 6, 5, 2, 14);
  })],
  cartdoor: [0, sized(74, 26, (g) => {
    fill(g, RED, 0, 0, 74, 26);
    fill(g, '#ffffff', 0, 7, 74, 3);
    [24, 50].forEach((x) => fill(g, '#a82c22', x, 0, 1.2, 26));
    disc(g, '#ffffff', 37, 13, 9);
    say(g, '7', RED, 37, 8, 10);
  })],
  cartwire: [0, (g) => {
    fill(g, '#8b95a5');
    for (let i = 0; i < 8; i++) for (let k = 0; k < 6; k++) fill(g, '#eef2f6', i * 32 + 5, k * 43 + 6, 22, 31);
    fill(g, RED, 0, 0, N, 18);
  }],
  tomatocan: [0, frontal((g) => {
    fill(g, RED);
    fill(g, '#ffffff', 0, 62, N, 132);
    disc(g, RED, 128, 134, 46, 40);
    [-0.6, 0, 0.6].forEach((a) => leaf(g, GREEN, 128, 100, 34, 10, a - 1.57));
  })],
  peascan: [0, frontal((g) => {
    fill(g, GREEN);
    fill(g, '#fff6c9', 0, 62, N, 132);
    [[88, 128], [128, 116], [168, 128], [108, 158], [148, 158]].forEach(([x, y]) => disc(g, '#6fb84a', x, y, 21));
  })],
  peachcan: [0, frontal((g) => {
    fill(g, YELLOW);
    fill(g, BLUE, 0, 62, N, 132);
    [108, 148].forEach((x) => disc(g, ORANGE, x, 134, 32, 38));
    leaf(g, LIME, 128, 98, 46, 12, -0.5);
  })],
  cerealfront: [0, sized(52, 74, (g) => {
    fill(g, ORANGE, 0, 0, 52, 74);
    fill(g, YELLOW, 0, 0, 52, 23);
    say(g, 'NUTTY', RED, 26, 4, 9);
    say(g, 'LOOPS', RED, 26, 14.5, 6);
    squirrelFace(g, 26, 43, 0.33);
    poly(g, BLUE, [[8, 54], [44, 54], [36, 68], [16, 68]]);
    fill(g, '#ffffff', 8, 51, 36, 5);
    [[14, 51], [21, 49], [28, 51], [35, 49], [40, 52]].forEach(([x, y]) => (disc(g, '#b8743a', x, y, 3.4), disc(g, '#ffffff', x, y, 1.3)));
  })],
  cerealside: [0, sized(24, 74, (g) => {
    fill(g, YELLOW, 0, 0, 24, 74);
    fill(g, ORANGE, 0, 0, 3, 74);
    fill(g, ORANGE, 21, 0, 3, 74);
    fill(g, '#ffffff', 5, 6, 14, 34);
    [0, 1, 2, 3, 4, 5].forEach((i) => fill(g, '#8a5532', 7, 10 + i * 4.6, i % 2 ? 7 : 10, 1.8));
    acorn(g, 12, 57, 0.2);
  })],
  jamlabel: [0, frontal((g) => {
    fill(g, '#b3202f');
    [[30, 40], [214, 60], [236, 200], [24, 196], [30, 118], [226, 130]].forEach(([x, y]) => disc(g, '#d9404c', x, y, 14));
    rounded(g, '#fff8e6', 54, 56, 148, 156, 14);
    // A strawberry
    poly(g, RED, [[92, 128], [164, 128], [154, 160], [128, 192], [102, 160]]);
    disc(g, RED, 128, 134, 37, 20);
    [[112, 138], [128, 150], [144, 138], [120, 166], [136, 168]].forEach(([x, y]) => disc(g, '#ffe08a', x, y, 3.4, 4.6));
    [[128, 118, -1.57], [118, 122, -2.6], [138, 122, -0.5]].forEach(([x, y, a]) => leaf(g, GREEN, x, y, 28, 9, a));
    say(g, 'JAM', '#8a4b2a', 128, 66, 24);
  })],
  pineskin: [0, (g) => {
    fill(g, '#e0a02e');
    wrap(g, () => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const [a, b] = [x * 64 + (y % 2) * 32, y * 64];
      poly(g, '#b8761c', [[a, b - 62], [a + 33, b], [a, b + 62], [a - 33, b]]);
      poly(g, '#f3bd48', [[a, b - 50], [a + 26, b], [a, b + 50], [a - 26, b]]);
      disc(g, '#8f5a14', a, b, 6);
    } });
  }],
  scissorring: [0, (g) => {
    fill(g, RED);
    disc(g, '#fff8ec', 128, 128, 70);
  }],
  parcelface: [0, sized(56, 42, (g) => {
    fill(g, '#d9a86c', 0, 0, 56, 42);
    fill(g, RED, 9, 0, 6, 42);
    fill(g, RED, 0, 16, 56, 5);
    fill(g, '#ffffff', 21, 24, 24, 14);
    [28, 31.5, 35].forEach((y, i) => fill(g, INK, 24, y - 1, i > 1 ? 10 : 18, 1.4));
    fill(g, SKY, 42, 3, 10, 11);
    acorn(g, 47, 8, 0.11);
  })],
  letterface: [0, sized(78, 52, (g) => {
    fill(g, '#ffffff', 0, 0, 78, 52);
    for (let i = -1; i < 9; i++) [[0, 4], [48, 52]].forEach(([a, b]) => poly(g, i % 2 ? BLUE : RED, [[i * 9.75, b], [i * 9.75 + 6, b], [i * 9.75 + 9, a], [i * 9.75 + 3, a]]));
    fill(g, '#ffc2d4', 58, 8, 14, 17);
    squirrelFace(g, 65, 17, 0.13);
    [13, 18, 23].forEach((y) => path(g, '#8fa3bf', [[38, y], [43, y - 2], [48, y], [53, y - 2]], 1.4));
    say(g, 'GRANDMA', INK, 31, 29, 6, 34);
    fill(g, INK, 14, 38.5, 28, 1.8);
    fill(g, INK, 14, 42.5, 20, 1.8);
  })],
  letterback: [0, sized(78, 52, (g) => {
    fill(g, '#fff6e2', 0, 0, 78, 52);
    [[4, 48, 30, 25], [74, 48, 48, 25]].forEach(([a, b, c, d]) => path(g, '#d9b98a', [[a, b], [c, d]], 1.8));
    poly(g, '#ffe6b8', [[0, 0], [78, 0], [39, 34]]);
    path(g, '#d9b98a', [[0, 0], [39, 34], [78, 0]], 2);
    heart(g, RED, 39, 30, 0.42);
  })],
  sacklabel: [0, sized(24, 17, (g) => {
    fill(g, NAVY, 0, 0, 24, 17);
    say(g, 'MAIL', '#ffffff', 12, 5, 7, 19);
  })],
  stampface: [0, sized(50, 12, (g) => {
    fill(g, '#ffffff', 0, 0, 50, 12);
    say(g, 'APPROVED', RED, 25, 3, 6, 42);
  })],
  bagpin: [0, sized(62, 28, (g) => {
    fill(g, TEAL, 0, 0, 62, 28);
    fill(g, CREAM, 0, 9, 62, 19);
    fill(g, INK, 0, 8, 62, 1.6);
    pinPic(g, 31, 17.6, 0.15);
    bowlBall(g, RED, 42, 20, 5.4);
    star(g, RED, 14, 18, 4.4);
  })],
  winnerplate: [0, sized(32, 14, (g) => {
    fill(g, GOLD, 0, 0, 32, 14);
    fill(g, '#fff3c4', 1.5, 1.5, 29, 11);
    say(g, 'WINNER', '#6b4a1c', 16, 4.4, 5, 25);
  })],
  pumpface: [0, sized(50, 106, (g) => {
    fill(g, RED, 0, 0, 50, 106);
    rounded(g, '#ffffff', 6, 6, 38, 30, 4);
    say(g, 'GAS', INK, 25, 10, 8);
    fill(g, INK, 10, 22, 30, 10);
    say(g, '1950', '#ffd34d', 25, 24, 6);
    fill(g, '#ffffff', 0, 44, 50, 6);
    rounded(g, '#b8322b', 8, 56, 34, 42, 4);
    star(g, YELLOW, 25, 77, 15);
  })],
  pumpglobe: [0, (g) => {
    fill(g, '#fffbe8');
    disc(g, RED, 128, 128, 104);
    disc(g, '#fffbe8', 128, 128, 86);
    say(g, 'GAS', RED, 128, 98, 58, 132);
  }],
  webbing: [0, (g) => {
    fill(g, '#ffffff');
    [0, 1, 2, 3].forEach((i) => (fill(g, GREEN, i * 64 + 10, 0, 26, N), fill(g, '#a5d14f', i * 64 + 44, 0, 10, N)));
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2) (fill(g, '#ffffff', x * 64, y * 64 + 10, 64, 26), fill(g, GREEN, x * 64, y * 64 + 17, 64, 12));
  }],
  doghousefront: [0, sized(62, 42, (g) => {
    fill(g, '#f3b27a', 0, 0, 62, 42);
    [10, 20, 30, 40].forEach((y) => fill(g, '#dd9458', 0, y, 62, 1.4));
    disc(g, '#4a2c1a', 31, 22, 13, 14);
    fill(g, '#4a2c1a', 18, 22, 26, 20);
    sides.forEach((a) => (disc(g, '#ffffff', 31 + a * 5, 23, 3.6), disc(g, INK, 31 + a * 5, 23.6, 1.8)));
    say(g, 'REX', '#ffffff', 9, 5, 5, 13);
  })],
  lemonsign: [0, sized(92, 58, (g) => {
    fill(g, YELLOW, 0, 0, 92, 58);
    for (let i = 0; i < 7; i++) fill(g, '#ffd766', i * 13.2, 0, 6.6, 58);
    rounded(g, '#ffffff', 7, 9, 78, 40, 5);
    say(g, 'LEMONADE', GREEN, 46, 14, 10, 68);
    [[22, 38], [70, 38]].forEach(([x, y]) => (disc(g, YELLOW, x, y, 9, 7), leaf(g, GREEN, x + 4, y - 6, 9, 3, -0.4)));
    say(g, '5', RED, 46, 30, 14);
  })],
  leafheap: [0, (g) => {
    fill(g, '#d9602a');
    const r = dice(23);
    for (let i = 0; i < 34; i++) {
      const [x, y, a, c] = [r() * N, r() * N, r() * 6, ['#f28a2e', '#f7c035', '#cf4630', '#e8582a', '#b8452a'][i % 5]];
      wrap(g, () => maple(g, c, x, y, 0.62, a));
    }
  }],
  cornstalk: [0, (g) => {
    for (let i = 0; i < 8; i++) (fill(g, ['#d9b65c', '#b9a24a', '#e6cc80', '#a8923c'][i % 4], i * 32, 0, 32, N), fill(g, '#8f7a30', i * 32, 0, 4, N));
    [[40, 40], [150, 90], [90, 170], [210, 200], [230, 40]].forEach(([x, y]) => leaf(g, '#8fa845', x, y, 70, 9, 1.2));
  }],
  corncob: [0, (g) => {
    fill(g, '#d99a1f');
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) rounded(g, (x * 2 + y) % 4 ? '#ffcf4a' : '#ffe48a', x * 51.2 + 5, y * 51.2 + 5, 41, 41, 12);
  }],
  canribs: [0, (g) => {
    for (let i = 0; i < 8; i++) (fill(g, '#aab4c2', i * 32, 0, 32, N), fill(g, '#d5dbe3', i * 32 + 5, 0, 13, N), fill(g, '#8792a3', i * 32 + 27, 0, 5, N));
    [0, 226].forEach((y) => fill(g, '#c2cad5', 0, y, N, 30));
  }],
  mainstreet: [0, sized(62, 16, (g) => {
    fill(g, '#ffffff', 0, 0, 62, 16);
    fill(g, '#2f7a4a', 1.4, 1.4, 59.2, 13.2);
    say(g, 'MAIN ST.', '#ffffff', 31, 4.4, 7, 48);
  })],
  nutavenue: [0, sized(56, 16, (g) => {
    fill(g, '#ffffff', 0, 0, 56, 16);
    fill(g, '#2f7a4a', 1.4, 1.4, 53.2, 13.2);
    say(g, 'NUT AVE.', '#ffffff', 28, 4.4, 7, 43);
  })],
  ridestripes: [0, (g) => {
    fill(g, YELLOW);
    [0, 128].forEach((x) => (poly(g, RED, [[x, 0], [x + 64, 0], [x + 128, 256], [x + 64, 256]]), star(g, '#ffffff', x + 96, 78, 34)));
  }],
  frontpage: [0, sized(56, 42, (g) => {
    fill(g, '#fdfaf0', 0, 0, 56, 42);
    say(g, 'NUT NEWS', INK, 28, 2.6, 6, 48);
    fill(g, INK, 3, 10.4, 50, 1);
    fill(g, '#ffd98a', 3, 13.4, 25, 25);
    pieSlice(g, 15, 25, 0.2);
    say(g, 'WHO', RED, 41, 14, 5.4);
    say(g, 'ATE IT', RED, 41, 21, 5.4, 22);
    [29.6, 32.6, 35.6].forEach((y) => fill(g, '#9a9588', 31, y, 21, 1.4));
  })],
  paperedges: [0, (g) => {
    for (let i = 0; i < 16; i++) (fill(g, i % 2 ? '#fdfaf0' : '#eae4d2', 0, i * 16, N, 16), fill(g, '#a9a392', 0, i * 16 + 13, N, 3));
  }],
  pieboard: [0, sized(50, 92, (g) => {
    fill(g, '#8a5532', 0, 0, 50, 92);
    fill(g, '#2c3a36', 4, 4, 42, 84);
    say(g, 'TODAY', '#ffffff', 25, 10, 8);
    pieRound(g, 25, 42, 14, PURPLE);
    say(g, 'BERRY', '#ffb3c9', 25, 64, 8);
    say(g, 'PIE', YELLOW, 25, 76, 8);
  })],
  basketweave: [0, (g) => {
    fill(g, '#8a5a2e');
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) rounded(g, (x + y) % 2 ? '#d9a55e' : '#c08a45', x * 64 + 3, y * 64 + 4, 58, 56, 14);
  }],
  mumflowers: [0, (g) => {
    fill(g, '#4f8a3a');
    const r = dice(41);
    for (let i = 0; i < 26; i++) {
      const [x, y, c] = [r() * N, r() * N, [ORANGE, YELLOW, '#d9502f'][i % 3]];
      wrap(g, () => {
        for (let k = 0; k < 8; k++) disc(g, c, x + Math.cos(k * 0.785) * 17, y + Math.sin(k * 0.785) * 17, 9.5);
        disc(g, c, x, y, 16);
        disc(g, '#8a4b1c', x, y, 6.4);
      });
    }
  }],
  // The top of a maple. It gets its color from where it's used
  mapleleaves: [0, (g) => {
    fill(g, '#ee8a3c');
    const r = dice(52);
    for (let i = 0; i < 40; i++) {
      const [x, y, a, c] = [r() * N, r() * N, r() * 6, ['#f7a14a', '#dd6f2c', '#ffbd62', '#e67c33'][i % 4]];
      wrap(g, () => maple(g, c, x, y, 0.55, a));
    }
  }],

  // ---- what's around the town
  upstairs: [0, sized(250, 230, (g) => {
    fill(g, '#ffffff', 0, 0, 250, 230);
    for (let i = 0; i < 12; i++) fill(g, '#ebe6e0', 0, i * 19.2, 250, 3);
    [66, 184].forEach((x, i) => {
      fill(g, '#ffffff', x - 29, 52, 58, 104);
      fill(g, '#7fa9c6', x - 24, 57, 48, 94);
      poly(g, '#a9cce2', [[x - 24, 120], [x + 12, 57], [x + 24, 57], [x + 24, 70], [x - 22, 151], [x - 24, 151]]);
      fill(g, '#ffffff', x - 2, 57, 4, 94);
      fill(g, '#ffffff', x - 24, 101, 48, 4);
      sides.forEach((a) => (fill(g, '#5a7f6a', x + a * 39 - 9, 50, 18, 108), [0, 1, 2, 3, 4, 5].forEach((k) => fill(g, '#486a57', x + a * 39 - 6, 58 + k * 16, 12, 3))));
      fill(g, '#8a5532', x - 32, 160, 64, 14);
      for (let k = 0; k < 6; k++) disc(g, [RED, YELLOW, PINK][(k + i) % 3], x - 26 + k * 10.4, 157, 7);
    });
  })],
  acornflag: [0, sized(150, 85, (g) => {
    fill(g, BLUE, 0, 0, 150, 85);
    fill(g, '#ffffff', 0, 34, 150, 17);
    disc(g, YELLOW, 75, 42, 32);
    acorn(g, 75, 45, 0.62);
  })],
  churchwall: [0, (g) => {
    fill(g, '#fffaf0');
    for (let i = 0; i < 10; i++) fill(g, '#e9e1d0', 0, i * 25.6, N, 4);
    fill(g, '#e9dcc3', 84, 92, 88, 124);
    disc(g, '#e9dcc3', 128, 92, 44);
    disc(g, '#6f93c8', 128, 92, 34);
    fill(g, '#6f93c8', 94, 92, 68, 114);
    [[128, 82, YELLOW, 20], [111, 134, RED, 13], [145, 134, GREEN, 13], [111, 178, GREEN, 13], [145, 178, RED, 13]].forEach(([x, y, c, r]) => disc(g, c, x, y, r));
    fill(g, '#fffaf0', 125, 60, 6, 146);
  }],
  watertower: [0, sized(300, 100, (g) => {
    fill(g, '#bfe3f5', 0, 0, 300, 100);
    fill(g, '#ffffff', 0, 8, 300, 8);
    fill(g, '#ffffff', 0, 84, 300, 8);
    say(g, 'ACORN HILL', '#c9402f', 128, 34, 32, 190);
    acorn(g, 258, 54, 0.72);
  })],
  farmbarn: [0, sized(160, 100, (g) => {
    for (let i = 0; i < 16; i++) fill(g, i % 2 ? '#c9402f' : '#b83628', i * 10, 0, 10, 100);
    fill(g, '#ffffff', 50, 34, 60, 66);
    fill(g, '#a52e22', 54, 38, 52, 62);
    path(g, '#ffffff', [[56, 40], [104, 98]], 4);
    path(g, '#ffffff', [[104, 40], [56, 98]], 4);
    fill(g, '#ffffff', 78, 38, 4, 62);
    [18, 142].forEach((x) => (fill(g, '#ffffff', x - 11, 38, 22, 26), fill(g, '#4a2420', x - 8, 41, 16, 20)));
    fill(g, '#ffffff', 68, 8, 24, 18);
    fill(g, '#4a2420', 71, 11, 18, 12);
  })],
});
