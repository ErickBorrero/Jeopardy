// Where the light ends: lines along the edge of the lit cells (grid.js), smoothed so they aren't a staircase.
import { CELL, GW, GH } from './grid.js';

const SIDES = { 1: 'LT', 2: 'TR', 3: 'LR', 4: 'RB', 5: 'LTRB', 6: 'TB', 7: 'LB', 8: 'BL', 9: 'BT', 10: 'TRBL', 11: 'BR', 12: 'RL', 13: 'RT', 14: 'TL' };

// Returns lines of points, in board units.
export function edgesOf(grid) {
  const lit = (i, j) => i >= 0 && j >= 0 && i < GW && j < GH && grid[j * GW + i];
  const next = new Map();
  const starts = [];
  const ends = new Set();
  for (let j = -1; j < GH; j++)
    for (let i = -1; i < GW; i++) {
      const around = (lit(i, j) ? 1 : 0) | (lit(i + 1, j) ? 2 : 0) | (lit(i + 1, j + 1) ? 4 : 0) | (lit(i, j + 1) ? 8 : 0);
      const at = { T: [i + 1, j + 0.5], R: [i + 1.5, j + 1], B: [i + 1, j + 1.5], L: [i + 0.5, j + 1] };
      const sides = SIDES[around] ?? '';
      for (let k = 0; k < sides.length; k += 2) {
        const [a, b] = [at[sides[k]], at[sides[k + 1]]];
        next.set(a.join(), b);
        starts.push(a);
        ends.add(b.join());
      }
    }
  const used = new Set();
  const lines = [];
  for (const start of [...starts.filter((p) => !ends.has(p.join())), ...starts]) {
    if (used.has(start.join())) continue;
    let line = [start];
    for (let p = start; next.has(p.join()) && !used.has(p.join()); line.push(p)) {
      used.add(p.join());
      p = next.get(p.join());
    }
    if (line.length < 5) continue;
    for (let r = 0; r < 4; r++)
      line = line.map((p, i) => {
        const [a, b] = [line[i - 1], line[i + 1]];
        return a && b ? [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4] : p;
      });
    lines.push(line.map(([x, y]) => [x * CELL, y * CELL]));
  }
  return lines;
}
