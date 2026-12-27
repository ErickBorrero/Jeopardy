// Where somebody can get to by jumping, for the checks of the places. It's really tried, with the game's own walk(): from
// everywhere, in every direction.
import { groundAt, walk } from '../shared/hideseek/map.js';
import { gridOf } from '../shared/hideseek/paths.js';

// The same place, with only what's near a spot in it. (Otherwise this takes minutes.)
export function around(map, square, more) {
  const made = {};
  return (x, z) => {
    const [i, j] = [Math.floor(x / square), Math.floor(z / square)];
    return (made[`${i} ${j}`] ??= { ...map, solid: map.solid.filter((b) => b[0] < (i + 1) * square + more && b[3] > i * square - more && b[2] < (j + 1) * square + more && b[5] > j * square - more) });
  };
}

// who: { tall, r, up } like walk() wants it. Returns every spot they get to: [{ x, y, z, high, home }]. high: how high up they are at
// the top of a jump from there. home: can they get back to where everybody starts?
export function climb(map, who, speed) {
  const [at, wide] = [around(map, 0.5, 0.45), around(map, 1, 1.5)];
  const step = (p, vx, vz, jump = false) => walk(at(p.x, p.z), p, vx, vz, 0.03, { ...who, jump });
  const landed = (p) => !p.vy && Math.abs(p.y - groundAt(at(p.x, p.z), p.x, p.y, p.z, who.r)) < 0.001;
  const spots = new Map();
  const queue = [];
  const reach = (p, from) => {
    const key = [p.x * 4, p.y * 20, p.z * 4].map(Math.round).join();
    if (!spots.has(key)) {
      spots.set(key, { x: p.x, y: p.y, z: p.z, home: !from, before: [] });
      queue.push(spots.get(key));
    }
    if (from) spots.get(key).before.push(from);
  };
  const g = gridOf(map);
  g.cells.forEach((c) => reach({ x: g.at(c)[0], y: 0, z: g.at(c)[1] }));
  for (let q = 0; q < queue.length; q++) {
    const from = queue[q];
    const top = { ...from, vy: 0 };
    for (step(top, 0, 0, true); top.vy > 0; ) step(top, 0, 0);
    from.high = top.y;
    // In the middle of an empty floor there's nothing to jump onto.
    if (from.y < 0.01 && !wide(from.x, from.z).solid.some((b) => b[4] > 0.24 && b[0] < from.x + 1.2 && b[3] > from.x - 1.2 && b[2] < from.z + 1.2 && b[5] > from.z - 1.2)) {
      from.home = true;
      continue;
    }
    for (let k = 0; k < 8; k++) {
      const [vx, vz] = [Math.cos((k * Math.PI) / 4) * speed, Math.sin((k * Math.PI) / 4) * speed];
      // A jump, and a few steps
      for (const jump of [true, false]) {
        const p = { x: from.x, y: from.y, z: from.z, vy: 0 };
        step(p, vx, vz, jump);
        for (let n = 0; n < (jump ? 60 : 3) && !(jump && landed(p)); n++) step(p, vx, vz);
        for (let n = 0; n < 60 && !landed(p); n++) step(p, 0, 0);
        reach(p, from);
      }
    }
  }
  // And back again
  const home = queue.filter((s) => s.home);
  for (let k = 0; k < home.length; k++) home[k].before.forEach((s) => !s.home && ((s.home = true), home.push(s)));
  return queue;
}
