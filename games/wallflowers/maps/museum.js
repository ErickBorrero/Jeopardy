// The art museum: nine rooms around a sculpture hall. Every painting, statue and exhibit is our own.
// The big canvases reach the floor, so you can press yourself against one, and there are empty
// plinths where somebody plain white makes a fine statue. Floor plan (28 x 20 meters):
//
//   modern art |  art studio    | portraits
//   op art     | sculpture hall | ancient world
//   gift shop  |  lobby         | space
import { SMALL, WALL, builder } from '../map.js';

const H = 3.2;
const paper = (tex, color = '#ffffff') => ({ tex, color, world: true });
const WHITE = '#f8f4ea'; // the same as a blank Bud
const STONE = '#ddd6c9';
const GOLD = '#c9a227';
const DARK = { tex: 'wood', color: '#6b4128' };
const PALE = { tex: 'wood', color: '#e2c08f' };

const ROOMS = [
  { id: 'modern', name: 'Modern art', x0: 0, x1: 10, z0: 0, z1: 7.5, wall: '#f4efe6', floor: paper('parquet', '#cf9a62') },
  { id: 'opart', name: 'Pattern room', x0: 0, x1: 10, z0: 7.5, z1: 13.5, wall: paper('waves'), floor: '#3a4457' },
  { id: 'shop', name: 'Gift shop', x0: 0, x1: 10, z0: 13.5, z1: 20, wall: paper('grid'), floor: paper('boards', '#d9b184') },
  { id: 'studio', name: 'Art studio', x0: 10, x1: 18, z0: 0, z1: 6, wall: paper('splatter'), floor: '#9fb7bd' },
  { id: 'sculpture', name: 'Sculpture hall', x0: 10, x1: 18, z0: 6, z1: 13, wall: '#7fa7a0', floor: paper('marble') },
  { id: 'lobby', name: 'Lobby', x0: 10, x1: 18, z0: 13, z1: 20, wall: '#f2b98a', floor: paper('terrazzo') },
  { id: 'portraits', name: 'Portrait gallery', x0: 18, x1: 28, z0: 0, z1: 7.5, wall: paper('damask'), floor: paper('parquet', '#9c6238') },
  { id: 'ancient', name: 'Ancient world', x0: 18, x1: 28, z0: 7.5, z1: 13.5, wall: paper('sandstone'), floor: paper('sand') },
  { id: 'space', name: 'Space room', x0: 18, x1: 28, z0: 13.5, z1: 20, wall: paper('stars'), floor: '#2b3a6e' },
];

export default function museum() {
  const m = builder();
  const { box, cyl, ball, facing, wall } = m;
  const R = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
  const out = '#cfc7ba';
  ROOMS.forEach((r) => box((r.x0 + r.x1) / 2, -0.1, (r.z0 + r.z1) / 2, r.x1 - r.x0, 0.1, r.z1 - r.z0, r.floor, { solid: false, skip: [0, 1, 3, 4, 5] }));

  // Outside
  ['modern', 'studio', 'portraits'].forEach((id) => wall('x', 0, R[id].x0, R[id].x1, H, out, R[id].wall));
  ['shop', 'lobby', 'space'].forEach((id) => wall('x', 20, R[id].x0, R[id].x1, H, R[id].wall, out));
  ['modern', 'opart', 'shop'].forEach((id) => wall('z', 0, R[id].z0, R[id].z1, H, out, R[id].wall));
  ['portraits', 'ancient', 'space'].forEach((id) => wall('z', 28, R[id].z0, R[id].z1, H, R[id].wall, out));
  // Between the rooms
  const doors = [];
  const inner = (along, pos, a, b, from, to, gaps = []) => {
    wall(along, pos, from, to, H, R[a].wall, R[b].wall, gaps);
    gaps.forEach(([s, e]) => doors.push({ x: along === 'x' ? (s + e) / 2 : pos, z: along === 'x' ? pos : (s + e) / 2, rooms: [a, b] }));
  };
  inner('z', 10, 'modern', 'studio', 0, 6, [[2.3, 3.7]]);
  inner('z', 10, 'modern', 'sculpture', 6, 7.5);
  inner('z', 10, 'opart', 'sculpture', 7.5, 13, [[9.4, 11.2, 2.5]]);
  inner('z', 10, 'opart', 'lobby', 13, 13.5);
  inner('z', 10, 'shop', 'lobby', 13.5, 20, [[15.8, 17.4]]);
  inner('z', 18, 'studio', 'portraits', 0, 6, [[2.3, 3.7]]);
  inner('z', 18, 'sculpture', 'portraits', 6, 7.5);
  inner('z', 18, 'sculpture', 'ancient', 7.5, 13, [[9.4, 11.2, 2.5]]);
  inner('z', 18, 'lobby', 'ancient', 13, 13.5);
  inner('z', 18, 'lobby', 'space', 13.5, 20, [[15.8, 17.4]]);
  inner('x', 7.5, 'modern', 'opart', 0, 10, [[4.4, 5.9]]);
  inner('x', 13.5, 'opart', 'shop', 0, 10, [[4.2, 5.7]]);
  inner('x', 6, 'studio', 'sculpture', 10, 18, [[12.9, 15.1, 2.5]]);
  inner('x', 13, 'sculpture', 'lobby', 10, 18, [[12.4, 15.6, 2.6]]);
  inner('x', 7.5, 'portraits', 'ancient', 18, 28, [[22, 23.5]]);
  inner('x', 13.5, 'ancient', 'space', 18, 28, [[22.4, 23.9]]);

  // ---- things most rooms have
  const inset = WALL / 2;
  const hang = (x, z, dir, y, w, h, tex, frame = GOLD, deep = 0.06) => {
    const f = facing(x, z, dir);
    f.box(0, y, inset + deep / 2, w + 0.14, h + 0.14, deep, frame, { solid: false });
    f.box(0, y + 0.07, inset + deep / 2 + 0.012, w, h, deep, typeof tex === 'string' ? { tex, fit: true } : tex, { solid: false });
    // The little card next to it
    f.box(w / 2 + 0.24, 1.0, inset + 0.01, 0.16, 0.1, 0.02, '#ffffff', { solid: false });
  };
  // A canvas that reaches the floor. No frame, so there's nothing sticking out to trip a disguise.
  const canvas = (x, z, dir, w, h, tex) => facing(x, z, dir).box(0, 0.02, inset + 0.03, w, h, 0.06, { tex, fit: true });
  const plinth = (x, z, s = 0.62, h = 0.5, c = WHITE) => {
    box(x, 0, z, s, h, s, c);
    box(x, h, z, s + 0.08, 0.05, s + 0.08, c);
    return h + 0.05;
  };
  const bench = (x, z, w, d, c) => {
    box(x, 0.3, z, w, 0.14, d, c);
    const [a, b] = [w > d ? w / 2 - 0.15 : 0, w > d ? 0 : d / 2 - 0.15];
    [-1, 1].forEach((s) => box(x + s * a, 0, z + s * b, w > d ? 0.12 : w - 0.1, 0.3, w > d ? d - 0.1 : 0.12, '#4a4f5a', { solid: false }));
  };
  // Posts and a rope in front of something precious
  const rope = (x0, z0, x1, z1, c = '#b8321f') => {
    [[x0, z0], [x1, z1]].forEach(([x, z]) => {
      cyl(x, 0, z, 0.13, 0.03, GOLD, { solid: false });
      cyl(x, 0.03, z, 0.025, 0.72, GOLD, { solid: false });
      ball(x, 0.78, z, 0.05, GOLD, { solid: false });
    });
    box((x0 + x1) / 2, 0.6, (z0 + z1) / 2, Math.max(0.04, Math.abs(x1 - x0)), 0.05, Math.max(0.04, Math.abs(z1 - z0)), c, { solid: false });
  };
  // A statue of a Bud, the size of a real one (or a hider posing next to it would stand out)
  const budStatue = (x, y, z, c = WHITE, s = SMALL) => {
    ball(x, y + 0.36 * s, z, 0.255 * s, c, { squash: 1.06 });
    ball(x, y + 0.54 * s, z, 0.19 * s, c, { squash: 1.38 });
    [-1, 1].forEach((k) => {
      ball(x + k * 0.25 * s, y + 0.42 * s, z, 0.07 * s, c, { squash: 2.6, solid: false });
      ball(x + k * 0.1 * s, y + 0.07 * s, z, 0.085 * s, c, { squash: 0.85, solid: false });
      ball(x + k * 0.055 * s, y + 0.87 * s, z, 0.052 * s, c, { squash: 2, solid: false });
    });
  };
  const column = (x, z, c = STONE) => {
    box(x, 0, z, 0.72, 0.18, 0.72, c);
    cyl(x, 0.18, z, 0.27, H - 0.4, c, { r2: 0.24 });
    box(x, H - 0.22, z, 0.68, 0.22, 0.68, c, { solid: false });
  };
  const plant = (x, z, pot, big = 1) => {
    cyl(x, 0, z, 0.2 * big, 0.42 * big, pot, { r2: 0.27 * big });
    ball(x, 0.82 * big, z, 0.42 * big, { tex: 'bush', color: '#ffffff' }, { solid: false });
    ball(x + 0.16 * big, 1.2 * big, z - 0.08, 0.3 * big, { tex: 'bush', color: '#ffffff' }, { solid: false });
  };

  // ---- lobby: orange walls, terrazzo
  const desk = facing(16.6, 15.0, 1);
  desk.box(0, 0, 0, 2.4, 0.95, 0.6, '#2fa39c');
  desk.box(0, 0.95, 0, 2.5, 0.06, 0.72, PALE);
  desk.box(0, 0.25, 0.31, 1.7, 0.4, 0.03, '#ffd23f', { solid: false });
  box(16.6, 1.01, 14.5, 0.3, 0.26, 0.06, '#2b2622', { solid: false });
  box(14, 0, 19.93, 3, 2.3, 0.1, '#2f6b8f', { solid: false }); // front doors
  [13.3, 14.7].forEach((x) => box(x, 0.5, 19.87, 1.1, 1.6, 0.04, { tex: 'sky', fit: true }, { solid: false }));
  hang(11.1, 13, 0, 0.5, 1.1, 2.1, 'banner', '#8c2434');
  hang(16.9, 13, 0, 1.3, 1.1, 1.3, 'big2', '#8c2434');
  bench(11.3, 18.7, 0.7, 1.9, '#e4573d');
  bench(12.6, 14.9, 1.7, 0.6, '#e4573d');
  plant(10.6, 14.2, '#2fa39c', 1.15);
  plant(17.4, 19.3, '#e4573d', 1.2);
  plant(10.6, 19.4, '#ffd23f', 0.95);
  hang(10, 14.7, 3, 0.9, 0.9, 1.2, 'cards', '#fdf6e8');
  hang(18, 18.6, 1, 1.0, 1.3, 1.0, 'land2');
  budStatue(14, plinth(14, 16.6, 0.9, 0.55, '#e4573d'), 16.6, GOLD, 1.35);

  // ---- sculpture hall: marble, white statues, and plinths waiting for one
  [[11, 7], [17, 7], [11, 12], [17, 12]].forEach(([x, z]) => column(x, z));
  const twist = (x, z) => {
    const y = plinth(x, z);
    for (let i = 0; i < 7; i++) ball(x + Math.cos(i * 1.1) * 0.09, y + 0.12 + i * 0.16, z + Math.sin(i * 1.1) * 0.09, 0.17 - i * 0.012, WHITE, { solid: i < 4 });
  };
  const arch = (x, z) => {
    const y = plinth(x, z, 0.7);
    [-0.2, 0.2].forEach((a) => box(x + a, y, z, 0.14, 0.62, 0.2, WHITE));
    box(x, y + 0.62, z, 0.56, 0.16, 0.22, WHITE);
    ball(x, y + 0.92, z, 0.13, WHITE, { solid: false });
  };
  const stack = (x, z) => {
    const y = plinth(x, z);
    box(x, y, z, 0.44, 0.28, 0.44, WHITE);
    cyl(x, y + 0.28, z, 0.2, 0.3, WHITE, { r2: 0.12 });
    ball(x, y + 0.75, z, 0.19, WHITE);
  };
  budStatue(12.3, plinth(12.3, 7.2), 7.2);
  twist(15.7, 7.2);
  arch(17.3, 8.6);
  budStatue(10.7, plinth(10.7, 8.6), 8.6);
  stack(10.7, 11.2);
  budStatue(17.3, plinth(17.3, 11.4), 11.4);
  // Empty plinths
  [[12.0, 12.4], [16.0, 12.4], [16.9, 6.5]].forEach(([x, z]) => plinth(x, z));
  // The centerpiece: a ring of steps with a giant sprout
  cyl(14, 0, 9.6, 1.15, 0.2, STONE, { r2: 1.1 });
  cyl(14, 0.2, 9.6, 0.75, 0.2, STONE, { r2: 0.7 });
  cyl(14, 0.4, 9.6, 0.1, 1.3, '#4f9b8f', { r2: 0.07 });
  [-1, 1].forEach((k) => {
    ball(14 + k * 0.34, 1.95, 9.6, 0.24, '#4f9b8f', { squash: 1.9, solid: false });
    ball(14 + k * 0.3, 1.1, 9.6, 0.15, '#4f9b8f', { squash: 0.6, solid: false });
  });

  // ---- modern art: white walls, canvases down to the floor
  canvas(2.0, 0, 0, 2.6, 2.4, 'big1');
  canvas(5.0, 0, 0, 2.4, 2.4, 'big5');
  canvas(8.0, 0, 0, 2.6, 2.4, 'big3');
  canvas(0, 2.3, 3, 2.6, 2.4, 'big4');
  canvas(0, 5.5, 3, 2.6, 2.4, 'big2');
  canvas(2.2, 7.5, 2, 2.8, 2.4, 'big3');
  canvas(7.9, 7.5, 2, 2.8, 2.4, 'big1');
  canvas(10, 5.0, 1, 1.9, 2.4, 'big5');
  // A wall in the middle of the room with a painting on each side
  box(5, 0, 3.9, 3, 2.3, 0.22, '#f4efe6', { sides: { 4: { tex: 'big4', fit: [2, 1] }, 5: { tex: 'big2', fit: [2, 1] } } });
  bench(3.0, 5.9, 1.8, 0.6, '#23395b');
  bench(7.4, 2.0, 1.8, 0.6, '#e4573d');
  // Color cubes: a sculpture you can climb
  [[8.6, 0, 5.9, 0.8, '#e4573d'], [9.3, 0, 6.6, 0.6, '#ffd23f'], [8.6, 0.8, 5.95, 0.5, '#2fa39c'], [7.95, 0, 6.5, 0.5, '#23395b']].forEach(([x, y, z, s, c]) => box(x, y, z, s, s, s, c));
  [[1.0, 4.0, '#ffd23f'], [9.2, 1.4, '#ff8fa3']].forEach(([x, z, c]) => {
    cyl(x, 0, z, 0.32, 0.9, c, { r2: 0.02, solid: false });
    m.solid.push([x - 0.2, 0, z - 0.2, x + 0.2, 0.5, z + 0.2]);
    ball(x, 1.02, z, 0.16, c, { solid: false });
  });

  // ---- pattern room: waves everywhere
  const wavy = paper('waves');
  box(2.4, 0, 10.4, 0.24, 2.2, 2.4, wavy);
  box(7.2, 0, 11.4, 2.2, 2.2, 0.24, wavy);
  [[4.9, 9.4, 0.8], [1.0, 12.6, 0.7], [8.9, 8.4, 0.75]].forEach(([x, z, s], i) => box(x, 0, z, s, s, s, { tex: i === 1 ? 'grid' : 'waves', fit: true }));
  [[3.9, 12.3, 0.36], [6.6, 9.0, 0.3]].forEach(([x, z, r]) => ball(x, r, z, r, { tex: 'waves', color: '#ffffff' }));
  cyl(8.8, 0, 12.7, 0.34, 1.5, { tex: 'waves', color: '#ffffff' });
  cyl(1.1, 0, 8.6, 0.34, 1.1, { tex: 'grid', color: '#ffffff' });
  hang(2.3, 7.5, 0, 0.9, 1.3, 1.3, 'big5', '#23395b');
  hang(7.6, 7.5, 0, 0.9, 1.3, 1.3, 'grid', '#23395b');
  hang(0, 10.6, 3, 0.9, 1.4, 1.4, 'rings', '#23395b');
  bench(5.4, 11.0, 0.6, 1.6, '#ffd23f');

  // ---- gift shop
  const rack = (x, z, dir, w, tex, c) => {
    const f = facing(x, z, dir);
    f.box(0, 0, 0, w, 1.7, 0.4, c);
    f.box(0, 0.12, 0.19, w - 0.14, 1.48, 0.04, { tex, fit: [Math.round(w / 1.3), 1] }, { solid: false });
  };
  rack(2.0, 19.68, 2, 2.6, 'cards', '#2f8f8b');
  rack(5.4, 19.68, 2, 2.6, 'books2', DARK);
  rack(0.32, 16.2, 3, 2.6, 'cards', '#e4573d');
  rack(8.0, 13.82, 0, 2.6, 'books', DARK);
  hang(8.4, 20, 2, 0.8, 1.5, 1.3, 'land1');
  hang(2.0, 13.5, 0, 0.8, 1.5, 1.3, 'big1', '#23395b');
  // Tables with little statues and boxes
  [[3.2, 16.6, '#ffd23f'], [6.6, 16.9, '#ff8c6b']].forEach(([x, z, c], t) => {
    box(x, 0, z, 1.5, 0.6, 0.9, c);
    box(x, 0.6, z, 1.6, 0.05, 1.0, '#fff6e0');
    [-0.5, 0, 0.5].forEach((a, i) => (t ? box(x + a, 0.65, z, 0.32, 0.32 + i * 0.08, 0.32, ['#2f8f8b', '#e4573d', '#8e5bc2'][i], { solid: false }) : budStatue(x + a, 0.65, z, ['#f7a6b7', '#7bc8a4', '#6aa6c9'][i], 0.36)));
  });
  const till = facing(8.9, 18.6, 1);
  till.box(0, 0, 0, 1.8, 0.95, 0.6, '#23395b');
  till.box(0, 0.95, 0, 1.9, 0.05, 0.7, '#fff6e0');
  [[0.7, 19.3, '#e4573d', 0], [0.7, 19.3, '#ffd23f', 0.5], [1.0, 14.1, '#8e5bc2', 0], [9.5, 14.8, '#2f8f8b', 0]].forEach(([x, z, c, y]) => {
    box(x, y, z, 0.55, 0.5, 0.55, c);
    box(x, y, z, 0.57, 0.51, 0.1, '#fff6e0', { solid: false });
  });
  // Big soft toys
  [[4.7, 18.6, '#ff8fa3'], [3.9, 14.3, '#7bc8a4']].forEach(([x, z, c]) => budStatue(x, 0, z, c, 0.95));

  // ---- art studio: splatters
  const easel = (x, z, dir, tex) => {
    const f = facing(x, z, dir);
    f.box(0, 0.45, 0, 0.9, 0.95, 0.06, { tex, fit: true }, { sides: { [f.back]: '#e9ddc7' } });
    [-0.36, 0.36].forEach((a) => f.box(a, 0, 0, 0.06, 1.6, 0.05, PALE, { solid: false }));
    f.box(0, 0, -0.35, 0.06, 1.3, 0.05, PALE, { solid: false });
    f.box(0, 0.4, 0.04, 0.98, 0.05, 0.14, PALE, { solid: false });
  };
  easel(11.2, 1.2, 0, 'art1');
  easel(13.0, 0.9, 0, 'big3');
  easel(16.4, 1.1, 0, 'art4');
  easel(17.0, 4.9, 1, 'big1');
  box(14.0, 0.62, 3.2, 2.4, 0.08, 1.1, '#fff6e0');
  [-1.05, 1.05].forEach((a) => box(14 + a, 0, 3.2, 0.12, 0.62, 0.95, '#3f8fd2'));
  [['#e4573d', 13.2], ['#ffd23f', 13.6], ['#3f8fd2', 14.0], ['#5bb450', 14.4], ['#8e5bc2', 14.8]].forEach(([c, x], i) => cyl(x, 0.7, 3.0 + (i % 2) * 0.3, 0.1, 0.2, c, { solid: false }));
  [[12.4, 3.2, '#e4573d'], [15.6, 3.2, '#5bb450'], [14, 4.3, '#ffd23f']].forEach(([x, z, c]) => cyl(x, 0, z, 0.2, 0.42, c));
  // Giant paint tubes and pencils
  [[10.5, 4.6, '#e4573d'], [10.5, 5.1, '#3f8fd2'], [10.5, 5.6, '#ffd23f']].forEach(([x, z, c]) => {
    cyl(x, 0, z, 0.17, 1.4, c, { sides: 6 });
    cyl(x, 1.4, z, 0.17, 0.3, '#f3d9b1', { r2: 0.03, solid: false, sides: 6 });
  });
  const shelf = facing(16.7, 5.75, 2);
  shelf.box(0, 0, 0, 2, 1.2, 0.34, PALE);
  ['#e4573d', '#3f8fd2', '#ffd23f', '#5bb450', '#8e5bc2', '#ff8fa3', '#2fa39c', '#ff8c6b'].forEach((c, i) => shelf.box(-0.7 + (i % 4) * 0.47, 0.1 + Math.floor(i / 4) * 0.56, 0.15, 0.38, 0.42, 0.08, c, { solid: false }));
  hang(14.8, 0, 0, 1.0, 1.1, 1.1, 'portrait3', '#ffd23f');
  hang(11.4, 6, 2, 0.8, 1.6, 1.3, 'rings', '#3f8fd2');

  // ---- portrait gallery: red and gold
  hang(19.8, 0, 0, 0.35, 1.7, 2.1, 'portrait1');
  hang(23, 0, 0, 0.35, 2.6, 1.9, 'land1');
  hang(26.2, 0, 0, 0.35, 1.7, 2.1, 'portrait2');
  hang(28, 2.4, 1, 0.35, 2.2, 1.8, 'portrait3');
  hang(28, 5.6, 1, 0.35, 1.7, 2.1, 'portrait1');
  hang(20.0, 7.5, 2, 0.35, 2.2, 1.8, 'land2');
  hang(25.8, 7.5, 2, 0.35, 2.4, 1.8, 'land1');
  hang(18, 5.3, 3, 0.6, 1.3, 1.6, 'portrait2');
  rope(22, 0.85, 24, 0.85);
  bench(23, 3.7, 2.2, 0.9, '#8c2434');
  box(23, 0.44, 3.7, 2.2, 0.35, 0.16, '#8c2434');
  budStatue(19.2, plinth(19.2, 2.0, 0.6, 0.7, '#6b4128'), 2.0, GOLD);
  budStatue(27.2, plinth(27.2, 0.9, 0.6, 0.7, '#6b4128'), 0.9, GOLD);
  plinth(27.2, 6.8, 0.6, 0.7, '#6b4128');
  box(23, 0, 3.7, 5, 0.025, 3.2, '#e7d9a8', { sides: { 2: { tex: 'diamonds', fit: [2, 1] } }, solid: false });
  cyl(20.6, 0, 5.6, 0.2, 0.9, GOLD, { r2: 0.12 });
  ball(20.6, 1.15, 5.6, 0.26, '#8c2434', { solid: false });

  // ---- ancient world: sandstone and signs we made up
  const slab = (x, z, w, h, d) => box(x, 0, z, w, h, d, { tex: 'glyphs', fit: [Math.max(1, Math.round(w / 1.2)), Math.max(1, Math.round(h / 1.2))] }, { sides: { 0: '#e3bf83', 1: '#e3bf83', 2: '#e3bf83', 3: '#e3bf83' } });
  slab(20.2, 7.75, 2.4, 2.3, 0.3);
  slab(26, 13.25, 2.4, 2.3, 0.3);
  slab(20.3, 11.0, 1.2, 1.5, 0.4);
  [[21.6, 10.4], [25.6, 10.4]].forEach(([x, z]) => {
    box(x, 0, z, 0.7, 0.2, 0.7, '#d9b274');
    cyl(x, 0.2, z, 0.26, H - 0.4, '#e3bf83', { r2: 0.22 });
  });
  // Painted chests
  [[27.3, 9.4, 0.9, 2.1], [23.6, 9.2, 2.0, 0.9]].forEach(([x, z, w, d]) => {
    box(x, 0, z, w, 0.6, d, { tex: 'glyphs', fit: [2, 1] });
    box(x, 0.6, z, w + 0.08, 0.12, d + 0.08, '#2f8f8b');
    box(x, 0.72, z, w * 0.6, 0.06, d * 0.6, GOLD, { solid: false });
  });
  // Pots
  const pot = (x, z, s = 1) => {
    cyl(x, 0, z, 0.14 * s, 0.42 * s, { tex: 'pot', color: '#ffffff', fit: true }, { r2: 0.3 * s });
    cyl(x, 0.42 * s, z, 0.3 * s, 0.3 * s, { tex: 'pot', color: '#ffffff', fit: true }, { r2: 0.13 * s });
    cyl(x, 0.72 * s, z, 0.13 * s, 0.14 * s, '#c4623f', { r2: 0.18 * s, solid: false });
  };
  [[18.6, 12.8, 1.15], [19.3, 12.9, 0.85], [27.4, 12.6, 1.2], [24.9, 7.95, 1], [27.4, 7.95, 0.9], [18.55, 8.4, 0.95]].forEach(([x, z, s]) => pot(x, z, s));
  // A small step pyramid
  [[1.7, 0], [1.2, 0.26], [0.7, 0.52]].forEach(([s, y]) => box(23.6, y, 11.9, s, 0.26, s, { tex: 'sandstone', color: '#ffffff' }));

  // ---- space room: stars, planets, a rocket
  const planet = (x, z, r, look, y = 0.5) => {
    cyl(x, 0, z, 0.24, y, '#3b4a86', { r2: 0.14 });
    ball(x, y + r * 0.95, z, r, look);
  };
  planet(19.4, 14.6, 0.55, { tex: 'planet1', color: '#ffffff', fit: true });
  planet(26.8, 14.8, 0.5, { tex: 'planet2', color: '#ffffff', fit: true });
  planet(19.3, 19.0, 0.42, '#e4573d', 0.6);
  planet(24.4, 18.9, 0.36, { tex: 'globe', color: '#ffffff', fit: true }, 0.6);
  cyl(19.4, 1.0, 14.6, 0.95, 0.03, '#ffd98a', { solid: false });
  // Rocket
  cyl(22.6, 0.35, 17.0, 0.5, 1.6, '#fff6e0', { r2: 0.46 });
  cyl(22.6, 1.95, 17.0, 0.46, 0.7, '#e4573d', { r2: 0.03, solid: false });
  cyl(22.6, 0, 17.0, 0.3, 0.35, '#5d6b7a', { r2: 0.42 });
  [[0.62, 0], [-0.62, 0], [0, 0.62], [0, -0.62]].forEach(([a, b]) => box(22.6 + a, 0, 17.0 + b, a ? 0.34 : 0.08, 0.8, a ? 0.08 : 0.34, '#e4573d', { solid: false }));
  [1.0, 1.5].forEach((y) => ball(22.6, y, 17.44, 0.13, '#6aa6c9', { solid: false }));
  // Moon rocks, a control desk
  [[26.9, 18.9, 0.5], [26.1, 19.3, 0.32], [27.4, 17.9, 0.3]].forEach(([x, z, r]) => ball(x, r * 0.6, z, r, '#b9bcc9', { squash: 0.75 }));
  const ctrl = facing(27.65, 16.6, 1);
  ctrl.box(0, 0, 0, 1.8, 0.85, 0.5, '#5d6b7a');
  ['#e4573d', '#ffd23f', '#5bb450', '#6aa6c9', '#ff8fa3'].forEach((c, i) => ctrl.box(-0.64 + i * 0.32, 0.45, 0.25, 0.2, 0.2, 0.03, c, { solid: false }));
  hang(20.4, 13.5, 0, 0.9, 1.5, 1.2, 'art6', '#ffd23f');
  hang(26.4, 13.5, 0, 0.9, 1.3, 1.3, 'planet1', '#ffd23f');
  hang(22, 20, 2, 0.8, 2.4, 1.5, 'art6', '#ffd23f');
  hang(28, 18.8, 1, 1.0, 1.0, 1.0, 'planet2', '#ffd23f');
  bench(24.8, 15.6, 1.8, 0.6, '#8e5bc2');

  return {
    id: 'museum',
    where: 'the museum',
    size: [28, 20],
    height: H,
    ceiling: '#eef0ee',
    parts: m.parts,
    solid: m.solid,
    rooms: ROOMS.map(({ id, name, x0, x1, z0, z1 }) => ({ id, name, x0, x1, z0, z1, busy: id === 'lobby' })),
    doors,
    // Everybody starts just inside the front doors.
    spawn: { x: 12.5, z: 18.4, yaw: 0 },
    cams: [
      { name: 'Lobby', at: [17.6, 2.9, 19.6], to: [13, 0.5, 15.4] },
      { name: 'Sculpture hall', at: [12.2, 2.9, 12.8], to: [15.4, 0.5, 7.6] },
      { name: 'Sculpture hall 2', at: [15.8, 2.9, 6.2], to: [12.6, 0.5, 11.4] },
      { name: 'Modern art', at: [9.6, 2.9, 7.1], to: [4, 0.6, 2.2] },
      { name: 'Modern art 2', at: [0.5, 2.9, 0.5], to: [6, 0.6, 5.6] },
      { name: 'Pattern room', at: [9.6, 2.9, 7.9], to: [4, 0.4, 11.4] },
      { name: 'Gift shop', at: [9.6, 2.9, 13.9], to: [3.6, 0.4, 17.6] },
      { name: 'Art studio', at: [17.6, 2.9, 0.4], to: [13, 0.4, 4] },
      { name: 'Portrait gallery', at: [18.5, 2.9, 7.1], to: [24.2, 0.6, 2.4] },
      { name: 'Ancient world', at: [18.5, 2.9, 13.1], to: [24, 0.4, 9.6] },
      { name: 'Space room', at: [27.6, 2.9, 19.6], to: [21.8, 0.5, 15.6] },
    ],
  };
}
