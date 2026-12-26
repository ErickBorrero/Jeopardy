// The subway: a street corner in the big city, a station called Pickle Street, a new and an old train car to walk through, and
// the secret disco of the rats who live down there. Floor plan (28 x 20 meters):
//
//   control room | workshop | lost and found | rats' disco
//   tunnel  | new train car | old train car
//   passage | platform
//   street corner | ticket hall | café
import { building } from './building.js';
import { outdoors } from './outdoors.js';
import { N, across, addPatterns, bricks, checks, dice, disc, fill, poly, shelves, sized, smile, star, stare, sun, word, wrap } from './textures.js';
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
const RED = '#e0433a';
const BLUE = '#2f6fd0';
const NAVY = '#22335f';
const YELLOW = '#ffc62e';
const ORANGE = '#ff8a35';
const GREEN = '#2fa35f';
const PINE = '#1f6b4a';
const LIME = '#9ad84e';
const TEAL = '#1fa3a0';
const PURPLE = '#7a4fc9';
const PINK = '#ff7fb0';
const CREAM = '#fff4dc';
const BRASS = '#e3ae34';
const STEEL = '#c6ced8';
const GRAY = '#7e8898';
const INK = '#26262f';
const BROWN = '#8a5532';
const WOOD = { tex: 'wood', color: '#c98a4e' };
const DARK = { tex: 'wood', color: '#7a4a2e' };

const ROOMS = [
  { id: 'control', name: 'Control room', x0: 0, x1: 6.5, z0: 0, z1: 6, wall: paper('circuitwall'), floor: paper('controlfloor'), ceiling: '#31426e', trim: '#57c3e8' },
  { id: 'workshop', name: 'Workshop', x0: 6.5, x1: 14, z0: 0, z1: 6, wall: paper('gearwall'), floor: paper('oilyfloor'), ceiling: '#e8ecf0', trim: YELLOW },
  { id: 'lost', name: 'Lost and found', x0: 14, x1: 20.5, z0: 0, z1: 6, wall: paper('sockwall'), floor: paper('questionfloor'), ceiling: '#fff3e0', trim: '#ffffff' },
  { id: 'disco', name: 'Rats’ disco', x0: 20.5, x1: 28, z0: 0, z1: 6, wall: paper('discowall'), floor: paper('discofloor'), ceiling: '#2a1d4a', trim: PINK },
  { id: 'tunnel', name: 'Tunnel', x0: 0, x1: 8.5, z0: 6, z1: 10, wall: paper('tunnelwall'), floor: paper('gravel'), ceiling: '#333c55', trim: '#56627f' },
  { id: 'newcar', name: 'New train car', x0: 8.5, x1: 18, z0: 6, z1: 10, wall: paper('newcarwall'), floor: paper('confettifloor'), ceiling: '#f7fbff', trim: RED },
  { id: 'oldcar', name: 'Old train car', x0: 18, x1: 28, z0: 6, z1: 10, wall: paper('oldcarwall'), floor: paper('oldcarpet'), ceiling: '#fdf0d2', trim: BRASS },
  { id: 'passage', name: 'Passage', x0: 0, x1: 6, z0: 10, z1: 14.5, wall: paper('mosaicwaves'), floor: paper('wayfloor'), ceiling: '#f3f7f7', trim: PINE },
  { id: 'platform', name: 'Platform', x0: 6, x1: 28, z0: 10, z1: 14.5, wall: paper('stationtiles'), floor: paper('platformfloor'), ceiling: '#e9eef2', trim: PINE },
  { id: 'street', name: 'Street corner', x0: 0, x1: 9.5, z0: 14.5, z1: 20, open: true, wall: paper('cityhouses'), floor: paper('sidewalk') },
  { id: 'hall', name: 'Ticket hall', x0: 9.5, x1: 19.5, z0: 14.5, z1: 20, busy: true, wall: paper('halltiles'), front: paper('stationstone'), floor: paper('hallstars'), ceiling: '#fbf6ea', trim: PINE },
  { id: 'cafe', name: 'Café', x0: 19.5, x1: 28, z0: 14.5, z1: 20, wall: paper('cafewall'), floor: paper('cafefloor'), ceiling: '#fff6ea', trim: '#ffffff' },
];
// from: what a train looks like when you're not in it
const LINKS = [
  ['control', 'workshop', [[1.6, 3.0]]],
  ['workshop', 'lost', [[3.4, 4.8]]],
  ['lost', 'disco', [[1.4, 2.8, 1.75]]],
  ['control', 'tunnel', [[2.4, 3.8]]],
  ['workshop', 'tunnel', [[6.9, 8.1]]],
  ['lost', 'newcar', [[14.5, 15.9]]],
  ['disco', 'oldcar', [[24.1, 25.5]]],
  ['tunnel', 'newcar', [[7.3, 8.7]], { from: { tunnel: paper('trainnose') } }],
  ['newcar', 'oldcar', [[7.3, 8.7]]],
  ['passage', 'tunnel', [[3.6, 5.0]]],
  ['passage', 'platform', [[11.5, 13.1, 2.4]]],
  ['platform', 'newcar', [[9.7, 11.1], [12.9, 14.3]], { from: { platform: paper('newtrain') } }],
  ['platform', 'oldcar', [[19.3, 20.7], [25.7, 27.1]], { from: { platform: paper('oldtrain') } }],
  ['passage', 'street', [[1.4, 2.8]]],
  ['platform', 'hall', [[11.6, 13.0, 2.4], [15.4, 16.8, 2.4]]],
  ['platform', 'cafe', [[23.4, 24.8]]],
  ['street', 'hall', [[16.4, 18.2, 2.4]]],
  ['hall', 'cafe', [[15.8, 17.2]]],
];

// ---------------------------------------------------------------- what's loose

const eyes = (f, y, z, apart, r = 0.022) => sides.forEach((a) => f.ball(a * apart, y, z, r, INK, unseen));

const trainSeat = (color, light) => (f) => {
  f.box(0, 0, 0, 0.34, 0.34, 0.34, GRAY);
  f.box(0, 0.34, 0.02, 0.54, 0.1, 0.5, color);
  f.box(0, 0.44, -0.19, 0.54, 0.46, 0.1, color);
  f.box(0, 0.44, 0.05, 0.4, 0.012, 0.34, light, unseen);
  f.box(0, 0.52, -0.138, 0.4, 0.3, 0.012, light, unseen);
};
const barStool = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.05, STEEL);
  f.cyl(0, 0.05, 0, 0.04, 0.5, STEEL, unseen);
  f.cyl(0, 0.2, 0, 0.15, 0.03, STEEL, unseen);
  f.cyl(0, 0.54, 0, 0.225, 0.04, STEEL, unseen);
  f.cyl(0, 0.55, 0, 0.21, 0.11, RED);
  f.bump(0, 0.05, 0, 0.34, 0.5, 0.34);
};

const rollingCase = (color, dark) => (f) => {
  f.box(0, 0.06, 0, 0.46, 0.62, 0.26, color, { sides: { [f.front]: picture('casestickers') } });
  sides.forEach((a) => {
    f.box(a * 0.236, 0.06, 0, 0.012, 0.62, 0.2, dark, unseen);
    f.ball(a * 0.17, 0.045, 0.08, 0.045, INK, unseen);
    f.ball(a * 0.17, 0.045, -0.08, 0.045, INK, unseen);
    f.box(a * 0.11, 0.68, -0.08, 0.025, 0.24, 0.025, STEEL, unseen);
  });
  f.box(0, 0.91, -0.08, 0.27, 0.05, 0.05, INK, unseen);
  f.bump(0, 0, 0, 0.42, 0.06, 0.24);
};
const duffel = (f) => {
  f.log(0, 0.2, 0, 0.2, 0.74, 'x', GREEN, { cap: { tex: 'plain', color: CREAM } });
  [-0.24, 0, 0.24].forEach((x) => f.log(x, 0.2, 0, 0.206, 0.1, 'x', CREAM, unseen));
  sides.forEach((a) => f.box(a * 0.15, 0.36, 0, 0.04, 0.13, 0.04, PINE, unseen));
  f.box(0, 0.47, 0, 0.34, 0.04, 0.05, PINE, unseen);
};
const briefcase = (f) => {
  f.box(0, 0, 0, 0.6, 0.42, 0.22, BROWN);
  f.box(0, 0.26, 0, 0.606, 0.02, 0.226, '#5b3520', unseen);
  sides.forEach((a) => {
    f.box(a * 0.18, 0.22, 0.115, 0.07, 0.09, 0.015, BRASS, unseen);
    f.box(a * 0.09, 0.42, 0, 0.03, 0.07, 0.03, INK, unseen);
    sides.forEach((c) => f.ball(a * 0.29, 0.03 + (c > 0 ? 0.36 : 0), 0.1, 0.03, BRASS, unseen));
  });
  f.box(0, 0.48, 0, 0.21, 0.035, 0.04, INK, unseen);
};
const shoppingBag = (f) => {
  f.box(0, 0, 0, 0.42, 0.44, 0.28, '#d9a86c', { sides: { [f.front]: picture('bagprint'), [f.back]: picture('bagprint') } });
  f.cyl(-0.1, 0.36, 0.0, 0.05, 0.42, '#e0a050', { ...unseen, tilt: [2, 0.16], sides: 8 });
  [0.52, 0.62, 0.72].forEach((y) => f.box(-0.12 - (y - 0.52) * 0.16, y, 0.045, 0.06, 0.02, 0.02, '#fbe3b0', { ...unseen, tilt: [2, 0.6] }));
  f.ball(0.09, 0.48, 0.04, 0.085, RED, unseen);
  f.ball(0.02, 0.47, -0.07, 0.08, ORANGE, unseen);
  [[0.13, 0.2], [0.17, -0.1], [0.09, 0.05]].forEach(([x, a]) => f.cyl(x, 0.42, -0.07, 0.02, 0.36, LIME, { ...unseen, r2: 0.045, tilt: [2, -a], sides: 6 }));
  f.bump(0, 0.44, 0, 0.34, 0.2, 0.2);
};
const shoppingCart = (f) => {
  f.box(0, 0.08, 0, 0.42, 0.56, 0.3, { tex: 'plaid', color: '#ffffff', fit: [2, 2] });
  f.box(0, 0.62, 0.02, 0.45, 0.07, 0.35, RED);
  sides.forEach((a) => {
    f.log(a * 0.22, 0.09, -0.12, 0.09, 0.05, 'x', INK, unseen);
    f.log(a * 0.222, 0.09, -0.12, 0.04, 0.052, 'x', STEEL, unseen);
    f.box(a * 0.15, 0.1, -0.17, 0.03, 0.86, 0.03, STEEL, unseen);
  });
  f.box(0, 0.94, -0.17, 0.35, 0.05, 0.06, INK, unseen);
  f.box(0, 0.36, 0.156, 0.24, 0.16, 0.012, RED, unseen);
  f.bump(0, 0, 0, 0.4, 0.08, 0.3);
};

const hydrant = (f) => {
  f.cyl(0, 0, 0, 0.21, 0.06, '#b8322b');
  f.cyl(0, 0.06, 0, 0.15, 0.44, RED);
  f.cyl(0, 0.48, 0, 0.19, 0.05, '#b8322b');
  f.ball(0, 0.53, 0, 0.16, RED, { squash: 0.9 });
  f.cyl(0, 0.66, 0, 0.045, 0.07, YELLOW, { ...unseen, sides: 6 });
  f.log(0, 0.34, 0, 0.075, 0.46, 'x', RED, { cap: { tex: 'plain', color: YELLOW } });
  f.log(0, 0.28, 0.12, 0.09, 0.14, 'z', RED, { cap: { tex: 'plain', color: YELLOW } });
  eyes(f, 0.56, 0.145, 0.055);
};
const mailbox = (f) => {
  sides.forEach((a) => sides.forEach((c) => f.box(a * 0.19, 0, c * 0.15, 0.06, 0.14, 0.06, NAVY, unseen)));
  f.box(0, 0.12, 0, 0.5, 0.56, 0.42, BLUE, { sides: { [f.front]: picture('mailfront') } });
  f.log(0, 0.68, 0, 0.21, 0.5, 'x', BLUE);
  f.box(0, 0.7, 0.19, 0.36, 0.06, 0.06, NAVY, unseen);
  f.bump(0, 0, 0, 0.44, 0.12, 0.36);
};
const newsBox = (f) => {
  f.box(0, 0, 0, 0.4, 0.06, 0.38, INK);
  f.box(0, 0.06, 0, 0.18, 0.3, 0.18, INK, unseen);
  f.box(0, 0.34, 0, 0.48, 0.56, 0.42, YELLOW, { sides: { [f.front]: picture('newsfront') } });
  f.box(0, 0.9, 0, 0.5, 0.05, 0.44, '#d99a12');
  f.box(0.15, 0.95, 0.08, 0.1, 0.12, 0.14, STEEL, unseen);
  f.bump(0, 0.06, 0, 0.4, 0.28, 0.36);
};
const parkingMeter = (f) => {
  f.cyl(0, 0, 0, 0.16, 0.05, GRAY);
  f.cyl(0, 0.05, 0, 0.04, 0.72, GRAY);
  f.box(0, 0.76, 0, 0.28, 0.26, 0.2, '#4a86cc', { sides: { [f.front]: picture('meterface'), [f.back]: picture('meterface') } });
  f.log(0, 1.02, 0, 0.14, 0.2, 'z', '#4a86cc');
  f.box(0, 1.03, 0.1, 0.16, 0.05, 0.02, RED, unseen);
};
const scooter = (f) => {
  f.box(0, 0.09, -0.04, 0.17, 0.05, 0.6, TEAL);
  f.box(0, 0.14, -0.06, 0.13, 0.01, 0.42, INK, unseen);
  [-0.36, 0.33].forEach((z) => (f.log(0, 0.09, z, 0.09, 0.07, 'x', INK), f.log(0, 0.09, z, 0.045, 0.076, 'x', LIME, unseen)));
  f.box(0, 0.1, 0.31, 0.05, 0.7, 0.05, TEAL, { solid: true, tilt: [0, -0.08] });
  f.box(0, 0.78, 0.28, 0.44, 0.05, 0.05, INK, unseen);
  sides.forEach((a) => f.box(a * 0.19, 0.77, 0.28, 0.1, 0.07, 0.07, LIME, unseen));
  f.bump(0, 0.74, 0.28, 0.42, 0.1, 0.1);
  f.bump(0, 0, 0, 0.16, 0.09, 0.7);
};

const coffeeCup = (f) => {
  f.cyl(0, 0, 0, 0.17, 0.48, '#ffffff', { r2: 0.23 });
  f.cyl(0, 0.13, 0, 0.19, 0.22, PRINT('coffeesleeve', 2, 1), { ...unseen, r2: 0.217 });
  f.cyl(0, 0.48, 0, 0.245, 0.05, INK);
  f.cyl(0, 0.53, 0, 0.21, 0.05, INK, unseen);
  f.cyl(0.1, 0.56, 0, 0.018, 0.2, RED, { ...unseen, tilt: [2, -0.15], sides: 6 });
};
const donuts = (f) => [[0, 0, 'icingpink'], [0.03, -0.02, 'icingchoco'], [-0.02, 0.02, 'icingblue']].forEach(([x, z, tex], i) => {
  f.cyl(x, i * 0.19, z, 0.27, 0.07, '#e0a052', { r2: 0.31, solid: false });
  f.cyl(x, i * 0.19 + 0.07, z, 0.31, 0.11, '#e0a052', { r2: 0.27, cap: picture(tex) });
  f.cyl(x, i * 0.19 + 0.11, z, 0.313, 0.05, { icingpink: '#ff8fbb', icingchoco: '#6b3a22', icingblue: '#6cc6ef' }[tex], { ...unseen, r2: 0.29 });
});
const hotDog = (f) => {
  sides.forEach((a) => f.log(0, 0.14, a * 0.12, 0.13, 0.78, 'x', '#e2a55a', { cap: { tex: 'plain', color: '#f3cd92' } }));
  f.log(0, 0.23, 0, 0.115, 0.92, 'x', '#d8573c', { cap: { tex: 'plain', color: '#b8432c' } });
  for (let i = 0; i < 8; i++) f.box(-0.32 + i * 0.092, 0.335, 0, 0.13, 0.025, 0.035, YELLOW, { ...unseen, tilt: [1, i % 2 ? 0.75 : -0.75] });
};
const noodleBox = (f) => {
  f.cyl(0, 0, 0, 0.16, 0.4, PRINT('noodlebox', 4, 1), { r2: 0.22, sides: 4 });
  [[-0.08, 0.07], [0.09, 0.05], [0.0, -0.08], [0.02, 0.02]].forEach(([x, z], i) => f.ball(x, 0.42 + (i === 3 ? 0.04 : 0), z, 0.095, i % 2 ? '#f7d774' : '#f2c14e', { ...unseen, squash: 0.7 }));
  f.ball(0.1, 0.48, -0.05, 0.05, GREEN, unseen);
  f.ball(-0.1, 0.47, -0.06, 0.05, '#ff9d86', unseen);
  [[0.05, -0.34], [0.11, -0.26]].forEach(([x, a]) => f.cyl(x + 0.05, 0.42, 0.03, 0.014, 0.48, '#c0392b', { ...unseen, tilt: [2, a], sides: 6 }));
  f.bump(0, 0.4, 0, 0.32, 0.14, 0.32);
};
const sodaCan = (f) => {
  f.cyl(0, 0, 0, 0.17, 0.04, STEEL, { r2: 0.2 });
  f.cyl(0, 0.04, 0, 0.2, 0.5, PRINT('cheesesoda', 2, 1));
  f.cyl(0, 0.54, 0, 0.2, 0.04, STEEL, { r2: 0.17 });
  f.box(0, 0.58, 0.04, 0.06, 0.012, 0.11, GRAY, unseen);
};
const bagel = (f) => {
  f.cyl(0, 0, 0, 0.27, 0.05, '#d79043', { r2: 0.3, solid: false });
  f.cyl(0, 0.05, 0, 0.3, 0.08, '#d79043');
  f.cyl(0, 0.13, 0, 0.315, 0.05, '#ffffff');
  f.cyl(0, 0.18, 0, 0.3, 0.035, '#ff9d86', unseen);
  f.cyl(0, 0.21, 0, 0.325, 0.025, LIME, unseen);
  f.cyl(0, 0.23, 0, 0.3, 0.07, '#d79043');
  f.cyl(0, 0.3, 0, 0.3, 0.05, '#d79043', { r2: 0.24, cap: picture('bageltop') });
};

const umbrella = (f) => {
  f.cyl(0, 0.1, 0, 0.47, 0.17, PRINT('umbrellacloth', 2, 1), { r2: 0.36, sides: 8, solid: false });
  f.cyl(0, 0.27, 0, 0.36, 0.17, PRINT('umbrellacloth', 2, 1), { r2: 0.04, sides: 8, solid: false });
  f.cyl(0, 0.42, 0, 0.015, 0.16, INK, unseen);
  f.cyl(0, 0, 0, 0.44, 0.1, INK, { r2: 0.46, sides: 8, solid: false });
  f.bumpRound(0, 0, 0, 0.44, 0.27);
  f.bump(0, 0.27, 0, 0.42, 0.14, 0.42);
};
const giantSock = (f) => {
  f.log(0, 0.12, 0.1, 0.13, 0.32, 'z', '#ffffff', { cap: { tex: 'plain', color: RED } });
  f.ball(0, 0.12, 0.25, 0.13, RED, unseen);
  f.ball(0, 0.13, -0.07, 0.145, RED, unseen);
  f.cyl(0, 0.12, -0.05, 0.13, 0.46, PRINT('sockstripes', 1, 1), { r2: 0.15 });
  f.cyl(0, 0.58, -0.05, 0.165, 0.09, RED);
  f.bump(0, 0, 0.02, 0.24, 0.12, 0.44);
};
const giantKey = (f) => {
  f.cyl(0, 0, 0, 0.16, 0.06, DARK);
  f.box(0, 0.06, 0, 0.08, 0.62, 0.08, BRASS);
  [[0.1, 0.12], [0.24, 0.09]].forEach(([y, w]) => f.box(0.04 + w / 2, y, 0, w, 0.08, 0.07, BRASS, unseen));
  f.log(0, 0.8, 0, 0.19, 0.1, 'z', BRASS, { cap: picture('keyring') });
  f.box(0, 0.62, 0, 0.14, 0.05, 0.12, '#c08f1c', unseen);
  f.box(0.14, 0.52, 0.07, 0.14, 0.2, 0.02, RED, { ...unseen, tilt: [2, 0.3] });
  f.bump(0.04, 0.06, 0, 0.24, 0.3, 0.1);
};
const topHat = (f) => {
  f.cyl(0, 0, 0, 0.34, 0.045, INK);
  f.cyl(0, 0.045, 0, 0.21, 0.4, INK, { r2: 0.24 });
  f.cyl(0, 0.045, 0, 0.216, 0.1, PURPLE, unseen);
  f.box(0.16, 0.06, 0.15, 0.05, 0.3, 0.02, LIME, { ...unseen, tilt: [2, -0.3] });
};
const rainBoot = (f) => {
  f.box(0, 0, 0.04, 0.27, 0.05, 0.54, INK);
  f.box(0, 0.05, 0.05, 0.25, 0.13, 0.3, YELLOW);
  f.ball(0, 0.13, 0.19, 0.125, YELLOW, unseen);
  f.cyl(0, 0.05, -0.08, 0.135, 0.5, YELLOW, { r2: 0.155 });
  f.cyl(0, 0.5, -0.08, 0.163, 0.05, '#d99a12', { cap: { tex: 'plain', color: '#7a5510' } });
  f.ball(0, 0.34, 0.06, 0.035, '#ffffff', unseen);
};
const fishbowl = (f) => {
  f.cyl(0, 0, 0, 0.18, 0.04, TEAL);
  f.cyl(0, 0.04, 0, 0.19, 0.18, PRINT('bowlbottom', 2, 1), { r2: 0.26 });
  f.cyl(0, 0.22, 0, 0.26, 0.18, PRINT('bowltop', 2, 1), { r2: 0.19, cap: { tex: 'plain', color: '#8fd6f2' } });
  f.cyl(0, 0.39, 0, 0.21, 0.035, '#ffffff', { cap: { tex: 'plain', color: '#8fd6f2' } });
  f.ball(0.04, 0.45, 0.02, 0.075, ORANGE, unseen);
  f.box(-0.06, 0.41, 0.02, 0.07, 0.08, 0.02, ORANGE, unseen);
  f.ball(0.08, 0.48, 0.07, 0.016, INK, unseen);
};
const alarmClock = (f) => {
  sides.forEach((a) => {
    f.cyl(a * 0.16, 0, 0, 0.035, 0.12, STEEL, { ...unseen, tilt: [2, a * 0.35] });
    f.ball(a * 0.15, 0.62, 0, 0.09, BRASS, { ...unseen, squash: 0.75 });
  });
  f.log(0, 0.34, 0, 0.27, 0.2, 'z', PINK, { cap: picture('alarmface') });
  f.box(0, 0.6, 0, 0.035, 0.12, 0.035, STEEL, unseen);
  f.box(0, 0.71, 0, 0.17, 0.03, 0.03, STEEL, unseen);
  f.bump(0, 0, 0, 0.3, 0.1, 0.18);
};

// A yellow star, on the front of something
const sticker = (f, x, y, z) => [0, 1].forEach((k) => f.box(x, y, z, 0.1, 0.1, 0.01, YELLOW, { ...unseen, tilt: [2, (k * Math.PI) / 4] }));
const guitarCase = (f) => {
  f.box(0, 0, 0, 0.44, 0.44, 0.2, INK, { sides: { [f.front]: picture('gigstickers') } });
  f.box(0, 0.44, 0, 0.34, 0.24, 0.2, INK);
  f.box(0, 0.68, 0, 0.18, 0.5, 0.2, INK);
  [0.2, 0.62].forEach((y) => f.box(0, y, 0.102, 0.04, 0.05, 0.012, BRASS, unseen));
  f.box(0.235, 0.3, 0, 0.03, 0.18, 0.05, BROWN, unseen);
  sticker(f, 0, 0.52, 0.104);
};
const saxophone = (f) => {
  f.cyl(0, 0, 0, 0.19, 0.04, INK);
  f.cyl(-0.02, 0.04, 0, 0.022, 0.4, INK, unseen);
  f.cyl(0.07, 0.2, 0.0, 0.045, 0.62, BRASS, { ...unseen, r2: 0.03 });
  f.ball(0.03, 0.18, 0, 0.09, BRASS, unseen);
  f.cyl(-0.06, 0.16, 0, 0.07, 0.24, BRASS, { ...unseen, r2: 0.1 });
  f.cyl(-0.08, 0.38, 0, 0.1, 0.12, BRASS, { ...unseen, r2: 0.18, cap: { tex: 'plain', color: '#8a5f14' } });
  f.log(0.01, 0.83, 0, 0.026, 0.15, 'x', BRASS, unseen);
  f.box(-0.09, 0.79, 0, 0.08, 0.04, 0.04, INK, unseen);
  [0.32, 0.42, 0.52, 0.62].forEach((y, i) => f.ball(0.08, y, 0.05, 0.027, i % 2 ? CREAM : '#fff0c0', unseen));
  f.bump(0, 0.04, 0, 0.34, 0.8, 0.24);
};
const bucketDrums = (f) => [[-0.2, 0.08, 0.17, 0.36, '#ffffff', BLUE], [0.18, 0.12, 0.16, 0.3, YELLOW, RED], [0.02, -0.19, 0.17, 0.44, ORANGE, '#ffffff']].forEach(([x, z, r, h, color, band], i) => {
  f.cyl(x, 0, z, r + 0.02, h, color, { r2: r - 0.015 });
  f.cyl(x, h * 0.45, z, r + 0.008, 0.07, band, unseen);
  f.cyl(x, h - 0.02, z, r + 0.004, 0.03, color, unseen);
  if (i < 2) f.log(x + 0.02, h + 0.02, z, 0.014, 0.4, 'x', '#e8c08a', { ...unseen, sides: 6 });
});
const accordion = (f) => {
  sides.forEach((a) => {
    f.box(a * 0.24, 0, 0, 0.16, 0.5, 0.3, RED);
    f.box(a * 0.325, 0.05, 0, 0.012, 0.4, 0.24, BRASS, unseen);
  });
  f.box(0, 0.02, 0, 0.34, 0.45, 0.26, PRINT('bellows', 1, 1));
  f.box(-0.24, 0.04, 0.17, 0.09, 0.42, 0.05, '#ffffff', { ...unseen, sides: { [f.front]: picture('sidekeys') } });
  [0.1, 0.2, 0.3, 0.4].forEach((y) => sides.forEach((a) => f.ball(0.24 + a * 0.035, y, 0.155, 0.02, '#ffffff', unseen)));
};
const gramophone = (f) => {
  f.box(0, 0, 0, 0.46, 0.2, 0.46, DARK, { sides: around(picture('gramobox')) });
  f.box(0, 0.2, 0, 0.5, 0.03, 0.5, BROWN);
  f.cyl(0.02, 0.23, 0.04, 0.17, 0.02, INK, { ...unseen, cap: picture('gramodisc') });
  f.cyl(-0.1, 0.23, -0.17, 0.025, 0.24, BRASS, unseen);
  f.cyl(-0.06, 0.42, -0.1, 0.05, 0.42, BRASS, { ...unseen, r2: 0.25, tilt: [0, 0.5], cap: { tex: 'plain', color: '#a8481f' } });
  f.log(0.27, 0.1, 0.08, 0.02, 0.08, 'x', STEEL, unseen);
  f.bump(0, 0.23, 0, 0.42, 0.5, 0.42);
};

const coolRat = (f) => {
  const fur = '#8d93a6';
  sides.forEach((a) => {
    f.ball(a * 0.1, 0.05, 0.08, 0.08, '#ffb3c1', { ...unseen, squash: 0.6 });
    f.cyl(a * 0.13, 0.62, -0.02, 0.1, 0.035, '#ffb3c1', { ...unseen, tilt: [0, Math.PI / 2] });
    f.cyl(a * 0.13, 0.615, -0.035, 0.115, 0.03, fur, { ...unseen, tilt: [0, Math.PI / 2] });
    f.ball(a * 0.2, 0.3, 0.09, 0.06, fur, { ...unseen, squash: 1.5 });
    f.box(a * 0.065, 0.535, 0.145, 0.11, 0.065, 0.03, INK, unseen);
  });
  f.ball(0, 0.25, 0, 0.22, fur, { squash: 1.15 });
  f.ball(0, 0.24, 0.07, 0.16, '#d9dde8', { ...unseen, squash: 1.2 });
  f.ball(0, 0.54, 0.02, 0.16, fur, { squash: 0.95 });
  f.cyl(0, 0.47, 0.12, 0.09, 0.14, fur, { ...unseen, r2: 0.03, tilt: [0, Math.PI / 2] });
  f.ball(0, 0.49, 0.27, 0.035, '#ff8fa3', unseen);
  f.box(0, 0.555, 0.15, 0.05, 0.02, 0.03, INK, unseen);
  f.cyl(0, 0.385, 0.03, 0.15, 0.03, BRASS, { ...unseen, sides: 12 });
  f.ball(0, 0.35, 0.2, 0.05, BRASS, unseen);
  [[0.0, -0.22], [0.07, -0.3], [0.16, -0.34], [0.25, -0.32]].forEach(([x, z]) => f.ball(x, 0.05, z, 0.05, '#ffb3c1', unseen));
};
const cheese = (f) => {
  f.roof(0, 0, 0, 0.72, 0.5, 0.46, 'z', { tex: 'cheeseholes', color: '#ffffff', fit: true }, { end: { tex: 'cheeseholes', color: '#ffffff', fit: true } });
  f.box(0, 0, 0, 0.74, 0.05, 0.48, ORANGE);
};
const pizzaSlice = (f) => {
  f.log(0, 0.11, 0, 0.11, 0.7, 'x', '#d99a4e', { cap: { tex: 'plain', color: '#f0c07c' } });
  f.roof(0, 0.14, 0, 0.62, 0.68, 0.12, 'z', '#f7c948', { end: picture('pizzaslice') });
  sides.forEach((a) => f.ball(a * 0.1, 0.36, 0.07, 0.03, INK, unseen));
};
const sardineBed = (f) => {
  f.box(0, 0, 0, 0.74, 0.17, 0.46, STEEL, { sides: { [f.front]: picture('sardinetin'), [f.back]: picture('sardinetin') } });
  f.box(0, 0.17, 0, 0.66, 0.015, 0.38, GRAY, unseen);
  f.box(-0.24, 0.17, 0, 0.17, 0.09, 0.32, '#ffffff');
  f.box(0.1, 0.17, 0, 0.44, 0.06, 0.38, { tex: 'quilt', color: '#ffffff', fit: [2, 1] });
  f.log(0.38, 0.22, 0, 0.07, 0.42, 'z', STEEL, { cap: { tex: 'spiral', color: '#ffffff', fit: true } });
  sides.forEach((a) => f.box(-0.24, 0.14, a * 0.19, 0.03, 0.18, 0.03, BRASS, unseen));
};
const bottleCaps = (f) => [[0, 0, RED], [0.025, 0.02, YELLOW], [-0.02, 0.01, TEAL], [0.01, -0.02, PINK]].forEach(([x, z, color], i) => {
  f.cyl(x, i * 0.105, z, 0.27, 0.05, color, { sides: 16 });
  f.cyl(x, i * 0.105 + 0.05, z, 0.27, 0.045, color, { r2: 0.235, sides: 16, cap: i === 3 ? picture('captop') : null });
});
const matchbox = (f) => {
  f.box(0, 0, 0, 0.5, 0.62, 0.26, '#d9a86c', { sides: { [f.front]: picture('matchlabel'), [f.back]: picture('matchlabel'), 0: BROWN, 1: BROWN } });
  f.box(0, 0.62, 0, 0.44, 0.06, 0.2, '#f1d9ad');
  [-0.15, -0.05, 0.05, 0.15].forEach((x, i) => {
    f.box(x, 0.66, (i % 2) * 0.06 - 0.03, 0.035, 0.12 + (i % 3) * 0.03, 0.035, '#f1d9ad', unseen);
    f.ball(x, 0.8 + (i % 3) * 0.03, (i % 2) * 0.06 - 0.03, 0.035, RED, { ...unseen, squash: 1.3 });
  });
};
const spool = (color, dark) => (f) => {
  f.cyl(0, 0, 0, 0.27, 0.07, WOOD);
  f.cyl(0, 0.07, 0, 0.21, 0.34, { tex: 'threads', color, fit: [1, 1] });
  f.cyl(0, 0.41, 0, 0.27, 0.07, WOOD);
  f.cyl(0, 0.48, 0, 0.05, 0.006, dark, unseen);
};
const discoBall = (f) => {
  f.cyl(0, 0, 0, 0.17, 0.05, INK);
  f.cyl(0, 0.05, 0, 0.03, 0.28, STEEL, unseen);
  f.ball(0, 0.54, 0, 0.25, { tex: 'mirrortiles', color: '#ffffff', fit: [2, 1] });
  f.cyl(0, 0.78, 0, 0.05, 0.04, STEEL, unseen);
  f.bump(0, 0.05, 0, 0.3, 0.26, 0.3);
};

const pigeon = (f) => {
  sides.forEach((a) => {
    f.cyl(a * 0.06, 0, 0.02, 0.016, 0.13, '#ff8f7a', unseen);
    f.box(a * 0.06, 0, 0.06, 0.07, 0.02, 0.12, '#ff8f7a', unseen);
    f.ball(a * 0.14, 0.28, -0.03, 0.13, '#6d7a96', { ...unseen, squash: 0.8 });
    f.ball(a * 0.075, 0.56, 0.17, 0.028, '#ffb347', unseen);
    f.ball(a * 0.085, 0.56, 0.18, 0.014, INK, unseen);
  });
  f.ball(0, 0.27, 0, 0.18, '#98a5bf', { squash: 0.9 });
  f.box(0, 0.24, -0.24, 0.16, 0.05, 0.24, '#5b6784', { ...unseen, tilt: [0, 0.3] });
  f.cyl(0, 0.32, 0.09, 0.12, 0.13, PURPLE, { ...unseen, r2: 0.09 });
  f.cyl(0, 0.42, 0.1, 0.095, 0.08, TEAL, { ...unseen, r2: 0.08 });
  f.ball(0, 0.55, 0.11, 0.1, '#7f8cab', unseen);
  f.cyl(0, 0.49, 0.21, 0.035, 0.1, YELLOW, { ...unseen, r2: 0.005, tilt: [0, Math.PI / 2], sides: 8 });
  f.box(0, 0.63, 0.1, 0.14, 0.03, 0.14, BLUE, unseen);
  f.cyl(0, 0.65, 0.09, 0.07, 0.07, BLUE, unseen);
  f.bump(0, 0, 0.04, 0.24, 0.62, 0.28);
};
const gator = (f) => {
  const skin = '#5fb04a';
  f.ball(0, 0.17, -0.12, 0.24, skin, { squash: 0.72 });
  f.box(0, 0.06, 0.22, 0.3, 0.1, 0.42, skin);
  f.box(0, 0.16, 0.2, 0.28, 0.09, 0.38, '#74c65c');
  f.box(0, 0.14, 0.23, 0.31, 0.03, 0.42, '#ffffff', unseen);
  sides.forEach((a) => {
    f.ball(a * 0.09, 0.32, 0.03, 0.075, '#74c65c', unseen);
    f.ball(a * 0.09, 0.335, 0.085, 0.042, '#ffffff', unseen);
    f.ball(a * 0.09, 0.335, 0.118, 0.02, INK, unseen);
    f.ball(a * 0.07, 0.25, 0.38, 0.03, '#3f8a35', unseen);
    f.ball(a * 0.22, 0.05, 0.02, 0.075, skin, { ...unseen, squash: 0.7 });
    f.ball(a * 0.2, 0.05, -0.24, 0.075, skin, { ...unseen, squash: 0.7 });
  });
  [[-0.32, 0.12, 0.13], [-0.43, 0.1, 0.095], [-0.52, 0.08, 0.06]].forEach(([z, y, r]) => f.ball(0, y, z, r, skin, unseen));
  [-0.02, -0.12, -0.22, -0.33].forEach((z, i) => f.cyl(0, 0.3 - Math.max(0, i - 1) * 0.055, z, 0.045, 0.09, YELLOW, { ...unseen, r2: 0.005, sides: 6 }));
  f.bump(0, 0, -0.38, 0.18, 0.16, 0.24);
};
const mole = (f) => {
  const fur = '#6a4a3c';
  f.ball(0, 0.25, 0, 0.25, fur, { squash: 1.05 });
  f.ball(0, 0.22, 0.09, 0.17, '#a37a63', { ...unseen, squash: 1.1 });
  f.ball(0, 0.4, 0.23, 0.065, PINK, unseen);
  eyes(f, 0.47, 0.18, 0.08, 0.02);
  sides.forEach((a) => {
    f.ball(a * 0.24, 0.22, 0.13, 0.085, '#ffb3a0', { ...unseen, squash: 0.8 });
    f.ball(a * 0.12, 0.04, 0.17, 0.08, '#ffb3a0', { ...unseen, squash: 0.5 });
    [0.36, 0.4].forEach((y) => f.box(a * 0.15, y, 0.22, 0.14, 0.012, 0.012, INK, { ...unseen, tilt: [2, a * (y - 0.38) * 6] }));
  });
  f.cyl(0, 0.47, 0.01, 0.25, 0.035, YELLOW);
  f.ball(0, 0.5, 0, 0.19, YELLOW, { squash: 0.8 });
  f.log(0, 0.58, 0.17, 0.05, 0.05, 'z', INK, { ...unseen, cap: glow('#fff3b0') });
};
const stationCat = (f) => {
  const fur = '#f2943c';
  f.ball(0, 0.2, -0.02, 0.2, fur, { squash: 1.05 });
  f.ball(0, 0.2, 0.06, 0.13, CREAM, { ...unseen, squash: 1.2 });
  f.ball(0, 0.47, 0.03, 0.16, fur, { squash: 0.9 });
  sides.forEach((a) => {
    f.cyl(a * 0.1, 0.57, 0.02, 0.06, 0.11, fur, { ...unseen, r2: 0.005, sides: 4 });
    f.ball(a * 0.07, 0.04, 0.16, 0.06, CREAM, { ...unseen, squash: 0.7 });
    f.ball(a * 0.055, 0.49, 0.17, 0.03, '#d8f59a', unseen);
    f.ball(a * 0.055, 0.49, 0.192, 0.016, INK, unseen);
    f.box(a * 0.13, 0.43, 0.15, 0.14, 0.012, 0.012, CREAM, { ...unseen, tilt: [2, a * 0.12] });
  });
  f.ball(0, 0.445, 0.185, 0.022, PINK, unseen);
  f.cyl(0, 0.59, 0.03, 0.13, 0.08, NAVY, unseen);
  f.cyl(0, 0.66, 0.03, 0.155, 0.035, NAVY, unseen);
  f.box(0, 0.59, 0.16, 0.18, 0.025, 0.1, INK, unseen);
  f.ball(0, 0.65, 0.165, 0.03, BRASS, unseen);
  f.box(0, 0.33, 0.15, 0.2, 0.04, 0.05, RED, unseen);
  [[0.18, 0.05, -0.12], [0.25, 0.06, -0.04], [0.27, 0.09, 0.05], [0.25, 0.14, 0.12]].forEach(([x, y, z], i) => f.ball(x, y, z, 0.05, i > 2 ? CREAM : fur, unseen));
};

const wrench = (f) => {
  f.cyl(0, 0, 0, 0.21, 0.13, GRAY, { sides: 6 });
  f.cyl(0, 0.13, 0, 0.13, 0.008, INK, unseen);
  f.box(0, 0.1, 0, 0.12, 0.66, 0.07, RED);
  f.box(0, 0.2, 0, 0.06, 0.44, 0.074, '#b8322b', unseen);
  f.log(0, 0.86, 0, 0.15, 0.09, 'z', RED);
  sides.forEach((a) => f.box(a * 0.12, 0.92, 0, 0.09, 0.2, 0.088, RED, { solid: true, tilt: [2, a * -0.12] }));
  f.box(0, 0.9, 0, 0.13, 0.12, 0.094, '#e8ecf0', unseen);
};
const bolt = (f) => {
  f.cyl(0, 0, 0, 0.27, 0.16, STEEL, { sides: 6 });
  f.cyl(0, 0.16, 0, 0.135, 0.46, PRINT('threads', 1, 1, STEEL));
  f.cyl(0, 0.36, 0, 0.22, 0.13, YELLOW, { sides: 6 });
  f.cyl(0, 0.62, 0, 0.135, 0.03, STEEL, { ...unseen, r2: 0.1 });
};
const trainWheel = (f) => {
  f.log(0, 0.38, 0, 0.38, 0.14, 'z', GRAY, { cap: picture('wheelface') });
  f.log(0, 0.38, -0.06, 0.4, 0.05, 'z', '#5c6675', unseen);
  f.log(0, 0.38, 0.04, 0.08, 0.2, 'z', RED, unseen);
  sides.forEach((a) => f.box(a * 0.27, 0, 0, 0.16, 0.1, 0.24, WOOD));
  f.bump(0, 0.02, 0, 0.46, 0.7, 0.2);
};
const signalLamp = (f) => {
  f.box(0, 0, 0, 0.3, 0.05, 0.3, INK);
  f.box(0, 0.05, 0, 0.26, 0.32, 0.26, NAVY);
  f.cyl(0, 0.37, 0, 0.15, 0.09, NAVY, { r2: 0.07, sides: 4 });
  f.cyl(0, 0.46, 0, 0.04, 0.05, INK, unseen);
  f.log(0, 0.21, 0, 0.1, 0.3, 'z', BRASS, { ...unseen, cap: glow('#ff5147') });
  f.log(0, 0.21, 0, 0.1, 0.3, 'x', BRASS, { ...unseen, cap: glow('#4fe07a') });
  sides.forEach((a) => f.box(a * 0.12, 0.4, 0, 0.02, 0.2, 0.02, STEEL, unseen));
  f.box(0, 0.59, 0, 0.26, 0.025, 0.03, STEEL, unseen);
};
const handcar = (f) => {
  f.box(0, 0.16, 0, 0.84, 0.08, 0.58, WOOD);
  sides.forEach((a) => sides.forEach((c) => (f.log(a * 0.26, 0.11, c * 0.24, 0.11, 0.06, 'z', INK, unseen), f.log(a * 0.26, 0.11, c * 0.24, 0.045, 0.07, 'z', RED, unseen))));
  f.box(0, 0.24, 0, 0.16, 0.42, 0.16, YELLOW);
  f.box(0, 0.66, 0, 0.8, 0.055, 0.07, RED, { solid: true, tilt: [2, 0.16] });
  sides.forEach((a) => f.box(a * 0.37, 0.67 + a * 0.06, 0, 0.05, 0.05, 0.44, INK, unseen));
  f.bump(0, 0, 0, 0.7, 0.16, 0.54);
};

const bigButton = (f) => {
  f.box(0, 0, 0, 0.44, 0.44, 0.44, INK, { sides: around(picture('buttonplate')) });
  f.box(0, 0.44, 0, 0.48, 0.05, 0.48, YELLOW);
  f.cyl(0, 0.49, 0, 0.19, 0.05, STEEL);
  f.cyl(0, 0.54, 0, 0.155, 0.06, '#ff4a3d', unseen);
  f.ball(0, 0.6, 0, 0.155, '#ff4a3d', { squash: 0.5 });
};
const lever = (f) => {
  f.box(0, 0, 0, 0.42, 0.26, 0.34, STEEL, { sides: { [f.front]: picture('leverplate') } });
  f.box(0, 0.26, 0, 0.3, 0.025, 0.09, INK, unseen);
  f.cyl(0.1, 0.24, 0, 0.026, 0.46, GRAY, { ...unseen, tilt: [2, -0.45] });
  f.ball(0.21, 0.69, 0, 0.075, RED, unseen);
  f.bump(0.09, 0.26, 0, 0.26, 0.44, 0.12);
};
const bigPhone = (f) => {
  f.box(0, 0, 0, 0.5, 0.14, 0.42, RED);
  f.cyl(0, 0.14, 0.02, 0.17, 0.09, RED, { r2: 0.14, cap: picture('phonedial') });
  f.box(0, 0.14, -0.13, 0.34, 0.12, 0.1, RED);
  f.box(0, 0.27, -0.13, 0.56, 0.06, 0.09, INK);
  sides.forEach((a) => (f.cyl(a * 0.23, 0.2, -0.13, 0.085, 0.1, INK, unseen), f.box(a * 0.12, 0.24, -0.13, 0.03, 0.05, 0.12, '#b8322b', unseen)));
};
const oldScreen = (f) => {
  f.box(0, 0, 0, 0.5, 0.34, 0.4, '#d8d2c2', { sides: { [f.front]: picture('computerbox') } });
  f.box(0, 0.34, 0, 0.24, 0.05, 0.24, GRAY);
  f.box(0, 0.39, 0, 0.56, 0.46, 0.42, '#e6e0d0', { sides: { [f.front]: lit('greenscreen') } });
  f.box(0, 0, 0.0, 0.52, 0.02, 0.42, GRAY, unseen);
};

const validator = (f) => {
  f.box(0, 0, 0, 0.3, 0.05, 0.3, INK);
  f.box(0, 0.05, 0, 0.18, 0.54, 0.18, STEEL);
  f.box(0, 0.58, 0, 0.34, 0.42, 0.24, YELLOW, { sides: { [f.front]: picture('validatorface') } });
  f.box(0, 1.0, 0, 0.36, 0.04, 0.26, INK);
};
const tokens = (f) => {
  [[0, 0], [0.02, 0.01], [-0.015, 0.02], [0.01, -0.02], [-0.02, 0]].forEach(([x, z], i) => f.cyl(x - 0.06, i * 0.055, z - 0.04, 0.2, 0.05, i % 2 ? '#c9902a' : BRASS, { cap: picture('tokenface') }));
  f.log(0.17, 0.16, 0.12, 0.16, 0.05, 'z', BRASS, { cap: picture('tokenface') });
  f.cyl(0.2, 0, -0.14, 0.13, 0.045, '#c9902a', { cap: picture('tokenface') });
};

const streetTree = (f) => {
  f.box(0, 0, 0, 0.54, 0.34, 0.54, WOOD, { sides: around(PRINT('planterboards', 1, 1)) });
  f.box(0, 0.34, 0, 0.46, 0.02, 0.46, BROWN, unseen);
  f.cyl(0, 0.34, 0, 0.05, 0.42, BROWN, unseen);
  f.ball(0, 1.0, 0, 0.33, '#5cb04f', unseen);
  f.ball(0.14, 1.2, 0.05, 0.2, '#79c862', unseen);
  f.ball(-0.15, 1.14, -0.06, 0.2, '#4a9a45', unseen);
  f.bump(0, 0.36, 0, 0.5, 0.9, 0.5);
};
const flowerBucket = (f) => {
  f.cyl(0, 0, 0, 0.17, 0.32, STEEL, { r2: 0.22, cap: { tex: 'plain', color: PINE } });
  f.cyl(0, 0.14, 0, 0.2, 0.08, TEAL, unseen);
  [[0, 0, 0.36, RED], [0.13, 0.05, 0.3, YELLOW], [-0.12, 0.07, 0.31, PINK], [0.05, -0.13, 0.33, ORANGE], [-0.08, -0.11, 0.28, PURPLE], [0.04, 0.14, 0.24, '#ffffff']].forEach(([x, z, h, c]) => {
    f.cyl(x, 0.3, z, 0.013, h, GREEN, { ...unseen, sides: 5 });
    f.cyl(x, 0.3 + h, z, 0.035, 0.09, c, { ...unseen, r2: 0.062, sides: 8 });
    f.ball(x, 0.3 + h, z, 0.036, c, unseen);
  });
  sides.forEach((a) => f.box(a * 0.1, 0.36, 0.02, 0.05, 0.2, 0.02, GREEN, { ...unseen, tilt: [2, -a * 0.35] }));
  f.bump(0, 0.32, 0, 0.3, 0.36, 0.3);
};

const recycleBin = (f) => {
  f.box(0, 0, 0, 0.46, 0.62, 0.44, TEAL, { sides: { [f.front]: picture('recycle') } });
  f.box(0, 0.62, 0, 0.5, 0.09, 0.48, '#157a78');
  f.box(0, 0.64, 0.243, 0.26, 0.05, 0.01, INK, unseen);
};
const barrier = (f) => {
  sides.forEach((a) => sides.forEach((c) => f.box(a * 0.36, 0, c * 0.11, 0.05, 0.74, 0.05, STEEL, { ...unseen, tilt: [0, -c * 0.16] })));
  [0.24, 0.5].forEach((y) => f.box(0, y, 0, 0.92, 0.17, 0.08, PRINT('roadstripes', 2, 1)));
  sides.forEach((a) => (f.cyl(a * 0.34, 0.72, 0, 0.07, 0.03, INK, unseen), f.ball(a * 0.34, 0.79, 0, 0.07, glow('#ffb020'), unseen)));
  f.bump(0, 0, 0, 0.86, 0.68, 0.22);
};

// Loose things. The first word of an id is its group: they take each other's places.
export const THINGS = {
  'seat': { name: 'train seat', make: trainSeat(ORANGE, '#ffb06e'), more: [0, 1], at: 'open' },
  'seat-stool': { name: 'café stool', make: barStool, more: [0, 1], at: 'open' },
  'seat-chair': { name: 'wooden chair', make: T.chair({ tex: 'wood', color: '#b06a3c' }), more: [0, 1], at: 'open' },
  'seat-office': { name: 'office chair', make: T.officeChair(TEAL), more: [0, 1], at: 'open' },
  'bag': { name: 'suitcase on wheels', make: rollingCase(BLUE, NAVY), more: [0, 1], at: 'wall' },
  'bag-duffel': { name: 'striped bag', make: duffel, more: [0, 1], at: 'open' },
  'bag-case': { name: 'briefcase', make: briefcase, more: [0, 1], at: 'open' },
  'bag-shopping': { name: 'bag of groceries', make: shoppingBag, more: [0, 1], at: 'open' },
  'bag-cart': { name: 'shopping cart', make: shoppingCart, more: [0, 1], at: 'open' },
  'street': { name: 'fire hydrant', make: hydrant, more: [0, 1], at: 'open' },
  'street-mail': { name: 'mailbox', make: mailbox, more: [0, 1], at: 'wall' },
  'street-news': { name: 'newspaper box', make: newsBox, more: [0, 1], at: 'wall' },
  'street-meter': { name: 'parking meter', make: parkingMeter, more: [0, 1], at: 'open' },
  'street-scooter': { name: 'kick scooter', make: scooter, more: [0, 1], at: 'open' },
  'food-coffee': { name: 'giant cup of coffee', make: coffeeCup, more: [0, 1], at: 'top' },
  'food-donuts': { name: 'stack of donuts', make: donuts, more: [0, 1], at: 'top' },
  'food-hotdog': { name: 'giant hot dog', make: hotDog, more: [0, 1], at: 'open' },
  'food-noodles': { name: 'box of noodles', make: noodleBox, more: [0, 1], at: 'top' },
  'food-soda': { name: 'can of cheese soda', make: sodaCan, more: [0, 1], at: 'open' },
  'food-bagel': { name: 'giant bagel', make: bagel, more: [0, 1], at: 'open' },
  'found': { name: 'umbrella', make: umbrella, more: [0, 1], at: 'open' },
  'found-sock': { name: 'giant sock', make: giantSock, more: [0, 1], at: 'open' },
  'found-key': { name: 'giant key', make: giantKey, more: [0, 1], at: 'open' },
  'found-hat': { name: 'top hat', make: topHat, more: [0, 1], at: 'top' },
  'found-teddy': { name: 'lost teddy bear', make: T.teddy('#8fa8d6', '#e3ecfb'), more: [0, 1], at: 'open' },
  'found-boot': { name: 'rain boot', make: rainBoot, more: [0, 1], at: 'open' },
  'found-fish': { name: 'goldfish', make: fishbowl, more: [0, 1], at: 'top' },
  'found-clock': { name: 'alarm clock', make: alarmClock, more: [0, 1], at: 'open' },
  'music-guitar': { name: 'guitar', make: T.guitar(ORANGE), more: [0, 1], at: 'open' },
  'music-case': { name: 'guitar case', make: guitarCase, more: [0, 1], at: 'wall' },
  'music-sax': { name: 'saxophone', make: saxophone, more: [0, 1], at: 'open' },
  'music-buckets': { name: 'bucket drums', make: bucketDrums, more: [0, 1], at: 'open' },
  'music-accordion': { name: 'accordion', make: accordion, more: [0, 1], at: 'open' },
  'music-gramophone': { name: 'old record player', make: gramophone, more: [0, 1], at: 'open' },
  'rat': { name: 'cool rat', make: coolRat, more: [0, 1], at: 'open' },
  'rat-cheese': { name: 'piece of cheese', make: cheese, more: [0, 1], at: 'open' },
  'rat-pizza': { name: 'slice of pizza', make: pizzaSlice, more: [0, 1], at: 'open' },
  'rat-bed': { name: 'sardine tin bed', make: sardineBed, more: [0, 1], at: 'open' },
  'rat-caps': { name: 'stack of bottle caps', make: bottleCaps, more: [0, 1], at: 'open' },
  'rat-matches': { name: 'giant matchbox', make: matchbox, more: [0, 1], at: 'wall' },
  'rat-spool': { name: 'spool of thread', make: spool(PINK, '#8a2c55'), more: [0, 1], at: 'open' },
  'rat-ball': { name: 'disco ball', make: discoBall, more: [0, 1], at: 'open' },
  'critter-pigeon': { name: 'pigeon with a cap', make: pigeon, more: [0, 1], at: 'open' },
  'critter-gator': { name: 'sewer alligator', make: gator, more: [0, 1], at: 'open' },
  'critter-mole': { name: 'mole with a helmet', make: mole, more: [0, 1], at: 'open' },
  'critter-cat': { name: 'station cat', make: stationCat, more: [0, 1], at: 'open' },
  'tool': { name: 'giant wrench', make: wrench, more: [0, 1], at: 'open' },
  'tool-bolt': { name: 'giant bolt', make: bolt, more: [0, 1], at: 'open' },
  'tool-box': { name: 'toolbox', make: T.toolbox(RED), more: [0, 1], at: 'open' },
  'tool-wheel': { name: 'train wheel', make: trainWheel, more: [0, 1], at: 'wall' },
  'tool-lamp': { name: 'signal lamp', make: signalLamp, more: [0, 1], at: 'open' },
  'tool-handcar': { name: 'handcar', make: handcar, more: [0, 1], at: 'open' },
  'tool-drum': { name: 'oil drum', make: T.oilDrum(BLUE), more: [0, 1], at: 'open' },
  'control-button': { name: 'big red button', make: bigButton, more: [0, 1], at: 'open' },
  'control-lever': { name: 'switch', make: lever, more: [0, 1], at: 'open' },
  'control-phone': { name: 'big red phone', make: bigPhone, more: [0, 1], at: 'open' },
  'control-screen': { name: 'old computer', make: oldScreen, more: [0, 1], at: 'wall' },
  'ticket-validator': { name: 'ticket stamper', make: validator, more: [0, 1], at: 'wall' },
  'ticket-gumballs': { name: 'gumball machine', make: T.gumballs(TEAL), more: [0, 1], at: 'open' },
  'ticket-tokens': { name: 'pile of tokens', make: tokens, more: [0, 1], at: 'open' },
  'plant': { name: 'potted plant', make: T.plant(YELLOW), more: [0, 1], at: 'wall' },
  'plant-tree': { name: 'street tree', make: streetTree, more: [0, 1], at: 'open' },
  'plant-flowers': { name: 'bucket of tulips', make: flowerBucket, more: [0, 1], at: 'open' },
  'bin': { name: 'trash can', make: T.trashCan(GREEN, PINE), more: [0, 1], at: 'open' },
  'bin-recycle': { name: 'recycling bin', make: recycleBin, more: [0, 1], at: 'wall' },
  'bin-wet': { name: 'wet floor sign', make: T.wetFloor, more: [0, 1], at: 'open' },
  'bin-extinguisher': { name: 'fire extinguisher', make: T.extinguisher, more: [0, 1], at: 'open' },
  'cone': { name: 'traffic cone', make: T.trafficCone, more: [1, 2], at: 'open' },
  'cone-barrier': { name: 'road barrier', make: barrier, more: [0, 1], at: 'open' },
};

export default function subway() {
  const b = building(ROOMS, LINKS, { height: H, out: '#8b94a6' });
  const { box, cyl, ball, log, bump, facing, hang, rug, line } = b;
  const { lamppost, stall, lights } = outdoors(b);
  const loose = b.loose(THINGS);

  // Something flat and tall against a wall. tex: its front, n times next to each other. color: tints that front
  const cupboard = (x, z, dir, w, tex, { h = 2, d = 0.42, wood = DARK, top = WOOD, n = 1, color = '#ffffff' } = {}) => {
    const f = facing(x, z, dir);
    f.box(0, 0, 0, w, h, d, wood, { sides: { [f.front]: { tex, color, fit: [n, 1] } } });
    f.box(0, h, 0, w, 0.08, d, top);
  };
  // A long seat against a wall. n: for how many people
  const longSeat = (x, z, dir, w, n, base, seat, back) => {
    const f = facing(x, z, dir);
    f.box(0, 0, 0, w, 0.38, 0.5, base);
    f.box(0, 0.38, 0, w, 0.06, 0.5, seat, { sides: { 2: { ...seat, fit: [n, 1] }, [f.front]: seat.color === '#ffffff' ? base : seat.color } });
    f.box(0, 0.44, -0.2, w, 0.24, 0.1, back, { sides: { [f.front]: { ...back, fit: [n, 1] } } });
  };
  const bench = (x, z, dir, w) => {
    const f = facing(x, z, dir);
    f.box(0, 0, 0, w, 0.4, 0.46, DARK, { sides: { [f.front]: PRINT('benchfront', Math.round(w), 1) } });
    f.box(0, 0.4, 0, w + 0.04, 0.05, 0.48, WOOD, { sides: { 2: PRINT('benchslats', 1, 1) } });
  };
  // Lights on the ceiling
  const tube = (x, z, w = 1.4, d = 0.2) => box(x, H - 0.06, z, w, 0.06, d, glow('#fffbe6'), unseen);
  const lampshade = (x, z, y, color, r = 0.26) => {
    cyl(x, y, z, r, 0.2, color, { ...unseen, r2: 0.06, sides: 12 });
    cyl(x, y + 0.02, z, r * 0.6, 0.02, glow('#fff3c4'), { ...unseen, sides: 10 });
    cyl(x, y + 0.2, z, 0.012, H - y - 0.2, INK, { ...unseen, sides: 5 });
  };
  // A sign that hangs across the way, for people from both sides
  const overhead = (x, z, w, h, look) => {
    box(x, 2.86 - h, z, 0.07, h, w, INK, { ...unseen, sides: { 0: look, 1: look } });
    sides.forEach((a) => cyl(x, 2.86, z + a * w * 0.4, 0.012, H - 2.86, INK, { ...unseen, sides: 5 }));
  };

  // ---- the street corner, with the way into the station
  rug(4.75, 19.08, 9.34, 1.68, PRINT('cityroad', 2, 1), '#c3c9d2');
  hang(9.5, 17.3, 1, 2.5, 2.8, 0.56, 'subwaysign', PINE);
  [16.0, 18.6].forEach((z) => {
    ball(9.22, 2.62, z, 0.17, glow('#5fe08e'), unseen);
    box(9.36, 2.38, z, 0.2, 0.07, 0.07, PINE, unseen);
    cyl(9.22, 2.38, z, 0.06, 0.1, PINE, { ...unseen, sides: 8 });
  });
  stall(6.7, 15.28, 0, 2.0, {
    awning: 'redawning',
    sign: 'hotdogsign',
    front: picture('hotdogcart'),
    back: picture('hotdogmenu'),
    wood: RED,
    dark: STEEL,
    top: '#e8ecf0',
    goods: (f) => {
      f.box(-0.55, 0.91, 0.1, 0.66, 0.1, 0.42, STEEL, { ...unseen, sides: { 2: picture('hotdogtray') } });
      [[0.12, RED], [0.28, YELLOW], [0.44, GREEN]].forEach(([x, c]) => (f.cyl(x, 0.91, 0.2, 0.055, 0.2, c, unseen), f.cyl(x, 1.11, 0.2, 0.05, 0.09, c, { ...unseen, r2: 0.012 })));
      sides.forEach((a) => (f.log(a * 0.62, 0.21, 0.39, 0.21, 0.04, 'z', INK, unseen), f.log(a * 0.62, 0.21, 0.4, 0.12, 0.05, 'z', YELLOW, { ...unseen, cap: picture('wheelface') })));
    },
  });
  // A taxi
  const taxi = facing(6.35, 19.36, 2);
  taxi.box(0, 0.16, 0, 2.7, 0.5, 1.1, YELLOW, { sides: { [taxi.front]: picture('taxiside'), [taxi.back]: picture('taxiside'), 0: picture('taxiback'), 1: picture('taxinose') } });
  taxi.box(0.05, 0.66, 0, 1.5, 0.42, 0.84, YELLOW, { sides: { [taxi.front]: picture('taxiwindows'), [taxi.back]: picture('taxiwindows'), 0: picture('carglass'), 1: picture('carglass') } });
  taxi.box(0.05, 1.08, 0, 0.5, 0.15, 0.2, YELLOW, { ...unseen, sides: { [taxi.front]: lit('taxilight'), [taxi.back]: lit('taxilight') } });
  taxi.bump(0, 0, 0, 2.7, 0.16, 1.1);
  sides.forEach((a) => sides.forEach((c) => (taxi.log(a * 0.86, 0.22, c * 0.5, 0.22, 0.13, 'z', INK, unseen), taxi.log(a * 0.86, 0.22, c * 0.505, 0.11, 0.13, 'z', STEEL, unseen))));
  // A phone booth, and a pigeon who's making a call
  box(0.55, 0, 15.04, 0.92, 2.0, 0.92, RED, { sides: { 0: picture('phonebooth'), 4: picture('phonebooth') } });
  box(0.55, 2.0, 15.04, 0.94, 0.08, 0.92, '#b8322b');
  lamppost(3.3, 17.86, { color: PINE });
  // A traffic light
  cyl(0.95, 0, 18.0, 0.13, 0.1, NAVY, unseen);
  cyl(0.95, 0, 18.0, 0.05, 2.0, NAVY, { sides: 8 });
  box(0.95, 1.94, 18.0, 0.24, 0.74, 0.24, NAVY, unseen);
  [['#ff5147', 2.5], ['#ffc62e', 2.28], ['#4fe07a', 2.06]].forEach(([c, y]) => (ball(1.06, y, 18.0, 0.075, glow(c), unseen), ball(0.95, y, 18.11, 0.075, glow(c), unseen)));
  hang(4.2, 14.5, 0, 0.55, 1.35, 1.75, 'showposter', INK);
  hang(8.7, 14.5, 0, 0.7, 0.95, 1.35, 'pickleposter', PINE);
  hang(9.5, 15.35, 1, 0.75, 1.1, 1.3, 'linebullets', INK);
  loose('street', 4.6, 17.5);
  loose('street-mail', 0.5, 16.5, 3);
  loose('street-news', 3.36, 14.96);
  loose('street-meter', 4.1, 18.7, 2);
  loose('street-scooter', 1.9, 17.3, 1);
  loose('critter-pigeon', 2.9, 16.4);
  loose('bin', 8.6, 14.96);
  loose('plant-tree', 7.7, 17.3);
  loose('cone', 3.1, 19.2);
  loose('cone-barrier', 1.6, 19.2);
  loose('plant-flowers', 5.9, 16.8);
  loose('food-hotdog', 8.65, 19.1, 2);

  // ---- the ticket hall, where everybody starts
  [11.42, 13.18, 15.22, 16.98].forEach((x, i) => {
    const f = facing(x, 15.04);
    f.box(0, 0, 0, 0.3, 0.84, 0.92, STEEL, { sides: { [f.front]: picture('turnstile'), 0: PRINT('turnstileside', 1, 1), 1: PRINT('turnstileside', 1, 1) } });
    f.box(0, 0.84, 0, 0.34, 0.05, 0.94, PINE);
    const into = i % 2 ? -1 : 1;
    f.log(into * 0.3, 0.62, 0.1, 0.022, 0.34, 'x', STEEL, unseen);
    f.box(into * 0.24, 0.62, 0.1, 0.035, 0.24, 0.035, STEEL, { ...unseen, tilt: [2, into * -0.8] });
  });
  hang(14.2, 14.5, 0, 0.62, 1.55, 1.4, 'subwaymap', PINE);
  hang(14.2, 14.5, 0, 2.52, 4.9, 0.54, lit('departures'), INK);
  [[10.02, RED], [10.88, BLUE], [11.74, ORANGE]].forEach(([x, color]) => cupboard(x, 19.66, 2, 0.86, 'ticketmachine', { h: 1.92, d: 0.52, wood: color, top: INK, color }));
  cupboard(14.3, 19.5, 2, 1.8, 'photobooth', { h: 1.96, d: 0.84, wood: PURPLE, top: YELLOW });
  const booth = facing(18.31, 19.3, 2);
  booth.box(0, 0, 0, 2.22, 2.0, 1.24, PINE, { sides: { [booth.front]: picture('slothbooth'), 1: PRINT('boothside', 1, 1) } });
  booth.box(0, 2.0, 0, 2.22, 0.08, 1.24, BRASS);
  cupboard(19.195, 15.1, 1, 1.04, 'luggagelockers', { d: 0.45, wood: TEAL, top: '#ffffff' });
  bench(9.83, 15.32, 3, 1.4);
  hang(9.5, 15.32, 3, 0.85, 1.25, 1.35, 'mindthegap', YELLOW);
  hang(9.5, 18.85, 3, 0.75, 0.8, 1.2, 'noratsign', RED);
  hang(19.5, 17.95, 1, 1.05, 1.0, 1.0, 'cupsign', DARK);
  rug(14.3, 17.3, 2.6, 2.6, 'compassrose', BRASS);
  box(14.3, 2.44, 17.3, 0.56, 0.56, 0.56, INK, { ...unseen, sides: around(lit('stationclock')) });
  cyl(14.3, 3.0, 17.3, 0.03, 0.2, INK, { ...unseen, sides: 6 });
  [11.6, 17.4].forEach((x) => [16.4, 18.6].forEach((z) => tube(x, z)));
  loose('bag', 10.62, 14.96);
  loose('ticket-gumballs', 12.8, 19.5, 2);
  loose('plant', 15.7, 19.52, 2);
  loose('ticket-tokens', 16.62, 19.3, 2);
  loose('bag-cart', 16.6, 17.9, 3);
  loose('bin-wet', 17.6, 16.6);
  loose('bag-case', 10.46, 18.8, 3);
  loose('cone', 18.5, 17.9);

  // ---- the café
  const bar = facing(23.3, 19.6, 2);
  bar.box(0, 0, 0, 4.2, 0.9, 0.64, WOOD, { sides: { [bar.front]: PRINT('cafecounter', 3, 1) } });
  bar.box(0, 0.9, 0, 4.28, 0.05, 0.7, '#ffffff');
  bar.box(-1.45, 0.95, -0.02, 0.74, 0.44, 0.44, STEEL, { sides: { [bar.front]: picture('espresso') } });
  bar.box(0.05, 0.95, -0.02, 1.36, 0.38, 0.44, '#ffffff', { sides: { [bar.front]: lit('donutcase'), 2: '#d9f1f7' } });
  bar.box(1.3, 0.95, -0.02, 0.42, 0.28, 0.4, RED, { sides: { [bar.front]: picture('cashregister') } });
  [0, 1, 2].forEach((i) => bar.cyl(-0.86, 0.95 + i * 0.1, 0.1, 0.06, 0.11, ['#ffffff', TEAL, YELLOW][i], { ...unseen, r2: 0.075, sides: 10 }));
  bar.cyl(1.82, 0.95, 0, 0.03, 0.1, STEEL, unseen);
  bar.cyl(1.82, 1.04, 0, 0.19, 0.03, STEEL, unseen);
  bar.cyl(1.82, 1.07, 0, 0.16, 0.14, PINK, { ...unseen, cap: picture('icingpink') });
  hang(23.3, 20, 2, 1.6, 3.5, 1.1, 'cafemenu', DARK);
  cupboard(19.79, 19.0, 3, 1.84, 'coffeeshelf', { wood: DARK });
  cupboard(27.75, 18.1, 1, 2.0, 'magazinerack', { d: 0.34, wood: NAVY, top: NAVY });
  cupboard(27.55, 19.51, 1, 0.82, 'sodafridge', { d: 0.74, wood: BLUE, top: BLUE });
  const nook = facing(27.67, 15.5, 1);
  nook.box(0, 0, 0, 1.84, 0.36, 0.5, WOOD, { sides: { [nook.front]: PRINT('cafecounter', 2, 1) } });
  nook.box(0, 0.36, 0, 1.84, 0.08, 0.5, TEAL, { sides: { 2: PRINT('gingham', 3, 1, '#7fd6d0') } });
  [[21.6, 16.9, RED], [23.9, 17.1, TEAL], [25.9, 16.4, YELLOW]].forEach(([x, z, color], i) => {
    cyl(x, 0, z, 0.38, 0.66, color, { r2: 0.4 });
    cyl(x, 0.66, z, 0.44, 0.05, '#ffffff', { cap: picture('cafetable') });
    cyl(x - 0.12, 0.71, z + 0.1, 0.055, 0.1, '#ffffff', { ...unseen, cap: { tex: 'plain', color: '#6b3a22' } });
    cyl(x + 0.14, 0.71, z - 0.06, 0.12, 0.015, '#ffffff', unseen);
    cyl(x + 0.14, 0.725, z - 0.06, 0.085, 0.05, '#e0a052', { ...unseen, cap: picture(['icingblue', 'icingpink', 'icingchoco'][i]) });
    lampshade(x, z, 2.3, [TEAL, ORANGE, RED][i]);
  });
  hang(21.3, 14.5, 0, 0.6, 2.5, 1.65, 'coffeecat', DARK);
  hang(26.4, 14.5, 0, 0.7, 1.6, 1.55, 'donutposter', PINK);
  hang(19.5, 15.1, 3, 0.85, 0.8, 1.1, 'bagelsign', DARK);
  loose('seat-stool', 22.2, 18.86);
  loose('seat-stool', 24.4, 18.86);
  loose('seat-chair', 20.8, 16.9, 3);
  loose('seat-chair', 23.9, 16.28);
  loose('food-coffee', 26.3, 18.1);
  loose('food-bagel', 25.6, 15.0);
  loose('bin-recycle', 22.84, 14.96);
  loose('street-news', 20.46, 14.96);

  // ---- the passage, where people play music
  hang(0, 12.3, 3, 0.45, 3.5, 2.1, 'octopusband', TEAL);
  rug(1.75, 11.8, 2.4, 2.1, 'buskerrug', BRASS);
  const keys = facing(1.15, 10.29);
  keys.box(0, 0, 0, 1.3, 0.6, 0.4, INK, { sides: { [keys.front]: picture('synthstand') } });
  keys.box(0, 0.6, 0, 1.36, 0.08, 0.42, PURPLE, { sides: { 2: PRINT('sidekeys', 1, 1), [keys.front]: YELLOW } });
  hang(1.9, 10, 0, 1.1, 2.7, 1.3, 'notestaff', YELLOW);
  hang(4.35, 14.5, 2, 0.55, 2.5, 1.7, 'waysigns', PINE);
  hang(6, 10.78, 1, 0.7, 1.0, 1.4, 'walkposter', BLUE);
  hang(6, 13.8, 1, 0.8, 0.95, 1.2, 'pickleposter', PINE);
  [[1.6, 12.25], [4.4, 12.25]].forEach(([x, z]) => tube(x, z));
  loose('music-guitar', 0.55, 11.2, 3);
  loose('music-sax', 1.7, 11.4);
  loose('music-buckets', 1.2, 12.7);
  loose('music-accordion', 2.7, 12.3);
  loose('music-case', 0.46, 13.56, 3);
  loose('bin', 5.54, 14.04, 2);
  loose('critter-cat', 3.4, 13.3);
  loose('bag', 3.7, 14.04, 2);
  loose('seat', 5.5, 10.52, 1);

  // ---- the platform, with the train on the other side of the yellow line
  rug(18.2, 10.36, 19.5, 0.54, PRINT('bumpstrip', 30, 1), '#d99a12');
  [8.4, 12.0, 17.2, 22.9].forEach((x) => {
    box(x, 0, 11.7, 0.42, H, 0.42, PINE, { sides: around(picture('stationpillar')) });
    box(x, 0, 11.7, 0.5, 0.12, 0.5, '#174f37');
  });
  bench(9.0, 14.18, 2, 1.8);
  bench(18.9, 14.18, 2, 1.8);
  [[9.0, 1.05], [14.2, 1.3], [18.9, 1.05], [21.6, 2.12]].forEach(([x, y]) => hang(x, 14.5, 2, y, 2.4, 0.62, 'picklestreet', YELLOW));
  hang(21.7, 14.5, 2, 0.6, 2.9, 1.3, 'linemap', INK);
  hang(7.0, 14.5, 2, 0.5, 1.25, 1.7, 'cheeseposter', INK);
  hang(7.3, 10, 0, 0.55, 1.5, 1.6, 'notunnel', RED);
  hang(6, 10.78, 3, 0.75, 0.95, 1.3, 'mindthegap', YELLOW);
  hang(6, 13.85, 3, 0.75, 0.9, 1.3, 'showposter', INK);
  hang(28, 12.1, 1, 0.02, 1.8, 2.2, 'elevatordoors', STEEL);
  cupboard(26.55, 14.12, 2, 0.9, 'gummachine', { h: 1.92, d: 0.6, wood: PURPLE, top: INK });
  cupboard(27.46, 14.12, 2, 0.92, 'juicemachine', { h: 1.92, d: 0.6, wood: TEAL, top: INK });
  overhead(10.2, 12.6, 2.2, 0.46, picture('platformsign'));
  overhead(25.0, 12.6, 2.2, 0.46, picture('platformsign'));
  overhead(14.8, 12.6, 2.2, 0.42, lit('nexttrain'));
  overhead(20.0, 12.6, 2.2, 0.42, lit('nexttrain'));
  line(8.2, 26.4, 7).forEach((x) => tube(x, 13.3, 1.5, 0.18));
  loose('bag', 10.6, 14.04, 2);
  loose('ticket-validator', 14.2, 14.04, 2);
  loose('bag-duffel', 17.45, 14.04, 2);
  loose('ticket-validator', 22.6, 14.04, 2);
  loose('bag-case', 20.7, 14.04, 2);
  loose('plant', 25.5, 14.04, 2);
  loose('critter-pigeon', 10.0, 12.5, 3);
  loose('street-scooter', 14.8, 12.6, 1);
  loose('bin-wet', 24.6, 12.3);
  loose('rat', 19.8, 12.3);
  loose('cone', 12.0, 10.5);
  loose('seat', 16.2, 10.52);
  loose('found', 22.9, 10.62);
  loose('bin-recycle', 27.5, 10.46, 1);

  // ---- the tunnel
  rug(4.3, 8.0, 8.1, 2.2, PRINT('railtrack', 5, 1), '#4d5364');
  [7.35, 8.65].forEach((z) => box(4.45, 0.025, z, 7.9, 0.05, 0.07, STEEL, unseen));
  const buffer = facing(0.34, 8.0, 3);
  buffer.box(0, 0, 0, 2.3, 0.8, 0.52, RED, { sides: { [buffer.front]: PRINT('bufferstripes', 2, 1) } });
  buffer.box(0, 0.8, 0, 2.34, 0.05, 0.54, '#ffffff');
  sides.forEach((a) => (buffer.log(a * 0.65, 0.5, 0.29, 0.17, 0.08, 'z', INK), buffer.ball(a * 0.65, 1.0, 0, 0.09, glow('#ff5147'), unseen), buffer.cyl(a * 0.65, 0.85, 0, 0.06, 0.08, INK, unseen)));
  cupboard(7.6, 9.71, 2, 1.4, 'electricbox', { wood: GRAY, top: INK });
  const signal = facing(5.35, 6.2);
  signal.box(0, 0, 0, 0.36, 1.66, 0.24, INK, { sides: { [signal.front]: picture('signalface') } });
  [['#ff5147', 1.42], ['#ffc62e', 1.16], ['#4fe07a', 0.9]].forEach(([c, y]) => signal.cyl(0, y - 0.09, 0.1, 0.09, 0.05, glow(c), { ...unseen, tilt: [0, Math.PI / 2] }));
  log(4.25, 2.72, 6.22, 0.09, 8.3, 'x', ORANGE, unseen);
  log(4.25, 2.95, 6.18, 0.06, 8.3, 'x', TEAL, unseen);
  log(4.25, 2.82, 9.79, 0.1, 8.3, 'x', '#8a94a8', unseen);
  line(1.2, 7.4, 4).forEach((x) => {
    box(x, 2.72, 6.22, 0.1, 0.22, 0.22, '#c25f1c', unseen);
    box(x, 2.3, 9.88, 0.34, 0.16, 0.08, glow('#ffe39a'), unseen);
  });
  [2.2, 6.2].forEach((x) => tube(x, 8.0, 0.9, 0.24));
  hang(2.0, 10, 2, 0.5, 2.3, 1.7, 'graffitirat', null);
  hang(0, 8.0, 3, 1.15, 2.4, 1.3, 'tunnelart', null);
  loose('critter-gator', 1.9, 8.1, 3);
  loose('tool-handcar', 5.2, 8.0);
  loose('critter-mole', 0.62, 9.42, 3);
  loose('cone-barrier', 1.0, 6.56);
  loose('tool-drum', 2.5, 9.54, 2);
  loose('tool-lamp', 6.2, 6.46);

  // ---- the new train car
  const cab = facing(8.85, 6.6, 3);
  cab.box(0, 0, 0, 1.04, 0.82, 0.54, NAVY, { sides: { [cab.front]: picture('cabfront') } });
  cab.box(0, 0.82, 0, 1.04, 0.05, 0.54, NAVY, { sides: { 2: picture('drivepanel') } });
  cab.cyl(0.3, 0.87, 0, 0.02, 0.16, STEEL, unseen);
  cab.ball(0.3, 1.05, 0, 0.05, RED, unseen);
  hang(8.5, 6.62, 3, 1.15, 0.95, 0.85, lit('tunnelview'), NAVY);
  const SEAT = { tex: 'trainseats', color: '#ffffff' };
  const BACK = { tex: 'trainbacks', color: '#ffffff' };
  longSeat(12.0, 6.33, 0, 4.2, 8, GRAY, SEAT, BACK);
  longSeat(12.0, 9.67, 2, 1.5, 3, GRAY, SEAT, BACK);
  longSeat(16.1, 9.67, 2, 3.2, 6, GRAY, SEAT, BACK);
  [12.0, 16.4].forEach((x) => cyl(x, 0, 8.0, 0.03, H, YELLOW, { sides: 8 }));
  [6.95, 9.05].forEach((z) => {
    log(13.2, 2.42, z, 0.018, 8.4, 'x', STEEL, { ...unseen, sides: 6 });
    line(9.6, 16.8, 10).forEach((x) => (box(x, 2.18, z, 0.035, 0.24, 0.02, INK, unseen), box(x, 2.06, z, 0.15, 0.12, 0.03, RED, unseen)));
  });
  [[10.7, 6, 0, 'carad1'], [13.1, 6, 0, 'carad2'], [12.0, 10, 2, 'carad3'], [16.1, 10, 2, 'carad1'], [16.9, 6, 0, 'carad3']].forEach(([x, z, dir, tex]) => hang(x, z, dir, 2.5, tex === 'carad3' ? 1.5 : 2.2, 0.5, tex, '#ffffff'));
  hang(18, 8.0, 1, 2.3, 1.7, 0.36, lit('carstops'), INK);
  line(9.8, 16.8, 4).forEach((x) => tube(x, 8.0, 1.5, 0.3));
  loose('seat', 9.1, 9.4);
  loose('bag', 16.5, 6.46);
  loose('bag-shopping', 17.54, 6.46);
  loose('found', 10.3, 7.7);
  loose('music-accordion', 13.4, 7.7);
  loose('food-noodles', 14.9, 8.4);

  // ---- the old train car
  [19.35, 21.15, 22.9].forEach((x, i) => {
    box(x, 0, 6.44, 0.9, 0.68, 0.72, '#ffffff', { sides: around(PRINT('dinercloth', 2, 1)) });
    box(x, 0.68, 6.44, 0.96, 0.04, 0.74, '#ffffff', { sides: { 2: picture('dinertop') } });
    cyl(x + 0.28, 0.72, 6.26, 0.05, 0.05, BRASS, unseen);
    cyl(x + 0.28, 0.77, 6.26, 0.1, 0.13, glow('#ffd98a'), { ...unseen, r2: 0.06 });
    if (i !== 1) cyl(x - 0.26, 0.72, 6.3, 0.035, 0.12, TEAL, unseen);
    if (i !== 1) ball(x - 0.26, 0.9, 6.3, 0.07, [RED, 0, YELLOW][i], unseen);
  });
  const LEATHER = { tex: 'redleather', color: '#ffffff' };
  longSeat(23.2, 9.67, 2, 4.0, 5, DARK, LEATHER, LEATHER);
  const buffet = facing(27.61, 7.38, 1);
  buffet.box(0, 0, 0, 2.6, 0.88, 0.62, DARK, { sides: { [buffet.front]: PRINT('buffetfront', 3, 1) } });
  buffet.box(0, 0.88, 0, 2.64, 0.06, 0.66, BRASS);
  buffet.cyl(-0.85, 0.94, 0, 0.2, 0.03, '#ffffff', unseen);
  buffet.cyl(-0.85, 0.97, 0, 0.16, 0.16, '#fbe3c0', { ...unseen, cap: { tex: 'plain', color: '#ffffff' } });
  buffet.ball(-0.85, 1.15, 0, 0.045, RED, unseen);
  [[0.35, GREEN], [0.52, '#7a2f3a'], [0.69, TEAL]].forEach(([x, c]) => (buffet.cyl(x, 0.94, -0.08, 0.055, 0.2, c, unseen), buffet.cyl(x, 1.14, -0.08, 0.022, 0.1, c, unseen)));
  buffet.cyl(1.05, 0.94, 0.02, 0.13, 0.26, BRASS, { ...unseen, r2: 0.09 });
  hang(28, 7.38, 1, 1.3, 2.3, 1.1, 'buffetshelf', BRASS);
  [20.4, 23.2, 26.0].forEach((x) => {
    cyl(x, 2.9, 8.0, 0.09, 0.3, BRASS, unseen);
    [0, 1].forEach((k) => box(x, 2.86, 8.0, 1.3, 0.025, 0.16, WOOD, { ...unseen, tilt: [1, 0.4 + (k * Math.PI) / 2] }));
    ball(x, 2.82, 8.0, 0.1, glow('#fff0b8'), unseen);
  });
  // Suitcases on a rack above the windows
  [6.3, 9.7].forEach((z) => box(z < 8 ? 21.2 : 23.2, 2.42, z, z < 8 ? 4.6 : 4.2, 0.04, 0.4, BRASS, unseen));
  [[19.6, 6.3, 0.7, RED], [20.5, 6.3, 0.5, '#4a86cc'], [21.9, 6.3, 0.8, BROWN], [22.8, 6.3, 0.5, GREEN], [21.8, 9.7, 0.7, ORANGE], [22.9, 9.7, 0.55, PURPLE], [24.3, 9.7, 0.75, TEAL]].forEach(([x, z, w, c]) => {
    box(x, 2.46, z, w, 0.32, 0.34, c, unseen);
    sides.forEach((a) => box(x + a * w * 0.28, 2.46, z, 0.05, 0.325, 0.345, CREAM, unseen));
  });
  loose('seat-chair', 19.35, 7.12, 2);
  loose('seat-chair', 21.15, 7.12, 2);
  loose('seat-chair', 22.9, 7.12, 2);
  loose('plant', 18.46, 6.46);
  loose('music-gramophone', 26.3, 6.46);
  loose('bag-case', 18.46, 9.54, 3);
  loose('found-hat', 24.9, 8.2);

  // ---- the control room
  const desk = facing(3.2, 0.43);
  desk.box(0, 0, 0, 4.6, 0.62, 0.7, NAVY, { sides: { [desk.front]: PRINT('consolefront', 3, 1) } });
  desk.box(0, 0.62, 0, 4.66, 0.06, 0.74, INK, { sides: { 2: PRINT('controlbuttons', 2, 1) } });
  hang(3.2, 0, 0, 0.98, 4.8, 1.85, lit('trackboard'), INK);
  const island = facing(3.2, 3.05);
  island.box(0, 0, 0, 2.0, 0.66, 0.8, STEEL, { sides: { [island.front]: PRINT('consolefront', 1, 1), [island.back]: PRINT('consolefront', 1, 1) } });
  island.box(0, 0.66, 0, 2.08, 0.05, 0.86, WOOD);
  sides.forEach((a) => {
    island.box(a * 0.5, 0.71, -0.14, 0.2, 0.06, 0.16, INK, unseen);
    island.box(a * 0.5, 0.77, -0.14, 0.72, 0.42, 0.07, INK, { sides: { [island.front]: lit(a > 0 ? 'screenmap' : 'screengame') } });
    island.box(a * 0.5, 0.71, 0.2, 0.5, 0.025, 0.18, '#ffffff', { ...unseen, sides: { 2: PRINT('typekeys', 1, 1) } });
  });
  cupboard(0.33, 3.2, 3, 2.7, 'serverrack', { d: 0.5, wood: INK, top: INK, n: 3 });
  const snacks = facing(0.75, 5.66, 2);
  snacks.box(0, 0, 0, 1.34, 0.64, 0.5, WOOD, { sides: { [snacks.front]: PRINT('smalldrawers', 2, 1, '#e6b97c') } });
  snacks.box(0, 0.64, 0, 1.34, 0.05, 0.52, '#ffffff');
  snacks.cyl(-0.3, 0.69, 0, 0.1, 0.2, INK, { ...unseen, r2: 0.08 });
  [[0.05, RED], [0.25, YELLOW], [0.44, TEAL]].forEach(([x, c]) => snacks.cyl(x, 0.69, 0.05, 0.05, 0.1, c, unseen));
  hang(6.5, 4.5, 1, 0.75, 2.4, 1.5, 'funnyclocks', INK);
  hang(5.15, 6, 2, 0.6, 1.9, 1.6, 'timetable', TEAL);
  hang(1.2, 6, 2, 1.1, 1.3, 1.0, 'bestdriver', BRASS);
  [2.0, 4.6].forEach((x) => [1.9, 4.4].forEach((z) => tube(x, z, 1.0, 0.2)));
  loose('seat-office', 3.2, 1.66, 2);
  loose('seat-office', 3.2, 3.98, 2);
  loose('control-lever', 1.6, 1.6, 3);
  loose('control-button', 5.45, 3.6);
  loose('control-phone', 4.7, 5.04);
  loose('control-screen', 6.04, 5.54, 1);
  loose('bin', 6.04, 0.5, 1);
  loose('plant', 0.5, 0.5);

  // ---- the workshop
  const nose = facing(10.3, 0.6);
  nose.box(0, 0, 0, 2.6, 1.98, 1.04, TEAL, { sides: { [nose.front]: picture('sleepytrain'), 0: PRINT('trainflank', 1, 1), 1: PRINT('trainflank', 1, 1) } });
  nose.box(0, 1.98, 0, 2.62, 0.08, 1.06, '#ffffff');
  const vise = facing(13.6, 1.28, 1);
  vise.box(0, 0, 0, 2.4, 0.64, 0.64, WOOD, { sides: { [vise.front]: PRINT('smalldrawers', 3, 1, '#e6b97c') } });
  vise.box(0, 0.64, 0, 2.4, 0.06, 0.66, DARK);
  vise.box(-0.7, 0.7, 0.12, 0.2, 0.14, 0.2, BLUE, unseen);
  vise.log(-0.7, 0.79, 0.24, 0.018, 0.26, 'x', STEEL, unseen);
  vise.box(0.35, 0.7, 0.05, 0.4, 0.04, 0.09, RED, { ...unseen, tilt: [1, 0.5] });
  vise.cyl(0.85, 0.7, 0.0, 0.07, 0.15, YELLOW, unseen);
  hang(14, 1.28, 1, 0.95, 2.2, 1.45, 'toolboard', WOOD);
  cupboard(11.9, 5.71, 2, 1.8, 'sparesshelf', { wood: NAVY, top: YELLOW });
  const cans = facing(7.26, 0.3);
  cans.box(0, 0, 0, 1.36, 0.94, 0.44, DARK, { sides: { [cans.front]: picture('paintcans') } });
  cans.box(0, 0.94, 0, 1.36, 0.05, 0.44, WOOD);
  [[-0.4, RED], [-0.08, YELLOW], [0.24, BLUE]].forEach(([x, c]) => cans.cyl(x, 0.99, 0, 0.11, 0.17, STEEL, { ...unseen, cap: { tex: 'plain', color: c } }));
  // A pair of wheels that's waiting for a train
  sides.forEach((a) => {
    log(10.2 + a * 0.52, 0.46, 3.3, 0.44, 0.13, 'x', GRAY, { ...unseen, cap: picture('wheelface') });
    log(10.2 + a * 0.42, 0.46, 3.3, 0.47, 0.05, 'x', '#5c6675', unseen);
    box(10.2 + a * 0.2, 0, 3.3, 0.2, 0.34, 0.7, YELLOW, unseen);
  });
  log(10.2, 0.46, 3.3, 0.08, 1.4, 'x', RED, unseen);
  bump(10.2, 0, 3.3, 1.16, 0.9, 0.72);
  hang(6.5, 4.55, 3, 0.65, 2.2, 1.6, 'partsposter', YELLOW);
  // The crane
  box(10.2, 2.98, 3.3, 6.2, 0.13, 0.18, YELLOW, unseen);
  box(8.6, 2.86, 3.3, 0.4, 0.13, 0.3, INK, unseen);
  cyl(8.6, 2.36, 3.3, 0.02, 0.5, STEEL, { ...unseen, sides: 6 });
  box(8.6, 2.2, 3.3, 0.16, 0.18, 0.1, RED, unseen);
  [[0, 2.12], [0.05, 2.08], [0.09, 2.13]].forEach(([x, y]) => ball(8.6 + x, y, 3.3, 0.035, STEEL, unseen));
  [8.4, 12.2].forEach((x) => [1.8, 4.6].forEach((z) => tube(x, z)));
  loose('tool-wheel', 8.95, 5.54, 2);
  loose('tool', 8.2, 2.1);
  loose('tool-bolt', 8.3, 4.1);
  loose('tool-box', 12.2, 2.5);
  loose('tool-drum', 13.54, 5.54, 1);
  loose('tool-lamp', 12.45, 0.7);
  loose('cone', 9.6, 2.0);
  loose('bin-extinguisher', 6.95, 4.85, 3);
  loose('seat', 11.9, 4.0, 1);

  // ---- the lost and found
  cupboard(15.28, 0.29, 0, 2.4, 'lostshelf1');
  cupboard(17.68, 0.29, 0, 2.4, 'lostshelf2');
  const claim = facing(17.3, 3.4);
  claim.box(0, 0, 0, 2.2, 0.8, 0.64, WOOD, { sides: { [claim.front]: picture('lostdesk'), [claim.back]: PRINT('smalldrawers', 3, 1, '#e6b97c') } });
  claim.box(0, 0.8, 0, 2.28, 0.06, 0.72, DARK);
  claim.cyl(0.6, 0.86, 0.1, 0.07, 0.02, INK, unseen);
  claim.ball(0.6, 0.88, 0.1, 0.06, BRASS, unseen);
  claim.box(-0.5, 0.86, 0.02, 0.42, 0.05, 0.3, RED, { ...unseen, sides: { 2: '#fffdf3' } });
  claim.ball(0.0, 0.96, -0.08, 0.1, PINK, unseen);
  sides.forEach((a) => claim.ball(a * 0.07, 1.07, -0.08, 0.04, PINK, unseen));
  hang(17.75, 6, 2, 0.95, 2.6, 1.3, 'hatrack', WOOD);
  hang(20.5, 4.1, 1, 0.6, 1.9, 1.7, 'missingsock', RED);
  hang(14, 1.95, 3, 0.75, 1.9, 1.5, 'keyhooks', DARK);
  // Suitcases nobody came back for
  box(19.86, 0, 5.6, 1.12, 0.36, 0.64, BROWN, { sides: { 1: picture('oldtrunk'), 5: PRINT('oldtrunk', 2, 1) } });
  box(20.0, 0.36, 5.62, 0.84, 0.28, 0.58, TEAL, { sides: { 5: picture('casestickers') } });
  box(20.08, 0.64, 5.64, 0.6, 0.2, 0.5, RED);
  [16.0, 18.6].forEach((x) => [1.9, 4.4].forEach((z) => tube(x, z)));
  loose('found', 15.3, 2.7);
  loose('found-sock', 16.6, 1.6);
  loose('found-fish', 18.3, 1.9);
  loose('found-boot', 19.5, 3.4, 1);
  loose('found-teddy', 18.9, 4.9, 2);
  loose('found-key', 17.0, 5.3, 2);
  loose('found-clock', 19.75, 0.6);
  loose('bag-duffel', 15.0, 1.3);

  // ---- the rats' disco
  box(24.4, 0, 0.84, 4.0, 0.2, 1.52, INK, { sides: { 0: PRINT('stagelights', 2, 1), 1: PRINT('stagelights', 2, 1), 2: PRINT('stagetop', 4, 2), 4: { ...lit('stagelights'), fit: [5, 1] } } });
  const decks = facing(24.4, 0.46, 0, 0.2);
  decks.box(0, 0, 0, 1.8, 0.66, 0.76, INK, { sides: { [decks.front]: picture('cassette') } });
  decks.box(0, 0.66, 0, 1.86, 0.05, 0.8, PURPLE);
  sides.forEach((a) => decks.cyl(a * 0.58, 0.71, 0.14, 0.2, 0.03, INK, { ...unseen, cap: picture('gramodisc') }));
  decks.box(0, 0.71, 0.2, 0.42, 0.05, 0.24, STEEL, { ...unseen, sides: { 2: PRINT('typekeys', 1, 1) } });
  // The DJ
  decks.ball(0, 0.94, -0.14, 0.24, '#8d93a6');
  decks.ball(0, 1.26, -0.12, 0.17, '#8d93a6');
  decks.cyl(0, 1.2, 0.03, 0.09, 0.15, '#8d93a6', { ...unseen, r2: 0.03, tilt: [0, Math.PI / 2] });
  decks.ball(0, 1.26, 0.19, 0.035, PINK, unseen);
  sides.forEach((a) => {
    decks.cyl(a * 0.14, 1.36, -0.16, 0.11, 0.035, '#ffb3c1', { ...unseen, tilt: [0, Math.PI / 2] });
    decks.box(a * 0.07, 1.27, 0.01, 0.12, 0.07, 0.03, glow('#53e0ff'), unseen);
    decks.log(a * 0.175, 1.24, -0.12, 0.08, 0.06, 'x', YELLOW, unseen);
    decks.ball(a * 0.26, 0.82, 0.06, 0.07, '#8d93a6', { ...unseen, squash: 0.8 });
  });
  decks.box(0, 1.42, -0.12, 0.34, 0.035, 0.06, YELLOW, unseen);
  sides.forEach((a) => {
    const f = facing(24.4 + a * 1.6, 0.42, 0, 0.2);
    f.box(0, 0, 0, 0.66, 1.36, 0.66, INK, { sides: { [f.front]: picture('ratspeaker') } });
  });
  hang(24.4, 0, 0, 1.75, 2.4, 1.0, lit('ratdisco'), PINK);
  rug(24.3, 3.7, 3.9, 2.7, lit('dancetiles'), INK);
  ball(24.3, 2.52, 3.7, 0.34, { tex: 'mirrortiles', color: '#ffffff', fit: [3, 1.5] }, { ...unseen, sides: 16 });
  cyl(24.3, 2.84, 3.7, 0.02, H - 2.84, STEEL, { ...unseen, sides: 6 });
  const match = facing(27.62, 4.92, 1);
  match.box(0, 0, 0, 2.0, 0.8, 0.6, BROWN, { sides: { [match.front]: picture('matchbar') } });
  match.box(0, 0.8, 0, 2.0, 0.06, 0.62, '#f1d9ad');
  [[-0.6, PINK], [-0.3, LIME], [0.1, TEAL], [0.5, ORANGE]].forEach(([x, c], i) => {
    match.cyl(x, 0.86, 0.05, 0.05, 0.13, glow(c), { ...unseen, r2: 0.07 });
    match.box(x + 0.03, 0.96, 0.05, 0.015, 0.16, 0.015, '#ffffff', { ...unseen, tilt: [2, i % 2 ? 0.3 : -0.3] });
  });
  const sponge = facing(21.42, 5.6, 2);
  sponge.box(0, 0, 0, 1.68, 0.36, 0.64, { tex: 'sponge', color: '#ffffff', fit: [2, 1] }, { sides: { 0: PRINT('sponge', 1, 1), 1: PRINT('sponge', 1, 1) } });
  sponge.box(0, 0.36, -0.22, 1.68, 0.32, 0.2, GREEN);
  cyl(21.3, 0, 4.0, 0.4, 0.4, PRINT('cheeserind', 3, 1), { cap: picture('cheesetop') });
  [[0.12, 0.1, TEAL], [-0.14, -0.05, PINK]].forEach(([x, z, c]) => cyl(21.3 + x, 0.4, 4.0 + z, 0.05, 0.13, glow(c), { ...unseen, r2: 0.07 }));
  hang(20.5, 4.35, 3, 0.75, 1.9, 1.5, lit('neoncheese'), INK);
  hang(28, 4.92, 1, 1.15, 1.8, 1.5, lit('neonrat'), INK);
  hang(28, 1.7, 1, 0.55, 1.6, 1.8, 'goldenrat', BRASS);
  hang(21.4, 0, 0, 0.6, 1.3, 1.7, 'ratposter', PINK);
  hang(26.75, 6, 2, 1.05, 1.9, 0.8, lit('squeaksign'), INK);
  lights('x', 3.0, 20.9, 27.6, 3.0, 13);
  lights('x', 5.4, 20.9, 27.6, 3.0, 13);
  [[21.6, 2.0, PINK], [27.0, 2.0, '#53e0ff'], [22.4, 5.2, LIME], [26.2, 5.2, ORANGE]].forEach(([x, z, c]) => {
    cyl(x, H - 0.34, z, 0.13, 0.22, INK, { ...unseen, r2: 0.08, sides: 10 });
    cyl(x, H - 0.36, z, 0.11, 0.02, glow(c), { ...unseen, sides: 10 });
    cyl(x, H - 0.12, z, 0.02, 0.12, INK, { ...unseen, sides: 6 });
  });
  loose('rat', 22.4, 2.9, 3);
  loose('rat-cheese', 21.44, 0.72);
  loose('rat-pizza', 23.3, 3.8);
  loose('rat-ball', 25.2, 3.4);
  loose('rat-bed', 26.6, 2.5, 1);
  loose('rat-matches', 27.46, 1.0, 1);
  loose('rat-caps', 23.0, 5.04);
  loose('rat-spool', 26.4, 4.0);
  loose('food-soda', 26.5, 5.4);
  loose('music-case', 27.46, 2.9, 1);

  scenery(b, b.R);
  return b.map({
    id: 'subway',
    where: 'the subway',
    ceiling: '#f7f4ea',
    things: THINGS,
    sky: { top: '#58b4ec', low: '#eef7fb' },
    light: { above: '#ffffff', below: '#dcdfe6', soft: 2.2, sun: '#fff1d2', bright: 1.3 },
    // Everybody starts in the ticket hall, in front of the way to the trains.
    spawn: { x: 12.3, z: 17.3, yaw: 0 },
    cams: [
      { name: 'Ticket hall', at: [10.1, 2.9, 18.3], to: [15.0, 0.4, 16.9] },
      { name: 'Ticket hall 2', at: [18.7, 2.9, 15.8], to: [13.8, 0.4, 18.0] },
      { name: 'Street corner', at: [9.0, 2.9, 18.8], to: [4.2, 0.4, 16.8] },
      { name: 'Street corner 2', at: [0.4, 2.9, 16.4], to: [5.4, 0.4, 17.3] },
      { name: 'Café', at: [20.0, 2.9, 15.0], to: [24.2, 0.4, 18.2] },
      { name: 'Passage', at: [5.5, 2.9, 14.0], to: [2.0, 0.4, 11.8] },
      { name: 'Platform', at: [6.6, 2.9, 14.0], to: [12.0, 0.4, 11.8] },
      { name: 'Platform 2', at: [27.4, 2.9, 12.6], to: [21.4, 0.4, 12.2] },
      { name: 'Tunnel', at: [8.0, 2.6, 8.4], to: [3.4, 0.4, 7.9] },
      { name: 'New train car', at: [8.9, 2.8, 8.4], to: [13.6, 0.4, 7.9] },
      { name: 'Old train car', at: [18.6, 2.7, 9.4], to: [23.2, 0.4, 7.4] },
      { name: 'Control room', at: [6.0, 2.9, 5.5], to: [2.8, 0.5, 2.2] },
      { name: 'Workshop', at: [7.1, 2.9, 5.5], to: [10.8, 0.5, 2.2] },
      { name: 'Lost and found', at: [19.9, 2.9, 5.4], to: [16.6, 0.5, 2.2] },
      { name: 'Rats’ disco', at: [27.4, 2.9, 5.5], to: [23.6, 0.5, 2.6] },
      { name: 'Rats’ disco 2', at: [21.1, 2.9, 5.0], to: [24.8, 0.5, 2.4] },
    ],
  });
}

// What's behind the walls: the city, with its skyscrapers, a train up on its bridge, and an airplane
function scenery({ box, cyl, ball, roof, line }, R) {
  const far = { far: true };
  const top = H + 0.12;
  Object.values(R).forEach((r) => !r.open && box((r.x0 + r.x1) / 2, H + 0.06, (r.z0 + r.z1) / 2, r.x1 - r.x0, 0.06, r.z1 - r.z0, '#aab3c0', far));
  // The station building, over the ticket hall and the café
  box(18.75, top, 17.25, 18.3, 1.1, 5.3, '#ffffff', { ...far, sides: { 0: PRINT('stationstone', 2, 0.35), 1: PRINT('stationstone', 2, 0.35), 4: PRINT('stationstone', 6, 0.35), 5: PRINT('stationstone', 6, 0.35) } });
  box(18.75, top + 1.1, 17.25, 18.7, 0.2, 5.7, '#ffffff', far);
  roof(18.75, top + 1.3, 17.25, 18.5, 1.7, 5.5, 'x', { tex: 'rooftiles', color: '#5fc39a', fit: [12, 2] }, { ...far, end: '#ffffff' });
  box(10.6, top + 1.3, 17.25, 2.0, 3.0, 2.0, '#ffffff', { ...far, sides: around(PRINT('stationstone', 1, 1)) });
  box(10.6, top + 4.3, 17.25, 2.3, 0.18, 2.3, PINE, far);
  box(10.6, top + 4.48, 17.25, 1.7, 1.7, 1.7, '#ffffff', { ...far, sides: around(picture('stationclock')) });
  cyl(10.6, top + 6.18, 17.25, 1.05, 1.4, '#3f9b78', { ...far, sides: 4, r2: 0.04 });

  // Skyscrapers. windows: across and up
  const tower = (x, z, w, d, h, tex, color, windows, hat = null) => {
    const look = (n) => ({ tex, color, fit: [n, windows] });
    box(x, -0.3, z, w, h + 0.3, d, color, { ...far, sides: { 0: look(Math.max(1, Math.round(d / 2.6))), 1: look(Math.max(1, Math.round(d / 2.6))), 4: look(Math.max(1, Math.round(w / 2.6))), 5: look(Math.max(1, Math.round(w / 2.6))), 2: '#8f98a6' } });
    box(x, h, z, w + 0.3, 0.3, d + 0.3, '#f3efe4', far);
    if (hat === 'tank') {
      [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].forEach(([a, c]) => box(x + a, h + 0.3, z + c, 0.12, 1.0, 0.12, '#5b4636', far));
      cyl(x, h + 1.3, z, 0.95, 1.5, '#a8683c', { ...far, sides: 12 });
      cyl(x, h + 2.8, z, 1.1, 0.7, '#7a4a2e', { ...far, sides: 12, r2: 0.05 });
    }
    if (hat === 'steps') {
      box(x, h + 0.3, z, w * 0.66, 2.0, d * 0.66, color, { ...far, sides: around({ tex, color, fit: [1, 1] }) });
      box(x, h + 2.3, z, w * 0.36, 1.4, d * 0.36, color, far);
      cyl(x, h + 3.7, z, 0.12, 3.0, STEEL, { ...far, r2: 0.02, sides: 6 });
    }
  };
  const low = (x, z, w, d, h, ...more) => {
    // On top of the rooms: it can't start any lower than their roof.
    const look = { tex: more[0], color: more[1], fit: [Math.max(1, Math.round(w / 2.6)), more[2]] };
    box(x, top, z, w, h, d, more[1], { ...far, sides: { ...around(look), 2: '#8f98a6' } });
    box(x, top + h, z, w + 0.3, 0.28, d + 0.3, '#f3efe4', far);
  };
  low(2.6, 11.6, 4.8, 4.6, 7.4, 'brickhouse', '#ffffff', 3);
  low(7.4, 11.0, 4.2, 4.6, 10.2, 'glasstower', '#8fc4ea', 4);
  low(12.6, 9.6, 5.4, 5.4, 6.2, 'brickhouse', '#ffd9a8', 2);
  low(18.6, 9.0, 5.0, 5.4, 9.0, 'decotower', '#ffffff', 3);
  low(24.6, 9.4, 5.6, 5.6, 6.8, 'brickhouse', '#d8c6f0', 3);
  [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].forEach(([a, c]) => box(12.6 + a, top + 6.48, 9.6 + c, 0.12, 1.0, 0.12, '#5b4636', far));
  cyl(12.6, top + 7.48, 9.6, 0.95, 1.5, '#a8683c', { ...far, sides: 12 });
  cyl(12.6, top + 8.98, 9.6, 1.1, 0.7, '#7a4a2e', { ...far, sides: 12, r2: 0.05 });
  [[-6.6, 3, 6, 7, 13, 'decotower', '#ffe3b8', 5, 'steps'], [-6.4, 11, 5.4, 6, 8.5, 'brickhouse', '#ffb9a8', 3, 'tank'], [-6.2, 18.6, 5, 6.4, 11, 'glasstower', '#9fe0d0', 4], [-13, 8, 6, 8, 19, 'glasstower', '#a9b8f0', 7], [-13, 18, 6, 7, 15, 'brickhouse', '#ffe08a', 5, 'tank'], [4, -6, 7, 6, 17, 'glasstower', '#8fc4ea', 6], [13, -7, 7, 7, 22, 'decotower', '#ffffff', 7, 'steps'], [23, -6, 7, 6, 15, 'brickhouse', '#ffc2b0', 5, 'tank'], [33.6, 2, 6, 7, 18, 'glasstower', '#b7e6a8', 6], [33.4, 11, 5.6, 7, 11, 'brickhouse', '#a8d0ff', 4, 'tank'], [33.6, 19.4, 6, 7, 14, 'decotower', '#ffd0e0', 5]].forEach((t) => tower(...t));
  // Across the street
  [[-0.5, 29.6, 6, 5, 9.5, 'brickhouse', '#ffb9a8', 3, 'tank'], [6.4, 30, 6.4, 5, 12.5, 'glasstower', '#ffd98a', 4], [13.4, 29.6, 6, 5, 8, 'brickhouse', '#b8e0c8', 3], [20.4, 30, 6.6, 5, 15, 'decotower', '#ffffff', 5, 'steps'], [27.6, 29.6, 6, 5, 10, 'brickhouse', '#ffe08a', 3, 'tank'], [-8, 30, 6, 6, 14, 'glasstower', '#9fd0f0', 5]].forEach((t) => tower(...t));
  // Streets with cars
  box(14, -0.36, 10, 130, 0.05, 130, '#8f98a6', far);
  box(14, -0.3, 23.6, 130, 0.04, 5.4, '#5c6675', far);
  line(-40, 68, 28).forEach((x) => box(x, -0.26, 23.6, 1.7, 0.02, 0.2, YELLOW, far));
  [[-3, 22.4, YELLOW], [10, 24.8, RED], [19, 22.4, TEAL], [31, 24.8, YELLOW]].forEach(([x, z, c]) => {
    box(x, 0, z, 3.4, 0.7, 1.5, c, far);
    box(x, 0.7, z, 1.9, 0.6, 1.36, '#cfe9f5', far);
    box(x, 1.3, z, 1.9, 0.08, 1.4, c, far);
    sides.forEach((a) => cyl(x + a * 1.05, -0.1, z, 0.36, 1.6, INK, { ...far, sides: 10, tilt: [0, Math.PI / 2] }));
  });
  // The train up on its bridge
  line(-20, 48, 9).forEach((x) => sides.forEach((a) => box(x, -0.3, 26.2 + a * 0.8, 0.4, 5.6, 0.4, PINE, far)));
  box(14, 5.3, 26.2, 80, 0.4, 2.4, '#2f7a58', far);
  sides.forEach((a) => box(14, 5.7, 26.2 + a * 1.15, 80, 0.5, 0.08, '#3f9b78', far));
  [[-2.4, '#ffffff'], [4.4, '#ffffff'], [11.2, '#ffffff']].forEach(([x, c]) => {
    box(x, 5.95, 26.2, 6.5, 2.2, 1.7, c, { ...far, sides: { 4: picture('elevatedcar'), 5: picture('elevatedcar'), 0: RED, 1: RED } });
    box(x, 8.15, 26.2, 6.2, 0.14, 1.5, '#b9c3cc', far);
  });
  // An airplane with a banner
  cyl(26, 21, -14, 0.8, 7, '#ffffff', { ...far, sides: 12, tilt: [2, Math.PI / 2] });
  ball(22.5, 21, -14, 0.8, RED, { ...far, sides: 12 });
  box(26, 20.8, -14, 1.7, 0.18, 9, RED, far);
  box(29.2, 21.4, -14, 1.0, 1.7, 0.16, RED, far);
  box(29.2, 21.1, -14, 0.8, 0.12, 3, RED, far);
  box(37.4, 20.2, -14, 11, 1.9, 0.08, '#ffffff', { ...far, sides: { 4: picture('planebanner'), 5: picture('planebanner') } });
  box(30.9, 21.1, -14, 2.4, 0.04, 0.04, INK, far);
  [[-10, 17, -14, 2.4], [8, 24, -20, 2.8], [46, 19, 6, 2.5], [18, 19, 42, 2.7], [-16, 20, 28, 2.3], [2, 17, 40, 2.0]].forEach(([x, y, z, s]) => {
    ball(x, y, z, s, '#ffffff', { ...far, sides: 10, squash: 0.55 });
    ball(x + s, y - 0.3, z + 0.3, s * 0.7, '#ffffff', { ...far, sides: 9, squash: 0.55 });
    ball(x - s, y - 0.3, z, s * 0.65, '#ffffff', { ...far, sides: 9, squash: 0.55 });
  });
}

// ---------------------------------------------------------------- what's drawn on it all

// A thick line through some points
const path = (g, c, pts, w) =>
  pts.forEach(([x, y], i) => {
    disc(g, c, x, y, w / 2);
    if (!i) return;
    const [a, b] = pts[i - 1];
    const long = Math.hypot(x - a, y - b) || 1;
    const [nx, ny] = [((b - y) / long) * (w / 2), ((x - a) / long) * (w / 2)];
    poly(g, c, [[a + nx, b + ny], [x + nx, y + ny], [x - nx, y - ny], [a - nx, b - ny]]);
  });
const rounded = (g, c, x, y, w, h, r) => {
  fill(g, c, x + r, y, w - 2 * r, h);
  fill(g, c, x, y + r, w, h - 2 * r);
  [[x + r, y + r], [x + w - r, y + r], [x + r, y + h - r], [x + w - r, y + h - r]].forEach(([a, b]) => disc(g, c, a, b, r));
};
// Words around the middle x, with square dots. h: how tall they are. most: how wide they can get
const say = (g, text, c, x, y, h, most = 9999) => {
  const w = Math.min(most, ([...text].reduce((n, l) => n + ('MNW'.includes(l) ? 6 : 4), 0) - 1) * (h / 5));
  word(g, text, c, x - w / 2, y, w, h);
};
// The sign of a train line: a letter or a number in a circle
const bullet = (g, t, c, x, y, r) => {
  const ink = c === YELLOW ? INK : '#ffffff';
  disc(g, c, x, y, r);
  if (t === '7') path(g, ink, [[-0.4, -0.46], [0.4, -0.46], [-0.08, 0.56]].map(([a, b]) => [x + a * r, y + b * r]), r * 0.27);
  else say(g, t, ink, x, y - r * 0.55, r * 1.1);
};
const question = (g, c, x, y, s) => {
  path(g, c, [[-12, -14], [-6, -24], [6, -24], [13, -14], [10, -4], [1, 4], [0, 12]].map(([a, b]) => [x + a * s, y + b * s]), 9 * s);
  disc(g, c, x, y + 26 * s, 6 * s);
};
const arrow = (g, c, x, y, s, turn = 0) => {
  const at = ([a, b]) => [x + (a * Math.cos(turn) - b * Math.sin(turn)) * s, y + (a * Math.sin(turn) + b * Math.cos(turn)) * s];
  poly(g, c, [[-26, -8], [2, -8], [2, -22], [28, 0], [2, 22], [2, 8], [-26, 8]].map(at));
};
const gear = (g, c, x, y, r, teeth, hole) => {
  for (let i = 0; i < teeth; i++) {
    const [a, k] = [(i / teeth) * Math.PI * 2, 0.55 / teeth];
    poly(g, c, [[a - k * 2, 0.9], [a - k * 1.3, 1.22], [a + k * 1.3, 1.22], [a + k * 2, 0.9]].map(([t, q]) => [x + Math.cos(t) * r * q, y + Math.sin(t) * r * q]));
  }
  disc(g, c, x, y, r);
  disc(g, hole, x, y, r * 0.42);
};
const note = (g, c, x, y, s) => {
  disc(g, c, x, y, 11 * s, 8 * s, -0.4);
  fill(g, c, x + 7 * s, y - 42 * s, 4.5 * s, 42 * s);
  poly(g, c, [[x + 7 * s, y - 42 * s], [x + 28 * s, y - 28 * s], [x + 28 * s, y - 16 * s], [x + 7 * s, y - 28 * s]]);
};
// A piece of cheese, w by h, with its lower left corner at x, y
const wedge = (g, x, y, w, h, c = '#ffc93c', dark = '#e89f1f') => {
  poly(g, c, [[x, y], [x + w, y], [x + w, y - h * 0.55], [x, y - h * 0.4]]);
  poly(g, '#ffe28a', [[x, y - h * 0.4], [x + w, y - h * 0.55], [x + w * 0.55, y - h]]);
  [[0.2, 0.18, 0.09], [0.5, 0.3, 0.07], [0.78, 0.2, 0.1], [0.42, 0.1, 0.05]].forEach(([a, b, r]) => disc(g, dark, x + w * a, y - h * b, w * r));
};
// The face of a rat, about 100 wide. cool: it wears sunglasses
const ratFace = (g, x, y, s = 1, cool = true, fur = '#8d93a6') => {
  sides.forEach((a) => (disc(g, fur, x + a * 34 * s, y - 32 * s, 26 * s), disc(g, '#ffb3c1', x + a * 34 * s, y - 32 * s, 16 * s)));
  disc(g, fur, x, y, 42 * s, 37 * s);
  disc(g, '#d5dae6', x, y + 18 * s, 24 * s, 18 * s);
  if (cool) {
    fill(g, INK, x - 34 * s, y - 14 * s, 68 * s, 6 * s);
    sides.forEach((a) => (rounded(g, INK, x + a * 17 * s - 14 * s, y - 14 * s, 28 * s, 19 * s, 7 * s), fill(g, '#ffffff', x + a * 17 * s - 8 * s, y - 9 * s, 7 * s, 4 * s)));
  } else stare(g, x, y - 6 * s, s, 15, 6.5);
  fill(g, '#ffffff', x - 5 * s, y + 26 * s, 10 * s, 9 * s);
  smile(g, INK, x, y + 14 * s, 14 * s, 0.7);
  disc(g, '#ff7f9c', x, y + 9 * s, 7 * s, 5.5 * s);
};
const pickle = (g, x, y, s = 1) => {
  disc(g, '#4f9a3c', x, y, 30 * s, 58 * s);
  [[-14, -34], [12, -24], [-18, 6], [17, 12], [-8, 34], [10, 40]].forEach(([a, b]) => disc(g, '#3d7f2e', x + a * s, y + b * s, 4.5 * s));
  disc(g, '#79c25c', x - 12 * s, y - 14 * s, 5 * s, 26 * s);
};
const sock = (g, c, light, x, y, s, flip = 1) => {
  const at = (pts) => pts.map(([a, b]) => [x + a * s * flip, y + b * s]);
  poly(g, c, at([[-15, -44], [15, -44], [15, 8], [34, 18], [40, 32], [30, 44], [6, 44], [-15, 28]]));
  poly(g, light, at([[-15, -44], [15, -44], [15, -34], [-15, -34]]));
  poly(g, light, at([[-15, -20], [15, -20], [15, -10], [-15, -10]]));
  poly(g, light, at([[34, 18], [40, 32], [30, 44], [22, 44], [22, 12]]));
};
const mitten = (g, c, light, x, y, s, flip = 1) => {
  disc(g, c, x, y - 10 * s, 22 * s, 30 * s);
  disc(g, c, x + flip * 24 * s, y + 2 * s, 9 * s, 18 * s, flip * 0.7);
  fill(g, c, x - 20 * s, y, 40 * s, 24 * s);
  rounded(g, light, x - 23 * s, y + 20 * s, 46 * s, 14 * s, 6 * s);
};
const brolly = (g, colors, x, y, s) => {
  colors.forEach((c, i) => {
    const [a, b] = [Math.PI + (i * Math.PI) / colors.length, Math.PI + ((i + 1) * Math.PI) / colors.length];
    poly(g, c, [[x, y - 40 * s], ...Array.from({ length: 6 }, (_, k) => a + ((b - a) * k) / 5).map((t) => [x + Math.cos(t) * 46 * s, y + Math.sin(t) * 42 * s])]);
  });
  fill(g, INK, x - 2 * s, y - 48 * s, 4 * s, 82 * s);
  path(g, INK, [[x, y + 34 * s], [x + 5 * s, y + 40 * s], [x + 12 * s, y + 34 * s]], 4 * s);
};
const doorKey = (g, c, x, y, s) => {
  disc(g, c, x, y - 24 * s, 17 * s);
  fill(g, c, x - 4 * s, y - 12 * s, 8 * s, 52 * s);
  [[24, 14], [34, 10]].forEach(([b, w]) => fill(g, c, x, y + b * s, w * s, 6 * s));
};
const donut = (g, x, y, r, icing, hole) => {
  disc(g, '#dc9c4c', x, y, r);
  disc(g, icing, x, y, r * 0.88);
  const candy = icing === '#ffffff' ? [RED, BLUE, GREEN] : ['#ffffff', YELLOW, '#3fb3e0'];
  for (let i = 0; i < 9; i++) path(g, candy[i % 3], [[x + Math.cos(i * 0.7) * r * 0.62, y + Math.sin(i * 0.7) * r * 0.62], [x + Math.cos(i * 0.7 + 0.16) * r * 0.7, y + Math.sin(i * 0.7 + 0.16) * r * 0.7]], r * 0.08);
  disc(g, '#dc9c4c', x, y, r * 0.38);
  disc(g, hole, x, y, r * 0.3);
};
const mug = (g, c, x, y, s) => {
  disc(g, c, x + 24 * s, y + 4 * s, 13 * s);
  disc(g, '#ffffff', x + 24 * s, y + 4 * s, 6 * s);
  poly(g, c, [[x - 24 * s, y - 16 * s], [x + 24 * s, y - 16 * s], [x + 17 * s, y + 24 * s], [x - 17 * s, y + 24 * s]]);
  disc(g, '#6b3a22', x, y - 16 * s, 24 * s, 6 * s);
  [-9, 7].forEach((a) => path(g, '#ffffff', [[x + a * s, y - 28 * s], [x + (a + 4) * s, y - 35 * s], [x + a * s, y - 42 * s]], 4 * s));
};
// Around something round, a picture begins at the front. This way its middle is there
const frontal = (draw) => (g) =>
  [-N / 2, N / 2].forEach((x) => {
    g.save();
    g.translate(x, 0);
    draw(g);
    g.restore();
  });
const RAINBOW = [RED, ORANGE, YELLOW, LIME, TEAL, '#3fb3e0', PURPLE, PINK];

addPatterns({
  // ---- walls and floors
  // The control room: the lines of the subway, and a row of little lamps
  circuitwall: [H, (g) => {
    fill(g, '#27396b');
    across(g, () => {
      path(g, RED, [[0, 34], [52, 34], [92, 74], [176, 74], [216, 34], [256, 34]], 13);
      path(g, YELLOW, [[0, 112], [80, 112], [122, 154], [196, 154], [238, 112], [256, 112]], 13);
      path(g, '#3fc1e6', [[0, 172], [36, 172], [150, 58], [150, 0]], 13);
      path(g, LIME, [[210, 0], [210, 172], [256, 172]], 13);
    });
    [[26, 34], [134, 74], [196, 54], [40, 112], [160, 154], [94, 114], [210, 130], [210, 14], [150, 20], [232, 172], [14, 172]].forEach(([x, y]) => (disc(g, '#ffffff', x, y, 10.5), disc(g, '#27396b', x, y, 5.5)));
    fill(g, '#1c2a52', 0, 194, N, 62);
    fill(g, '#57c3e8', 0, 190, N, 6);
    RAINBOW.forEach((c, i) => disc(g, c, 16 + i * 32, 225, 9));
  }],
  controlfloor: [2.2, checks('#40589c', '#2f4482', 2, (g, x, y, dark) => {
    if (dark) sides.forEach((a) => sides.forEach((c) => disc(g, '#57c3e8', x + a * 30, y + c * 30, 9)));
    else (poly(g, '#2f4482', [[x, y - 30], [x + 30, y], [x, y + 30], [x - 30, y]]), disc(g, YELLOW, x, y, 9));
  })],
  // The workshop: gears over a yellow and black stripe
  gearwall: [H, (g) => {
    fill(g, '#cdeae6');
    across(g, () => {
      gear(g, ORANGE, 62, 62, 38, 9, '#cdeae6');
      gear(g, '#2f9c98', 140, 104, 34, 8, '#cdeae6');
      gear(g, '#7e8898', 206, 44, 28, 8, '#cdeae6');
      gear(g, RED, 34, 138, 20, 7, '#cdeae6');
      gear(g, YELLOW, 226, 124, 26, 8, '#cdeae6');
    });
    fill(g, YELLOW, 0, 168, N, 26);
    for (let i = -1; i < 9; i++) poly(g, INK, [[i * 32, 194], [i * 32 + 16, 194], [i * 32 + 36, 168], [i * 32 + 20, 168]]);
    fill(g, '#34889e', 0, 194, N, 62);
    [32, 96, 160, 224].forEach((x) => (rounded(g, '#2b7589', x - 26, 202, 52, 46, 8), sides.forEach((a) => sides.forEach((c) => disc(g, '#9fd6e2', x + a * 19, 225 + c * 16, 3.6)))));
  }],
  oilyfloor: [2.8, (g) => {
    fill(g, '#b9c1cb');
    [0, 128].forEach((a) => (fill(g, '#a4adb9', 0, a, N, 5), fill(g, '#a4adb9', a, 0, 5, N)));
    const splat = (c, x, y, r, seed) => {
      const d = dice(seed);
      disc(g, c, x, y, r);
      for (let i = 0; i < 8; i++) disc(g, c, x + Math.cos(i * 0.8) * r * (0.8 + d() * 0.5), y + Math.sin(i * 0.8) * r * (0.8 + d() * 0.5), r * (0.18 + d() * 0.24));
    };
    splat('#5c6675', 66, 70, 24, 3);
    splat(TEAL, 194, 58, 15, 5);
    splat(ORANGE, 72, 198, 16, 8);
    splat('#5c6675', 206, 200, 15, 12);
    disc(g, '#7f8a9a', 60, 62, 7, 4, 0.5);
    [[150, 120], [112, 30], [30, 150], [150, 230]].forEach(([x, y]) => disc(g, '#8f99a7', x, y, 5));
  }],
  // The lost and found: everything people leave on the train
  sockwall: [H, (g) => {
    fill(g, '#ffe7c4');
    across(g, () => {
      sock(g, RED, '#ffffff', 40, 62, 0.92);
      brolly(g, ['#3fb3e0', '#ffffff', '#3fb3e0', '#ffffff', '#3fb3e0'], 126, 68, 0.95);
      mitten(g, GREEN, CREAM, 214, 60, 0.98);
      doorKey(g, '#d99a1f', 64, 158, 0.85);
      sock(g, PURPLE, YELLOW, 138, 162, 0.8, -1);
      mitten(g, ORANGE, '#ffffff', 212, 158, 0.8, -1);
    });
    fill(g, TEAL, 0, 208, N, 48);
    fill(g, '#ffffff', 0, 202, N, 7);
    for (let i = 0; i < 8; i++) fill(g, '#168583', i * 32, 209, 16, 47);
  }],
  questionfloor: [2.4, checks('#f6d79d', '#efc47c', 2, (g, x, y, dark) => (dark ? question(g, '#d79a45', x, y - 1, 1.2) : disc(g, '#efc47c', x, y, 20)))],
  // The rats' disco: beams of light, cheese and music, over a row of dancing bars
  discowall: [H, (g) => {
    fill(g, '#3b2378');
    across(g, () => {
      poly(g, '#4d3096', [[40, 0], [84, 0], [30, 176], [-62, 176]]);
      poly(g, '#5a39a8', [[160, 0], [196, 0], [256, 176], [172, 176]]);
    });
    wedge(g, 26, 76, 66, 52);
    note(g, '#53e0ff', 134, 72, 1.0);
    star(g, PINK, 212, 44, 24);
    star(g, LIME, 62, 124, 18);
    note(g, ORANGE, 208, 138, 0.86);
    wedge(g, 112, 148, 50, 40);
    [22, 52, 30, 64, 40, 58, 24, 46, 34, 60, 28, 50, 38, 66, 26, 44].forEach((h, i) => fill(g, [PINK, ORANGE, YELLOW, LIME, '#53e0ff', '#a98bff'][i % 6], i * 16 + 2, N - h - 8, 12, h + 8));
  }],
  discofloor: [2.4, (g) => {
    const colors = ['#4a2e96', '#6b3fc4', '#3a2378', '#d14f9b', '#4a2e96', '#2f9fc4', '#3a2378', '#6b3fc4', '#e08a3c', '#4a2e96', '#6b3fc4', '#3a2378', '#3a2378', '#57a83f', '#4a2e96', '#6b3fc4'];
    fill(g, '#241552');
    colors.forEach((c, i) => fill(g, c, (i % 4) * 64 + 3, Math.floor(i / 4) * 64 + 3, 58, 58));
  }],
  // The tunnel: big dark stones, two cables, and somebody who looks out of a hole
  tunnelwall: [H, (g) => {
    bricks('#38415a', ['#4d5875', '#56627f', '#475170'], 7, 3)(g);
    fill(g, ORANGE, 0, 34, N, 9);
    fill(g, TEAL, 0, 50, N, 7);
    [28, 156].forEach((x) => fill(g, '#2b3246', x, 28, 12, 36));
    disc(g, '#1d2233', 92, 256, 27, 40);
    stare(g, 92, 236, 1, 10, 5);
    poly(g, YELLOW, [[186, 128], [218, 128], [218, 112], [246, 140], [218, 168], [218, 152], [186, 152]]);
  }],
  gravel: [2.0, (g) => {
    fill(g, '#6d7588');
    const d = dice(17);
    for (let i = 0; i < 74; i++) {
      const [x, y, r, k, c] = [d() * N, d() * N, 8 + d() * 9, d() * 6, ['#838ca0', '#5d6579', '#949db0', '#767f93'][i % 4]];
      wrap(g, () => poly(g, c, [0, 1, 2, 3, 4].map((t) => [x + Math.cos(k + t * 1.256) * r * (t % 2 ? 1 : 0.8), y + Math.sin(k + t * 1.256) * r * 0.8])));
    }
  }],
  // The new train car, with the lamps of the tunnel flying by outside
  newcarwall: [H, (g) => {
    fill(g, '#f3f7fb');
    fill(g, '#d7e1ea', 0, 52, N, 5);
    [64, 192].forEach((x) => {
      rounded(g, '#aebccb', x - 56, 66, 112, 98, 14);
      rounded(g, '#2c3a63', x - 49, 73, 98, 84, 9);
      poly(g, '#41538a', [[x - 49, 122], [x - 6, 73], [x + 18, 73], [x - 49, 148]]);
      [[-30, 90, 40], [4, 104, 36], [-20, 128, 48], [14, 142, 26]].forEach(([a, y, w]) => rounded(g, y % 4 ? '#ffd76b' : '#ffefc0', x + a, y, w, 5, 2.4));
    });
    fill(g, '#6bb8ee', 0, 178, N, 78);
    fill(g, YELLOW, 0, 178, N, 10);
    fill(g, RED, 0, 188, N, 7);
    across(g, () => poly(g, '#4c9fdc', [[0, 256], [0, 226], [64, 212], [128, 226], [192, 240], [256, 226], [256, 256]]));
  }],
  confettifloor: [2.0, (g) => {
    fill(g, '#3d6db8');
    const d = dice(23);
    for (let i = 0; i < 46; i++) {
      const [x, y, a] = [d() * N, d() * N, d() * 3];
      wrap(g, () => poly(g, ['#ffffff', YELLOW, '#ff7b70', '#8fd0ff', LIME, '#2b549a'][i % 6], [[-1, -0.55], [1, -0.55], [1, 0.55], [-1, 0.55]].map(([p, q]) => [x + (p * Math.cos(a) - q * Math.sin(a)) * 11, y + (p * Math.sin(a) + q * Math.cos(a)) * 11])));
    }
  }],
  // The old train car: dark wood, brass, and red curtains with the night behind them
  oldcarwall: [H, (g) => {
    fill(g, '#93552f');
    [0, 128].forEach((x) => fill(g, '#7a4425', x - 5, 0, 10, N));
    fill(g, '#7a4425', 246, 0, 10, N);
    fill(g, BRASS, 0, 36, N, 6);
    fill(g, BRASS, 0, 172, N, 7);
    [64, 192].forEach((x, i) => {
      disc(g, BRASS, x, 100, 51, 50);
      fill(g, BRASS, x - 51, 100, 102, 66);
      disc(g, '#25305e', x, 100, 44, 43);
      fill(g, '#25305e', x - 44, 100, 88, 59);
      if (i) star(g, '#ffe9a8', x + 6, 86, 10);
      else (disc(g, '#ffe9a8', x + 4, 90, 13), disc(g, '#25305e', x + 11, 86, 12));
      star(g, '#ffffff', x - 12, 118, 5);
      star(g, '#ffffff', x + 14, 126, 4);
      sides.forEach((a) => {
        poly(g, '#c22f3a', [[x + a * 44, 76], [x + a * 18, 64], [x + a * 26, 112], [x + a * 36, 128], [x + a * 44, 159]]);
        disc(g, YELLOW, x + a * 36, 128, 5);
      });
      rounded(g, '#a8653a', x - 48, 188, 96, 58, 8);
      poly(g, '#c98a4e', [[x, 196], [x + 34, 217], [x, 238], [x - 34, 217]]);
      disc(g, BRASS, x, 217, 7);
    });
  }],
  oldcarpet: [2.2, (g) => {
    fill(g, '#a62a3b');
    [[64, 64], [192, 192]].forEach(([x, y]) => {
      poly(g, '#7e1c2d', [[x, y - 58], [x + 58, y], [x, y + 58], [x - 58, y]]);
      poly(g, '#e2ab3e', [[x, y - 40], [x + 40, y], [x, y + 40], [x - 40, y]]);
      poly(g, '#a62a3b', [[x, y - 28], [x + 28, y], [x, y + 28], [x - 28, y]]);
      disc(g, CREAM, x, y, 10);
    });
    [[192, 64], [64, 192]].forEach(([x, y]) => {
      [0, 1, 2, 3].forEach((k) => disc(g, '#e2ab3e', x + Math.cos(k * 1.571) * 16, y + Math.sin(k * 1.571) * 16, 11));
      disc(g, '#7e1c2d', x, y, 9);
    });
  }],
  // The passage: a rainbow of little tiles
  mosaicwaves: [H, (g) => {
    const d = dice(5);
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const k = Math.floor((y + 32 + Math.sin(((x + 0.5) / 16) * Math.PI * 2) * 2.4) / 2);
        fill(g, '#ffffff', x * 16, y * 16, 16, 16);
        fill(g, [BLUE, '#3fb3e0', TEAL, LIME, YELLOW, ORANGE, RED, PURPLE][k % 8], x * 16 + 1, y * 16 + 1, 14, 14);
        g.globalAlpha = d() * 0.2;
        fill(g, '#ffffff', x * 16 + 1, y * 16 + 1, 14, 14);
        g.globalAlpha = 1;
      }
  }],
  wayfloor: [2.4, checks('#e6ecef', '#cfd9df', 2, (g, x, y, dark) => {
    if (dark) return arrow(g, YELLOW, x, y, 1.5, y > 128 ? Math.PI : 0);
    return [[-18, 14], [16, -10]].forEach(([a, b]) => (disc(g, '#a9b7c2', x + a, y + b - 12, 9, 15), disc(g, '#a9b7c2', x + a, y + b + 14, 7.5, 8)));
  })],
  // The platform: white tiles with a band in the colors of Pickle Street
  stationtiles: [H, (g) => {
    fill(g, '#d9d2bd');
    for (let row = 0; row < 8; row++) [-32, 32, 96, 160, 224].forEach((x) => fill(g, '#fffaf0', x + (row % 2) * 32 + 1, row * 24 + 1, 62, 22));
    fill(g, PINE, 0, 72, N, 30);
    fill(g, YELLOW, 0, 72, N, 4);
    fill(g, YELLOW, 0, 98, N, 4);
    for (let i = 0; i < 8; i++) poly(g, i % 2 ? LIME : ORANGE, [[i * 32 + 16, 77], [i * 32 + 28, 87], [i * 32 + 16, 97], [i * 32 + 4, 87]]);
    fill(g, '#1a5a3e', 0, 192, N, 64);
    for (let row = 0; row < 2; row++) [-32, 32, 96, 160, 224].forEach((x) => fill(g, '#2a8059', x + (row % 2) * 32 + 1.5, 199 + row * 29, 61, 26));
    fill(g, '#ffffff', 0, 188, N, 7);
  }],
  platformfloor: [2.8, (g) => {
    checks('#d3d9df', '#c2cad3', 2)(g);
    const d = dice(41);
    for (let i = 0; i < 40; i++) {
      const [x, y] = [d() * N, d() * N];
      wrap(g, () => disc(g, ['#a3aebb', '#eef2f5', '#8fb8a6'][i % 3], x, y, 4 + (i % 3) * 1.6));
    }
    [0, 128].forEach((a) => (fill(g, '#a9b3bf', 0, a, N, 3), fill(g, '#a9b3bf', a, 0, 3, N)));
  }],
  // The street: little shops, with somebody at every window
  cityhouses: [H, (g) => {
    const shop = (x, wall, dark, awning, name) => {
      fill(g, wall, x, 0, 128, N);
      for (let i = 0; i < 5; i++) fill(g, dark, x + (i % 2) * 22 + 6, 12 + i * 17, 18, 5), fill(g, dark, x + 74 + (i % 2) * 18, 12 + i * 17, 18, 5);
      [30, 92].forEach((a, i) => {
        rounded(g, '#ffffff', x + a - 20, 12, 40, 62, 4);
        fill(g, i ? '#ffe08a' : '#8fd0ee', x + a - 15, 17, 30, 52);
        fill(g, '#ffffff', x + a - 1.5, 17, 3, 52);
        fill(g, '#ffffff', x + a - 15, 41, 30, 3);
        fill(g, '#ffffff', x + a - 23, 72, 46, 6);
      });
      fill(g, INK, x + 6, 90, 116, 24);
      say(g, name, '#ffffff', x + 64, 95, 14, 104);
      for (let i = 0; i < 8; i++) {
        const c = i % 2 ? '#ffffff' : awning;
        fill(g, c, x + 4 + i * 15, 114, 15, 20);
        disc(g, c, x + 11.5 + i * 15, 134, 7.5);
      }
      fill(g, '#ffffff', x + 8, 146, 66, 78);
      fill(g, '#bfe6f5', x + 13, 151, 56, 68);
      fill(g, dark, x + 4, 224, 120, 32);
      fill(g, awning, x + 82, 146, 36, 98);
      fill(g, '#bfe6f5', x + 88, 153, 24, 42);
      disc(g, YELLOW, x + 90, 208, 4);
    };
    shop(0, '#d9694f', '#b8503a', '#2fa35f', 'PIZZA');
    shop(128, '#5fb3c4', '#3f8fa3', RED, 'TOYS');
    // A cat with a pizza, and a robot and a ball
    poly(g, '#f0b04a', [[20, 212], [62, 212], [41, 176]]);
    [[34, 204], [48, 204], [41, 192]].forEach(([x, y]) => disc(g, RED, x, y, 4.5));
    disc(g, YELLOW, 160, 206, 12);
    disc(g, RED, 160, 206, 5);
    fill(g, '#8d93a6', 176, 180, 18, 38);
    fill(g, '#ffffff', 179, 185, 12, 9);
    fill(g, RED, 183, 172, 4, 8);
  }],
  sidewalk: [2.6, (g) => {
    checks('#dcdfe2', '#d0d4d9', 2)(g);
    [0, 128].forEach((a) => (fill(g, '#b3bac3', 0, a, N, 5), fill(g, '#b3bac3', a, 0, 5, N)));
    star(g, '#ff9fc0', 70, 66, 22);
    star(g, '#dcdfe2', 70, 66, 13);
    [[182, 178, '#7cc4ea'], [206, 178, '#7cc4ea'], [194, 204, '#7cc4ea']].forEach(([x, y, c]) => disc(g, c, x, y, 13));
    poly(g, '#7cc4ea', [[170, 184], [218, 184], [194, 214]]);
    [[30, 190], [100, 226], [210, 40], [160, 96], [46, 116]].forEach(([x, y]) => disc(g, '#b3bac3', x, y, 5, 4));
  }],
  // The ticket hall, and the outside of the station
  halltiles: [H, (g) => {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) (fill(g, '#ecdcb4', x * 32, y * 32, 32, 32), fill(g, (x + y) % 2 ? '#fff6e0' : '#fdeecb', x * 32 + 1, y * 32 + 1, 30, 30));
    fill(g, TEAL, 0, 92, N, 40);
    for (let i = 0; i < 4; i++) {
      poly(g, '#ffffff', [[i * 64 + 32, 95], [i * 64 + 60, 112], [i * 64 + 32, 129], [i * 64 + 4, 112]]);
      poly(g, ORANGE, [[i * 64 + 32, 101], [i * 64 + 50, 112], [i * 64 + 32, 123], [i * 64 + 14, 112]]);
      disc(g, YELLOW, i * 64, 112, 7);
      disc(g, YELLOW, i * 64 + 64, 112, 7);
    }
    fill(g, '#14807d', 0, 88, N, 5);
    fill(g, '#14807d', 0, 131, N, 5);
    fill(g, '#1a5a3e', 0, 184, N, 72);
    for (let y = 0; y < 2; y++) for (let x = 0; x < 8; x++) fill(g, (x + y) % 2 ? '#2f8f64' : '#277b56', x * 32 + 1, 190 + y * 33, 30, 31);
    fill(g, '#ffffff', 0, 180, N, 6);
  }],
  hallstars: [2.8, checks('#f8edd4', '#e4d0a6', 2, (g, x, y, dark) => {
    if (!dark) return poly(g, '#e4d0a6', [[x, y - 24], [x + 24, y], [x, y + 24], [x - 24, y]]);
    star(g, y > 128 ? '#c9553f' : PINE, x, y, 44, 8);
    return disc(g, '#f8edd4', x, y, 9);
  })],
  stationstone: [H, (g) => {
    const d = dice(9);
    fill(g, '#c9b891');
    for (let row = 0; row < 8; row++) for (let k = 0; k < 4; k++) fill(g, ['#efe2c3', '#e6d7b4', '#f4e9cf'][Math.floor(d() * 3)], k * 64 - (row % 2) * 32 + 1.5, row * 32 + 1.5, 61, 29);
    for (let row = 1; row < 8; row += 2) fill(g, '#efe2c3', 225.5, row * 32 + 1.5, 31, 29);
    fill(g, PINE, 0, 64, N, 32);
    for (let i = 0; i < 8; i++) (disc(g, i % 2 ? ORANGE : YELLOW, i * 32 + 16, 80, 9), disc(g, PINE, i * 32 + 16, 80, 4));
  }],
  // The café: cups and donuts over dark wood
  cafewall: [H, (g) => {
    fill(g, '#ffe3cb');
    mug(g, RED, 52, 74, 1.0);
    donut(g, 130, 52, 29, '#ff8fbb', '#ffe3cb');
    mug(g, TEAL, 208, 74, 1.0);
    donut(g, 52, 142, 26, '#6b3a22', '#ffe3cb');
    mug(g, YELLOW, 128, 142, 0.86);
    donut(g, 206, 142, 26, '#6cc6ef', '#ffe3cb');
    fill(g, '#8a5232', 0, 184, N, 72);
    fill(g, '#c98a5a', 0, 180, N, 8);
    [0, 64, 128, 192].forEach((x) => rounded(g, '#a5683f', x + 6, 196, 52, 52, 6));
  }],
  cafefloor: [1.9, checks('#fff8ec', '#5fc0b9', 4)],
  // The outside of the new train, with doors and a window. Two of its passengers look out
  newtrain: [H, (g) => {
    fill(g, '#eef3f8');
    fill(g, '#8b98a8', 0, 0, N, 26);
    fill(g, '#6d7a8b', 0, 26, N, 6);
    for (let i = 0; i < 6; i++) fill(g, '#d9e2ea', 0, 44 + i * 9, N, 3);
    fill(g, RED, 0, 166, N, 22);
    fill(g, YELLOW, 0, 188, N, 9);
    fill(g, '#dbe4ec', 0, 197, N, 31);
    fill(g, '#454f60', 0, 228, N, 28);
    // Doors
    rounded(g, '#9aa8b8', 4, 60, 120, 170, 6);
    [7, 66].forEach((x) => (fill(g, '#f7fafc', x, 64, 55, 164), rounded(g, '#2c3a63', x + 9, 78, 37, 74, 8), poly(g, '#41538a', [[x + 9, 122], [x + 40, 82], [x + 46, 90], [x + 9, 140]]), fill(g, RED, x, 166, 55, 22), fill(g, YELLOW, x, 188, 55, 9)));
    // The window: a frog with a newspaper and a sheep
    rounded(g, '#9aa8b8', 134, 66, 116, 92, 12);
    rounded(g, '#ffe9a8', 141, 73, 102, 78, 8);
    disc(g, '#6cc04f', 168, 118, 19, 17);
    sides.forEach((a) => (disc(g, '#6cc04f', 168 + a * 11, 101, 9), disc(g, '#ffffff', 168 + a * 11, 100, 6), disc(g, INK, 168 + a * 11, 101, 3)));
    fill(g, '#ffffff', 148, 124, 42, 27);
    [130, 137, 144].forEach((y) => fill(g, '#9aa8b8', 152, y, 34, 3));
    [[204, 112], [218, 104], [230, 112], [208, 124], [226, 124], [217, 116]].forEach(([x, y]) => disc(g, '#ffffff', x, y, 11));
    disc(g, '#5b4636', 217, 118, 10, 12);
    stare(g, 217, 115, 0.5, 8, 5);
    fill(g, RED, 200, 136, 34, 15);
    fill(g, '#9aa8b8', 141, 148, 102, 4);
    bullet(g, '7', RED, 192, 47, 13);
  }],
  oldtrain: [H, (g) => {
    fill(g, '#2a6e4e');
    fill(g, '#4a3327', 0, 0, N, 26);
    fill(g, BRASS, 0, 26, N, 6);
    fill(g, '#205a3f', 0, 170, N, 58);
    fill(g, BRASS, 0, 166, N, 5);
    fill(g, BRASS, 0, 222, N, 5);
    fill(g, '#3a2a22', 0, 228, N, 28);
    // Doors
    fill(g, BRASS, 4, 56, 120, 172);
    [9, 66].forEach((x) => (fill(g, '#93552f', x, 61, 53, 167), rounded(g, '#ffdf8f', x + 9, 74, 35, 66, 10), rounded(g, '#7a4425', x + 9, 158, 35, 56, 5)));
    [58, 70].forEach((x) => disc(g, '#ffe9a8', x, 150, 4));
    // The window: a lady cat with a hat
    rounded(g, BRASS, 134, 62, 116, 98, 14);
    rounded(g, '#ffdf8f', 141, 69, 102, 84, 10);
    sides.forEach((a) => poly(g, '#c22f3a', [[192 + a * 51, 69], [192 + a * 20, 69], [192 + a * 34, 118], [192 + a * 42, 126], [192 + a * 51, 153]]));
    sides.forEach((a) => poly(g, '#8d93a6', [[192 + a * 5, 104], [192 + a * 19, 90], [192 + a * 20, 112]]));
    disc(g, '#8d93a6', 192, 118, 21, 18);
    stare(g, 192, 115, 0.8, 11, 5);
    disc(g, PINK, 192, 123, 3.5, 2.6);
    disc(g, PURPLE, 192, 99, 28, 6);
    fill(g, PURPLE, 178, 80, 28, 19);
    fill(g, YELLOW, 178, 91, 28, 5);
    fill(g, PINK, 172, 136, 40, 17);
    for (let i = 0; i < 8; i++) disc(g, BRASS, 16 + i * 32, 196, 4);
  }],
  // The front of the new train. Its door is in the middle
  trainnose: [H, (g) => {
    fill(g, '#eef3f8');
    fill(g, '#8b98a8', 0, 0, N, 14);
    rounded(g, INK, 84, 16, 88, 30, 8);
    bullet(g, '7', RED, 128, 31, 13);
    [[4, 72], [184, 252]].forEach(([a, b]) => {
      rounded(g, '#9aa8b8', a, 58, b - a, 86, 12);
      rounded(g, '#2c3a63', a + 6, 64, b - a - 12, 74, 8);
      poly(g, '#53669e', [[a + 6, 112], [a + 40, 64], [a + 54, 64], [a + 6, 128]]);
    });
    fill(g, RED, 0, 156, N, 40);
    fill(g, YELLOW, 0, 196, N, 9);
    [38, 218].forEach((x) => (disc(g, '#ffffff', x, 176, 19), disc(g, '#fff0a0', x, 176, 14), disc(g, '#ffffff', x - 4, 171, 4)));
    fill(g, '#454f60', 0, 218, N, 38);
    for (let i = 0; i < 8; i++) fill(g, '#5c6675', i * 32 + 6, 226, 20, 22);
  }],

  // ---- the street corner
  cityroad: [0, sized(467, 168, (g) => {
    fill(g, '#5b6472', 0, 0, 467, 168);
    fill(g, YELLOW, 0, 78, 467, 5);
    fill(g, YELLOW, 0, 88, 467, 5);
    fill(g, '#5b6472', 52, 70, 132, 30);
    for (let i = 0; i < 6; i++) fill(g, '#f4f6f8', 62, 8 + i * 27, 112, 16);
    disc(g, '#444c58', 330, 40, 24, 21);
    disc(g, '#7a8494', 330, 40, 20, 17);
    [-10, 0, 10].forEach((a) => fill(g, '#444c58', 317, 38 + a, 26, 4));
  })],
  subwaysign: [0, sized(280, 56, (g) => {
    fill(g, PINE, 0, 0, 280, 56);
    fill(g, '#ffffff', 0, 5, 280, 3);
    fill(g, '#ffffff', 0, 48, 280, 3);
    say(g, 'SUBWAY', '#ffffff', 140, 15, 27);
    bullet(g, 'A', BLUE, 30, 28, 14);
    bullet(g, '7', RED, 250, 28, 14);
  })],
  hotdogsign: [0, sized(144, 36, (g) => {
    fill(g, RED, 0, 0, 144, 36);
    fill(g, YELLOW, 3, 3, 138, 30);
    fill(g, RED, 5, 5, 134, 26);
    say(g, 'HOT DOGS', '#ffffff', 72, 10, 16, 118);
  })],
  hotdogcart: [0, sized(200, 85, (g) => {
    fill(g, RED, 0, 0, 200, 85);
    for (let i = 0; i < 10; i++) fill(g, i % 2 ? '#ffffff' : YELLOW, i * 20, 0, 20, 12);
    path(g, '#e6ad60', [[58, 46], [142, 46]], 42);
    path(g, '#c9502f', [[48, 42], [152, 42]], 20);
    path(g, YELLOW, [[62, 40], [74, 46], [86, 38], [98, 46], [110, 38], [122, 46], [134, 39]], 5);
    stare(g, 100, 54, 0.8, 12, 5);
    smile(g, INK, 100, 58, 7);
  })],
  hotdogmenu: [0, sized(200, 210, (g) => {
    fill(g, '#ffe9b8', 0, 0, 200, 210);
    fill(g, INK, 14, 26, 172, 84);
    [['HOT DOG', '3', 34], ['BIG DOG', '5', 54], ['BUN ONLY', '1', 74]].forEach(([t, p, y]) => {
      say(g, t, '#ffffff', 68, y, 12, 88);
      say(g, p, YELLOW, 164, y, 12);
    });
    path(g, '#c9502f', [[40, 99], [160, 99]], 9);
  })],
  hotdogtray: [0, sized(66, 42, (g) => {
    fill(g, '#dfe5eb', 0, 0, 66, 42);
    [8, 21, 34].forEach((y) => (path(g, '#e6ad60', [[12, y], [54, y]], 11), path(g, '#c9502f', [[9, y], [57, y]], 6)));
  })],
  taxiside: [0, sized(270, 50, (g) => {
    fill(g, YELLOW, 0, 0, 270, 50);
    for (let y = 0; y < 2; y++) for (let x = 0; x < 34; x++) fill(g, (x + y) % 2 ? '#ffffff' : INK, x * 8, 15 + y * 7, 8, 7);
    [92, 140, 190].forEach((x) => fill(g, '#d99a12', x, 0, 2.5, 50));
    [128, 178].forEach((x) => fill(g, '#ffffff', x - 8, 5, 12, 4));
    say(g, 'TAXI', INK, 116, 33, 12);
    say(g, '42', INK, 166, 33, 12);
    [49, 221].forEach((x) => disc(g, '#4a3a10', x, 50, 30));
    fill(g, '#ff6a5a', 0, 6, 7, 9);
    fill(g, '#ffffff', 263, 6, 7, 9);
  })],
  taxinose: [0, sized(110, 50, (g) => {
    fill(g, YELLOW, 0, 0, 110, 50);
    [16, 94].forEach((x) => (disc(g, '#ffffff', x, 17, 12), disc(g, '#fff0a0', x, 17, 8.5)));
    rounded(g, INK, 34, 8, 42, 18, 5);
    [40, 49, 58, 67].forEach((x) => fill(g, STEEL, x, 11, 4, 12));
    fill(g, STEEL, 0, 36, 110, 14);
    fill(g, '#ffffff', 38, 37, 34, 12);
    say(g, 'HONK', BLUE, 55, 39.5, 7);
  })],
  taxiback: [0, sized(110, 50, (g) => {
    fill(g, YELLOW, 0, 0, 110, 50);
    [14, 96].forEach((x) => (rounded(g, '#ffffff', x - 11, 8, 22, 18, 4), rounded(g, RED, x - 9, 10, 18, 14, 3)));
    fill(g, '#ffffff', 36, 10, 38, 16);
    say(g, 'BEEP', RED, 55, 13.5, 9);
    fill(g, STEEL, 0, 36, 110, 14);
  })],
  taxiwindows: [0, sized(150, 42, (g) => {
    fill(g, YELLOW, 0, 0, 150, 42);
    poly(g, '#2c3a63', [[14, 6], [70, 6], [70, 36], [5, 36]]);
    poly(g, '#2c3a63', [[78, 6], [136, 6], [145, 36], [78, 36]]);
    poly(g, '#53669e', [[14, 6], [30, 6], [14, 36], [5, 36]]);
    // A dog at the wheel
    disc(g, '#c98a4e', 108, 24, 12, 11);
    sides.forEach((a) => disc(g, '#8a5532', 108 + a * 12, 24, 4.5, 9));
    stare(g, 108, 21, 0.42, 9, 5.5);
    disc(g, INK, 108, 27, 3, 2.2);
    fill(g, PINE, 97, 9, 22, 6);
    fill(g, PINE, 115, 13, 10, 3);
  })],
  carglass: [0, (g) => (fill(g, YELLOW), rounded(g, '#2c3a63', 18, 30, 220, 200, 24), poly(g, '#53669e', [[18, 170], [130, 30], [180, 30], [18, 226]]))],
  taxilight: [0, sized(50, 15, (g) => (fill(g, '#fff3b0', 0, 0, 50, 15), say(g, 'TAXI', INK, 25, 3, 9)))],
  phonebooth: [0, sized(92, 200, (g) => {
    fill(g, RED, 0, 0, 92, 200);
    fill(g, '#fff3cf', 8, 8, 76, 18);
    say(g, 'PHONE', RED, 46, 12, 10);
    fill(g, '#bfe6f5', 12, 34, 68, 118);
    // A pigeon who's on the phone
    disc(g, '#7f8cab', 46, 134, 25, 30);
    disc(g, PURPLE, 46, 108, 16, 14);
    disc(g, '#98a5bf', 46, 92, 16);
    stare(g, 46, 88, 0.62, 9, 6);
    poly(g, YELLOW, [[40, 95], [52, 95], [46, 104]]);
    path(g, INK, [[66, 84], [70, 94], [66, 106]], 6);
    fill(g, '#bfe6f5', 8, 152, 76, 6);
    [34, 73, 112, 151].forEach((y) => fill(g, RED, 8, y, 76, 4));
    [32, 56].forEach((x) => fill(g, RED, x, 34, 3, 118));
    fill(g, '#b8322b', 12, 160, 68, 32);
    disc(g, BRASS, 18, 100, 3);
  })],
  showposter: [0, sized(135, 175, (g) => {
    fill(g, '#5a2f9c', 0, 0, 135, 175);
    for (let k = 0; k < 14; k += 2) poly(g, '#6d3fb8', [[67, 96], [67 + Math.cos(k * 0.449) * 150, 96 + Math.sin(k * 0.449) * 150], [67 + Math.cos((k + 1) * 0.449) * 150, 96 + Math.sin((k + 1) * 0.449) * 150]]);
    ratFace(g, 67, 104, 0.92, false);
    fill(g, INK, 35, 58, 64, 7);
    fill(g, INK, 46, 34, 42, 26);
    fill(g, RED, 46, 52, 42, 6);
    say(g, 'BIG CHEESE', YELLOW, 67, 11, 13, 118);
    fill(g, YELLOW, 0, 148, 135, 27);
    say(g, 'THE MUSICAL', INK, 67, 155, 12, 116);
  })],
  pickleposter: [0, sized(95, 135, (g) => {
    fill(g, '#ffe38a', 0, 0, 95, 135);
    disc(g, '#ffd24a', 47, 66, 42);
    pickle(g, 47, 66, 0.78);
    fill(g, INK, 27, 44, 41, 4);
    sides.forEach((a) => rounded(g, INK, 47.5 + a * 10 - 8, 44, 16, 11, 4));
    smile(g, '#ffffff', 47, 66, 10);
    fill(g, PINE, 0, 114, 95, 21);
    say(g, 'STAY COOL', '#ffffff', 47.5, 119, 10, 82);
  })],
  linebullets: [0, sized(110, 130, (g) => {
    fill(g, INK, 0, 0, 110, 130);
    fill(g, '#ffffff', 0, 9, 110, 3);
    [['A', BLUE, 30, 36], ['B', ORANGE, 80, 36], ['7', RED, 30, 78], ['G', GREEN, 80, 78]].forEach(([t, c, x, y]) => bullet(g, t, c, x, y, 18));
    say(g, 'ALL ABOARD', '#ffffff', 55, 108, 10, 94);
  })],
  mailfront: [0, sized(50, 56, (g) => {
    fill(g, BLUE, 0, 0, 50, 56);
    fill(g, '#ffffff', 11, 20, 28, 19);
    path(g, BLUE, [[12, 21], [25, 31], [38, 21]], 2.4);
    say(g, 'MAIL', '#ffffff', 25, 7, 8);
    fill(g, '#ffffff', 5, 46, 40, 3);
  })],
  newsfront: [0, sized(48, 56, (g) => {
    fill(g, YELLOW, 0, 0, 48, 56);
    fill(g, INK, 5, 5, 38, 34);
    fill(g, '#ffffff', 7, 7, 34, 30);
    say(g, 'NEWS', INK, 24, 9, 7);
    fill(g, '#8fd0ee', 10, 19, 14, 15);
    disc(g, '#8d93a6', 17, 28, 5);
    [20, 25, 30].forEach((y) => fill(g, '#9aa8b8', 27, y, 11, 2.6));
    fill(g, INK, 12, 45, 24, 5);
  })],
  meterface: [0, sized(28, 26, (g) => {
    fill(g, '#4a86cc', 0, 0, 28, 26);
    rounded(g, '#ffffff', 4, 3, 20, 13, 4);
    poly(g, RED, [[13, 14], [15, 14], [20, 6]]);
    fill(g, INK, 12, 18, 4, 6);
  })],

  // ---- the ticket hall
  turnstile: [0, sized(30, 84, (g) => {
    fill(g, STEEL, 0, 0, 30, 84);
    fill(g, INK, 4, 6, 22, 22);
    arrow(g, '#5fe08e', 15, 17, 0.36, -Math.PI / 2);
    fill(g, YELLOW, 8, 36, 14, 4);
    fill(g, '#aeb8c4', 5, 48, 20, 30);
  })],
  turnstileside: [0, sized(92, 84, (g) => {
    fill(g, STEEL, 0, 0, 92, 84);
    rounded(g, PINE, 8, 10, 76, 64, 8);
    bullet(g, '7', YELLOW, 46, 42, 21);
  })],
  subwaymap: [0, sized(155, 140, (g) => {
    fill(g, '#fdf6e3', 0, 0, 155, 140);
    poly(g, '#a9def2', [[104, 0], [155, 0], [155, 140], [70, 140], [92, 96], [82, 60]]);
    disc(g, '#b9e3a0', 34, 40, 17, 13);
    disc(g, '#b9e3a0', 128, 108, 15, 12);
    path(g, RED, [[6, 120], [40, 86], [76, 86], [112, 50], [150, 50]], 6);
    path(g, BLUE, [[20, 6], [20, 60], [62, 102], [62, 136]], 6);
    path(g, ORANGE, [[6, 26], [56, 26], [96, 66], [96, 134]], 6);
    path(g, GREEN, [[148, 8], [120, 36], [48, 36], [48, 134]], 6);
    [[20, 26], [48, 86], [62, 86], [96, 66], [130, 50], [48, 60], [20, 106], [96, 108], [84, 36], [62, 122], [132, 24]].forEach(([x, y]) => (disc(g, INK, x, y, 5), disc(g, '#ffffff', x, y, 3)));
    disc(g, RED, 96, 66, 9);
    star(g, '#ffffff', 96, 66, 7);
  })],
  departures: [0, sized(490, 54, (g) => {
    fill(g, '#1a2036', 0, 0, 490, 54);
    [['7', RED, 'ZOO', '1 MIN'], ['A', BLUE, 'MOON', 'SOON']].forEach(([t, c, to, when], i) => {
      const x = 8 + i * 240;
      bullet(g, t, c, x + 22, 27, 18);
      word(g, to, '#ffd76b', x + 54, 16, to.length * 17, 22);
      word(g, when, '#7dff9a', x + 142, 16, 78, 22);
    });
    fill(g, '#46507a', 242, 6, 4, 42);
  })],
  // The body is drawn in white, so that every machine can have its own color
  ticketmachine: [0, sized(86, 192, (g) => {
    fill(g, '#ffffff', 0, 0, 86, 192);
    fill(g, INK, 6, 8, 74, 22);
    say(g, 'TICKETS', '#ffffff', 43, 13, 12, 66);
    fill(g, INK, 6, 38, 74, 62);
    fill(g, '#bfe6f5', 10, 42, 66, 54);
    [[16, 47, '#ffffff'], [48, 47, '#fff0a0'], [16, 72, '#fff0a0'], [48, 72, '#ffffff']].forEach(([x, y, c]) => fill(g, c, x, y, 23, 19));
    fill(g, INK, 10, 110, 28, 36);
    for (let i = 0; i < 9; i++) fill(g, '#ffffff', 13 + (i % 3) * 8, 113 + Math.floor(i / 3) * 10, 6, 7);
    fill(g, INK, 48, 112, 28, 7);
    fill(g, INK, 58, 128, 5, 16);
    fill(g, INK, 10, 156, 66, 24);
    fill(g, '#ffffff', 28, 161, 30, 12);
  })],
  photobooth: [0, sized(180, 196, (g) => {
    fill(g, PURPLE, 0, 0, 180, 196);
    fill(g, '#fff3b0', 8, 8, 164, 28);
    say(g, 'PHOTOS', '#5a2f9c', 90, 13, 18);
    for (let i = 0; i < 8; i++) disc(g, i % 2 ? '#ffffff' : YELLOW, 12 + i * 22.3, 42, 3.6);
    fill(g, INK, 66, 52, 106, 104);
    for (let i = 0; i < 7; i++) fill(g, i % 2 ? '#e0433a' : '#b8322b', 68 + i * 14.6, 52, 14.8, 84 + (i % 2) * 4);
    [[88, 150], [106, 150]].forEach(([x, y]) => (fill(g, '#8a5532', x, 128, 8, 24), rounded(g, INK, x - 3, y, 18, 8, 3)));
    // Four photos of the same rat
    fill(g, '#ffffff', 12, 52, 44, 134);
    ['#8fd0ee', '#ffb0c8', '#b9e8a0', '#ffe08a'].forEach((c, i) => {
      fill(g, c, 16, 56 + i * 32, 36, 28);
      ratFace(g, 34, 73 + i * 32, 0.27, i % 2 === 0);
    });
    fill(g, '#5a2f9c', 66, 166, 106, 20);
    say(g, 'CHEESE', '#ffffff', 119, 170, 12);
  })],
  slothbooth: [0, sized(222, 200, (g) => {
    fill(g, PINE, 0, 0, 222, 200);
    fill(g, YELLOW, 14, 10, 194, 26);
    say(g, 'TICKETS', INK, 111, 15, 16);
    rounded(g, '#ffffff', 28, 46, 166, 82, 8);
    fill(g, '#fff0c4', 34, 52, 154, 70);
    // The one who sells them is a sloth, so it may take a while
    disc(g, '#8a6a4f', 111, 132, 42, 30);
    fill(g, PINE, 0, 128, 222, 72);
    disc(g, '#a5835f', 111, 86, 29, 27);
    disc(g, '#f0dcb8', 111, 89, 23, 19);
    sides.forEach((a) => (disc(g, '#6b4c36', 111 + a * 12, 86, 9, 5.5, a * 0.5), disc(g, '#ffffff', 111 + a * 11, 86, 3.6), disc(g, INK, 111 + a * 11, 87, 2.2)));
    disc(g, INK, 111, 94, 4.5, 3.2);
    smile(g, INK, 111, 95, 10, 0.75);
    fill(g, NAVY, 88, 54, 46, 10);
    fill(g, NAVY, 80, 63, 62, 4);
    fill(g, '#ffffff', 28, 122, 166, 6);
    fill(g, BRASS, 18, 128, 186, 9);
    fill(g, '#ffffff', 142, 104, 40, 20);
    say(g, 'SLOW', RED, 162, 109, 9);
    [14, 118].forEach((x) => rounded(g, '#2f8f64', x, 148, 90, 42, 8));
    bullet(g, '7', RED, 59, 169, 14);
    bullet(g, 'A', BLUE, 163, 169, 14);
  })],
  boothside: [0, sized(124, 200, (g) => {
    fill(g, PINE, 0, 0, 124, 200);
    fill(g, YELLOW, 0, 10, 124, 26);
    rounded(g, '#ffffff', 16, 46, 92, 82, 8);
    fill(g, '#fff0c4', 22, 52, 80, 70);
    // Keys on hooks
    [[42, 0], [62, 8], [82, 2]].forEach(([x, y]) => doorKey(g, '#c08f1c', x, 86 + y, 0.5));
    fill(g, BRASS, 0, 128, 124, 9);
    rounded(g, '#2f8f64', 14, 148, 96, 42, 8);
  })],
  luggagelockers: [0, sized(104, 200, (g) => {
    fill(g, '#157a78', 0, 0, 104, 200);
    const colors = [TEAL, YELLOW, TEAL, ORANGE, TEAL, RED, PINK, TEAL];
    for (let row = 0; row < 4; row++) for (let k = 0; k < 2; k++) {
      const [x, y, i] = [4 + k * 49, 4 + row * 49, row * 2 + k];
      rounded(g, colors[i], x, y, 47, 45, 4);
      rounded(g, '#ffffff', x + 6, y + 6, 20, 14, 3);
      say(g, String(i + 1), INK, x + 16, y + 8.5, 9);
      disc(g, INK, x + 38, y + 26, 4);
      fill(g, INK, x + 36.5, y + 26, 3, 9);
    }
  })],
  mindthegap: [0, sized(125, 135, (g) => {
    fill(g, YELLOW, 0, 0, 125, 135);
    fill(g, INK, 6, 6, 113, 123);
    fill(g, YELLOW, 9, 9, 107, 117);
    say(g, 'MIND THE GAP', INK, 62.5, 18, 11, 98);
    // A step, a hole and a train
    fill(g, INK, 14, 92, 44, 26);
    fill(g, INK, 80, 92, 34, 26);
    disc(g, INK, 46, 48, 8);
    path(g, INK, [[46, 60], [48, 76], [40, 88]], 9);
    path(g, INK, [[48, 76], [62, 80]], 7);
    path(g, INK, [[46, 62], [60, 58]], 6);
    path(g, INK, [[46, 62], [34, 70]], 6);
    poly(g, RED, [[64, 124], [74, 124], [69, 96]]);
  })],
  noratsign: [0, sized(80, 120, (g) => {
    fill(g, '#ffffff', 0, 0, 80, 120);
    disc(g, RED, 40, 44, 34);
    disc(g, '#ffffff', 40, 44, 27);
    wedge(g, 20, 58, 40, 32);
    path(g, RED, [[18, 22], [62, 66]], 7);
    say(g, 'NO CHEESE', INK, 40, 88, 9, 70);
    say(g, 'ON TRAINS', INK, 40, 103, 9, 70);
  })],
  cupsign: [0, (g) => (fill(g, '#ffe9c4'), disc(g, TEAL, 128, 128, 112), disc(g, '#ffffff', 128, 128, 98), mug(g, RED, 118, 140, 2.1))],
  compassrose: [0, (g) => {
    fill(g, '#f2dfb4');
    disc(g, BRASS, 128, 128, 116);
    disc(g, '#27396b', 128, 128, 107);
    disc(g, '#3f59a0', 128, 128, 82);
    const point = (a, r, w, c, d) => [[1, c], [-1, d]].forEach(([k, color]) => poly(g, color, [[128, 128], [128 + Math.cos(a) * r, 128 + Math.sin(a) * r], [128 + Math.cos(a + k * 0.785) * w, 128 + Math.sin(a + k * 0.785) * w]]));
    [0, 1, 2, 3].forEach((i) => point(i * 1.5708 + 0.785, 74, 22, '#9fd6f2', '#6fb0dc'));
    [0, 1, 2, 3].forEach((i) => point(i * 1.5708, 100, 28, i === 3 ? RED : '#ffffff', i === 3 ? '#b8322b' : '#d5dae6'));
    disc(g, YELLOW, 128, 128, 13);
  }],
  stationclock: [0, (g) => {
    fill(g, PINE);
    disc(g, BRASS, 128, 128, 118);
    disc(g, '#fffaf0', 128, 128, 106);
    for (let i = 0; i < 12; i++) disc(g, INK, 128 + Math.cos(i * 0.5236) * 88, 128 + Math.sin(i * 0.5236) * 88, i % 3 ? 5 : 9);
    path(g, INK, [[128, 128], [128, 62]], 11);
    path(g, INK, [[128, 128], [172, 146]], 13);
    disc(g, RED, 128, 128, 12);
  }],
  benchfront: [0, (g) => (fill(g, '#7a4a2e'), [0, 1, 2].forEach((i) => fill(g, '#94603c', 8, 24 + i * 76, 240, 56)))],
  benchslats: [0, (g) => (fill(g, '#8a5a38'), [0, 1, 2, 3].forEach((i) => fill(g, i % 2 ? '#d9a566' : '#c98f52', 0, i * 64 + 4, N, 56)))],
  casestickers: [0, sized(46, 62, (g) => {
    fill(g, BLUE, 0, 0, 46, 62);
    [10, 34].forEach((x) => fill(g, '#2558ac', x, 0, 2.4, 62));
    disc(g, YELLOW, 15, 17, 9);
    star(g, RED, 15, 17, 7);
    poly(g, '#ffffff', [[25, 26], [42, 30], [39, 44], [22, 40]]);
    disc(g, RED, 32, 35, 4.5);
    rounded(g, LIME, 6, 44, 17, 12, 3);
    say(g, 'ZOO', INK, 14.5, 47, 6);
  })],
  bagprint: [0, sized(42, 44, (g) => {
    fill(g, '#dcae74', 0, 0, 42, 44);
    fill(g, '#c9965a', 0, 0, 42, 5);
    disc(g, GREEN, 21, 25, 13);
    poly(g, '#ffffff', [[15, 32], [27, 32], [24, 21], [18, 21]]);
    path(g, ORANGE, [[21, 22], [21, 16]], 4);
  })],

  // ---- the café
  cafecounter: [0, sized(140, 90, (g) => {
    fill(g, '#a5683f', 0, 0, 140, 90);
    fill(g, '#8a5232', 0, 78, 140, 12);
    rounded(g, '#ffe3cb', 8, 10, 58, 60, 8);
    rounded(g, '#ffe3cb', 74, 10, 58, 60, 8);
    donut(g, 37, 40, 22, '#ff8fbb', '#ffe3cb');
    mug(g, TEAL, 100, 46, 0.86);
  })],
  espresso: [0, sized(74, 44, (g) => {
    fill(g, STEEL, 0, 0, 74, 44);
    fill(g, RED, 0, 0, 74, 9);
    [18, 56].forEach((x) => (disc(g, '#ffffff', x, 17, 5), poly(g, RED, [[x - 1, 18], [x + 1, 18], [x + 3, 13]]), fill(g, INK, x - 6, 25, 12, 5), rounded(g, '#ffffff', x - 5, 32, 10, 8, 2)));
    fill(g, INK, 30, 14, 14, 9);
    fill(g, '#7dff9a', 32, 16, 10, 5);
    fill(g, '#8b98a8', 4, 40, 66, 4);
  })],
  donutcase: [0, sized(136, 38, (g) => {
    fill(g, '#fff3d6', 0, 0, 136, 38);
    [['#ff8fbb', 14], ['#6b3a22', 41], ['#6cc6ef', 68], ['#ffffff', 95], ['#ffc93c', 122]].forEach(([c, x]) => donut(g, x, 20, 11.5, c, '#fff3d6'));
    fill(g, '#c9965a', 0, 32, 136, 6);
    fill(g, '#ffffff', 0, 0, 136, 3);
  })],
  cashregister: [0, sized(42, 28, (g) => {
    fill(g, RED, 0, 0, 42, 28);
    fill(g, INK, 6, 3, 30, 8);
    say(g, '4.50', '#7dff9a', 21, 4.5, 5);
    for (let i = 0; i < 8; i++) fill(g, '#ffffff', 7 + (i % 4) * 7.4, 14 + Math.floor(i / 4) * 6, 5.4, 4);
  })],
  cafemenu: [0, sized(350, 110, (g) => {
    fill(g, '#2f3a33', 0, 0, 350, 110);
    say(g, 'BEAN THERE', YELLOW, 175, 9, 17);
    [['COFFEE', '2', 38], ['COCOA', '3', 60], ['MORE COFFEE', '2', 82]].forEach(([t, p, y]) => {
      word(g, t, '#ffffff', 20, y, t.length * 9.4, 13);
      say(g, p, '#8fe0a0', 146, y, 13);
    });
    donut(g, 210, 70, 25, '#ff8fbb', '#2f3a33');
    disc(g, '#d79043', 268, 70, 25);
    disc(g, '#f3dcae', 268, 70, 10);
    disc(g, '#2f3a33', 268, 70, 7);
    mug(g, TEAL, 318, 74, 0.86);
  })],
  coffeeshelf: [0, sized(184, 200, (g) => {
    shelves(g, 184, 200, '#4a2f22', '#8a5a38', [58, 114, 170]);
    [RED, YELLOW, TEAL, '#ffffff', PINK].forEach((c, i) => {
      rounded(g, c, 14 + i * 33, 18, 25, 40, 4);
      disc(g, '#6b3a22', 26.5 + i * 33, 38, 8, 6, 0.6);
    });
    ['#ffffff', RED, '#ffffff', TEAL].forEach((c, i) => mug(g, c, 32 + i * 40, 98, 0.62));
    [[12, '#c9965a'], [70, '#e6b97c'], [128, '#c9965a']].forEach(([x, c]) => {
      rounded(g, c, x, 128, 46, 42, 9);
      disc(g, '#6b3a22', x + 17, 148, 7, 5, 0.6);
      disc(g, '#6b3a22', x + 29, 154, 7, 5, 0.6);
    });
    for (let i = 0; i < 6; i++) fill(g, i % 2 ? '#7a4a2e' : '#94603c', i * 31, 177, 30, 23);
  })],
  magazinerack: [0, sized(200, 200, (g) => {
    fill(g, NAVY, 0, 0, 200, 200);
    const cover = (x, y, c, draw) => (fill(g, '#ffffff', x - 1.5, y - 1.5, 41, 51), fill(g, c, x, y, 38, 48), draw(x + 19, y + 26));
    const covers = [
      [RED, (x, y) => star(g, YELLOW, x, y, 15)],
      ['#8fd0ee', (x, y) => ratFace(g, x, y, 0.32)],
      [YELLOW, (x, y) => pickle(g, x, y, 0.32)],
      [PINK, (x, y) => donut(g, x, y, 14, '#ffffff', PINK)],
      [LIME, (x, y) => disc(g, RED, x, y, 12)],
      [PURPLE, (x, y) => note(g, '#ffffff', x - 6, y + 12, 0.7)],
      ['#ffffff', (x, y) => mug(g, TEAL, x - 3, y + 5, 0.6)],
      [ORANGE, (x, y) => gear(g, '#ffffff', x, y, 11, 8, ORANGE)],
      [TEAL, (x, y) => wedge(g, x - 14, y + 11, 28, 24)],
      ['#ffb0c8', (x, y) => smile(g, INK, x, y - 4, 13)],
      [BLUE, (x, y) => (disc(g, '#ffffff', x, y, 13), disc(g, BLUE, x + 5, y - 3, 11))],
      [GREEN, (x, y) => (disc(g, '#ffffff', x, y, 12), stare(g, x, y, 0.6, 8))],
    ];
    covers.forEach(([c, draw], i) => cover(7 + (i % 4) * 49, 8 + Math.floor(i / 4) * 66, c, draw));
    [0, 1, 2].forEach((i) => fill(g, '#4a6bb0', 0, 50 + i * 66, 200, 12));
  })],
  sodafridge: [0, sized(82, 200, (g) => {
    fill(g, BLUE, 0, 0, 82, 200);
    say(g, 'COLD', '#ffffff', 41, 7, 14);
    fill(g, '#dff4fb', 7, 28, 68, 158);
    [RED, LIME, ORANGE, PURPLE, YELLOW].forEach((c, row) => {
      for (let i = 0; i < 5; i++) (fill(g, [c, '#ffffff', c, TEAL, c][i], 11 + i * 12.6, 34 + row * 31, 9.6, 21), fill(g, INK, 13.4 + i * 12.6, 31 + row * 31, 4.8, 4));
      fill(g, '#9aa8b8', 7, 55 + row * 31, 68, 4);
    });
    fill(g, '#ffffff', 70, 90, 4, 44);
  })],
  cafetable: [0, (g) => (fill(g, '#ffffff'), disc(g, '#ffffff', 128, 128, 128), disc(g, '#5fc0b9', 128, 128, 112), disc(g, '#ffffff', 128, 128, 98))],
  coffeecat: [0, sized(250, 165, (g) => {
    fill(g, '#7fd0ce', 0, 0, 250, 165);
    disc(g, '#ffe9b0', 176, 70, 58);
    // A cat that has had enough coffee
    disc(g, '#e88f3c', 88, 150, 58, 46);
    sides.forEach((a) => (poly(g, '#e88f3c', [[88 + a * 12, 50], [88 + a * 44, 24], [88 + a * 44, 76]]), poly(g, '#ffb3c1', [[88 + a * 24, 50], [88 + a * 38, 36], [88 + a * 39, 62]])));
    disc(g, '#e88f3c', 88, 82, 46, 39);
    [-14, 0, 14].forEach((a) => fill(g, '#c46f22', 85 + a, 44, 6, 17));
    sides.forEach((a) => (disc(g, '#ffffff', 88 + a * 19, 78, 15), disc(g, INK, 88 + a * 19, 78, 5)));
    disc(g, PINK, 88, 95, 5, 4);
    smile(g, INK, 88, 95, 14, 0.7);
    mug(g, RED, 182, 118, 1.3);
    path(g, '#e88f3c', [[128, 138], [150, 122]], 17);
    say(g, 'MORE', INK, 190, 18, 18);
  })],
  donutposter: [0, sized(160, 155, (g) => {
    fill(g, '#ffd3e2', 0, 0, 160, 155);
    for (let k = 0; k < 16; k += 2) poly(g, '#ffc0d6', [[80, 72], [80 + Math.cos(k * 0.3927) * 140, 72 + Math.sin(k * 0.3927) * 140], [80 + Math.cos((k + 1) * 0.3927) * 140, 72 + Math.sin((k + 1) * 0.3927) * 140]]);
    donut(g, 80, 68, 54, '#ff7fb0', '#ffd3e2');
    stare(g, 80, 44, 1, 15, 5.5);
    fill(g, RED, 0, 128, 160, 27);
    say(g, 'O YES', '#ffffff', 80, 134, 15);
  })],
  bagelsign: [0, sized(80, 110, (g) => {
    fill(g, '#3a2a22', 0, 0, 80, 110);
    disc(g, '#d79043', 40, 42, 28);
    disc(g, '#e9b26a', 40, 40, 22);
    [[26, 32], [38, 22], [54, 34], [52, 52], [30, 54]].forEach(([x, y]) => disc(g, '#fff3d6', x, y, 2.6, 1.8, x));
    disc(g, '#3a2a22', 40, 42, 9);
    say(g, 'BAGELS', '#ffffff', 40, 84, 13, 66);
  })],
  icingpink: [0, (g) => (fill(g, '#dc9c4c'), donut(g, 128, 128, 128, '#ff8fbb', '#a86a2c'))],
  icingchoco: [0, (g) => (fill(g, '#dc9c4c'), donut(g, 128, 128, 128, '#6b3a22', '#a86a2c'))],
  icingblue: [0, (g) => (fill(g, '#dc9c4c'), donut(g, 128, 128, 128, '#6cc6ef', '#a86a2c'))],
  coffeesleeve: [0, frontal((g) => (fill(g, TEAL), disc(g, '#ffffff', 128, 128, 86), disc(g, '#6b3a22', 128, 128, 58, 44, 0.5), path(g, '#ffffff', [[92, 154], [118, 124], [136, 132], [164, 102]], 13)))],
  bageltop: [0, (g) => {
    fill(g, '#d79043');
    disc(g, '#e9b26a', 128, 128, 108);
    const d = dice(4);
    for (let i = 0; i < 22; i++) disc(g, '#fff3d6', 128 + Math.cos(i * 0.9) * (62 + d() * 40), 128 + Math.sin(i * 0.9) * (62 + d() * 40), 8, 5, i);
    disc(g, '#b06d28', 128, 128, 40);
    disc(g, '#7a4a1c', 128, 128, 30);
  }],

  // ---- the passage
  octopusband: [0, sized(350, 210, (g) => {
    fill(g, '#ffd76b', 0, 0, 350, 210);
    for (let k = 0; k < 20; k += 2) poly(g, '#ffcb45', [[175, 100], [175 + Math.cos(k * 0.314) * 260, 100 + Math.sin(k * 0.314) * 260], [175 + Math.cos((k + 1) * 0.314) * 260, 100 + Math.sin((k + 1) * 0.314) * 260]]);
    // One octopus, and enough arms for a whole band
    [[[140, 120], [90, 150], [56, 132], [48, 96]], [[210, 120], [262, 150], [292, 130], [302, 96]], [[150, 130], [120, 178], [84, 186], [66, 172]], [[200, 130], [230, 178], [268, 188], [290, 172]], [[165, 138], [158, 176], [146, 188]], [[185, 138], [194, 176], [206, 188]]].forEach((pts) => {
      path(g, '#c9406f', pts, 21);
      path(g, '#f0668f', pts, 15);
    });
    disc(g, '#c9406f', 175, 88, 59, 65);
    disc(g, '#f0668f', 175, 88, 54, 60);
    stare(g, 175, 88, 1.5, 15, 7);
    smile(g, INK, 175, 100, 17);
    sides.forEach((a) => disc(g, '#ff9db8', 175 + a * 37, 106, 8, 6));
    fill(g, RED, 135, 40, 80, 8);
    rounded(g, RED, 147, 14, 56, 30, 10);
    // Trumpet, guitar, drum, tambourine, and a plate for coins
    poly(g, BRASS, [[42, 88], [18, 62], [8, 46], [60, 46], [54, 88]]);
    disc(g, '#b98516', 34, 46, 26, 7);
    disc(g, '#8a5532', 306, 90, 23, 26);
    disc(g, '#8a5532', 306, 58, 17, 18);
    disc(g, INK, 306, 78, 8);
    fill(g, '#5b3a22', 302, 12, 8, 50);
    fill(g, INK, 296, 8, 20, 10);
    fill(g, RED, 30, 158, 56, 34);
    disc(g, '#ffffff', 58, 158, 28, 7);
    poly(g, '#ffffff', [[30, 170], [44, 192], [58, 170], [72, 192], [86, 170], [86, 175], [72, 192], [58, 176], [44, 192], [30, 175]]);
    disc(g, TEAL, 300, 170, 24);
    disc(g, '#ffe38a', 300, 170, 17);
    [0, 1, 2, 3, 4].forEach((i) => disc(g, BRASS, 300 + Math.cos(i * 1.257) * 24, 170 + Math.sin(i * 1.257) * 24, 5));
    disc(g, '#ffffff', 176, 194, 34, 9);
    [[164, 191], [178, 194], [190, 190]].forEach(([x, y]) => disc(g, BRASS, x, y, 6, 4));
    [[112, 40], [240, 34], [96, 84]].forEach(([x, y], i) => note(g, [PURPLE, TEAL, RED][i], x, y, 0.62));
  })],
  buskerrug: [0, sized(240, 210, (g) => {
    fill(g, '#b8322b', 0, 0, 240, 210);
    fill(g, YELLOW, 10, 10, 220, 190);
    fill(g, '#24507f', 18, 18, 204, 174);
    for (let i = 0; i < 6; i++) [28, 182].forEach((y) => poly(g, i % 2 ? ORANGE : LIME, [[24 + i * 34, y], [41 + i * 34, y - 9], [58 + i * 34, y], [41 + i * 34, y + 9]]));
    disc(g, YELLOW, 120, 105, 54);
    disc(g, '#b8322b', 120, 105, 44);
    star(g, YELLOW, 120, 105, 40, 8);
    disc(g, '#24507f', 120, 105, 12);
    sides.forEach((a) => sides.forEach((c) => disc(g, PINK, 120 + a * 80, 105 + c * 48, 12)));
  })],
  synthstand: [0, sized(130, 60, (g) => {
    fill(g, INK, 0, 0, 130, 60);
    [RED, ORANGE, YELLOW, LIME, TEAL, BLUE, PURPLE].forEach((c, i) => poly(g, c, [[i * 16 + 8, 0], [i * 16 + 20, 0], [i * 16 + 32, 60], [i * 16 + 20, 60]]));
    fill(g, INK, 26, 19, 78, 23);
    say(g, 'OCTO', '#ffffff', 65, 23, 15);
  })],
  sidekeys: [0, (g) => {
    fill(g, '#ffffff');
    for (let i = 1; i < 10; i++) fill(g, '#9aa8b8', 0, i * 25.6 - 2, N, 4);
    [1, 2, 4, 5, 6, 8, 9].forEach((i) => fill(g, INK, 0, i * 25.6 - 8, 150, 16));
  }],
  notestaff: [0, sized(270, 130, (g) => {
    fill(g, '#fff6df', 0, 0, 270, 130);
    [40, 52, 64, 76, 88].forEach((y) => fill(g, '#7a4fc9', 0, y, 270, 3));
    path(g, '#7a4fc9', [[30, 94], [22, 82], [32, 66], [42, 74], [34, 84], [22, 74], [24, 56], [38, 40], [36, 26], [28, 34], [32, 106], [22, 110]], 5);
    [[70, 82, RED], [104, 70, ORANGE], [138, 78, GREEN], [174, 58, BLUE], [212, 70, '#d14f9b']].forEach(([x, y, c], i) => {
      note(g, c, x, y, 1.05);
      stare(g, x, y - 1, 0.35, 11, 5.5);
      if (i % 2) smile(g, INK, x, y + 1, 4);
    });
    disc(g, YELLOW, 250, 26, 13);
    sun(g, YELLOW, 250, 26, 11);
  })],
  waysigns: [0, sized(250, 170, (g) => {
    fill(g, '#26303a', 0, 0, 250, 170);
    [['TRAINS', RED, 0], ['SHOPS', BLUE, Math.PI], ['MOON', ORANGE, -Math.PI / 2], ['CHEESE', GREEN, 0]].forEach(([t, c, turn], i) => {
      const y = 7 + i * 40;
      rounded(g, c, 8, y, 234, 35, 7);
      const left = turn === Math.PI;
      disc(g, '#ffffff', left ? 28 : 222, y + 17.5, 14);
      arrow(g, c, left ? 28 : 222, y + 17.5, 0.42, turn);
      word(g, t, '#ffffff', left ? 54 : 22, y + 9, t.length * 17, 17);
    });
  })],
  walkposter: [0, sized(100, 140, (g) => {
    fill(g, '#8fdccf', 0, 0, 100, 140);
    disc(g, '#ffffff', 50, 60, 39);
    // A shoe that goes for a walk by itself, in its own little shoes
    path(g, INK, [[42, 70], [32, 82], [36, 94]], 4.5);
    path(g, INK, [[62, 70], [66, 82], [60, 94]], 4.5);
    [[39, 95], [64, 95]].forEach(([x, y]) => (rounded(g, BLUE, x - 7, y - 4, 16, 8, 3.5), fill(g, '#ffffff', x - 7, y + 2.6, 16, 2.4)));
    poly(g, RED, [[25, 30], [51, 30], [56, 46], [79, 54], [81, 66], [25, 66]]);
    rounded(g, '#ffffff', 21, 64, 64, 8, 4);
    [0, 1, 2].forEach((i) => path(g, '#ffffff', [[48 + i * 5.5, 37 + i * 5.5], [56 + i * 5.5, 34 + i * 5]], 2.6));
    stare(g, 37, 42, 0.6, 9, 5.5);
    smile(g, INK, 37, 50, 6);
    fill(g, NAVY, 0, 108, 100, 32);
    say(g, 'GO WALK', '#ffffff', 50, 117, 13, 84);
  })],

  // ---- the platform
  bumpstrip: [0, (g) => {
    fill(g, YELLOW);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) (disc(g, '#d99a12', x * 64 + 35, y * 64 + 36, 20), disc(g, '#ffe07a', x * 64 + 31, y * 64 + 31, 17));
  }],
  stationpillar: [0, sized(42, 320, (g) => {
    fill(g, PINE, 0, 0, 42, 320);
    [3, 34].forEach((x) => fill(g, '#2f8f64', x, 0, 5, 320));
    for (let y = 8; y < 320; y += 21) [5.5, 36.5].forEach((x) => disc(g, '#8fd0ae', x, y, 1.7));
    rounded(g, '#ffffff', 9, 88, 24, 84, 3);
    [...'PICKLE'].forEach((l, i) => word(g, l, PINE, 16.5, 92 + i * 13, 9, 10));
    disc(g, RED, 21, 62, 13);
    say(g, '7', '#ffffff', 21, 55, 14);
    fill(g, YELLOW, 0, 214, 42, 26);
    [-8, 6, 20, 34].forEach((x) => poly(g, INK, [[x, 240], [x + 7, 240], [x + 19, 214], [x + 12, 214]]));
    fill(g, '#123f2b', 0, 294, 42, 26);
  })],
  picklestreet: [0, sized(240, 62, (g) => {
    fill(g, '#ffffff', 0, 0, 240, 62);
    for (let i = 0; i < 30; i++) [0, 56].forEach((y) => fill(g, i % 2 ? PINE : YELLOW, i * 8, y, 8, 6));
    for (let i = 0; i < 7; i++) [0, 232].forEach((x) => fill(g, i % 2 ? YELLOW : PINE, x, 6 + i * 7.2, 8, 7.2));
    fill(g, '#24507f', 11, 9, 218, 44);
    say(g, 'PICKLE ST', '#ffffff', 131, 20, 22, 162);
    g.save();
    g.translate(29, 31);
    g.scale(0.34, 0.34);
    pickle(g, 0, 0, 1);
    g.restore();
  })],
  linemap: [0, sized(290, 130, (g) => {
    fill(g, '#ffffff', 0, 0, 290, 130);
    fill(g, RED, 0, 0, 290, 27);
    bullet(g, '7', YELLOW, 20, 13.5, 10);
    say(g, 'THE LONG WAY HOME', '#ffffff', 158, 7, 13, 232);
    path(g, RED, [[20, 84], [270, 84]], 9);
    [['ZOO', 26], ['MOON', 73], ['PICKLE', 132], ['BED', 190], ['CHEESE', 248]].forEach(([t, x], i) => {
      disc(g, INK, x, 84, i === 2 ? 14 : 9);
      disc(g, i === 2 ? YELLOW : '#ffffff', x, 84, i === 2 ? 10.5 : 6);
      say(g, t, INK, x, 105, 9, 50);
    });
    star(g, RED, 132, 84, 9);
    // What there is at every stop
    disc(g, '#c98a4e', 26, 54, 10);
    sides.forEach((a) => disc(g, '#c98a4e', 26 + a * 9, 46, 5));
    stare(g, 26, 52, 0.4, 8, 5);
    disc(g, '#c6ced8', 73, 54, 12);
    [[69, 50, 3], [77, 57, 4], [70, 60, 2]].forEach(([x, y, r]) => disc(g, '#9aa8b8', x, y, r));
    pickle(g, 132, 50, 0.27);
    fill(g, '#8a5532', 174, 58, 32, 8);
    fill(g, '#8fd0ee', 180, 50, 26, 9);
    fill(g, '#ffffff', 174, 50, 9, 8);
    wedge(g, 234, 64, 28, 21);
  })],
  cheeseposter: [0, sized(125, 170, (g) => {
    fill(g, BLUE, 0, 0, 125, 170);
    disc(g, '#4a86e0', 62, 84, 58);
    wedge(g, 14, 116, 97, 70);
    stare(g, 62, 86, 1, 15, 6);
    smile(g, INK, 62, 95, 13);
    say(g, 'CHEESE', YELLOW, 62.5, 13, 22, 106);
    fill(g, YELLOW, 0, 134, 125, 36);
    say(g, 'EAT MORE', INK, 62.5, 144, 16, 104);
  })],
  notunnel: [0, sized(150, 160, (g) => {
    fill(g, YELLOW, 0, 0, 150, 160);
    fill(g, INK, 6, 6, 138, 148);
    fill(g, '#ffffff', 10, 10, 130, 140);
    fill(g, RED, 10, 10, 130, 30);
    say(g, 'KEEP OUT', '#ffffff', 75, 17, 16, 116);
    // A dark tunnel, and who's inside
    disc(g, '#39435c', 75, 92, 46, 44);
    fill(g, '#39435c', 29, 92, 92, 36);
    fill(g, '#ffffff', 10, 128, 130, 22);
    stare(g, 60, 74, 0.8, 8, 5);
    stare(g, 92, 90, 1.1, 8, 5);
    stare(g, 56, 110, 0.6, 8, 5);
    say(g, 'RATS ONLY', INK, 75, 134, 11, 104);
  })],
  elevatordoors: [0, sized(180, 220, (g) => {
    fill(g, '#8b98a8', 0, 0, 180, 220);
    fill(g, INK, 58, 7, 64, 20);
    word(g, '- 9', '#ff7b70', 72, 11, 34, 12);
    [12, 91].forEach((x, i) => {
      fill(g, STEEL, x, 34, 77, 186);
      for (let k = 0; k < 7; k++) poly(g, ['#b4bfcb', '#dbe3ea'][k % 2], [[x, 60 + k * 24], [x + 77, 46 + k * 24], [x + 77, 52 + k * 24], [x, 66 + k * 24]]);
      disc(g, PINE, x + 38, 122, 25);
      bullet(g, i ? 'P' : 'U', PINE, x + 38, 122, 22);
    });
    fill(g, INK, 89, 34, 2, 186);
    [[166, 1], [166, -1]].forEach(([, k], i) => (disc(g, '#ffffff', 173, 116 + i * 16, 6), poly(g, i ? RED : GREEN, [[169.5, 116 + i * 16 + k * 2], [176.5, 116 + i * 16 + k * 2], [173, 116 + i * 16 - k * 3.6]])));
  })],
  gummachine: [0, sized(90, 192, (g) => {
    fill(g, PURPLE, 0, 0, 90, 192);
    say(g, 'GUM', '#ffffff', 45, 9, 20);
    rounded(g, '#ffffff', 8, 38, 74, 92, 8);
    fill(g, '#ffe9f3', 12, 42, 66, 84);
    const d = dice(31);
    for (let i = 0; i < 70; i++) disc(g, RAINBOW[Math.floor(d() * 8)], 17 + d() * 56, 60 + d() * 62, 5.4);
    fill(g, '#5a2f9c', 8, 140, 74, 44);
    disc(g, BRASS, 28, 160, 12);
    fill(g, '#8a6414', 18, 157.5, 20, 5);
    rounded(g, INK, 48, 150, 28, 24, 5);
    disc(g, RED, 62, 167, 6);
  })],
  juicemachine: [0, sized(92, 192, (g) => {
    fill(g, TEAL, 0, 0, 92, 192);
    say(g, 'JUICE', '#ffffff', 46, 9, 18);
    disc(g, ORANGE, 34, 84, 25);
    disc(g, '#ffd08a', 34, 84, 20);
    [0, 1, 2, 3, 4, 5].forEach((i) => poly(g, ORANGE, [[34, 84], [34 + Math.cos(i * 1.047) * 17, 84 + Math.sin(i * 1.047) * 17], [34 + Math.cos(i * 1.047 + 0.66) * 17, 84 + Math.sin(i * 1.047 + 0.66) * 17]]));
    poly(g, GREEN, [[34, 60], [46, 46], [56, 52], [44, 60]]);
    stare(g, 34, 80, 0.8, 9, 5.5);
    smile(g, INK, 34, 88, 7);
    [[RED, 44], [LIME, 64], [PURPLE, 84], [YELLOW, 104]].forEach(([c, y]) => (rounded(g, '#ffffff', 68, y - 7, 18, 14, 4), disc(g, c, 77, y, 5)));
    rounded(g, INK, 12, 130, 52, 48, 6);
    poly(g, '#ffffff', [[28, 146], [48, 146], [45, 172], [31, 172]]);
    poly(g, ORANGE, [[30, 155], [46, 155], [45, 172], [31, 172]]);
    path(g, RED, [[40, 155], [46, 138]], 3);
  })],
  platformsign: [0, sized(220, 46, (g) => {
    fill(g, INK, 0, 0, 220, 46);
    fill(g, '#ffffff', 0, 4, 220, 2.4);
    bullet(g, '7', RED, 24, 25, 15);
    say(g, 'PICKLE ST', '#ffffff', 124, 16, 18, 148);
  })],
  nexttrain: [0, sized(220, 42, (g) => {
    fill(g, '#141a2c', 0, 0, 220, 42);
    bullet(g, '7', RED, 22, 21, 14);
    say(g, 'MOON', '#ffd76b', 78, 12, 18);
    say(g, '5 MIN', '#7dff9a', 168, 12, 18);
  })],

  // ---- the tunnel
  railtrack: [0, (g) => {
    fill(g, '#5a6278');
    const d = dice(19);
    for (let i = 0; i < 34; i++) disc(g, ['#6d758a', '#4b5266'][i % 2], d() * 230 + 13, d() * 236 + 10, 6 + d() * 5, 4 + d() * 3);
    [28, 156].forEach((x) => (fill(g, '#6b4429', x, 10, 60, 236), fill(g, '#85583a', x + 5, 10, 50, 236)));
    [62, 180].forEach((y) => (fill(g, '#8b95a5', 0, y - 4, N, 20), fill(g, '#e4e9ee', 0, y - 1, N, 9)));
  }],
  bufferstripes: [0, (g) => {
    fill(g, '#ffffff');
    [-1, 0, 1].forEach((i) => poly(g, RED, [[i * 128, 256], [i * 128 + 64, 256], [i * 128 + 192, 0], [i * 128 + 128, 0]]));
    disc(g, YELLOW, 128, 128, 62);
    disc(g, INK, 128, 128, 40);
  }],
  electricbox: [0, sized(140, 200, (g) => {
    fill(g, '#aab4c0', 0, 0, 140, 200);
    [6, 72].forEach((x, i) => {
      rounded(g, '#c9d1da', x, 8, 62, 184, 6);
      [0, 1, 2, 3].forEach((k) => fill(g, '#8b98a8', x + 11, 20 + k * 9, 40, 4));
      poly(g, INK, [[x + 31, 62], [x + 59, 112], [x + 3, 112]]);
      poly(g, YELLOW, [[x + 31, 69], [x + 53, 108.5], [x + 9, 108.5]]);
      poly(g, INK, [[x + 34, 78], [x + 23, 94], [x + 30, 94], [x + 27, 106], [x + 39, 90], [x + 32, 90]]);
      disc(g, INK, i ? x + 8 : x + 54, 136, 4);
    });
    say(g, 'ZAP!', RED, 37, 154, 17);
    say(g, 'OUCH', RED, 103, 154, 17, 48);
  })],
  signalface: [0, sized(36, 166, (g) => {
    fill(g, INK, 0, 0, 36, 166);
    [[RED, 24], [YELLOW, 50], [GREEN, 76]].forEach(([c, y]) => (disc(g, '#565b6b', 18, y, 12.4), disc(g, c, 18, y, 9.6)));
    fill(g, '#ffffff', 5, 98, 26, 22);
    say(g, '42', INK, 18, 103, 12);
    [128, 136, 144].forEach((y) => fill(g, '#565b6b', 6, y, 24, 3));
  })],
  graffitirat: [0, sized(230, 170, (g) => {
    fill(g, '#4d5875', 0, 0, 230, 170);
    [[36, 36, PINK, 27], [196, 40, TEAL, 30], [190, 138, ORANGE, 26], [40, 134, LIME, 24]].forEach(([x, y, c, r]) => disc(g, c, x, y, r));
    poly(g, YELLOW, [[78, 52], [70, 8], [94, 26], [115, 2], [136, 26], [160, 8], [152, 52]]);
    [[78, 18], [115, 12], [152, 18]].forEach(([x, y]) => disc(g, RED, x, y + 6, 5));
    ratFace(g, 115, 92, 1.16);
    path(g, '#ffffff', [[14, 158], [40, 148], [66, 160], [92, 150]], 5);
    [[36, 62, 14], [196, 70, 18], [190, 160, 12]].forEach(([x, y, l], i) => fill(g, [PINK, TEAL, ORANGE][i], x - 2, y, 4, l));
    say(g, 'KING', '#ffffff', 199, 97, 13);
  })],
  tunnelart: [0, sized(240, 130, (g) => {
    fill(g, '#3a435c', 0, 0, 240, 130);
    const letters = (c, dx, dy, w) => {
      path(g, c, [[34 + dx, 28 + dy], [58 + dx, 62 + dy], [82 + dx, 28 + dy]], w);
      path(g, c, [[58 + dx, 62 + dy], [58 + dx, 98 + dy]], w);
      disc(g, c, 142 + dx, 63 + dy, 38 + (w - 22) / 2, 38 + (w - 22) / 2);
      path(g, c, [[208 + dx, 28 + dy], [208 + dx, 72 + dy]], w);
      disc(g, c, 208 + dx, 98 + dy, w / 2);
    };
    letters('#ffffff', 0, 0, 38);
    letters(PURPLE, 0, 0, 28);
    letters('#ff8fc4', -2, -2, 17);
    disc(g, '#3a435c', 142, 63, 15);
    disc(g, YELLOW, 142, 63, 12);
    [[18, 108], [102, 112], [184, 18], [106, 20]].forEach(([x, y], i) => star(g, [LIME, '#53e0ff', ORANGE, YELLOW][i], x, y, 11));
  })],

  // ---- the new train car
  cabfront: [0, sized(104, 82, (g) => {
    fill(g, NAVY, 0, 0, 104, 82);
    fill(g, RED, 0, 0, 104, 10);
    fill(g, YELLOW, 0, 10, 104, 5);
    rounded(g, '#34508a', 9, 24, 40, 48, 6);
    rounded(g, '#34508a', 55, 24, 40, 48, 6);
    [30, 38, 46].forEach((y) => fill(g, NAVY, 16, y, 26, 4));
    bullet(g, '7', RED, 75, 44, 14);
  })],
  drivepanel: [0, sized(54, 104, (g) => {
    fill(g, '#3d4a63', 0, 0, 54, 104);
    [[14, 14, RED], [32, 14, YELLOW], [14, 32, LIME], [32, 32, '#53e0ff']].forEach(([x, y, c]) => (disc(g, INK, x, y, 7.5), disc(g, c, x, y, 5.5)));
    disc(g, '#ffffff', 24, 56, 12);
    poly(g, RED, [[22, 56], [26, 56], [31, 47]]);
    [76, 86, 96].forEach((y, i) => (fill(g, INK, 8, y - 2, 34, 4), fill(g, [ORANGE, PINK, TEAL][i], 12 + i * 9, y - 4, 7, 8)));
  })],
  tunnelview: [0, sized(95, 85, (g) => {
    fill(g, '#232c4a', 0, 0, 95, 85);
    disc(g, '#3a4773', 47, 46, 40, 38);
    disc(g, '#51619a', 47, 46, 27, 26);
    disc(g, '#ffe9a8', 47, 46, 13, 12);
    poly(g, '#2c3553', [[42, 50], [52, 50], [95, 85], [0, 85]]);
    poly(g, '#e4e9ee', [[43, 52], [45, 52], [22, 85], [14, 85]]);
    poly(g, '#e4e9ee', [[49, 52], [51, 52], [81, 85], [73, 85]]);
    [58, 66, 77].forEach((y, i) => fill(g, '#8a5a38', 38 - i * 11, y, 18 + i * 22, 2 + i));
    [[12, 30], [83, 30], [25, 38], [70, 38]].forEach(([x, y], i) => disc(g, YELLOW, x, y, i < 2 ? 4 : 2.5));
  })],
  trainseats: [0, (g) => {
    fill(g, '#d9782a');
    rounded(g, ORANGE, 10, 14, 236, 226, 44);
    rounded(g, '#ffa565', 34, 34, 188, 150, 40);
  }],
  trainbacks: [0, (g) => {
    fill(g, '#d9782a');
    rounded(g, ORANGE, 10, 10, 236, 236, 40);
    disc(g, '#d9782a', 128, 128, 44, 70);
  }],
  carad1: [0, sized(220, 50, (g) => {
    fill(g, '#ffe38a', 0, 0, 220, 50);
    disc(g, '#c9a06a', 32, 28, 17);
    disc(g, '#8a5532', 32, 28, 12);
    disc(g, '#c9a06a', 32, 28, 6);
    path(g, '#e6c08a', [[8, 45], [54, 45]], 7);
    path(g, '#e6c08a', [[52, 44], [56, 26]], 6);
    sides.forEach((a) => (path(g, '#e6c08a', [[56, 26], [56 + a * 5, 15]], 3), disc(g, INK, 56 + a * 5, 14, 2.4)));
    say(g, 'SNAIL TAXI', RED, 142, 9, 15, 138);
    say(g, 'NEVER ON TIME', INK, 142, 32, 9, 138);
  })],
  carad2: [0, sized(220, 50, (g) => {
    fill(g, '#2f7f6e', 0, 0, 220, 50);
    disc(g, '#ffffff', 190, 25, 20);
    disc(g, '#8fd0ee', 190, 25, 17);
    poly(g, '#8b98a8', [[176, 34], [204, 34], [200, 40], [180, 40]]);
    disc(g, '#7f8cab', 190, 26, 8, 9);
    disc(g, '#98a5bf', 190, 16, 6);
    stare(g, 190, 15, 0.3, 8, 6);
    say(g, 'PIGEON AIR', '#ffffff', 86, 9, 15, 148);
    say(g, 'FLIES ALMOST ANYWHERE', '#ffe38a', 86, 32, 8, 152);
  })],
  carad3: [0, sized(150, 50, (g) => {
    fill(g, PINK, 0, 0, 150, 50);
    [18, 132].forEach((x) => (disc(g, '#ffffff', x, 25, 13), stare(g, x, 23, 0.6, 8, 5), smile(g, INK, x, 28, 5)));
    say(g, 'SIT DOWN', '#ffffff', 75, 9, 13, 82);
    say(g, 'STAND UP', INK, 75, 28, 13, 82);
  })],
  carstops: [0, sized(170, 36, (g) => {
    fill(g, '#141a2c', 0, 0, 170, 36);
    fill(g, '#46507a', 12, 16, 146, 4);
    for (let i = 0; i < 9; i++) (disc(g, '#46507a', 15 + i * 17.5, 18, 6.5), disc(g, i < 5 ? '#ffd76b' : i === 5 ? '#ff7b70' : '#7f8ab8', 15 + i * 17.5, 18, 4.6));
  })],

  // ---- the old train car
  dinercloth: [0, (g) => {
    fill(g, '#ffffff');
    fill(g, '#c22f3a', 0, 0, N, 26);
    [32, 96, 160, 224].forEach((x) => (disc(g, '#e8c3b0', x, 226, 26, 22), disc(g, '#ffffff', x, 222, 20, 17), disc(g, '#e8c3b0', x, 222, 6)));
    fill(g, '#ffffff', 0, 26, N, 176);
    [[64, 80], [192, 80], [0, 140], [128, 140], [256, 140]].forEach(([x, y]) => [0, 1, 2, 3].forEach((k) => disc(g, '#f3b9b4', x + Math.cos(k * 1.571) * 11, y + Math.sin(k * 1.571) * 11, 8)));
    [[64, 80], [192, 80], [0, 140], [128, 140], [256, 140]].forEach(([x, y]) => disc(g, YELLOW, x, y, 6));
  }],
  dinertop: [0, sized(96, 74, (g) => {
    fill(g, '#ffffff', 0, 0, 96, 74);
    fill(g, '#c22f3a', 3, 3, 90, 68);
    fill(g, '#ffffff', 6, 6, 84, 62);
    [26, 70].forEach((x) => (disc(g, '#c9d3dc', x, 36, 16), disc(g, '#ffffff', x, 36, 14), disc(g, '#e6ecf1', x, 36, 9), fill(g, '#9aa8b8', x - 20, 26, 2, 22), fill(g, '#9aa8b8', x + 18, 26, 2, 22)));
    wedge(g, 20, 42, 13, 11);
    disc(g, '#dc9c4c', 70, 36, 7);
  })],
  redleather: [0, (g) => {
    fill(g, '#b3262f');
    [[64, 64], [192, 64], [0, 192], [128, 192], [256, 192]].forEach(([x, y]) => (disc(g, '#cf3d44', x, y, 56), disc(g, '#dd5a5e', x - 8, y - 12, 34, 28)));
    [[0, 64], [128, 64], [256, 64], [64, 192], [192, 192]].forEach(([x, y]) => (disc(g, '#8c1a22', x, y, 13), disc(g, BRASS, x, y, 8)));
  }],
  buffetfront: [0, (g) => {
    fill(g, '#7a4425');
    rounded(g, '#a8653a', 20, 28, 216, 188, 18);
    rounded(g, '#93552f', 36, 44, 184, 156, 12);
    poly(g, BRASS, [[128, 60], [204, 122], [128, 184], [52, 122]]);
    poly(g, '#c22f3a', [[128, 76], [184, 122], [128, 168], [72, 122]]);
    star(g, BRASS, 128, 122, 26, 8);
    fill(g, BRASS, 0, 0, N, 12);
    fill(g, '#4a2f22', 0, 232, N, 24);
  }],
  buffetshelf: [0, sized(230, 110, (g) => {
    shelves(g, 230, 110, '#5b3220', '#a8653a', [50, 102]);
    [['#7dcf6a', 14], ['#ff8a5c', 32], ['#c78cf0', 50], ['#ffd34d', 68]].forEach(([c, x]) => (rounded(g, c, x, 20, 13, 30, 3), fill(g, c, x + 4, 9, 5, 12), fill(g, INK, x + 3.5, 6, 6, 5), fill(g, '#ffffff', x + 1.5, 30, 10, 11)));
    // A cake, a teapot, cups, and a mouse that lives there
    fill(g, '#ffffff', 96, 26, 50, 24);
    fill(g, '#ff9fc0', 96, 26, 50, 8);
    [102, 113, 124, 135].forEach((x) => (disc(g, '#ff9fc0', x + 2, 34, 5), disc(g, RED, x + 3, 22, 4.5)));
    disc(g, '#8fd0ee', 180, 34, 18, 16);
    path(g, '#8fd0ee', [[196, 36], [206, 24], [212, 22]], 6);
    disc(g, '#8fd0ee', 180, 17, 8, 4);
    disc(g, YELLOW, 180, 12, 3.4);
    [22, 52, 82].forEach((x, i) => (disc(g, ['#ffffff', '#ffd9e4', '#ffffff'][i], x + 12, 90, 5), rounded(g, ['#ffffff', '#ffd9e4', '#ffffff'][i], x - 11, 80, 22, 22, 6), star(g, [RED, TEAL, PURPLE][i], x, 91, 6)));
    disc(g, '#3a1f14', 140, 102, 17, 20);
    fill(g, '#a8653a', 118, 102, 44, 8);
    stare(g, 140, 92, 0.6, 9, 5);
    [178, 196, 214].forEach((x, i) => (fill(g, ['#6b3a22', '#ffb0c8', '#6b3a22'][i], x - 8, 78, 16, 24), fill(g, '#ffffff', x - 8, 84, 16, 3)));
  })],

  // ---- the control room
  consolefront: [0, (g) => {
    fill(g, NAVY);
    fill(g, '#57c3e8', 0, 0, N, 20);
    rounded(g, '#34508a', 18, 44, 220, 180, 20);
    [78, 108, 138].forEach((y) => rounded(g, NAVY, 46, y, 104, 14, 7));
    [[RED, 190, 86], [YELLOW, 190, 126], [LIME, 190, 166]].forEach(([c, x, y]) => (disc(g, NAVY, x, y, 19), disc(g, c, x, y, 13)));
    rounded(g, NAVY, 46, 176, 104, 28, 8);
  }],
  controlbuttons: [0, (g) => {
    fill(g, '#3d4a63');
    [RED, YELLOW, LIME, '#53e0ff', ORANGE, PINK].forEach((c, i) => {
      const [x, y] = [24 + (i % 3) * 30, 70 + Math.floor(i / 3) * 80];
      fill(g, INK, x - 11, y - 24, 22, 48);
      fill(g, c, x - 8, y - 18, 16, 36);
    });
    [124, 146, 168].forEach((x, i) => (fill(g, INK, x - 3, 40, 6, 176), fill(g, '#ffffff', x - 9, 64 + i * 46, 18, 28)));
    disc(g, '#ffffff', 214, 80, 27, 54);
    poly(g, RED, [[210, 84], [218, 84], [230, 44]]);
    disc(g, INK, 214, 184, 24, 44);
    disc(g, RED, 214, 182, 18, 34);
  }],
  trackboard: [0, sized(480, 185, (g) => {
    fill(g, '#131b36', 0, 0, 480, 185);
    for (let x = 0; x < 13; x++) fill(g, '#1d284a', x * 40, 0, 1.6, 185);
    for (let y = 0; y < 5; y++) fill(g, '#1d284a', 0, y * 40 + 12, 480, 1.6);
    const lines = [
      [RED, [[16, 54], [150, 54], [196, 100], [330, 100], [366, 64], [464, 64]]],
      [BLUE, [[16, 140], [110, 140], [186, 64], [300, 64], [390, 154], [464, 154]]],
      [ORANGE, [[60, 30], [60, 164], [240, 164], [300, 124], [464, 124]]],
      [GREEN, [[16, 92], [110, 92], [150, 132], [262, 132], [330, 40], [464, 40]]],
    ];
    lines.forEach(([c, pts]) => path(g, c, pts, 7));
    [[60, 54], [60, 92], [60, 140], [110, 54], [196, 100], [250, 64], [262, 132], [300, 124], [330, 100], [366, 64], [420, 40], [420, 124], [420, 154], [130, 164]].forEach(([x, y]) => (disc(g, '#ffffff', x, y, 5.5), disc(g, '#131b36', x, y, 3)));
    // Where all the trains are
    [[128, 54, RED, '7'], [226, 64, BLUE, 'A'], [360, 124, ORANGE, 'B'], [206, 132, GREEN, 'G'], [420, 64, RED, '7'], [96, 140, BLUE, 'A']].forEach(([x, y, c, t]) => {
      rounded(g, '#ffffff', x - 17, y - 10, 34, 20, 5);
      rounded(g, c, x - 14, y - 7.5, 28, 15, 3);
      say(g, t, '#ffffff', x, y - 4.5, 9);
    });
    say(g, 'WHERE IS EVERYBODY', '#7dff9a', 280, 12, 11, 220);
  })],
  screenmap: [0, sized(72, 42, (g) => {
    fill(g, '#143a4a', 0, 0, 72, 42);
    path(g, '#ff7b70', [[4, 30], [22, 30], [36, 16], [68, 16]], 3.4);
    path(g, '#57c3e8', [[10, 4], [10, 20], [30, 38], [68, 38]], 3.4);
    [[22, 30], [36, 16], [54, 16], [48, 38]].forEach(([x, y]) => disc(g, '#ffffff', x, y, 2.8));
    disc(g, YELLOW, 46, 16, 4);
  })],
  screengame: [0, sized(72, 42, (g) => {
    // Somebody isn't working at all
    fill(g, INK, 0, 0, 72, 42);
    fill(g, BLUE, 2, 2, 68, 3);
    fill(g, BLUE, 2, 37, 68, 3);
    [[14, 12, 16], [42, 12, 16], [14, 26, 16], [42, 26, 16]].forEach(([x, y, w]) => fill(g, BLUE, x, y, w, 4));
    [6, 64].forEach((x) => disc(g, YELLOW, x, 21, 1.6));
    [36, 44, 52, 58].forEach((x) => wedge(g, x - 2.5, 23, 5, 4));
    ratFace(g, 24, 22, 0.11, false);
    disc(g, RED, 36, 9, 3);
  })],
  typekeys: [0, sized(50, 18, (g) => {
    fill(g, '#8b98a8', 0, 0, 50, 18);
    for (let y = 0; y < 3; y++) for (let x = 0; x < 10; x++) fill(g, (x + y) % 7 === 3 ? '#ffb59a' : '#ffffff', 1.6 + x * 4.75, 1.4 + y * 4.1, 3.8, 3.2);
    fill(g, '#ffffff', 11, 13.6, 28, 3.2);
  })],
  serverrack: [0, sized(90, 200, (g) => {
    fill(g, INK, 0, 0, 90, 200);
    rounded(g, '#39435c', 5, 5, 80, 190, 5);
    for (let i = 0; i < 6; i++) {
      const y = 11 + i * 25;
      rounded(g, i % 3 === 1 ? TEAL : i % 3 ? PURPLE : BLUE, 9, y, 72, 21, 4);
      [0, 1, 2, 3].forEach((k) => disc(g, ['#7dff9a', '#ffd76b', '#ff7b70', '#7dff9a'][(i + k) % 4], 17 + k * 9, y + 10.5, 3.2));
      [0, 1, 2].forEach((k) => fill(g, INK, 54, y + 5 + k * 5, 22, 2.4));
    }
    // A cable nobody dares to pull out
    path(g, YELLOW, [[20, 164], [20, 180], [48, 184], [70, 176], [72, 164]], 5);
    disc(g, INK, 20, 164, 5);
    disc(g, INK, 72, 164, 5);
  })],
  funnyclocks: [0, sized(240, 150, (g) => {
    fill(g, '#eef3f8', 0, 0, 240, 150);
    [['HERE', RED, [0, -21], [13, 7]], ['ZOO', GREEN, [15, -14], [-13, 4]], ['MOON', PURPLE, [-8, -19], [2, -14]]].forEach(([t, c, a, b], i) => {
      const x = 42 + i * 78;
      disc(g, c, x, 54, 36);
      disc(g, '#ffffff', x, 54, 30);
      for (let k = 0; k < 12; k++) disc(g, INK, x + Math.cos(k * 0.5236) * 25, 54 + Math.sin(k * 0.5236) * 25, k % 3 ? 1.5 : 2.8);
      path(g, INK, [[x, 54], [x + a[0], 54 + a[1]]], 4);
      path(g, INK, [[x, 54], [x + b[0], 54 + b[1]]], 5);
      disc(g, c, x, 54, 4);
      fill(g, c, x - 32, 104, 64, 28);
      say(g, t, '#ffffff', x, 111, 14, 54);
    });
  })],
  timetable: [0, sized(190, 160, (g) => {
    fill(g, '#ffffff', 0, 0, 190, 160);
    fill(g, GREEN, 0, 0, 190, 32);
    say(g, 'TRAINS TODAY', '#ffffff', 95, 9, 14, 166);
    ['7.00', '7.05', '7.10', '7.15', 'NAP', '9.00'].forEach((t, i) => {
      const y = 38 + i * 20;
      fill(g, i % 2 ? '#e3f4ea' : '#ffffff', 0, y - 3, 190, 20);
      say(g, t, i === 4 ? RED : INK, 34, y + 2, 10);
      bullet(g, i === 4 ? 'Z' : ['7', 'A', 'B', 'G', '', 'A'][i], [RED, BLUE, ORANGE, GREEN, PURPLE, BLUE][i], 78, y + 7, 8);
      say(g, ['ZOO', 'BED', 'MOON', 'CAKE', 'ZZZ', 'HOME'][i], INK, 134, y + 2, 10);
    });
  })],
  bestdriver: [0, sized(130, 100, (g) => {
    fill(g, BRASS, 0, 0, 130, 100);
    fill(g, '#a9def2', 7, 7, 116, 64);
    // A snail in a driver's cap
    disc(g, '#c9763a', 50, 46, 22);
    disc(g, '#f0a860', 50, 46, 15);
    disc(g, '#c9763a', 50, 46, 8);
    path(g, '#e6c890', [[26, 66], [96, 66]], 9);
    path(g, '#e6c890', [[94, 64], [98, 42]], 12);
    disc(g, '#e6c890', 98, 38, 13);
    stare(g, 99, 36, 0.62, 9, 6);
    smile(g, INK, 99, 43, 6);
    fill(g, NAVY, 86, 18, 26, 9);
    fill(g, NAVY, 98, 25, 20, 4);
    fill(g, '#ffffff', 7, 74, 116, 19);
    say(g, 'BEST DRIVER', RED, 65, 79, 9, 104);
  })],

  // ---- the workshop
  sleepytrain: [0, sized(260, 198, (g) => {
    fill(g, TEAL, 0, 0, 260, 198);
    fill(g, '#157a78', 0, 0, 260, 12);
    rounded(g, INK, 86, 16, 88, 26, 8);
    say(g, 'ZZZ', '#ffd76b', 130, 21, 16);
    // It's asleep
    sides.forEach((a) => {
      const x = 130 + a * 64;
      rounded(g, '#ffffff', x - 48, 50, 96, 58, 16);
      rounded(g, '#1b8e8b', x - 42, 56, 84, 46, 12);
      path(g, '#0f5e5c', [[x - 26, 78], [x - 14, 88], [x, 91], [x + 14, 88], [x + 26, 78]], 6);
    });
    sides.forEach((a) => disc(g, '#ff9db8', 130 + a * 88, 126, 13, 9));
    path(g, '#0f5e5c', [[112, 128], [122, 135], [138, 135], [148, 128]], 6);
    fill(g, YELLOW, 0, 146, 260, 9);
    sides.forEach((a) => (disc(g, '#ffffff', 130 + a * 104, 168, 14), disc(g, '#d6dde4', 130 + a * 104, 168, 9)));
    fill(g, '#3a4458', 0, 182, 260, 16);
    rounded(g, '#3a4458', 104, 164, 52, 24, 6);
    disc(g, STEEL, 130, 176, 7);
  })],
  trainflank: [0, sized(104, 198, (g) => {
    fill(g, TEAL, 0, 0, 104, 198);
    fill(g, '#157a78', 0, 0, 104, 12);
    rounded(g, '#ffffff', 14, 44, 76, 64, 12);
    rounded(g, '#2c3a63', 20, 50, 64, 52, 8);
    poly(g, '#53669e', [[20, 84], [52, 50], [66, 50], [20, 98]]);
    fill(g, YELLOW, 0, 146, 104, 9);
    fill(g, '#3a4458', 0, 182, 104, 16);
    bullet(g, 'Z', PURPLE, 52, 128, 12);
  })],
  toolboard: [0, sized(220, 145, (g) => {
    fill(g, '#e9d3ae', 0, 0, 220, 145);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 13; x++) disc(g, '#cdb184', 10 + x * 16.7, 9 + y * 18, 2);
    // A hammer, a wrench, a saw, a screwdriver and a banana
    fill(g, '#8a5532', 26, 40, 9, 82);
    rounded(g, '#5c6675', 10, 22, 42, 20, 5);
    path(g, '#8b98a8', [[76, 50], [76, 112]], 12);
    disc(g, '#8b98a8', 76, 38, 18);
    poly(g, '#e9d3ae', [[68, 16], [84, 16], [82, 38], [70, 38]]);
    disc(g, '#8b98a8', 76, 114, 11);
    disc(g, '#e9d3ae', 76, 114, 5);
    poly(g, STEEL, [[108, 24], [128, 24], [122, 92], [108, 92]]);
    for (let i = 0; i < 9; i++) poly(g, STEEL, [[128 - i * 0.7, 26 + i * 7.4], [134 - i * 0.7, 29.6 + i * 7.4], [127.4 - i * 0.7, 33.2 + i * 7.4]]);
    rounded(g, RED, 102, 90, 28, 34, 9);
    disc(g, '#e9d3ae', 116, 106, 6, 9);
    fill(g, '#8b98a8', 154, 58, 7, 62);
    rounded(g, YELLOW, 148, 20, 19, 40, 7);
    path(g, YELLOW, [[186, 34], [200, 58], [201, 86], [190, 112]], 17);
    path(g, '#ffe38a', [[189, 42], [199, 62], [199, 84]], 5);
    disc(g, BROWN, 185, 30, 5);
    disc(g, BROWN, 189, 116, 5);
  })],
  sparesshelf: [0, sized(180, 200, (g) => {
    shelves(g, 180, 200, '#1a2747', '#4a6bb0', [62, 126, 190]);
    [[32, RED], [86, TEAL]].forEach(([x, c]) => (disc(g, '#8b98a8', x, 38, 24), disc(g, STEEL, x, 38, 18), disc(g, c, x, 38, 8)));
    gear(g, ORANGE, 142, 38, 19, 8, '#1a2747');
    [18, 44, 70].forEach((x) => (disc(g, '#ffe9a8', x + 8, 88, 11, 13), fill(g, '#8b98a8', x + 2, 100, 12, 12), fill(g, '#5c6675', x + 4, 112, 8, 14)));
    fill(g, '#dcae74', 100, 84, 66, 42);
    fill(g, '#c9965a', 128, 84, 10, 42);
    say(g, 'BITS', INK, 133, 100, 12);
    fill(g, RED, 14, 152, 44, 38);
    fill(g, '#b8322b', 14, 152, 44, 8);
    say(g, 'BOLTS', '#ffffff', 36, 168, 9);
    fill(g, LIME, 68, 146, 44, 44);
    fill(g, '#6fae2c', 68, 146, 44, 8);
    say(g, 'NUTS', INK, 90, 165, 10);
    // This one is on a break
    disc(g, '#8d93a6', 144, 176, 20, 16);
    ratFace(g, 144, 166, 0.36, false);
  })],
  paintcans: [0, sized(136, 94, (g) => {
    fill(g, '#5b3a26', 0, 0, 136, 94);
    [45, 90].forEach((y) => fill(g, '#c98a4e', 0, y, 136, 4));
    [[RED, '#ff8b7e'], [YELLOW, '#ffe38a'], [BLUE, '#8fbaf5'], [LIME, '#cdf09a'], [PINK, '#ffc4dc'], [PURPLE, '#bfa3f2'], [ORANGE, '#ffc290'], [TEAL, '#8fdedc']].forEach(([c, light], i) => {
      const [x, y] = [7 + (i % 4) * 32, 10 + Math.floor(i / 4) * 45];
      fill(g, STEEL, x, y, 26, 35);
      fill(g, '#ffffff', x, y + 9, 26, 20);
      disc(g, c, x + 13, y + 19, 8);
      fill(g, c, x, y, 26, 6);
      [[4, 9], [13, 14], [21, 7]].forEach(([a, b]) => rounded(g, c, x + a - 2, y, 4.6, b, 2));
      disc(g, light, x + 10, y + 16, 2.4);
    });
  })],
  partsposter: [0, sized(220, 160, (g) => {
    fill(g, '#2458a0', 0, 0, 220, 160);
    for (let i = 1; i < 11; i++) fill(g, '#2f68b8', i * 20, 0, 1.6, 160);
    for (let i = 1; i < 8; i++) fill(g, '#2f68b8', 0, i * 20, 220, 1.6);
    say(g, 'HOW A TRAIN WORKS', '#ffffff', 110, 9, 11, 200);
    // The outline of a train car, with what's inside
    path(g, '#ffffff', [[30, 48], [190, 48], [204, 74], [204, 116], [22, 116], [22, 62], [30, 48]], 3.4);
    [56, 86, 116, 146].forEach((x) => path(g, '#ffffff', [[x - 10, 60], [x + 10, 60], [x + 10, 80], [x - 10, 80], [x - 10, 60]], 2.4));
    [50, 80, 150, 180].forEach((x) => (disc(g, '#ffffff', x, 122, 11), disc(g, '#2458a0', x, 122, 7.6), disc(g, '#ffffff', x, 122, 2.6)));
    // A hamster wheel, of course
    disc(g, YELLOW, 110, 100, 13);
    disc(g, '#2458a0', 110, 100, 10);
    disc(g, '#f0b27a', 109, 103, 6.4, 4.6);
    disc(g, '#f0b27a', 115, 99, 3.6);
    [[174, 66, 'A'], [48, 94, 'B'], [146, 98, 'C']].forEach(([x, y, l]) => (disc(g, RED, x, y, 9), say(g, l, '#ffffff', x, y - 4.5, 9)));
    path(g, YELLOW, [[124, 104], [172, 142]], 2.4);
    fill(g, YELLOW, 134, 138, 78, 16);
    say(g, 'THE ENGINE', INK, 173, 142, 8, 70);
  })],
  wheelface: [0, (g) => {
    fill(g, '#8b98a8');
    disc(g, '#6d7a8b', 128, 128, 116);
    disc(g, STEEL, 128, 128, 98);
    [0, 1, 2, 3, 4, 5].forEach((i) => disc(g, '#6d7a8b', 128 + Math.cos(i * 1.047) * 62, 128 + Math.sin(i * 1.047) * 62, 17));
    disc(g, RED, 128, 128, 28);
    disc(g, YELLOW, 128, 128, 13);
  }],

  // ---- the lost and found
  lostshelf1: [0, sized(240, 200, (g) => {
    shelves(g, 240, 200, '#8a5a34', '#d9a566', [60, 124, 188]);
    // Lost things: an umbrella, a trumpet, a bear, a boot; false teeth, a fishbowl, a crown; suitcases and a pumpkin
    brolly(g, [RED, '#ffffff', RED, '#ffffff'], 34, 32, 0.6);
    poly(g, BRASS, [[70, 30], [96, 36], [122, 36], [122, 42], [96, 42], [70, 50]]);
    [100, 107, 114].forEach((x) => fill(g, BRASS, x, 28, 4, 9));
    disc(g, '#c98a4e', 158, 46, 18, 14);
    sides.forEach((a) => disc(g, '#c98a4e', 158 + a * 12, 12, 7));
    disc(g, '#c98a4e', 158, 24, 16, 15);
    disc(g, '#f0d0a0', 158, 29, 8, 6);
    stare(g, 158, 21, 0.62, 9, 5);
    poly(g, GREEN, [[196, 10], [216, 10], [216, 40], [232, 46], [232, 60], [196, 60]]);
    fill(g, YELLOW, 196, 16, 20, 5);
    [92, 107].forEach((y, i) => {
      disc(g, '#ff9db8', 34, y + (i ? 6 : 0), 22, 9);
      for (let k = 0; k < 5; k++) fill(g, '#ffffff', 16 + k * 7.6, y + (i ? -6 : 1), 6.4, 10);
    });
    disc(g, '#a9def2', 92, 100, 25, 23);
    fill(g, '#8a5a34', 66, 70, 52, 9);
    disc(g, ORANGE, 90, 102, 10, 7);
    poly(g, ORANGE, [[98, 102], [110, 94], [110, 110]]);
    disc(g, INK, 86, 100, 2);
    poly(g, YELLOW, [[134, 124], [130, 86], [144, 102], [156, 80], [168, 102], [182, 86], [178, 124]]);
    [[156, 114, RED], [142, 114, BLUE], [170, 114, GREEN]].forEach(([x, y, c]) => disc(g, c, x, y, 4.4));
    disc(g, INK, 212, 104, 17, 20);
    disc(g, '#ffffff', 212, 102, 11, 13);
    path(g, INK, [[212, 102], [212, 94]], 2.6);
    path(g, INK, [[212, 102], [218, 106]], 2.6);
    [[RED, 14, 52], [TEAL, 74, 44], [PURPLE, 126, 50]].forEach(([c, x, w], i) => (rounded(g, c, x, 148 - i * 3, w, 40 + i * 3, 5), fill(g, CREAM, x, 160, w, 5), rounded(g, INK, x + w / 2 - 9, 141 - i * 3, 18, 7, 3)));
    disc(g, ORANGE, 208, 170, 24, 18);
    [-12, 0, 12].forEach((a) => disc(g, '#e06f1c', 208 + a, 170, 3, 17));
    fill(g, GREEN, 205, 146, 6, 9);
    sides.forEach((a) => poly(g, INK, [[208 + a * 9 - 5, 168], [208 + a * 9 + 5, 168], [208 + a * 9, 160]]));
  })],
  lostshelf2: [0, sized(240, 200, (g) => {
    shelves(g, 240, 200, '#8a5a34', '#d9a566', [60, 124, 188]);
    // A ball, a globe, a guitar and a lamp; shoes that don't match; boxes, and a duck
    disc(g, '#ffffff', 32, 38, 22);
    [[32, 38], [18, 26], [47, 27], [22, 54], [44, 53]].forEach(([x, y]) => disc(g, INK, x, y, 6));
    disc(g, '#57b8e8', 88, 32, 20);
    [[82, 26, 9, 7], [96, 38, 7, 8], [80, 42, 5, 4]].forEach(([x, y, a, b]) => disc(g, '#6fc24f', x, y, a, b));
    fill(g, '#5b3a22', 78, 54, 20, 6);
    disc(g, ORANGE, 134, 46, 16, 14);
    disc(g, ORANGE, 152, 40, 12, 11);
    poly(g, '#5b3a22', [[160, 32], [186, 12], [190, 18], [164, 40]]);
    disc(g, INK, 142, 43, 5);
    poly(g, PINK, [[198, 34], [230, 34], [222, 10], [206, 10]]);
    fill(g, BRASS, 212, 34, 4, 22);
    disc(g, BRASS, 214, 58, 12, 4);
    [[RED, 10, 1], [TEAL, 56, 1], [YELLOW, 102, 1], [PURPLE, 148, 1], [LIME, 194, 1]].forEach(([c, x], i) => {
      poly(g, c, [[x, 90], [x + 17, 90], [x + 20, 104], [x + 34, 109], [x + 36, 119], [x, 119]]);
      fill(g, i % 2 ? INK : '#ffffff', x, 118, 37, 5);
      [0, 1].forEach((k) => fill(g, '#ffffff', x + 13 + k * 5, 97 + k * 5, 9, 2.6));
    });
    fill(g, '#dcae74', 14, 142, 62, 46);
    fill(g, '#c9965a', 40, 142, 10, 46);
    question(g, INK, 27, 166, 0.36);
    fill(g, '#dcae74', 88, 156, 50, 32);
    fill(g, RED, 109, 156, 8, 32);
    poly(g, RED, [[113, 156], [98, 144], [104, 158]]);
    poly(g, RED, [[113, 156], [128, 144], [122, 158]]);
    disc(g, YELLOW, 188, 172, 26, 16);
    disc(g, YELLOW, 170, 154, 13);
    poly(g, ORANGE, [[160, 152], [160, 160], [146, 157]]);
    disc(g, INK, 167, 151, 2.4);
    disc(g, '#e6a912', 194, 170, 11, 7);
  })],
  lostdesk: [0, sized(220, 80, (g) => {
    fill(g, '#a5683f', 0, 0, 220, 80);
    rounded(g, TEAL, 8, 8, 204, 64, 8);
    rounded(g, '#ffffff', 13, 13, 194, 54, 5);
    say(g, 'LOST', RED, 66, 18, 19);
    say(g, 'AND FOUND', INK, 74, 44, 16, 112);
    brolly(g, [RED, YELLOW, RED, YELLOW], 164, 42, 0.52);
    question(g, TEAL, 194, 40, 0.62);
  })],
  hatrack: [0, sized(260, 130, (g) => {
    fill(g, '#ffd9a0', 0, 0, 260, 130);
    fill(g, '#8a5532', 0, 14, 260, 14);
    [40, 100, 160, 220].forEach((x) => (disc(g, BRASS, x, 21, 6), fill(g, BRASS, x - 2, 21, 4, 18)));
    // A top hat, a cowboy hat, a woolly hat, and one with a propeller
    fill(g, INK, 22, 44, 36, 40);
    fill(g, RED, 22, 72, 36, 9);
    disc(g, INK, 40, 86, 30, 7);
    disc(g, '#b5763f', 100, 88, 34, 9);
    poly(g, '#b5763f', [[80, 88], [84, 50], [100, 58], [116, 50], [120, 88]]);
    fill(g, '#7a4a26', 81, 76, 38, 7);
    disc(g, TEAL, 160, 78, 27, 30);
    fill(g, '#ffd9a0', 130, 90, 60, 22);
    rounded(g, '#ffffff', 131, 80, 58, 15, 6);
    disc(g, '#ffffff', 160, 47, 10);
    [146, 160, 174].forEach((x) => fill(g, '#ffffff', x - 2, 58, 4, 22));
    [[RED, 193, 207], [YELLOW, 207, 220], [BLUE, 220, 233], [LIME, 233, 247]].forEach(([c, a, b]) => poly(g, c, [[a, 84], [b, 84], [220 + (b - 220) * 0.86, 72], [220 + (b - 220) * 0.4, 61], [220 + (a - 220) * 0.4, 61], [220 + (a - 220) * 0.86, 72]]));
    fill(g, '#ffd9a0', 190, 86, 60, 26);
    rounded(g, RED, 188, 82, 64, 8, 4);
    fill(g, INK, 218.5, 50, 3, 12);
    disc(g, '#ff7fb0', 209, 50, 11, 4);
    disc(g, '#ff7fb0', 231, 50, 11, 4);
    say(g, 'WHOSE HAT IS THAT', '#8a5532', 130, 108, 10, 210);
  })],
  missingsock: [0, sized(190, 170, (g) => {
    fill(g, '#fff6df', 0, 0, 190, 170);
    fill(g, RED, 0, 0, 190, 36);
    say(g, 'MISSING', '#ffffff', 95, 8, 20);
    fill(g, '#a9def2', 45, 44, 100, 90);
    sock(g, RED, '#ffffff', 86, 88, 0.86);
    stare(g, 86, 80, 0.6, 8, 5);
    path(g, INK, [[80, 93], [86, 90], [92, 93]], 2.6);
    say(g, 'ONE LEFT SOCK', INK, 95, 141, 9, 150);
    say(g, 'SMELLS A LITTLE', RED, 95, 155, 9, 160);
  })],
  keyhooks: [0, sized(190, 150, (g) => {
    fill(g, '#5b8c6a', 0, 0, 190, 150);
    fill(g, '#477356', 0, 0, 190, 10);
    for (let i = 0; i < 10; i++) {
      const [x, y] = [22 + (i % 5) * 36.5, 24 + Math.floor(i / 5) * 68];
      rounded(g, '#ffffff', x - 12, y - 8, 24, 13, 4);
      say(g, String(i + 1), INK, x, y - 5.4, 8);
      if (i === 7) {
        question(g, '#477356', x, y + 32, 0.7);
        continue;
      }
      doorKey(g, [YELLOW, '#e4e9ee', ORANGE, YELLOW, PINK, '#e4e9ee', YELLOW, '', '#53e0ff', ORANGE][i], x - 2, y + 38, 0.7);
      disc(g, '#5b8c6a', x - 2, y + 21, 5);
    }
  })],
  oldtrunk: [0, sized(112, 36, (g) => {
    fill(g, '#94603c', 0, 0, 112, 36);
    fill(g, '#7a4a2e', 0, 10, 112, 2.4);
    [0, 106].forEach((x) => fill(g, BRASS, x, 0, 6, 36));
    [24, 78].forEach((x) => (fill(g, '#5b3a22', x, 0, 10, 36), fill(g, BRASS, x + 1.5, 14, 7, 8)));
    rounded(g, BRASS, 48, 6, 16, 13, 3);
    disc(g, INK, 56, 12, 2.6);
  })],

  // ---- the disco of the rats
  stagelights: [0, (g) => {
    fill(g, INK);
    fill(g, PINK, 0, 0, N, 34);
    [32, 96, 160, 224].forEach((x, i) => (disc(g, '#5a4a80', x, 150, 27, 72), disc(g, [YELLOW, '#53e0ff', LIME, ORANGE][i], x, 150, 20, 56)));
  }],
  stagetop: [0, (g) => {
    fill(g, '#5a39a8');
    fill(g, '#6b48bd', 0, 0, 128, N);
    fill(g, '#472c8a', 0, 0, 5, N);
    fill(g, '#472c8a', 128, 0, 5, N);
    star(g, YELLOW, 66, 128, 40);
    star(g, PINK, 194, 128, 40);
  }],
  cassette: [0, sized(180, 66, (g) => {
    fill(g, INK, 0, 0, 180, 66);
    rounded(g, '#ff8fc4', 8, 5, 164, 45, 6);
    fill(g, '#ffffff', 16, 9, 148, 13);
    say(g, 'RAT MIX 7', INK, 90, 11, 9);
    fill(g, YELLOW, 16, 24, 148, 4);
    rounded(g, INK, 42, 29, 96, 18, 9);
    [58, 122].forEach((x) => (disc(g, '#ffffff', x, 38, 8), disc(g, INK, x, 38, 3.4), [0, 1, 2].forEach((k) => disc(g, INK, x + Math.cos(k * 2.094) * 6.4, 38 + Math.sin(k * 2.094) * 6.4, 1.7))));
    fill(g, '#8a5532', 74, 33, 32, 10);
    poly(g, '#4a4a5c', [[36, 66], [44, 53], [136, 53], [144, 66]]);
    [62, 90, 118].forEach((x) => disc(g, INK, x, 60, 3));
  })],
  gramodisc: [0, (g) => {
    fill(g, INK);
    disc(g, '#3a3a48', 128, 128, 114);
    disc(g, INK, 128, 128, 106);
    disc(g, '#3a3a48', 128, 128, 88);
    disc(g, INK, 128, 128, 80);
    disc(g, '#3a3a48', 128, 128, 64);
    disc(g, PINK, 128, 128, 52);
    star(g, '#ffffff', 128, 128, 34);
    disc(g, INK, 128, 128, 9);
  }],
  ratspeaker: [0, sized(66, 136, (g) => {
    fill(g, '#2c2246', 0, 0, 66, 136);
    fill(g, PINK, 0, 0, 66, 5);
    [[42, 17], [98, 27]].forEach(([y, r]) => (disc(g, '#6a58a0', 33, y, r + 3), disc(g, INK, 33, y, r), disc(g, '#4a3c78', 33, y, r * 0.7), disc(g, '#ffd34d', 33, y, r * 0.3)));
    sides.forEach((a) => (disc(g, '#6a58a0', 33 + a * 19, 22, 11), disc(g, '#ffb3c1', 33 + a * 19, 22, 6.4)));
    stare(g, 33, 38, 0.5, 13, 6);
    [[7, 130], [59, 130]].forEach(([x, y]) => disc(g, STEEL, x, y, 2.2));
  })],
  ratdisco: [0, sized(240, 100, (g) => {
    fill(g, '#1b1038', 0, 0, 240, 100);
    for (let i = 0; i < 22; i++) [5, 95].forEach((y) => disc(g, [YELLOW, PINK, '#53e0ff'][i % 3], 9 + i * 10.6, y, 3.4));
    [[0, 0, '#ff5fae'], [-1.6, -1.6, '#ffd0ea']].forEach(([dx, dy, c]) => (say(g, 'RATS', c, 74 + dx, 16 + dy, 28), say(g, 'DISCO', dy ? '#c9f6ff' : '#2fc8ec', 104 + dx, 54 + dy, 32)));
    ratFace(g, 200, 50, 0.62);
  })],
  dancetiles: [0, sized(390, 270, (g) => {
    fill(g, '#241552', 0, 0, 390, 270);
    const d = dice(12);
    const colors = ['#ff6fb5', '#ffd34d', '#5fe0ff', '#a5ee5a', '#ff9a4d', '#b58cff'];
    let last = -1;
    for (let y = 0; y < 6; y++) for (let x = 0; x < 9; x++) {
      let k = Math.floor(d() * 6);
      if (k === last) k = (k + 1) % 6;
      last = k;
      rounded(g, colors[k], x * 43 + 3.5, y * 44.4 + 3.5, 39, 40, 6);
      if ((x + y) % 4 === 1) star(g, '#ffffff', x * 43 + 23, y * 44.4 + 23, 12);
    }
  })],
  mirrortiles: [0, (g) => {
    fill(g, '#7f8ab8');
    const d = dice(8);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) fill(g, ['#ffffff', '#dfe6ff', '#b9c6f2', '#ffd6ec', '#c9f6ff'][Math.floor(d() * 5)], x * 32 + 2, y * 32 + 2, 28, 28);
  }],
  matchbar: [0, sized(200, 80, (g) => {
    fill(g, '#d94a35', 0, 0, 200, 80);
    fill(g, '#ffe0a0', 10, 8, 180, 64);
    fill(g, '#2458a0', 15, 13, 170, 54);
    say(g, 'BIG MATCH', '#ffe0a0', 78, 20, 15, 112);
    say(g, 'BAR', '#ffffff', 78, 43, 17);
    path(g, '#f0c98a', [[158, 60], [158, 36]], 6);
    disc(g, RED, 158, 32, 7);
    disc(g, ORANGE, 158, 24, 9, 12);
    disc(g, YELLOW, 158, 27, 5, 7);
  })],
  sponge: [0, (g) => {
    fill(g, YELLOW);
    const d = dice(27);
    for (let i = 0; i < 26; i++) {
      const [x, y, r] = [d() * N, d() * N, 8 + d() * 12];
      wrap(g, () => (disc(g, '#e6a912', x, y, r, r * 0.8), disc(g, '#c98e0c', x + 2, y + 2, r * 0.6, r * 0.46)));
    }
  }],
  cheeserind: [0, (g) => {
    fill(g, '#ffc93c');
    fill(g, '#ffe28a', 0, 0, N, 26);
    fill(g, '#e89f1f', 0, 236, N, 20);
    [[50, 90, 25], [128, 160, 31], [208, 84, 20], [196, 196, 15], [32, 190, 14]].forEach(([x, y, r]) => (disc(g, '#d98d14', x, y, r), disc(g, '#e89f1f', x + 2, y + 4, r * 0.82)));
  }],
  cheesetop: [0, (g) => {
    fill(g, '#ffe28a');
    disc(g, '#ffd35a', 128, 128, 112);
    [[86, 82, 24], [170, 104, 18], [112, 176, 28], [184, 178, 16], [58, 142, 13], [144, 50, 13]].forEach(([x, y, r]) => (disc(g, '#e89f1f', x, y, r), disc(g, '#f3b23a', x + 2, y + 4, r * 0.78)));
  }],
  neoncheese: [0, sized(190, 150, (g) => {
    fill(g, '#1b1038', 0, 0, 190, 150);
    const lines = (c, w) => {
      path(g, c, [[24, 78], [116, 26], [166, 62], [166, 116], [24, 124], [24, 78], [166, 62]], w);
      [[58, 100, 13], [104, 88, 9], [140, 94, 12]].forEach(([x, y, r]) => (disc(g, c, x, y, r + w / 2), disc(g, '#1b1038', x, y, r - w / 2)));
    };
    lines('#8a6414', 13);
    lines('#ffd34d', 7);
    lines('#fff6c9', 2.4);
  })],
  neonrat: [0, sized(180, 150, (g) => {
    fill(g, '#1b1038', 0, 0, 180, 150);
    const ring = (c, x, y, r, w, s = r) => (disc(g, c, x, y, r + w / 2, s + w / 2), disc(g, '#1b1038', x, y, r - w / 2, s - w / 2));
    [['#7a1f58', 13], ['#ff5fae', 7], ['#ffd6ec', 2.4]].forEach(([c, w]) => sides.forEach((a) => ring(c, 90 + a * 42, 42, 24, w)));
    [['#1b1038', 40], ['#7a1f58', 13], ['#ff5fae', 7], ['#ffd6ec', 2.4]].forEach(([c, w], i) => (i ? ring(c, 90, 86, 50, w, 44) : disc(g, c, 90, 86, 52, 46)));
    [['#0f5e78', 12], ['#5fe0ff', 7]].forEach(([c, w]) => {
      sides.forEach((a) => path(g, c, [[90 + a * 32, 72], [90 + a * 10, 72], [90 + a * 12, 86], [90 + a * 28, 88], [90 + a * 32, 72]], w));
      path(g, c, [[80, 73], [100, 73]], w);
    });
    disc(g, '#ff9a4d', 90, 102, 7, 5.5);
    path(g, '#a5ee5a', [[74, 112], [84, 118], [96, 118], [106, 112]], 5);
  })],
  goldenrat: [0, sized(160, 180, (g) => {
    fill(g, BRASS, 0, 0, 160, 180);
    fill(g, '#b98516', 9, 9, 142, 162);
    fill(g, '#8c2332', 15, 15, 130, 128);
    disc(g, '#a8354a', 80, 76, 56);
    // The founder of the disco, with a gold chain
    disc(g, '#5a2f9c', 80, 142, 44, 34);
    fill(g, '#b98516', 9, 143, 142, 28);
    fill(g, BRASS, 0, 171, 160, 9);
    ratFace(g, 80, 80, 0.98);
    [[56, 122], [64, 128], [73, 131], [87, 131], [96, 128], [104, 122]].forEach(([x, y]) => disc(g, YELLOW, x, y, 4));
    star(g, YELLOW, 80, 134, 9);
    fill(g, '#fff0c4', 22, 149, 116, 17);
    say(g, 'SIR CHEDDAR', INK, 80, 153, 9, 104);
  })],
  ratposter: [0, sized(130, 170, (g) => {
    fill(g, '#25d0c0', 0, 0, 130, 170);
    for (let k = 0; k < 14; k += 2) poly(g, '#1fb5a8', [[65, 84], [65 + Math.cos(k * 0.449) * 150, 84 + Math.sin(k * 0.449) * 150], [65 + Math.cos((k + 1) * 0.449) * 150, 84 + Math.sin((k + 1) * 0.449) * 150]]);
    say(g, 'TONIGHT', '#ffffff', 65, 10, 17, 108);
    ratFace(g, 65, 90, 0.96);
    path(g, INK, [[25, 92], [27, 60], [46, 42], [65, 38], [84, 42], [103, 60], [105, 92]], 7);
    sides.forEach((a) => rounded(g, RED, 65 + a * 42 - 9, 78, 18, 32, 8));
    fill(g, INK, 0, 134, 130, 36);
    say(g, 'DJ SQUEAK', YELLOW, 65, 144, 15, 108);
  })],
  squeaksign: [0, sized(190, 80, (g) => {
    fill(g, '#1b1038', 0, 0, 190, 80);
    [['#0f5e78', 0], ['#5fe0ff', -1.4]].forEach(([c, k]) => say(g, 'SQUEAK', c, 95 + k, 23 + k, 32, 158));
    [[14, 16], [176, 14], [16, 64], [174, 66]].forEach(([x, y], i) => star(g, [YELLOW, PINK, LIME, ORANGE][i], x, y, 9));
  })],

  // ---- the things
  umbrellacloth: [0, (g) => (fill(g, RED), fill(g, '#ffffff', 64, 0, 64, N), fill(g, '#ffffff', 192, 0, 64, N), fill(g, YELLOW, 0, 236, N, 20))],
  sockstripes: [0, (g) => {
    fill(g, '#ffffff');
    [RED, YELLOW, TEAL, RED, PURPLE].forEach((c, i) => fill(g, c, 0, 14 + i * 50, N, 30));
  }],
  keyring: [0, (g) => {
    fill(g, BRASS);
    disc(g, '#b98516', 128, 128, 112);
    disc(g, '#fff0c4', 128, 128, 98);
    star(g, RED, 128, 128, 66);
    disc(g, '#fff0c4', 128, 128, 20);
  }],
  bowlbottom: [0, (g) => {
    fill(g, '#8fd6f2');
    fill(g, '#ffe0a0', 0, 196, N, 60);
    const d = dice(6);
    for (let i = 0; i < 18; i++) disc(g, [ORANGE, PINK, '#ffffff', LIME][i % 4], 8 + d() * 240, 210 + d() * 36, 8, 7);
    [[30, 60], [150, 90]].forEach(([x, h]) => path(g, GREEN, [[x, 200], [x + 9, 200 - h * 0.4], [x - 4, 200 - h * 0.7], [x + 5, 200 - h]], 11));
    disc(g, ORANGE, 92, 64, 40, 34);
    poly(g, ORANGE, [[126, 64], [168, 28], [168, 102]]);
    disc(g, '#ffffff', 74, 52, 11);
    disc(g, INK, 72, 52, 5);
    [[214, 40, 9], [226, 90, 7], [206, 130, 5]].forEach(([x, y, r]) => disc(g, '#dff4fb', x, y, r));
  }],
  bowltop: [0, (g) => {
    fill(g, '#d6f1fb');
    fill(g, '#ffffff', 0, 0, N, 26);
    fill(g, '#8fd6f2', 0, 104, N, 152);
    for (let i = 0; i < 4; i++) disc(g, '#8fd6f2', i * 64 + 32, 104, 32, 13);
    poly(g, '#ffffff', [[20, 60], [40, 50], [40, 150], [20, 160]]);
    poly(g, ORANGE, [[92, 256], [72, 226], [116, 230]]);
    [[214, 150, 9], [196, 200, 7], [226, 226, 6]].forEach(([x, y, r]) => disc(g, '#dff4fb', x, y, r));
  }],
  alarmface: [0, (g) => {
    fill(g, PINK);
    disc(g, '#ffffff', 128, 128, 104);
    for (let i = 0; i < 12; i++) disc(g, i % 3 ? '#c9d3dc' : INK, 128 + Math.cos(i * 0.5236) * 84, 128 + Math.sin(i * 0.5236) * 84, i % 3 ? 6 : 10);
    stare(g, 128, 118, 2, 17, 6);
    path(g, INK, [[108, 172], [120, 166], [136, 166], [148, 172]], 8);
    path(g, RED, [[128, 128], [128, 62]], 8);
    disc(g, RED, 128, 128, 9);
  }],
  gigstickers: [0, (g) => {
    fill(g, INK);
    [[12, 12], [226, 12], [12, 226], [226, 226]].forEach(([x, y]) => fill(g, STEEL, x - 12, y - 12, 42, 42));
    disc(g, YELLOW, 84, 88, 40);
    note(g, INK, 76, 104, 0.95);
    fill(g, RED, 128, 44, 92, 44);
    say(g, 'LOUD', '#ffffff', 174, 55, 22);
    star(g, '#53e0ff', 178, 152, 44);
    ratFace(g, 84, 184, 0.62);
  }],
  bellows: [0, (g) => {
    fill(g, RED);
    for (let i = 0; i < 6; i++) (fill(g, '#ffffff', 0, i * 42.67, N, 9), fill(g, '#b8322b', 0, i * 42.67 + 28, N, 15));
  }],
  gramobox: [0, sized(46, 20, (g) => {
    fill(g, '#94603c', 0, 0, 46, 20);
    fill(g, BRASS, 0, 0, 46, 2);
    fill(g, '#5b3a22', 0, 17, 46, 3);
    [10, 36].forEach((x) => poly(g, BRASS, [[x, 4], [x + 6, 9.5], [x, 15], [x - 6, 9.5]]));
    star(g, BRASS, 23, 9.5, 6, 8);
  })],
  noodlebox: [0, (g) => {
    fill(g, '#ffffff');
    fill(g, RED, 0, 0, N, 30);
    fill(g, RED, 0, 226, N, 30);
    path(g, YELLOW, [[70, 96], [92, 76], [116, 96], [140, 76], [164, 96], [186, 78]], 10);
    poly(g, RED, [[60, 112], [196, 112], [168, 176], [88, 176]]);
    path(g, '#8a5532', [[150, 110], [196, 50]], 7);
    path(g, '#8a5532', [[164, 110], [212, 58]], 7);
    say(g, 'SLURP', RED, 128, 190, 24);
  }],
  cheesesoda: [0, frontal((g) => {
    fill(g, ORANGE);
    fill(g, '#ffffff', 0, 0, N, 14);
    fill(g, '#ffffff', 0, 242, N, 14);
    [[20, 60], [232, 90], [18, 190], [236, 200], [208, 40]].forEach(([x, y], i) => disc(g, '#ffc290', x, y, 8 + (i % 3) * 4));
    wedge(g, 62, 122, 132, 84);
    say(g, 'CHEESE', '#ffffff', 128, 142, 36, 184);
    say(g, 'POP', INK, 128, 192, 36, 110);
  })],
  pizzaslice: [0, (g) => {
    fill(g, '#ffd24a');
    [[128, 76], [94, 134], [160, 146], [66, 200], [126, 204], [192, 206]].forEach(([x, y]) => (disc(g, '#b8322b', x, y, 20), disc(g, '#d9483a', x - 2, y - 2, 15)));
    [[118, 110], [152, 100], [98, 172], [158, 184]].forEach(([x, y]) => disc(g, GREEN, x, y, 9, 6, x));
  }],
  sardinetin: [0, sized(74, 17, (g) => {
    fill(g, '#2f7fc0', 0, 0, 74, 17);
    fill(g, STEEL, 0, 0, 74, 2);
    fill(g, STEEL, 0, 15, 74, 2);
    disc(g, '#dfe8ef', 16, 8.5, 9, 4.4);
    poly(g, '#dfe8ef', [[24, 8.5], [31, 4], [31, 13]]);
    disc(g, INK, 11, 7.6, 1.1);
    say(g, 'SARDINES', '#ffffff', 53, 5, 7, 36);
  })],
  captop: [0, (g) => {
    fill(g, RED);
    disc(g, '#ffffff', 128, 128, 96);
    disc(g, RED, 128, 128, 82);
    wedge(g, 78, 166, 100, 74);
  }],
  matchlabel: [0, sized(50, 62, (g) => {
    fill(g, '#2458a0', 0, 0, 50, 62);
    fill(g, '#ffe0a0', 3, 3, 44, 56);
    fill(g, '#d94a35', 5, 5, 40, 52);
    path(g, '#f0c98a', [[25, 46], [25, 26]], 4);
    disc(g, ORANGE, 25, 18, 8, 10);
    disc(g, YELLOW, 25, 20.5, 4.6, 6);
    say(g, 'LIGHT', '#ffffff', 25, 48.5, 6.4);
  })],
  threads: [0, (g) => {
    fill(g, '#ffffff');
    for (let i = 0; i < 12; i++) fill(g, i % 2 ? '#d6dbe2' : '#c2c9d2', 0, i * 21.33, N, 9);
  }],
  buttonplate: [0, (g) => {
    fill(g, YELLOW);
    [-2, -1, 0, 1, 2, 3].forEach((i) => [0, 224].forEach((y) => poly(g, INK, [[i * 64, y + 32], [i * 64 + 32, y + 32], [i * 64 + 64, y], [i * 64 + 32, y]])));
    say(g, 'DO NOT', INK, 128, 62, 48, 204);
    say(g, 'PRESS', RED, 128, 138, 52, 204);
  }],
  leverplate: [0, sized(42, 26, (g) => {
    fill(g, STEEL, 0, 0, 42, 26);
    fill(g, '#8b98a8', 0, 23, 42, 3);
    fill(g, GREEN, 4, 4, 15, 9);
    say(g, 'GO', '#ffffff', 11.5, 6, 5);
    fill(g, RED, 23, 4, 15, 9);
    say(g, 'NAP', '#ffffff', 30.5, 6, 5);
    [[5, 18], [37, 18], [21, 18]].forEach(([x, y]) => disc(g, '#8b98a8', x, y, 1.7));
  })],
  phonedial: [0, (g) => {
    fill(g, RED);
    disc(g, '#ffffff', 128, 128, 108);
    for (let i = 0; i < 10; i++) disc(g, RED, 128 + Math.cos(i * 0.56 - 1) * 78, 128 + Math.sin(i * 0.56 - 1) * 78, 19);
    disc(g, YELLOW, 128, 128, 40);
  }],
  computerbox: [0, sized(50, 34, (g) => {
    fill(g, '#d8d2c2', 0, 0, 50, 34);
    fill(g, '#b8b09c', 5, 6, 26, 5);
    fill(g, INK, 7, 7.6, 22, 1.8);
    fill(g, '#b8b09c', 5, 15, 26, 5);
    fill(g, INK, 7, 16.6, 22, 1.8);
    disc(g, RED, 40, 9, 3.4);
    disc(g, '#5fe08e', 40, 18, 2.2);
    [26, 29].forEach((y) => fill(g, '#b8b09c', 5, y, 40, 1.6));
  })],
  greenscreen: [0, sized(56, 46, (g) => {
    fill(g, '#e6e0d0', 0, 0, 56, 46);
    rounded(g, '#10331f', 5, 5, 46, 34, 5);
    say(g, 'HELLO', '#6dff8f', 28, 10, 7);
    stare(g, 28, 24, 0.4, 9, 5);
    path(g, '#6dff8f', [[20, 31], [25, 34], [31, 34], [36, 31]], 2);
    disc(g, GREEN, 47, 42.4, 1.8);
  })],
  validatorface: [0, sized(34, 42, (g) => {
    fill(g, YELLOW, 0, 0, 34, 42);
    rounded(g, '#143a4a', 5, 5, 24, 12, 3);
    say(g, 'BEEP', '#7dff9a', 17, 8.4, 5.4);
    rounded(g, INK, 6, 22, 22, 6, 2);
    fill(g, '#ffffff', 11, 24, 12, 8);
    disc(g, GREEN, 17, 37, 2.6);
  })],
  tokenface: [0, (g) => {
    fill(g, BRASS);
    disc(g, '#b98516', 128, 128, 112);
    disc(g, '#f3c84e', 128, 128, 98);
    disc(g, '#b98516', 128, 128, 64);
    disc(g, '#f3c84e', 128, 128, 54);
    poly(g, '#b98516', [[128, 88], [166, 128], [128, 168], [90, 128]]);
  }],
  roadstripes: [0, (g) => {
    fill(g, '#ffffff');
    [-1, 0, 1].forEach((i) => poly(g, ORANGE, [[i * 128, 256], [i * 128 + 64, 256], [i * 128 + 192, 0], [i * 128 + 128, 0]]));
  }],
  planterboards: [0, (g) => {
    fill(g, '#94603c');
    for (let i = 0; i < 4; i++) fill(g, i % 2 ? '#c98a4e' : '#b5763f', i * 64 + 3, 0, 58, N);
    [40, 200].forEach((y) => (fill(g, '#7a4a2e', 0, y, N, 24), [32, 96, 160, 224].forEach((x) => disc(g, BRASS, x, y + 12, 6))));
  }],

  // ---- the city
  brickhouse: [0, (g) => {
    bricks('#c9917a', ['#e8b8a2', '#dfa88f', '#f0c6b2'], 9, 4)(g);
    [18, 146].forEach((x, i) => {
      fill(g, '#ffffff', x, 58, 92, 142);
      fill(g, i ? '#ffe9a8' : '#8fc4dc', x + 10, 68, 72, 122);
      fill(g, '#ffffff', x + 42, 68, 8, 122);
      fill(g, '#ffffff', x + 10, 124, 72, 8);
      fill(g, '#a8705c', x - 8, 200, 108, 16);
    });
    fill(g, '#8fc4dc', 156, 132, 34, 58);
  }],
  glasstower: [0, (g) => {
    fill(g, '#ffffff');
    for (let y = 0; y < 2; y++) for (let x = 0; x < 3; x++) {
      const [a, b] = [x * 85.3 + 6, y * 128 + 8];
      fill(g, (x * 2 + y * 3) % 5 === 1 ? '#fff6cf' : '#7d93ad', a, b, 73, 112);
      if ((x * 2 + y * 3) % 5 !== 1) poly(g, '#a5b7cb', [[a, b + 60], [a + 46, b], [a + 66, b], [a, b + 86]]);
    }
  }],
  decotower: [0, (g) => {
    fill(g, '#f3e6cf');
    [0, 128].forEach((x) => (fill(g, '#d9c7a6', x, 0, 18, N), fill(g, '#ffffff', x + 18, 0, 6, N)));
    [[42, 20], [170, 20], [42, 148], [170, 148]].forEach(([x, y], i) => {
      fill(g, i === 1 ? '#ffd76b' : '#5f7690', x, y, 66, 76);
      fill(g, '#f3e6cf', x + 30, y, 6, 76);
      poly(g, BRASS, [[x, y + 100], [x + 33, y + 84], [x + 66, y + 100]]);
    });
  }],
  elevatedcar: [0, sized(650, 220, (g) => {
    fill(g, '#eef3f8', 0, 0, 650, 220);
    fill(g, RED, 0, 0, 650, 26);
    fill(g, RED, 0, 156, 650, 26);
    fill(g, YELLOW, 0, 182, 650, 9);
    [24, 138, 298, 412, 526].forEach((x, i) => {
      rounded(g, '#2c3a63', x, 52, 100, 82, 12);
      const who = [['#6cc04f', 0], ['#f0b04a', 1], ['#ffb0c8', 1], ['#8d93a6', 1], ['#c98a4e', 0]][i];
      sides.forEach((a) => disc(g, who[0], x + 50 + a * 20, who[1] ? 84 : 88, who[1] ? 12 : 9));
      disc(g, who[0], x + 50, 112, 31, 26);
      fill(g, '#eef3f8', x, 134, 100, 8);
      stare(g, x + 50, 106, 0.9, 12, 5);
    });
    rounded(g, '#9aa8b8', 252, 40, 32, 142, 4);
    bullet(g, '7', RED, 268, 80, 14);
    fill(g, '#454f60', 0, 191, 650, 29);
  })],
  planebanner: [0, sized(1100, 190, (g) => {
    fill(g, '#ffffff', 0, 0, 1100, 190);
    fill(g, RED, 0, 0, 1100, 16);
    fill(g, RED, 0, 174, 1100, 16);
    say(g, 'EAT AT BEAN THERE', BLUE, 550, 48, 94, 1020);
  })],
});
