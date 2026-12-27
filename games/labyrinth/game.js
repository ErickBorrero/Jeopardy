// Labyrinth rules: building a fair maze, moving through it, and scoring. No screens here.
//
// The maze is a square grid with a 3×3 room in the middle. It's the same after a quarter turn,
// so every entrance has exactly the same walk to the center, just facing another way.
// Directions: 0 north (up on the map), 1 east, 2 south, 3 west.

export const DX = [0, 1, 0, -1];
export const DY = [-1, 0, 1, 0];
// A color for every game piece from the join screen (shared/phones/pawns.js), in the order computer players get them. The black
// piece is gray in here, because black can't be seen on the map.
export const COLORS = { red: '#ff4d5e', sky: '#3fa9ff', yellow: '#ffd23f', green: '#4be08a', purple: '#c77dff', orange: '#ff9a3c', teal: '#3fe6e0', pink: '#ff86c8', white: '#f4f4f4', lime: '#b6e34b', black: '#79818c', brown: '#a87444' };
export const MAX_PLAYERS = 12;

// maze: { n, open: one hex digit per cell (bit d set: you can walk that way), gates: [{ x, y, side }] }
export const isOpen = (maze, x, y, d) => ((parseInt(maze.open[y * maze.n + x], 16) >> d) & 1) === 1;
export const inRoom = (n, x, y) => Math.abs(x - (n - 1) / 2) <= 1 && Math.abs(y - (n - 1) / 2) <= 1;

const shuffle = (list, rng) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// The four copies of a passage (cell + direction) under quarter turns.
function quarterTurns(n, x, y, d) {
  const out = [];
  for (let k = 0; k < 4; k++) {
    out.push([x, y, d]);
    [x, y, d] = [n - 1 - y, x, (d + 1) % 4];
  }
  return out;
}
function setPassage(open, n, x, y, d, on) {
  for (const [a, b, e] of quarterTurns(n, x, y, d)) {
    const i = b * n + a;
    const j = (b + DY[e]) * n + a + DX[e];
    const back = (e + 2) % 4;
    if (on) {
      open[i] |= 1 << e;
      open[j] |= 1 << back;
    } else {
      open[i] &= ~(1 << e);
      open[j] &= ~(1 << back);
    }
  }
}
const encode = (open) => [...open].map((v) => v.toString(16)).join('');
const decode = (maze) => Uint8Array.from(maze.open, (c) => parseInt(c, 16));

// Steps from every cell to the nearest goal cell (-1: can't get there).
export function distances(maze, goals) {
  const { n } = maze;
  const open = decode(maze);
  const dist = new Int16Array(n * n).fill(-1);
  const queue = goals.map(([x, y]) => y * n + x);
  queue.forEach((i) => (dist[i] = 0));
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q];
    for (let d = 0; d < 4; d++) {
      if (!((open[i] >> d) & 1)) continue;
      const j = i + DX[d] + DY[d] * n;
      if (dist[j] < 0) {
        dist[j] = dist[i] + 1;
        queue.push(j);
      }
    }
  }
  return dist;
}
export function goalCells(maze, mode) {
  if (mode === 'escape') return maze.gates.map((g) => [g.x, g.y]);
  const c = (maze.n - 1) / 2;
  const out = [];
  for (let y = c - 1; y <= c + 1; y++) for (let x = c - 1; x <= c + 1; x++) out.push([x, y]);
  return out;
}
export const isGoal = (maze, mode, x, y) => (mode === 'escape' ? maze.gates.some((g) => g.x === x && g.y === y) : inRoom(maze.n, x, y));

// What someone who made it looks at: the cup, or out through their doorway.
export function finishView(maze, mode, x, y) {
  const c = (maze.n - 1) / 2;
  if (mode !== 'escape') return [c, c];
  const g = maze.gates.find((e) => e.x === x && e.y === y);
  return g ? [x + DX[g.side], y + DY[g.side]] : [c, c];
}

function buildOnce(n, loops, rng) {
  const open = new Uint8Array(n * n);
  const c = (n - 1) / 2;
  const inside = (x, y) => x >= 0 && y >= 0 && x < n && y < n;
  for (let y = c - 1; y <= c + 1; y++)
    for (let x = c - 1; x <= c + 1; x++)
      for (let d = 0; d < 4; d++) if (inRoom(n, x + DX[d], y + DY[d])) open[y * n + x] |= 1 << d;

  // One winding passage tree, grown from the room and copied by quarter turns as it grows.
  const seen = new Uint8Array(n * n);
  const mark = (x, y) => quarterTurns(n, x, y, 0).forEach(([a, b]) => (seen[b * n + a] = 1));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (inRoom(n, x, y)) seen[y * n + x] = 1;
  const doorX = c - 1 + Math.floor(rng() * 3);
  setPassage(open, n, doorX, c - 1, 0, true);
  mark(doorX, c - 2);
  const stack = [[doorX, c - 2]];
  while (stack.length) {
    // Mostly keep digging from the newest cell (long winding halls), sometimes branch off earlier.
    const at = rng() < 0.85 ? stack.length - 1 : Math.floor(rng() * stack.length);
    const [x, y] = stack[at];
    const d = shuffle([0, 1, 2, 3], rng).find((e) => inside(x + DX[e], y + DY[e]) && !seen[(y + DY[e]) * n + x + DX[e]]);
    if (d == null) {
      stack.splice(at, 1);
      continue;
    }
    setPassage(open, n, x, y, d, true);
    mark(x + DX[d], y + DY[d]);
    stack.push([x + DX[d], y + DY[d]]);
  }
  // A few extra openings, so there's more than one way around.
  for (let k = 0, tries = 0; k < loops && tries < 400; tries++) {
    const x = Math.floor(rng() * n);
    const y = Math.floor(rng() * n);
    const d = Math.floor(rng() * 4);
    if (!inside(x + DX[d], y + DY[d]) || inRoom(n, x, y) || inRoom(n, x + DX[d], y + DY[d])) continue;
    if ((open[y * n + x] >> d) & 1) continue;
    setPassage(open, n, x, y, d, true);
    k++;
  }
  return { n, open: encode(open), gates: [] };
}

// size: { cells, path (how long the walk should be), loops }. Tries many and keeps the best fit.
// Two entrances on each side: the first four match exactly; the second four are as close as possible.
export function makeMaze(size, rng = Math.random) {
  const n = size.cells;
  let best = null;
  for (let t = 0; t < 200; t++) {
    const maze = buildOnce(n, size.loops, rng);
    const dist = distances(maze, goalCells(maze, 'center'));
    for (let a = 1; a < n - 1; a++) {
      for (let b = 1; b < n - 1; b++) {
        if (Math.abs(a - b) < 4) continue;
        const score = Math.abs(dist[a] - size.path) + 6 * Math.abs(dist[a] - dist[b]);
        if (!best || score < best.score) best = { score, maze, a, b };
      }
    }
    if (best.score <= 2) break;
  }
  const gates = [best.a, best.b].flatMap((x) => quarterTurns(n, x, 0, 0).map(([gx, gy, side]) => ({ x: gx, y: gy, side })));
  return { ...best.maze, gates };
}

// Where everyone starts. Up to four players get identical walks; up to eight get their own entrance.
export function startSpots(maze, mode, count, rng = Math.random) {
  if (mode === 'escape') {
    const c = (maze.n - 1) / 2;
    const dirs = shuffle([0, 1, 2, 3], rng);
    return Array.from({ length: count }, (_, i) => ({ x: c, y: c, d: dirs[i % 4] }));
  }
  const order = [...shuffle([0, 1, 2, 3], rng), ...shuffle([4, 5, 6, 7], rng)];
  const spots = Array.from({ length: count }, (_, i) => {
    const g = maze.gates[order[i % 8]];
    const inward = (g.side + 2) % 4;
    const d = [inward, (inward + 1) % 4, (inward + 3) % 4].find((e) => isOpen(maze, g.x, g.y, e)) ?? inward;
    return { x: g.x, y: g.y, d };
  });
  return shuffle(spots, rng);
}

// Is this a legal move? Turning on the spot, or one step through an opening.
export function canMove(maze, from, to) {
  if (![to.x, to.y, to.d].every(Number.isInteger) || to.d < 0 || to.d > 3) return false;
  if (to.x === from.x && to.y === from.y) return true;
  const d = [0, 1, 2, 3].find((e) => from.x + DX[e] === to.x && from.y + DY[e] === to.y);
  return d != null && isOpen(maze, from.x, from.y, d);
}

// The labyrinth shifts: one wall drops and another rises (on every side alike, so it stays fair).
// Everyone can still reach the goal, and nothing moves right next to a player.
export function shiftWalls(maze, mode, players, rng = Math.random) {
  const { n } = maze;
  const goals = goalCells(maze, mode);
  const before = distances(maze, goals);
  const near = (x, y) => players.some((p) => Math.abs(p.x - x) + Math.abs(p.y - y) <= 1);
  const inner = [];
  const now = decode(maze);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      for (const d of [1, 2]) {
        const a = x + DX[d];
        const b = y + DY[d];
        if (a >= n || b >= n || inRoom(n, x, y) || inRoom(n, a, b)) continue;
        if (quarterTurns(n, x, y, d).some(([p, q, e]) => near(p, q) || near(p + DX[e], q + DY[e]))) continue;
        inner.push([x, y, d, (now[y * n + x] >> d) & 1]);
      }
  const opened = inner.filter((e) => e[3]);
  const closed = inner.filter((e) => !e[3]);
  if (!opened.length || !closed.length) return null;
  let best = null;
  for (let t = 0; t < 160; t++) {
    const o = opened[Math.floor(rng() * opened.length)];
    const c = closed[Math.floor(rng() * closed.length)];
    const open = Uint8Array.from(now);
    setPassage(open, n, o[0], o[1], o[2], false);
    setPassage(open, n, c[0], c[1], c[2], true);
    const next = { ...maze, open: encode(open) };
    const dist = distances(next, goals);
    if (dist.some((v) => v < 0)) continue;
    const change = players.map((p) => dist[p.y * n + p.x] - before[p.y * n + p.x]);
    if (change.some((v) => v > 14)) continue; // annoying, not cruel
    const score = change.reduce((s, v) => s + Math.abs(v), 0) + rng();
    if (!best || score > best.score) best = { score, next };
  }
  return best?.next ?? null;
}

// The next step toward the goal from a cell, as a direction (the 🧭 hint).
export function nextStep(maze, dist, x, y) {
  const here = dist[y * maze.n + x];
  return [0, 1, 2, 3].find((d) => isOpen(maze, x, y, d) && dist[(y + DY[d]) * maze.n + x + DX[d]] === here - 1) ?? null;
}

// A computer explorer: wanders into halls it hasn't seen, with a hunch about the right way.
export function botMove(maze, dist, bot, rng = Math.random) {
  const { x, y, d } = bot;
  const visits = (e) => bot.seen[(y + DY[e]) * maze.n + x + DX[e]] ?? 0;
  const ways = [0, 1, 2, 3].filter((e) => isOpen(maze, x, y, e));
  const good = nextStep(maze, dist, x, y);
  const want = ways
    .map((e) => ({ e, s: visits(e) * 3 + (e === (d + 2) % 4 ? 2 : 0) + (e === good ? -0.25 : 0) + rng() }))
    .sort((a, b) => a.s - b.s)[0].e;
  if (want !== d) return { x, y, d: (want - d + 4) % 4 === 3 ? (d + 3) % 4 : (d + 1) % 4, want };
  return { x: x + DX[d], y: y + DY[d], d };
}

// Points for a round: by finishing order; nothing for those still lost when time runs out.
export const pointsFor = (table, place) => table[place] ?? 1;

// Players from closest to the goal to furthest; finishers first, in order.
export function standings(dist, n, live, finish) {
  const rest = live.map((p, i) => ({ i, left: dist[p.y * n + p.x] })).filter((p) => !finish.includes(p.i));
  rest.sort((a, b) => a.left - b.left);
  return [...finish.map((i) => ({ i, left: 0 })), ...rest];
}
