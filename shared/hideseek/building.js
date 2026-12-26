// The frame of a place: floors, walls and doorways from a list of its rooms, and what most rooms need to be furnished.
// (The house and the museum are older, and put up their own walls.)
import { WALL, builder } from './map.js';

const inset = WALL / 2;
const seeThrough = { solid: false };

// rooms: [{ id, name, x0, x1, z0, z1, wall, floor, ceiling, open, front, trim, busy }]
//   wall   what its walls look like from inside. For a place in the open air that's a painted landscape, or a hedge
//   front  what they look like from the open air next to it, like the logs of a cabin
//   open   in the open air: no ceiling
//   ceiling  what that looks like, when it's not like the others in the place. The stripes of a tent, for one
//   trim   the color of its skirting boards and door frames
//   busy   everybody walks through it, so computer players don't hide there
// links: [[one, other, [[from, to, height]…], more]], for rooms next to each other. The gaps are doorways in the wall
//   between them, 2.1 m high unless they say otherwise. Rooms that aren't in the list have a wall without a door.
//   more: { high, look, trim } for a wall that's lower or looks different from both sides, like a fence between two gardens.
//   from: { room: look } is only for the side you see from that room, like the outside of a train from the platform
// height: of the walls and ceilings. out: what the outside looks like, for the TV's look from above.
export function building(rooms, links, { height: H, out = '#d8cdb8' }) {
  const m = builder();
  const { box, facing, put, wall } = m;
  const doors = [];
  const [W, D] = [Math.max(...rooms.map((r) => r.x1)), Math.max(...rooms.map((r) => r.z1))];
  rooms.forEach((r) => box((r.x0 + r.x1) / 2, -0.1, (r.z0 + r.z1) / 2, r.x1 - r.x0, 0.1, r.z1 - r.z0, r.floor, { solid: false, skip: [0, 1, 3, 4, 5] }));
  rooms.forEach((r) => r.ceiling && box((r.x0 + r.x1) / 2, H, (r.z0 + r.z1) / 2, r.x1 - r.x0, 0.05, r.z1 - r.z0, r.ceiling, { solid: false, skip: [0, 1, 2, 4, 5] }));

  // What you see of the wall between them, standing in r.
  const seen = (r, other, more) => more.from?.[r?.id] ?? more.look ?? (r ? (r.open && other?.front) || r.wall : out);
  const trimOf = (a, b) => (a?.open && (!b || b.open) ? null : ((a?.open ? b : a)?.trim ?? '#f7f1e3'));
  // Every side of every room: [along, where, from, to, its rooms on the side of the smaller and of the larger numbers]
  const borders = [];
  rooms.forEach((a) => {
    if (a.x0 === 0) borders.push(['z', 0, a.z0, a.z1, null, a]);
    if (a.z0 === 0) borders.push(['x', 0, a.x0, a.x1, null, a]);
    if (a.x1 === W) borders.push(['z', W, a.z0, a.z1, a, null]);
    if (a.z1 === D) borders.push(['x', D, a.x0, a.x1, a, null]);
    rooms.forEach((b) => {
      if (a.x1 === b.x0 && Math.min(a.z1, b.z1) > Math.max(a.z0, b.z0)) borders.push(['z', a.x1, Math.max(a.z0, b.z0), Math.min(a.z1, b.z1), a, b]);
      if (a.z1 === b.z0 && Math.min(a.x1, b.x1) > Math.max(a.x0, b.x0)) borders.push(['x', a.z1, Math.max(a.x0, b.x0), Math.min(a.x1, b.x1), a, b]);
    });
  });
  borders.forEach(([along, pos, from, to, a, b]) => {
    const [, , gaps = [], more = {}] = links.find(([one, other]) => (one === a?.id && other === b?.id) || (one === b?.id && other === a?.id)) ?? [];
    const [left, right] = [seen(a, b, more), seen(b, a, more)];
    const trim = more.trim === undefined ? trimOf(a, b) : more.trim;
    wall(along, pos, from, to, more.high ?? H, left, right, gaps, trim, more.top ?? '#ffffff');
    gaps.forEach(([s, e]) => doors.push({ x: along === 'x' ? (s + e) / 2 : pos, z: along === 'x' ? pos : (s + e) / 2, rooms: [a.id, b.id] }));
  });

  // Hung on a wall. x, z: a spot on the wall's line. dir: which way it faces (0 +z, 1 -x, 2 -z, 3 +x). frame: null for none.
  const hang = (x, z, dir, y, w, h, look, frame = '#6b4a2f') => {
    const f = facing(x, z, dir);
    if (frame) f.box(0, y, inset + 0.02, w + 0.12, h + 0.12, 0.04, frame, seeThrough);
    f.box(0, y + 0.06, inset + 0.027, w, h, 0.054, typeof look === 'string' && look[0] !== '#' ? { tex: look, fit: true } : look, seeThrough);
  };
  // A window with a cross in it. look: what's behind the glass.
  const window = (x, z, dir, y = 1, w = 1.3, h = 1.1, look = 'sky', frame = '#fbf7ec') => {
    hang(x, z, dir, y, w, h, look, frame);
    const f = facing(x, z, dir);
    f.box(0, y + 0.06, inset + 0.035, 0.05, h, 0.05, frame, seeThrough);
    f.box(0, y + 0.04 + h / 2, inset + 0.035, w, 0.05, 0.05, frame, seeThrough);
  };
  const rug = (x, z, w, d, look, edge = '#efe3cc') => box(x, 0, z, w, 0.025, d, edge, { sides: { 2: typeof look === 'string' ? { tex: look, fit: true } : look }, solid: false });
  // Along the top of a wall, like snow on a fence. high: where that top is.
  const ledge = (along, pos, from, to, high, look, { tall = 0.14, thick = WALL + 0.12 } = {}) => {
    const [mid, long] = [(from + to) / 2, to - from];
    if (along === 'x') box(mid, high - tall * 0.6, pos, long, tall, thick, look, seeThrough);
    else box(pos, high - tall * 0.6, mid, thick, tall, long, look, seeThrough);
  };
  // Prop Hunt never puts anything down around this spot, just like in a doorway.
  const keep = (x, z) => doors.push({ x, z, rooms: [] });
  // A fence you can look through: posts, and rails in between. gaps: [[from, to]…] to walk through.
  const fence = (along, pos, from, to, { high = 0.9, look = '#ffffff', every = 0.3, post = 0.05, rails = [0.3, 0.75], gaps = [], cap = null } = {}) => {
    const piece = (s, e) => {
      if (e - s < 0.05) return;
      const [mid, long] = [(s + e) / 2, e - s];
      const at = (v, y, h, w, d, l, opt) => (along === 'x' ? box(v, y, pos, w, h, d, l, opt) : box(pos, y, v, d, h, w, l, opt));
      const n = Math.max(1, Math.round(long / every));
      for (let i = 0; i <= n; i++) at(s + post / 2 + ((long - post) * i) / n, 0, high, post, post, look, seeThrough);
      rails.forEach((r) => at(mid, high * r, 0.05, long, post * 0.7, look, seeThrough));
      if (cap) at(mid, high, 0.05, long, post * 1.8, cap, seeThrough);
      if (along === 'x') m.bump(mid, 0, pos, long, high, post);
      else m.bump(pos, 0, mid, post, high, long);
    };
    let at = from;
    gaps.forEach(([s, e]) => {
      piece(at, s);
      at = e;
      keep(...(along === 'x' ? [(s + e) / 2, pos] : [pos, (s + e) / 2]));
    });
    piece(at, to);
  };
  // Something at any angle, like facing() for the other directions. a: how far it's turned (0 faces +z, and more turns it
  // toward +x). What you bump into is made of short pieces that stay in line with the walls.
  const angled = (x, z, a, up = 0) => {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    const bump = (lx, y, lz, w, h, d) => {
      const [long, thin] = [Math.max(w, d), Math.min(w, d)];
      const n = Math.max(1, Math.round(long / Math.max(0.16, thin)));
      const [pw, pd] = w > d ? [w / n, d] : [w, d / n];
      const tight = 1 - 0.18 * Math.abs(2 * c * s);
      for (let i = 0; i < n; i++) {
        const off = ((i + 0.5) / n - 0.5) * long;
        const [px, pz] = at(lx + (w > d ? off : 0), lz + (w > d ? 0 : off));
        m.bump(px, up + y, pz, (pw * Math.abs(c) + pd * Math.abs(s)) * tight, h, (pw * Math.abs(s) + pd * Math.abs(c)) * tight);
      }
    };
    return {
      at,
      bump,
      box: (lx, y, lz, w, h, d, look, opt = {}) => {
        const [px, pz] = at(lx, lz);
        box(px, up + y, pz, w, h, d, look, { ...opt, tilt: [1, a], solid: false });
        if (opt.solid !== false) bump(lx, y, lz, w, h, d);
      },
      cyl: (lx, y, lz, r, h, look, opt) => m.cyl(at(lx, lz)[0], up + y, at(lx, lz)[1], r, h, look, opt),
      ball: (lx, y, lz, r, look, opt) => m.ball(at(lx, lz)[0], up + y, at(lx, lz)[1], r, look, opt),
    };
  };
  // A whole number of things next to each other: line(0, 6, 4) is 4 spots from 0 to 6.
  const line = (from, to, n) => Array.from({ length: n }, (_, i) => (n > 1 ? from + ((to - from) * i) / (n - 1) : (from + to) / 2));

  return {
    ...m,
    H,
    R: Object.fromEntries(rooms.map((r) => [r.id, r])),
    hang,
    window,
    rug,
    ledge,
    keep,
    fence,
    angled,
    line,
    // Where something loose from the place's own list usually stands: loose(THINGS)('snowman', 3, 4). Its group is the
    // first word of its name in the list.
    loose: (things) => (id, x, z, dir = 0, y = 0) => put(id.split('-')[0], things[id].make, x, z, dir, y),
    // The finished map. more: id, where, things, spawn, cams, and what else a map can have (see map.js).
    map: (more) => ({
      size: [W, D],
      height: H,
      parts: m.parts,
      far: m.far,
      solid: m.solid,
      usual: m.usual,
      rooms: rooms.map(({ id, name, x0, x1, z0, z1, busy = false, open = false, ceiling }) => ({ id, name, x0, x1, z0, z1, busy, open, ...(ceiling && { ceiling }) })),
      doors,
      ...more,
    }),
  };
}
