// The computer players. A computer child walks in the dark like everybody else, and a computer Seeker only knows what the TV
// shows: the hiding places, who's frozen, and where fireflies went out.
import config from './config.json';
import * as G from './game.js';
import { hides } from './board.js';
import { CELL, GH, GW } from './grid.js';
import { shineAt } from './light.js';
import { POND, RING, UNITS, inPond, leap, lit, mapFor, roomFor } from './place.js';

const N = GW * GH;
const X = Float32Array.from({ length: N }, (_, k) => ((k % GW) + 0.5) * CELL);
const Y = Float32Array.from({ length: N }, (_, k) => (((k / GW) | 0) + 0.5) * CELL);
const cellOf = (p) => Math.min(GH - 1, Math.max(0, ((p.z * UNITS) / CELL) | 0)) * GW + Math.min(GW - 1, Math.max(0, ((p.x * UNITS) / CELL) | 0));
const spotOf = (k) => ({ x: X[k] / UNITS, z: Y[k] / UNITS });
const METER = UNITS / CELL; // cells in a meter
const wet = Uint8Array.from({ length: N }, (_, k) => (inPond(spotOf(k), -0.15) ? 1 : 0));

// Where there's a tree or water in the way
const walls = {};
const wallsFor = (who) => (walls[who === 'frog'] ??= Uint8Array.from({ length: N }, (_, k) => (roomFor(mapFor(who), spotOf(k)) ? 0 : 1)));

// How far it is to everywhere from here, in cells, without going through light. fly: one flight on the way, over anything, which takes fewer steps.
// { dist, way(k): the spots to walk past }
const STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
export function reach(shine, wall, k0, { max = Infinity, fly = false } = {}) {
  // Three layers of the forest: not flown yet, in the air, and landed again
  const L = fly ? 3 : 1;
  const d = new Float32Array(L * N).fill(Infinity);
  const back = new Int32Array(L * N).fill(-1);
  d[k0] = 0;
  const buckets = [[k0]];
  for (let q = 0; q < buckets.length; q++)
    for (const s of buckets[q] ?? []) {
      if (Math.floor(d[s]) !== q) continue;
      const layer = (s / N) | 0;
      const k = s % N;
      const [i, j] = [k % GW, (k / GW) | 0];
      for (const [di, dj, c] of STEPS) {
        const [ni, nj] = [i + di, j + dj];
        if (ni < 0 || nj < 0 || ni >= GW || nj >= GH) continue;
        const m = nj * GW + ni;
        const go = (to, nd) => {
          const t = to * N + m;
          if (nd > max || nd >= d[t] - 1e-4) return;
          d[t] = nd;
          back[t] = s;
          (buckets[Math.floor(nd)] ??= []).push(t);
        };
        const free = !shine[m] && !wall[m];
        if (fly && layer < 2) go(1, d[s] + c * config.bat.cost);
        if (layer === 1) {
          if (free) go(2, d[s] + c * config.bat.cost);
          continue;
        }
        const [a, b] = [j * GW + ni, nj * GW + i];
        if (free && !(di && dj && (shine[a] || shine[b] || wall[a] || wall[b]))) go(layer, d[s] + c);
      }
    }
  const best = (k) => (fly && d[2 * N + k] < d[k] ? 2 * N + k : k);
  const dist = fly ? Float32Array.from({ length: N }, (_, k) => d[best(k)]) : d;
  const way = (k) => {
    const out = [];
    for (let s = best(k); s !== -1 && s !== k0; s = back[s]) out.push({ ...spotOf(s % N), air: ((s / N) | 0) === 1 });
    return out.reverse();
  };
  return { dist, way };
}

// How likely it is that the light can land on every cell in the Seeker's next turn, if the Seeker wants it to: 0 to 1.
const CHANCE = Array.from({ length: 13 }, (_, n) => (n < 2 ? 1 : Array.from({ length: 13 }, (_, v) => (v >= n && v >= 2 ? 6 - Math.abs(7 - v) : 0)).reduce((a, b) => a + b) / 36)); // to roll at least n
let last = {};
export function riskOf({ at, prev, settings: { light } }) {
  const key = [at, prev, light].join();
  if (last.key === key) return last.risk;
  const risk = new Float32Array(N);
  const seen = new Set();
  let edge = [[at, prev]];
  const been = new Set();
  for (let n = 1; n <= 12; n++) {
    const next = [];
    for (const [a, p] of edge)
      for (const o of G.waysFrom(a, p, n === 1)) {
        if (been.has(`${o},${a}`)) continue;
        been.add(`${o},${a}`);
        next.push([o, a]);
        if (seen.has(o)) continue;
        seen.add(o);
        for (const k of shineAt(o, light).list) if (!risk[k]) risk[k] = CHANCE[n];
      }
    edge = next;
  }
  last = { key, risk };
  return risk;
}
// ---------------------------------------------------------------- a computer child

const ring = hides.map((h) => {
  const out = [];
  for (let k = 0; k < N; k++) if (Math.hypot(X[k] - h.x, Y[k] - h.y) < h.r + RING - 5) out.push(k);
  return out;
});

function plan(m, i) {
  const { g, kids } = m;
  const me = kids[i];
  const who = g.is[i];
  const lights = shineAt(g.at, g.settings.light).on;
  const shine = who === 'frog' ? lights.map((on, k) => (wet[k] ? 0 : on)) : lights;
  const wall = wallsFor(who);
  const max = (g.budget[i] - me.walked - 0.1) * METER;
  const k0 = cellOf(me);
  const mine = reach(shine, wall, k0, { fly: who === 'bat' && !G.rest(g, i) });
  const risk = riskOf(g);
  // Now and then they forget to look where the lantern could go.
  const brave = m.random() < 0.25;
  const others = kids.map((k, j) => (k && j !== i ? cellOf(k) : -1)).filter((k) => k >= 0);
  // The best spot to end up at: as close as possible to what I want, out of the lantern's way, and not on top of anybody.
  const stop = (from, most, want) => {
    let best = k0;
    let least = Infinity;
    for (let k = 0; k < N; k++) {
      if (!(from.dist[k] <= most)) continue;
      const safe = brave || (wet[k] && G.canDive(g, i));
      let cost = want(k) + (safe ? 0 : risk[k] * 60);
      if (cost >= least) continue;
      if (others.some((o) => Math.hypot(X[o] - X[k], Y[o] - Y[k]) < 13)) cost += 40;
      if (cost < least) [least, best] = [cost, k];
    }
    return best;
  };
  const away = (k, x, y) => Math.hypot(X[k] - x, Y[k] - y) / CELL;

  // 1. A frozen friend in the dark, when nobody else who's still walking is closer
  const arm = config.wake * METER - 1;
  let friend = null;
  G.kidsOf(g).forEach((j) => {
    if (!g.frozen[j]) return;
    const f = cellOf(kids[j]);
    if (shine[f]) return;
    const d = Math.min(...near(f, arm).map((k) => mine.dist[k]));
    const closer = G.freeKids(g).some((o) => o !== i && !g.done[o] && g.budget[o] > kids[o].walked && !m.minds[o]?.busy && Math.hypot(kids[o].x - kids[j].x, kids[o].z - kids[j].z) * METER - arm < d - arm * 0.2 - 6);
    if (d < Infinity && !closer && (!friend || d < friend.d)) friend = { f, d };
  });
  if (friend) {
    m.minds[i].busy = true;
    if (friend.d > max) {
      const from = reach(shine, wall, friend.f);
      return mine.way(stop(mine, max, (k) => Math.min(1e4, from.dist[k])));
    }
    const spots = near(friend.f, arm);
    const end = stop(mine, max, (k) => (spots.includes(k) ? 0 : 1e5));
    return mine.way(end);
  }

  // 2. Fireflies
  const left = G.fliesLeft(g);
  if (left.length) {
    const taken = m.minds.map((o, j) => (j !== i && !g.done[j] ? o?.fly : null));
    let best = null;
    for (const f of left) {
      if (taken.includes(f.id) && left.length > taken.filter((t) => t != null).length) continue;
      const k = cellOf(f);
      const at = who === 'wood' ? near(k, config.wood.catch * METER - 1).reduce((a, b) => (mine.dist[b] < mine.dist[a] ? b : a), k) : k;
      const d = mine.dist[at] === Infinity ? 1e4 + away(k0, X[k], Y[k]) : mine.dist[at];
      if (!best || d < best.d) best = { f, at, k, d };
    }
    m.minds[i].fly = best?.f.id;
    if (best && best.d <= max) {
      const way = mine.way(best.at);
      const rest = reach(shine, wall, best.at, { max: max - best.d });
      return [...way, ...rest.way(stop(rest, max - best.d, (k) => rest.dist[k] * 0.05))];
    }
    if (best) return mine.way(stop(mine, max, (k) => away(k, X[best.k], Y[best.k])));
  }

  // 3. The tree where everybody meets: the sign somebody put up, or else the one that's closest for whoever has the farthest to go
  let tree = g.meet?.tree;
  if (tree == null) {
    const all = G.freeKids(g).map((j) => (j === i ? mine : reach(shine, wallsFor(g.is[j]), cellOf(kids[j]))).dist);
    const worst = ring.map((r, id) => Math.max(...all.map((d) => Math.min(1e4 + away(k0, hides[id].x, hides[id].y), ...r.map((k) => d[k])))));
    tree = worst.indexOf(Math.min(...worst));
    m.set({ meet: { tree, by: i } });
    m.event('meet');
  }
  const h = hides[tree];
  const inside = ring[tree].filter((k) => mine.dist[k] <= max);
  if (inside.length) return mine.way(stop(mine, max, (k) => (inside.includes(k) ? 0 : 1e4 + away(k, h.x, h.y))));
  return mine.way(stop(mine, max, (k) => away(k, h.x, h.y)));
}
function near(k0, cells) {
  const out = [];
  const [i0, j0] = [k0 % GW, (k0 / GW) | 0];
  const n = Math.ceil(cells);
  for (let j = Math.max(0, j0 - n); j <= Math.min(GH - 1, j0 + n); j++) for (let i = Math.max(0, i0 - n); i <= Math.min(GW - 1, i0 + n); i++) if (Math.hypot(i - i0, j - j0) <= cells) out.push(j * GW + i);
  return out;
}

// The frog starts its turn in the pond: out with a leap, when that brings it a good bit closer to a firefly or the meeting place.
function hop(m, i) {
  const { g } = m;
  const me = m.kids[i];
  if (!G.canLeap(g, i) || !inPond(me)) return null;
  const tree = hides[g.meet?.tree];
  const goals = G.fliesLeft(g).length ? G.fliesLeft(g) : tree ? [{ x: tree.x / UNITS, z: tree.y / UNITS }] : [];
  const off = (p) => Math.min(...goals.map((o) => Math.hypot(o.x - p.x, o.z - p.z)));
  const all = goals.length ? Array.from({ length: 24 }, (_, k) => leap(m.grid, me, (k * Math.PI) / 12, config.frog)).filter(Boolean) : [];
  const best = all.sort((a, b) => off(a) - off(b))[0];
  return best && off(best) < off(me) - 1 ? best : null;
}

// A moment of a computer child's turn
export function walkOn(m, i, now, dt) {
  const { g } = m;
  const me = m.kids[i];
  const mind = (m.minds[i] ??= {});
  if (g.phase === 'hide') return m.done(i);
  if (!mind.way) {
    // One after the other, so that they see what the others are up to. The ones who may wake somebody start first.
    mind.at ??= now + 500 + G.kidsOf(g).filter((j) => g.players[j].bot && j < i).length * 700;
    if (now < mind.at) return;
    const to = hop(m, i);
    if (to) {
      m.set({ leap: { ...g.leap, [i]: g.turn } });
      mind.way = [{ x: to.x, z: to.z }];
      me.free = true;
      return;
    }
    mind.way = plan(m, i);
    if (m.g !== g && m.g.phase !== 'sneak') return;
  }
  let go = config.speed * dt * (me.free ? 4 : me.over ? config.bat.speed : 1);
  while (go > 0 && mind.way.length && m.g.phase === 'sneak') {
    const to = mind.way[0];
    const d = Math.hypot(to.x - me.x, to.z - me.z);
    const part = Math.min(1, d ? go / d : 1);
    if (to.air && !mind.flew) {
      mind.flew = true;
      m.set({ fly: { ...m.g.fly, [i]: g.turn } });
      m.event('fly');
    }
    go -= d;
    if (part === 1) mind.way.shift();
    me.over = Boolean(to.air || me.free || (me.over && part < 1)); // the light, until it has landed
    m.place(i, { x: me.x + (to.x - me.x) * part, z: me.z + (to.z - me.z) * part, yaw: d > 0.01 ? Math.atan2(me.x - to.x, me.z - to.z) : me.yaw, mv: 1 }, now, true);
  }
  if (mind.way.length || m.g.phase !== 'sneak') return;
  Object.assign(me, { mv: 0, over: false });
  if (me.free) {
    me.free = false;
    m.touch(i, now);
    Object.assign(mind, { way: null, at: now + 200 }); // and now it walks
    return;
  }
  // The raven's decoy calls: where nobody is, as far away from everybody as it gets
  if (g.is[i] === 'raven' && !G.pingIn(m.g) && ![m.g.decoy ?? []].flat().length) {
    const all = G.freeKids(m.g).map((j) => [m.kids[j].x * UNITS, m.kids[j].z * UNITS]);
    const areas = Array.from({ length: config.ping.cols * config.ping.rows }, (_, a) => {
      const { x, y, w, h } = G.areaBox(a);
      return all.some((p) => G.areaAt(...p) === a) ? -1 : Math.min(...all.map((p) => Math.hypot(p[0] - x - w / 2, p[1] - y - h / 2)));
    });
    const far = areas.map((d, a) => [d, a]).filter(([d]) => d >= 0).sort((p, q) => q[0] - p[0]);
    far.slice(0, config.raven.decoys).forEach(([, a]) => m.decoy(i, a));
  }
  // Something may have changed in the meantime: a friend who froze can be woken, or that was the last firefly.
  const story = `${Object.keys(m.g.frozen)}|${G.fliesLeft(m.g).length > 0}|${m.g.meet?.tree}`;
  if (mind.story !== story && m.g.budget[i] - me.walked > 1) {
    Object.assign(mind, { story, way: null, at: now + 600 });
    return;
  }
  m.done(i);
}

// ---------------------------------------------------------------- a computer Seeker

const HARD = { easy: 0.35, normal: 0.8, hard: 1 }; // how often it thinks
export function way(m) {
  const { g } = m;
  const options = g.fork ?? G.choices(g);
  if (m.random() > (HARD[g.settings.skill] ?? 0.8)) return options[Math.floor(m.random() * options.length)];
  const now = shineAt(g.at, g.settings.light).on;
  // Where might somebody be? Close to a hiding place, to where a firefly just went out, and to a frozen friend.
  const w = new Float32Array(N);
  const blob = (x, y, r, much) => {
    const l = [];
    for (let k = 0; k < N; k++) if (!now[k] && Math.hypot(X[k] - x, Y[k] - y) < r) l.push(k);
    for (const k of l) w[k] += much / l.length;
  };
  hides.forEach((h) => blob(h.x, h.y, h.r + RING, 0.25));
  (g.clues ?? []).forEach(([x, z]) => blob(x * UNITS, z * UNITS, Math.min(g.settings.steps * UNITS * 0.6, 200), 1));
  // It goes where it heard somebody. They don't get far, so that still helps a round or two later.
  const sure = g.ping?.areas.length ? [1, 0.6, 0.3][g.turn - g.ping.turn] : 0;
  if (sure) for (let k = 0; k < N; k++) w[k] *= g.ping.areas.includes(G.areaAt(X[k], Y[k])) ? 1 + 4 * sure : 1 - 0.9 * sure;
  m.kids.forEach((k, i) => k && g.frozen[i] && blob(k.x * UNITS, k.z * UNITS, 110, 0.8));
  const left = Math.min(7, g.fork ? g.roll.left : 7);
  let best = null;
  const go = (at, prev, n, first, been) => {
    if (n) return (first ? options : G.forward(at, prev)).forEach((o) => go(o, at, n - 1, false, [...been, o]));
    const seen = new Set(been.flatMap((s) => shineAt(s, g.settings.light).list));
    let worth = 0;
    seen.forEach((k) => (worth += w[k]));
    if (!best || worth > best.worth) best = { worth, first: been[0] };
  };
  go(g.at, g.prev, left, true, []);
  return best.first;
}
export { POND };
