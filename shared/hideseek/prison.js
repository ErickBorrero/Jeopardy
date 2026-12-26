// The prison: on an island in the sea, and somebody has dug a tunnel from the last cell to the yard. There's a mess hall,
// a laundry full of striped suits, a workshop for license plates, and the warden's office. Floor plan (28 x 20 meters):
//
//   cell block              | tunnel | yard, with a basketball hoop
//                           | guards |
//   mess hall | laundry              | workshop
//   kitchen   | front desk           | visiting room | warden
import { building } from './building.js';
import { N, addPatterns, bricks, bud, checks, cloud, dice, disc, fill, poly, slanted, word, wrap } from './textures.js';
import * as T from './things.js';

const H = 3.2;
const paper = (tex, color = '#ffffff') => ({ tex, color, world: true });
const picture = (tex) => ({ tex, color: '#ffffff', fit: true });
const glow = (tex, color = '#ffffff') => ({ tex, color, fit: true, glow: true });
const unseen = { solid: false };
const sides = [-1, 1];
const STEEL = '#8794a6';
const DARK = '#3b4252';
const INK = '#2b2b2f';
const ORANGE = '#f07f2d';
const YELLOW = '#ffc93c';
const RED = '#d8402f';
const GREEN = '#3d9d6a';
const BLUE = '#3f6fae';
const CREAM = '#f6ead2';
const DIRT = '#8a5a36';
const WOOD = { tex: 'wood', color: '#b9814f' };
const PALE = { tex: 'wood', color: '#e2c08f' };
const STRIPED = { tex: 'suit', color: '#ffffff', fit: true };

const ROOMS = [
  { id: 'block', name: 'Cell block', x0: 0, x1: 11.5, z0: 0, z1: 9, wall: paper('cellwall'), front: paper('yardbricks'), floor: paper('concrete'), trim: '#4a6d78' },
  { id: 'tunnel', name: 'Secret tunnel', x0: 11.5, x1: 14.5, z0: 0, z1: 3.4, wall: paper('dirtwall'), front: paper('yardbricks'), floor: paper('dirtfloor'), trim: '#6b4128' },
  { id: 'guards', name: 'Guard room', x0: 11.5, x1: 14.5, z0: 3.4, z1: 9, wall: paper('badges'), front: paper('yardbricks'), floor: paper('checkbw'), trim: '#e8d9b0' },
  { id: 'yard', name: 'Prison yard', x0: 14.5, x1: 28, z0: 0, z1: 9, open: true, wall: paper('yardwall'), floor: paper('asphalt') },
  { id: 'mess', name: 'Mess hall', x0: 0, x1: 9.5, z0: 9, z1: 15, wall: paper('cutlery'), floor: paper('orangechecks'), trim: CREAM },
  { id: 'kitchen', name: 'Kitchen', x0: 0, x1: 9.5, z0: 15, z1: 20, wall: paper('diamondtiles'), floor: paper('checkbw'), trim: '#ffffff' },
  { id: 'laundry', name: 'Laundry', x0: 9.5, x1: 18, z0: 9, z1: 12.5, wall: paper('bubbles'), front: paper('yardbricks'), floor: paper('smalltiles'), trim: '#ffffff' },
  { id: 'desk', name: 'Front desk', x0: 9.5, x1: 18, z0: 12.5, z1: 20, busy: true, wall: paper('heightchart'), floor: paper('concrete', '#e8d8c4'), trim: DARK },
  { id: 'workshop', name: 'License plate shop', x0: 18, x1: 28, z0: 9, z1: 14.5, wall: paper('platewall'), front: paper('yardbricks'), floor: paper('concrete', '#d7dfe6'), trim: YELLOW },
  { id: 'visiting', name: 'Visiting room', x0: 18, x1: 23, z0: 14.5, z1: 20, wall: paper('hearts'), floor: paper('creamchecks'), trim: '#ffffff' },
  { id: 'warden', name: 'Warden’s office', x0: 23, x1: 28, z0: 14.5, z1: 20, wall: paper('keys'), floor: { tex: 'parquet', color: '#b9743f', world: true }, trim: '#5a3a24' },
];
const LINKS = [
  ['block', 'tunnel', [[0.95, 2.05, 1.12]], { trim: null }], // the hole behind the poster
  ['tunnel', 'yard', [[1.0, 2.2, 1.12]], { trim: null }],
  ['block', 'guards', [[4.0, 5.4]]],
  ['guards', 'yard', [[6.6, 8]]],
  ['guards', 'laundry', [[12.3, 13.7]]],
  ['block', 'mess', [[6.9, 8.5]]],
  ['yard', 'laundry', [[15.7, 17.1]]],
  ['yard', 'workshop', [[21.6, 23.2]]],
  ['mess', 'kitchen', [[7.3, 8.7]]],
  ['mess', 'laundry', [[10, 11.4]]],
  ['mess', 'desk', [[13, 14.4]]],
  ['kitchen', 'desk', [[17, 18.4]]],
  ['laundry', 'desk', [[15.7, 17.1]]],
  ['laundry', 'workshop', [[10, 11.4]]],
  ['desk', 'visiting', [[16, 17.4]]],
  ['workshop', 'visiting', [[19.4, 20.8]]],
  ['workshop', 'warden', [[25, 26.4]]],
  ['visiting', 'warden', [[15.4, 16.8]]],
];

// ---------------------------------------------------------------- what's loose

const tomatoes = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.32, ORANGE, { r2: 0.25 });
  f.cyl(0, 0.3, 0, 0.018, 0.95, '#b9814f', { ...unseen, sides: 6 });
  [[0, 0.52, 0, 0.27], [0.06, 0.82, -0.02, 0.22], [-0.02, 1.08, 0.02, 0.15]].forEach(([x, y, z, r]) => f.ball(x, y, z, r, { tex: 'bush', color: '#ffffff' }, unseen));
  [[0.2, 0.55, 0.17], [-0.21, 0.6, 0.14], [0.03, 0.7, 0.24], [0.16, 0.9, 0.14], [-0.14, 0.86, 0.13], [-0.05, 0.5, -0.27], [0.18, 0.75, -0.17]].forEach(([x, y, z]) => f.ball(x, y, z, 0.06, RED, unseen));
};
const soupPot = (f) => {
  f.cyl(0, 0, 0, 0.3, 0.42, '#b9c4cf');
  f.cyl(0, 0.38, 0, 0.31, 0.05, '#dfe6ec', unseen);
  f.cyl(0, 0.42, 0, 0.27, 0.02, '#e8923a', unseen);
  sides.forEach((a) => f.box(a * 0.34, 0.27, 0, 0.09, 0.05, 0.16, INK, unseen));
  f.cyl(0.12, 0.3, 0.05, 0.02, 0.5, '#dfe6ec', { ...unseen, tilt: [2, -0.35], sides: 8 });
  [[-0.1, 0.08], [0.02, -0.12], [-0.14, -0.08]].forEach(([x, z], i) => f.ball(x, 0.44, z, 0.045, i ? '#f6b73c' : '#6fbf73', unseen));
};
// There's a file in it. Nobody will notice.
const cakeWithFile = (f) => {
  T.cake(f);
  f.box(0.2, 0.12, 0.12, 0.06, 0.4, 0.02, '#8794a6', { ...unseen, tilt: [2, -0.6] });
  f.box(0.325, 0.33, 0.12, 0.06, 0.14, 0.05, '#8a5a33', { ...unseen, tilt: [2, -0.6] });
};
const donuts = (f) => {
  f.cyl(0, 0, 0, 0.35, 0.2, '#e0a45c', { cap: picture('donutpink') });
  f.cyl(0.03, 0.2, -0.02, 0.33, 0.19, '#e0a45c', { cap: picture('donutchoc') });
};
const trays = (f) => {
  [0, 1, 2, 3, 4].forEach((i) => f.box(i % 2 ? 0.015 : 0, i * 0.05, 0, 0.62, 0.04, 0.42, i % 2 ? '#7fc4b4' : '#f2a65a'));
  f.cyl(-0.17, 0.24, 0.04, 0.07, 0.16, CREAM, unseen);
  f.cyl(0.13, 0.24, 0, 0.13, 0.03, '#ffffff', unseen);
  f.ball(0.13, 0.28, 0, 0.09, '#f6d983', { ...unseen, squash: 0.7 });
  f.bump(0, 0.24, 0, 0.5, 0.08, 0.3);
};
const striped = (f) => {
  f.cyl(0, 0, 0, 0.27, 0.5, { tex: 'wicker', color: '#ffffff' }, { r2: 0.33 });
  f.ball(0, 0.5, 0, 0.3, { tex: 'suit', color: '#ffffff', fit: [2, 1] }, { squash: 0.6, solid: false });
  f.ball(0.14, 0.6, 0.1, 0.13, ORANGE, { ...unseen, squash: 0.7 });
};
const laundryCart = (f) => {
  f.box(0, 0.16, 0, 0.62, 0.5, 0.8, BLUE);
  f.box(0, 0.62, 0, 0.66, 0.05, 0.84, '#dfe6ec', unseen);
  f.box(0, 0.62, 0, 0.54, 0.055, 0.72, STRIPED, unseen);
  f.ball(0.08, 0.66, 0.12, 0.2, STRIPED, { ...unseen, squash: 0.5 });
  f.ball(-0.12, 0.66, -0.16, 0.18, ORANGE, { ...unseen, squash: 0.5 });
  sides.forEach((a) => sides.forEach((b) => f.ball(a * 0.24, 0.08, b * 0.32, 0.08, INK, unseen)));
  f.bump(0, 0, 0, 0.5, 0.2, 0.7);
};
const uniforms = (f) => [ORANGE, STRIPED, ORANGE, STRIPED].forEach((look, i) => f.box(i % 2 ? 0.02 : -0.01, i * 0.12, 0, 0.56, 0.12, 0.42, look));
const detergent = (f) => {
  f.box(0, 0, 0, 0.44, 0.62, 0.26, '#3f8fd2', { sides: { [f.front]: picture('detergent'), [f.back]: picture('detergent') } });
  f.box(0, 0.62, 0, 0.44, 0.015, 0.26, '#ffffff', unseen);
};
const soap = (f) => {
  f.cyl(0, 0, 0, 0.17, 0.42, '#49b6a8');
  f.cyl(0, 0.12, 0, 0.174, 0.16, '#ffffff', unseen);
  f.cyl(0, 0.42, 0, 0.17, 0.12, '#49b6a8', { r2: 0.07, solid: false });
  f.cyl(0, 0.54, 0, 0.075, 0.12, ORANGE);
  f.box(0.2, 0.2, 0, 0.05, 0.22, 0.07, '#49b6a8', unseen);
  [0.2, 0.4].forEach((y) => f.box(0.17, y, 0, 0.09, 0.05, 0.07, '#49b6a8', unseen));
};
const ballAndChain = (f) => {
  f.ball(0.1, 0.3, -0.05, 0.3, '#33363f');
  [[-0.18, 0.3, 0.13], [-0.24, 0.18, 0.2], [-0.27, 0.05, 0.27], [-0.17, 0.045, 0.34], [-0.05, 0.045, 0.36], [0.07, 0.045, 0.34], [0.17, 0.045, 0.28]].forEach(([x, y, z], i) => f.box(x, y - 0.03, z, i % 2 ? 0.05 : 0.11, 0.06, i % 2 ? 0.11 : 0.05, STEEL, { ...unseen, tilt: [1, i * 0.5] }));
  // The cuff
  f.cyl(0.32, 0, 0.27, 0.13, 0.13, STEEL, { ...unseen, cap: { tex: 'plain', color: DARK } });
};
const punchingBag = (f) => {
  f.box(0, 0, 0, 0.6, 0.06, 0.6, DARK);
  f.cyl(0, 0.06, 0, 0.04, 0.3, STEEL, unseen);
  f.cyl(0, 0.32, 0, 0.19, 0.95, RED, { sides: 16 });
  f.ball(0, 1.27, 0, 0.19, RED, { ...unseen, squash: 0.5 });
  [0.5, 1.05].forEach((y) => f.cyl(0, y, 0, 0.194, 0.07, CREAM, { ...unseen, sides: 16 }));
};
const dumbbell = (f) => {
  f.log(0, 0.24, 0, 0.05, 0.66, 'x', STEEL);
  sides.forEach((a) => {
    f.log(a * 0.25, 0.24, 0, 0.24, 0.13, 'x', '#33363f');
    f.log(a * 0.36, 0.24, 0, 0.17, 0.1, 'x', RED);
  });
};
const weights = (f) => {
  [[0.33, '#33363f'], [0.29, BLUE], [0.25, YELLOW], [0.2, RED]].forEach(([r, c], i) => f.cyl(0, i * 0.11, 0, r, 0.1, c));
  f.cyl(0, 0.44, 0, 0.05, 0.02, STEEL, unseen);
};
const paintCan = (f) => {
  f.cyl(0, 0, 0, 0.25, 0.5, '#dfe6ec');
  f.cyl(0, 0.1, 0, 0.254, 0.24, ORANGE, unseen);
  f.cyl(0, 0.5, 0, 0.23, 0.012, ORANGE, unseen);
  [0.3, 1.1, 1.7, 2.6].forEach((a, i) => f.box(Math.cos(a) * 0.247, 0.5 - [0.13, 0.08, 0.16, 0.1][i], Math.sin(a) * 0.247, 0.07, [0.13, 0.08, 0.16, 0.1][i], 0.07, ORANGE, unseen));
  sides.forEach((a) => {
    f.box(a * 0.262, 0.36, 0, 0.03, 0.26, 0.05, DARK, unseen);
    f.box(a * 0.19, 0.6, 0, 0.18, 0.03, 0.05, DARK, { ...unseen, tilt: [2, -a * 0.6] });
  });
  f.box(0, 0.65, 0, 0.24, 0.035, 0.06, DARK, unseen);
};
const plates = (f) => {
  ['#ffffff', YELLOW, '#7fc4e4', '#ffffff'].forEach((c, i) => f.box((i % 2) * 0.03, i * 0.08, (i % 3) * 0.015, 0.62, 0.07, 0.36, c));
  f.box(0, 0.32, 0, 0.62, 0.06, 0.36, '#ffffff', { sides: { 2: { tex: 'plate1', fit: true } } });
};
const stopSign = (f) => {
  f.cyl(0, 0, 0, 0.2, 0.05, INK);
  f.cyl(0, 0.05, 0, 0.03, 1.0, STEEL, { sides: 8 });
  f.log(0, 1.18, 0.03, 0.27, 0.04, 'z', '#ffffff', { cap: picture('stopsign'), sides: 8 });
};
const payPhone = (f) => {
  f.box(0, 0, 0, 0.36, 0.05, 0.36, INK);
  f.box(0, 0.05, 0, 0.1, 0.75, 0.1, STEEL);
  f.box(0, 0.75, 0, 0.42, 0.6, 0.24, RED);
  f.box(0, 1.35, 0, 0.48, 0.05, 0.3, CREAM, unseen);
  f.box(0.07, 0.84, 0.122, 0.2, 0.22, 0.01, CREAM, unseen);
  [0, 1, 2].forEach((i) => [0, 1, 2].forEach((j) => f.box(0.01 + i * 0.06, 0.86 + j * 0.065, 0.13, 0.035, 0.04, 0.01, INK, unseen)));
  f.box(0.07, 1.14, 0.122, 0.2, 0.09, 0.01, '#7fb8d6', unseen);
  f.box(-0.13, 0.92, 0.15, 0.07, 0.32, 0.05, INK, unseen);
  [0.9, 1.18].forEach((y) => f.box(-0.13, y, 0.16, 0.08, 0.09, 0.09, INK, unseen));
};
const searchlight = (f) => {
  f.cyl(0, 0, 0, 0.24, 0.06, DARK);
  f.cyl(0, 0.06, 0, 0.05, 0.42, STEEL);
  sides.forEach((a) => f.box(a * 0.25, 0.46, 0, 0.04, 0.34, 0.08, DARK, unseen));
  f.box(0, 0.45, 0, 0.54, 0.05, 0.08, DARK, unseen);
  f.cyl(0, 0.56, 0, 0.18, 0.38, YELLOW, { ...unseen, r2: 0.24, tilt: [0, 1.25], cap: { tex: 'plain', color: '#fff6c9', glow: true } });
  f.bump(0, 0.48, 0, 0.44, 0.44, 0.4);
};
const policeCap = (f) => {
  f.cyl(0, 0, 0, 0.3, 0.14, '#2b3a5e');
  f.cyl(0, 0.03, 0, 0.306, 0.06, INK, unseen);
  f.cyl(0, 0.14, 0, 0.3, 0.13, '#2b3a5e', { r2: 0.38 });
  f.cyl(0, 0.27, 0, 0.38, 0.06, '#2b3a5e', { ...unseen, r2: 0.3 });
  f.cyl(0, 0.02, 0.2, 0.27, 0.03, INK, { ...unseen, tilt: [0, 0.18] });
  f.cyl(0, 0.13, 0.34, 0.07, 0.03, YELLOW, { ...unseen, tilt: [0, 1.3], sides: 6 });
};
const sheets = (f) => {
  // Bed sheets, tied together and rolled up
  const colors = ['#ffffff', '#6fb1e8', '#ffb3c1', '#ffd98a'];
  [[0.31, 0.02], [0.29, 0.2], [0.27, 0.38]].forEach(([r, y], row) => {
    for (let k = 0; k < 8; k++) {
      const a = row * 0.35 + (k / 8) * Math.PI * 2;
      f.box(Math.cos(a) * r, y, Math.sin(a) * r, 0.17, 0.17, r * 0.86, colors[(Math.floor(k / 2) + row) % 4], { ...unseen, tilt: [1, -a] });
      if (k % 2) f.ball(Math.cos(a + 0.39) * r * 1.02, y + 0.09, Math.sin(a + 0.39) * r * 1.02, 0.125, colors[(Math.floor(k / 2) + row) % 4], unseen);
    }
  });
  f.cyl(0, 0, 0, 0.34, 0.5, '#4f79a8', { sides: 12 });
};
const dirtPile = (f) => {
  f.cyl(0, 0, 0, 0.42, 0.42, DIRT, { r2: 0.06, sides: 12 });
  [[0.25, 0.1, 0.18], [-0.2, 0.17, 0.13], [0.05, 0.12, -0.32]].forEach(([x, y, z]) => f.ball(x, y, z, 0.07, '#b8a78f', { ...unseen, sides: 8 }));
  f.cyl(0.16, 0.28, -0.02, 0.022, 0.75, '#c9955a', { ...unseen, tilt: [2, -0.3], sides: 8 });
  f.box(0.275, 0.98, -0.02, 0.16, 0.035, 0.04, INK, { ...unseen, tilt: [2, -0.3] });
};
const gull = (f) => {
  f.ball(0, 0.36, -0.02, 0.17, '#ffffff', { squash: 0.85 });
  f.ball(0, 0.36, -0.14, 0.14, '#ffffff', { ...unseen, squash: 0.7 });
  f.ball(0, 0.6, 0.1, 0.105, '#ffffff');
  f.cyl(0, 0.42, 0.06, 0.09, 0.14, '#ffffff', unseen);
  f.cyl(0, 0.52, 0.24, 0.035, 0.13, YELLOW, { ...unseen, r2: 0.008, tilt: [0, Math.PI / 2] });
  sides.forEach((a) => {
    f.ball(a * 0.15, 0.4, -0.08, 0.07, '#9aa7b8', { ...unseen, squash: 1.5 });
    f.box(a * 0.13, 0.36, -0.24, 0.06, 0.05, 0.22, '#5d6878', unseen);
    f.ball(a * 0.055, 0.64, 0.18, 0.018, INK, unseen);
    f.cyl(a * 0.06, 0, 0, 0.017, 0.24, '#ff9a2e', { ...unseen, sides: 6 });
    f.ball(a * 0.06, 0.02, 0.05, 0.055, '#ff9a2e', { ...unseen, squash: 0.35 });
  });
  f.bump(0, 0, 0, 0.22, 0.3, 0.2);
};
const mouse = (f) => {
  f.ball(0, 0.2, -0.05, 0.2, '#a9b1bd', { squash: 1.05 });
  f.ball(0, 0.42, 0.06, 0.14, '#a9b1bd');
  f.ball(0, 0.4, 0.2, 0.03, '#ff8fa3', unseen);
  sides.forEach((a) => {
    f.log(a * 0.13, 0.56, 0.02, 0.09, 0.03, 'z', '#a9b1bd', { ...unseen, cap: { tex: 'plain', color: '#ffc2cf' } });
    f.ball(a * 0.055, 0.46, 0.175, 0.02, INK, unseen);
    f.ball(a * 0.09, 0.04, 0.1, 0.06, '#ffc2cf', { ...unseen, squash: 0.6 });
  });
  // Cheese
  f.roof(0, 0.14, 0.2, 0.2, 0.13, 0.12, 'z', YELLOW, unseen);
  f.cyl(0.1, 0.08, -0.27, 0.018, 0.3, '#ffc2cf', { ...unseen, tilt: [2, -1.1], sides: 6 });
};

// Everything loose behind bars. (What it all means: see the list in house.js.)
export const THINGS = {
  'plant': { name: 'plant', make: T.plant('#d9694a', 0.9), more: [0, 1], at: 'wall' },
  'plant-cactus': { name: 'cactus', make: T.cactus('#3f8fa8'), more: [0, 1], at: 'open' },
  'plant-tomato': { name: 'tomato plant', make: tomatoes, more: [0, 1], at: 'wall' },
  'seat': { name: 'stool', make: T.stool(STEEL), more: [0, 1], at: 'open' },
  'seat-chair': { name: 'chair', make: T.chair(BLUE), more: [0, 1], at: 'open' },
  'seat-office': { name: 'office chair', make: T.officeChair('#8c2f39'), more: [0, 1], at: 'open' },
  'food-pot': { name: 'pot of soup', make: soupPot, more: [0, 1], at: 'top' },
  'food-sack': { name: 'sack of potatoes', make: T.sack('#cfa46a', '#8a5a33'), more: [0, 1], at: 'wall' },
  'food-crate': { name: 'crate of oranges', make: T.crate('#ff8c1a'), more: [0, 1], at: 'wall' },
  'food-cake': { name: 'cake with a file in it', make: cakeWithFile, more: [0, 1], at: 'top' },
  'food-donuts': { name: 'pair of giant donuts', make: donuts, more: [0, 1], at: 'top' },
  'food-trays': { name: 'stack of trays', make: trays, more: [0, 1], at: 'top' },
  'wash-mop': { name: 'mop and bucket', make: T.mop(YELLOW), more: [0, 1], at: 'open' },
  'wash-basket': { name: 'laundry basket', make: striped, more: [0, 1], at: 'open' },
  'wash-cart': { name: 'laundry cart', make: laundryCart, more: [0, 1], at: 'wall' },
  'wash-uniforms': { name: 'stack of uniforms', make: uniforms, more: [0, 1], at: 'top' },
  'wash-powder': { name: 'box of washing powder', make: detergent, more: [0, 1], at: 'wall' },
  'wash-soap': { name: 'bottle of soap', make: soap, more: [0, 1], at: 'top' },
  'ball': { name: 'basketball', make: T.roundBall(0.27, { tex: 'basketball', fit: [2, 1] }), more: [0, 2], at: 'open' },
  'ball-chain': { name: 'ball and chain', make: ballAndChain, more: [0, 2], at: 'open' },
  'gym-bag': { name: 'punching bag', make: punchingBag, more: [0, 1], at: 'open' },
  'gym-dumbbell': { name: 'giant dumbbell', make: dumbbell, more: [0, 1], at: 'open' },
  'gym-weights': { name: 'stack of weights', make: weights, more: [0, 1], at: 'open' },
  'work-tires': { name: 'stack of tires', make: T.tires(2), more: [0, 1], at: 'open' },
  'work-drum': { name: 'oil drum', make: T.oilDrum(BLUE), more: [0, 1], at: 'wall' },
  'work-crate': { name: 'wooden crate', make: T.woodenBox(0.64, 0.56), more: [0, 2], at: 'wall' },
  'work-tools': { name: 'toolbox', make: T.toolbox(RED), more: [0, 1], at: 'top' },
  'work-plates': { name: 'stack of license plates', make: plates, more: [0, 1], at: 'top' },
  'work-paint': { name: 'can of paint', make: paintCan, more: [0, 1], at: 'open' },
  'work-extinguisher': { name: 'fire extinguisher', make: T.extinguisher, more: [0, 1], at: 'wall' },
  'cone': { name: 'traffic cone', make: T.trafficCone, more: [2, 3], at: 'open' },
  'cone-wet': { name: 'wet floor sign', make: T.wetFloor, more: [0, 1], at: 'open' },
  'trash': { name: 'trash can', make: T.trashCan(STEEL, DARK), more: [0, 2], at: 'wall' },
  'trash-bag': { name: 'trash bag', make: T.sack('#3b4252', RED), more: [0, 2], at: 'wall' },
  'office-books': { name: 'stack of books', make: T.books, more: [0, 1], at: 'top' },
  'office-files': { name: 'filing cabinet', make: T.filingCabinet('#6d8c7c'), more: [0, 1], at: 'wall' },
  'office-safe': { name: 'safe', make: T.safe('#4d5b70'), more: [0, 1], at: 'wall' },
  'office-globe': { name: 'globe', make: T.planet(0.24, { tex: 'globe', color: '#ffffff', fit: true }, 0.4), more: [0, 1], at: 'open' },
  'office-trophy': { name: 'golden trophy', make: T.trophy(), more: [0, 1], at: 'top' },
  'office-lamp': { name: 'lamp', make: T.lamp(GREEN), more: [0, 1], at: 'wall' },
  'office-fan': { name: 'fan', make: T.fan('#49b6a8'), more: [0, 1], at: 'wall' },
  'office-radio': { name: 'radio', make: T.radio(RED), more: [0, 1], at: 'top' },
  'post-phone': { name: 'pay phone', make: payPhone, more: [0, 1], at: 'wall' },
  'post-stop': { name: 'stop sign', make: stopSign, more: [0, 1], at: 'open' },
  'post-camera': { name: 'camera', make: T.cameraStand, more: [0, 1], at: 'open' },
  'post-light': { name: 'searchlight', make: searchlight, more: [0, 1], at: 'open' },
  'case-suitcase': { name: 'suitcase', make: T.suitcase('#8c5a3a', YELLOW), more: [0, 1], at: 'wall' },
  'case-box': { name: 'cardboard box', make: T.cardboardBox, more: [0, 2], at: 'top' },
  'case-guitar': { name: 'guitar', make: T.guitar('#d98236'), more: [0, 1], at: 'wall' },
  'case-cap': { name: 'giant police cap', make: policeCap, more: [0, 1], at: 'top' },
  'dig-dirt': { name: 'pile of dirt', make: dirtPile, more: [0, 1], at: 'open' },
  'dig-lantern': { name: 'lantern', make: T.lantern('#8c2f39'), more: [0, 1], at: 'top' },
  'dig-barrel': { name: 'barrel', make: T.barrel(WOOD), more: [0, 1], at: 'wall' },
  'dig-barrow': { name: 'wheelbarrow', make: T.wheelbarrow(GREEN, DIRT), more: [0, 1], at: 'open' },
  'dig-sheets': { name: 'rope of bed sheets', make: sheets, more: [0, 1], at: 'open' },
  'animal-dog': { name: 'guard dog', make: T.dog('#c98f55', '#7a4a2e', RED), more: [0, 1], at: 'open' },
  'animal-gull': { name: 'seagull', make: gull, more: [0, 1], at: 'open' },
  'animal-mouse': { name: 'mouse with cheese', make: mouse, more: [0, 1], at: 'open' },
};

export default function prison() {
  const b = building(ROOMS, LINKS, { height: H, out: '#a9553d' });
  const { box, cyl, log, ball, bump, facing, hang, window, rug, fence, line } = b;
  const loose = b.loose(THINGS);

  // ---- cell block: four cells on one side, two on the other, and bars in between
  const bars = (along, pos, from, to, gaps) => {
    fence(along, pos, from, to, { high: 2.5, look: STEEL, every: 0.17, post: 0.045, rails: [0.02, 0.45, 0.965], gaps });
    const [mid, long] = [(from + to) / 2, to - from];
    if (along === 'x') box(mid, 2.5, pos, long, H - 2.5, 0.14, '#5d8f96', { sides: { 4: paper('cellwall'), 5: paper('cellwall') } });
    else box(pos, 2.5, mid, 0.14, H - 2.5, long, '#5d8f96', { sides: { 0: paper('cellwall'), 1: paper('cellwall') } });
  };
  const between = (x, z, d) => box(x, 0, z, 0.14, H, d, '#5d8f96', { sides: { 0: paper('cellwall'), 1: paper('cellwall') } });
  // A bed on a drawer, and one above it
  const bunk = (x, z, dir, blanket) => {
    const f = facing(x, z, dir);
    f.box(0, 0, 0, 1.85, 0.36, 0.78, DARK);
    f.box(0, 0.36, 0, 1.8, 0.12, 0.74, blanket);
    f.box(-0.68, 0.48, 0, 0.36, 0.1, 0.56, '#ffffff', unseen);
    f.box(0, 1.3, 0, 1.85, 0.08, 0.78, DARK);
    f.box(0, 1.38, 0, 1.8, 0.12, 0.74, blanket);
    f.box(-0.68, 1.5, 0, 0.36, 0.1, 0.56, '#ffffff', unseen);
    sides.forEach((a) => f.box(a * 0.95, 0, 0.36, 0.06, 1.6, 0.06, STEEL, unseen));
  };
  [2.85, 5.65, 8.45].forEach((x) => between(x, 1.6, 3.04));
  [[0, 2.85], [2.85, 5.65], [5.65, 8.45], [8.45, 11.5]].forEach(([from, to], i) => bars('x', 3.1, from + 0.08, to - 0.08, [[(from + to) / 2 - 0.55, (from + to) / 2 + 0.55]]));
  between(2.85, 7.45, 3.04);
  bars('x', 5.9, 0.08, 2.78, [[0.9, 2.0]]);
  bars('x', 5.9, 2.92, 5.65, [[3.7, 4.8]]);
  bars('z', 5.65, 5.9, 8.92, []);
  bunk(1.1, 0.52, 0, ORANGE);
  bunk(3.92, 0.52, 0, { tex: 'suit', color: '#ffffff', fit: [2, 1] });
  bunk(7.38, 0.52, 0, BLUE);
  bunk(9.6, 0.52, 0, ORANGE);
  bunk(1.1, 8.48, 2, GREEN);
  bunk(3.95, 8.48, 2, ORANGE);
  // What's left of the corner
  [[2.44, 0.6], [5.27, 0.6], [6.07, 0.6]].forEach(([x, w]) => {
    box(x, 0, 0.5, w, 0.72, 0.76, '#5d8f96');
    box(x, 0.12, 0.89, w - 0.12, 0.48, 0.02, '#7fb0b4', unseen);
    box(x, 0.34, 0.91, 0.14, 0.04, 0.03, YELLOW, unseen);
  });
  T.toilet(facing(2.45, 2.55, 1));
  T.toilet(facing(5.25, 2.55, 1));
  T.toilet(facing(6.05, 2.55, 3));
  T.toilet(facing(8.85, 2.55, 3));
  T.toilet(facing(0.42, 6.45, 3));
  T.toilet(facing(5.25, 8.4, 1));
  hang(0, 2.0, 3, 0.9, 1.0, 1.1, 'tally', '#d8d2c0');
  hang(2.85, 1.7, 3, 1.0, 0.8, 1.0, 'budposter', '#ffffff');
  hang(5.65, 1.9, 1, 0.9, 1.0, 1.0, 'tally', '#d8d2c0');
  hang(8.45, 1.6, 1, 1.0, 0.9, 1.0, 'land2', '#ffffff');
  hang(0, 7.6, 3, 0.9, 1.0, 1.1, 'escapeplan', '#ffffff');
  hang(2.85, 7.4, 1, 0.9, 0.9, 1.0, 'tally', '#d8d2c0');
  // The poster that used to hide the hole, and what came out of it
  box(11.38, 1.3, 1.5, 0.03, 1.3, 1.0, '#ffffff', { ...unseen, sides: { 1: picture('beachposter') }, tilt: [0, 0.16] });
  [[11.2, 0.8, 0.1], [11.15, 2.25, 0.11], [11.3, 2.42, 0.08], [11.75, 0.75, 0.11], [11.8, 2.3, 0.1]].forEach(([x, z, r]) => ball(x, r * 0.6, z, r, '#a7b7b4', { ...unseen, sides: 7 }));
  box(5.7, 0, 4.5, 11.2, 0.012, 0.12, YELLOW, unseen);
  // A table for cards
  T.table(1.1, 0.8, 0.72, STEEL)(facing(9.9, 7.4));
  [[-0.2, 0.05], [0.12, -0.1], [0.2, 0.15]].forEach(([x, z], i) => box(9.9 + x, 0.72, 7.4 + z, 0.12, 0.012, 0.17, i % 2 ? RED : '#ffffff', unseen));
  hang(9.7, 9, 2, 0.9, 1.6, 1.2, 'rules', INK);
  hang(11.5, 7.4, 1, 1.0, 1.0, 1.2, 'wanted', '#8a5a33');
  loose('seat', 9.1, 7.4);
  loose('seat-chair', 10.75, 7.4, 1);
  loose('plant', 10.95, 8.45);
  loose('ball-chain', 0.6, 4.4);
  loose('ball', 0.55, 1.5);
  loose('food-trays', 4.2, 4.5);
  loose('case-guitar', 3.25, 1.4, 3);
  loose('wash-uniforms', 5.2, 1.4);
  loose('office-books', 6.1, 1.4);
  loose('animal-mouse', 7.9, 1.7, 1);
  loose('dig-dirt', 9.05, 1.6);
  loose('case-suitcase', 2.4, 7.3, 1);
  loose('office-radio', 4.8, 7.2, 0);
  loose('wash-mop', 7.6, 5.0);
  loose('trash', 6.1, 8.5);
  loose('cone-wet', 2.6, 4.9, 1);
  loose('animal-dog', 9.4, 5.2, 1);
  loose('work-extinguisher', 11.1, 3.5, 1);

  // ---- the tunnel: low, with beams that hold it up
  box(13, 2.05, 1.7, 2.84, H - 2.05, 3.24, DIRT, { sides: { 3: paper('dirtfloor') } });
  [[12.3, 0.2], [12.3, 3.2], [13.8, 0.2], [13.8, 3.2]].forEach(([x, z]) => box(x, 0, z, 0.16, 1.92, 0.16, '#8a5a33'));
  [12.3, 13.8].forEach((x) => box(x, 1.89, 1.7, 0.18, 0.16, 3.2, '#9a6a3f', unseen));
  [[12.0, 0.4, 0.3], [14.1, 3.0, 0.34], [12.0, 2.95, 0.25], [14.15, 0.35, 0.24]].forEach(([x, z, r]) => ball(x, r * 0.3, z, r, '#7a4d2d', { sides: 9 }));
  hang(13.05, 3.4, 2, 0.6, 1.1, 0.9, 'escapeplan', '#8a5a33');
  hang(13.05, 0, 0, 0.6, 1.0, 0.9, 'fossil', null);
  loose('dig-lantern', 13.0, 0.55);
  loose('dig-barrow', 13.0, 2.75, 1);

  // ---- guard room: screens, lockers and a rack full of keys
  const post = facing(13.0, 3.85, 0);
  post.box(0, 0, 0, 2.5, 0.72, 0.66, '#5a6f8c');
  post.box(0, 0.72, 0, 2.6, 0.06, 0.74, CREAM);
  post.box(0, 0.95, -0.3, 2.44, 1.5, 0.12, INK);
  [0, 1, 2].forEach((i) => [0, 1].forEach((j) => post.box(-0.8 + i * 0.8, 1.02 + j * 0.72, -0.235, 0.7, 0.62, 0.02, glow(['camera1', 'camera2', 'camera3', 'camera2', 'camera3', 'camera1'][i * 2 + j]), unseen)));
  [-0.5, 0.35].forEach((x) => post.box(x, 0.78, 0.1, 0.5, 0.05, 0.26, '#aeb9c6', unseen));
  post.cyl(0.95, 0.78, 0.08, 0.07, 0.13, RED, unseen);
  const lockers = (x, z, dir, n) => {
    const f = facing(x, z, dir);
    f.box(0, 0, 0, n * 0.45, 1.9, 0.44, '#4f7f9a');
    f.box(0, 0.06, 0.222, n * 0.45 - 0.04, 1.78, 0.02, { tex: 'locker', color: '#ffffff', fit: [n, 1] }, unseen);
  };
  lockers(14.18, 5.25, 1, 4);
  hang(11.5, 7.3, 3, 0.9, 1.7, 1.0, 'keyrack', '#8a5a33');
  hang(14.0, 9, 2, 1.0, 0.5, 1.1, 'wanted', '#8a5a33');
  loose('seat-office', 12.9, 4.75, 2);
  loose('case-cap', 12.05, 6.0);
  loose('food-donuts', 12.05, 7.8);

  // ---- the yard: half a basketball court, a grandstand, weights, vegetables and the tower
  const paint = (x, z, w, d, c = '#f3efe6') => box(x, 0, z, w, 0.012, d, c, unseen);
  box(20.6, 0, 3.0, 5.2, 0.008, 5.0, '#c4603f', unseen);
  [[20.6, 5.5, 5.3, 0.1], [18.0, 3.0, 0.1, 5.0], [23.2, 3.0, 0.1, 5.0], [20.6, 2.6, 2.0, 0.08]].forEach(([x, z, w, d]) => paint(x, z, w, d));
  [19.6, 21.6].forEach((x) => paint(x, 1.55, 0.08, 2.1));
  cyl(20.6, 0, 5.5, 0.8, 0.011, '#f3efe6', { solid: false, sides: 28 });
  cyl(20.6, 0, 5.5, 0.7, 0.014, '#c4603f', { solid: false, sides: 28 });
  const hoop = facing(20.6, 0.45, 0);
  hoop.cyl(0, 0, -0.2, 0.06, 2.6, DARK);
  hoop.box(0, 1.75, 0, 1.3, 0.9, 0.06, picture('backboard'), unseen);
  hoop.box(0, 1.95, -0.12, 0.12, 0.12, 0.2, DARK, unseen);
  for (let k = 0; k < 10; k++) hoop.ball(Math.cos(k * 0.628) * 0.21, 1.95, 0.26 + Math.sin(k * 0.628) * 0.21, 0.03, ORANGE, unseen);
  for (let k = 0; k < 8; k++) hoop.cyl(Math.cos(k * 0.785) * 0.18, 1.68, 0.26 + Math.sin(k * 0.785) * 0.18, 0.008, 0.27, '#ffffff', { ...unseen, sides: 5 });
  // The grandstand
  [0.3, 0.6, 0.9].forEach((h, i) => box(26.95 + i * 0.36, 0, 7.15, 0.36, h, 3.5, i % 2 ? BLUE : '#6e93c8'));
  // Vegetables
  box(17.0, 0, 0.62, 1.6, 0.24, 0.9, '#8a5a33');
  box(17.0, 0.24, 0.62, 1.44, 0.03, 0.74, '#5f3b22', unseen);
  [[-0.5, 0.15], [0, -0.15], [0.5, 0.12]].forEach(([x, z], i) => ball(17 + x, 0.37, 0.62 + z, 0.17, i === 1 ? ORANGE : '#7ccf6a', { squash: 0.8 }));
  // Lifting weights
  const gym = facing(16.4, 6.2, 3);
  gym.box(0, 0, 0, 0.42, 0.42, 1.3, RED);
  sides.forEach((a) => gym.box(a * 0.42, 0, -0.62, 0.07, 1.05, 0.07, DARK, unseen));
  gym.log(0, 1.05, -0.62, 0.025, 1.7, 'x', STEEL, unseen);
  sides.forEach((a) => {
    gym.log(a * 0.72, 1.05, -0.62, 0.26, 0.08, 'x', '#33363f', unseen);
    gym.log(a * 0.8, 1.05, -0.62, 0.18, 0.07, 'x', YELLOW, unseen);
  });
  gym.bump(0, 0, -0.62, 1.7, 1.3, 0.2);
  // The tower's legs. The rest of it is up in the scenery.
  sides.forEach((a) => sides.forEach((c) => cyl(26.4 + a * 0.85, 0, 1.55 + c * 0.85, 0.09, H + 0.1, '#7a4a2e', { sides: 8 })));
  [[0.7, 1], [0.7, -1], [2.2, -1]].forEach(([y, c]) => box(26.4, y, 1.55 + c * 0.85, 1.7, 0.09, 0.08, '#8a5a33', unseen));
  box(25.55, 1.45, 1.55, 0.08, 0.09, 1.7, '#8a5a33', unseen);
  const ladder = facing(25.42, 1.55, 1);
  sides.forEach((a) => ladder.box(a * 0.2, 0, 0, 0.05, H, 0.05, '#c9955a', unseen));
  line(0.3, 2.9, 9).forEach((y) => ladder.box(0, y, 0, 0.4, 0.05, 0.04, '#c9955a', unseen));
  ladder.bump(0, 0, 0, 0.46, H, 0.08);
  hang(24.2, 0, 0, 0.55, 2.4, 1.8, 'mural', null);
  hang(18.6, 9, 2, 0.6, 2.6, 1.7, 'freedom', '#ffffff');
  hang(25.4, 9, 2, 0.7, 1.8, 1.3, 'barwindow', '#5d6878');
  hang(14.5, 4.4, 3, 0.7, 1.7, 1.4, 'barwindow', '#5d6878');
  hang(14.5, 6.0, 3, 1.0, 0.6, 0.8, 'wanted', '#8a5a33');
  loose('ball', 19.6, 3.9);
  loose('ball', 22.0, 2.0);
  loose('gym-dumbbell', 15.3, 4.9);
  loose('gym-weights', 17.6, 7.4);
  loose('gym-bag', 18.9, 7.9);
  loose('dig-dirt', 15.4, 3.1);
  loose('dig-sheets', 24.6, 2.5);
  loose('plant-tomato', 18.5, 0.6);
  loose('animal-gull', 24.6, 4.4, 1);
  loose('post-stop', 25.6, 4.0);
  loose('animal-gull', 26.4, 1.5, 0);
  loose('cone', 24.1, 6.0);
  loose('work-tires', 24.9, 8.3);
  loose('work-drum', 27.5, 3.9);
  loose('trash-bag', 20.6, 8.4);
  loose('post-light', 23.9, 0.7);

  // ---- mess hall: long tables with benches, and today's menu
  [2.4, 5.3].forEach((x) => {
    box(x, 0.66, 11.8, 0.8, 0.07, 2.6, '#c7d0da');
    [-0.95, 0.95].forEach((z) => box(x, 0, 11.8 + z, 0.5, 0.66, 0.1, DARK));
    box(x, 0, 11.8, 0.1, 0.66, 1.8, DARK);
    sides.forEach((a) => {
      box(x + a * 0.66, 0.34, 11.8, 0.3, 0.07, 2.5, ORANGE);
      box(x + a * 0.66, 0, 11.8, 0.1, 0.34, 2.2, DARK);
    });
    [[-0.15, -0.8], [0.15, 0.1], [-0.12, 0.85]].forEach(([a, c], i) => {
      box(x + a, 0.73, 11.8 + c, 0.36, 0.03, 0.46, i % 2 ? '#7fc4b4' : '#f2a65a', unseen);
      cyl(x + a, 0.76, 11.8 + c - 0.05, 0.1, 0.03, '#ffffff', unseen);
      cyl(x + a + 0.1, 0.76, 11.8 + c + 0.16, 0.04, 0.09, CREAM, unseen);
    });
  });
  // Where the food comes from
  const counter = facing(4.4, 14.5, 2);
  counter.box(0, 0, 0, 3.8, 0.85, 0.66, '#d9e2ea', { sides: { [counter.front]: { tex: 'orangechecks', fit: [5, 1] } } });
  counter.box(0, 0.85, 0, 3.9, 0.06, 0.74, STEEL);
  [-1.3, -0.45, 0.4, 1.25].forEach((x, i) => {
    counter.box(x, 0.91, -0.04, 0.7, 0.05, 0.42, '#e8eef3', unseen);
    counter.box(x, 0.93, -0.04, 0.6, 0.05, 0.32, ['#f6d983', '#6fbf73', '#c9603f', '#ffb45e'][i], unseen);
  });
  hang(4.4, 15, 2, 1.35, 2.4, 1.1, 'menu', INK);
  hang(0, 11.8, 3, 0.9, 1.8, 1.2, 'soupcan', '#ffffff');
  hang(2.4, 9, 0, 0.8, 1.3, 1.3, 'soupcan', '#ffffff');
  hang(5.2, 9, 0, 0.9, 1.0, 1.1, 'budposter', '#ffffff');
  hang(9.5, 12.2, 1, 0.9, 0.9, 1.1, 'rules', INK);
  loose('food-trays', 0.6, 14.4);
  loose('food-cake', 7.0, 13.6);
  loose('food-pot', 0.6, 9.6);
  loose('trash', 9.05, 9.5);
  loose('cone-wet', 7.3, 11.0, 1);
  loose('seat', 7.5, 12.3);
  loose('wash-mop', 9.0, 12.2);

  // ---- kitchen
  const stove = facing(0.45, 17.5, 3);
  stove.box(0, 0, 0, 2.2, 0.88, 0.74, '#e8eef3');
  stove.box(0, 0.88, 0, 2.24, 0.04, 0.78, INK);
  [-0.55, 0.55].forEach((x) => {
    stove.box(x, 0.16, 0.375, 0.86, 0.46, 0.02, INK, unseen);
    stove.box(x, 0.22, 0.385, 0.7, 0.3, 0.02, glow('ovenlight'), unseen);
    stove.box(x, 0.68, 0.4, 0.7, 0.04, 0.05, STEEL, unseen);
  });
  [[-0.7, 0.26, '#c9603f'], [0, 0.18, STEEL], [0.7, 0.22, GREEN]].forEach(([x, h, c]) => stove.cyl(x, 0.92, 0, 0.21, h, c, unseen));
  stove.box(0, 1.9, -0.06, 1.7, 0.4, 0.62, STEEL);
  stove.box(0, 2.3, -0.16, 0.6, H - 2.3, 0.42, STEEL);
  T.cabinet(3.6, 0.86, 0.6, '#4f9db5', '#f6ead2', 6)(facing(4.3, 19.6, 2));
  box(4.3, 0.86, 19.6, 3.7, 0.06, 0.66, CREAM);
  box(3.4, 0.9, 19.58, 0.9, 0.03, 0.42, '#7fb8d6', unseen);
  cyl(3.4, 0.92, 19.85, 0.025, 0.32, STEEL, unseen);
  box(3.4, 1.22, 19.75, 0.05, 0.05, 0.24, STEEL, unseen);
  [4.4, 4.75, 5.1].forEach((x, i) => cyl(x, 0.92, 19.6, 0.12, 0.2 + i * 0.05, [RED, YELLOW, GREEN][i], unseen));
  // Something to cut things on, in the middle
  T.cabinet(2.0, 0.8, 0.86, '#f2a65a', INK, 3)(facing(4.4, 17.3, 0));
  box(4.4, 0.8, 17.3, 2.1, 0.07, 0.96, WOOD);
  box(4.0, 0.87, 17.25, 0.5, 0.03, 0.32, PALE, unseen);
  [[-0.1, 0], [0.06, 0.05], [0.15, -0.05]].forEach(([x, z]) => ball(4.0 + x, 0.94, 17.25 + z, 0.05, ORANGE, unseen));
  T.fridge('#c9d4dd', '#8794a6')(facing(6.9, 19.55, 2));
  T.fridge('#c9d4dd', '#8794a6')(facing(7.85, 19.55, 2));
  hang(3.0, 15, 0, 1.0, 2.0, 0.9, 'pans', '#ffffff');
  hang(5.9, 15, 0, 1.0, 1.0, 1.0, 'soupcan', '#ffffff');
  hang(9.5, 15.9, 1, 0.9, 0.9, 1.1, 'menu', INK);
  loose('food-sack', 1.0, 19.4);
  loose('food-sack', 1.7, 19.5);
  loose('food-crate', 9.0, 19.4);
  loose('food-pot', 2.2, 15.7);
  loose('food-crate', 1.2, 15.6);
  loose('trash-bag', 6.3, 15.6);
  loose('seat', 6.1, 17.6);
  loose('animal-mouse', 7.4, 17.4, 3);

  // ---- laundry: washing machines, and suits on the line
  [10.1, 11.0, 11.9, 12.8, 13.7].forEach((x) => {
    const f = facing(x, 12.04, 2);
    f.box(0, 0, 0, 0.84, 0.96, 0.7, '#eef3f7', { sides: { [f.front]: picture('washer') } });
  });
  box(11.9, 1.5, 12.28, 4.3, 0.06, 0.26, '#ffffff', unseen);
  line(10.0, 13.8, 9).forEach((x, i) => (i % 3 ? cyl(x, 1.56, 12.28, 0.09, 0.24, [RED, '#49b6a8', YELLOW][i % 3], unseen) : box(x, 1.56, 12.28, 0.28, 0.32, 0.16, { tex: 'detergent', fit: true }, unseen)));
  T.table(1.6, 0.75, 0.72, '#ffffff')(facing(11.3, 9.5));
  box(10.95, 0.72, 9.5, 0.5, 0.2, 0.4, STRIPED, unseen);
  box(11.65, 0.72, 9.5, 0.5, 0.12, 0.4, ORANGE, unseen);
  log(14.7, 2.12, 10.75, 0.012, 6.2, 'x', '#ffffff', unseen);
  [[12.1, 0], [12.9, 1], [13.8, 0], [14.6, 2], [15.4, 0], [16.2, 1], [17.0, 2]].forEach(([x, kind]) => {
    // Shirts, trousers and socks
    const c = kind ? ORANGE : STRIPED;
    if (kind === 2) return [-0.12, 0.12].forEach((a) => (box(x + a, 1.72, 10.75, 0.12, 0.4, 0.03, CREAM, unseen), box(x + a + 0.05, 1.66, 10.75, 0.22, 0.12, 0.03, CREAM, unseen)));
    box(x, 1.45, 10.75, 0.46, 0.67, 0.03, c, unseen);
    if (kind) return box(x, 1.45, 10.75, 0.05, 0.4, 0.034, '#b85a1c', unseen);
    sides.forEach((a) => box(x + a * 0.3, 1.82, 10.75, 0.2, 0.3, 0.03, c, unseen));
  });
  hang(14.6, 9, 0, 0.9, 1.0, 1.1, 'detergent', '#ffffff');
  hang(18, 9.5, 1, 1.0, 0.6, 0.9, 'rules', INK);
  loose('wash-cart', 14.6, 9.6, 1);
  loose('wash-cart', 12.0, 10.7, 1);
  loose('wash-basket', 14.65, 11.9);
  loose('wash-powder', 17.5, 12.0, 2);
  loose('wash-basket', 17.5, 9.5);
  loose('wash-uniforms', 9.95, 9.5);

  // ---- the front desk: where everybody gets their picture taken
  box(12.9, 0, 13.3, 3.4, 0.012, 0.1, YELLOW, unseen);
  hang(11.5, 12.5, 0, 0.55, 1.0, 1.3, 'mugshot1', '#ffffff');
  hang(12.75, 12.5, 0, 0.55, 1.0, 1.3, 'mugshot2', '#ffffff');
  hang(14.0, 12.5, 0, 0.55, 1.0, 1.3, 'mugshot3', '#ffffff');
  hang(13.4, 20, 2, 0.04, 2.6, 2.3, 'maingate', DARK);
  T.bench(1.8, 0.42, BLUE)(facing(9.92, 15.7, 3));
  const front = facing(16.35, 17.95, 0);
  front.box(0, 0, 0, 1.9, 0.98, 0.5, '#5a6f8c', { sides: { [front.back]: { tex: 'badges', fit: [3, 1.4] } } });
  front.box(0, 0.98, 0, 2.0, 0.06, 0.6, CREAM);
  front.box(-0.5, 1.04, 0, 0.5, 0.36, 0.06, INK, unseen);
  front.box(-0.5, 1.04, 0.035, 0.44, 0.3, 0.01, glow('camera2'), unseen);
  front.cyl(0.7, 1.04, -0.05, 0.06, 0.05, YELLOW, unseen);
  front.ball(0.7, 1.1, -0.05, 0.05, YELLOW, unseen);
  const boxes = facing(10.6, 19.72, 2);
  boxes.box(0, 0, 0, 1.9, 1.75, 0.38, '#8a5a33');
  [0.08, 0.63, 1.18].forEach((y, i) => boxes.box(0, y, 0.18, 1.78, 0.48, 0.04, { tex: 'boxes', fit: [2, 1], color: i % 2 ? '#fff2dc' : '#ffffff' }, unseen));
  hang(18, 14.7, 1, 0.8, 1.4, 1.2, 'rules', INK);
  hang(18, 18.8, 1, 0.9, 1.0, 1.2, 'keyrack', '#8a5a33');
  hang(9.5, 15.7, 3, 0.95, 1.5, 1.1, 'freedom', '#ffffff');
  loose('post-camera', 12.9, 14.9, 2);
  loose('seat-office', 16.35, 18.9, 2);
  loose('office-files', 17.6, 19.45, 1);
  loose('plant-cactus', 15.05, 13.0);
  loose('case-suitcase', 15.2, 19.48, 2);
  loose('case-box', 17.5, 13.35);
  loose('cone', 17.0, 15.1);
  loose('case-box', 10.5, 13.0);

  // ---- license plates: they come out of the press and go down the belt
  const belt = facing(23.4, 12.1);
  belt.box(0, 0, 0, 3.8, 0.6, 0.7, DARK, { sides: { 4: { tex: 'hazard', fit: [6, 1] }, 5: { tex: 'hazard', fit: [6, 1] } } });
  belt.box(0, 0.6, 0, 3.8, 0.05, 0.72, '#4a5160');
  [-1.4, -0.5, 0.4, 1.3].forEach((x, i) => belt.box(x, 0.65, 0, 0.62, 0.025, 0.34, '#ffffff', { ...unseen, sides: { 2: { tex: `plate${(i % 3) + 1}`, fit: true } } }));
  box(26.0, 0, 12.1, 1.6, 0.6, 1.3, GREEN);
  box(26.0, 0.6, 12.1, 0.5, 0.9, 1.1, STEEL);
  box(26.0, 1.35, 12.1, 1.6, 0.75, 1.3, GREEN);
  cyl(26.0, 2.1, 12.1, 0.3, 0.4, YELLOW, unseen);
  box(25.18, 1.45, 12.1, 0.03, 0.5, 0.9, { tex: 'hazard', fit: [3, 1] }, unseen);
  ball(25.6, 2.18, 12.5, 0.09, { tex: 'plain', color: '#ff5a45', glow: true }, unseen);
  bump(26.0, 0, 12.1, 1.6, 1.4, 1.3);
  T.table(2.6, 0.72, 0.8, WOOD)(facing(25.9, 9.5));
  box(25.9, 0, 9.5, 2.4, 0.16, 0.56, DARK);
  box(25.3, 0.8, 9.5, 0.62, 0.05, 0.34, '#ffffff', { ...unseen, sides: { 2: { tex: 'plate2', fit: true } } });
  [26.2, 26.5, 26.8].forEach((x, i) => cyl(x, 0.8, 9.45, 0.09, 0.2, [RED, BLUE, YELLOW][i], unseen));
  const rack = facing(22.7, 14.2, 2);
  rack.box(0, 0, 0, 2.6, 1.8, 0.4, DARK);
  [0.08, 0.66, 1.24].forEach((y, i) => rack.box(0, y, 0.19, 2.48, 0.5, 0.04, { tex: i % 2 ? 'plateshelf2' : 'plateshelf', fit: [2, 1] }, unseen));
  hang(20.0, 9, 0, 0.9, 1.6, 0.9, 'plate1', INK);
  hang(28, 10.9, 1, 1.0, 1.0, 0.7, 'plate3', INK);
  hang(28, 12.4, 1, 0.9, 0.8, 1.0, 'stopposter', '#ffffff');
  hang(18, 12.6, 3, 0.9, 1.6, 0.9, 'plate2', INK);
  loose('work-plates', 21.0, 10.7);
  loose('work-drum', 18.5, 9.5);
  loose('work-drum', 19.2, 9.5);
  loose('work-paint', 27.45, 9.65);
  loose('work-paint', 24.0, 9.5);
  loose('work-tools', 20.2, 12.4, 1);
  loose('work-crate', 18.5, 14.0);
  loose('work-extinguisher', 24.4, 14.05, 2);
  loose('cone', 24.5, 13.3);
  loose('work-tires', 27.4, 14.0);
  loose('office-fan', 20.9, 9.5);

  // ---- visiting room: a counter with glass on it, and phones
  const booth = facing(20.35, 18.0, 0);
  booth.box(0, 0, 0, 2.5, 0.72, 0.6, '#f2a65a');
  booth.box(0, 0.72, 0, 2.6, 0.05, 0.7, CREAM);
  [-1.25, 0, 1.25].forEach((x) => booth.box(x, 0.77, 0, 0.05, 0.75, 0.66, '#7a4a2e'));
  [-0.62, 0.62].forEach((x) => {
    sides.forEach((a) => {
      booth.box(x + 0.4, 0.95, a * 0.2, 0.06, 0.26, 0.07, INK, unseen);
      [0.93, 1.17].forEach((y) => booth.box(x + 0.4, y, a * 0.23, 0.07, 0.07, 0.1, INK, unseen));
    });
    booth.box(x, 0.77, 0, 1.2, 0.03, 0.03, STEEL, unseen);
  });
  booth.box(0, 1.52, 0, 2.55, 0.06, 0.1, STEEL, unseen);
  const machine = facing(22.4, 19.55, 2);
  machine.box(0, 0, 0, 0.95, 1.85, 0.7, BLUE, { sides: { [machine.front]: picture('snackmachine') } });
  hang(20.4, 20, 2, 0.9, 1.7, 1.2, 'budposter', '#ffffff');
  hang(21.4, 14.5, 0, 1.0, 0.8, 0.9, 'land1', '#ffffff');
  hang(18, 14.95, 3, 1.0, 0.6, 0.9, 'rules', INK);
  loose('seat-chair', 19.7, 18.75, 2);
  loose('seat-chair', 20.95, 18.75, 2);
  loose('seat', 19.7, 17.2);
  loose('seat', 20.95, 17.2);
  loose('post-phone', 18.45, 19.45, 3);
  loose('plant', 22.35, 14.98);
  loose('food-cake', 21.3, 15.6);

  // ---- the warden's office
  rug(25.4, 17.2, 3.0, 2.0, 'runner');
  const desk = facing(25.4, 18.1, 2);
  desk.box(0, 0, 0, 1.9, 0.76, 0.8, '#7a4a2e');
  desk.box(0, 0.76, 0, 2.0, 0.06, 0.9, '#9a5f38');
  desk.box(0, 0.1, 0.41, 1.6, 0.5, 0.02, '#8c5633', unseen);
  desk.box(-0.55, 0.82, 0.05, 0.4, 0.04, 0.3, '#ffffff', unseen);
  desk.cyl(0.7, 0.82, 0, 0.08, 0.03, YELLOW, unseen);
  desk.cyl(0.7, 0.85, 0, 0.015, 0.3, YELLOW, { ...unseen, sides: 6 });
  desk.cyl(0.7, 1.1, 0, 0.13, 0.14, GREEN, { ...unseen, r2: 0.07 });
  desk.box(0.1, 0.82, 0.22, 0.5, 0.12, 0.06, YELLOW, unseen);
  const shelf = facing(27.72, 17.3, 1);
  shelf.box(0, 0, 0, 2.0, 1.9, 0.4, '#5a3a24');
  [0.08, 0.7, 1.32].forEach((y, i) => shelf.box(0, y, 0.19, 1.86, 0.5, 0.04, { tex: i % 2 ? 'books' : 'books2', fit: [2, 1] }, unseen));
  T.cabinet(1.3, 0.8, 0.45, '#7a4a2e', YELLOW, 2)(facing(23.95, 19.68, 2));
  hang(25.7, 20, 2, 0.95, 1.4, 1.6, 'wardenpicture', YELLOW);
  hang(23.95, 20, 2, 1.1, 0.9, 1.0, 'land1', YELLOW);
  hang(23, 18.2, 3, 0.9, 1.2, 1.2, 'wanted', '#5a3a24');
  hang(24.47, 14.5, 0, 0.9, 0.76, 0.9, 'map', '#5a3a24');
  hang(28, 15.4, 1, 0.9, 1.0, 1.1, 'barwindow', '#5a3a24');
  loose('office-trophy', 23.9, 19.7, 2, 0.8);
  loose('seat-office', 25.4, 18.95, 2);
  loose('office-safe', 27.5, 19.5, 1);
  loose('office-globe', 23.6, 17.6);
  loose('office-lamp', 27.5, 15.0);
  loose('plant-cactus', 23.65, 14.98);
  loose('animal-dog', 24.6, 16.6, 0);
  loose('office-books', 27.4, 15.9);

  scenery(b);
  return b.map({
    id: 'prison',
    where: 'the prison',
    ceiling: '#e6ebe8',
    things: THINGS,
    sky: { top: '#3f9fe0', low: '#d9f1fb' },
    light: { above: '#ffffff', below: '#e2dccf', soft: 2.2, sun: '#fff1d6', bright: 1.35 },
    // Everybody starts at the front desk, just inside the gate.
    spawn: { x: 11.9, z: 18.3, yaw: 0 },
    cams: [
      { name: 'Front desk', at: [17.5, 2.9, 19.5], to: [12, 0.8, 14.6] },
      { name: 'Cell block', at: [11.0, 2.9, 5.7], to: [3.5, 0.5, 3.6] },
      { name: 'Cell block 2', at: [6.2, 2.9, 5.2], to: [9.8, 0.4, 0.6] },
      { name: 'Secret tunnel', at: [14.2, 1.85, 3.1], to: [12.2, 0.4, 1.0] },
      { name: 'Guard room', at: [14.0, 2.9, 8.6], to: [12.4, 0.6, 4.4] },
      { name: 'Prison yard', at: [15.0, 2.9, 8.5], to: [21.5, 0.4, 3.2] },
      { name: 'Prison yard 2', at: [27.5, 2.9, 8.5], to: [21.5, 0.5, 4.6] },
      { name: 'Mess hall', at: [9.0, 2.9, 14.5], to: [3.4, 0.5, 11.2] },
      { name: 'Kitchen', at: [9.0, 2.9, 15.5], to: [3.2, 0.5, 18.2] },
      { name: 'Laundry', at: [17.5, 2.9, 9.4], to: [12, 0.6, 11.4] },
      { name: 'License plate shop', at: [18.5, 2.9, 14.0], to: [24, 0.5, 11.2] },
      { name: 'Visiting room', at: [22.5, 2.9, 14.9], to: [19.6, 0.5, 18.2] },
      { name: 'Warden’s office', at: [23.4, 2.9, 14.9], to: [26, 0.5, 18.2] },
    ],
  });
}

// The rest of the building, the top of the tower, and the sea all around.
function scenery({ box, cyl, ball, roof }) {
  const far = { far: true };
  const face = { far: true, sides: { 0: { tex: 'cellfront', fit: [6, 1] }, 1: { tex: 'cellfront', fit: [6, 1] }, 4: { tex: 'cellfront', fit: [6, 1] }, 5: { tex: 'cellfront', fit: [6, 1] } } };
  // Upstairs, with a sign on it
  box(7.2, H + 0.03, 4.5, 14.3, 2.3, 8.9, '#8c4632', face);
  box(7.2, H + 2.33, 4.5, 14.6, 0.25, 9.2, '#f3e6cc', far);
  box(14, H + 0.03, 14.5, 27.9, 0.5, 10.9, '#8c4632', far);
  box(14, H + 0.53, 14.5, 28.1, 0.14, 11.1, '#f3e6cc', far);
  box(14.52, H + 0.75, 4.5, 0.1, 1.0, 4.6, '#2b3a5e', { far: true, sides: { 0: { tex: 'prisonsign', fit: true } } });
  // The top of the tower: a cabin with a searchlight
  box(26.4, H + 0.1, 1.55, 2.3, 0.14, 2.3, '#8a5a33', far);
  box(26.4, H + 0.24, 1.55, 2.0, 0.75, 2.0, '#c98f55', far);
  sides.forEach((a) => sides.forEach((c) => box(26.4 + a * 0.92, H + 0.99, 1.55 + c * 0.92, 0.12, 0.8, 0.12, '#8a5a33', far)));
  box(26.4, H + 0.99, 1.55, 1.7, 0.78, 1.7, '#bfe4f7', far);
  roof(26.4, H + 1.78, 1.55, 2.7, 0.8, 2.7, 'x', '#8c2f39', far);
  cyl(25.1, H + 0.9, 2.0, 0.2, 0.5, YELLOW, { far: true, r2: 0.28, tilt: [2, 1.2], cap: { tex: 'plain', color: '#fff6c9', glow: true } });
  // Wire on top of the walls, in loops
  const loop = (x, z, along) => {
    for (let k = 0; k < 10; k++) {
      const [a, c] = [k * 0.628, (k + 1) * 0.628];
      const [r, y] = [0.24, H + 0.2];
      const t = (k + 0.5) * 0.628;
      const long = r * 0.66;
      box(x + (along === 'x' ? Math.cos(t) * r : 0), y + Math.sin(t) * r - long / 2, z + (along === 'x' ? 0 : Math.cos(t) * r), 0.028, long, 0.028, '#c3ccd6', { far: true, tilt: along === 'x' ? [2, t] : [0, -t] });
      if (a > c) break;
    }
  };
  for (let x = 14.9; x < 25; x += 0.42) loop(x, 0, 'x');
  for (let z = 3.0; z < 8.8; z += 0.42) loop(28, z, 'z');
  // An island in the sea
  box(14, -0.62, 10, 78, 0.2, 78, '#3fa7cf', far);
  cyl(14, -0.5, 10, 21, 0.3, '#ecd49a', { far: true, r2: 20, sides: 18 });
  const r = dice(8);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + r() * 0.12;
    const s = 0.7 + r() * 1.3;
    ball(14 + Math.cos(a) * (18.5 + r() * 2), -0.2, 10 + Math.sin(a) * (15 + r() * 3), s, i % 2 ? '#8e97a3' : '#a7afb9', { far: true, squash: 0.75, sides: 7 });
  }
  for (let i = 0; i < 30; i++) {
    const a = r() * Math.PI * 2;
    const d = 24 + r() * 9;
    box(14 + Math.cos(a) * d, -0.42, 10 + Math.sin(a) * d, 1.6 + r() * 2, 0.02, 0.16, '#bfe8f5', far);
  }
  // Palm trees, a lighthouse, a boat and two fins
  [[31.5, 3], [30.6, 15.5], [-3, 5], [4, -4.5], [21, -4.4]].forEach(([x, z], i) => {
    const h = 5.2 + (i % 3) * 0.7;
    cyl(x, -0.3, z, 0.24, h, '#a8703e', { far: true, r2: 0.15, sides: 8 });
    for (let k = 0; k < 7; k++) {
      const a = k * 0.9 + i;
      ball(x + Math.cos(a) * 0.95, h - 0.45, z + Math.sin(a) * 0.95, 0.62, k % 2 ? '#3f9a5f' : '#57b86f', { far: true, squash: 0.3, sides: 8 });
    }
    ball(x, h - 0.2, z, 0.5, '#57b86f', { far: true, squash: 0.5, sides: 8 });
  });
  const [lx, lz] = [35, -8];
  [0, 1, 2, 3, 4].forEach((i) => cyl(lx, i * 2.2 - 0.5, lz, 1.7 - i * 0.2, 2.2, i % 2 ? '#ffffff' : RED, { far: true, r2: 1.5 - i * 0.2, sides: 14 }));
  cyl(lx, 10.5, lz, 0.6, 1.0, { tex: 'plain', color: '#fff2a8', glow: true }, { far: true, sides: 12 });
  cyl(lx, 11.5, lz, 0.95, 0.9, RED, { far: true, r2: 0.05, sides: 12 });
  box(-9, -0.5, -10, 3.4, 0.8, 1.3, '#ffffff', far);
  cyl(-9, 0.3, -10, 0.07, 4.4, '#8a5a33', { far: true, sides: 6 });
  roof(-8.2, 0.7, -10, 1.5, 3.6, 0.06, 'z', ORANGE, far);
  roof(-9.9, 0.7, -10, 1.5, 2.8, 0.06, 'z', '#ffffff', far);
  [[6, -11], [33, 22]].forEach(([x, z]) => roof(x, -0.45, z, 1.1, 1.0, 0.12, 'z', '#5d6f86', far));
  [[-12, 11, 20, 1.2], [6, 14, -22, 1.6], [30, 12, -20, 1.3], [44, 13, 14, 1.5]].forEach(([x, y, z, s]) => [[0, 0, 1.5], [1.5, -0.2, 1.1], [-1.5, -0.3, 1.0]].forEach(([dx, dy, q]) => ball(x + dx * s, y + dy, z, q * s, '#ffffff', { far: true, squash: 0.55, sides: 10 })));
}

// ---------------------------------------------------------------- patterns

// The bars of a cell, on top of a picture
const barred = (g, c = '#5d6878') => {
  for (let x = 20; x < N; x += 43) fill(g, c, x, 0, 13, N);
  fill(g, c, 0, 122, N, 13);
};
// Lines of make-believe writing
const lines = (g, c, x, y, w, n, gap = 22) => {
  for (let i = 0; i < n; i++) fill(g, c, x, y + i * gap, w * [1, 0.8, 0.92, 0.65][i % 4], 8);
};
const star = (g, c, x, y, r, points = 5) =>
  poly(g, c, Array.from({ length: points * 2 }, (_, i) => [x + Math.sin((i * Math.PI) / points) * (i % 2 ? r * 0.45 : r), y - Math.cos((i * Math.PI) / points) * (i % 2 ? r * 0.45 : r)]));
const plate = (back, ink, text, extra) => (g) => {
  fill(g, ink);
  fill(g, back, 9, 14, N - 18, N - 28);
  extra?.(g);
  word(g, text, ink, 34, 92, N - 68, 92);
  [[26, 34], [230, 34], [26, 222], [230, 222]].forEach(([x, y]) => disc(g, ink, x, y, 7));
};
const PLATES = [['#ffffff', '#2b3a5e', 'BUD 1'], ['#ffc93c', '#2b2b2f', 'RUN 4'], ['#7fc4e4', '#8c2f39', 'HIDE'], ['#f7a6b7', '#5b3f8c', 'OOPS'], ['#9fd8a8', '#1f5c43', 'SPUD'], ['#ffffff', '#d8402f', 'ESC 8']];
const smallPlate = (g, k, x, y, w, h) => {
  const [back, ink, text] = PLATES[k % PLATES.length];
  fill(g, ink, x, y, w, h);
  fill(g, back, x + 3, y + 3, w - 6, h - 6);
  word(g, text, ink, x + w * 0.14, y + h * 0.28, w * 0.72, h * 0.46);
};
const suit = (g, x, y, w, h, n) => {
  for (let i = 0; i < n; i++) fill(g, i % 2 ? '#2b2b2f' : '#ffffff', x, y + (h * i) / n, w, h / n + 0.5);
};
const mugshot = (c, no) => (g) => {
  fill(g, '#f3ead7');
  for (let y = 24; y < 200; y += 32) fill(g, '#c9bda3', 0, y, N, 5);
  bud(g, 128, 128, 1.15, c, '#2b2622');
  poly(g, '#ffffff', [[58, 256], [74, 196], [182, 196], [198, 256]]);
  [204, 228].forEach((y) => fill(g, '#2b2b2f', 66, y, 124, 12));
  fill(g, '#2b2b2f', 78, 206, 100, 42);
  word(g, no, '#ffffff', 90, 214, 76, 26);
};
const camera = (draw) => (g) => {
  fill(g, '#123a3f');
  draw(g);
  for (let y = 0; y < N; y += 16) fill(g, 'rgba(0,0,0,0.14)', 0, y, N, 6);
  disc(g, '#ff5a45', 228, 28, 10);
};
const shelfOf = (seed) => (g) => {
  fill(g, '#2b3038');
  const r = dice(seed);
  for (let k = 0; k < 5; k++) smallPlate(g, Math.floor(r() * 6) + k, 8 + k * 50, 122 - Math.floor(r() * 3) * 16, 44, 64);
  fill(g, '#8794a6', 0, 192, N, 14);
  for (let k = 0; k < 5; k++) fill(g, PLATES[(k * 2 + seed) % 6][0], 10 + k * 50, 212, 40, 40);
};

addPatterns({
  // Walls that are painted from the floor up, once from the floor to the ceiling
  cellwall: [H, (g) => {
    const r = dice(3);
    fill(g, '#7fa3a6');
    for (let row = 0; row < 8; row++)
      for (let k = 0; k < 4; k++) {
        const c = row > 4 ? ['#4f8f94', '#5a9ba0', '#4a868b'][Math.floor(r() * 3)] : ['#d5e6df', '#c8ddd6', '#deece6'][Math.floor(r() * 3)];
        [0, -N].forEach((dx) => fill(g, c, dx + k * 64 + (row % 2) * 32 + 1.5, row * 32 + 1.5, 61, 29));
      }
    fill(g, YELLOW, 0, 152, N, 12);
  }],
  yardwall: [H, (g) => {
    const r = dice(9);
    fill(g, '#8c3f2c');
    for (let row = 0; row < 16; row++)
      for (let k = 0; k < 4; k++) {
        const c = ['#c4603f', '#b85538', '#cc6b49'][Math.floor(r() * 3)];
        [0, -N].forEach((dx) => fill(g, c, dx + k * 64 + (row % 2) * 32 + 1, row * 16 + 1, 62, 14));
      }
    fill(g, '#f3e6cc', 0, 150, N, 42);
    fill(g, BLUE, 0, 192, N, 64);
  }],
  heightchart: [H, (g) => {
    fill(g, '#f3ead7');
    for (let k = 0; k < 16; k++) fill(g, k % 2 ? '#2b2b2f' : '#9d9484', 0, k * 16 + (k % 2 ? 13 : 14), N, k % 2 ? 6 : 3);
    for (let k = 1; k < 8; k++) [30, 158].forEach((x) => (fill(g, '#f3ead7', x - 6, 256 - k * 32 - 14, 34, 22), word(g, String(k), RED, x, 256 - k * 32 - 13, 20, 24)));
  }],
  yardbricks: [1.3, bricks('#7d3827', ['#b5533c', '#a94b35', '#c05f45'], 4, 3)],
  dirtwall: [1.8, (g) => {
    const r = dice(21);
    fill(g, '#8a5a36');
    for (let i = 0; i < 14; i++) {
      const [x, y, w, h, c] = [r() * N, r() * N, 26 + r() * 34, 14 + r() * 16, ['#7a4d2d', '#9a6a42', '#6f4526'][i % 3]];
      wrap(g, () => disc(g, c, x, y, w, h));
    }
    [[40, 60, 18], [190, 40, 13], [120, 130, 20], [220, 180, 16], [60, 210, 14]].forEach(([x, y, q]) => wrap(g, () => (disc(g, '#6b5a4a', x + 3, y + 4, q * 1.3, q), disc(g, '#c3b8a5', x, y, q * 1.3, q))));
    // A bone
    wrap(g, () => (fill(g, CREAM, 146, 208, 44, 10), [[146, 206], [146, 220], [190, 206], [190, 220]].forEach(([x, y]) => disc(g, CREAM, x, y, 8))));
  }],
  dirtfloor: [2, (g) => {
    const r = dice(5);
    fill(g, '#a0703f');
    for (let i = 0; i < 22; i++) {
      const [x, y, q] = [r() * N, r() * N, 5 + r() * 15];
      wrap(g, () => disc(g, ['#93653a', '#b07f4b', '#87592f'][i % 3], x, y, q * 1.5, q));
    }
  }],
  badges: [1.1, (g) => {
    fill(g, '#2b3a5e');
    [[64, 64], [192, 192]].forEach(([x, y]) => (star(g, YELLOW, x, y, 46, 6), disc(g, '#2b3a5e', x, y, 13)));
    [[192, 64], [64, 192]].forEach(([x, y]) => disc(g, '#465a8a', x, y, 16));
  }],
  concrete: [2.4, (g) => {
    fill(g, '#b9c0c4');
    [[0, 0, '#c3cacd'], [128, 128, '#c3cacd']].forEach(([x, y, c]) => fill(g, c, x, y, 128, 128));
    [[40, 90, 20], [170, 40, 26], [210, 200, 18], [90, 190, 28]].forEach(([x, y, q]) => disc(g, '#adb5ba', x, y, q, q * 0.6));
    [0, 128].forEach((v) => (fill(g, '#98a1a7', v, 0, 3, N), fill(g, '#98a1a7', 0, v, N, 3)));
    poly(g, '#8b949a', [[150, 140], [170, 172], [164, 200], [186, 226], [180, 228], [157, 201], [164, 174], [147, 143]]);
  }],
  checkbw: [1, checks('#f3efe6', '#3b4252')],
  orangechecks: [1.1, checks('#fff1d8', '#f2a65a')],
  creamchecks: [1, checks('#fff6e6', '#f3b7a6')],
  asphalt: [2.4, (g) => {
    const r = dice(14);
    fill(g, '#5b6470');
    for (let i = 0; i < 26; i++) {
      const [x, y] = [r() * N, r() * N];
      wrap(g, () => disc(g, i % 2 ? '#67717e' : '#515a65', x, y, 5 + (i % 5) * 3, 4 + (i % 3) * 2));
    }
  }],
  cutlery: [1.3, (g) => {
    fill(g, '#ffd873');
    const fork = (x, y) => (fill(g, '#ffffff', x - 5, y, 10, 74), fill(g, '#ffffff', x - 19, y - 8, 38, 15), [-16, -4, 8].forEach((dx) => fill(g, '#ffffff', x + dx, y - 40, 8, 38)));
    const spoon = (x, y) => (fill(g, '#ffffff', x - 5, y, 10, 74), disc(g, '#ffffff', x, y - 16, 19, 27), disc(g, '#ffe9ae', x, y - 16, 11, 18));
    fork(64, 58);
    spoon(192, 186);
    disc(g, '#e4573d', 192, 62, 40);
    disc(g, '#fff6e0', 192, 62, 25);
    disc(g, '#3f8fa8', 64, 190, 40);
    disc(g, '#fff6e0', 64, 190, 25);
  }],
  diamondtiles: [0.9, (g) => {
    fill(g, '#f4fafc');
    [[0, 0], [128, 128]].forEach(([x, y]) => fill(g, '#cfe8ef', x, y, 128, 128));
    [[128, 128], [0, 0], [0, 256], [256, 0], [256, 256]].forEach(([x, y]) => poly(g, '#3f8fa8', [[x - 44, y], [x, y - 44], [x + 44, y], [x, y + 44]]));
    [0, 128].forEach((v) => (fill(g, '#a9cbd4', v - 1, 0, 3, N), fill(g, '#a9cbd4', 0, v - 1, N, 3)));
  }],
  bubbles: [1.5, (g) => {
    fill(g, '#58bdc9');
    [[56, 60, 40], [180, 44, 26], [120, 140, 32], [214, 160, 44], [40, 190, 28], [130, 226, 22], [244, 88, 14], [90, 108, 12], [168, 108, 12]].forEach(([x, y, q]) => wrap(g, () => (disc(g, '#8fd8df', x, y, q), disc(g, '#58bdc9', x, y, q * 0.78), disc(g, '#ffffff', x - q * 0.38, y - q * 0.38, q * 0.2))));
  }],
  platewall: [2.2, (g) => {
    fill(g, '#e9dcc2');
    [[8, 14, 0], [94, 14, 1], [180, 14, 4], [-35, 78, 2], [51, 78, 5], [137, 78, 3], [223, 78, 2], [8, 142, 3], [94, 142, 0], [180, 142, 1], [-35, 206, 4], [51, 206, 2], [137, 206, 5], [223, 206, 4]].forEach(([x, y, k]) => smallPlate(g, k, x, y, 78, 40));
  }],
  hearts: [0.9, (g) => {
    const heart = (c, x, y, s) => (disc(g, c, x - 17 * s, y, 20 * s), disc(g, c, x + 17 * s, y, 20 * s), poly(g, c, [[x - 36 * s, y + 7 * s], [x + 36 * s, y + 7 * s], [x, y + 50 * s]]));
    fill(g, '#ffd9d2');
    fill(g, '#ffc6bd', 0, 0, 128, N);
    heart('#e4573d', 64, 52, 1);
    heart('#ffffff', 192, 176, 1);
  }],
  keys: [1.1, (g) => {
    fill(g, '#1f5c43');
    const key = (x, y) => (disc(g, '#e0b13c', x, y, 25), disc(g, '#1f5c43', x, y, 12), fill(g, '#e0b13c', x - 5, y + 20, 10, 62), fill(g, '#e0b13c', x, y + 58, 22, 9), fill(g, '#e0b13c', x, y + 73, 17, 9));
    key(64, 36);
    key(192, 164);
    [[192, 64], [64, 192]].forEach(([x, y]) => poly(g, '#2d7a5a', [[x - 22, y], [x, y - 30], [x + 22, y], [x, y + 30]]));
  }],

  // On things
  suit: [0, (g) => suit(g, 0, 0, N, N, 8)],
  basketball: [0, (g) => {
    fill(g, '#ee7d2b');
    [0, 124].forEach((v) => fill(g, '#33261c', v, 0, 8, N));
    fill(g, '#33261c', 0, 124, N, 8);
    [64, 192].forEach((x) => (disc(g, '#33261c', x, 128, 44, 92), disc(g, '#ee7d2b', x, 128, 36, 84), fill(g, '#33261c', x - 44, 124, 88, 8)));
  }],
  ...Object.fromEntries([['donutpink', '#ff8fb0'], ['donutchoc', '#6b3f28']].map(([name, icing]) => [name, [0, (g) => {
    fill(g, '#e0a45c');
    disc(g, icing, 128, 128, 112);
    [[60, 70], [180, 56], [208, 140], [170, 205], [90, 210], [40, 150], [120, 40], [215, 95], [70, 185]].forEach(([x, y], i) => disc(g, ['#ffffff', '#ffd23f', '#7bc8a4', '#6aa6e8'][i % 4], x, y, 11, 5, i));
    disc(g, '#e0a45c', 128, 128, 44);
    disc(g, '#5a3a24', 128, 128, 33);
  }]])),
  detergent: [0, (g) => {
    fill(g, '#3f8fd2');
    star(g, '#ffffff', 128, 120, 108, 12);
    disc(g, YELLOW, 128, 120, 62);
    word(g, 'SUDS', '#d8402f', 82, 98, 92, 44);
    fill(g, '#ffffff', 0, 218, N, 38);
  }],
  plate1: [0, plate(...PLATES[0], (g) => fill(g, RED, 9, 14, N - 18, 40))],
  plate2: [0, plate(...PLATES[1], (g) => star(g, '#f07f2d', 128, 128, 98, 8))],
  plate3: [0, plate(...PLATES[2], (g) => (disc(g, '#ffd23f', 200, 66, 30), poly(g, '#5fae6a', [[9, 242], [90, 170], [160, 220], [247, 160], [247, 242]])))],
  plateshelf: [0, shelfOf(3)],
  plateshelf2: [0, shelfOf(8)],
  stopsign: [0, (g) => {
    fill(g, '#ffffff');
    disc(g, RED, 128, 128, 114);
    word(g, 'STOP', '#ffffff', 40, 94, 176, 68);
  }],
  hazard: [0, slanted([[64, YELLOW], [64, INK], [64, YELLOW], [64, INK]])],
  washer: [0, (g) => {
    fill(g, '#eef3f7');
    fill(g, '#c7d3dd', 0, 0, N, 50);
    [[34, RED], [66, YELLOW]].forEach(([x, c]) => disc(g, c, x, 25, 11));
    fill(g, '#33363f', 130, 12, 104, 26);
    disc(g, '#9fb0be', 128, 152, 92);
    disc(g, '#5fb8d6', 128, 152, 72);
    disc(g, ORANGE, 104, 178, 34, 22, 0.6);
    disc(g, '#ffffff', 156, 172, 30, 20, -0.5);
    disc(g, '#2b2b2f', 156, 172, 22, 6, -0.5);
    disc(g, '#d6f1fa', 96, 116, 18, 11, -0.6);
  }],
  locker: [0, (g) => {
    fill(g, '#5f93b0');
    fill(g, '#3f6d86', 0, 0, 7, N);
    fill(g, '#3f6d86', 249, 0, 7, N);
    for (let y = 26; y < 66; y += 14) fill(g, '#3f6d86', 74, y, 108, 6);
    fill(g, '#dfe7ec', 196, 118, 16, 36);
    fill(g, '#f2e6c4', 88, 82, 80, 24);
  }],
  boxes: [0, (g) => {
    fill(g, '#5a3a24');
    [[6, 96, 74, 160, '#d3a06a'], [88, 60, 80, 196, '#c08a55'], [176, 120, 74, 136, '#dcae7a']].forEach(([x, y, w, h, c]) => (fill(g, c, x, y, w, h), fill(g, '#fff3d9', x + w * 0.2, y + 28, w * 0.6, 32), fill(g, '#8a5a33', x + w * 0.28, y + 38, w * 0.44, 7)));
  }],
  ovenlight: [0, (g) => (fill(g, '#ffb347'), disc(g, '#ffd98a', 128, 128, 90, 60), disc(g, '#a9622f', 128, 170, 70, 26), disc(g, '#c98045', 128, 152, 62, 30))],

  // On the walls
  tally: [0, (g) => {
    fill(g, '#e9e2d2');
    [[22, 24], [142, 24], [22, 142], [142, 142]].forEach(([x, y], k) => {
      for (let i = 0; i < (k === 3 ? 2 : 4); i++) fill(g, '#4a4640', x + i * 22, y, 8, 88);
      if (k < 3) poly(g, '#4a4640', [[x - 8, y + 74], [x + 82, y + 6], [x + 82, y + 15], [x - 8, y + 83]]);
    });
  }],
  budposter: [0, (g) => {
    fill(g, '#ffd23f');
    for (let k = 0; k < 12; k++) poly(g, '#ffb02e', [[128, 128], [128 + Math.cos(k * 0.524) * 200, 128 + Math.sin(k * 0.524) * 200], [128 + Math.cos(k * 0.524 + 0.262) * 200, 128 + Math.sin(k * 0.524 + 0.262) * 200]]);
    bud(g, 128, 146, 1.2, '#7bc8a4', '#2b2622');
  }],
  escapeplan: [0, (g) => {
    fill(g, '#f3e2b8');
    fill(g, '#c9603f', 22, 22, 90, 76);
    fill(g, '#f3e2b8', 32, 32, 70, 56);
    for (let i = 0; i < 9; i++) disc(g, '#2b2b2f', 70 + i * 15, 110 + Math.sin(i * 0.8) * 22 + i * 7, 6);
    poly(g, RED, [[180, 186], [194, 172], [246, 224], [232, 238]]);
    poly(g, RED, [[232, 172], [246, 186], [194, 238], [180, 224]]);
    fill(g, '#3f8fa8', 150, 22, 84, 12);
    fill(g, '#3f8fa8', 150, 44, 60, 12);
  }],
  beachposter: [0, (g) => {
    fill(g, '#7fd0ee');
    disc(g, YELLOW, 196, 54, 34);
    fill(g, '#2f8fc0', 0, 130, N, 60);
    fill(g, '#f3dca0', 0, 180, N, 76);
    poly(g, '#8a5a33', [[84, 200], [98, 200], [90, 90], [82, 90]]);
    [[60, 84], [112, 80], [74, 66], [100, 62]].forEach(([x, y]) => disc(g, '#3f9a5f', x, y, 32, 13, (x - 86) * 0.02));
    word(g, 'WISH', '#ffffff', 124, 206, 116, 34);
  }],
  rules: [0, (g) => {
    fill(g, '#ffffff');
    fill(g, RED, 0, 0, N, 60);
    word(g, 'RULES', '#ffffff', 58, 14, 140, 32);
    [80, 122, 164, 206].forEach((y, i) => (disc(g, [ORANGE, GREEN, BLUE, YELLOW][i], 34, y + 14, 13), fill(g, '#4a4f5a', 62, y + 8, [170, 140, 158, 110][i], 12)));
  }],
  wanted: [0, (g) => {
    fill(g, '#f3dfae');
    word(g, 'WANTED', '#5a3a24', 24, 16, 208, 42);
    fill(g, '#5a3a24', 48, 70, 160, 130);
    fill(g, '#fff3d9', 56, 78, 144, 114);
    bud(g, 128, 146, 0.85, '#ff8f6b', '#2b2622');
    word(g, '100', '#5a3a24', 84, 212, 88, 32);
  }],
  fossil: [0, (g) => {
    fill(g, '#8a5a36');
    disc(g, '#b98f63', 128, 128, 104);
    [92, 66, 42, 20].forEach((q, i) => disc(g, i % 2 ? '#b98f63' : '#e9d3a8', 128 + i * 5, 128 - i * 4, q));
  }],
  camera1: [0, camera((g) => (fill(g, '#2f7f7f', 0, 150, N, 106), barred(g, '#8fe0d0'), bud(g, 128, 176, 0.8, '#8fe0d0', '#123a3f')))],
  camera2: [0, camera((g) => (poly(g, '#2f7f7f', [[0, 256], [90, 120], [166, 120], [256, 256]]), fill(g, '#8fe0d0', 90, 40, 76, 80), fill(g, '#123a3f', 104, 54, 48, 66)))],
  camera3: [0, camera((g) => (fill(g, '#2f7f7f', 0, 180, N, 76), disc(g, '#8fe0d0', 74, 170, 30), fill(g, '#8fe0d0', 150, 60, 10, 140), fill(g, '#8fe0d0', 122, 60, 66, 42)))],
  keyrack: [0, (g) => {
    fill(g, '#c08a55');
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 4; i++) {
        const [x, y] = [34 + i * 63, 30 + j * 122];
        const c = [YELLOW, '#dfe7ec', '#f07f2d', '#dfe7ec'][(i + j) % 4];
        disc(g, '#5a3a24', x, y, 7);
        disc(g, c, x, y + 26, 17);
        disc(g, '#c08a55', x, y + 26, 8);
        fill(g, c, x - 4, y + 40, 8, 46);
        fill(g, c, x, y + 66, 15, 7);
        fill(g, c, x, y + 78, 12, 7);
      }
  }],
  backboard: [0, (g) => {
    fill(g, '#ffffff');
    [[0, 0, N, 14], [0, 242, N, 14], [0, 0, 10, N], [246, 0, 10, N]].forEach((v) => fill(g, RED, ...v));
    [[84, 96, 88, 12], [84, 208, 88, 12], [84, 96, 9, 124], [163, 96, 9, 124]].forEach((v) => fill(g, RED, ...v));
  }],
  mural: [0, (g) => {
    fill(g, '#8fd3f0');
    ['#d8402f', '#f07f2d', '#ffc93c', '#3d9d6a', '#3f6fae', '#8fd3f0'].forEach((c, i) => disc(g, c, 128, 200, 112 - i * 15));
    disc(g, '#ffe066', 214, 42, 26);
    cloud(g, 52, 54, 1.1);
    fill(g, '#5fae6a', 0, 196, N, 60);
    disc(g, '#7cc46f', 50, 214, 80, 34);
    disc(g, '#7cc46f', 214, 220, 70, 30);
    bud(g, 128, 190, 0.55, '#ff8f6b', '#2b2622');
  }],
  freedom: [0, (g) => {
    fill(g, '#ff9a5c');
    disc(g, '#ffd98a', 128, 150, 84);
    disc(g, '#fff3c9', 128, 150, 56);
    fill(g, '#2f8fc0', 0, 150, N, 106);
    [168, 194, 222].forEach((y, i) => fill(g, '#7fd0ee', 40 + i * 30, y, 110 - i * 14, 9));
    [[60, 60], [186, 44], [214, 92]].forEach(([x, y]) => poly(g, '#ffffff', [[x - 26, y - 8], [x, y + 8], [x + 26, y - 8], [x, y + 18]]));
    poly(g, '#ffffff', [[150, 196], [196, 196], [186, 216], [160, 216]]);
    poly(g, RED, [[172, 190], [172, 140], [200, 190]]);
  }],
  barwindow: [0, (g) => {
    fill(g, '#8fd3f0');
    cloud(g, 90, 90, 1.5);
    cloud(g, 200, 180, 1.2);
    barred(g);
  }],
  menu: [0, (g) => {
    fill(g, '#2f4a42');
    word(g, 'MENU', '#ffffff', 74, 18, 108, 42);
    [[YELLOW, 86], ['#7fd0a0', 128], ['#ff9a8a', 170], [YELLOW, 212]].forEach(([c, y]) => (disc(g, c, 40, y + 8, 13), fill(g, '#e9f3ee', 68, y, 120, 12), fill(g, '#e9f3ee', 206, y, 26, 12)));
  }],
  soupcan: [0, (g) => {
    fill(g, '#7fc4e4');
    fill(g, '#d8402f', 60, 40, 136, 90);
    fill(g, '#ffffff', 60, 126, 136, 90);
    disc(g, '#dfe7ec', 128, 40, 68, 17);
    disc(g, '#ffffff', 128, 216, 68, 17);
    disc(g, YELLOW, 128, 128, 30);
    word(g, 'SOUP', '#ffffff', 82, 72, 92, 30);
  }],
  pans: [0, (g) => {
    fill(g, '#f2a65a');
    fill(g, '#8a5a33', 0, 20, N, 14);
    [[52, 124, 42, '#3b4252'], [140, 112, 34, '#d8402f'], [216, 104, 28, '#8794a6']].forEach(([x, y, q, c]) => (fill(g, c, x - 6, 26, 12, y - 40), disc(g, c, x, y, q), disc(g, 'rgba(255,255,255,0.28)', x, y, q * 0.68)));
    fill(g, '#fff3d9', 0, 196, N, 60);
    for (let k = 0; k < 6; k++) disc(g, k % 2 ? RED : YELLOW, 22 + k * 43, 226, 13);
  }],
  mugshot1: [0, mugshot('#7bc8a4', '014')],
  mugshot2: [0, mugshot('#ff9a8a', '207')],
  mugshot3: [0, mugshot('#9a86cf', '365')],
  maingate: [0, (g) => {
    fill(g, '#5d6878');
    [[8, 8], [132, 8]].forEach(([x, y]) => (fill(g, '#8794a6', x, y, 116, 240), fill(g, '#6b7789', x + 14, y + 100, 88, 122), fill(g, '#9fd0ea', x + 22, y + 20, 72, 56), [38, 58, 78].forEach((dx) => fill(g, '#5d6878', x + dx - 4, y + 20, 7, 56))));
    [104, 144].forEach((x) => disc(g, YELLOW, x + 4, 134, 9));
    for (let y = 20; y < 250; y += 42) [16, 116, 140, 240].forEach((x) => disc(g, '#4a5464', x, y, 4));
  }],
  stopposter: [0, (g) => {
    fill(g, YELLOW);
    disc(g, RED, 128, 104, 82);
    fill(g, '#ffffff', 68, 86, 120, 36);
    lines(g, '#2b2b2f', 50, 204, 156, 2);
  }],
  snackmachine: [0, (g) => {
    fill(g, BLUE);
    fill(g, '#1f2a44', 18, 40, 160, 150);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) fill(g, [RED, YELLOW, '#7bc8a4', '#ff9fb8', '#ffffff'][(i * 2 + j) % 5], 28 + i * 37, 50 + j * 48, 28, 32);
    fill(g, '#dfe7ec', 194, 60, 44, 70);
    [70, 90, 110].forEach((y) => fill(g, '#33363f', 202, y, 28, 9));
    fill(g, '#1f2a44', 40, 206, 116, 34);
    word(g, 'SNACKS', '#ffffff', 40, 10, 116, 22);
  }],
  wardenpicture: [0, (g) => {
    // The warden is a bulldog
    fill(g, '#7a2f3a');
    disc(g, '#8f3b47', 128, 120, 104);
    poly(g, '#2b3a5e', [[40, 256], [70, 190], [186, 190], [216, 256]]);
    [[62, 84], [194, 84]].forEach(([x, y]) => disc(g, '#a8703e', x, y, 24, 34, (x - 128) * 0.006));
    disc(g, '#d9a066', 128, 120, 70, 66);
    [[96, 150], [160, 150]].forEach(([x, y]) => disc(g, '#f0cfa0', x, y, 38, 34));
    disc(g, '#2b2b2f', 128, 128, 18, 13);
    [[100, 100], [156, 100]].forEach(([x, y]) => (disc(g, '#ffffff', x, y, 13), disc(g, '#2b2b2f', x, y + 3, 7)));
    [[104, 176], [152, 176]].forEach(([x, y]) => poly(g, '#ffffff', [[x - 8, y], [x + 8, y], [x, y - 20]]));
    fill(g, '#2b3a5e', 66, 40, 124, 26);
    fill(g, '#1f2a44', 54, 62, 148, 12);
    star(g, YELLOW, 128, 52, 12);
    star(g, YELLOW, 88, 226, 16);
  }],
  // The outside of the building, upstairs
  cellfront: [0, (g) => {
    bricks('#7d3827', ['#b5533c', '#a94b35', '#c05f45'], 6, 3)(g);
    fill(g, '#f3e6cc', 62, 62, 132, 132);
    fill(g, '#2b3a5e', 74, 74, 108, 108);
    [90, 122, 154].forEach((x) => fill(g, '#aab6c4', x, 74, 12, 108));
  }],
  prisonsign: [0, (g) => {
    fill(g, YELLOW);
    fill(g, '#2b3a5e', 6, 14, N - 12, N - 28);
    word(g, 'BUDCATRAZ', '#ffffff', 20, 66, N - 40, 124);
  }],
});
