// The school: a hallway full of lockers, six kinds of classes, lunch, a gym, and a playground with the school bus. Its mascot
// is an owl. Floor plan (28 x 20 meters):
//
//   classroom | art room | music room | science lab
//   hallway, with lockers             | library, with a tree to read under
//   cafeteria | gym | principal's office
//             |     | playground, with a slide and the school bus
import { building } from './building.js';
import { N, across, addPatterns, checks, cloud, dice, disc, fill, leaf, poly, shelves, sized, smile, spot, star, stare, sun, word, wrap } from './textures.js';
import * as T from './things.js';

const H = 3.2;
const paper = (tex, color = '#ffffff') => ({ tex, color, world: true });
const picture = (tex) => ({ tex, color: '#ffffff', fit: true });
const glow = (color) => ({ tex: 'plain', color, glow: true });
const lit = (tex) => ({ tex, color: '#ffffff', fit: true, glow: true });
const PRINT = (tex, u = 2, v = 1, color = '#ffffff') => ({ tex, color, fit: [u, v] });
const around = (look) => Object.fromEntries([0, 1, 4, 5].map((i) => [i, look])); // the four sides of a box
const unseen = { solid: false };
const sides = [-1, 1];
const RED = '#e0483e';
const BLUE = '#2f74d0';
const NAVY = '#26406f';
const YELLOW = '#ffc93c';
const ORANGE = '#ff8a3c';
const GREEN = '#3fae6a';
const LIME = '#8fd45e';
const TEAL = '#2fa39a';
const PURPLE = '#7d5bc4';
const PINK = '#ff9db5';
const CREAM = '#fff6e0';
const BRASS = '#e8b23a';
const STEEL = '#c3ccd6';
const GRAY = '#7f8a99';
const INK = '#2b2b33';
const BROWN = '#8a5a33';
const WOOD = { tex: 'wood', color: '#d9a566' };
const DARK = { tex: 'wood', color: '#8a5a38' };
const RAINBOW = [RED, ORANGE, YELLOW, LIME, GREEN, '#3fb3e0', BLUE, PURPLE];

const ROOMS = [
  { id: 'classroom', name: 'Classroom', x0: 0, x1: 7, z0: 0, z1: 6.5, wall: paper('pencilfence'), floor: paper('numberfloor'), ceiling: '#f4f8fb', trim: '#ffffff' },
  { id: 'art', name: 'Art room', x0: 7, x1: 13, z0: 0, z1: 6.5, wall: paper('dripwall'), floor: paper('splatfloor'), ceiling: '#fffaf0', trim: '#ffffff' },
  { id: 'music', name: 'Music room', x0: 13, x1: 19.5, z0: 0, z1: 6.5, wall: paper('notewall'), floor: paper('notefloor'), ceiling: '#efe6fb', trim: YELLOW },
  { id: 'lab', name: 'Science lab', x0: 19.5, x1: 28, z0: 0, z1: 6.5, wall: paper('hexwall'), floor: paper('labfloor'), ceiling: '#eefaf6', trim: '#ffffff' },
  { id: 'hallway', name: 'Hallway', x0: 0, x1: 19.5, z0: 6.5, z1: 10.5, busy: true, wall: paper('corridor'), floor: paper('schoolchecks'), ceiling: '#f7f4ea', trim: NAVY },
  { id: 'library', name: 'Library', x0: 19.5, x1: 28, z0: 6.5, z1: 14, wall: paper('spinewall'), front: paper('schoolbrick'), floor: paper('readingfloor'), ceiling: '#f6ead2', trim: BROWN },
  { id: 'cafeteria', name: 'Cafeteria', x0: 0, x1: 7.5, z0: 10.5, z1: 20, wall: paper('lunchwall'), floor: paper('lunchfloor'), ceiling: '#fff8ea', trim: '#ffffff' },
  { id: 'gym', name: 'Gym', x0: 7.5, x1: 14.5, z0: 10.5, z1: 20, wall: paper('padwall'), front: paper('schoolbrick'), floor: paper('gymfloor'), ceiling: '#e6edf4', trim: NAVY },
  { id: 'office', name: 'Principal’s office', x0: 14.5, x1: 19.5, z0: 10.5, z1: 14, wall: paper('officewall'), front: paper('schoolbrick'), floor: paper('argyle'), ceiling: '#f6eedd', trim: '#6b3f28' },
  { id: 'playground', name: 'Playground', x0: 14.5, x1: 28, z0: 14, z1: 20, open: true, wall: paper('yardfence'), floor: paper('playfloor') },
];
const LINKS = [
  ['classroom', 'hallway', [[2.4, 3.8]]],
  ['classroom', 'art', [[4.3, 5.7]]],
  ['art', 'hallway', [[9.2, 10.6]]],
  ['art', 'music', [[1.2, 2.6]]],
  ['music', 'hallway', [[15.4, 16.8]]],
  ['music', 'lab', [[4.2, 5.6]]],
  ['lab', 'library', [[22.6, 24.0]]],
  ['hallway', 'library', [[7.6, 9.4, 2.4]]],
  ['hallway', 'cafeteria', [[2.4, 4.4, 2.4]]],
  ['hallway', 'gym', [[10.3, 11.9]]],
  ['hallway', 'office', [[16.4, 17.8]]],
  ['cafeteria', 'gym', [[14.5, 16.0]]],
  ['gym', 'playground', [[15.6, 17.4, 2.4]]],
  ['office', 'playground', [[15.2, 16.6]]],
  ['library', 'playground', [[24.4, 26.2, 2.4]]],
];

// ---------------------------------------------------------------- what's loose

const eyes = (f, y, z, apart, r = 0.02) => sides.forEach((a) => f.ball(a * apart, y, z, r, INK, unseen));

const schoolChair = (color) => (f) => {
  f.box(0, 0.4, 0.01, 0.46, 0.06, 0.46, color);
  f.box(0, 0.54, -0.21, 0.46, 0.42, 0.05, color);
  f.box(0, 0.78, -0.183, 0.18, 0.05, 0.01, INK, unseen);
  sides.forEach((a) => {
    f.box(a * 0.19, 0, 0.19, 0.035, 0.4, 0.035, STEEL, unseen);
    f.box(a * 0.19, 0, -0.21, 0.035, 0.58, 0.035, STEEL, unseen);
  });
  f.bump(0, 0, 0, 0.42, 0.4, 0.44);
};
const labStool = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.05, GRAY);
  f.cyl(0, 0.05, 0, 0.04, 0.48, STEEL, unseen);
  f.cyl(0, 0.2, 0, 0.15, 0.03, STEEL, unseen);
  f.cyl(0, 0.52, 0, 0.22, 0.1, TEAL);
  f.cyl(0, 0.62, 0, 0.2, 0.03, '#57c6bd', unseen);
  f.bump(0, 0.05, 0, 0.34, 0.47, 0.34);
};
const beanbag = (f) => {
  f.ball(0, 0.2, 0.04, 0.38, LIME, { squash: 0.6 });
  f.ball(0, 0.4, -0.14, 0.27, LIME, { squash: 0.95 });
  f.ball(0, 0.66, -0.16, 0.06, GREEN, unseen);
};
const hopper = (f) => {
  f.ball(0, 0.32, 0, 0.32, ORANGE);
  sides.forEach((a) => {
    f.cyl(a * 0.13, 0.56, 0, 0.045, 0.24, ORANGE, unseen);
    f.ball(a * 0.13, 0.82, 0, 0.065, '#ffb27a', unseen);
    f.ball(a * 0.11, 0.42, 0.27, 0.045, '#ffffff', unseen);
    f.ball(a * 0.11, 0.42, 0.305, 0.022, INK, unseen);
    f.ball(a * 0.17, 0.3, 0.25, 0.04, '#ffb27a', { ...unseen, squash: 0.6 });
  });
  f.box(0, 0.25, 0.3, 0.14, 0.03, 0.02, INK, unseen);
};
const backpack = (color, pocket, face = false) => (f) => {
  f.box(0, 0, 0, 0.44, 0.46, 0.24, color);
  f.log(0, 0.46, 0, 0.12, 0.44, 'x', color);
  f.box(0, 0.05, 0.15, 0.34, 0.24, 0.08, pocket);
  f.box(0, 0.24, 0.193, 0.3, 0.02, 0.01, CREAM, unseen);
  f.box(0, 0.38, 0.122, 0.42, 0.02, 0.01, CREAM, unseen);
  sides.forEach((a) => f.box(a * 0.13, 0.06, -0.14, 0.07, 0.44, 0.04, pocket, unseen));
  f.box(0, 0.57, -0.02, 0.14, 0.09, 0.04, pocket, unseen);
  if (face) {
    sides.forEach((a) => {
      f.ball(a * 0.09, 0.47, 0.12, 0.062, '#ffffff', unseen);
      f.ball(a * 0.09, 0.47, 0.165, 0.028, INK, unseen);
      f.cyl(a * 0.15, 0.54, 0, 0.06, 0.14, color, { ...unseen, r2: 0.01, sides: 8 });
    });
  } else f.ball(0.12, 0.17, 0.2, 0.035, YELLOW, unseen);
};
const gymBag = (f) => {
  f.log(0, 0.19, 0, 0.19, 0.72, 'x', BLUE, { cap: { tex: 'plain', color: NAVY } });
  sides.forEach((a) => f.log(a * 0.17, 0.19, 0, 0.196, 0.06, 'x', YELLOW, unseen));
  f.box(0, 0.36, 0, 0.5, 0.03, 0.03, CREAM, unseen);
  sides.forEach((a) => f.box(a * 0.17, 0.36, 0.05, 0.05, 0.12, 0.03, YELLOW, unseen));
  f.box(0, 0.46, 0.05, 0.39, 0.035, 0.035, YELLOW, unseen);
};
const lunchbox = (f) => {
  f.box(0, 0, 0, 0.52, 0.38, 0.24, RED, { sides: { [f.front]: picture('lunchboxlid') } });
  f.box(0, 0.24, 0, 0.526, 0.03, 0.246, CREAM, unseen);
  sides.forEach((a) => f.box(a * 0.1, 0.38, 0, 0.03, 0.08, 0.03, INK, unseen));
  f.box(0, 0.45, 0, 0.23, 0.035, 0.04, INK, unseen);
};
const cookieJar = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.36, PRINT('cookiejar', 3, 1), { r2: 0.22 });
  f.cyl(0, 0.36, 0, 0.23, 0.06, RED);
  f.cyl(0, 0.42, 0, 0.17, 0.04, RED, unseen);
  f.ball(0, 0.5, 0, 0.055, YELLOW, unseen);
};
const apple = (f) => {
  f.ball(0, 0.28, 0, 0.31, RED, { squash: 0.9 });
  [[0.1, 0.06], [-0.1, 0.06], [0, -0.1]].forEach(([x, z]) => f.ball(x, 0.42, z, 0.17, RED, { ...unseen, squash: 0.8 }));
  f.cyl(0, 0.5, 0, 0.025, 0.17, BROWN, unseen);
  f.ball(0.1, 0.64, 0, 0.1, GREEN, { ...unseen, squash: 0.35 });
  f.ball(-0.15, 0.4, 0.2, 0.045, '#ffb3a8', unseen);
};
const milkCarton = (f) => {
  f.box(0, 0, 0, 0.38, 0.48, 0.38, '#ffffff', { sides: around(picture('milkcarton')) });
  f.roof(0, 0.48, 0, 0.38, 0.2, 0.38, 'x', BLUE, { end: '#ffffff' });
  f.box(0, 0.64, 0, 0.38, 0.1, 0.05, '#ffffff', unseen);
};
const juiceBox = (f) => {
  f.box(0, 0, 0, 0.34, 0.5, 0.26, ORANGE, { sides: { [f.front]: picture('juicebox'), [f.back]: picture('juicebox') } });
  f.cyl(0.08, 0.5, 0, 0.02, 0.13, '#ffffff', unseen);
  f.box(0.03, 0.62, 0, 0.13, 0.035, 0.035, RED, unseen);
};
const lunchTray = (f) => {
  f.box(0, 0, 0, 0.64, 0.05, 0.48, TEAL);
  f.box(0, 0.05, 0, 0.58, 0.012, 0.42, '#57c6bd', unseen);
  f.box(-0.2, 0.05, -0.08, 0.13, 0.2, 0.13, '#ffffff', { sides: { [f.front]: picture('milkcarton') } });
  f.roof(-0.2, 0.25, -0.08, 0.13, 0.08, 0.13, 'x', BLUE, unseen);
  f.ball(0.2, 0.13, -0.1, 0.09, RED);
  f.cyl(0.2, 0.2, -0.1, 0.01, 0.06, BROWN, unseen);
  f.cyl(0.02, 0.06, 0.08, 0.12, 0.05, '#d99a55');
  f.cyl(0.02, 0.11, 0.08, 0.13, 0.025, LIME, unseen);
  f.cyl(0.02, 0.13, 0.08, 0.12, 0.03, '#7a4326', unseen);
  f.ball(0.02, 0.16, 0.08, 0.12, '#e0a45c', { squash: 0.6 });
  f.box(0.22, 0.06, 0.12, 0.12, 0.07, 0.1, YELLOW, unseen);
};
const sandwich = (f) => {
  f.box(0, 0, 0, 0.52, 0.1, 0.52, '#e0aa66', { sides: { 2: '#fbe8c4' } });
  f.box(0, 0.1, 0, 0.56, 0.035, 0.56, LIME, unseen);
  f.box(0, 0.135, 0, 0.5, 0.05, 0.5, '#f29a94');
  f.box(0, 0.185, 0, 0.54, 0.03, 0.54, YELLOW, unseen);
  sides.forEach((a) => sides.forEach((c) => f.cyl(a * 0.13, 0.215, c * 0.13, 0.12, 0.045, RED, unseen)));
  f.box(0, 0.26, 0, 0.52, 0.1, 0.52, '#e0aa66', { sides: { 2: '#e8b878' } });
  f.cyl(0, 0.36, 0, 0.012, 0.13, CREAM, unseen);
  f.ball(0, 0.5, 0, 0.05, GREEN, unseen);
  f.bump(0, 0, 0, 0.5, 0.36, 0.5);
};
const pizzas = (f) => [[0, 0], [0.012, -0.01], [-0.012, 0.012], [0.01, 0.01], [0, -0.012]].forEach(([x, z], i) => f.box(x, i * 0.085, z, 0.56, 0.08, 0.56, i % 2 ? '#f3e3c6' : '#fff3dc', { sides: { 2: picture('pizzabox') } }));

const crayons = (f) => {
  f.box(0, 0, 0, 0.5, 0.42, 0.28, YELLOW, { sides: { [f.front]: picture('crayonbox'), [f.back]: picture('crayonbox') } });
  RAINBOW.forEach((c, i) => {
    const [x, z] = [-0.18 + (i % 4) * 0.12, i < 4 ? -0.06 : 0.06];
    f.cyl(x, 0.4, z, 0.048, 0.12 + (i % 3) * 0.03, c, { ...unseen, sides: 8 });
    f.cyl(x, 0.52 + (i % 3) * 0.03, z, 0.04, 0.08, c, { ...unseen, r2: 0.01, sides: 8 });
  });
  f.bump(0, 0.42, 0, 0.44, 0.14, 0.22);
};
const glue = (f) => {
  f.cyl(0, 0, 0, 0.18, 0.46, '#ffffff');
  f.cyl(0, 0.12, 0, 0.184, 0.22, PRINT('gluelabel', 2, 1), unseen);
  f.cyl(0, 0.46, 0, 0.18, 0.08, '#ffffff', { ...unseen, r2: 0.1 });
  f.cyl(0, 0.54, 0, 0.1, 0.05, ORANGE, unseen);
  f.cyl(0, 0.59, 0, 0.085, 0.2, ORANGE, { r2: 0.025, solid: false });
  f.bump(0, 0.46, 0, 0.2, 0.26, 0.2);
};
const paintBucket = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.36, STEEL, { r2: 0.21, cap: { tex: 'plain', color: PURPLE } });
  f.cyl(0, 0.33, 0, 0.222, 0.04, STEEL, { ...unseen, cap: { tex: 'plain', color: PURPLE } });
  f.cyl(0, 0.08, 0, 0.212, 0.17, CREAM, unseen);
  [[0.0, 0.2], [0.6, 0.13], [-0.7, 0.24], [2.4, 0.16]].forEach(([a, h]) => f.box(Math.sin(a) * 0.212, 0.36 - h, Math.cos(a) * 0.212, 0.05, h, 0.03, PURPLE, unseen));
  f.log(0.02, 0.4, 0.02, 0.025, 0.5, 'x', WOOD, unseen);
  f.box(-0.24, 0.35, 0.02, 0.1, 0.1, 0.09, PURPLE, unseen);
};
const brushes = (f) => {
  f.cyl(0, 0, 0, 0.16, 0.36, PRINT('crazydots', 3, 1), { r2: 0.19 });
  [[-0.08, 0.04, RED, 0.2], [0.08, 0.05, BLUE, -0.2], [0, -0.07, YELLOW, 0.06], [0.03, 0.08, GREEN, -0.05], [-0.06, -0.06, PURPLE, 0.22]].forEach(([x, z, c, a], i) => {
    const long = 0.4 + (i % 3) * 0.07;
    f.cyl(x - a * 0.3, 0.3, z, 0.018, long, WOOD, { ...unseen, tilt: [2, a * 0.7], sides: 6 });
    f.ball(x - a * 0.62, 0.36 + long, z, 0.045, c, { ...unseen, squash: 1.9 });
  });
  f.bump(0, 0.36, 0, 0.22, 0.38, 0.2);
};

const bassDrum = (f) => {
  f.log(0, 0.36, 0, 0.36, 0.34, 'z', RED, { cap: picture('drumhead') });
  sides.forEach((a) => f.log(0, 0.36, a * 0.16, 0.375, 0.04, 'z', BRASS, { ...unseen, cap: picture('drumhead') }));
  sides.forEach((a) => f.box(a * 0.24, 0, 0, 0.05, 0.16, 0.3, INK, unseen));
  f.cyl(0, 0.7, 0, 0.018, 0.2, STEEL, unseen);
  f.cyl(0, 0.89, 0, 0.21, 0.02, BRASS, { ...unseen, r2: 0.05, sides: 16 });
};
const doubleBass = (f) => {
  const wood = '#c9682c';
  f.log(0, 0.32, 0, 0.27, 0.18, 'z', wood);
  f.log(0, 0.68, 0, 0.2, 0.18, 'z', wood);
  sides.forEach((a) => f.box(a * 0.11, 0.38, 0.093, 0.022, 0.2, 0.01, INK, unseen));
  f.box(0, 0.2, 0.1, 0.09, 0.2, 0.03, INK, unseen);
  f.box(0, 0.5, 0.11, 0.14, 0.03, 0.05, CREAM, unseen);
  f.box(0, 0.56, 0.1, 0.06, 0.78, 0.04, INK);
  f.ball(0, 1.38, 0.09, 0.06, wood, unseen);
  sides.forEach((a) => [1.22, 1.3].forEach((y) => f.ball(a * 0.07, y, 0.09, 0.022, BRASS, unseen)));
  f.box(0, 0, 0, 0.3, 0.07, 0.24, INK, unseen);
};
const musicStand = (f) => {
  [0.5, 2.6, 4.7].forEach((a) => f.box(Math.sin(a) * 0.12, 0, Math.cos(a) * 0.12, 0.05 + Math.abs(Math.sin(a)) * 0.2, 0.04, 0.05 + Math.abs(Math.cos(a)) * 0.2, INK, unseen));
  f.cyl(0, 0.02, 0, 0.022, 0.86, INK);
  f.box(0, 0.8, 0.02, 0.6, 0.42, 0.03, INK, { ...unseen, tilt: [0, -0.28] });
  f.box(0, 0.83, 0.045, 0.52, 0.36, 0.02, '#ffffff', { ...unseen, tilt: [0, -0.28], sides: { [f.front]: picture('sheetmusic') } });
  f.box(0, 0.79, 0.1, 0.6, 0.03, 0.08, INK, unseen);
  f.bump(0, 0.8, 0.02, 0.56, 0.4, 0.16);
};
const tuba = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.05, INK);
  f.log(0.02, 0.36, 0, 0.28, 0.17, 'z', BRASS);
  f.log(0.02, 0.36, 0, 0.17, 0.185, 'z', '#b07f1c', unseen);
  f.log(0.02, 0.36, 0, 0.1, 0.2, 'z', BRASS, unseen);
  f.cyl(-0.12, 0.44, 0, 0.075, 0.42, BRASS, { ...unseen, r2: 0.11 });
  f.cyl(-0.12, 0.84, 0, 0.11, 0.24, BRASS, { ...unseen, r2: 0.3, cap: { tex: 'plain', color: '#8a5f14' } });
  [0.05, 0.13, 0.21].forEach((x) => (f.cyl(x, 0.55, 0.05, 0.028, 0.2, STEEL, unseen), f.ball(x, 0.77, 0.05, 0.034, CREAM, unseen)));
  f.box(0.13, 0.72, 0.05, 0.24, 0.025, 0.04, BRASS, unseen);
  f.bump(-0.02, 0.6, 0, 0.36, 0.24, 0.2);
  f.bump(-0.1, 0.84, 0, 0.42, 0.24, 0.42);
};
const xylophone = (f) => {
  f.box(0, 0, 0, 0.86, 0.42, 0.3, WOOD);
  RAINBOW.forEach((c, i) => f.box(-0.4 + i * 0.114, 0.42, 0, 0.095, 0.045, 0.5 - i * 0.025, c, unseen));
  [[-0.12, 0.3], [0.16, -0.25]].forEach(([x, a]) => {
    f.box(x, 0.49, 0.04, 0.025, 0.02, 0.36, CREAM, { ...unseen, tilt: [1, a] });
    f.ball(x - a * 0.55, 0.5, -0.14, 0.035, INK, unseen);
  });
};
const speaker = (f) => {
  f.box(0, 0, 0, 0.52, 1.0, 0.42, INK, { sides: { [f.front]: picture('speakerfront') } });
  f.box(0, 1.0, 0, 0.3, 0.05, 0.05, STEEL, unseen);
};

const microscope = (f) => {
  f.box(0, 0, 0, 0.36, 0.08, 0.44, BLUE);
  f.box(0, 0.08, -0.15, 0.13, 0.5, 0.11, '#ffffff');
  f.box(0, 0.28, 0.03, 0.28, 0.04, 0.26, INK, unseen);
  f.box(0, 0.322, 0.05, 0.14, 0.008, 0.05, '#bff0ff', unseen);
  f.box(0, 0.54, -0.07, 0.13, 0.1, 0.28, '#ffffff', unseen);
  f.cyl(0, 0.42, 0.05, 0.06, 0.32, BLUE, unseen);
  f.cyl(0, 0.36, 0.05, 0.03, 0.08, STEEL, unseen);
  f.cyl(0, 0.74, 0.05, 0.045, 0.1, INK, unseen);
  f.log(0, 0.24, -0.15, 0.06, 0.24, 'x', YELLOW, unseen);
  f.bump(0, 0.28, 0, 0.26, 0.5, 0.26);
};
const flask = (f) => {
  f.cyl(0, 0, 0, 0.28, 0.24, '#6fdc5a', { r2: 0.19, solid: false });
  f.cyl(0, 0.24, 0, 0.19, 0.18, '#dff6f4', { ...unseen, r2: 0.09 });
  f.cyl(0, 0.42, 0, 0.09, 0.22, '#dff6f4', unseen);
  f.cyl(0, 0.63, 0, 0.115, 0.04, '#ffffff', unseen);
  [[0, 0.72, 0.07], [0.09, 0.8, 0.05], [-0.07, 0.84, 0.045], [0.02, 0.92, 0.035]].forEach(([x, y, r]) => f.ball(x, y, 0, r, '#a8f08f', unseen));
  [[0.16, 0.1, 0.15], [-0.12, 0.13, 0.19], [0.02, 0.07, 0.25]].forEach(([x, y, z]) => f.ball(x, y, z, 0.035, '#c9ffb8', unseen));
  f.bumpRound(0, 0, 0, 0.25, 0.24);
  f.bump(0, 0.24, 0, 0.24, 0.42, 0.24);
};
const robot = (f) => {
  sides.forEach((a) => {
    f.box(a * 0.11, 0, 0.02, 0.15, 0.07, 0.24, INK, unseen);
    f.box(a * 0.11, 0.07, 0, 0.09, 0.14, 0.09, STEEL, unseen);
    f.box(a * 0.27, 0.32, 0, 0.07, 0.24, 0.09, STEEL, unseen);
    f.ball(a * 0.27, 0.3, 0, 0.06, ORANGE, unseen);
    f.log(a * 0.19, 0.79, 0, 0.05, 0.05, 'x', ORANGE, unseen);
  });
  f.box(0, 0.2, 0, 0.44, 0.42, 0.3, '#7fd0e8', { sides: { [f.front]: picture('robotpanel') } });
  f.box(0, 0.66, 0, 0.34, 0.27, 0.27, '#a9e3f3', { sides: { [f.front]: picture('robotface') } });
  f.cyl(0, 0.62, 0, 0.06, 0.05, INK, unseen);
  f.cyl(0, 0.93, 0, 0.012, 0.12, STEEL, unseen);
  f.ball(0, 1.07, 0, 0.045, glow(RED), unseen);
  f.bump(0, 0, 0, 0.38, 0.2, 0.26);
};
const skeleton = (f) => {
  const bone = '#fdf8ea';
  f.cyl(0, 0, 0, 0.21, 0.04, INK);
  f.cyl(0, 0.04, -0.05, 0.018, 0.96, STEEL, unseen);
  f.ball(0, 1.12, 0, 0.14, bone);
  f.box(0, 0.96, 0.03, 0.14, 0.07, 0.14, bone, unseen);
  sides.forEach((a) => {
    f.ball(a * 0.052, 1.13, 0.115, 0.036, INK, unseen);
    f.box(a * 0.19, 0.62, 0, 0.035, 0.24, 0.035, bone, unseen);
    f.box(a * 0.22, 0.4, 0.02, 0.03, 0.22, 0.03, bone, unseen);
    f.ball(a * 0.22, 0.38, 0.03, 0.04, bone, unseen);
    f.box(a * 0.07, 0.06, 0, 0.045, 0.36, 0.045, bone, unseen);
    f.box(a * 0.07, 0.04, 0.03, 0.06, 0.04, 0.13, bone, unseen);
  });
  f.box(0, 0.995, 0.105, 0.09, 0.015, 0.01, INK, unseen);
  f.box(0, 0.42, 0, 0.045, 0.54, 0.05, bone, unseen);
  [[0.84, 0.36], [0.76, 0.32], [0.68, 0.28], [0.6, 0.22]].forEach(([y, w]) => f.box(0, y, 0.02, w, 0.035, 0.15, bone, unseen));
  f.box(0, 0.4, 0, 0.21, 0.08, 0.1, bone, unseen);
  f.bump(0, 0.04, 0, 0.36, 0.95, 0.18);
};
const volcano = (f) => {
  f.box(0, 0, 0, 0.8, 0.05, 0.8, LIME);
  f.cyl(0, 0.05, 0, 0.37, 0.5, '#8a5f45', { ...unseen, r2: 0.13, cap: { tex: 'plain', color: '#ff7a2e', glow: true } });
  [[0.3, 0.34], [2.3, 0.24], [4.4, 0.3]].forEach(([a, h]) => f.box(Math.sin(a) * 0.215, 0.52 - h, Math.cos(a) * 0.215, 0.09, h, 0.09, glow('#ff7a2e'), unseen));
  [[0, 0.62, 0.09], [0.08, 0.7, 0.07], [-0.05, 0.78, 0.055]].forEach(([x, y, r], i) => f.ball(x, y, 0, r, glow(i % 2 ? '#ffd35a' : '#ff9a3e'), unseen));
  [[-0.3, 0.3], [0.31, 0.29], [0.3, -0.3]].forEach(([x, z]) => f.cyl(x, 0.05, z, 0.055, 0.17, GREEN, { ...unseen, r2: 0.005, sides: 7 }));
  f.bumpRound(0, 0.05, 0, 0.34, 0.25);
  f.bumpRound(0, 0.3, 0, 0.23, 0.25);
};
const orrery = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.07, DARK);
  f.cyl(0, 0.07, 0, 0.03, 0.6, BRASS);
  f.ball(0, 0.76, 0, 0.14, glow('#ffc93c'));
  [[0.4, 0.24, 0.06, '#6db3e8'], [2.3, 0.33, 0.085, '#e8825a'], [4.2, 0.36, 0.1, '#f0cf8a'], [5.5, 0.25, 0.05, '#7bc88f']].forEach(([a, r, s, c], i) => {
    const y = 0.5 + i * 0.05;
    f.box((Math.sin(a) * r) / 2, y, (Math.cos(a) * r) / 2, r, 0.02, 0.02, BRASS, { ...unseen, tilt: [1, a - Math.PI / 2] });
    f.cyl(Math.sin(a) * r, y, Math.cos(a) * r, 0.01, 0.16, BRASS, unseen);
    f.ball(Math.sin(a) * r, y + 0.2, Math.cos(a) * r, s, c, unseen);
    if (i === 2) f.cyl(Math.sin(a) * r, y + 0.19, Math.cos(a) * r, 0.16, 0.015, '#d9a566', { ...unseen, sides: 16 });
  });
  f.bump(0, 0.5, 0, 0.6, 0.36, 0.6);
};
const magnet = (f) => {
  sides.forEach((a) => {
    f.box(a * 0.21, 0, 0, 0.17, 0.15, 0.18, '#e8edf2');
    f.box(a * 0.21, 0.15, 0, 0.17, 0.26, 0.18, RED);
    f.box(a * 0.17, 0.41, 0, 0.17, 0.12, 0.18, RED);
  });
  f.box(0, 0.49, 0, 0.36, 0.14, 0.18, RED);
  [[-0.3, 0.62, -0.5], [0, 0.72, 0], [0.3, 0.62, 0.5]].forEach(([x, y, a]) => f.box(x, y, 0, 0.03, 0.1, 0.03, YELLOW, { ...unseen, tilt: [2, -a] }));
  f.box(0, 0, 0, 0.7, 0.03, 0.26, DARK, unseen);
  f.bump(0, 0, 0, 0.5, 0.5, 0.16);
};

const ballCart = (f) => {
  f.box(0, 0.09, 0, 0.82, 0.42, 0.52, BLUE, { sides: around(PRINT('ballcage', 2, 1)) });
  sides.forEach((a) => sides.forEach((c) => f.ball(a * 0.34, 0.05, c * 0.2, 0.05, INK, unseen)));
  [[-0.25, 0.1, picture('basketball')], [0.02, 0.12, '#ffffff'], [0.27, 0.1, RED], [-0.13, -0.12, YELLOW], [0.15, -0.12, picture('soccerball')]].forEach(([x, z, c]) => f.ball(x, 0.55, z, 0.13, c, unseen));
  f.bump(0, 0.5, 0, 0.72, 0.16, 0.42);
  f.bump(0, 0, 0, 0.76, 0.1, 0.46);
};
const vault = (f) => {
  [[0.96, 0], [0.9, 0.2], [0.84, 0.4]].forEach(([w, y], i) => {
    f.box(0, y, 0, w, 0.19, 0.46 - i * 0.03, WOOD);
    f.box(0, y + 0.19, 0, w - 0.04, 0.012, 0.42 - i * 0.03, INK, unseen);
    f.box(0, y + 0.07, 0, 0.2, 0.06, 0.464 - i * 0.03, INK, unseen);
  });
  f.box(0, 0.6, 0, 0.84, 0.12, 0.42, '#a8562e');
  f.log(0, 0.7, 0, 0.1, 0.84, 'x', '#a8562e', unseen);
};
const kettlebell = (f) => {
  f.ball(0, 0.2, 0, 0.22, PURPLE, { squash: 0.92 });
  sides.forEach((a) => f.box(a * 0.11, 0.33, 0, 0.055, 0.17, 0.07, INK, unseen));
  f.log(0, 0.5, 0, 0.038, 0.28, 'x', INK, unseen);
  f.log(0, 0.2, 0.17, 0.1, 0.08, 'z', CREAM, unseen);
  f.box(0, 0.16, 0.21, 0.07, 0.08, 0.01, PURPLE, unseen);
  f.bump(0, 0.38, 0, 0.26, 0.14, 0.08);
};
const rolledMat = (f) => {
  f.cyl(0, 0, 0, 0.23, 0.98, BLUE, { cap: picture('matroll') });
  [0.2, 0.7].forEach((y) => f.cyl(0, y, 0, 0.236, 0.07, YELLOW, { ...unseen, cap: picture('matroll') }));
};

const bigBook = (f) => {
  f.box(0, 0, 0, 0.6, 0.08, 0.34, DARK);
  sides.forEach((a) => {
    f.box(a * 0.19, 0.08, 0, 0.36, 0.52, 0.07, RED, { ...unseen, tilt: [1, -a * 0.32] });
    f.box(a * 0.18, 0.11, 0.045, 0.33, 0.46, 0.06, '#fffdf3', { ...unseen, tilt: [1, -a * 0.32], sides: { [f.front]: picture(a < 0 ? 'storypage1' : 'storypage2') } });
  });
  f.bump(0, 0.08, 0.02, 0.68, 0.52, 0.14);
};
const bookCart = (f) => {
  f.box(0, 0.08, 0, 0.82, 0.8, 0.42, TEAL, { sides: { [f.front]: picture('cartbooks'), [f.back]: picture('cartbooks') } });
  sides.forEach((a) => {
    sides.forEach((c) => f.ball(a * 0.34, 0.045, c * 0.15, 0.045, INK, unseen));
    f.box(a * 0.43, 0.7, 0, 0.04, 0.3, 0.38, TEAL);
  });
  [[-0.26, RED, 0.2], [-0.19, YELLOW, 0.17], [-0.12, BLUE, 0.21], [0.02, GREEN, 0.18], [0.09, PURPLE, 0.2]].forEach(([x, c, h]) => f.box(x, 0.88, 0, 0.06, h, 0.26, c, unseen));
  f.bump(0, 0, 0, 0.76, 0.1, 0.36);
  f.bump(-0.08, 0.88, 0, 0.44, 0.17, 0.26);
};
const globe = (f) => {
  f.cyl(0, 0, 0, 0.21, 0.06, DARK);
  f.cyl(0, 0.06, 0, 0.035, 0.12, BRASS);
  f.ball(0, 0.46, 0, 0.28, { tex: 'globe', color: '#ffffff', fit: [2, 1] });
  f.cyl(0, 0.73, 0, 0.03, 0.05, BRASS, unseen);
  [0.6, 1.1, 1.6, 2.1, 2.6].forEach((a) => f.box(Math.sin(a) * 0.31, 0.46 - Math.cos(a) * 0.31 - 0.06, 0, 0.035, 0.13, 0.05, BRASS, { ...unseen, tilt: [2, a + Math.PI / 2] }));
};
const bookworm = (f) => {
  [[0, 0, BLUE], [0.02, 0.01, RED], [-0.01, 0, YELLOW]].forEach(([x, z, c], i) => f.box(x, i * 0.09, z, 0.52, 0.09, 0.4, '#fffdf3', { sides: { 1: c, 2: c, 5: c, 3: c } }));
  [[0.13, 0.33, 0.1], [0.04, 0.37, 0.105], [-0.05, 0.44, 0.105], [-0.07, 0.54, 0.105]].forEach(([x, y, r], i) => f.ball(x, y, 0, r, i % 2 ? GREEN : LIME, unseen));
  f.ball(-0.05, 0.68, 0.02, 0.13, LIME, unseen);
  sides.forEach((a) => {
    f.ball(-0.05 + a * 0.055, 0.71, 0.13, 0.045, '#ffffff', unseen);
    f.ball(-0.05 + a * 0.055, 0.71, 0.165, 0.02, INK, unseen);
    f.cyl(-0.05 + a * 0.06, 0.78, 0, 0.01, 0.1, GREEN, unseen);
    f.ball(-0.05 + a * 0.06, 0.89, 0, 0.025, RED, unseen);
  });
  f.box(-0.05, 0.62, 0.135, 0.07, 0.016, 0.02, INK, unseen);
  f.bump(0, 0.27, 0, 0.32, 0.14, 0.18);
  f.bump(-0.05, 0.41, 0, 0.22, 0.4, 0.2);
};
const owl = (f) => {
  const blue = '#4a86cc';
  f.ball(0, 0.32, 0, 0.27, blue, { squash: 1.2 });
  f.ball(0, 0.3, 0.075, 0.21, CREAM, { ...unseen, squash: 1.2 });
  f.ball(0, 0.64, 0, 0.22, blue);
  sides.forEach((a) => {
    f.ball(a * 0.09, 0.67, 0.16, 0.085, '#ffffff', unseen);
    f.ball(a * 0.085, 0.67, 0.225, 0.036, INK, unseen);
    f.ball(a * 0.25, 0.34, 0, 0.08, '#3a6cab', { ...unseen, squash: 2.4 });
    f.ball(a * 0.09, 0.03, 0.17, 0.065, ORANGE, { ...unseen, squash: 0.5 });
    f.cyl(a * 0.13, 0.76, 0, 0.06, 0.14, blue, { ...unseen, r2: 0.005, sides: 7 });
  });
  f.cyl(0, 0.555, 0.2, 0.035, 0.09, ORANGE, { ...unseen, r2: 0.004, tilt: [0, 2.6], sides: 7 });
  f.box(0, 0.86, 0, 0.42, 0.03, 0.42, INK, unseen);
  f.cyl(0, 0.79, 0, 0.16, 0.08, INK, unseen);
  f.box(0.19, 0.7, 0.19, 0.03, 0.17, 0.03, YELLOW, unseen);
  f.bump(0, 0.78, 0, 0.34, 0.11, 0.34);
};

const springDuck = (f) => {
  f.cyl(0, 0, 0, 0.22, 0.05, GRAY);
  for (let i = 0; i < 5; i++) f.cyl(0, 0.05 + i * 0.05, 0, i % 2 ? 0.08 : 0.12, 0.05, i % 2 ? INK : RED, unseen);
  f.ball(0, 0.46, -0.04, 0.27, YELLOW, { squash: 0.68 });
  f.ball(0, 0.76, 0.14, 0.16, YELLOW);
  f.ball(0, 0.72, 0.31, 0.075, ORANGE, { ...unseen, squash: 0.45 });
  f.cyl(0, 0.5, -0.27, 0.09, 0.17, YELLOW, { ...unseen, r2: 0.01, tilt: [0, -0.7] });
  f.box(0, 0.61, -0.1, 0.24, 0.05, 0.22, RED, unseen);
  sides.forEach((a) => {
    f.ball(a * 0.075, 0.82, 0.26, 0.026, INK, unseen);
    f.log(a * 0.19, 0.78, 0.1, 0.025, 0.14, 'x', RED, unseen);
    f.ball(a * 0.25, 0.44, -0.04, 0.09, '#f2b32a', { ...unseen, squash: 1.1 });
  });
  f.bump(0, 0, 0, 0.3, 0.32, 0.3);
};
const sandBucket = (f) => {
  f.cyl(0, 0, 0, 0.18, 0.34, RED, { r2: 0.23 });
  f.cyl(0, 0.31, 0, 0.245, 0.04, RED, unseen);
  f.ball(0, 0.35, 0, 0.2, '#ecca86', { squash: 0.5, solid: false });
  sides.forEach((a) => f.box(a * 0.235, 0.33, 0, 0.025, 0.2, 0.035, YELLOW, unseen));
  f.box(0, 0.52, 0, 0.495, 0.03, 0.04, YELLOW, unseen);
  f.box(0.06, 0.38, -0.05, 0.035, 0.38, 0.035, BLUE, { ...unseen, tilt: [2, -0.25] });
  f.box(0.11, 0.74, -0.05, 0.15, 0.04, 0.045, BLUE, { ...unseen, tilt: [2, -0.25] });
  f.ball(0, 0.17, 0.2, 0.05, YELLOW, unseen);
};
const sandcastle = (f) => {
  const sand = '#ecca86';
  f.cyl(0, 0, 0, 0.42, 0.12, '#e0bb74', { ...unseen, r2: 0.37 });
  sides.forEach((a) => sides.forEach((c) => {
    f.cyl(a * 0.21, 0.1, c * 0.21, 0.11, 0.3, sand, { ...unseen, r2: 0.09 });
    f.cyl(a * 0.21, 0.4, c * 0.21, 0.1, 0.15, '#e0bb74', { ...unseen, r2: 0.01 });
  }));
  f.box(0, 0.1, 0, 0.36, 0.24, 0.36, sand);
  f.cyl(0, 0.3, 0, 0.15, 0.32, sand, { r2: 0.12 });
  f.cyl(0, 0.62, 0, 0.14, 0.17, '#e0bb74', { ...unseen, r2: 0.01 });
  f.box(0, 0.12, 0.185, 0.1, 0.14, 0.02, BROWN, unseen);
  f.cyl(0, 0.76, 0, 0.01, 0.18, CREAM, unseen);
  f.box(0.06, 0.86, 0, 0.11, 0.075, 0.015, RED, unseen);
  f.bumpRound(0, 0, 0, 0.4, 0.12);
  f.bump(0, 0.12, 0, 0.58, 0.3, 0.58);
};
const tricycle = (f) => {
  f.log(0, 0.21, 0.24, 0.21, 0.07, 'x', INK, { ...unseen, cap: picture('spokes') });
  sides.forEach((a) => f.log(a * 0.2, 0.13, -0.24, 0.13, 0.07, 'x', INK, { ...unseen, cap: picture('spokes') }));
  f.box(0, 0.14, -0.24, 0.36, 0.05, 0.08, RED, unseen);
  f.box(0, 0.24, -0.02, 0.07, 0.07, 0.5, RED, { ...unseen, tilt: [0, -0.16] });
  f.cyl(0, 0.36, 0.22, 0.03, 0.3, RED, unseen);
  f.log(0, 0.66, 0.2, 0.025, 0.44, 'x', STEEL, unseen);
  sides.forEach((a) => (f.log(a * 0.2, 0.66, 0.2, 0.035, 0.1, 'x', YELLOW, unseen), f.box(a * 0.24, 0.52, 0.2, 0.03, 0.12, 0.02, PINK, unseen)));
  f.box(0, 0.38, -0.12, 0.24, 0.07, 0.24, INK);
  f.box(0, 0.45, -0.22, 0.2, 0.14, 0.05, INK, unseen);
  f.bump(0, 0, -0.02, 0.4, 0.38, 0.74);
  f.bump(0, 0.38, 0.2, 0.42, 0.28, 0.14);
};
const wagon = (f) => {
  f.box(0, 0.14, -0.04, 0.48, 0.22, 0.74, RED);
  f.box(0, 0.36, -0.04, 0.42, 0.01, 0.68, '#a8322b', unseen);
  sides.forEach((a) => [-0.28, 0.2].forEach((z) => f.log(a * 0.26, 0.13, z, 0.13, 0.06, 'x', INK, { ...unseen, cap: { tex: 'plain', color: '#ffffff' } })));
  f.cyl(0, 0.2, 0.42, 0.018, 0.5, INK, { ...unseen, tilt: [0, 0.35], sides: 6 });
  f.log(0, 0.68, 0.5, 0.025, 0.2, 'x', INK, unseen);
  f.box(-0.09, 0.36, -0.22, 0.22, 0.22, 0.22, { tex: 'block1', color: YELLOW, fit: true });
  f.ball(0.08, 0.48, 0.06, 0.13, BLUE);
  f.bump(0, 0, -0.02, 0.44, 0.16, 0.8);
};
const sunflower = (f) => {
  f.cyl(0, 0, 0, 0.17, 0.3, BLUE, { r2: 0.23 });
  f.cyl(0, 0.28, 0, 0.21, 0.03, '#6b4326', unseen);
  f.cyl(0, 0.3, 0, 0.03, 0.76, GREEN);
  [[1, 0.5], [-1, 0.68]].forEach(([a, y]) => f.ball(a * 0.13, y, 0, 0.13, '#4fbf6e', { ...unseen, squash: 0.35 }));
  for (let k = 0; k < 10; k++) f.ball(Math.cos(k * 0.628) * 0.19, 1.12 + Math.sin(k * 0.628) * 0.19, 0.03, 0.075, k % 2 ? YELLOW : '#ffb52e', { ...unseen, sides: 8 });
  f.log(0, 1.12, 0.05, 0.15, 0.09, 'z', '#7a4a26', unseen);
  eyes(f, 1.15, 0.1, 0.05, 0.02);
  f.box(0, 1.07, 0.1, 0.08, 0.018, 0.01, INK, unseen);
  f.bump(0, 0.9, 0.03, 0.4, 0.44, 0.12);
};
const recycleBin = (f) => {
  f.box(0, 0, 0, 0.44, 0.58, 0.44, GREEN, { sides: { [f.front]: picture('recycle') } });
  f.box(0, 0.58, 0, 0.48, 0.09, 0.48, '#2c8a50');
  f.box(0, 0.6, 0.242, 0.26, 0.05, 0.01, INK, unseen);
};

// Loose things. The first word of an id is its group: they take each other's places.
export const THINGS = {
  'seat': { name: 'school chair', make: schoolChair(BLUE), more: [0, 2], at: 'open' },
  'seat-stool': { name: 'lab stool', make: labStool, more: [0, 1], at: 'open' },
  'seat-beanbag': { name: 'beanbag', make: beanbag, more: [0, 1], at: 'open' },
  'seat-hopper': { name: 'space hopper', make: hopper, more: [0, 1], at: 'open' },
  'seat-office': { name: 'office chair', make: T.officeChair('#6b3f28'), more: [0, 1], at: 'open' },
  'bag': { name: 'red backpack', make: backpack(RED, '#b8322b'), more: [0, 2], at: 'open' },
  'bag-owl': { name: 'owl backpack', make: backpack('#4a86cc', YELLOW, true), more: [0, 1], at: 'open' },
  'bag-gym': { name: 'gym bag', make: gymBag, more: [0, 1], at: 'open' },
  'bag-lunch': { name: 'lunchbox', make: lunchbox, more: [0, 1], at: 'open' },
  'food-cookies': { name: 'cookie jar', make: cookieJar, more: [0, 1], at: 'top' },
  'food-apple': { name: 'giant apple', make: apple, more: [0, 1], at: 'open' },
  'food-milk': { name: 'milk carton', make: milkCarton, more: [0, 1], at: 'open' },
  'food-juice': { name: 'juice box', make: juiceBox, more: [0, 1], at: 'open' },
  'food-tray': { name: 'lunch tray', make: lunchTray, more: [0, 1], at: 'top' },
  'food-sandwich': { name: 'giant sandwich', make: sandwich, more: [0, 1], at: 'top' },
  'food-pizza': { name: 'stack of pizzas', make: pizzas, more: [0, 1], at: 'open' },
  'art-crayons': { name: 'box of crayons', make: crayons, more: [0, 1], at: 'open' },
  'art-pencil': { name: 'giant pencil', make: T.pencil(YELLOW, 0.14, 1.1, 0.25), more: [0, 1], at: 'open' },
  'art-glue': { name: 'bottle of glue', make: glue, more: [0, 1], at: 'open' },
  'art-easel': { name: 'easel', make: T.easel('kidart1', WOOD), more: [0, 1], at: 'open' },
  'art-paint': { name: 'bucket of paint', make: paintBucket, more: [0, 1], at: 'open' },
  'art-brushes': { name: 'cup of brushes', make: brushes, more: [0, 1], at: 'top' },
  'music-drum': { name: 'big drum', make: bassDrum, more: [0, 1], at: 'open' },
  'music-bass': { name: 'double bass', make: doubleBass, more: [0, 1], at: 'open' },
  'music-stand': { name: 'music stand', make: musicStand, more: [0, 1], at: 'open' },
  'music-tuba': { name: 'tuba', make: tuba, more: [0, 1], at: 'open' },
  'music-xylophone': { name: 'xylophone', make: xylophone, more: [0, 1], at: 'open' },
  'music-speaker': { name: 'loudspeaker', make: speaker, more: [0, 1], at: 'wall' },
  'lab-microscope': { name: 'giant microscope', make: microscope, more: [0, 1], at: 'top' },
  'lab-flask': { name: 'bubbling flask', make: flask, more: [0, 1], at: 'open' },
  'lab-robot': { name: 'robot', make: robot, more: [0, 1], at: 'open' },
  'lab-skeleton': { name: 'skeleton', make: skeleton, more: [0, 1], at: 'wall' },
  'lab-volcano': { name: 'volcano', make: volcano, more: [0, 1], at: 'open' },
  'lab-planets': { name: 'model of the planets', make: orrery, more: [0, 1], at: 'open' },
  'lab-magnet': { name: 'giant magnet', make: magnet, more: [0, 1], at: 'open' },
  'sport-basketball': { name: 'basketball', make: T.roundBall(0.24, picture('basketball')), more: [0, 1], at: 'open' },
  'sport-soccer': { name: 'soccer ball', make: T.roundBall(0.22, PRINT('soccerball', 2, 1)), more: [0, 1], at: 'open' },
  'sport-balls': { name: 'cart full of balls', make: ballCart, more: [0, 1], at: 'wall' },
  'sport-vault': { name: 'vaulting box', make: vault, more: [0, 1], at: 'open' },
  'sport-cup': { name: 'trophy', make: T.trophy(BRASS), more: [0, 1], at: 'top' },
  'sport-kettlebell': { name: 'kettlebell', make: kettlebell, more: [0, 1], at: 'open' },
  'sport-mat': { name: 'rolled-up mat', make: rolledMat, more: [0, 1], at: 'wall' },
  'book': { name: 'stack of books', make: T.books, more: [0, 1], at: 'open' },
  'book-open': { name: 'giant picture book', make: bigBook, more: [0, 1], at: 'open' },
  'book-cart': { name: 'book cart', make: bookCart, more: [0, 1], at: 'wall' },
  'book-globe': { name: 'globe', make: globe, more: [0, 1], at: 'open' },
  'book-worm': { name: 'bookworm', make: bookworm, more: [0, 1], at: 'open' },
  'book-owl': { name: 'owl with a hat', make: owl, more: [0, 1], at: 'open' },
  'play-duck': { name: 'bouncy duck', make: springDuck, more: [0, 1], at: 'open' },
  'play-bucket': { name: 'bucket of sand', make: sandBucket, more: [0, 1], at: 'open' },
  'play-castle': { name: 'sandcastle', make: sandcastle, more: [0, 1], at: 'open' },
  'play-trike': { name: 'tricycle', make: tricycle, more: [0, 1], at: 'open' },
  'play-wagon': { name: 'red wagon', make: wagon, more: [0, 1], at: 'open' },
  'plant': { name: 'potted plant', make: T.plant(ORANGE), more: [0, 1], at: 'wall' },
  'plant-sunflower': { name: 'sunflower', make: sunflower, more: [0, 1], at: 'open' },
  'plant-cactus': { name: 'cactus', make: T.cactus(PINK), more: [0, 1], at: 'open' },
  'bin': { name: 'trash can', make: T.trashCan(BLUE, NAVY), more: [0, 1], at: 'open' },
  'bin-recycle': { name: 'recycling bin', make: recycleBin, more: [0, 1], at: 'wall' },
  'bin-mop': { name: 'mop and bucket', make: T.mop(YELLOW), more: [0, 1], at: 'open' },
  'bin-wet': { name: 'wet floor sign', make: T.wetFloor, more: [0, 1], at: 'open' },
  'bin-extinguisher': { name: 'fire extinguisher', make: T.extinguisher, more: [0, 1], at: 'open' },
  'cone': { name: 'traffic cone', make: T.trafficCone, more: [1, 2], at: 'open' },
};

export default function school() {
  const b = building(ROOMS, LINKS, { height: H, out: '#b9553f' });
  const { box, cyl, ball, bump, bumpRound, facing, hang, window, rug, line } = b;
  const loose = b.loose(THINGS);

  // A board on the wall or a flat cupboard. tex: its front
  const cupboard = (x, z, dir, w, tex, { h = 2, d = 0.42, wood = DARK, top = WOOD, n = 1 } = {}) => {
    const f = facing(x, z, dir);
    f.box(0, 0, 0, w, h, d, wood, { sides: { [f.front]: { tex, fit: [n, 1] } } });
    f.box(0, h, 0, w + 0.06, 0.08, d + 0.05, top);
  };
  // Lockers along a wall, two for every 0.8 m. from, to: along the hallway
  const lockers = (from, to, dir, color) => {
    const [z, long] = [dir ? 10.5 - 0.29 : 6.5 + 0.29, to - from];
    const f = facing((from + to) / 2, z, dir);
    f.box(0, 0, 0, long, 0.1, 0.38, INK);
    f.box(0, 0.1, 0, long, 1.97, 0.42, color, { sides: { [f.front]: { tex: 'schoollocker', color, fit: [Math.round(long / 0.8), 1] } } });
    f.box(0, 2.07, 0, long + 0.04, 0.04, 0.45, CREAM);
  };
  // A lamp that hangs from the ceiling
  const lampshade = (x, z, y, color, r = 0.28) => {
    cyl(x, y, z, r, 0.2, color, { ...unseen, r2: 0.06, sides: 12 });
    cyl(x, y + 0.02, z, r * 0.6, 0.02, glow('#fff3c4'), { ...unseen, sides: 10 });
    cyl(x, y + 0.2, z, 0.012, H - y - 0.2, INK, { ...unseen, sides: 5 });
  };
  const owlFlag = (x, z, dir) => hang(x, z, dir, 0.55, 1.05, 2.0, 'owlbanner', null);

  // ---- the hallway: lockers, trophies and the way in
  lockers(0.12, 2.12, 0, RED);
  lockers(4.1, 6.5, 0, BLUE);
  lockers(6.5, 8.9, 0, YELLOW);
  lockers(10.9, 13.3, 0, GREEN);
  lockers(17.1, 19.38, 0, PURPLE);
  lockers(0.12, 2.12, 2, YELLOW);
  lockers(4.7, 7.1, 2, ORANGE);
  lockers(13.55, 16.05, 2, TEAL);
  cupboard(12.86, 10.27, 2, 1.3, 'trophycase', { d: 0.3 });
  hang(0, 8.5, 3, 0.02, 1.9, 2.3, 'frontdoors', NAVY);
  hang(14.35, 6.5, 0, 0.75, 1.7, 1.3, 'noticeboard', DARK);
  hang(8.0, 10.5, 2, 0.55, 1.2, 1.7, 'owlposter', YELLOW);
  hang(18.65, 10.5, 2, 0.6, 1.1, 1.5, 'fireposter', RED);
  hang(19.5, 7.02, 1, 1.75, 0.7, 0.7, 'schoolclock', INK);
  // Drinking fountains
  const tap = facing(9.35, 10.24, 2);
  [[-0.3, 0.86], [0.3, 0.66]].forEach(([x, h]) => {
    tap.box(x, 0, 0, 0.5, h, 0.36, STEEL, { sides: { [tap.front]: picture('fountainfront') } });
    tap.box(x, h, 0, 0.54, 0.05, 0.4, '#e6edf3', { sides: { 2: '#8fc7e0' } });
    tap.cyl(x, h + 0.05, -0.1, 0.025, 0.1, STEEL, unseen);
    tap.ball(x, h + 0.13, 0.0, 0.03, '#c5edf9', unseen);
  });
  // Banners across the hallway
  [[4.6, 'gobanner'], [13.4, 'gobanner']].forEach(([x, tex]) => box(x, 2.55, 8.5, 0.04, 0.5, 2.5, NAVY, { ...unseen, sides: { 0: picture(tex), 1: picture(tex) } }));
  [[4.6, 7.25], [4.6, 9.75], [13.4, 7.25], [13.4, 9.75]].forEach(([x, z]) => cyl(x, 3.05, z, 0.01, H - 3.05, INK, { ...unseen, sides: 5 }));
  line(6.4, 11.8, 4).concat([15.6, 17.8]).forEach((x) => box(x, H - 0.05, 8.5, 1.1, 0.05, 0.3, glow('#fffbe8'), unseen));
  loose('bag', 4.36, 7.26);
  loose('bag-owl', 14.9, 7.02);
  loose('bin', 13.62, 6.96);
  loose('plant', 19.04, 10.04, 2);
  loose('bin-wet', 12.6, 8.5);
  loose('sport-cup', 17.55, 7.42);
  loose('cone', 16.9, 8.6);
  loose('book-owl', 0.62, 7.42, 3);
  loose('seat', 0.62, 9.6, 3);
  loose('bag-gym', 6.0, 9.86, 2);

  // ---- the classroom
  hang(2.75, 0, 0, 0.75, 3.3, 1.25, 'blackboard', WOOD);
  box(2.75, 0.72, 0.15, 3.3, 0.04, 0.12, WOOD, unseen);
  ['abc1', 'abc2', 'abc3'].forEach((tex, i) => hang(1.22 + i * 2.28, 0, 0, 2.42, 2.28, 0.38, tex, null));
  hang(5.85, 0, 0, 0.72, 1.75, 1.3, 'bigmap', WOOD);
  const teach = facing(5.3, 1.25);
  teach.box(0, 0, 0, 1.5, 0.72, 0.66, WOOD, { sides: { [teach.front]: picture('teacherdesk'), [teach.back]: PRINT('smalldrawers', 2, 1, '#e6b97c') } });
  teach.box(0, 0.72, 0, 1.6, 0.05, 0.74, DARK);
  teach.box(-0.45, 0.77, 0.05, 0.3, 0.09, 0.22, '#fffdf3', { ...unseen, sides: { 2: BLUE } });
  teach.box(-0.43, 0.86, 0.05, 0.28, 0.07, 0.2, '#fffdf3', { ...unseen, sides: { 2: RED } });
  teach.ball(-0.42, 1.0, 0.05, 0.075, RED, unseen);
  teach.cyl(0.55, 0.77, -0.1, 0.07, 0.16, YELLOW, unseen);
  [[-0.02, RED], [0.02, GREEN], [0, BLUE]].forEach(([x, c], i) => teach.cyl(0.55 + x, 0.9, -0.1 + (i - 1) * 0.03, 0.012, 0.16, c, unseen));
  // Desks for two
  [[2.3, 2.78], [4.75, 2.78], [2.3, 4.84], [4.75, 4.84]].forEach(([x, z], i) => {
    const f = facing(x, z);
    f.box(0, 0, 0, 1.08, 0.58, 0.5, STEEL, { sides: { [f.front]: picture('deskfront'), [f.back]: PRINT('deskback', 1, 1, [BLUE, GREEN, ORANGE, PURPLE][i]) } });
    f.box(0, 0.58, 0, 1.16, 0.05, 0.56, WOOD, { sides: { 2: picture(i % 2 ? 'desktop2' : 'desktop1') } });
  });
  cupboard(0.29, 3.15, 3, 2.3, 'cubbies', { h: 0.98, wood: WOOD });
  ball(0.3, 1.2, 2.35, 0.14, picture('basketball'), unseen);
  box(0.3, 1.06, 3.4, 0.24, 0.3, 0.5, '#fffdf3', { ...unseen, sides: { 0: picture('kidart2') } });
  window(0, 3.15, 3, 1.55, 2.2, 1.0, lit('classwindow'));
  const tank = facing(0.35, 5.98, 3);
  tank.box(0, 0, 0, 0.9, 0.68, 0.52, WOOD, { sides: { [tank.front]: PRINT('smalldrawers', 1, 1, '#e6b97c') } });
  tank.box(0, 0.68, 0, 0.88, 0.5, 0.5, INK, { sides: around(lit('classtank')) });
  tank.box(0, 1.18, 0, 0.92, 0.06, 0.54, INK);
  hang(5.6, 6.5, 2, 0.75, 2.1, 1.3, 'calendar', WOOD);
  hang(7, 2.35, 1, 0.75, 2.2, 1.35, 'artline', WOOD);
  [2.3, 4.75].forEach((x) => lampshade(x, 3.7, 2.62, YELLOW));
  loose('seat', 2.02, 3.31, 2);
  loose('seat', 4.47, 3.31, 2);
  loose('seat', 2.58, 5.37, 2);
  loose('seat', 5.03, 5.37, 2);
  loose('bag', 3.5, 0.5);
  loose('bag-lunch', 0.42, 4.92, 3);
  loose('book-globe', 6.54, 0.5);
  loose('art-pencil', 0.55, 0.5);
  loose('art-crayons', 6.6, 2.9, 1);
  loose('plant-sunflower', 1.45, 6.04, 2);
  loose('book', 6.08, 6.04, 2);
  loose('food-apple', 1.5, 1.4);

  // ---- the art room
  cupboard(8.35, 0.29, 0, 2.3, 'paintshelf', { wood: WOOD });
  cupboard(11.05, 0.29, 0, 1.9, 'clayshelf', { wood: WOOD });
  const work = facing(9.95, 3.0);
  work.box(0, 0, 0, 2.0, 0.7, 1.24, WOOD, { sides: around(PRINT('paintedwood', 2, 1)) });
  work.box(0, 0.7, 0, 2.06, 0.05, 1.3, '#ffffff', { sides: { 2: picture('paperstable') } });
  [[-0.75, -0.4, RED], [-0.55, -0.46, YELLOW], [-0.35, -0.42, BLUE], [0.78, 0.36, GREEN], [0.6, 0.45, PURPLE]].forEach(([x, z, c]) => work.cyl(x, 0.75, z, 0.07, 0.12, '#ffffff', { ...unseen, cap: { tex: 'plain', color: c } }));
  work.ball(0.62, 0.86, -0.3, 0.13, '#c9784a', { ...unseen, squash: 0.85 });
  const sink = facing(11.9, 6.15, 2);
  sink.box(0, 0, 0, 1.7, 0.7, 0.54, TEAL, { sides: { [sink.front]: picture('sinkfront') } });
  sink.box(0, 0.7, 0, 1.76, 0.06, 0.58, '#ffffff', { sides: { 2: picture('sinktop') } });
  sink.box(0.35, 0.76, -0.2, 0.05, 0.24, 0.05, STEEL, unseen);
  sink.box(0.35, 0.97, -0.1, 0.05, 0.05, 0.24, STEEL, unseen);
  hang(11.9, 6.5, 2, 1.25, 1.7, 1.0, 'brushrack', WOOD);
  hang(7, 2.15, 3, 0.7, 1.7, 1.7, 'colorwheel', '#ffffff');
  hang(13, 4.65, 1, 0.65, 2.7, 1.7, 'kidmural', WOOD);
  hang(8.05, 6.5, 2, 0.7, 1.55, 1.5, 'splatart', '#ffffff');
  // Paper birds on strings
  [[8.3, 2.55, 2.2, RED], [9.6, 2.7, 4.8, YELLOW], [11.6, 2.6, 1.9, '#3fb3e0'], [12.0, 2.7, 4.5, PURPLE]].forEach(([x, y, z, c], i) => {
    box(x, y, z, 0.12, 0.05, 0.4, c, unseen);
    box(x, y + 0.03, z, 0.62, 0.02, 0.2, c, { ...unseen, tilt: [2, i % 2 ? 0.25 : -0.25] });
    cyl(x, y + 0.05, z, 0.008, H - y - 0.05, INK, { ...unseen, sides: 5 });
  });
  loose('art-easel', 8.3, 4.95, 1);
  loose('art-easel', 11.95, 4.2, 3);
  loose('art-paint', 7.5, 3.55);
  loose('art-glue', 11.75, 2.3);
  loose('art-brushes', 9.95, 4.4);
  loose('art-crayons', 7.62, 1.05);
  loose('art-pencil', 12.52, 0.5);
  loose('seat-stool', 8.5, 2.6);
  loose('seat-stool', 11.4, 3.3);
  loose('bin', 12.54, 3.1);
  loose('bag', 8.45, 6.05, 2);

  // ---- the music room
  const piano = facing(15.0, 0.43);
  piano.box(0, 0, 0, 1.66, 1.18, 0.44, INK, { sides: { [piano.front]: picture('pianofront') } });
  piano.box(0, 0, 0.32, 1.66, 0.62, 0.28, INK);
  piano.box(0, 0.62, 0.33, 1.56, 0.06, 0.24, '#ffffff', { ...unseen, sides: { 2: PRINT('pianokeys', 3, 1), [piano.front]: PRINT('pianokeys', 3, 1) } });
  piano.box(0, 1.18, 0, 1.72, 0.05, 0.5, INK);
  piano.box(0, 0.86, 0.24, 0.6, 0.34, 0.03, '#ffffff', { ...unseen, sides: { [piano.front]: picture('sheetmusic') } });
  piano.ball(-0.6, 1.36, 0, 0.13, CREAM, { ...unseen, squash: 1.1 });
  // Three steps for a choir
  [[0.22, 1.32], [0.44, 0.88], [0.66, 0.44]].forEach(([h, d]) => box(14.12, 0, 6.42 - d / 2, 2.0, h, d, PURPLE, { sides: { 2: PRINT('pianokeys', 4, 1), 5: YELLOW, 0: YELLOW } }));
  // The drums
  rug(18.2, 1.42, 2.3, 2.3, 'drumrug', YELLOW);
  const kit = facing(18.35, 1.2);
  kit.log(0, 0.36, 0.12, 0.33, 0.36, 'z', RED, { cap: picture('drumhead') });
  sides.forEach((a) => {
    kit.cyl(a * 0.24, 0.66, 0.1, 0.16, 0.18, RED, { ...unseen, cap: { tex: 'plain', color: '#ffffff' } });
    kit.cyl(a * 0.62, 0.02, 0.1, 0.018, a < 0 ? 1.06 : 0.98, STEEL, unseen);
    kit.cyl(a * 0.62, a < 0 ? 1.06 : 0.98, 0.1, 0.24, 0.02, BRASS, { ...unseen, r2: 0.04, sides: 16 });
  });
  kit.cyl(0.5, 0.02, -0.22, 0.23, 0.5, RED, { cap: { tex: 'plain', color: '#ffffff' } });
  kit.cyl(-0.5, 0.3, -0.22, 0.18, 0.18, STEEL, { cap: { tex: 'plain', color: '#ffffff' } });
  kit.cyl(-0.5, 0.02, -0.22, 0.05, 0.3, STEEL);
  kit.cyl(0, 0.02, -0.5, 0.17, 0.42, INK);
  kit.bump(0, 0.66, 0.1, 0.76, 0.18, 0.26);
  kit.bump(0, 0, -0.1, 1.3, 0.44, 0.5);
  box(19.12, 0, 0.33, 0.6, 0.62, 0.5, INK, { sides: { 4: picture('speakerfront') } });
  hang(13, 4.0, 3, 0.7, 2.0, 1.6, 'instruments', WOOD);
  hang(19.5, 2.2, 1, 0.7, 1.5, 1.7, 'rockposter', YELLOW);
  hang(18.2, 6.5, 2, 0.8, 1.9, 1.4, 'notesposter', WOOD);
  hang(16.95, 0, 0, 0.8, 1.2, 1.5, 'maskposter', YELLOW);
  [[14.4, 2.62, 3.4], [16.2, 2.62, 4.6], [17.6, 2.62, 3.2]].forEach(([x, y, z], i) => {
    const c = [YELLOW, PINK, '#7fd6f0'][i];
    ball(x, y, z, 0.11, c, { ...unseen, squash: 0.75 });
    box(x + 0.09, y, z, 0.03, 0.44, 0.03, c, unseen);
    box(x + 0.17, y + 0.33, z, 0.19, 0.09, 0.03, c, { ...unseen, tilt: [2, -0.4] });
    cyl(x + 0.09, y + 0.44, z, 0.008, H - y - 0.44, INK, { ...unseen, sides: 5 });
  });
  loose('music-speaker', 13.46, 0.5);
  loose('music-speaker', 16.25, 0.46);
  loose('music-bass', 17.5, 6.04, 2);
  loose('music-stand', 15.0, 3.0);
  loose('music-tuba', 17.4, 4.1);
  loose('music-xylophone', 16.2, 3.2);
  loose('music-drum', 13.46, 3.75);
  loose('seat', 15.0, 1.36, 2);
  loose('seat', 18.4, 3.4);
  loose('plant', 19.04, 6.04, 2);
  loose('bag-gym', 15.0, 4.6);

  // ---- the science lab
  cupboard(21.0, 0.29, 0, 2.5, 'flaskshelf', { wood: '#e8f1f0', top: TEAL });
  cupboard(26.0, 0.29, 0, 1.9, 'rockshelf', { wood: '#e8f1f0', top: TEAL });
  hang(23.62, 0, 0, 0.75, 2.1, 1.3, 'formulas', WOOD);
  const bench = (x, z, draw) => {
    box(x, 0, z, 1.8, 0.78, 0.84, '#e8f1f0', { sides: { ...around(PRINT('labbench', 1, 1)), 4: PRINT('labbench', 2, 1), 5: PRINT('labbench', 2, 1) } });
    box(x, 0.78, z, 1.88, 0.05, 0.92, '#35404f');
    draw((dx, dz) => [x + dx, 0.83, z + dz]);
  };
  bench(22.1, 2.75, (at) => {
    [[-0.6, 0.1, '#5fd35a'], [-0.32, -0.12, '#ff7ab0'], [0.55, 0.05, '#5ab8f0']].forEach(([x, z, c]) => {
      const [px, y, pz] = at(x, z);
      cyl(px, y, pz, 0.12, 0.15, c, { ...unseen, r2: 0.05 });
      cyl(px, y + 0.15, pz, 0.04, 0.12, '#e6f6f6', unseen);
      ball(px, y + 0.33, pz, 0.035, c, unseen);
    });
    const [px, y, pz] = at(0.12, 0.05);
    box(px, y, pz, 0.36, 0.04, 0.12, WOOD, unseen);
    [-0.12, -0.04, 0.04, 0.12].forEach((x, i) => cyl(px + x, y + 0.04, pz, 0.025, 0.2, [RED, YELLOW, LIME, '#8f73e0'][i], unseen));
  });
  bench(25.5, 2.75, (at) => {
    const [px, y, pz] = at(-0.45, 0);
    ball(px, y + 0.17, pz, 0.17, glow('#c9a6ff'), unseen);
    cyl(px, y, pz, 0.12, 0.06, INK, unseen);
    bump(px, y, pz, 0.28, 0.34, 0.28);
    const [qx, , qz] = at(0.45, 0.05);
    box(qx, y, qz, 0.5, 0.03, 0.34, '#ffffff', { ...unseen, sides: { 2: picture('labnotes') } });
    cyl(at(0.1, 0.1)[0], y, at(0.1, 0.1)[2], 0.05, 0.16, '#5fd35a', unseen);
  });
  // What we're made of: a ladder that turns
  cyl(27.38, 0, 0.62, 0.34, 0.14, '#35404f', { solid: false });
  for (let i = 0; i < 13; i++) {
    const [a, y] = [i * 0.52, 0.24 + i * 0.145];
    const [c, s] = [Math.cos(a) * 0.24, Math.sin(a) * 0.24];
    ball(27.38 + c, y, 0.62 + s, 0.075, i % 2 ? RED : ORANGE, { ...unseen, sides: 9 });
    ball(27.38 - c, y, 0.62 - s, 0.075, i % 2 ? BLUE : '#3fb3e0', { ...unseen, sides: 9 });
    box(27.38, y - 0.015, 0.62, 0.46, 0.03, 0.03, CREAM, { ...unseen, tilt: [1, -a] });
  }
  bumpRound(27.38, 0, 0.62, 0.33, 2.05);
  const ants = facing(27.7, 4.55, 1);
  ants.box(0, 0, 0, 1.6, 0.62, 0.44, '#e8f1f0', { sides: { [ants.front]: PRINT('labbench', 2, 1) } });
  ants.box(0, 0.62, 0, 1.56, 1.05, 0.36, WOOD, { sides: { [ants.front]: picture('antfarm') } });
  ants.box(0, 1.67, 0, 1.64, 0.07, 0.44, WOOD);
  hang(25.75, 6.5, 2, 0.75, 2.6, 1.6, 'elements', WOOD);
  hang(20.95, 6.5, 2, 0.7, 1.5, 1.8, 'rocketposter', WOOD);
  hang(19.5, 2.2, 3, 0.7, 1.9, 1.6, 'planetposter', INK);
  // The planets, below the ceiling
  [[23.8, 2.7, 3.9, 0.26, glow('#ffc93c')], [22.9, 2.74, 3.9, 0.08, '#c9b8a8'], [24.5, 2.72, 4.5, 0.11, '#e8a05a'], [22.5, 2.7, 4.8, 0.12, '#5aa9e0'], [25.3, 2.72, 3.6, 0.1, '#e0603e'], [21.3, 2.68, 4.4, 0.2, '#e8b27a'], [26.5, 2.7, 4.6, 0.17, '#f0d58a']].forEach(([x, y, z, r, c], i) => {
    ball(x, y, z, r, c, { ...unseen, sides: 12 });
    if (i === 6) cyl(x, y - 0.01, z, r * 1.75, 0.02, '#d9a566', { ...unseen, sides: 16 });
    cyl(x, y + r * 0.9, z, 0.008, H - y - r * 0.9, INK, { ...unseen, sides: 5 });
  });
  loose('lab-robot', 23.8, 1.35);
  loose('lab-skeleton', 24.8, 0.46);
  loose('lab-flask', 19.96, 1.0);
  loose('lab-volcano', 23.8, 4.5);
  loose('lab-planets', 27.42, 1.55);
  loose('lab-magnet', 19.96, 3.0, 3);
  loose('lab-microscope', 22.1, 3.95, 2);
  loose('seat-stool', 21.2, 1.7);
  loose('seat-stool', 25.5, 1.65);
  loose('seat-stool', 25.5, 3.9);
  loose('plant-cactus', 27.5, 6.04, 2);
  loose('bin-extinguisher', 21.95, 6.04, 2);
  loose('bin-recycle', 19.96, 6.04, 2);

  // ---- the library, with a tree to read under
  cupboard(20.95, 6.79, 0, 2.5, 'tallbooks');
  cupboard(26.55, 6.79, 0, 2.7, 'tallbooks2');
  const shelf = (x, z, one, other) => {
    box(x, 0, z, 2.3, 1.36, 0.5, DARK, { sides: { 4: picture(one), 5: picture(other) } });
    box(x, 1.36, z, 2.36, 0.07, 0.56, WOOD);
  };
  shelf(22.75, 10.15, 'shelfbooks', 'shelfbooks2');
  shelf(22.75, 12.0, 'shelfbooks2', 'shelfbooks');
  [[22.0, '#ff9db5', 0.2], [22.12, BLUE, 0.24], [22.24, YELLOW, 0.18]].forEach(([x, c, h]) => box(x, 1.43, 10.15, 0.08, h, 0.24, c, unseen));
  ball(23.4, 1.58, 12.0, 0.15, picture('globe'), unseen);
  const counter = facing(19.95, 12.1, 3);
  counter.box(0, 0, 0, 2.1, 0.92, 0.72, WOOD, { sides: { [counter.front]: picture('librarydesk') } });
  counter.box(0, 0.92, 0, 2.16, 0.05, 0.76, DARK);
  counter.box(-0.5, 0.97, 0, 0.44, 0.34, 0.06, INK, { ...unseen, sides: { [counter.back]: '#8fd0ea' } });
  counter.box(0.45, 0.97, 0.05, 0.3, 0.2, 0.22, '#fffdf3', { ...unseen, sides: { 0: RED, 2: RED } });
  counter.cyl(0.78, 0.97, 0.1, 0.05, 0.06, BRASS, { ...unseen, r2: 0.01 });
  // The tree: a bench around it, and leaves up to the ceiling
  rug(26.0, 10.2, 3.1, 3.1, 'storyrug', LIME);
  cyl(26.0, 0, 10.2, 0.72, 0.4, WOOD, { solid: false, sides: 16, cap: picture('treebench') });
  bumpRound(26.0, 0, 10.2, 0.72, 0.4, 7);
  cyl(26.0, 0.4, 10.2, 0.3, 2.0, { tex: 'bark', fit: [2, 2] }, { r2: 0.22, sides: 12 });
  [[0, 0, 2.78, 0.62], [0.62, 0.2, 2.66, 0.46], [-0.6, 0.24, 2.68, 0.46], [0.15, -0.66, 2.7, 0.48], [-0.1, 0.7, 2.64, 0.44]].forEach(([x, z, y, r], i) => ball(26.0 + x, y, 10.2 + z, r, { tex: 'bush', color: i % 2 ? '#e8ffd8' : '#ffffff' }, { ...unseen, squash: 0.72, sides: 14 }));
  [[0.75, 0.55, RED], [-0.7, 0.6, YELLOW], [0.4, -0.85, ORANGE], [-0.55, -0.4, RED]].forEach(([x, z, c]) => ball(26.0 + x, 2.32, 10.2 + z, 0.075, c, { ...unseen, sides: 9 }));
  const nook = facing(27.68, 12.45, 1);
  nook.box(0, 0, 0, 2.5, 0.42, 0.48, WOOD, { sides: { [nook.front]: PRINT('cubbies', 2, 1) } });
  nook.box(0, 0.42, 0, 2.5, 0.09, 0.48, TEAL);
  window(28, 12.45, 1, 0.85, 2.3, 1.35, lit('libwindow'));
  hang(27.2, 14, 2, 0.65, 1.15, 1.7, 'readposter', YELLOW);
  hang(22.3, 14, 2, 0.65, 2.2, 1.6, 'libraryrules', WOOD);
  hang(28, 9.0, 1, 0.65, 1.5, 1.7, 'dragonposter', WOOD);
  loose('seat-beanbag', 24.65, 8.9);
  loose('seat-beanbag', 27.35, 9.15);
  loose('book', 24.75, 11.35);
  loose('book-open', 26.0, 8.45);
  loose('book-cart', 24.65, 6.96);
  loose('book-worm', 21.0, 8.9);
  loose('book-owl', 27.5, 7.55, 1);
  loose('book-globe', 19.96, 10.55);
  loose('book', 23.35, 13.54, 2);
  loose('bag', 21.4, 11.05);
  loose('plant', 19.96, 13.54, 3);
  loose('seat', 20.95, 13.3, 2);
  loose('bin-recycle', 24.0, 13.54, 2);

  // ---- the cafeteria
  const buffet = facing(0.46, 14.9, 3);
  buffet.box(0, 0, 0, 4.8, 0.88, 0.74, TEAL, { sides: { [buffet.front]: PRINT('foodcounter', 2, 1), 4: '#57c6bd', 5: '#57c6bd' } });
  buffet.box(0, 0.88, 0.02, 4.86, 0.05, 0.8, STEEL);
  line(-1.95, 1.95, 4).forEach((x, i) => {
    buffet.box(x, 0.93, -0.06, 0.92, 0.07, 0.46, STEEL, { ...unseen, sides: { 2: '#7f8a99' } });
    const c = ['#ffd35a', RED, LIME, '#c97a3f'][i];
    [[-0.26, 0.02], [0, -0.1], [0.26, 0.04], [-0.1, 0.12], [0.14, 0.1]].forEach(([dx, z]) => buffet.ball(x + dx, 1.0, z - 0.06, 0.12, c, { ...unseen, squash: 0.7, sides: 9 }));
  });
  buffet.box(0, 1.52, 0.02, 4.7, 0.05, 0.5, '#bfe6ee', { ...unseen, sides: around(STEEL) });
  [-2.3, 0, 2.3].forEach((x) => buffet.box(x, 0.93, -0.2, 0.05, 0.6, 0.05, STEEL, unseen));
  buffet.bump(0, 0.93, 0, 4.7, 0.64, 0.5);
  [13.7, 16.1].forEach((z, i) => hang(0, z, 3, 1.72, 2.1, 0.95, i ? 'lunchmenu2' : 'lunchmenu', INK));
  // Two long tables, and two more along the wall
  [[3.5, 13.25], [7.0, 13.25], [3.5, 17.2], [7.0, 17.2]].forEach(([x, z], i) => {
    const long = PRINT('lunchtable', 3, 1);
    box(x, 0, z, 0.76, 0.7, 2.1, '#ffffff', { sides: { 0: long, 1: long, 4: picture('lunchtable'), 5: picture('lunchtable') } });
    box(x, 0.7, z, 0.84, 0.05, 2.16, YELLOW);
    (i % 2 ? [-1] : sides).forEach((a) => box(x + a * 0.55, 0, z, 0.34, 0.42, 2.1, BLUE, { sides: { 2: '#5a96e4' } }));
    // Somebody's lunch
    const at = z + [-0.65, 0.5, 0.6, -0.55][i];
    box(x, 0.75, at, 0.4, 0.03, 0.5, [TEAL, ORANGE, PINK, LIME][i], unseen);
    ball(x + 0.05, 0.85, at - 0.1, 0.09, '#e0a45c', { ...unseen, squash: 0.7 });
    ball(x - 0.08, 0.84, at + 0.12, 0.065, RED, unseen);
    cyl(x + 0.11, 0.78, at + 0.13, 0.04, 0.13, '#ffffff', unseen);
    lampshade(Math.min(x, 6.7), z, 2.5, [RED, YELLOW, GREEN, ORANGE][i], 0.34);
  });
  const machine = (x, tex, color) => {
    box(x, 0, 19.58, 0.94, 1.9, 0.68, color, { sides: { 5: lit(tex) } });
    box(x, 1.9, 19.58, 0.98, 0.07, 0.72, INK);
  };
  machine(5.3, 'snackmachine', BLUE);
  machine(6.3, 'drinkmachine', RED);
  const tidy = facing(1.25, 19.6, 2);
  tidy.box(0, 0, 0, 1.5, 1.1, 0.62, GREEN, { sides: { [tidy.front]: picture('traystation') } });
  tidy.box(0, 1.1, 0, 1.56, 0.06, 0.68, '#2c8a50');
  [0, 1, 2, 3].forEach((i) => tidy.box(0.3, 1.16 + i * 0.05, 0, 0.5, 0.04, 0.38, [RED, YELLOW, TEAL, ORANGE][i], unseen));
  hang(7.5, 12.6, 1, 0.9, 3.0, 1.7, 'foodmural', YELLOW);
  hang(7.5, 17.9, 1, 0.9, 2.0, 1.6, 'appleposter', RED);
  hang(3.1, 20, 2, 0.65, 1.6, 1.6, 'milkposter', BLUE);
  hang(5.95, 10.5, 0, 0.7, 2.2, 1.5, 'kidart3', WOOD);
  hang(1.2, 10.5, 0, 0.7, 1.5, 1.5, 'birthdays', PINK);
  loose('food-milk', 5.25, 13.4);
  loose('food-juice', 1.75, 12.6);
  loose('food-apple', 5.25, 17.0);
  loose('food-pizza', 1.8, 15.9);
  loose('food-tray', 7.0, 12.7, 1, 0.75);
  loose('food-sandwich', 3.5, 16.6, 0, 0.75);
  loose('food-cookies', 3.5, 13.85, 0, 0.75);
  loose('food-milk', 7.02, 19.5, 1);
  loose('food-juice', 5.3, 15.3);
  loose('bag-lunch', 1.9, 18.2);
  loose('bag-owl', 4.3, 19.4, 2);
  loose('bin', 2.4, 19.5, 2);
  loose('bin-mop', 0.55, 11.8);
  loose('bin-recycle', 0.52, 18.6, 3);
  loose('plant', 0.5, 10.96);
  loose('cone', 3.3, 15.2);
  loose('seat', 7.02, 11.0, 1);

  // ---- the gym
  rug(11.0, 14.6, 2.4, 2.4, 'courtcircle', '#ffffff');
  rug(11.0, 18.45, 2.2, 2.9, 'courtkey', '#ffffff');
  const hoop = facing(11.0, 20, 2);
  hoop.box(0, 1.85, 0.12, 1.4, 0.98, 0.06, picture('backboard'), unseen);
  hoop.box(0, 2.02, 0.2, 0.14, 0.1, 0.12, ORANGE, unseen);
  for (let k = 0; k < 12; k++) hoop.ball(Math.cos(k * 0.5236) * 0.23, 2.12, 0.46 + Math.sin(k * 0.5236) * 0.23, 0.032, ORANGE, { ...unseen, sides: 6 });
  hoop.cyl(0, 1.82, 0.46, 0.14, 0.3, PRINT('net', 2, 1), { ...unseen, r2: 0.21, sides: 12, cap: { tex: 'plain', color: '#dfe7ee' } });
  // Seats for everybody who cheers
  [[0.26, 1.2], [0.52, 0.8], [0.78, 0.4]].forEach(([h, d], i) => box(7.58 + d / 2, 0, 12.45, d, h, 3.5, WOOD, { sides: { 0: PRINT('benchboards', 3, 1), 2: [BLUE, YELLOW, BLUE][i], 4: BLUE, 5: BLUE } }));
  const climb = facing(7.5, 18.1, 3);
  climb.box(0, 0, 0.14, 3.5, 2.9, 0.12, GRAY, { sides: { [climb.front]: picture('climbwall') } });
  box(8.3, 0, 18.1, 1.0, 0.12, 3.3, BLUE, { sides: { 2: PRINT('gymmat', 1, 3) } });
  box(13.92, 0, 12.35, 1.0, 0.6, 1.9, BLUE, { sides: around(PRINT('matstack', 2, 1)) });
  box(13.92, 0.6, 12.35, 0.96, 0.02, 1.86, '#5a96e4', unseen);
  hang(11.1, 10.5, 0, 2.32, 1.9, 0.62, lit('gymscore'), INK);
  owlFlag(14.5, 14.35, 1);
  hang(13.35, 20, 2, 0.6, 1.5, 1.7, 'sportposter', BLUE);
  hang(8.75, 20, 2, 0.6, 1.5, 1.7, 'yogaposter', PURPLE);
  hang(13.2, 10.5, 0, 0.65, 1.6, 1.6, 'teamphoto', WOOD);
  // Ropes with a knot at the end, and rings
  [9.2, 12.8].forEach((x) => {
    cyl(x, 2.0, 16.6, 0.035, H - 2.0, '#d9b98a', { ...unseen, sides: 7 });
    ball(x, 1.98, 16.6, 0.07, '#c9a572', { ...unseen, sides: 8 });
  });
  loose('sport-basketball', 11.0, 17.4);
  loose('sport-balls', 14.04, 14.1, 1);
  loose('sport-vault', 11.5, 12.9);
  loose('sport-mat', 14.04, 19.5, 1);
  loose('sport-mat', 14.04, 10.96, 1);
  loose('sport-soccer', 9.4, 12.3);
  loose('sport-kettlebell', 12.9, 15.5);
  loose('sport-kettlebell', 10.0, 19.1);
  loose('sport-cup', 9.35, 14.9);
  loose('seat-hopper', 9.6, 17.4);
  loose('bag-gym', 13.9, 18.4, 1);
  loose('bag', 12.7, 19.4, 2);
  loose('cone', 12.6, 17.4);
  loose('bin-extinguisher', 9.35, 10.96);

  // ---- the principal's office
  const desk = facing(17.6, 12.42, 1);
  desk.box(0, 0, 0, 1.5, 0.74, 0.74, DARK, { sides: { [desk.front]: picture('principaldesk') } });
  desk.box(0, 0.74, 0, 1.58, 0.05, 0.82, { tex: 'wood', color: '#a8683c' });
  desk.box(-0.5, 0.79, 0, 0.36, 0.05, 0.26, '#ffffff', unseen);
  desk.cyl(0.6, 0.79, -0.1, 0.09, 0.03, BRASS, unseen);
  desk.cyl(0.6, 0.82, -0.1, 0.018, 0.26, BRASS, unseen);
  desk.cyl(0.6, 1.02, -0.1, 0.15, 0.14, glow('#7fd6a4'), { ...unseen, r2: 0.06 });
  desk.ball(0.1, 0.86, 0.1, 0.07, RED, unseen);
  cupboard(18.65, 10.73, 0, 1.5, 'lawbooks', { d: 0.3 });
  const couch = facing(14.98, 12.35, 3);
  couch.box(0, 0, 0, 1.7, 0.42, 0.76, '#b8403a');
  couch.box(0, 0.42, -0.28, 1.7, 0.5, 0.2, '#b8403a', { sides: { [couch.front]: PRINT('couchbuttons', 4, 1) } });
  sides.forEach((a) => couch.box(a * 0.77, 0.42, 0.06, 0.16, 0.18, 0.62, '#9c332e'));
  hang(14.5, 12.35, 3, 1.15, 1.2, 1.35, 'principal', BRASS);
  hang(15.55, 10.5, 0, 0.9, 1.2, 0.95, 'diploma1', DARK);
  hang(19.5, 12.4, 1, 0.8, 1.9, 1.4, lit('officewindow'), DARK);
  hang(18.1, 14, 2, 0.7, 2.2, 1.4, 'gradwall', DARK);
  rug(16.28, 12.35, 1.1, 1.8, 'owlrug', YELLOW);
  loose('seat-office', 19.0, 12.42, 1);
  loose('plant-cactus', 19.05, 13.55, 1);
  loose('book-globe', 14.96, 10.96);

  // ---- the playground
  const tower = facing(18.6, 17.55);
  tower.box(0, 0, 0, 1.5, 0.96, 1.4, WOOD, { sides: around(PRINT('towerside', 2, 1)) });
  tower.box(0, 0.96, 0, 1.56, 0.05, 1.46, YELLOW);
  sides.forEach((a) => sides.forEach((c) => tower.box(a * 0.7, 1.01, c * 0.65, 0.09, 1.2, 0.09, RED, unseen)));
  tower.cyl(0, 2.2, 0, 1.0, 0.85, BLUE, { ...unseen, sides: 4, r2: 0.04 });
  tower.ball(0, 3.1, 0, 0.09, YELLOW, unseen);
  // The slide: half of a roof, the other half is inside the tower
  tower.roof(0.75, 0, 0, 3.0, 0.98, 0.9, 'z', YELLOW, { end: RED });
  sides.forEach((a) => tower.box(1.5, 0.47, a * 0.43, 1.82, 0.14, 0.07, RED, { ...unseen, tilt: [2, -0.579] }));
  // Round and round
  cyl(22.4, 0, 16.3, 0.86, 0.2, NAVY, { solid: false, sides: 20, cap: picture('spinnerdisc') });
  bumpRound(22.4, 0, 16.3, 0.86, 0.2, 7);
  cyl(22.4, 0.2, 16.3, 0.07, 0.62, STEEL);
  ball(22.4, 0.88, 16.3, 0.1, YELLOW, unseen);
  for (let k = 0; k < 4; k++) {
    const [c, q] = [Math.cos(k * 1.571 + 0.785) * 0.62, Math.sin(k * 1.571 + 0.785) * 0.62];
    cyl(22.4 + c, 0.2, 16.3 + q, 0.025, 0.5, [RED, YELLOW, GREEN, ORANGE][k], { sides: 8 });
    box(22.4 + c / 2, 0.68, 16.3 + q / 2, 0.62, 0.04, 0.04, [RED, YELLOW, GREEN, ORANGE][k], { ...unseen, tilt: [1, -(k * 1.571 + 0.785)] });
  }
  // The sandbox
  box(15.78, 0, 19.12, 2.36, 0.16, 1.6, WOOD, { sides: { 2: { tex: 'sand', fit: [2, 1] } } });
  [[15.78, 18.35, 2.36, 0.1], [16.93, 19.12, 0.1, 1.6]].forEach(([x, z, w, d]) => box(x, 0, z, w, 0.22, d, RED));
  // The school bus
  const bus = facing(25.6, 19.24, 2);
  bus.box(0, 0.22, 0, 4.6, 1.72, 1.32, '#ffc21f', { sides: { [bus.front]: picture('busside'), 0: picture('busback'), 1: picture('busfront') } });
  bus.box(0, 1.94, 0, 4.5, 0.12, 1.2, '#fff3dc');
  bus.box(0, 0, 0.02, 4.4, 0.22, 1.24, INK);
  [-1.45, 1.5].forEach((x) => bus.log(x, 0.3, 0.6, 0.3, 0.2, 'z', INK, { ...unseen, cap: { tex: 'tire', color: '#ffffff', fit: true } }));
  sides.forEach((a) => [-2.1, 2.1].forEach((x) => bus.ball(x, 2.07, a * 0.4, 0.07, glow(RED), unseen)));
  // A house to play in
  const den = facing(27.36, 16.55, 1);
  den.box(0, 0, 0, 1.5, 1.28, 1.08, '#7fd0e8', { sides: { ...around(PRINT('denside', 1, 1)), [den.front]: picture('denfront') } });
  den.roof(0, 1.28, 0, 1.66, 0.7, 1.12, 'x', { tex: 'rooftiles', color: '#ff7a6a', fit: [3, 1] }, { end: '#7fd0e8' });
  // A tree in the corner
  cyl(27.5, 0, 14.6, 0.17, 2.2, BROWN, { r2: 0.12 });
  [[-0.35, 2.75, 0.3, 0.68], [-0.95, 2.5, 0.25, 0.44], [-0.25, 2.5, 0.95, 0.46], [-0.8, 2.5, 0.85, 0.4]].forEach(([x, y, z, r], i) => ball(27.5 + x, y, 14.6 + z, r, i % 2 ? '#7cc95e' : '#5fb552', { ...unseen, squash: 0.78, sides: 12 }));
  const seat = facing(19.6, 14.37);
  seat.box(0, 0, 0.02, 1.9, 0.44, 0.44, WOOD, { sides: { [seat.front]: PRINT('rainbowslats', 2, 1) } });
  seat.box(0, 0.44, -0.18, 1.9, 0.56, 0.08, WOOD, { sides: { [seat.front]: picture('buddybench') } });
  hang(22.2, 14, 0, 0.35, 1.9, 2.0, 'librarywindow', '#ffffff');
  hang(17.85, 14, 0, 0.75, 1.2, 1.5, 'growchart', YELLOW);
  hang(14.5, 14.8, 3, 0.75, 1.0, 1.4, 'owlposter', YELLOW);
  rug(16.4, 16.5, 1.5, 1.5, 'foursquare', '#ffffff');
  rug(20.6, 15.85, 1.9, 0.72, 'hopscotch', '#5b6b7f');
  rug(24.85, 16.65, 2.2, 1.5, 'chalkart', '#5b6b7f');
  loose('play-castle', 15.4, 19.15, 0, 0.16);
  loose('play-bucket', 16.35, 18.95, 0, 0.16);
  loose('play-duck', 21.9, 14.62);
  loose('play-trike', 24.0, 17.65, 1);
  loose('play-wagon', 20.35, 18.95, 1);
  loose('play-duck', 26.1, 15.55);
  loose('play-bucket', 18.6, 15.55);
  loose('sport-soccer', 21.5, 17.6);
  loose('sport-basketball', 16.4, 16.5);
  loose('seat-hopper', 23.95, 15.4);
  loose('plant-sunflower', 23.6, 14.46);
  loose('plant', 16.98, 14.46);
  loose('bag', 20.95, 14.62);
  loose('food-apple', 27.5, 17.95, 2);
  loose('bin', 22.35, 18.4, 2);
  loose('cone', 17.55, 18.95);
  loose('cone', 21.9, 19.4);

  scenery(b, b.R);
  return b.map({
    id: 'school',
    where: 'the school',
    ceiling: '#f7f4ea',
    things: THINGS,
    sky: { top: '#4fb0ee', low: '#e9f7ff' },
    light: { above: '#ffffff', below: '#dfe3d6', soft: 2.2, sun: '#fff1d2', bright: 1.35 },
    // Everybody starts in the hallway.
    spawn: { x: 5.2, z: 8.5, yaw: -Math.PI / 2 },
    cams: [
      { name: 'Hallway', at: [0.6, 2.9, 8.5], to: [6.6, 0.4, 8.5] },
      { name: 'Hallway 2', at: [19.0, 2.9, 8.5], to: [13.0, 0.4, 8.5] },
      { name: 'Classroom', at: [6.5, 2.9, 6.0], to: [2.8, 0.5, 2.6] },
      { name: 'Art room', at: [7.5, 2.9, 6.0], to: [10.4, 0.5, 2.6] },
      { name: 'Music room', at: [19.0, 2.9, 6.0], to: [15.8, 0.5, 2.6] },
      { name: 'Science lab', at: [20.0, 2.9, 6.0], to: [24.0, 0.5, 2.4] },
      { name: 'Library', at: [20.0, 2.9, 7.9], to: [24.6, 0.5, 11.0] },
      { name: 'Library 2', at: [27.5, 2.9, 13.5], to: [23.2, 0.5, 10.2] },
      { name: 'Cafeteria', at: [7.0, 2.9, 11.0], to: [3.4, 0.5, 15.2] },
      { name: 'Cafeteria 2', at: [0.5, 2.9, 19.5], to: [4.2, 0.5, 15.4] },
      { name: 'Gym', at: [14.0, 2.9, 11.0], to: [10.4, 0.5, 15.6] },
      { name: 'Principal’s office', at: [19.0, 2.9, 13.5], to: [16.6, 0.5, 12.0] },
      { name: 'Playground', at: [15.0, 2.9, 14.5], to: [20.0, 0.4, 17.4] },
      { name: 'Playground 2', at: [27.5, 2.9, 18.2], to: [22.0, 0.4, 16.6] },
    ],
  });
}

// What's behind the walls: the roofs with a bell tower, a street with houses, trees and another bus
function scenery({ box, cyl, ball, roof, line }, R) {
  const far = { far: true };
  const top = H + 0.12;
  const brick = (u, v) => ({ tex: 'schoolbrick', color: '#ffffff', fit: [u, v] });
  Object.values(R).forEach((r) => {
    const [x, z, w, d] = [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, r.x1 - r.x0, r.z1 - r.z0];
    if (r.open) return;
    box(x, H + 0.06, z, w, 0.06, d, { hallway: '#d9dee4', library: '#cfd6dd', gym: '#c7d2e0' }[r.id] ?? '#e3e7eb', far);
  });
  // A white edge along the roofs, on the side of the playground and all around
  [[14, 0.12, 27.9, 0.24], [21.25, 13.86, 13.5, 0.24], [7.25, 19.88, 14.5, 0.24]].forEach(([x, z, w, d]) => box(x, top, z, w, 0.22, d, '#ffffff', far));
  [[0.12, 10, 0.24, 20], [27.88, 7, 0.24, 14], [14.38, 17, 0.24, 6]].forEach(([x, z, w, d]) => box(x, top, z, w, 0.22, d, '#ffffff', far));
  // The bell tower, with a clock on every side
  box(16.8, top, 8.5, 2.8, 2.6, 2.8, '#c2553f', { ...far, sides: around(brick(1, 1)) });
  box(16.8, top + 2.6, 8.5, 3.1, 0.2, 3.1, '#ffffff', far);
  box(16.8, top + 2.8, 8.5, 2.2, 1.9, 2.2, '#ffffff', { ...far, sides: around(picture('towerclock')) });
  box(16.8, top + 4.7, 8.5, 2.5, 0.18, 2.5, '#ffffff', far);
  cyl(16.8, top + 4.88, 8.5, 1.3, 1.9, NAVY, { ...far, sides: 4, r2: 0.04 });
  cyl(16.8, top + 6.7, 8.5, 0.04, 1.6, CREAM, { ...far, sides: 6 });
  box(17.35, top + 7.55, 8.5, 1.1, 0.66, 0.05, BLUE, { ...far, sides: { 4: picture('schoolflag'), 5: picture('schoolflag') } });
  // The gym's big roof, and the name of the school over the library
  roof(11, top, 15.25, 7.4, 1.7, 9.8, 'z', '#4b7fc2', { ...far, end: '#e6ecf3' });
  box(22.4, top + 0.18, 13.8, 5.6, 1.05, 0.16, NAVY, { ...far, sides: { 4: picture('schoolsign'), 5: picture('schoolsign') } });
  [[3.6, 3.2], [10, 3.2], [23.6, 3.2]].forEach(([x, z]) => (box(x, top, z, 1.6, 0.5, 1.2, '#b9c3cc', far), box(x, top + 0.5, z, 1.7, 0.08, 1.3, '#ffffff', far)));
  cyl(3.4, top, 15.6, 0.32, 1.3, '#b9c3cc', { ...far, sides: 10 });
  cyl(3.4, top + 1.3, 15.6, 0.5, 0.3, '#8b98a5', { ...far, r2: 0.05, sides: 10 });
  [[0.1, 1.8, 0.28], [0.35, 2.4, 0.38], [0.75, 3.1, 0.5]].forEach(([x, y, r]) => ball(3.4 + x, top + y, 15.6, r, '#ffffff', { ...far, sides: 9 }));
  // Grass, a road with another bus on it, and the houses across the street
  box(14, -0.3, 10, 120, 0.05, 110, '#8ed07a', far);
  box(14, -0.24, 25.6, 120, 0.04, 6.4, '#6b7684', far);
  line(-40, 68, 28).forEach((x) => box(x, -0.2, 25.6, 1.7, 0.02, 0.22, '#ffffff', far));
  [22.0, 29.2].forEach((z) => box(14, -0.24, z, 120, 0.1, 0.9, '#d9dee4', far));
  box(34, 0.5, 24.0, 6.4, 2.3, 2.0, '#ffc21f', { ...far, sides: { 4: picture('busside'), 5: picture('busside') } });
  [31.8, 36.1].forEach((x) => cyl(x, -0.2, 22.96, 0.5, 0.2, INK, { ...far, sides: 12, tilt: [0, Math.PI / 2] }));
  const house = (x, z, color, tiles, s = 1) => {
    box(x, -0.3, z, 5.4 * s, 4.2 * s, 5 * s, color, { ...far, sides: { 4: { tex: 'homefront', color, fit: true }, 5: { tex: 'homefront', color, fit: true }, 0: { tex: 'homefront', color, fit: true }, 1: { tex: 'homefront', color, fit: true } } });
    roof(x, 3.9 * s, z, 6.2 * s, 2.4 * s, 5.8 * s, 'x', tiles, { ...far, end: color });
    box(x + 1.5 * s, 4.6 * s, z, 0.6 * s, 1.9 * s, 0.6 * s, '#b9705a', far);
  };
  [[-13, 34, '#ffe08a', '#c25b4a', 1.25], [-3, 35, '#a9d8f0', '#4b6fa8', 1.4], [7, 34.5, '#ffc2b0', '#7d5bc4', 1.25], [17, 35, '#c7e6b0', '#c25b4a', 1.4], [27, 34.5, '#f3d0e6', '#3f8f86', 1.25], [37.5, 35, '#ffe08a', '#4b6fa8', 1.4], [47, 34, '#bfe3e6', '#c25b4a', 1.2]].forEach((h) => house(...h));
  [[40, 4, '#ffc2b0', '#4b6fa8', 1.2], [41, 14, '#c7e6b0', '#c25b4a', 1.3], [-13, 16, '#bfe3e6', '#7d5bc4', 1.25], [-13, 4, '#ffe08a', '#3f8f86', 1.2]].forEach((h) => house(...h));
  const r = dice(31);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2 + r() * 0.1;
    const [x, z, s] = [14 + Math.cos(a) * (19.5 + r() * 3), 10 + Math.sin(a) * (15.6 + r() * 4), 1.5 + r() * 1.0];
    if (z > 20.5 || (x > 33 && z > 20)) continue;
    cyl(x, -0.3, z, 0.24, s * 1.4, '#7a5230', { ...far, sides: 6 });
    ball(x, s * 1.9, z, s, ['#6fbf5c', '#5aae54', '#86cc68'][i % 3], { ...far, sides: 10 });
    if (i % 2) ball(x + s * 0.6, s * 1.55, z + 0.3, s * 0.62, ['#86cc68', '#6fbf5c'][i % 4 > 1 ? 1 : 0], { ...far, sides: 9 });
  }
  [[-22, -34, 22, 7], [8, -42, 26, 9], [40, -36, 24, 8], [64, -10, 20, 7], [-40, 0, 20, 6]].forEach(([x, z, q, h], i) => ball(x, -1, z, q, i % 2 ? '#7cc46c' : '#94d483', { ...far, squash: h / q, sides: 16 }));
  // A balloon that looks like an apple
  ball(33, 15, -10, 2.5, RED, { ...far, sides: 16, squash: 1.05 });
  sides.forEach((a) => ball(33 + a * 0.9, 16.2, -10, 1.6, RED, { ...far, sides: 12 }));
  cyl(33, 17.2, -10, 0.14, 1.1, BROWN, { ...far, sides: 6 });
  ball(33.7, 18.1, -10, 0.7, GREEN, { ...far, sides: 9, squash: 0.35 });
  sides.forEach((a) => sides.forEach((c) => box(33 + a * 0.5, 11.2, -10 + c * 0.5, 0.05, 1.7, 0.05, BROWN, far)));
  box(33, 10.2, -10, 1.3, 1.0, 1.3, { tex: 'wicker', color: '#ffffff', fit: [3, 2] }, far);
  [[-9, 15, -12, 2.2], [9, 18, -20, 2.6], [44, 18, 8, 2.4], [20, 17, 40, 2.6], [-10, 16, 26, 2.1]].forEach(([x, y, z, s]) => {
    ball(x, y, z, s, '#ffffff', { ...far, sides: 10, squash: 0.55 });
    ball(x + s, y - 0.3, z + 0.3, s * 0.7, '#ffffff', { ...far, sides: 9, squash: 0.55 });
    ball(x - s, y - 0.3, z, s * 0.65, '#ffffff', { ...far, sides: 9, squash: 0.55 });
  });
}

// ---------------------------------------------------------------- its patterns

const SKINS = ['#f7cfa6', '#c98a5e', '#8a5a3c', '#f2bd92', '#a66d45'];
const HAIR = ['#4a2f1f', '#2b2220', '#d98a35', '#f0c04a', '#7a4326', '#b5452c'];
const line2 = (g, c, w, pts) => {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
};
const circle = (g, c, w, x, y, r, from = 0, to = 7) => {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.beginPath();
  g.arc(x, y, r, from, to);
  g.stroke();
};
// The owl of the school, about 100 wide. hat: with a graduation cap
const owlFace = (g, x, y, s = 1, hat = false, blue = '#4a86cc') => {
  sides.forEach((a) => poly(g, blue, spot([[a * 8, -30], [a * 38, -52], [a * 38, -8]], x, y, s)));
  disc(g, blue, x, y, 42 * s, 40 * s);
  sides.forEach((a) => {
    disc(g, CREAM, x + a * 18 * s, y - 3 * s, 20 * s);
    disc(g, '#ffffff', x + a * 17 * s, y - 3 * s, 14 * s);
    disc(g, INK, x + a * 15 * s, y - 2 * s, 8 * s);
    disc(g, '#ffffff', x + a * 15 * s + 3 * s, y - 5 * s, 2.6 * s);
  });
  poly(g, ORANGE, spot([[-8, 9], [8, 9], [0, 25]], x, y, s));
  if (!hat) return;
  fill(g, INK, x - 24 * s, y - 42 * s, 48 * s, 14 * s);
  poly(g, INK, spot([[-50, -44], [0, -62], [50, -44], [0, -26]], x, y, s));
  fill(g, YELLOW, x + 38 * s, y - 44 * s, 4 * s, 28 * s);
  disc(g, YELLOW, x + 40 * s, y - 15 * s, 5 * s);
};
const owlBody = (g, x, y, s = 1, hat = false) => {
  sides.forEach((a) => disc(g, ORANGE, x + a * 16 * s, y + 124 * s, 12 * s, 7 * s));
  sides.forEach((a) => disc(g, '#3a6cab', x + a * 42 * s, y + 68 * s, 15 * s, 38 * s, a * -0.25));
  disc(g, '#4a86cc', x, y + 66 * s, 46 * s, 58 * s);
  disc(g, CREAM, x, y + 76 * s, 32 * s, 42 * s);
  [[-14, 62], [14, 62], [0, 78], [-14, 94], [14, 94]].forEach(([a, b]) => circle(g, '#e0b46a', 4 * s, x + a * s, y + b * s, 7 * s, 0.2, 2.94));
  owlFace(g, x, y, s, hat);
};
// A child, from the shoulders up. k: which one
const kid = (g, x, y, s, k, shirt = RAINBOW[(k * 3) % 8]) => {
  const [skin, hair] = [SKINS[k % 5], HAIR[(k * 2 + 1) % 6]];
  if (shirt) disc(g, shirt, x, y + 44 * s, 33 * s, 25 * s);
  if (k % 2) sides.forEach((a) => disc(g, hair, x + a * 27 * s, y + 6 * s, 10 * s, 15 * s, a * -0.3));
  disc(g, hair, x, y - 6 * s, 26 * s, 25 * s);
  disc(g, skin, x, y + 4 * s, 22 * s, 22 * s);
  disc(g, hair, x + (k % 3 - 1) * 5 * s, y - 17 * s, 20 * s, 9 * s);
  sides.forEach((a) => (disc(g, INK, x + a * 8 * s, y + 3 * s, 2.8 * s), disc(g, '#ef9a8a', x + a * 14 * s, y + 10 * s, 4 * s)));
  smile(g, '#a8433a', x, y + 9 * s, 7 * s);
};
const appleOn = (g, x, y, r, c = RED) => {
  sides.forEach((a) => disc(g, c, x + a * r * 0.32, y, r * 0.72, r * 0.86));
  fill(g, BROWN, x - r * 0.07, y - r * 1.25, r * 0.14, r * 0.5);
  leaf(g, GREEN, x, y - r * 0.9, r * 0.8, r * 0.22, -0.5);
  disc(g, '#ffffff', x - r * 0.5, y - r * 0.3, r * 0.13, r * 0.24, 0.4);
};
// A pencil that points the way a. x, y: its other end
const pencilOn = (g, c, x, y, long, w, a) => {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  fill(g, PINK, 0, -w / 2, w * 0.7, w);
  fill(g, STEEL, w * 0.6, -w / 2, w * 0.4, w);
  fill(g, c, w, -w / 2, long - w * 2.3, w);
  poly(g, '#f3d9b1', [[long - w * 1.4, -w / 2], [long, 0], [long - w * 1.4, w / 2]]);
  poly(g, INK, [[long - w * 0.5, -w * 0.18], [long, 0], [long - w * 0.5, w * 0.18]]);
  g.restore();
};
// A note, about 60 high. two: a pair of them with a beam
const noteOn = (g, c, x, y, s = 1, two = false) => {
  const heads = two ? [-16, 18] : [0];
  heads.forEach((dx) => (disc(g, c, x + dx * s, y + 18 * s, 13 * s, 9.5 * s, -0.4), fill(g, c, x + (dx + 8) * s, y - 34 * s, 5 * s, 50 * s)));
  if (two) poly(g, c, spot([[-8, -34], [31, -40], [31, -26], [-8, -20]], x, y, s));
  else poly(g, c, spot([[12, -34], [30, -14], [27, 4], [22, -8], [12, -16]], x, y, s));
};
const splatOn = (g, c, x, y, r, seed) => {
  const q = dice(seed);
  disc(g, c, x, y, r * 0.72, r * 0.66);
  for (let i = 0; i < 9; i++) {
    const a = i * 0.698 + q() * 0.3;
    const far = r * (0.75 + q() * 0.55);
    disc(g, c, x + Math.cos(a) * far * 0.72, y + Math.sin(a) * far * 0.72, r * (0.14 + q() * 0.16));
    disc(g, c, x + Math.cos(a) * far * 1.15, y + Math.sin(a) * far * 1.15, r * (0.05 + q() * 0.08));
  }
};
// The backs of books, from x0 to x1, standing on y
const BOOKS = ['#d9453c', '#2f74d0', '#3fae6a', '#ffc93c', '#7d5bc4', '#ff8a3c', '#2fa39a', '#ff9db5', '#26406f', '#fff3d6'];
const booksOn = (g, r, x0, x1, y, high, wide = 13) => {
  let x = x0;
  let last = -1;
  while (x < x1 - 4) {
    const w = Math.min(x1 - x, wide * (0.7 + r() * 0.7));
    let k = Math.floor(r() * BOOKS.length);
    if (k === last) k = (k + 3) % BOOKS.length;
    last = k;
    const h = high * (0.72 + r() * 0.28);
    fill(g, BOOKS[k], x + 0.5, y - h, w - 1, h);
    fill(g, k > 7 || k === 3 ? '#d9453c' : '#fff3d6', x + 0.5, y - h * 0.82, w - 1, h * 0.09);
    if (w > wide * 0.95) fill(g, k > 7 || k === 3 ? '#d9453c' : '#fff3d6', x + 0.5, y - h * 0.28, w - 1, h * 0.05);
    x += w;
  }
};
// A shelf full of books, w by h, with a few other things in between
const bookcase = (w, h, rows, seed, wood = '#7a4a2c', back = '#4a2e1e') => sized(w, h, (g) => {
  const r = dice(seed);
  const high = (h - 6) / rows;
  shelves(g, w, h, back, wood, Array.from({ length: rows }, (_, i) => high * (i + 1) - 1));
  for (let i = 0; i < rows; i++) {
    const y = high * (i + 1) - 1;
    const gap = 20 + r() * (w - 90);
    booksOn(g, r, 8, gap, y, high * 0.82);
    booksOn(g, r, gap + 34, w - 8, y, high * 0.82);
    [() => disc(g, '#7fd0e8', gap + 17, y - high * 0.3, high * 0.28), () => owlFace(g, gap + 17, y - high * 0.3, high / 130), () => appleOn(g, gap + 17, y - high * 0.26, high * 0.28), () => (fill(g, ORANGE, gap + 8, y - high * 0.3, 18, high * 0.3), [-0.5, 0, 0.5].forEach((a) => leaf(g, LIME, gap + 17, y - high * 0.3, high * 0.45, 4, a - Math.PI / 2)))][Math.floor(r() * 4)]();
  }
});
// Drawn by a child: a house, a sun, somebody, a flower
const childHouse = (g, x, y, s, wall, tiles) => {
  fill(g, wall, x - 24 * s, y - 34 * s, 48 * s, 34 * s);
  poly(g, tiles, spot([[-32, -34], [0, -62], [32, -34]], x, y, s));
  fill(g, BROWN, x - 7 * s, y - 20 * s, 14 * s, 20 * s);
  sides.forEach((a) => fill(g, '#bfe9ff', x + a * 16 * s - 5 * s, y - 28 * s, 10 * s, 9 * s));
};
const stick = (g, x, y, s, c, skin = SKINS[0]) => {
  poly(g, c, spot([[0, -36], [13, -10], [-13, -10]], x, y, s));
  disc(g, skin, x, y - 44 * s, 10 * s);
  line2(g, INK, 2.6 * s, spot([[-5, -10], [-6, 0]], x, y, s));
  line2(g, INK, 2.6 * s, spot([[5, -10], [6, 0]], x, y, s));
  line2(g, INK, 2.6 * s, spot([[-16, -30], [0, -26], [16, -32]], x, y, s));
  sides.forEach((a) => disc(g, INK, x + a * 3.5 * s, y - 45 * s, 1.5 * s));
};
const flowerOn = (g, c, x, y, s) => {
  fill(g, GREEN, x - 1.8 * s, y - 24 * s, 3.6 * s, 24 * s);
  leaf(g, GREEN, x, y - 4 * s, 13 * s, 3.5 * s, -0.6);
  for (let k = 0; k < 6; k++) disc(g, c, x + Math.cos(k * 1.047) * 7 * s, y - 28 * s + Math.sin(k * 1.047) * 7 * s, 5 * s);
  disc(g, c === YELLOW ? ORANGE : YELLOW, x, y - 28 * s, 4.5 * s);
};
const blackboardOn = (g, w, h) => {
  fill(g, '#2f5d50', 0, 0, w, h);
  disc(g, '#376a5c', w * 0.3, h * 0.5, w * 0.22, h * 0.3);
  disc(g, '#376a5c', w * 0.75, h * 0.6, w * 0.18, h * 0.25);
};
const letters = (text) => sized(228, 38, (g) => {
  fill(g, '#ffffff', 0, 0, 228, 38);
  [...text].forEach((l, i) => {
    const x = i * 25.3 + 1.5;
    fill(g, RAINBOW[(i * 3 + text.charCodeAt(0)) % 8], x, 3, 22.4, 32);
    word(g, l, '#ffffff', x + 5.6, 9, 11.2, 20);
  });
});
const planetOn = (g, x, y, r, c, light, ring) => {
  if (ring) disc(g, ring, x, y, r * 1.75, r * 0.45, -0.3);
  disc(g, c, x, y, r);
  fill(g, light, x - r * 0.86, y - r * 0.35, r * 1.72, r * 0.26);
  if (ring) {
    g.save();
    g.beginPath();
    g.rect(x - r * 2, y + r * 0.02, r * 4, r * 1.2);
    g.clip();
    g.strokeStyle = ring;
    g.lineWidth = r * 0.24;
    g.beginPath();
    g.ellipse(x, y, r * 1.62, r * 0.36, -0.3, 0, 7);
    g.stroke();
    g.restore();
  }
};
const rocketOn = (g, x, y, s, c = RED, body = '#ffffff') => {
  sides.forEach((a) => poly(g, c, spot([[a * 14, 20], [a * 34, 48], [a * 34, 62], [a * 12, 48]], x, y, s)));
  poly(g, YELLOW, spot([[-13, 52], [13, 52], [0, 92]], x, y, s));
  poly(g, ORANGE, spot([[-8, 52], [8, 52], [0, 74]], x, y, s));
  poly(g, body, spot([[-17, 52], [-20, 6], [-13, -28], [13, -28], [20, 6], [17, 52]], x, y, s));
  poly(g, c, spot([[-14, -26], [0, -62], [14, -26]], x, y, s));
  disc(g, NAVY, x, y, 11 * s);
  disc(g, '#8fdcf5', x, y, 7.5 * s);
};
const flaskOn = (g, x, y, s, c) => {
  poly(g, '#eafafa', spot([[-7, -44], [7, -44], [7, -24], [24, 8], [20, 14], [-20, 14], [-24, 8], [-7, -24]], x, y, s));
  poly(g, c, spot([[-14, -10], [14, -10], [24, 8], [20, 14], [-20, 14], [-24, 8]], x, y, s));
  fill(g, '#ffffff', x - 10 * s, y - 48 * s, 20 * s, 6 * s);
  disc(g, '#ffffff', x - 5 * s, y + 3 * s, 3 * s);
  disc(g, '#ffffff', x + 7 * s, y - 2 * s, 2.2 * s);
};
const atomOn = (g, c, dot, x, y, r) => {
  [0, 1.047, 2.094].forEach((a) => {
    g.strokeStyle = c;
    g.lineWidth = r * 0.13;
    g.beginPath();
    g.ellipse(x, y, r, r * 0.38, a, 0, 7);
    g.stroke();
  });
  disc(g, dot, x, y, r * 0.24);
};
const cowFace = (g, x, y, s) => {
  sides.forEach((a) => (disc(g, INK, x + a * 38 * s, y - 14 * s, 16 * s, 9 * s, a * 0.4), poly(g, '#f0dcb0', spot([[a * 14, -34], [a * 26, -54], [a * 26, -30]], x, y, s))));
  disc(g, '#ffffff', x, y, 32 * s, 38 * s);
  disc(g, INK, x + 16 * s, y - 14 * s, 14 * s, 17 * s);
  disc(g, '#ffb3bd', x, y + 24 * s, 27 * s, 19 * s);
  sides.forEach((a) => disc(g, '#d97a88', x + a * 10 * s, y + 21 * s, 4 * s, 5 * s));
  stare(g, x, y - 10 * s, s, 14, 5);
};
const food = {
  pizza: (g, x, y, s) => (poly(g, '#e0a050', spot([[-26, -22], [26, -22], [0, 32]], x, y, s)), poly(g, '#ffd35a', spot([[-21, -14], [21, -14], [0, 27]], x, y, s)), [[-8, -6], [8, -7], [0, 8]].forEach(([a, b]) => disc(g, RED, x + a * s, y + b * s, 5 * s))),
  soup: (g, x, y, s) => (disc(g, '#e6edf3', x, y - 6 * s, 30 * s, 9 * s), disc(g, ORANGE, x, y - 6 * s, 25 * s, 6 * s), poly(g, '#ffffff', spot([[-30, -5], [30, -5], [16, 22], [-16, 22]], x, y, s)), [-10, 0, 10].forEach((a) => line2(g, '#ffffff', 3 * s, spot([[a, -18], [a + 4, -25], [a, -32]], x, y, s)))),
  taco: (g, x, y, s) => (disc(g, LIME, x, y - 2 * s, 28 * s, 22 * s), [-14, 0, 14].forEach((a) => disc(g, RED, x + a * s, y - 18 * s, 6 * s)), disc(g, '#ffcf5a', x, y + 6 * s, 30 * s, 22 * s), fill(g, '#26313f', x - 32 * s, y + 14 * s, 64 * s, 16 * s)),
  carrot: (g, x, y, s) => ([-0.4, 0, 0.4].forEach((a) => leaf(g, GREEN, x, y - 16 * s, 22 * s, 5 * s, a - Math.PI / 2)), poly(g, ORANGE, spot([[-13, -18], [13, -18], [3, 34], [-3, 34]], x, y, s)), [-6, 6].forEach((d) => fill(g, '#d96a20', x - 8 * s, y + d * s, 9 * s, 3 * s))),
  milk: (g, x, y, s) => (fill(g, '#ffffff', x - 15 * s, y - 14 * s, 30 * s, 44 * s), poly(g, BLUE, spot([[-15, -14], [15, -14], [9, -30], [-9, -30]], x, y, s)), fill(g, BLUE, x - 15 * s, y + 10 * s, 30 * s, 8 * s)),
  apple: (g, x, y, s) => appleOn(g, x, y + 4 * s, 25 * s),
  banana: (g, x, y, s) => (circle(g, YELLOW, 14 * s, x, y - 18 * s, 32 * s, 0.35, 2.7), disc(g, BROWN, x + 30 * s, y - 8 * s, 4 * s)),
  cheese: (g, x, y, s) => (poly(g, '#ffd35a', spot([[-30, 8], [28, -20], [30, 8]], x, y, s)), fill(g, '#f2b233', x - 30 * s, y + 8 * s, 60 * s, 18 * s), [[-6, 16], [14, 17], [16, -2]].forEach(([a, b]) => disc(g, '#d99a1e', x + a * s, y + b * s, 4 * s))),
};

addPatterns({
  // The classroom: a fence of giant pencils, with the sky behind it
  pencilfence: [H, (g) => {
    fill(g, '#bfe6f7');
    cloud(g, 52, 34, 1.15);
    cloud(g, 176, 58, 1.0);
    [['1', 104, 14, RED], ['2', 226, 18, GREEN], ['3', 116, 66, PURPLE]].forEach(([t, x, y, c]) => word(g, t, c, x, y, 17, 27));
    RAINBOW.forEach((c, i) => {
      const x = i * 32;
      const y = 104 + (i % 2) * 16;
      poly(g, '#f3d9b1', [[x + 1.5, y + 34], [x + 16, y], [x + 30.5, y + 34]]);
      poly(g, c, [[x + 11, y + 12], [x + 16, y], [x + 21, y + 12]]);
      fill(g, c, x + 1.5, y + 32, 29, N - y - 32);
      g.globalAlpha = 0.22;
      fill(g, '#ffffff', x + 6, y + 34, 6, N);
      fill(g, '#000000', x + 23, y + 34, 7.5, N);
      g.globalAlpha = 1;
    });
    fill(g, '#ffffff', 0, 176, N, 7);
    fill(g, '#ffffff', 0, 226, N, 7);
  }],
  numberfloor: [2.6, (g) => {
    [['#79c4cf', 0, 0, '1'], ['#8fd2da', 128, 0, '2'], ['#8fd2da', 0, 128, '3'], ['#79c4cf', 128, 128, '4']].forEach(([c, x, y, t], i) => {
      fill(g, c, x, y, 128, 128);
      disc(g, i % 3 ? '#79c4cf' : '#8fd2da', x + 64, y + 64, 48);
      word(g, t, '#f3fbfc', x + 46, y + 34, 36, 60);
    });
  }],
  // The art room: paint that runs down the walls
  dripwall: [H, (g) => {
    fill(g, '#fffaf2');
    const long = [104, 62, 138, 84, 156, 50, 122, 92];
    RAINBOW.forEach((c, i) => {
      fill(g, c, i * 32, 0, 32.5, long[i] - 28);
      disc(g, c, i * 32 + 16, long[i] - 28, 16, 22);
      if (i % 2) disc(g, c, i * 32 + 16, long[i] + 14, 6, 9);
    });
    [[36, 214, 27, BLUE, 3], [110, 226, 20, YELLOW, 5], [170, 210, 30, RED, 7], [232, 228, 19, GREEN, 9]].forEach(([x, y, r, c, q]) => across(g, () => splatOn(g, c, x, y, r, q)));
  }],
  splatfloor: [2.6, (g) => {
    fill(g, '#ebe6dc');
    [[50, 60, 34, RED, 2], [168, 42, 24, '#3fb3e0', 4], [218, 132, 32, YELLOW, 6], [96, 160, 28, PURPLE, 8], [30, 218, 22, GREEN, 10], [170, 214, 30, ORANGE, 12]].forEach(([x, y, r, c, q]) => wrap(g, () => splatOn(g, c, x, y, r, q)));
  }],
  // The music room: notes on staves, and piano keys along the floor
  notewall: [H, (g) => {
    fill(g, '#54419b');
    for (let k = 0; k < 5; k++) {
      g.strokeStyle = '#8672cf';
      g.lineWidth = 4;
      g.beginPath();
      for (let x = -4; x <= N + 4; x += 4) g.lineTo(x, 62 + k * 20 + Math.sin((x / N) * Math.PI * 2) * 20);
      g.stroke();
    }
    [[40, 116, YELLOW, false], [106, 78, PINK, true], [176, 104, '#7fe3f0', false], [226, 60, '#ffffff', false], [146, 34, LIME, false], [22, 36, ORANGE, true]].forEach(([x, y, c, two]) => across(g, () => noteOn(g, c, x, y, two ? 0.95 : 1.15, two)));
    fill(g, INK, 0, 184, N, 72);
    for (let k = 0; k < 8; k++) fill(g, '#ffffff', k * 32 + 1.5, 188, 29, 68);
    [0, 1, 3, 4, 5, 7].forEach((k) => fill(g, INK, k * 32 + 23, 186, 18, 40));
  }],
  notefloor: [2.2, (g) => {
    fill(g, '#9583d6');
    [30, 94, 158, 222].forEach((y) => {
      g.strokeStyle = '#8371c8';
      g.lineWidth = 15;
      g.beginPath();
      for (let x = -8; x <= N + 8; x += 4) g.lineTo(x, y + Math.sin((x / N) * Math.PI * 4) * 11);
      g.stroke();
    });
    noteOn(g, '#c9bdf0', 70, 66, 1.2);
    noteOn(g, '#ffd98a', 186, 190, 1.2, true);
  }],
  // The science lab: a honeycomb with a flask, a star and an atom in it
  hexwall: [2.2, (g) => {
    const hex = (x, y, c, k) => wrap(g, () => {
      poly(g, '#ffffff', spot([[0, -85.5], [64.5, -43], [64.5, 43], [0, 85.5], [-64.5, 43], [-64.5, -43]], x, y));
      poly(g, c, spot([[0, -78], [57, -39], [57, 39], [0, 78], [-57, 39], [-57, -39]], x, y));
      if (k === 0) flaskOn(g, x, y + 14, 1.05, ORANGE);
      if (k === 1) atomOn(g, '#ffffff', YELLOW, x, y, 38);
      if (k === 2) star(g, YELLOW, x, y, 34);
      if (k === 3) [[0, -18, 16, RED], [-19, 14, 13, '#ffffff'], [19, 14, 13, '#ffffff']].forEach(([a, b, r, d]) => (line2(g, NAVY, 5, [[x, y - 8], [x + a, y + b]]), disc(g, d, x + a, y + b, r)));
    });
    hex(64, 64, '#57c4b8', 0);
    hex(192, 64, '#2f8f9a', 1);
    hex(128, 192, '#3a6fb8', 2);
    hex(0, 192, '#a5dfd2', 3);
  }],
  labfloor: [1.4, checks('#fafdfc', '#c3e6de', 2, (g, x, y, dark) => (disc(g, dark ? '#a8d6cb' : '#e3f3ef', x, y, 22)))],
  // The hallway, in the colors of the school
  corridor: [H, (g) => {
    fill(g, '#fdf1cf');
    line2(g, NAVY, 3, [[-5, 10], [64, 22], [128, 10], [192, 22], [261, 10]]);
    RAINBOW.forEach((c, i) => poly(g, c, spot([[-13, 0], [13, 0], [0, 32]], i * 32 + 16, 13 + (i % 4 === 1 || i % 4 === 2 ? 5 : 0))));
    [[64, 92], [192, 92]].forEach(([x, y], i) => (i ? star(g, YELLOW, x, y, 27) : owlFace(g, x, y, 0.62)));
    [[0, 72], [128, 72], [N, 72]].forEach(([x, y]) => star(g, '#f5dc98', x, y, 14));
    fill(g, NAVY, 0, 134, N, 8);
    fill(g, YELLOW, 0, 142, N, 12);
    fill(g, BLUE, 0, 154, N, 102);
    for (let k = 0; k < 4; k++) poly(g, '#4f8fe0', [[k * 64, 226], [k * 64 + 32, 178], [k * 64 + 64, 226], [k * 64 + 64, 246], [k * 64 + 32, 198], [k * 64, 246]]);
  }],
  schoolchecks: [1.8, (g) => {
    checks('#f8f1de', '#86b7e8')(g);
    [[0, 0], [N, 0], [0, N], [N, N], [128, 128]].forEach(([x, y]) => poly(g, YELLOW, spot([[0, -24], [24, 0], [0, 24], [-24, 0]], x, y)));
  }],
  // The library: books as big as people
  spinewall: [H, (g) => {
    fill(g, '#5a3a26');
    const shelf = (y, books) => {
      let x = 2;
      books.forEach(([w, h, c, d, k]) => {
        fill(g, c, x + 1, y - h, w - 2, h);
        fill(g, d, x + 1, y - h + 12, w - 2, 6);
        fill(g, d, x + 1, y - 20, w - 2, 6);
        if (k === 0) star(g, d, x + w / 2, y - h * 0.52, w * 0.36);
        if (k === 1) [0.3, 0.42, 0.54, 0.66].forEach((t) => disc(g, d, x + w / 2, y - h * t, w * 0.14));
        if (k === 2) fill(g, d, x + w * 0.3, y - h * 0.72, w * 0.4, h * 0.42);
        if (k === 3) poly(g, d, spot([[0, -20], [10, 0], [0, 20], [-10, 0]], x + w / 2, y - h * 0.5, w / 32));
        x += w;
      });
      fill(g, '#8a5a38', 0, y, N, 10);
    };
    shelf(118, [[36, 112, RED, '#ffd98a', 0], [28, 98, NAVY, '#ffffff', 1], [40, 114, GREEN, '#fff3d6', 2], [30, 104, YELLOW, RED, 3], [34, 112, PURPLE, '#ffd0e0', 0], [26, 92, ORANGE, '#ffffff', 1], [34, 110, TEAL, YELLOW, 3], [24, 100, '#fff3d6', BLUE, 1]]);
    shelf(246, [[30, 104, TEAL, '#ffffff', 1], [38, 114, '#fff3d6', RED, 2], [34, 108, BLUE, YELLOW, 0], [26, 96, PINK, '#ffffff', 3], [38, 114, '#a8323a', '#ffd98a', 3], [30, 100, LIME, NAVY, 1], [32, 112, ORANGE, '#fff3d6', 0], [24, 104, NAVY, PINK, 1]]);
  }],
  readingfloor: [2.4, (g) => {
    fill(g, '#5fa574');
    [[60, 60, 0.4], [190, 40, 2.4], [130, 140, 4.4], [44, 196, 3.6], [214, 190, 1.2]].forEach(([x, y, a], i) => wrap(g, () => (leaf(g, i % 2 ? '#4f9464' : '#76b888', x, y, 66, 17, a), leaf(g, i % 2 ? '#4f9464' : '#76b888', x, y, 52, 14, a + 0.9))));
    [[120, 40], [230, 110], [120, 220], [20, 128]].forEach(([x, y]) => star(g, '#ffd98a', x, y, 13));
  }],
  // The cafeteria: fruit on checks, and tiles along the floor
  lunchwall: [H, (g) => {
    for (let j = 0; j < 3; j++) for (let k = 0; k < 4; k++) fill(g, (j + k) % 2 ? '#fff6dc' : '#ffd45e', k * 64, j * 56, 64, 56);
    [['apple', 96, 28], ['carrot', 224, 28], ['cheese', 32, 84], ['milk', 160, 86], ['banana', 96, 140], ['pizza', 224, 140]].forEach(([k, x, y]) => food[k](g, x, y, 0.8));
    [[32, 28], [160, 28], [96, 84], [224, 84], [32, 140], [160, 140]].forEach(([x, y]) => star(g, '#ffe28f', x, y, 17));
    fill(g, RED, 0, 168, N, 8);
    fill(g, '#ffffff', 0, 176, N, 80);
    for (let j = 0; j < 3; j++) for (let k = 0; k < 8; k++) fill(g, (j + k) % 2 ? '#57bfb4' : '#a5e0d6', k * 32 + 1.5, 177.5 + j * 26.6, 29, 23.6);
  }],
  lunchfloor: [1.5, checks('#fdfbf0', '#c4e39a', 2, (g, x, y, dark) => dark && poly(g, '#aed67e', spot([[0, -34], [34, 0], [0, 34], [-34, 0]], x, y)))],
  // The gym: soft pads as high as a grown-up, and white bricks
  padwall: [H, (g) => {
    fill(g, '#d3dce6');
    for (let j = 0; j < 4; j++) for (let k = -1; k < 4; k++) fill(g, (j + k) % 3 ? '#eef3f8' : '#e5ecf3', k * 64 + (j % 2) * 32 + 1.5, j * 22 + 1.5, 61, 19);
    fill(g, NAVY, 0, 66, N, 8);
    fill(g, YELLOW, 0, 74, N, 8);
    [[BLUE, '#4a8ae0'], [RED, '#ee6a5e'], [BLUE, '#4a8ae0'], [YELLOW, '#ffd76e']].forEach(([c, d], i) => {
      fill(g, INK, i * 64, 86, 64, 170);
      fill(g, c, i * 64 + 1.5, 87, 61, 167);
      fill(g, d, i * 64 + 7, 94, 50, 153);
      if (i === 1) star(g, '#ffffff', i * 64 + 32, 166, 21);
      if (i === 3) star(g, '#ffffff', i * 64 + 32, 166, 21);
      if (i === 0) disc(g, c, 32, 166, 17);
      if (i === 2) disc(g, c, 160, 166, 17);
    });
  }],
  gymfloor: [2.2, (g) => {
    const r = dice(4);
    for (let j = 0; j < 8; j++) {
      let x = -((j * 74) % 128);
      while (x < N) {
        const c = ['#e9bb77', '#e2ae68', '#eec688', '#dda761'][Math.floor(r() * 4)];
        fill(g, c, x, j * 32, 128, 32);
        fill(g, '#c9924f', x, j * 32, 2.5, 32);
        x += 128;
      }
      fill(g, '#c9924f', 0, j * 32, N, 2.5);
    }
  }],
  officewall: [H, (g) => {
    for (let k = 0; k < 8; k++) fill(g, k % 2 ? '#f0dcae' : '#3f7a66', k * 32, 0, 32, 150);
    [48, 176].forEach((x) => [40, 108].forEach((y) => owlFace(g, x, y, 0.3, false, '#c98f3a')));
    [112, 240].forEach((x) => [74].forEach((y) => star(g, '#c98f3a', x, y, 11)));
    fill(g, BRASS, 0, 150, N, 7);
    fill(g, '#7a3f2a', 0, 157, N, 99);
    [0, 1, 2, 3].forEach((k) => (fill(g, '#95533a', k * 64 + 7, 169, 50, 74), fill(g, '#86472f', k * 64 + 15, 178, 34, 56)));
  }],
  argyle: [1.6, (g) => {
    fill(g, '#33507e');
    [[0, 128], [N, 128], [128, 0], [128, N]].forEach(([x, y]) => poly(g, x === 128 ? '#a3444c' : '#486aa0', spot([[0, -128], [128, 0], [0, 128], [-128, 0]], x, y, 0.62)));
    [[[0, 0], [N, N]], [[N, 0], [0, N]]].forEach((l) => line2(g, '#ffd98a', 4, l));
  }],
  // The playground: a painted fence, with the town behind it
  yardfence: [H, (g) => {
    fill(g, '#9fdcf5');
    cloud(g, 60, 26, 1.1);
    cloud(g, 196, 40, 0.85);
    across(g, () => (disc(g, '#8fd07a', 40, 140, 76, 52), disc(g, '#7cc468', 170, 146, 96, 58)));
    [[104, 74, '#ffe08a', RED], [218, 82, '#ffc2b0', NAVY]].forEach(([x, y, c, d]) => childHouse(g, x, y + 48, 0.95, c, d));
    [[28, 92, 24], [158, 98, 21]].forEach(([x, y, r]) => (fill(g, BROWN, x - 4, y, 8, 40), disc(g, '#4fa85a', x, y, r), disc(g, '#66bd6c', x - 5, y - 6, r * 0.6)));
    const slats = ['#ff8f86', '#ffc45a', '#fff0a0', '#a9e08a', '#7fdcc8', '#8fc4f5', '#b8a2ee', '#ffb0d2'];
    slats.forEach((c, i) => {
      poly(g, '#ffffff', [[i * 32, N], [i * 32, 142], [i * 32 + 16, 126], [i * 32 + 32, 142], [i * 32 + 32, N]]);
      poly(g, c, [[i * 32 + 2, N], [i * 32 + 2, 144], [i * 32 + 16, 130], [i * 32 + 30, 144], [i * 32 + 30, N]]);
    });
    [158, 236].forEach((y) => fill(g, '#ffffff', 0, y, N, 7));
    sun(g, '#ff9d3c', 32, 198, 12);
    [[96, RED], [160, '#ffffff'], [224, YELLOW]].forEach(([x, c]) => flowerOn(g, c, x, 230, 1.35));
  }],
  playfloor: [2.6, (g) => {
    const r = dice(41);
    fill(g, '#7cc286');
    [[70, 70, 48, '#8bcd94'], [200, 180, 58, '#8bcd94'], [200, 50, 30, '#6db578'], [50, 200, 36, '#6db578']].forEach(([x, y, q, c]) => wrap(g, () => disc(g, c, x, y, q)));
    for (let i = 0; i < 46; i++) disc(g, i % 2 ? '#a9dcae' : '#5fa76c', 4 + r() * 248, 4 + r() * 248, 3.4);
  }],
  // The school from outside: red bricks, and a window with paper flowers on it
  schoolbrick: [H, (g) => {
    const r = dice(8);
    fill(g, '#e3b9a2');
    for (let j = 0; j < 16; j++) for (let k = -1; k < 8; k++) fill(g, ['#c9583f', '#bd4f38', '#d2644a', '#c25540'][Math.floor(r() * 4)], k * 32 + (j % 2) * 16 + 1.2, j * 16 + 1.2, 29.6, 13.6);
    fill(g, '#fff6e6', 0, 0, N, 17);
    fill(g, '#e9d9bf', 0, 17, N, 4);
    fill(g, '#fff6e6', 62, 52, 132, 122);
    fill(g, '#8fd3ee', 72, 62, 112, 96);
    poly(g, '#b9e6f6', [[72, 130], [140, 62], [172, 62], [72, 158]]);
    flowerOn(g, YELLOW, 92, 157, 1.35);
    flowerOn(g, PINK, 164, 157, 1.6);
    fill(g, '#fff6e6', 123, 62, 10, 96);
    fill(g, '#fff6e6', 72, 104, 112, 8);
    fill(g, '#e9d9bf', 54, 172, 148, 8);
    fill(g, '#8d99a6', 0, 230, N, 26);
    fill(g, '#a5b0bc', 0, 226, N, 6);
  }],

  // ---- on the loose things
  lunchboxlid: [0, sized(52, 38, (g) => {
    fill(g, '#2f5fb0', 0, 0, 52, 38);
    [[8, 9, 4], [44, 12, 3.4], [40, 31, 4.4], [12, 30, 3]].forEach(([x, y, r]) => star(g, YELLOW, x, y, r));
    rocketOn(g, 26, 20, 0.24);
  })],
  cookiejar: [0, (g) => {
    fill(g, '#fdeccb');
    [[58, 64], [186, 60], [122, 128], [60, 196], [190, 194]].forEach(([x, y], i) => {
      disc(g, '#d59a55', x, y, 47);
      [[-18, -14], [14, -20], [2, 8], [22, 16], [-20, 20]].forEach(([a, b]) => disc(g, '#6b3f28', x + a, y + b, 8));
      if (i === 2) smile(g, '#6b3f28', x, y + 10, 16);
    });
  }],
  milkcarton: [0, (g) => {
    fill(g, '#ffffff');
    fill(g, BLUE, 0, 206, N, 50);
    for (let k = 0; k < 5; k++) disc(g, BLUE, k * 64, 208, 33, 18);
    cowFace(g, 128, 88, 1.35);
    word(g, 'MILK', BLUE, 62, 154, 132, 34);
  }],
  juicebox: [0, (g) => {
    fill(g, '#ff9d3c');
    disc(g, '#ffe9c4', 128, 96, 74);
    disc(g, '#ffb03c', 128, 96, 64);
    for (let k = 0; k < 8; k++) line2(g, '#ffe9c4', 6, [[128, 96], [128 + Math.cos(k * 0.785) * 62, 96 + Math.sin(k * 0.785) * 62]]);
    fill(g, GREEN, 0, 186, N, 70);
    word(g, 'JUICE', '#ffffff', 42, 202, 172, 38);
  }],
  pizzabox: [0, (g) => {
    fill(g, '#fff3dc');
    disc(g, '#d99a4e', 128, 128, 98);
    disc(g, '#ffd35a', 128, 128, 84);
    [[90, 90], [160, 82], [178, 146], [126, 134], [84, 160], [136, 186]].forEach(([x, y]) => disc(g, RED, x, y, 16));
    [[122, 98], [158, 116], [104, 128], [152, 170]].forEach(([x, y]) => leaf(g, GREEN, x, y, 24, 7, 0.6));
  }],
  crayonbox: [0, sized(50, 42, (g) => {
    fill(g, YELLOW, 0, 0, 50, 42);
    fill(g, GREEN, 0, 26, 50, 16);
    poly(g, '#ffffff', [[6, 8], [44, 8], [44, 24], [6, 24]]);
    word(g, 'COLORS', RED, 9, 12, 32, 8);
    [RED, BLUE, PURPLE, ORANGE].forEach((c, i) => (fill(g, c, 7 + i * 10, 33, 7, 9), poly(g, c, [[7 + i * 10, 33.3], [10.5 + i * 10, 28], [14 + i * 10, 33.3]])));
  })],
  gluelabel: [0, (g) => {
    fill(g, BLUE);
    [0, 128].forEach((x) => (disc(g, '#ffffff', x + 64, 128, 56, 82), word(g, 'GLUE', ORANGE, x + 26, 92, 76, 70)));
  }],
  drumhead: [0, (g) => {
    fill(g, '#fffaf0');
    circle(g, YELLOW, 16, 128, 128, 98);
    owlFace(g, 128, 132, 1.35);
  }],
  sheetmusic: [0, (g) => {
    fill(g, '#ffffff');
    [36, 148].forEach((y, j) => {
      for (let k = 0; k < 5; k++) fill(g, '#8b93a3', 14, y + k * 15, 228, 3);
      [[40, 34], [84, 20], [128, 42], [172, 12], [214, 28]].forEach(([x, dy], i) => noteOn(g, [INK, RED, BLUE][(i + j) % 3], x, y + dy, 0.7, i === 2));
    });
  }],
  speakerfront: [0, sized(52, 100, (g) => {
    fill(g, '#3a3f4b', 0, 0, 52, 100);
    [[26, 27, 15], [26, 68, 21]].forEach(([x, y, r]) => {
      disc(g, STEEL, x, y, r);
      disc(g, '#1f2229', x, y, r * 0.86);
      disc(g, '#4a5160', x, y, r * 0.6);
      disc(g, STEEL, x, y, r * 0.26);
    });
    [[6, 6], [46, 6], [6, 94], [46, 94]].forEach(([x, y]) => disc(g, STEEL, x, y, 2));
    [RED, YELLOW, LIME].forEach((c, i) => disc(g, c, 18 + i * 8, 7, 2.2));
  })],
  robotpanel: [0, (g) => {
    fill(g, '#7fd0e8');
    fill(g, '#ffffff', 36, 32, 184, 128);
    fill(g, NAVY, 48, 44, 160, 60);
    line2(g, LIME, 9, [[56, 76], [90, 76], [104, 54], [122, 96], [138, 76], [200, 76]]);
    [RED, YELLOW, LIME, ORANGE].forEach((c, i) => disc(g, c, 68 + i * 40, 132, 13));
    disc(g, RED, 128, 206, 28);
    disc(g, '#ff8a80', 120, 198, 9);
  }],
  robotface: [0, (g) => {
    fill(g, '#a9e3f3');
    fill(g, NAVY, 28, 48, 200, 152);
    [84, 172].forEach((x) => (disc(g, '#7dffb0', x, 108, 27), disc(g, NAVY, x, 108, 12)));
    [0, 1, 2, 3, 4].forEach((k) => fill(g, '#7dffb0', 72 + k * 24, 158 + (k === 0 || k === 4 ? -10 : 0), 18, 13));
  }],
  ballcage: [0, (g) => {
    fill(g, '#24324f');
    [[46, 60, ORANGE], [134, 52, '#ffffff'], [216, 66, YELLOW], [80, 142, RED], [172, 140, LIME], [30, 214, BLUE], [124, 218, PINK], [218, 214, ORANGE]].forEach(([x, y, c]) => (disc(g, c, x, y, 44), circle(g, '#24324f', 5, x, y, 26, 0.5, 3.4)));
    for (let k = 0; k < 6; k++) fill(g, '#dfe8f2', k * 48 + 4, 0, 8, N);
    [0, 122, 244].forEach((y) => fill(g, '#dfe8f2', 0, y, N, 12));
  }],
  soccerball: [0, (g) => {
    fill(g, '#ffffff');
    [[64, 64], [192, 64], [0, 150], [128, 150], [N, 150], [64, 232], [192, 232]].forEach(([x, y]) => {
      for (let k = 0; k < 5; k++) line2(g, '#8b93a3', 5, [[x, y], [x + Math.sin(k * 1.2566) * 60, y - Math.cos(k * 1.2566) * 60]]);
      poly(g, INK, Array.from({ length: 5 }, (_, k) => [x + Math.sin(k * 1.2566) * 28, y - Math.cos(k * 1.2566) * 28]));
    });
  }],
  matroll: [0, (g) => {
    fill(g, BLUE);
    [116, 92, 68, 44, 20].forEach((r, i) => (disc(g, i % 2 ? BLUE : '#8fbcf0', 128, 128, r), disc(g, BLUE, 128 + (i % 2 ? 0 : 4), 128, r - 12)));
  }],
  storypage1: [0, (g) => {
    fill(g, '#cdeefb');
    disc(g, '#8fd07a', 128, 262, 190, 96);
    childHouse(g, 156, 196, 2.0, '#ffe08a', RED);
    sun(g, YELLOW, 54, 56, 25);
    flowerOn(g, PINK, 54, 220, 2);
  }],
  storypage2: [0, (g) => {
    fill(g, '#fffdf3');
    owlFace(g, 128, 78, 1.1, true);
    [144, 166, 188, 210].forEach((y, i) => fill(g, '#a9b0bd', 34, y, [188, 176, 188, 110][i], 8));
  }],
  cartbooks: [0, sized(82, 80, (g) => {
    const r = dice(77);
    fill(g, TEAL, 0, 0, 82, 80);
    [[4, 34], [42, 34]].forEach(([y, h]) => (fill(g, '#1d5f5a', 5, y, 72, h), booksOn(g, r, 7, 75, y + h, 27, 7)));
  })],
  recycle: [0, (g) => {
    fill(g, GREEN);
    for (let k = 0; k < 3; k++) {
      g.save();
      g.translate(128, 136);
      g.rotate(k * 2.0944);
      poly(g, '#ffffff', [[-42, -72], [18, -72], [36, -42], [10, -26], [0, -46], [-42, -46]]);
      poly(g, '#ffffff', [[-42, -90], [-42, -28], [-78, -59]]);
      g.restore();
    }
  }],

  // ---- the hallway
  schoollocker: [0, sized(80, 186, (g) => {
    fill(g, '#8d8d8d', 0, 0, 80, 186);
    [0, 40].forEach((x) => {
      fill(g, '#ffffff', x + 1.5, 2, 37, 182);
      fill(g, '#e2e2e2', x + 5, 6, 30, 174);
      [14, 21, 28, 35].forEach((y) => fill(g, '#9a9a9a', x + 11, y, 18, 3.4));
      [150, 157, 164].forEach((y) => fill(g, '#9a9a9a', x + 11, y, 18, 3.4));
      fill(g, '#6d6d6d', x + 28, 84, 5, 20);
      fill(g, '#ffffff', x + 11, 48, 18, 10);
    });
  })],
  trophycase: [0, sized(130, 195, (g) => {
    shelves(g, 130, 195, '#2c3f66', '#a8683c', [66, 126, 188]);
    const prize = (x, y, s, c) => (fill(g, '#5a3a24', x - 11 * s, y - 8 * s, 22 * s, 8 * s), fill(g, c, x - 3 * s, y - 20 * s, 6 * s, 13 * s), poly(g, c, spot([[-14, -46], [14, -46], [9, -24], [-9, -24]], x, y, s)), sides.forEach((a) => circle(g, c, 3.4 * s, x + a * 15 * s, y - 37 * s, 6 * s)), star(g, '#fff6e0', x, y - 35 * s, 6 * s));
    prize(30, 66, 1.05, YELLOW);
    prize(66, 66, 0.8, '#dfe6ee');
    prize(100, 66, 1.05, '#e0955a');
    owlBody(g, 34, 84, 0.3, true);
    fill(g, '#fff3dc', 60, 84, 58, 40);
    [72, 89, 106].forEach((x, i) => kid(g, x, 104, 0.34, i, i % 2 ? BLUE : RED));
    disc(g, ORANGE, 30, 172, 15);
    line2(g, INK, 1.6, [[15, 172], [45, 172]]);
    line2(g, INK, 1.6, [[30, 157], [30, 187]]);
    prize(70, 188, 1.1, YELLOW);
    [98, 114].forEach((x, i) => (poly(g, i ? RED : BLUE, [[x - 6, 134], [x + 6, 134], [x + 3, 156], [x - 3, 156]]), disc(g, YELLOW, x, 163, 9), star(g, '#fff6e0', x, 163, 5)));
    g.globalAlpha = 0.16;
    poly(g, '#ffffff', [[20, 6], [54, 6], [16, 188], [6, 188], [6, 80]]);
    g.globalAlpha = 1;
  })],
  frontdoors: [0, sized(190, 230, (g) => {
    fill(g, NAVY, 0, 0, 190, 230);
    fill(g, '#26a05a', 62, 5, 66, 24);
    word(g, 'EXIT', '#ffffff', 72, 10, 46, 14);
    [10, 98].forEach((x, i) => {
      fill(g, BLUE, x, 36, 82, 190);
      fill(g, '#5a96e4', x + 5, 41, 72, 180);
      fill(g, '#ffffff', x + 12, 48, 58, 84);
      fill(g, '#a9def7', x + 15, 51, 52, 78);
      g.save();
      g.beginPath();
      g.rect(x + 15, 51, 52, 78);
      g.clip();
      disc(g, '#8fd07a', x + 40, 138, 44, 24);
      disc(g, '#ffffff', x + (i ? 30 : 46), 68, 12, 6);
      if (i) disc(g, '#5aae54', x + 52, 104, 13);
      g.restore();
      fill(g, STEEL, x + 8, 146, 66, 10);
      fill(g, '#3f7fcf', x + 12, 170, 58, 42);
    });
  })],
  noticeboard: [0, sized(170, 130, (g) => {
    fill(g, '#d8a868', 0, 0, 170, 130);
    [[30, 40], [80, 100], [140, 60], [110, 20], [20, 110]].forEach(([x, y]) => disc(g, '#cc9a58', x, y, 12, 7));
    const note = (x, y, w, h, c, pin, draw) => (fill(g, '#b98a4c', x + 2, y + 3, w, h), fill(g, c, x, y, w, h), draw?.(), disc(g, pin, x + w / 2, y + 3, 3.4));
    note(10, 10, 48, 58, YELLOW, RED, () => (owlFace(g, 34, 34, 0.42), word(g, 'GO OWLS', NAVY, 14, 54, 40, 8)));
    note(68, 8, 44, 34, '#ffffff', BLUE, () => [16, 23, 30].forEach((y) => fill(g, '#a9b0bd', 73, y, 34, 3.4)));
    note(122, 10, 40, 48, '#ffd0de', GREEN, () => (disc(g, '#ffffff', 142, 36, 13), [0, 1, 2].forEach((k) => fill(g, PINK, 132 + k * 8, 28, 4, 16))));
    note(66, 52, 48, 40, '#cdeefb', RED, () => (sun(g, YELLOW, 78, 64, 5), stick(g, 96, 90, 0.55, RED)));
    note(12, 78, 40, 42, '#ffffff', YELLOW, () => star(g, ORANGE, 32, 101, 14));
    note(124, 68, 36, 50, '#d6f3c0', RED, () => food.apple(g, 142, 94, 0.55));
    note(68, 100, 44, 22, ORANGE, BLUE, () => word(g, 'PICNIC', '#ffffff', 72, 108, 36, 8));
  })],
  owlposter: [0, sized(100, 140, (g) => {
    fill(g, NAVY, 0, 0, 100, 140);
    for (let k = 0; k < 12; k++) if (k % 2) poly(g, '#33548c', [[50, 60], [50 + Math.cos(k * 0.5236) * 140, 60 + Math.sin(k * 0.5236) * 140], [50 + Math.cos((k + 1) * 0.5236) * 140, 60 + Math.sin((k + 1) * 0.5236) * 140]]);
    owlFace(g, 50, 62, 0.98, true);
    fill(g, YELLOW, 0, 110, 100, 30);
    word(g, 'GO OWLS', NAVY, 9, 117, 82, 16);
  })],
  fireposter: [0, sized(110, 150, (g) => {
    fill(g, '#ffffff', 0, 0, 110, 150);
    fill(g, RED, 0, 0, 110, 34);
    word(g, 'FIRE DRILL', '#ffffff', 8, 10, 94, 14);
    poly(g, ORANGE, spot([[-26, 26], [-28, 0], [-14, -14], [-10, 0], [0, -34], [14, -8], [20, -18], [28, 4], [24, 26]], 34, 74));
    disc(g, ORANGE, 34, 98, 25, 12);
    disc(g, YELLOW, 34, 92, 15, 15);
    stare(g, 34, 88, 0.7, 12, 5);
    smile(g, RED, 34, 96, 7);
    poly(g, GREEN, [[62, 74], [84, 74], [84, 62], [104, 84], [84, 106], [84, 94], [62, 94]]);
    [118, 132].forEach((y, i) => [20, 45, 70].forEach((x) => disc(g, i ? BLUE : '#8fbcf0', x + i * 13, y, 8, 5)));
  })],
  schoolclock: [0, (g) => {
    fill(g, INK);
    disc(g, '#ffffff', 128, 128, 114);
    for (let k = 0; k < 12; k++) disc(g, k % 3 ? '#9aa3b0' : RED, 128 + Math.sin(k * 0.5236) * 92, 128 - Math.cos(k * 0.5236) * 92, k % 3 ? 6 : 10);
    line2(g, INK, 15, [[128, 128], [84, 92]]);
    line2(g, INK, 11, [[128, 128], [128, 52]]);
    disc(g, RED, 128, 128, 13);
  }],
  fountainfront: [0, (g) => {
    fill(g, STEEL);
    fill(g, '#dfe7ee', 14, 14, 228, 228);
    disc(g, '#8fa0b2', 128, 48, 20);
    disc(g, BLUE, 128, 160, 44, 44);
    poly(g, BLUE, [[88, 142], [128, 74], [168, 142]]);
    disc(g, '#a9d8fb', 112, 166, 11, 17, 0.4);
  }],
  gobanner: [0, sized(250, 50, (g) => {
    fill(g, NAVY, 0, 0, 250, 50);
    [0, 45].forEach((y) => fill(g, YELLOW, 0, y, 250, 5));
    word(g, 'GO OWLS!', '#ffffff', 58, 13, 134, 24);
    [28, 222].forEach((x) => owlFace(g, x, 27, 0.4));
  })],

  // ---- the classroom
  blackboard: [0, sized(330, 125, (g) => {
    blackboardOn(g, 330, 125);
    word(g, 'HELLO!', '#ffffff', 16, 14, 92, 24);
    [['1', 24, YELLOW], ['2', 66, PINK], ['3', 108, '#a5e8ff']].forEach(([t, x, c]) => word(g, t, c, x, 62, 17, 28));
    [[47, 74, 13, 4], [51.5, 69.5, 4, 13], [89, 71, 13, 4], [89, 79, 13, 4]].forEach(([x, y, w, h]) => fill(g, '#ffffff', x, y, w, h));
    sun(g, YELLOW, 166, 34, 13);
    childHouse(g, 218, 98, 1.05, '#ff9db5', '#a5e8ff');
    [[166, 100], [184, 100], [260, 100]].forEach(([x, y], i) => flowerOn(g, ['#ffffff', YELLOW, PINK][i], x, y, 1.05));
    line2(g, '#ffffff', 3, [[146, 101], [318, 101]]);
    stick(g, 292, 99, 0.95, ORANGE);
    cloud(g, 284, 30, 0.55);
  })],
  abc1: [0, letters('ABCDEFGHI')],
  abc2: [0, letters('JKLMNOPQR')],
  abc3: [0, letters('STUVWXYZ!')],
  bigmap: [0, sized(175, 130, (g) => {
    fill(g, '#8fd3f0', 0, 0, 175, 130);
    [30, 65, 100].forEach((y) => fill(g, '#a9def5', 0, y, 175, 3));
    poly(g, '#ffb45e', [[14, 22], [40, 12], [66, 18], [60, 36], [46, 42], [40, 56], [30, 46], [18, 40]]);
    poly(g, LIME, [[44, 60], [62, 62], [68, 78], [58, 92], [54, 112], [46, 104], [42, 80]]);
    poly(g, '#ff8a9a', [[84, 18], [104, 14], [108, 30], [94, 38], [82, 34]]);
    poly(g, YELLOW, [[82, 44], [104, 42], [116, 58], [108, 80], [98, 98], [90, 78], [78, 60]]);
    poly(g, '#9a7fd6', [[112, 16], [150, 10], [166, 26], [158, 44], [140, 56], [124, 46], [112, 34]]);
    poly(g, '#57c4a0', [[134, 80], [160, 78], [164, 94], [150, 104], [134, 96]]);
    fill(g, '#ffffff', 0, 122, 175, 8);
    [[27, 86], [72, 40], [122, 104]].forEach(([x, y]) => (disc(g, '#ffffff', x, y, 7, 4), poly(g, RED, [[x, y - 14], [x + 9, y - 3], [x, y - 3]])));
  })],
  teacherdesk: [0, sized(150, 72, (g) => {
    fill(g, '#c98f55', 0, 0, 150, 72);
    fill(g, '#e0aa6c', 6, 6, 138, 60);
    fill(g, '#d39b5e', 14, 13, 122, 46);
    [[34, RED], [75, YELLOW], [116, RED]].forEach(([x, c], i) => (i === 1 ? star(g, c, x, 37, 16) : appleOn(g, x, 38, 14, c)));
  })],
  deskfront: [0, sized(116, 58, (g) => {
    fill(g, STEEL, 0, 0, 116, 58);
    [4, 60].forEach((x, i) => {
      fill(g, '#3f4a5c', x, 5, 52, 30);
      [[RED, 10], [YELLOW, 7], [BLUE, 9]].forEach(([c, h], k) => fill(g, i ? [LIME, ORANGE, PURPLE][k] : c, x + 4, 32 - k * 7, 30 + h, 6));
      fill(g, '#fffdf3', x + 38, 14, 9, 21);
    });
    fill(g, '#aab4c0', 0, 41, 116, 17);
  })],
  deskback: [0, (g) => {
    fill(g, '#e2e2e2');
    fill(g, '#ffffff', 12, 22, 232, 212);
    [64, 192].forEach((x) => star(g, '#d2d2d2', x, 128, 44));
  }],
  desktop1: [0, sized(124, 56, (g) => {
    fill(g, '#e6bd84', 0, 0, 124, 56);
    [16, 38].forEach((y) => fill(g, '#dcae72', 0, y, 124, 3));
    fill(g, '#ffffff', 12, 14, 32, 34);
    [21, 28, 35].forEach((y) => fill(g, '#9fb6dd', 16, y, 24, 2.6));
    fill(g, '#fff3a8', 74, 12, 34, 32);
    childHouse(g, 91, 40, 0.4, RED, BLUE);
    pencilOn(g, GREEN, 46, 50, 24, 4, -0.3);
    fill(g, PINK, 112, 34, 9, 14);
  })],
  desktop2: [0, sized(124, 56, (g) => {
    fill(g, '#e6bd84', 0, 0, 124, 56);
    [12, 34].forEach((y) => fill(g, '#dcae72', 0, y, 124, 3));
    fill(g, BLUE, 10, 16, 40, 30);
    fill(g, '#ffffff', 12, 18, 18, 26);
    fill(g, '#ffffff', 31, 18, 17, 26);
    [23, 29, 35].forEach((y) => (fill(g, '#a9b0bd', 14, y, 14, 2.2), fill(g, '#a9b0bd', 33, y, 13, 2.2)));
    fill(g, '#ffffff', 76, 10, 32, 36);
    word(g, 'A', RED, 85, 18, 14, 20);
    pencilOn(g, ORANGE, 52, 12, 24, 4, 0.9);
  })],
  cubbies: [0, sized(230, 98, (g) => {
    fill(g, '#c98f55', 0, 0, 230, 98);
    for (let j = 0; j < 2; j++) for (let k = 0; k < 5; k++) {
      const [x, y] = [k * 45 + 5, j * 47 + 5];
      fill(g, '#6b4a30', x, y, 40, 41);
      const c = RAINBOW[(k * 3 + j * 2) % 8];
      const kind = (k + j * 2) % 4;
      if (kind === 0) (fill(g, c, x + 5, y + 16, 30, 25), fill(g, '#ffffff', x + 13, y + 22, 14, 8));
      if (kind === 1) booksOn(g, dice(k + 20), x + 3, x + 37, y + 41, 33, 7);
      if (kind === 2) (disc(g, c, x + 20, y + 27, 14), disc(g, '#ffffff', x + 15, y + 22, 4));
      if (kind === 3) [8, 22].forEach((d) => (fill(g, c, x + d, y + 14, 9, 22), fill(g, c, x + d, y + 30, 13, 11), fill(g, '#ffffff', x + d, y + 14, 9, 4)));
    }
  })],
  kidart2: [0, sized(50, 30, (g) => {
    fill(g, '#fff3a8', 0, 0, 50, 30);
    disc(g, BLUE, 25, 18, 15, 8);
    poly(g, BLUE, [[38, 18], [48, 9], [48, 27]]);
    disc(g, '#ffffff', 17, 16, 2.6);
    disc(g, INK, 17, 16, 1.4);
  })],
  classwindow: [0, sized(220, 100, (g) => {
    fill(g, '#a5e0fa', 0, 0, 220, 100);
    cloud(g, 44, 24, 0.75);
    cloud(g, 170, 34, 0.6);
    sun(g, YELLOW, 112, 22, 10);
    disc(g, '#8fd07a', 40, 118, 96, 48);
    disc(g, '#76c066', 176, 122, 92, 44);
    childHouse(g, 62, 82, 0.62, '#ffe08a', RED);
    childHouse(g, 150, 88, 0.5, '#ffc2b0', BLUE);
    [[22, 70, 12], [102, 80, 9], [198, 74, 13]].forEach(([x, y, r]) => (fill(g, BROWN, x - 2, y, 4, 16), disc(g, '#4fa85a', x, y, r)));
    poly(g, RED, [[136, 10], [148, 24], [136, 42], [126, 24]]);
    line2(g, '#ffffff', 1.6, [[136, 42], [130, 54], [138, 64]]);
  })],
  classtank: [0, sized(88, 50, (g) => {
    fill(g, '#4fb8dd', 0, 0, 88, 50);
    fill(g, '#7fd0ea', 0, 0, 88, 12);
    fill(g, '#f0d08a', 0, 43, 88, 7);
    [[10, 24], [16, 18], [76, 26], [70, 16]].forEach(([x, h]) => leaf(g, '#3a9a5a', x, 44, h, 3.4, -Math.PI / 2 + (x % 3 - 1) * 0.15));
    [[34, 20, ORANGE, 1], [58, 31, YELLOW, -1], [30, 36, '#ff7a9a', -1]].forEach(([x, y, c, d]) => (disc(g, c, x, y, 7, 4.6), poly(g, c, [[x - d * 5, y], [x - d * 12, y - 5], [x - d * 12, y + 5]]), disc(g, '#ffffff', x + d * 3.6, y - 1, 1.8), disc(g, INK, x + d * 4, y - 1, 0.9)));
    [[44, 10], [48, 16], [70, 8]].forEach(([x, y]) => disc(g, '#e6f8ff', x, y, 1.8));
    poly(g, '#b9705a', [[46, 44], [46, 34], [50, 34], [50, 37], [54, 37], [54, 34], [58, 34], [58, 44]]);
  })],
  calendar: [0, sized(210, 130, (g) => {
    fill(g, '#ffffff', 0, 0, 210, 130);
    fill(g, RED, 0, 0, 210, 26);
    word(g, 'TODAY', '#ffffff', 72, 6, 66, 14);
    for (let j = 0; j < 4; j++) for (let k = 0; k < 5; k++) {
      const [x, y] = [k * 26 + 6, j * 25 + 30];
      fill(g, ['#ffe9b0', '#d6f0ff', '#dff5cf', '#ffdbe6', '#e6dcfa'][(k + j) % 5], x, y, 24, 23);
      if (j * 5 + k < 12) (line2(g, RED, 2.6, [[x + 6, y + 6], [x + 18, y + 17]]), line2(g, RED, 2.6, [[x + 18, y + 6], [x + 6, y + 17]]));
      if (j * 5 + k === 12) star(g, ORANGE, x + 12, y + 12, 10);
    }
    fill(g, '#cdeefb', 142, 32, 62, 92);
    sun(g, YELLOW, 173, 56, 11);
    cloud(g, 173, 92, 0.75);
    [160, 172, 184].forEach((x) => line2(g, BLUE, 3, [[x, 104], [x - 3, 114]]));
  })],
  artline: [0, sized(220, 135, (g) => {
    fill(g, '#fff6e0', 0, 0, 220, 135);
    line2(g, BROWN, 2.6, [[0, 12], [110, 20], [220, 12]]);
    const sheet = (x, y, c, draw) => (fill(g, '#e3d6b8', x + 2, y + 2, 46, 52), fill(g, c, x, y, 46, 52), draw(), fill(g, BROWN, x + 21, y - 6, 5, 12));
    sheet(10, 22, '#cdeefb', () => (sun(g, YELLOW, 22, 36, 5), stick(g, 38, 70, 0.68, RED)));
    sheet(62, 24, '#ffffff', () => childHouse(g, 85, 70, 0.62, '#ffb45e', BLUE));
    sheet(114, 24, '#fff0a0', () => flowerOn(g, PINK, 137, 72, 1.25));
    sheet(166, 22, '#d6f3c0', () => (disc(g, PURPLE, 189, 52, 14, 9), [[-9, 62], [9, 62]].forEach(([d, y]) => fill(g, PURPLE, 187 + d, y - 4, 4, 9)), disc(g, PURPLE, 203, 44, 7), disc(g, '#ffffff', 205, 43, 2)));
    ['#ff9db5', YELLOW, LIME, '#8fc4f5'].forEach((c, i) => (fill(g, c, 12 + i * 52, 88, 42, 36), star(g, '#ffffff', 33 + i * 52, 106, 12)));
  })],

  // ---- the art room
  paintshelf: [0, sized(230, 200, (g) => {
    shelves(g, 230, 200, '#6b4a30', '#d9a566', [48, 96, 144, 193]);
    [48, 96].forEach((y, j) => RAINBOW.forEach((c, i) => {
      const x = 12 + i * 26.5;
      fill(g, '#ffffff', x, y - 34, 21, 34);
      fill(g, RAINBOW[(i + j * 3) % 8], x, y - 27, 21, 21);
      fill(g, INK, x + 2, y - 38, 17, 5);
    }));
    [[30, RED], [70, BLUE], [110, YELLOW]].forEach(([x, c]) => (fill(g, STEEL, x - 14, 108, 28, 36), fill(g, c, x - 14, 116, 28, 18), disc(g, c, x, 108, 14, 4)));
    [150, 160, 170, 180].forEach((x, i) => pencilOn(g, RAINBOW[i * 2], x, 142, 34, 5, -Math.PI / 2 + (i - 1.5) * 0.1));
    fill(g, TEAL, 142, 122, 46, 22);
    [0, 1, 2, 3, 4].forEach((k) => fill(g, RAINBOW[(k * 3) % 8], 14, 153 + k * 8, 92, 7));
    [0, 1, 2].forEach((k) => (disc(g, [PINK, LIME, '#8fc4f5'][k], 134 + k * 32, 177, 15), disc(g, '#6b4a30', 134 + k * 32, 177, 6)));
    disc(g, '#ffffff', 206, 128, 12, 16);
  })],
  clayshelf: [0, sized(190, 200, (g) => {
    shelves(g, 190, 200, '#8a5f45', '#d9a566', [62, 126, 193]);
    const pot = (x, y, s, c, d) => (disc(g, c, x, y - 18 * s, 18 * s, 18 * s), fill(g, c, x - 8 * s, y - 44 * s, 16 * s, 12 * s), fill(g, c, x - 12 * s, y - 47 * s, 24 * s, 6 * s), fill(g, d, x - 17 * s, y - 22 * s, 34 * s, 6 * s), fill(g, c, x - 11 * s, y - 5 * s, 22 * s, 5 * s));
    pot(32, 62, 1.05, '#d9714a', CREAM);
    pot(80, 62, 0.85, TEAL, YELLOW);
    [118, 160].forEach((x, i) => (fill(g, i ? YELLOW : '#8fc4f5', x - 14, 34, 28, 28), circle(g, i ? YELLOW : '#8fc4f5', 5, x + 17, 47, 8), star(g, '#ffffff', x, 48, 8)));
    disc(g, GRAY, 36, 104, 20, 16);
    disc(g, GRAY, 60, 96, 12);
    line2(g, GRAY, 7, [[69, 98], [78, 108], [72, 120]]);
    [24, 44].forEach((x) => fill(g, GRAY, x, 112, 9, 14));
    disc(g, INK, 62, 93, 2.2);
    pot(108, 126, 1.0, '#7d5bc4', PINK);
    disc(g, ORANGE, 154, 108, 18, 13);
    poly(g, ORANGE, [[168, 108], [182, 98], [182, 118]]);
    disc(g, '#ffffff', 146, 105, 3.4);
    [28, 74, 120, 164].forEach((x, i) => (disc(g, RAINBOW[(i * 2 + 1) % 8], x, 172, 19, 19), disc(g, '#fff6e0', x, 172, 13), disc(g, RAINBOW[(i * 2 + 1) % 8], x, 172, 6)));
  })],
  paintedwood: [0, (g) => {
    fill(g, '#dcae72');
    [0, 64, 128, 192].forEach((y) => fill(g, '#c99454', 0, y, N, 5));
    [[40, 80, 26, RED, 3], [120, 190, 30, BLUE, 5], [206, 70, 24, YELLOW, 7], [226, 206, 20, GREEN, 9], [122, 60, 16, PURPLE, 11]].forEach(([x, y, r, c, q]) => splatOn(g, c, x, y, r, q));
  }],
  paperstable: [0, sized(206, 130, (g) => {
    fill(g, '#fdfaf2', 0, 0, 206, 130);
    fill(g, '#ff9db5', 62, 22, 42, 54);
    fill(g, '#8fd3f0', 92, 38, 46, 44);
    fill(g, '#fff0a0', 28, 64, 42, 50);
    fill(g, LIME, 134, 66, 44, 44);
    childHouse(g, 115, 76, 0.55, '#ffffff', RED);
    sun(g, ORANGE, 49, 88, 9);
    flowerOn(g, RED, 156, 104, 1.1);
    pencilOn(g, BLUE, 82, 100, 36, 6, 0.3);
    pencilOn(g, RED, 150, 20, 36, 6, 0.7);
    splatOn(g, PURPLE, 26, 28, 13, 4);
    splatOn(g, ORANGE, 186, 48, 10, 6);
  })],
  sinkfront: [0, sized(170, 82, (g) => {
    fill(g, TEAL, 0, 0, 170, 82);
    [6, 59, 112].forEach((x, i) => (fill(g, '#57c6bd', x, 7, 50, 66), fill(g, CREAM, x + (i ? 6 : 39), 30, 5, 16)));
    [[32, 52, 11, RED, 3], [88, 26, 9, YELLOW, 5], [142, 56, 12, PURPLE, 7]].forEach(([x, y, r, c, q]) => splatOn(g, c, x, y, r, q));
  })],
  sinktop: [0, sized(176, 58, (g) => {
    fill(g, '#ffffff', 0, 0, 176, 58);
    fill(g, STEEL, 88, 10, 72, 38);
    fill(g, '#8fd3f0', 94, 15, 60, 28);
    splatOn(g, BLUE, 34, 30, 12, 5);
    splatOn(g, RED, 62, 18, 8, 8);
  })],
  brushrack: [0, sized(170, 100, (g) => {
    fill(g, '#ffe9b8', 0, 0, 170, 100);
    fill(g, BROWN, 6, 14, 158, 6);
    [18, 38, 58].forEach((x, i) => (fill(g, WOOD.color, x - 3, 18, 6, 40), fill(g, STEEL, x - 5, 56, 10, 9), disc(g, [RED, BLUE, YELLOW][i], x, 72, 6, 13)));
    fill(g, RED, 82, 20, 6, 30);
    fill(g, STEEL, 78, 48, 14, 5);
    fill(g, LIME, 70, 52, 30, 15);
    [[116, -0.25], [128, 0.25]].forEach(([x, a]) => poly(g, STEEL, spot([[-3, 0], [3, 0], [a * 40, 46]], x, 20)));
    [114, 130].forEach((x) => circle(g, ORANGE, 5, x, 76, 8));
    fill(g, GREEN, 146, 20, 14, 62);
    [26, 34, 42, 50, 58, 66, 74].forEach((y) => fill(g, '#ffffff', 146, y, 6, 2));
  })],
  colorwheel: [0, (g) => {
    fill(g, '#ffffff');
    ['#e0483e', '#f06a3a', '#ff8a3c', '#ffab3c', '#ffc93c', '#c6d64a', '#8fd45e', '#3fae6a', '#2fa39a', '#2f74d0', '#5a62cc', '#7d5bc4'].forEach((c, k) => {
      const [a, b] = [k * 0.5236, (k + 1) * 0.5236 + 0.012];
      poly(g, c, [[128, 128], ...[0, 0.25, 0.5, 0.75, 1].map((t) => [128 + Math.cos(a + (b - a) * t) * 114, 128 + Math.sin(a + (b - a) * t) * 114])]);
    });
    disc(g, '#ffffff', 128, 128, 40);
    [[-12, -9, RED], [12, -9, YELLOW], [0, 12, BLUE]].forEach(([x, y, c]) => disc(g, c, 128 + x, 128 + y, 15));
  }],
  kidmural: [0, sized(270, 170, (g) => {
    fill(g, '#a5e0fa', 0, 0, 270, 170);
    RAINBOW.slice(0, 6).forEach((c, i) => circle(g, c, 9, 96, 128, 104 - i * 9, Math.PI, 0));
    fill(g, '#8fd45e', 0, 126, 270, 44);
    sun(g, YELLOW, 238, 34, 17);
    childHouse(g, 212, 142, 1.25, '#ff9db5', PURPLE);
    [[40, 158, RED], [150, 162, ORANGE]].forEach(([x, y, c], i) => stick(g, x, y, 1.15, c, SKINS[i * 2]));
    [[72, 160, PINK], [92, 156, YELLOW], [112, 162, '#ffffff'], [252, 162, RED], [178, 160, YELLOW]].forEach(([x, y, c]) => flowerOn(g, c, x, y, 1.2));
    disc(g, GRAY, 96, 112, 30, 17);
    disc(g, GRAY, 122, 100, 13);
    line2(g, GRAY, 6, [[132, 102], [142, 114], [136, 124]]);
    [78, 104].forEach((x) => fill(g, GRAY, x, 120, 10, 14));
    disc(g, INK, 124, 97, 2.4);
    cloud(g, 176, 26, 0.7);
  })],
  splatart: [0, (g) => {
    fill(g, '#26406f');
    [[70, 80, 52, '#ff5f8a', 3], [178, 66, 42, YELLOW, 5], [130, 170, 58, '#3fd0c0', 7], [214, 190, 34, ORANGE, 9], [40, 200, 34, '#ffffff', 11], [122, 104, 22, RED, 13]].forEach(([x, y, r, c, q]) => splatOn(g, c, x, y, r, q));
  }],

  // ---- the music room
  pianofront: [0, sized(166, 118, (g) => {
    fill(g, INK, 0, 0, 166, 118);
    fill(g, '#3d3f4c', 6, 6, 154, 46);
    circle(g, BRASS, 3, 83, 29, 15);
    noteOn(g, BRASS, 81, 31, 0.38, true);
    [[30, 29], [136, 29]].forEach(([x, y]) => star(g, BRASS, x, y, 8));
    fill(g, '#3d3f4c', 6, 66, 154, 46);
  })],
  pianokeys: [0, (g) => {
    fill(g, INK);
    for (let k = 0; k < 7; k++) fill(g, '#ffffff', (k * N) / 7 + 2, 0, N / 7 - 4, N);
    [0, 1, 3, 4, 5].forEach((k) => fill(g, INK, ((k + 1) * N) / 7 - 12, 0, 24, 150));
  }],
  drumrug: [0, (g) => {
    fill(g, NAVY);
    [[122, RED], [100, YELLOW], [78, '#3fb3e0'], [54, NAVY]].forEach(([r, c]) => disc(g, c, 128, 128, r));
    star(g, YELLOW, 128, 128, 46);
    [[28, 28], [228, 28], [28, 228], [228, 228]].forEach(([x, y]) => star(g, PINK, x, y, 18));
  }],
  instruments: [0, sized(200, 160, (g) => {
    fill(g, '#ffd98a', 0, 0, 200, 160);
    fill(g, '#e0a95a', 0, 12, 200, 7);
    const body = (x, c, d) => (disc(g, c, x, 122, 25), disc(g, c, x, 88, 18), disc(g, INK, x, 104, 7), fill(g, d, x - 4, 24, 8, 70), fill(g, d, x - 8, 14, 16, 16), fill(g, CREAM, x - 9, 126, 18, 4));
    body(34, '#d9603a', '#6b3f28');
    body(168, '#2f74d0', '#f3d9b1');
    // A trumpet, and a tambourine
    fill(g, '#e0a51e', 66, 56, 62, 7);
    poly(g, '#e0a51e', [[122, 56], [140, 42], [140, 77], [122, 63]]);
    circle(g, '#e0a51e', 6, 94, 66, 12);
    [84, 94, 104].forEach((x) => fill(g, STEEL, x - 2, 44, 4, 14));
    disc(g, RED, 102, 122, 28);
    disc(g, CREAM, 102, 122, 21);
    for (let k = 0; k < 6; k++) disc(g, '#ffffff', 102 + Math.cos(k * 1.047) * 25, 122 + Math.sin(k * 1.047) * 25, 4.5);
    star(g, YELLOW, 102, 122, 12);
  })],
  rockposter: [0, sized(150, 170, (g) => {
    fill(g, '#7d3fae', 0, 0, 150, 170);
    for (let k = 0; k < 14; k += 2) poly(g, '#9a56cf', [[75, 80], [75 + Math.cos(k * 0.4488) * 200, 80 + Math.sin(k * 0.4488) * 200], [75 + Math.cos((k + 1) * 0.4488) * 200, 80 + Math.sin((k + 1) * 0.4488) * 200]]);
    owlBody(g, 75, 62, 0.72);
    g.save();
    g.translate(75, 112);
    g.rotate(-0.5);
    disc(g, RED, -12, 0, 21, 18);
    disc(g, RED, 10, 0, 15, 13);
    fill(g, '#f3d9b1', 8, -4, 58, 8);
    fill(g, INK, 62, -7, 14, 14);
    disc(g, INK, -2, 0, 6);
    g.restore();
    fill(g, INK, 44, 54, 62, 8);
    sides.forEach((a) => fill(g, INK, 75 + a * 14 - 11, 54, 22, 14));
    fill(g, YELLOW, 0, 144, 150, 26);
    word(g, 'ROCK!', '#7d3fae', 42, 149, 66, 16);
  })],
  notesposter: [0, sized(190, 140, (g) => {
    fill(g, '#fffdf3', 0, 0, 190, 140);
    for (let k = 0; k < 5; k++) fill(g, '#7a8496', 10, 34 + k * 15, 170, 3);
    ['DO', 'RE', 'MI', 'FA', 'SO', 'LA'].forEach((t, i) => {
      const x = 26 + i * 28;
      noteOn(g, RAINBOW[i], x, 82 - i * 9, 0.74);
      fill(g, RAINBOW[i], x - 11, 112, 23, 20);
      word(g, t, '#ffffff', x - 7, 117, 15, 10);
    });
  })],
  maskposter: [0, sized(120, 150, (g) => {
    fill(g, '#b02a4a', 0, 0, 120, 150);
    [0, 102].forEach((x) => [0, 1, 2].forEach((k) => fill(g, k % 2 ? '#8c1f3a' : '#c9405f', x + k * 6, 0, 6, 150)));
    const mask = (x, y, c, happy) => {
      poly(g, c, spot([[-27, -26], [27, -26], [24, 8], [0, 32], [-24, 8]], x, y));
      sides.forEach((a) => disc(g, INK, x + a * 11, y - 8, 6, 4.5));
      if (happy) smile(g, INK, x, y + 4, 13);
      else circle(g, INK, 5, x, y + 20, 10, Math.PI + 0.4, -0.4);
    };
    mask(46, 48, YELLOW, true);
    mask(76, 84, '#8fd3f0', false);
    word(g, 'SHOW', '#ffffff', 34, 126, 52, 14);
  })],

  // ---- the science lab
  flaskshelf: [0, sized(250, 200, (g) => {
    shelves(g, 250, 200, '#cfeae6', '#2fa39a', [62, 126, 193]);
    [[34, '#6fdc5a'], [92, '#ff7ab0'], [150, '#5ab8f0'], [208, YELLOW]].forEach(([x, c]) => flaskOn(g, x, 47, 0.98, c));
    fill(g, BROWN, 16, 104, 84, 8);
    [24, 42, 60, 78].forEach((x, i) => (fill(g, '#ffffff', x - 4, 76, 14, 46), fill(g, RAINBOW[i * 2], x - 2, 92, 10, 28)));
    [[128, RED], [160, PURPLE], [192, GREEN]].forEach(([x, c]) => (fill(g, '#ffffff', x - 13, 86, 26, 40), fill(g, c, x - 13, 98, 26, 20), fill(g, INK, x - 10, 80, 20, 7), star(g, '#ffffff', x, 108, 7)));
    disc(g, '#8fdcf5', 226, 104, 15, 20);
    [30, 72, 114].forEach((x, i) => (fill(g, '#ffffff', x - 16, 146, 32, 46), fill(g, ['#9be08a', '#ffd98a', '#f7a6b7'][i], x - 13, 158, 26, 31), disc(g, INK, x - 4, 172, 3), disc(g, INK, x + 5, 178, 3)));
    atomOn(g, BLUE, RED, 176, 162, 28);
    fill(g, INK, 212, 184, 28, 8);
    fill(g, BLUE, 222, 146, 9, 40);
    fill(g, '#ffffff', 214, 152, 9, 24);
  })],
  rockshelf: [0, sized(190, 200, (g) => {
    shelves(g, 190, 200, '#f6ead2', '#a8683c', [62, 126, 193]);
    const rockAt = (x, y, r, c, d) => (poly(g, c, spot([[-1, 0], [-0.85, -0.6], [-0.3, -1], [0.4, -0.9], [0.95, -0.45], [1, 0]], x, y, r)), poly(g, d, spot([[-0.85, -0.6], [-0.3, -1], [0.1, -0.5], [-0.4, -0.2]], x, y, r)));
    const gems = (x, y, s, c, d) => [[-13, 28, -0.35], [13, 30, 0.35], [0, 46, 0]].forEach(([a, h, t], i) => poly(g, i === 2 ? c : d, spot([[a - 8, 0], [a - 9 + t * h, -h * 0.75], [a + t * h, -h], [a + 9 + t * h, -h * 0.75], [a + 8, 0]], x, y, s)));
    gems(34, 62, 1, '#b98cf0', '#9466d6');
    rockAt(92, 62, 26, '#c96f52', '#e09478');
    gems(152, 62, 1, '#7fe3d0', '#4fbfae');
    // A shell, a dinosaur's footprint and a fossil fish
    disc(g, '#e9b98a', 36, 100, 25);
    [19, 13, 7].forEach((r, i) => circle(g, '#b9784a', 4, 36 + i * 2, 100, r));
    fill(g, '#d9c9a4', 72, 78, 44, 48);
    poly(g, '#8a7450', spot([[-6, 14], [-20, -8], [-13, -12], [-5, -2], [-3, -20], [4, -20], [5, -2], [13, -12], [20, -8], [7, 14]], 94, 102, 0.95));
    fill(g, '#c9b48a', 124, 82, 56, 44);
    disc(g, '#7a6340', 148, 104, 15, 8);
    poly(g, '#7a6340', [[160, 104], [173, 94], [173, 114]]);
    [140, 146, 152].forEach((x) => fill(g, '#c9b48a', x, 98, 2.4, 12));
    gems(36, 193, 1, '#ff9db5', '#e8708f');
    rockAt(96, 193, 28, '#7f8a99', '#a9b4c2');
    rockAt(154, 193, 24, YELLOW, '#ffe28f');
  })],
  formulas: [0, sized(210, 130, (g) => {
    blackboardOn(g, 210, 130);
    atomOn(g, '#ffffff', YELLOW, 40, 42, 29);
    flaskOn(g, 168, 46, 0.78, PINK);
    word(g, 'H2O', '#a5e8ff', 84, 20, 46, 22);
    poly(g, YELLOW, [[24, 114], [76, 114], [24, 82]]);
    poly(g, '#2f5d50', [[30, 108], [56, 108], [30, 92]]);
    [['A', 92], ['B', 122], ['C', 154]].forEach(([t, x], i) => word(g, t, ['#ffffff', PINK, LIME][i], x, 84, 14, 24));
    fill(g, '#ffffff', 110, 94, 9, 3.4);
    fill(g, '#ffffff', 112.8, 91, 3.4, 9);
    [91, 98].forEach((y) => fill(g, '#ffffff', 140, y, 10, 3.4));
    [84, 96, 108].forEach((y, i) => fill(g, '#a5e8ff', 180, y, 18 - i * 4, 3));
  })],
  labbench: [0, (g) => {
    fill(g, '#dbe9e8');
    fill(g, '#ffffff', 10, 14, 236, 200);
    fill(g, '#e6f3f1', 26, 30, 204, 168);
    fill(g, TEAL, 198, 84, 14, 56);
    fill(g, '#35404f', 0, 226, N, 30);
  }],
  labnotes: [0, sized(50, 34, (g) => {
    fill(g, '#ffffff', 0, 0, 50, 34);
    fill(g, YELLOW, 0, 0, 5, 34);
    [7, 13, 19, 25].forEach((y) => fill(g, '#9fb6dd', 9, y, 20, 2));
    flaskOn(g, 39, 20, 0.26, GREEN);
  })],
  antfarm: [0, sized(156, 105, (g) => {
    fill(g, '#bfe9f7', 0, 0, 156, 24);
    fill(g, '#a86f45', 0, 24, 156, 81);
    fill(g, '#7cc468', 0, 18, 156, 9);
    [[8, 20], [30, 14], [64, 20], [104, 16], [140, 20]].forEach(([x, h]) => leaf(g, '#5aae54', x, 24, h, 3, -1.57));
    appleOn(g, 122, 13, 7);
    const tunnels = [[[30, 20], [34, 44], [60, 52], [84, 42], [116, 50], [140, 40]], [[60, 52], [56, 78], [26, 86]], [[84, 42], [92, 72], [120, 84]], [[92, 72], [70, 92]]];
    tunnels.forEach((t) => line2(g, '#6b4326', 10, t));
    [[26, 86, 13], [120, 84, 14], [70, 92, 10], [140, 42, 10], [34, 44, 9]].forEach(([x, y, r]) => disc(g, '#6b4326', x, y, r, r * 0.72));
    [[118, 82], [124, 86], [115, 87]].forEach(([x, y]) => disc(g, '#fff6e0', x, y, 3, 2));
    const ant = (x, y, d) => (disc(g, INK, x, y, 4, 3), disc(g, INK, x + d * 5, y - 0.6, 2.4), disc(g, INK, x - d * 5.4, y, 3.6, 2.8), [-3, 0, 3].forEach((a) => line2(g, INK, 0.9, [[x + a, y], [x + a - 1.6, y + 5]])), line2(g, INK, 0.9, [[x + d * 6, y - 2], [x + d * 9, y - 5]]));
    [[50, 48, 1], [102, 45, 1], [56, 68, -1], [28, 85, -1], [104, 78, 1], [138, 41, 1], [74, 89, -1], [32, 32, 1], [94, 60, 1]].forEach(([x, y, d]) => ant(x, y, d));
  })],
  elements: [0, sized(260, 160, (g) => {
    fill(g, '#ffffff', 0, 0, 260, 160);
    fill(g, NAVY, 0, 0, 260, 22);
    word(g, 'WHAT IT IS MADE OF', '#ffffff', 40, 6, 180, 11);
    const names = 'HHELIBECNOFNENAMGALSISPCLARKCATIFECUZNAGAU';
    let at = 0;
    for (let j = 0; j < 5; j++) for (let k = 0; k < 9; k++) {
      if (j === 0 && k > 0 && k < 8) continue;
      if (j === 1 && k > 1 && k < 4) continue;
      const [x, y] = [k * 28 + 5, j * 26.5 + 26];
      fill(g, ['#ff9b8f', '#ffd27a', '#fff0a0', '#b6e59a', '#8fdcd0', '#9cc8f5', '#b9a6f0', '#ffb3d0', '#8fdcd0'][(k + (j > 2 ? 2 : 0)) % 9], x, y, 26, 24.5);
      word(g, names[at % names.length], INK, x + 9, y + 6, 8, 12.5);
      at += 1;
    }
    rocketOn(g, 146, 44, 0.24);
    flaskOn(g, 104, 44, 0.4, GREEN);
  })],
  rocketposter: [0, sized(150, 180, (g) => {
    fill(g, '#2b2f6b', 0, 0, 150, 180);
    [[20, 24, 7], [128, 40, 9], [30, 96, 6], [118, 118, 7], [60, 16, 5], [136, 88, 5]].forEach(([x, y, r]) => star(g, '#ffe27a', x, y, r));
    planetOn(g, 112, 72, 13, '#ff9d5c', '#ffc08a', '#ffe0a8');
    disc(g, '#dfe6f2', 75, 208, 88, 62);
    [[40, 162, 9], [96, 158, 7], [122, 170, 8]].forEach(([x, y, r]) => disc(g, '#b9c4d8', x, y, r, r * 0.5));
    rocketOn(g, 70, 74, 0.86);
  })],
  planetposter: [0, sized(190, 160, (g) => {
    fill(g, '#1f2658', 0, 0, 190, 160);
    disc(g, YELLOW, 0, 80, 40, 54);
    [[62, 80, 7, '#c9b8a8', '#e0d3c6'], [84, 58, 9, '#f0b060', '#ffd08a'], [102, 98, 10, '#4fa8e0', '#8fd45e'], [124, 62, 8, '#e0603e', '#f58a6a'], [150, 104, 19, '#e0a878', '#f5cfa0']].forEach(([x, y, r, c, d]) => planetOn(g, x, y, r, c, d));
    planetOn(g, 164, 46, 13, '#f0d58a', '#fff0b8', '#d9a566');
    [[30, 20], [76, 130], [112, 22], [58, 34], [182, 80], [116, 142], [40, 146]].forEach(([x, y]) => star(g, '#ffffff', x, y, 4.5));
  })],

  // ---- the library
  tallbooks: [0, bookcase(250, 200, 4, 21)],
  tallbooks2: [0, bookcase(270, 200, 4, 58)],
  shelfbooks: [0, bookcase(230, 136, 3, 33, '#8a5a38', '#5a3a26')],
  shelfbooks2: [0, bookcase(230, 136, 3, 64, '#8a5a38', '#5a3a26')],
  librarydesk: [0, sized(210, 92, (g) => {
    fill(g, '#a86f42', 0, 0, 210, 92);
    [8, 142].forEach((x) => (fill(g, '#c98f5a', x, 10, 60, 72), fill(g, '#b97c49', x + 8, 18, 44, 56)));
    fill(g, NAVY, 74, 10, 62, 72);
    word(g, 'BOOKS', '#ffffff', 82, 18, 46, 13);
    fill(g, INK, 82, 38, 46, 8);
    owlFace(g, 105, 64, 0.32);
    [30, 164].forEach((x) => star(g, YELLOW, x + 8, 46, 12));
  })],
  storyrug: [0, (g) => {
    fill(g, '#fff6e0');
    [[126, RED], [108, ORANGE], [90, YELLOW], [72, LIME], [54, '#3fb3e0'], [36, PURPLE]].forEach(([r, c]) => disc(g, c, 128, 128, r));
    [[20, 20], [236, 20], [20, 236], [236, 236]].forEach(([x, y]) => star(g, PURPLE, x, y, 17));
  }],
  treebench: [0, (g) => {
    fill(g, '#d9a566');
    disc(g, '#c48d4f', 128, 128, 126);
    for (let k = 0; k < 12; k++) poly(g, k % 2 ? '#dfb074' : '#cf9a58', [[128, 128], [128 + Math.cos(k * 0.5236) * 122, 128 + Math.sin(k * 0.5236) * 122], [128 + Math.cos((k + 1) * 0.5236) * 122, 128 + Math.sin((k + 1) * 0.5236) * 122]]);
  }],
  libwindow: [0, sized(230, 135, (g) => {
    fill(g, '#a5e0fa', 0, 0, 230, 135);
    cloud(g, 60, 28, 0.9);
    cloud(g, 176, 44, 0.7);
    disc(g, '#8fd07a', 60, 156, 110, 66);
    disc(g, '#76c066', 190, 160, 96, 58);
    [[36, 84, 22, '#4fa85a'], [120, 98, 15, '#5fb552'], [196, 80, 25, '#4fa85a']].forEach(([x, y, r, c]) => (fill(g, BROWN, x - 3, y, 6, 40), disc(g, c, x, y, r), disc(g, RED, x - r * 0.4, y - 2, 3), disc(g, RED, x + r * 0.4, y + 4, 3)));
    disc(g, '#c9764f', 84, 118, 7, 9);
    disc(g, '#c9764f', 88, 107, 5);
    disc(g, '#c9764f', 74, 114, 5, 10, 0.5);
  })],
  readposter: [0, sized(115, 170, (g) => {
    fill(g, '#3fae9a', 0, 0, 115, 170);
    disc(g, '#5cc7b5', 57, 74, 52);
    owlBody(g, 57, 46, 0.78, true);
    [[18, RED], [57, '#d13a31']].forEach(([x, c]) => fill(g, c, x, 92, 39, 34));
    fill(g, '#ffffff', 55, 90, 4, 38);
    sides.forEach((a) => disc(g, ORANGE, 57 + a * 37, 112, 6, 5));
    fill(g, CREAM, 0, 138, 115, 32);
    word(g, 'READ!', '#d13a31', 22, 145, 70, 18);
  })],
  libraryrules: [0, sized(220, 160, (g) => {
    fill(g, '#fff6e0', 0, 0, 220, 160);
    fill(g, PURPLE, 0, 0, 220, 36);
    word(g, 'SHHH...', '#ffffff', 62, 9, 96, 18);
    // A mouse asleep on a book
    [[40, 138, 140, RED], [48, 124, 124, BLUE], [44, 110, 132, YELLOW]].forEach(([x, y, w, c]) => (fill(g, c, x, y, w, 14), fill(g, '#fffdf3', x + 6, y + 3, w - 6, 8)));
    line2(g, '#e8a0a8', 4, [[74, 104], [54, 100], [48, 86], [36, 88]]);
    disc(g, '#a9b0bd', 100, 90, 32, 21);
    disc(g, '#a9b0bd', 138, 94, 19, 16);
    [[132, 74], [148, 77]].forEach(([x, y]) => (disc(g, '#a9b0bd', x, y, 10), disc(g, PINK, x, y, 6)));
    disc(g, PINK, 157, 97, 3.6);
    line2(g, INK, 2.4, [[139, 92], [143, 95], [148, 92]]);
    [[168, 76, 12], [184, 60, 15], [202, 44, 18]].forEach(([x, y, s]) => word(g, 'Z', PURPLE, x - s / 2, y - s / 2, s * 0.8, s));
  })],
  dragonposter: [0, sized(150, 170, (g) => {
    fill(g, '#ffb45e', 0, 0, 150, 170);
    sun(g, '#ffd98a', 112, 34, 17);
    disc(g, '#8fd45e', 75, 186, 110, 48);
    disc(g, GREEN, 66, 104, 34, 38);
    disc(g, '#c9f0b0', 66, 112, 22, 28);
    disc(g, GREEN, 66, 58, 27, 24);
    disc(g, '#5fc47f', 66, 72, 20, 13);
    sides.forEach((a) => (poly(g, YELLOW, [[66 + a * 10, 40], [66 + a * 22, 16], [66 + a * 23, 44]]), disc(g, '#26734a', 66 + a * 7, 70, 2.4), poly(g, ORANGE, [[66 + a * 30, 88], [66 + a * 58, 66], [66 + a * 50, 112]])));
    stare(g, 66, 54, 1, 11, 5);
    [[36, '#d13a31'], [66, RED]].forEach(([x, c]) => fill(g, c, x, 100, 30, 30));
    fill(g, '#ffffff', 64, 98, 4, 34);
    sides.forEach((a) => disc(g, GREEN, 66 + a * 30, 118, 7, 6));
    word(g, 'TALES', '#ffffff', 36, 143, 80, 18);
  })],

  // ---- the cafeteria
  foodcounter: [0, sized(240, 88, (g) => {
    fill(g, '#ffffff', 0, 0, 240, 88);
    for (let j = 0; j < 4; j++) for (let k = 0; k < 10; k++) fill(g, (j + k) % 2 ? TEAL : '#7fd3ca', k * 24 + 1, j * 22 + 1, 22, 20);
    fill(g, YELLOW, 24, 14, 192, 60);
    fill(g, '#fff6dc', 29, 19, 182, 50);
    ['apple', 'pizza', 'carrot', 'milk', 'banana'].forEach((k, i) => food[k](g, 50 + i * 35, 44, 0.62));
  })],
  lunchmenu: [0, sized(210, 95, (g) => {
    fill(g, '#26313f', 0, 0, 210, 95);
    word(g, 'LUNCH', YELLOW, 66, 8, 78, 17);
    [['pizza', 40], ['soup', 106], ['taco', 170]].forEach(([k, x]) => food[k](g, x, 58, 0.95));
  })],
  lunchmenu2: [0, sized(210, 95, (g) => {
    fill(g, '#26313f', 0, 0, 210, 95);
    word(g, 'SNACKS', YELLOW, 60, 8, 90, 17);
    [['apple', 36], ['banana', 86], ['carrot', 130], ['cheese', 176]].forEach(([k, x]) => food[k](g, x, 58, 0.9));
  })],
  lunchtable: [0, (g) => {
    fill(g, '#ffffff');
    [0, 1, 2, 3].forEach((k) => fill(g, k % 2 ? '#ffd45e' : '#ff8f7f', k * 64, 0, 64, 200));
    [0, 1, 2, 3].forEach((k) => disc(g, k % 2 ? '#ffd45e' : '#ff8f7f', k * 64 + 32, 200, 32, 30));
    [0, 1, 2, 3].forEach((k) => star(g, '#ffffff', k * 64 + 32, 104, 20));
  }],
  drinkmachine: [0, sized(94, 190, (g) => {
    fill(g, RED, 0, 0, 94, 190);
    fill(g, '#ffffff', 6, 6, 82, 74);
    food.milk(g, 47, 42, 1.05);
    fill(g, '#24324f', 6, 86, 62, 60);
    for (let j = 0; j < 2; j++) for (let k = 0; k < 4; k++) (fill(g, [ORANGE, LIME, '#8fd3f0', PINK, YELLOW][(k * 2 + j) % 5], 11 + k * 14, 92 + j * 28, 10, 22), fill(g, '#ffffff', 11 + k * 14, 99 + j * 28, 10, 5));
    fill(g, '#dfe7ec', 73, 90, 15, 40);
    [96, 106, 116].forEach((y) => fill(g, INK, 76, y, 9, 5));
    fill(g, '#24324f', 14, 156, 54, 22);
  })],
  traystation: [0, sized(150, 110, (g) => {
    fill(g, GREEN, 0, 0, 150, 110);
    [[8, '#ffffff'], [78, '#ffffff']].forEach(([x]) => (fill(g, '#2c8a50', x, 10, 64, 90), fill(g, INK, x + 8, 20, 48, 18)));
    appleOn(g, 40, 70, 15);
    [0, 1, 2].forEach((k) => fill(g, [YELLOW, '#ffffff', '#8fd3f0'][k], 88, 54 + k * 14, 44, 9));
  })],
  foodmural: [0, sized(300, 170, (g) => {
    fill(g, '#a5e0fa', 0, 0, 300, 170);
    disc(g, '#8fd45e', 150, 200, 210, 72);
    sun(g, YELLOW, 262, 30, 15);
    // Lunch, out for a walk
    [['carrot', 40, 76, 1.45, ORANGE], ['cheese', 104, 84, 1.25, YELLOW], ['apple', 164, 80, 1.35, RED], ['milk', 222, 82, 1.35, BLUE], ['pizza', 272, 88, 1.0, RED]].forEach(([k, x, y, s], i) => {
      [-7, 7].forEach((d) => (line2(g, INK, 4, [[x + d, y + 30 * s * 0.8], [x + d + (i % 2 ? 4 : -4), y + 34 * s * 0.8 + 16]]), disc(g, INK, x + d + (i % 2 ? 7 : -1), y + 36 * s * 0.8 + 16, 6, 4)));
      line2(g, INK, 3.4, [[x - 16 * s, y + 4], [x - 27 * s, y - 8]]);
      line2(g, INK, 3.4, [[x + 16 * s, y + 4], [x + 27 * s, y + 13]]);
      food[k](g, x, y, s);
      stare(g, x, y - 2, 0.8, 7, 4);
      smile(g, INK, x, y + 7, 6);
    });
    word(g, 'YUM!', '#ffffff', 120, 12, 60, 22);
  })],
  appleposter: [0, sized(200, 160, (g) => {
    fill(g, '#cdeea8', 0, 0, 200, 160);
    [[36, 36], [164, 36], [36, 124], [164, 124]].forEach(([x, y]) => disc(g, '#b9e08a', x, y, 28));
    appleOn(g, 100, 88, 52);
    stare(g, 100, 80, 1.9, 9, 6);
    smile(g, '#8c2430', 100, 100, 20);
  })],
  milkposter: [0, sized(160, 160, (g) => {
    fill(g, '#ffb0c8', 0, 0, 160, 160);
    [[20, 24], [140, 28], [18, 100], [144, 96]].forEach(([x, y]) => star(g, '#ffd6e3', x, y, 15));
    cowFace(g, 80, 72, 1.35);
    disc(g, '#ffffff', 80, 90, 18, 6);
    fill(g, BLUE, 0, 128, 160, 32);
    word(g, 'MILK', '#ffffff', 48, 135, 64, 18);
  })],
  kidart3: [0, sized(220, 150, (g) => {
    fill(g, '#ffffff', 0, 0, 220, 150);
    fill(g, '#a5e0fa', 6, 6, 208, 138);
    fill(g, '#8fd45e', 6, 104, 208, 40);
    fill(g, YELLOW, 52, 62, 118, 46);
    fill(g, '#ffffff', 58, 68, 106, 18);
    [68, 90, 112, 134].forEach((x, i) => kid(g, x + 8, 78, 0.34, i, null));
    [80, 142].forEach((x) => (disc(g, INK, x, 110, 13), disc(g, '#ffffff', x, 110, 5)));
    sun(g, ORANGE, 188, 32, 12);
    stick(g, 28, 134, 1.0, PINK);
    stick(g, 196, 134, 1.0, BLUE, SKINS[1]);
    cloud(g, 50, 30, 0.6);
  })],
  birthdays: [0, sized(150, 150, (g) => {
    fill(g, '#fff0a0', 0, 0, 150, 150);
    [[24, 34, RED], [48, 22, BLUE], [102, 22, GREEN], [126, 34, PURPLE]].forEach(([x, y, c]) => (line2(g, '#8b93a3', 1.8, [[x, y], [75, 82]]), disc(g, c, x, y, 13, 16)));
    fill(g, '#ff9db5', 38, 78, 74, 34);
    [44, 56, 68, 80, 92, 104].forEach((x) => disc(g, '#ffffff', x + 1, 80, 7, 9));
    [56, 75, 94].forEach((x, i) => (fill(g, [BLUE, GREEN, RED][i], x - 2.4, 54, 5, 20), disc(g, ORANGE, x, 50, 4, 6)));
    word(g, 'HAPPY DAY', PURPLE, 20, 122, 110, 16);
  })],

  // ---- the gym
  courtcircle: [0, (g) => {
    fill(g, '#e9bb77');
    disc(g, '#ffffff', 128, 128, 124);
    disc(g, BLUE, 128, 128, 114);
    disc(g, '#ffffff', 128, 128, 82);
    disc(g, YELLOW, 128, 128, 74);
    owlFace(g, 128, 136, 1.15);
  }],
  courtkey: [0, sized(220, 290, (g) => {
    fill(g, '#e9bb77', 0, 0, 220, 290);
    disc(g, '#ffffff', 110, 92, 72);
    disc(g, '#e9bb77', 110, 92, 65);
    fill(g, '#ffffff', 31, 90, 158, 200);
    fill(g, RED, 38, 97, 144, 193);
    star(g, '#ffffff', 110, 190, 34);
  })],
  benchboards: [0, (g) => {
    fill(g, '#c48d4f');
    [0, 86, 172].forEach((y) => fill(g, '#dcae72', 0, y + 4, N, 76));
    [40, 216].forEach((x) => [40, 126, 212].forEach((y) => disc(g, '#8a5a38', x, y, 8)));
  }],
  climbwall: [0, sized(350, 290, (g) => {
    fill(g, '#cfe0ee', 0, 0, 350, 290);
    poly(g, '#a5bfd9', [[0, 290], [0, 170], [70, 70], [130, 150], [200, 40], [280, 160], [350, 90], [350, 290]]);
    poly(g, '#ffffff', [[172, 86], [200, 40], [230, 84], [212, 78], [200, 92], [188, 78]]);
    poly(g, '#ffffff', [[46, 104], [70, 70], [96, 105], [80, 98], [70, 110], [58, 98]]);
    const r = dice(52);
    for (let j = 0; j < 7; j++) for (let k = 0; k < 9; k++) {
      const [x, y, c] = [22 + k * 38 + (j % 2) * 16 - 6 + r() * 12, 26 + j * 39 + r() * 12, RAINBOW[Math.floor(r() * 8)]];
      const q = 7.5 + r() * 5;
      disc(g, '#8da3ba', x + 2, y + 3, q, q * 0.8);
      if ((j + k) % 3 === 0) star(g, c, x, y, q * 1.4);
      else disc(g, c, x, y, q, q * (0.7 + r() * 0.3), r() * 3);
      disc(g, '#ffffff', x, y, 2);
    }
  })],
  gymmat: [0, (g) => {
    fill(g, NAVY);
    fill(g, BLUE, 8, 8, 240, 240);
    fill(g, '#4a8ae0', 24, 24, 208, 208);
  }],
  matstack: [0, (g) => {
    [BLUE, RED, YELLOW, GREEN].forEach((c, i) => (fill(g, INK, 0, i * 64, N, 5), fill(g, c, 0, i * 64 + 5, N, 59), fill(g, '#ffffff', 112, i * 64 + 26, 32, 14)));
  }],
  gymscore: [0, sized(190, 62, (g) => {
    fill(g, '#1d2433', 0, 0, 190, 62);
    word(g, 'HOME', '#ffffff', 16, 7, 46, 11);
    word(g, 'GUEST', '#ffffff', 124, 7, 52, 11);
    word(g, '24', '#ffcf3c', 20, 25, 38, 28);
    word(g, '18', '#ffcf3c', 132, 25, 34, 28);
    owlFace(g, 95, 34, 0.45);
  })],
  sportposter: [0, sized(150, 170, (g) => {
    fill(g, '#ffd45e', 0, 0, 150, 170);
    for (let k = 0; k < 12; k += 2) poly(g, '#ffe08a', [[75, 80], [75 + Math.cos(k * 0.5236) * 200, 80 + Math.sin(k * 0.5236) * 200], [75 + Math.cos((k + 1) * 0.5236) * 200, 80 + Math.sin((k + 1) * 0.5236) * 200]]);
    line2(g, SKINS[1], 9, [[84, 78], [106, 46]]);
    line2(g, SKINS[1], 9, [[58, 80], [38, 96]]);
    line2(g, NAVY, 13, [[64, 112], [48, 134]]);
    line2(g, NAVY, 13, [[80, 112], [100, 124]]);
    disc(g, INK, 44, 140, 11, 6);
    disc(g, INK, 106, 128, 11, 6, 0.4);
    fill(g, BLUE, 53, 68, 38, 44);
    word(g, '7', '#ffffff', 65, 78, 14, 22);
    kid(g, 72, 48, 0.78, 1, null);
    disc(g, ORANGE, 114, 32, 17);
    line2(g, INK, 2.4, [[97, 32], [131, 32]]);
    line2(g, INK, 2.4, [[114, 15], [114, 49]]);
    fill(g, BLUE, 0, 146, 150, 24);
    word(g, 'JUMP!', '#ffffff', 42, 151, 66, 14);
  })],
  yogaposter: [0, sized(150, 170, (g) => {
    fill(g, '#c9f0e4', 0, 0, 150, 170);
    disc(g, '#ffd98a', 75, 72, 54);
    line2(g, SKINS[0], 9, [[56, 78], [34, 62], [68, 20]]);
    line2(g, SKINS[0], 9, [[94, 78], [116, 62], [82, 20]]);
    line2(g, PURPLE, 13, [[75, 108], [75, 144]]);
    line2(g, PURPLE, 13, [[78, 108], [102, 122], [80, 130]]);
    fill(g, PINK, 57, 70, 36, 42);
    kid(g, 75, 50, 0.76, 3, null);
    fill(g, TEAL, 0, 142, 150, 28);
    word(g, 'BALANCE', '#ffffff', 26, 149, 98, 14);
  })],
  teamphoto: [0, sized(160, 160, (g) => {
    fill(g, '#a5e0fa', 0, 0, 160, 160);
    fill(g, '#8fd45e', 0, 104, 160, 56);
    [32, 64, 96, 128].forEach((x, i) => kid(g, x, 52, 0.6, i, BLUE));
    [24, 56, 104, 136].forEach((x, i) => kid(g, x, 100, 0.64, i + 5, RED));
    owlBody(g, 80, 88, 0.5);
    fill(g, NAVY, 0, 142, 160, 18);
    word(g, 'OUR TEAM', '#ffffff', 46, 146, 68, 9);
  })],

  // ---- the principal's office
  principaldesk: [0, sized(150, 74, (g) => {
    fill(g, '#6b3f28', 0, 0, 150, 74);
    [6, 104].forEach((x) => (fill(g, '#86512f', x, 8, 40, 58), fill(g, '#784628', x + 7, 15, 26, 44)));
    fill(g, '#86512f', 52, 8, 46, 58);
    fill(g, BRASS, 54, 24, 42, 20);
    word(g, 'BOSS', '#6b3f28', 58, 29, 34, 10);
  })],
  lawbooks: [0, bookcase(150, 200, 4, 91, '#8a5232', '#4a2a1a')],
  couchbuttons: [0, (g) => {
    fill(g, '#c9504a');
    line2(g, '#a83a35', 8, [[0, 0], [128, 128], [256, 0]]);
    line2(g, '#a83a35', 8, [[0, 256], [128, 128], [256, 256]]);
    disc(g, '#8f2f2b', 128, 128, 20);
  }],
  principal: [0, sized(120, 135, (g) => {
    fill(g, '#7a2f4a', 0, 0, 120, 135);
    disc(g, '#9a4562', 60, 62, 52);
    disc(g, NAVY, 60, 134, 48, 42);
    poly(g, '#ffffff', [[44, 96], [76, 96], [60, 122]]);
    poly(g, RED, [[55, 98], [65, 98], [69, 122], [60, 132], [51, 122]]);
    owlFace(g, 60, 62, 0.96);
    sides.forEach((a) => circle(g, INK, 4, 60 + a * 17, 59, 18));
    fill(g, INK, 57, 56, 6, 4);
  })],
  diploma1: [0, sized(120, 95, (g) => {
    fill(g, '#fffaf0', 0, 0, 120, 95);
    [[4, 4, 112, 4], [4, 87, 112, 4], [4, 4, 4, 87], [112, 4, 4, 87]].forEach(([x, y, w, h]) => fill(g, BRASS, x, y, w, h));
    word(g, 'WELL DONE', NAVY, 22, 16, 76, 12);
    [38, 48, 58].forEach((y, i) => fill(g, '#a9b0bd', 24 + i * 4, y, 72 - i * 8, 3.4));
    sides.forEach((a) => poly(g, RED, [[60, 70], [60 + a * 14, 88], [60 + a * 3, 84]]));
    star(g, YELLOW, 60, 72, 13);
  })],
  officewindow: [0, sized(190, 140, (g) => {
    fill(g, '#ffe0b0', 0, 0, 190, 140);
    sun(g, '#ffb03c', 130, 52, 17);
    disc(g, '#8fd07a', 50, 160, 100, 62);
    disc(g, '#76c066', 160, 164, 84, 56);
    [[34, 86, 20], [92, 100, 13]].forEach(([x, y, r]) => (fill(g, BROWN, x - 3, y, 6, 36), disc(g, '#4fa85a', x, y, r)));
    fill(g, YELLOW, 104, 104, 62, 22);
    fill(g, '#bfe9ff', 110, 108, 50, 8);
    [116, 152].forEach((x) => disc(g, INK, x, 127, 6));
    [62, 124].forEach((x) => fill(g, '#fffaf0', x, 0, 5, 140));
  })],
  gradwall: [0, sized(220, 140, (g) => {
    fill(g, '#26406f', 0, 0, 220, 140);
    [[8, 14, 0], [78, 14, 1], [148, 14, 2], [8, 78, 3], [78, 78, 4], [148, 78, 5]].forEach(([x, y, k]) => {
      fill(g, BRASS, x, y, 64, 54);
      fill(g, ['#cdeefb', '#ffe0ea', '#fff0b8', '#dff5cf', '#e6dcfa', '#ffe0c4'][k], x + 4, y + 4, 56, 46);
      kid(g, x + 32, y + 28, 0.62, k, null);
      fill(g, INK, x + 18, y + 11, 28, 6);
      poly(g, INK, [[x + 8, y + 11], [x + 32, y + 4], [x + 56, y + 11], [x + 32, y + 18]]);
      fill(g, YELLOW, x + 51, y + 11, 2.4, 14);
    });
  })],
  owlrug: [0, sized(110, 180, (g) => {
    fill(g, NAVY, 0, 0, 110, 180);
    [[8, 8, 94, 5], [8, 167, 94, 5], [8, 8, 5, 164], [97, 8, 5, 164]].forEach(([x, y, w, h]) => fill(g, YELLOW, x, y, w, h));
    owlBody(g, 55, 64, 0.68, true);
    [[24, 28], [86, 28], [24, 154], [86, 154]].forEach(([x, y]) => star(g, YELLOW, x, y, 8));
  })],

  // ---- the playground
  towerside: [0, sized(75, 96, (g) => {
    fill(g, '#4a8ae0', 0, 0, 75, 96);
    fill(g, '#ffffff', 0, 0, 75, 5);
    fill(g, '#ffffff', 0, 91, 75, 5);
    disc(g, YELLOW, 37, 34, 21);
    disc(g, '#24324f', 37, 34, 15);
    [[14, 68, RED], [38, 74, LIME], [60, 66, ORANGE], [12, 16, LIME], [63, 14, RED]].forEach(([x, y, c]) => (disc(g, c, x, y, 7, 5.4), disc(g, '#ffffff', x, y, 1.6)));
  })],
  spinnerdisc: [0, (g) => {
    fill(g, NAVY);
    RAINBOW.forEach((c, k) => poly(g, c, [[128, 128], ...[0, 0.5, 1].map((t) => [128 + Math.cos((k + t) * 0.7854) * 128, 128 + Math.sin((k + t) * 0.7854) * 128])]));
    disc(g, '#ffffff', 128, 128, 40);
    disc(g, NAVY, 128, 128, 32);
  }],
  busside: [0, sized(460, 172, (g) => {
    fill(g, '#ffc21f', 0, 0, 460, 172);
    fill(g, '#ffd65c', 0, 0, 460, 12);
    for (let k = 0; k < 6; k++) {
      const x = 74 + k * 62;
      fill(g, INK, x, 20, 54, 50);
      fill(g, '#bfe9f7', x + 4, 24, 46, 42);
      if (k !== 3) {
        g.save();
        g.beginPath();
        g.rect(x + 4, 24, 46, 42);
        g.clip();
        kid(g, x + 27, 48, 0.68, k);
        g.restore();
      }
    }
    fill(g, INK, 12, 20, 50, 128);
    fill(g, '#bfe9f7', 17, 25, 18, 100);
    fill(g, '#bfe9f7', 39, 25, 18, 100);
    [82, 128].forEach((y) => fill(g, INK, 66, y, 394, 6));
    word(g, 'SCHOOL BUS', INK, 158, 96, 190, 25);
    fill(g, INK, 0, 160, 460, 12);
    [85, 380].forEach((x) => disc(g, INK, x, 166, 40));
    fill(g, RED, 440, 104, 14, 16);
  })],
  busback: [0, sized(132, 172, (g) => {
    fill(g, '#ffc21f', 0, 0, 132, 172);
    fill(g, INK, 38, 20, 56, 132);
    fill(g, '#ffd65c', 43, 25, 46, 122);
    fill(g, '#bfe9f7', 49, 32, 34, 46);
    kid(g, 66, 58, 0.62, 2);
    fill(g, '#ffd65c', 43, 78, 46, 69);
    [[6, 24], [98, 24]].forEach(([x, y]) => (fill(g, INK, x, y, 28, 46), fill(g, '#bfe9f7', x + 4, y + 4, 20, 38)));
    [20, 112].forEach((x) => (disc(g, RED, x, 104, 9), disc(g, ORANGE, x, 126, 8)));
    fill(g, INK, 0, 156, 132, 16);
  })],
  busfront: [0, sized(132, 172, (g) => {
    fill(g, '#ffc21f', 0, 0, 132, 172);
    fill(g, INK, 10, 20, 112, 62);
    fill(g, '#bfe9f7', 15, 25, 48, 52);
    fill(g, '#bfe9f7', 69, 25, 48, 52);
    owlFace(g, 93, 58, 0.5);
    fill(g, INK, 26, 100, 80, 34);
    [106, 114, 122].forEach((y) => fill(g, '#ffd65c', 30, y, 72, 4));
    [16, 116].forEach((x) => (disc(g, '#ffffff', x, 116, 11), disc(g, '#fff0a0', x, 116, 8)));
    fill(g, INK, 0, 150, 132, 22);
    fill(g, '#ffffff', 48, 153, 36, 12);
    word(g, 'OWL', RED, 55, 155, 22, 8);
  })],
  denside: [0, (g) => {
    fill(g, '#7fd0e8');
    [0, 52, 104, 156, 208].forEach((y) => fill(g, '#5fb8d6', 0, y, N, 5));
    fill(g, '#ffffff', 74, 62, 108, 104);
    fill(g, '#fff0a0', 86, 74, 84, 80);
    fill(g, '#ffffff', 122, 74, 12, 80);
    fill(g, '#ffffff', 86, 108, 84, 12);
  }],
  denfront: [0, sized(150, 128, (g) => {
    fill(g, '#7fd0e8', 0, 0, 150, 128);
    [0, 26, 52, 78, 104].forEach((y) => fill(g, '#5fb8d6', 0, y, 150, 2.6));
    fill(g, '#ffffff', 14, 22, 52, 106);
    fill(g, RED, 19, 27, 42, 101);
    disc(g, '#ff8a80', 40, 50, 13);
    disc(g, YELLOW, 53, 82, 4);
    fill(g, '#ffffff', 84, 30, 52, 46);
    fill(g, '#fff0a0', 89, 35, 42, 36);
    fill(g, '#ffffff', 107, 35, 6, 36);
    fill(g, '#ffffff', 89, 50, 42, 6);
    fill(g, BROWN, 80, 92, 60, 12);
    [90, 104, 118, 132].forEach((x, i) => flowerOn(g, [RED, YELLOW, PINK, ORANGE][i], x, 94, 0.8));
  })],
  rainbowslats: [0, (g) => RAINBOW.forEach((c, i) => (fill(g, '#ffffff', i * 32, 0, 32, N), fill(g, c, i * 32 + 2, 0, 28, N)))],
  buddybench: [0, sized(190, 56, (g) => {
    fill(g, '#ffffff', 0, 0, 190, 56);
    fill(g, YELLOW, 4, 4, 182, 48);
    word(g, 'BE A FRIEND', NAVY, 40, 19, 110, 18);
    [22, 168].forEach((x) => (sides.forEach((a) => disc(g, RED, x + a * 6, 24, 8)), poly(g, RED, [[x - 13, 28], [x + 13, 28], [x, 44]])));
  })],
  librarywindow: [0, sized(190, 200, (g) => {
    fill(g, '#ffffff', 0, 0, 190, 200);
    fill(g, '#ffe6a8', 10, 10, 170, 180);
    [44, 84].forEach((y, j) => (fill(g, '#8a5a38', 10, y, 170, 5), booksOn(g, dice(70 + j), 14, 176, y, 30, 9)));
    [54, 136].forEach((x, i) => {
      kid(g, x, 124, 0.9, i * 2 + 1);
      fill(g, i ? BLUE : RED, x - 26, 146, 52, 36);
      fill(g, '#ffffff', x - 2, 146, 4, 36);
    });
    [91, 10].forEach((v, i) => fill(g, '#ffffff', i ? 10 : v, i ? 96 : 10, i ? 170 : 8, i ? 8 : 180));
  })],
  growchart: [0, sized(120, 150, (g) => {
    fill(g, '#a5e0fa', 0, 0, 120, 150);
    disc(g, '#8fd45e', 60, 160, 90, 30);
    fill(g, YELLOW, 28, 34, 22, 104);
    disc(g, YELLOW, 46, 28, 19, 14);
    disc(g, '#fff0b8', 60, 31, 9, 8);
    [30, 40].forEach((x) => (fill(g, BROWN, x, 6, 4, 12), disc(g, BROWN, x + 2, 6, 4)));
    disc(g, INK, 46, 25, 2.6);
    [[34, 56], [44, 74], [34, 92], [44, 112]].forEach(([x, y]) => disc(g, '#d98a35', x, y, 6));
    fill(g, '#ffffff', 74, 10, 30, 134);
    [0, 1, 2, 3, 4, 5, 6, 7, 8].forEach((k) => fill(g, k % 2 ? '#8b93a3' : RED, 74, 16 + k * 15, k % 2 ? 11 : 18, 3.4));
    [['3', 26], ['2', 71], ['1', 116]].forEach(([t, y]) => word(g, t, NAVY, 95, y, 7, 12));
  })],
  foursquare: [0, (g) => {
    fill(g, '#ffffff');
    [[RED, 0, 0, '1'], [BLUE, 1, 0, '2'], [YELLOW, 0, 1, '3'], [GREEN, 1, 1, '4']].forEach(([c, x, y, t]) => (fill(g, c, 8 + x * 124, 8 + y * 124, 116, 116), word(g, t, '#ffffff', 48 + x * 124, 38 + y * 124, 36, 56)));
  }],
  hopscotch: [0, sized(190, 72, (g) => {
    fill(g, '#5b6b7f', 0, 0, 190, 72);
    [[4, 22, '1'], [34, 22, '2'], [64, 6, '3'], [64, 38, '4'], [94, 22, '5'], [124, 6, '6'], [124, 38, '7'], [154, 22, '8']].forEach(([x, y, t], i) => (fill(g, '#ffffff', x, y, 29, 29), fill(g, RAINBOW[i], x + 2, y + 2, 25, 25), word(g, t, '#ffffff', x + 9.5, y + 7, 10, 15)));
  })],
  chalkart: [0, sized(220, 150, (g) => {
    fill(g, '#5b6b7f', 0, 0, 220, 150);
    ['#ffb3b8', '#ffe28f', '#b6f0c0', '#a5dcff'].forEach((c, i) => circle(g, c, 8, 62, 92, 50 - i * 9, Math.PI, 0));
    sun(g, '#ffe28f', 176, 38, 15);
    [[134, 126, '#ffb3d0'], [156, 132, '#ffffff'], [200, 126, '#ffe28f']].forEach(([x, y, c]) => flowerOn(g, c, x, y, 1.3));
    [[24, 120], [62, 124], [100, 120]].forEach(([x, y], i) => (sides.forEach((a) => disc(g, ['#ff9db5', '#a5dcff', '#ffe28f'][i], x + a * 6, y - 4, 8)), poly(g, ['#ff9db5', '#a5dcff', '#ffe28f'][i], [[x - 13, y], [x + 13, y], [x, y + 16]])));
    word(g, 'HI!', '#ffffff', 122, 50, 34, 22);
  })],
  owlbanner: [0, sized(105, 200, (g) => {
    fill(g, NAVY, 0, 0, 105, 200);
    fill(g, YELLOW, 0, 0, 105, 12);
    fill(g, YELLOW, 6, 12, 5, 188);
    fill(g, YELLOW, 94, 12, 5, 188);
    owlFace(g, 52, 74, 0.86, true);
    star(g, YELLOW, 52, 134, 20);
    word(g, 'OWLS', '#ffffff', 22, 166, 61, 18);
  })],
  towerclock: [0, sized(220, 190, (g) => {
    fill(g, '#fffaf0', 0, 0, 220, 190);
    disc(g, NAVY, 110, 95, 78);
    disc(g, '#ffffff', 110, 95, 68);
    for (let k = 0; k < 12; k++) disc(g, NAVY, 110 + Math.sin(k * 0.5236) * 57, 95 - Math.cos(k * 0.5236) * 57, k % 3 ? 3.4 : 6);
    line2(g, NAVY, 8, [[110, 95], [88, 74]]);
    line2(g, NAVY, 6, [[110, 95], [110, 50]]);
    disc(g, RED, 110, 95, 7);
  })],
  schoolflag: [0, sized(110, 66, (g) => {
    fill(g, BLUE, 0, 0, 110, 66);
    fill(g, YELLOW, 0, 0, 110, 9);
    fill(g, YELLOW, 0, 57, 110, 9);
    owlFace(g, 55, 36, 0.46);
  })],
  schoolsign: [0, sized(560, 105, (g) => {
    fill(g, NAVY, 0, 0, 560, 105);
    [0, 95].forEach((y) => fill(g, YELLOW, 0, y, 560, 10));
    word(g, 'OWL HILL SCHOOL', '#ffffff', 86, 30, 388, 46);
    [42, 518].forEach((x) => owlFace(g, x, 56, 0.72, true));
  })],
  // The houses across the street. Their own color shines through
  homefront: [0, sized(540, 420, (g) => {
    fill(g, '#ffffff', 0, 0, 540, 420);
    for (let y = 20; y < 420; y += 40) fill(g, '#ececec', 0, y, 540, 6);
    [[70, 70], [230, 70], [390, 70], [70, 230], [390, 230]].forEach(([x, y]) => (fill(g, '#ffffff', x - 8, y - 8, 96, 106), fill(g, '#7f97b5', x, y, 80, 90), fill(g, '#ffffff', x + 36, y, 8, 90), fill(g, '#ffffff', x, y + 41, 80, 8)));
    fill(g, '#ffffff', 222, 232, 96, 188);
    fill(g, '#a8584a', 230, 240, 80, 180);
    disc(g, '#ffe28f', 296, 336, 7);
  })],
});
