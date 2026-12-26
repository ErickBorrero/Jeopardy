// The big house: eight rooms around one long hallway, each with its own wallpaper and floor so
// there's always something bold to paint yourself like. Floor plan (26 x 18 meters):
//
//   kitchen | study | bath | bedroom
//   ------------ hallway ------------
//   living room | dining  | playroom
import { WALL, builder } from './map.js';
import * as T from './things.js';

const H = 2.8;
const paper = (tex, color = '#ffffff') => ({ tex, color, world: true });
const WOOD = { tex: 'wood', color: '#b9814f' };
const DARK = { tex: 'wood', color: '#7b4a2d' };
const PALE = { tex: 'wood', color: '#e2c08f' };

const ROOMS = [
  { id: 'kitchen', name: 'Kitchen', x0: 0, x1: 8, z0: 0, z1: 7, wall: paper('gingham'), floor: paper('checker') },
  { id: 'study', name: 'Study', x0: 8, x1: 14, z0: 0, z1: 7, wall: paper('stripes', '#ffffff'), floor: paper('boards', '#8a5a37') },
  { id: 'bath', name: 'Bathroom', x0: 14, x1: 18.5, z0: 0, z1: 7, wall: paper('tiles'), floor: paper('smalltiles') },
  { id: 'bedroom', name: 'Bedroom', x0: 18.5, x1: 26, z0: 0, z1: 7, wall: paper('dots'), floor: paper('boards', '#d9b184') },
  { id: 'hall', name: 'Hallway', x0: 0, x1: 26, z0: 7, z1: 10, wall: paper('wide'), floor: paper('boards', '#a8713f') },
  { id: 'living', name: 'Living room', x0: 0, x1: 10, z0: 10, z1: 18, wall: paper('leaves'), floor: paper('boards', '#c08a55') },
  { id: 'dining', name: 'Dining room', x0: 10, x1: 17, z0: 10, z1: 18, wall: paper('brick'), floor: paper('zigzag') },
  { id: 'playroom', name: 'Playroom', x0: 17, x1: 26, z0: 10, z1: 18, wall: paper('hills'), floor: paper('foam') },
];

// Everything loose in the house: what Prop Hunt puts somewhere else every round, and what its hiders can turn into.
//   name   what the players see
//   make   how it's drawn (things.js)
//   group  what it can take the place of: the first word of its id, unless it says so
//   more   how many extra ones to put anywhere in the house, besides the usual places further down: [least, most]
//   at     where those go: 'wall' (its back against one), 'open' (on the floor, away from everything), or 'top' (up on
//          a table or a cupboard too)
//   stays  there's only one, and it never moves. You can still turn into it.
export const THINGS = {
  'chair': { name: 'chair', make: T.chair(PALE), more: [1, 3], at: 'wall' },
  'chair-red': { name: 'red chair', make: T.chair('#8c2f39'), more: [1, 2], at: 'wall' },
  'stool': { name: 'stool', make: T.stool('#e4573d'), more: [2, 4], at: 'open' },
  'armchair': { name: 'armchair', make: T.armchair('#8c2f39', '#7a2731'), more: [0, 1], at: 'wall' },
  'armchair-orange': { name: 'orange armchair', make: T.sofa(1.3, '#d9694a', '#bd5538', [[0, '#fff6e0']]), more: [0, 1], at: 'wall' },
  'table': { name: 'coffee table', make: T.coffeeTable(WOOD, '#d9694a'), more: [0, 1], at: 'open' },
  'bench': { name: 'bench', make: T.longBox(1.8, 0.45, 0.45, '#ff8c6b'), more: [0, 1], at: 'wall' },
  'lamp': { name: 'lamp', make: T.lamp('#ffe1a0'), more: [1, 3], at: 'wall' },
  'nightstand': { name: 'nightstand', make: T.nightstand(DARK, '#f7a6b7'), more: [1, 2], at: 'wall' },
  'plant-yellow': { name: 'plant', make: T.plant('#f2b134'), more: [0, 2], at: 'wall' },
  'plant-teal': { name: 'plant', make: T.plant('#2f8f8b'), more: [0, 2], at: 'wall' },
  'plant-blue': { name: 'big plant', make: T.plant('#2f4b7c', 1.25), more: [0, 1], at: 'wall' },
  'crate-oranges': { name: 'crate of oranges', make: T.crate('#e08a35'), more: [0, 2], at: 'wall' },
  'crate-apples': { name: 'crate of apples', make: T.crate('#7fae3b'), more: [0, 2], at: 'wall' },
  'books': { name: 'stack of books', make: T.books, more: [2, 3], at: 'top' },
  'basket': { name: 'basket', make: T.basket, more: [1, 2], at: 'wall' },
  'basket-laundry': { name: 'laundry basket', make: T.laundry, more: [1, 2], at: 'wall' },
  'pillows': { name: 'pile of pillows', make: T.pillows, more: [0, 1], at: 'wall' },
  'pillows-low': { name: 'cushions', make: T.cushions, more: [0, 1], at: 'open' },
  'chest': { name: 'toy chest', make: T.chest('#c99cd6'), more: [0, 1], at: 'wall' },
  'block-red': { name: 'toy block', make: T.block(0.7, 1, '#e4573d'), more: [0, 1], at: 'open' },
  'block-blue': { name: 'toy block', make: T.block(0.7, 2, '#3f8fd2'), more: [0, 1], at: 'open' },
  'block-yellow': { name: 'toy block', make: T.block(0.7, 3, '#f2b134'), more: [0, 1], at: 'open' },
  'block-green': { name: 'toy block', make: T.block(0.7, 4, '#5bb450'), more: [0, 1], at: 'open' },
  'pencil-yellow': { name: 'giant pencil', make: T.pencil('#f2b134'), more: [0, 1], at: 'wall' },
  'pencil-blue': { name: 'giant pencil', make: T.pencil('#3f8fd2'), more: [0, 1], at: 'wall' },
  'drum': { name: 'drum', make: T.drum('#3f8fd2'), more: [0, 1], at: 'open' },
  'ball-beach': { name: 'beach ball', make: T.roundBall(0.36, { tex: 'beach', color: '#ffffff' }), more: [1, 2], at: 'open' },
  'ball-green': { name: 'green ball', make: T.roundBall(0.24, '#5bb450'), more: [1, 2], at: 'top' },
  'duck': { name: 'giant rubber duck', make: T.duck, more: [1, 2], at: 'top' },
  'teddy': { name: 'teddy bear', make: T.teddy('#a86f3d', '#e8c79b'), more: [2, 3], at: 'top' },
  'cone': { name: 'traffic cone', make: T.trafficCone, more: [3, 5], at: 'open' },
  'box': { name: 'cardboard box', make: T.cardboardBox, more: [3, 5], at: 'wall' },
  'trash': { name: 'trash can', make: T.trashCan('#7a8794', '#5d6b7a'), more: [2, 3], at: 'wall' },
  'present-red': { name: 'present', make: T.present('#e4573d', '#ffd23f'), more: [1, 2], at: 'top' },
  'present-blue': { name: 'present', make: T.present('#3f8fd2', '#fff6e0'), more: [1, 2], at: 'top' },
  'suitcase': { name: 'suitcase', make: T.suitcase('#2f8f8b', '#f2b134'), more: [1, 3], at: 'wall' },
  'gumballs': { name: 'gumball machine', make: T.gumballs('#d8402f'), more: [1, 2], at: 'wall' },
  'cake': { name: 'birthday cake', make: T.cake, more: [1, 2], at: 'top' },
  'toilet': { name: 'toilet', make: T.toilet, stays: true },
  'fridge': { name: 'fridge', make: T.fridge('#e4573d', '#8d2f1f'), stays: true },
};

export default function house() {
  const m = builder();
  const { box, cyl, ball, facing, put, wall } = m;
  const R = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
  const out = '#d8cdb8';

  // Floors
  ROOMS.forEach((r) => box((r.x0 + r.x1) / 2, -0.1, (r.z0 + r.z1) / 2, r.x1 - r.x0, 0.1, r.z1 - r.z0, r.floor, { solid: false, skip: [0, 1, 3, 4, 5] }));

  // Outside walls
  ['kitchen', 'study', 'bath', 'bedroom'].forEach((id) => wall('x', 0, R[id].x0, R[id].x1, H, out, R[id].wall));
  ['living', 'dining', 'playroom'].forEach((id) => wall('x', 18, R[id].x0, R[id].x1, H, R[id].wall, out));
  ['kitchen', 'hall', 'living'].forEach((id) => wall('z', 0, R[id].z0, R[id].z1, H, out, R[id].wall));
  ['bedroom', 'hall', 'playroom'].forEach((id) => wall('z', 26, R[id].z0, R[id].z1, H, R[id].wall, out));
  // Between the rooms
  const doors = [];
  const inner = (along, pos, a, b, from, to, gaps) => {
    wall(along, pos, from, to, H, R[a].wall, R[b].wall, gaps);
    gaps.forEach(([s, e]) => doors.push({ x: along === 'x' ? (s + e) / 2 : pos, z: along === 'x' ? pos : (s + e) / 2, rooms: [a, b] }));
  };
  inner('x', 7, 'kitchen', 'hall', 0, 8, [[3.2, 4.8]]);
  inner('x', 7, 'study', 'hall', 8, 14, [[10.4, 11.7]]);
  inner('x', 7, 'bath', 'hall', 14, 18.5, [[15.7, 16.9]]);
  inner('x', 7, 'bedroom', 'hall', 18.5, 26, [[21.4, 22.7]]);
  inner('x', 10, 'hall', 'living', 0, 10, [[3.5, 6.5]]);
  inner('x', 10, 'hall', 'dining', 10, 17, [[12.9, 14.3]]);
  inner('x', 10, 'hall', 'playroom', 17, 26, [[21, 22.4]]);
  inner('z', 8, 'kitchen', 'study', 0, 7, [[4.6, 5.8]]);
  inner('z', 14, 'study', 'bath', 0, 7, []);
  inner('z', 18.5, 'bath', 'bedroom', 0, 7, [[4.4, 5.5]]);
  inner('z', 10, 'living', 'dining', 10, 18, [[12.4, 15.2]]);
  inner('z', 17, 'dining', 'playroom', 10, 18, [[15.6, 16.8]]);

  // ---- things most rooms have
  const inset = WALL / 2;
  const rug = (x, z, w, d, tex, color = '#ffffff', fit = true) => box(x, 0, z, w, 0.025, d, { tex: 'plain', color: '#efe3cc' }, { sides: { 2: { tex, color, fit } }, solid: false });
  // Hung on a wall. dir: which way the picture faces (0 +z, 1 -x, 2 -z, 3 +x); x, z: a spot on the wall's line.
  const hang = (x, z, dir, y, w, h, look, frame = '#6b4a2f', deep = 0.05) => {
    const f = facing(x, z, dir);
    f.box(0, y, inset + deep / 2, w + 0.12, h + 0.12, deep, frame, { solid: false });
    f.box(0, y + 0.06, inset + deep / 2 + 0.012, w, h, deep, look, { solid: false });
  };
  const art = (n) => ({ tex: `art${n}`, fit: true });
  const window = (x, z, dir, w = 1.5, curtain = null) => {
    hang(x, z, dir, 1.0, w, 1.2, { tex: 'sky', fit: true }, '#fbf7ec');
    const f = facing(x, z, dir);
    f.box(0, 1.06, inset + 0.08, 0.05, 1.2, 0.04, '#fbf7ec', { solid: false });
    f.box(0, 1.62, inset + 0.08, w, 0.05, 0.04, '#fbf7ec', { solid: false });
    if (!curtain) return;
    // Narrow enough to show the hands of a hider behind it
    [-1, 1].forEach((s) => f.box(s * (w / 2 + 0.2), 0.12, inset + 0.1, 0.4, 2.3, 0.12, curtain, { solid: false }));
    f.box(0, 2.42, inset + 0.1, w + 1.2, 0.06, 0.06, DARK, { solid: false });
  };
  const plant = (x, z, pot, big = 1) => put('plant', T.plant(pot, big), x, z);
  const lamp = (x, z, shade) => put('lamp', T.lamp(shade), x, z);
  // A bookcase: open shelves with rows of books in between.
  const bookcase = (x, z, dir, w, h, wood) => {
    const f = facing(x, z, dir);
    f.box(0, 0, 0, w, h, 0.36, wood);
    const rows = Math.round(h / 0.42);
    const tall = (h - 0.1) / rows;
    for (let i = 0; i < rows; i++) f.box(0, 0.08 + i * tall, 0.17, w - 0.12, tall - 0.06, 0.05, { tex: i % 2 ? 'books2' : 'books', fit: [Math.max(1, Math.round(w / 1.1)), 1] }, { solid: false });
  };
  const cabinet = (x, z, dir, w, h, d, look, knob, doorsN) => T.cabinet(w, h, d, look, knob, doorsN)(facing(x, z, dir));

  // ---- kitchen: yellow gingham, teal checkerboard floor
  const TEAL = '#2f8f8b';
  cabinet(2.64, 0.42, 0, 5.12, 0.88, 0.62, TEAL, '#ffd873', 8);
  box(2.665, 0.88, 0.42, 5.17, 0.05, 0.7, '#f3ead7');
  hang(4.6, 0, 0, 1.25, 1.1, 0.9, { tex: 'sky', fit: true }, '#fbf7ec');
  const uppers = facing(1.7, 0.27, 0);
  uppers.box(0, 1.6, 0, 2.8, 0.8, 0.36, TEAL);
  [-1.05, -0.35, 0.35, 1.05].forEach((a) => uppers.box(a, 1.65, 0.18, 0.62, 0.7, 0.03, TEAL, { solid: false }));
  // Fridge and stove
  put('fridge', THINGS.fridge.make, 0.5, 2.1, 3);
  box(6.3, 0, 0.45, 0.9, 0.93, 0.7, '#f3f1ea');
  box(6.3, 0.2, 0.81, 0.66, 0.42, 0.03, '#2b2b2f', { solid: false });
  [-0.2, 0.2].forEach((a) => [-0.16, 0.16].forEach((b) => cyl(6.3 + a, 0.93, 0.45 + b, 0.12, 0.015, '#2b2b2f', { solid: false })));
  cyl(6.1, 0.945, 0.3, 0.14, 0.17, '#e4573d', { solid: false });
  // Island with stools, crates of fruit
  cabinet(4.1, 3.6, 0, 2.2, 0.9, 0.9, '#f2b134', '#7a4a13', 4);
  box(4.1, 0.9, 3.6, 2.35, 0.06, 1.05, PALE);
  [3.4, 4.1, 4.8].forEach((x) => put('stool', THINGS.stool.make, x, 4.55));
  cyl(4.5, 0.96, 3.6, 0.24, 0.1, '#6aa6c9', { r2: 0.3, solid: false });
  [[4.42, 3.52, '#d8402f'], [4.6, 3.6, '#f2b134'], [4.47, 3.72, '#7fae3b']].forEach(([x, z, c]) => ball(x, 1.09, z, 0.085, c, { solid: false }));
  [[0.44, 4.2, '#e08a35'], [0.44, 5.0, '#7fae3b'], [0.44, 4.6, '#d8402f', 0.42]].forEach(([x, z, c, y]) => put('crate', T.crate(c), x, z, 0, y));
  rug(6.6, 3.7, 1.3, 2.4, 'zebra');
  plant(7.4, 6.4, '#f2b134');
  hang(8, 2.3, 1, 1.15, 1.2, 0.85, art(1));
  hang(0, 6.1, 3, 1.1, 0.8, 1.0, art(4));

  // ---- study: green stripes, walls of books
  bookcase(9.4, 0.3, 0, 2.2, 2.3, DARK);
  bookcase(11.75, 0.3, 0, 2.2, 2.3, DARK);
  bookcase(13.72, 2.4, 1, 1.9, 1.7, WOOD);
  bookcase(13.72, 4.5, 1, 1.9, 2.3, DARK);
  const desk = facing(10.6, 3.5, 0);
  desk.box(0, 0.7, 0, 1.9, 0.07, 0.9, DARK);
  [-0.72, 0.72].forEach((a) => desk.box(a, 0, 0, 0.42, 0.7, 0.8, DARK));
  desk.box(0, 0.12, -0.36, 1.1, 0.58, 0.05, DARK);
  box(10.3, 0.77, 3.5, 0.5, 0.03, 0.36, '#f6efe0', { solid: false });
  cyl(11.3, 0.77, 3.35, 0.09, 0.03, '#2f6b45', { solid: false });
  cyl(11.3, 0.8, 3.35, 0.02, 0.3, '#c9a227', { solid: false });
  cyl(11.3, 1.05, 3.35, 0.17, 0.13, '#2f6b45', { r2: 0.1, solid: false });
  ball(9.95, 0.98, 3.6, 0.17, { tex: 'globe', color: '#ffffff' }, { solid: false });
  put('chair', THINGS['chair-red'].make, 10.6, 2.6);
  rug(10.8, 3.7, 3.4, 2.6, 'diamonds');
  // Reading corner
  put('armchair', THINGS.armchair.make, 8.54, 6.1, 3);
  lamp(9.35, 6.65, '#ffe1a0');
  put('books', T.books, 13.3, 6.3);
  hang(9.4, 7, 2, 1.2, 1.1, 0.8, art(2), '#c9a227');
  hang(12.8, 7, 2, 1.25, 0.8, 0.95, art(3), '#c9a227');
  hang(8, 1.9, 3, 1.1, 1.1, 1.1, { tex: 'map', fit: true });

  // ---- bathroom: blue tiles
  const tub = facing(14.62, 2.3, 3);
  tub.box(0, 0, -0.43, 2.2, 0.6, 0.22, '#fbfbf7');
  tub.box(0, 0, 0.38, 2.2, 0.6, 0.12, '#fbfbf7');
  [-1.04, 1.04].forEach((a) => tub.box(a, 0, 0, 0.12, 0.6, 0.88, '#fbfbf7'));
  tub.box(0, 0, 0, 2, 0.3, 0.7, '#8fd0de');
  // Shower curtain, pulled half open
  box(15.16, 0.25, 1.75, 0.05, 1.85, 1.15, { tex: 'curtain', fit: [2, 1] });
  box(15.16, 2.1, 2.3, 0.04, 0.04, 2.3, '#c9ced1', { solid: false });
  // Sink cabinet, mirror
  cabinet(16.7, 0.36, 0, 1.5, 0.78, 0.52, '#f6efe0', '#3b8ea5', 2);
  box(16.7, 0.78, 0.36, 1.56, 0.06, 0.58, '#3b8ea5');
  cyl(16.7, 0.84, 0.36, 0.2, 0.08, '#ffffff', { r2: 0.25, solid: false });
  hang(16.7, 0, 0, 1.2, 1.0, 1.0, '#bfe0e6', '#c9a227');
  // Toilet
  put('toilet', T.toilet, 18.0, 1.75, 1);
  // Towels, laundry basket, bath mat
  hang(18.5, 3.3, 1, 0.75, 0.6, 0.95, { tex: 'towel', fit: true }, '#fbfbf7', 0.06);
  put('basket', T.laundry, 14.5, 4.4);
  rug(15.8, 2.6, 0.9, 1.5, 'zebra', '#f0b7c3');
  cabinet(14.4, 5.9, 3, 1.4, 1.75, 0.5, '#3b8ea5', '#f6efe0', 2);
  hang(18.5, 6.2, 1, 1.2, 0.7, 0.7, art(5), '#fbfbf7');
  put('duck', (f) => f.ball(0, 0.12, 0, 0.12, '#ffd23f', { solid: false }), 16.2, 5.6);

  // ---- bedroom: lilac with dots
  const bed = facing(24.6, 2.2, 1);
  bed.box(0, 0, -0.1, 2, 0.32, 2.3, DARK);
  bed.box(0, 0.32, 0, 1.92, 0.26, 2.1, '#fbf7ec', { sides: { 2: { tex: 'quilt', fit: true }, 0: { tex: 'quilt', fit: [1, 0.2] }, 1: { tex: 'quilt', fit: [1, 0.2] }, 4: { tex: 'quilt', fit: [1, 0.2] }, 5: { tex: 'quilt', fit: [1, 0.2] } } });
  bed.box(0, 0, -1.2, 2.1, 1.15, 0.1, DARK);
  [-0.48, 0.48].forEach((a) => bed.box(a, 0.58, -0.8, 0.78, 0.16, 0.5, a < 0 ? '#f7a6b7' : '#fff6e0'));
  [0.75, 3.65].forEach((z) => put('nightstand', THINGS.nightstand.make, 25.62, z, 1));
  cabinet(20.4, 0.42, 0, 2.2, 2.1, 0.66, '#f7a6b7', '#7b4a2d', 4);
  const dresser = facing(25.62, 5.4, 1);
  dresser.box(0, 0, 0, 1.7, 0.95, 0.52, '#8e7cc3');
  [0.1, 0.38, 0.66].forEach((y) => [-0.42, 0.42].forEach((a) => dresser.box(a, y, 0.26, 0.76, 0.24, 0.03, '#a798d6', { solid: false })));
  hang(26, 5.4, 1, 1.2, 1.0, 1.0, '#bfe0e6', '#f7a6b7');
  rug(22.3, 2.6, 2.6, 2.6, 'rings');
  // A tent of pillows and a chest
  put('pillows', T.pillows, 19.1, 2.7);
  put('chest', THINGS.chest.make, 20.2, 6.45, 2);
  window(23.0, 0, 0, 1.4, { tex: 'curtain', color: '#e8c9f2', fit: [2, 1] });
  hang(18.5, 1.6, 3, 1.2, 0.9, 0.9, art(6), '#fbf7ec');
  hang(24.5, 7, 2, 1.1, 1.2, 0.9, art(3), '#fbf7ec');
  plant(19.0, 6.4, '#8e7cc3');

  // ---- hallway: wide coral stripes
  rug(13, 8.5, 20, 1.3, 'runner', '#ffffff', [10, 1]);
  hang(0, 8.5, 3, 0, 1.1, 2.0, '#2f6b8f', '#fbf7ec', 0.06); // front door
  box(WALL / 2 + 0.12, 1.0, 8.9, 0.08, 0.08, 0.08, '#c9a227', { solid: false });
  cabinet(8.6, 9.7, 2, 1.5, 0.8, 0.36, WOOD, '#c9a227', 2);
  cyl(8.6, 0.8, 9.7, 0.11, 0.3, '#2f6b8f', { r2: 0.07, solid: false });
  ball(8.6, 1.25, 9.7, 0.2, '#ff8fa3', { solid: false });
  // Coat rack
  box(1.72, 1.55, 7.12, 1.9, 0.12, 0.05, DARK, { solid: false });
  [['#e4573d', 1.05], ['#2f8f8b', 1.5], ['#f2b134', 1.95], ['#5b4b8a', 2.4]].forEach(([c, x], i) => box(x, 0.62 + (i % 2) * 0.12, 7.2, 0.36, 0.95 - (i % 2) * 0.12, 0.16, c, { solid: false }));
  [0.9, 1.3, 1.7, 2.1].forEach((x, i) => box(x, 0, 7.3, 0.2, 0.12, 0.3, ['#e4573d', '#5b4b8a', '#f2b134', '#333'][i], { solid: false }));
  // Tall clock
  box(12.6, 0, 7.3, 0.55, 2.1, 0.36, DARK);
  cyl(12.6, 1.55, 7.48, 0.001, 0.001, '#fff', { solid: false });
  box(12.6, 1.55, 7.49, 0.4, 0.4, 0.02, { tex: 'clock', fit: true }, { solid: false });
  box(12.6, 0.35, 7.49, 0.3, 0.95, 0.02, '#c9a227', { solid: false });
  [[9.2, 1], [14.7, 5], [19.6, 2], [24.4, 6]].forEach(([x, n]) => hang(x, 7, 0, 1.15, 0.95, 0.95, art(n), '#fbf7ec'));
  [[1.8, 3], [11.4, 4], [15.8, 6], [19.2, 1]].forEach(([x, n]) => hang(x, 10, 2, 1.15, 0.95, 0.95, art(n), '#c9a227'));
  put('bench', THINGS.bench.make, 24.4, 9.65, 2);
  plant(25.4, 7.6, '#fbf7ec', 1.15);
  plant(17.6, 7.55, '#2f8f8b');

  // ---- living room: big leaves, brick fireplace
  const fire = facing(4.7, 17.62, 2);
  fire.box(-0.85, 0, 0, 0.5, 1.25, 0.6, { tex: 'brick', world: true });
  fire.box(0.85, 0, 0, 0.5, 1.25, 0.6, { tex: 'brick', world: true });
  fire.box(0, 0.85, 0, 1.2, 0.4, 0.6, { tex: 'brick', world: true });
  fire.box(0, 0, -0.22, 1.2, 0.85, 0.12, '#2a2523');
  fire.box(0, 1.25, 0, 2.4, 0.1, 0.72, DARK);
  fire.box(0, 1.35, -0.1, 1.5, H - 1.35, 0.4, { tex: 'brick', world: true });
  [[-0.15, 0], [0.15, 0], [0, 0.14]].forEach(([a, y]) => fire.box(a, y, 0, 0.7, 0.14, 0.14, DARK, { solid: false }));
  T.sofa(2.8, '#e5a823', '#cf9318', [[-0.85, '#2f8f8b'], [0.85, { tex: 'dots', fit: [1, 1] }]])(facing(4.7, 13.2, 0));
  T.sofa(1.8, '#2f8f8b', '#26776f', [[0, '#e5a823']])(facing(0.57, 15.6, 3));
  put('armchair', THINGS['armchair-orange'].make, 8.5, 16.6, 2);
  rug(4.7, 15.3, 4, 2.7, 'rings');
  put('table', THINGS.table.make, 4.7, 15.1);
  // TV corner
  cabinet(1.7, 10.45, 0, 2.2, 0.5, 0.5, WOOD, '#333', 3);
  box(1.7, 0.56, 10.4, 1.5, 0.86, 0.08, '#24242a');
  box(1.7, 0.6, 10.45, 1.4, 0.78, 0.04, '#3c4660', { solid: false });
  bookcase(7.8, 10.32, 0, 1.8, 1.7, PALE);
  lamp(9.4, 17.4, '#ffe1a0');
  lamp(0.6, 14.1, '#ffd0b0');
  plant(9.4, 11.0, '#fff6e0', 1.2);
  plant(0.6, 17.4, '#2f6b45', 1.1);
  window(0, 12.3, 3, 1.4, { tex: 'curtain', color: '#ffd9a0', fit: [2, 1] });
  window(7.4, 18, 2, 1.3, { tex: 'curtain', color: '#ffd9a0', fit: [2, 1] });
  hang(1.7, 18, 2, 1.1, 1.3, 1.0, art(2));
  hang(10, 11.2, 1, 1.2, 0.9, 0.9, art(5));
  // Stack of cushions and a big basket
  put('pillows', T.cushions, 7.7, 13.2);
  put('basket', T.basket, 2.0, 13.0);

  // ---- dining room: brick, blue zigzag floor
  T.table(1.3, 2.9, 0.78, DARK)(facing(13.4, 13.9));
  box(13.4, 0.78, 13.9, 0.5, 0.012, 2.9, '#e4573d', { solid: false });
  [12.9, 13.9, 14.9].forEach((z) => {
    put('chair', THINGS.chair.make, 12.45, z, 3);
    put('chair', THINGS.chair.make, 14.35, z, 1);
    [13.05, 13.75].forEach((x) => cyl(x, 0.78, z, 0.13, 0.02, z === 13.9 ? '#6aa6c9' : '#fbf7ec', { solid: false }));
  });
  cyl(13.4, 0.79, 13.4, 0.08, 0.24, '#2f4b7c', { r2: 0.05, solid: false });
  ball(13.4, 1.15, 13.4, 0.18, '#ffd23f', { solid: false });
  // Hutch full of plates. Nobody fits between it and the ceiling: up there you'd never see them.
  const hutch = facing(13.4, 17.68, 2);
  hutch.box(0, 0, 0, 2.6, 0.85, 0.48, '#2f4b7c');
  hutch.box(0, 0.85, -0.12, 2.5, 1.65, 0.24, '#f3ead7');
  [0.85, 1.4, 1.95, 2.5].forEach((y) => hutch.box(0, y, -0.02, 2.6, 0.04, 0.42, '#2f4b7c', { solid: false }));
  [0.98, 1.53, 2.08].forEach((y, r) => [-0.95, -0.48, 0, 0.48, 0.95].forEach((a, i) => hutch.box(a, y, 0.03, 0.36, 0.36, 0.03, ['#e4573d', '#6aa6c9', '#f2b134'][(i + r) % 3], { solid: false })));
  cabinet(16.7, 12.2, 1, 1.8, 0.85, 0.44, '#e4573d', '#f3ead7', 3);
  cyl(16.7, 0.85, 11.8, 0.1, 0.35, '#f2b134', { r2: 0.13, solid: false });
  cyl(16.7, 0.85, 12.5, 0.16, 0.1, '#6aa6c9', { r2: 0.2, solid: false });
  hang(17, 13.9, 1, 1.1, 1.2, 0.95, art(4), '#c9a227');
  hang(10, 11.2, 3, 1.15, 0.9, 0.9, art(6), '#c9a227');
  hang(10, 16.6, 3, 1.15, 1.2, 0.9, art(1), '#c9a227');
  plant(10.5, 17.4, '#2f4b7c', 1.25);
  plant(16.4, 17.4, '#e4573d', 1.1);
  [[10.6, 10.55, '#e08a35'], [11.35, 10.55, '#7fae3b']].forEach(([x, z, c]) => put('crate', T.crate(c), x, z));

  // ---- playroom: painted hills, foam floor, giant blocks
  const block = (x, y, z, s, n, c) => put('block', T.block(s, n, c), x, z, 0, y);
  block(18.0, 0, 11.0, 0.9, 1, '#e4573d');
  block(18.95, 0, 11.05, 0.9, 2, '#3f8fd2');
  block(18.45, 0.9, 11.0, 0.9, 3, '#f2b134');
  block(19.9, 0, 10.75, 0.7, 4, '#5bb450');
  block(24.0, 0, 17.46, 0.9, 2, '#8e5bc2');
  block(25.0, 0, 17.46, 0.9, 1, '#5bb450');
  block(25.1, 0.9, 17.5, 0.7, 4, '#e4573d');
  // Slide with a ladder
  const slide = facing(24.7, 12.4, 1);
  slide.box(0, 0, -0.55, 0.9, 1.0, 0.8, '#3f8fd2');
  [0.25, 0.5, 0.75].forEach((y, i) => slide.box(0, 0, 0.05 + (2 - i) * 0.3, 0.9, y, 0.3, '#ffd23f'));
  [-0.45, 0.45].forEach((a) => slide.box(a, 0, -0.55, 0.06, 1.5, 0.8, '#e4573d'));
  // Tent: solid in steps, narrower and narrower. It has no flat side to press against, or you'd end up inside it.
  cyl(19.0, 0, 16.6, 0.95, 1.9, { tex: 'tent', color: '#ffffff', fit: true }, { r2: 0.04, solid: false, sides: 6 });
  [0.66, 0.52, 0.38, 0.24].forEach((s, i) => m.solid.push([19.0 - s, i * 0.4, 16.6 - s, 19.0 + s, (i + 1) * 0.4, 16.6 + s]));
  // Toy shelf with bins
  const bins = facing(21.6, 17.66, 2);
  bins.box(0, 0, 0, 2.4, 1.3, 0.46, PALE);
  ['#e4573d', '#3f8fd2', '#ffd23f', '#5bb450', '#8e5bc2', '#ff8fa3'].forEach((c, i) => bins.box(-0.78 + (i % 3) * 0.78, 0.1 + Math.floor(i / 3) * 0.6, 0.2, 0.66, 0.42, 0.1, c, { solid: false }));
  // Ball pit
  const pit = [22.0, 13.6];
  [[0, -0.95, 2, 0.12], [0, 0.95, 2, 0.12], [-0.95, 0, 0.12, 2], [0.95, 0, 0.12, 2]].forEach(([a, b, w, d]) => box(pit[0] + a, 0, pit[1] + b, w, 0.42, d, '#ff8fa3'));
  box(pit[0], 0, pit[1], 1.8, 0.2, 1.8, { tex: 'balls', fit: [2, 2] });
  let k = 0;
  for (let a = -0.7; a <= 0.71; a += 0.28) for (let b = -0.7; b <= 0.71; b += 0.28) ball(pit[0] + a + (k % 2) * 0.05, 0.22 + (k % 3) * 0.03, pit[1] + b, 0.13, ['#e4573d', '#3f8fd2', '#ffd23f', '#5bb450', '#8e5bc2'][(k++ * 7) % 5], { solid: false });
  // Giant pencils leaning on the wall, a drum, bouncy balls
  [[25.6, 14.6, '#f2b134'], [25.6, 14.95, '#3f8fd2'], [25.6, 15.3, '#e4573d']].forEach(([x, z, c]) => put('pencil', T.pencil(c), x, z));
  put('drum', THINGS.drum.make, 17.7, 13.6);
  put('ball', THINGS['ball-beach'].make, 20.3, 15.4);
  put('ball', THINGS['ball-green'].make, 23.6, 15.7);
  rug(20.2, 13.0, 1.8, 1.8, 'rings');
  window(26, 16.2, 1, 1.2);
  window(23.4, 18, 2, 1.2);
  hang(24.4, 10, 0, 1.1, 1.3, 0.9, art(3), '#ff8fa3');

  return {
    id: 'house',
    where: 'the house',
    size: [26, 18],
    height: H,
    parts: m.parts,
    solid: m.solid,
    usual: m.usual,
    things: THINGS,
    rooms: ROOMS.map(({ id, name, x0, x1, z0, z1 }) => ({ id, name, x0, x1, z0, z1, busy: id === 'hall' })),
    doors,
    // Everybody starts by the front door.
    spawn: { x: 2.2, z: 8.5, yaw: -Math.PI / 2 },
    // Security cameras for the TV: up in a corner, looking at the middle of the room.
    cams: [
      { name: 'Living room', at: [9.6, 2.5, 10.5], to: [3.4, 0.4, 15.6] },
      { name: 'Living room 2', at: [0.5, 2.5, 17.5], to: [6, 0.4, 13] },
      { name: 'Kitchen', at: [7.6, 2.5, 6.6], to: [2.6, 0.5, 2] },
      { name: 'Study', at: [8.5, 2.5, 6.5], to: [12, 0.6, 2.2] },
      { name: 'Bathroom', at: [18.1, 2.5, 6.6], to: [15.2, 0.4, 2.2] },
      { name: 'Bedroom', at: [19, 2.5, 6.5], to: [23.6, 0.4, 2.2] },
      { name: 'Hallway', at: [0.6, 2.4, 9.6], to: [11, 0.6, 8.3] },
      { name: 'Hallway 2', at: [25.5, 2.4, 9.5], to: [15, 0.6, 8.4] },
      { name: 'Dining room', at: [16.6, 2.5, 10.5], to: [12.4, 0.5, 15] },
      { name: 'Playroom', at: [22.9, 2.5, 10.3], to: [20.6, 0.4, 15] },
      { name: 'Playroom 2', at: [17.5, 2.5, 17.6], to: [23, 0.4, 12.6] },
    ],
  };
}
