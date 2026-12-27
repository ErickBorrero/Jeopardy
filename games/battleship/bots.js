// The computer captains. They only use what a player in their seat would know: publicView() and
// their own radar.
import { alive, area, goodGuesses, ordersOf, powerLeft, publicView, shipCells, SHIPS, taken } from './game.js';

const pick = (list) => list[Math.floor(Math.random() * list.length)];

// For every square, how many ways the ships still afloat could be lying across it.
export function chances(side, n, scans = []) {
  const p = new Float64Array(n * n);
  const sunk = new Set(side.ships.filter((s) => s.sunk).flatMap((s) => shipCells(s, n)));
  const clear = new Set(scans.filter((s) => s.count === 0).flatMap((s) => area(n, 'radar', s.cell)));
  const known = (c) => side.shots[c] === 'm' || sunk.has(c) || (side.shots[c] === '.' && clear.has(c));
  for (const { type, sunk: down } of side.ships) {
    if (down) continue;
    const { len } = SHIPS[type];
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++)
        for (const v of [false, true]) {
          if ((v ? y : x) + len > n) continue;
          const cells = shipCells({ type, x, y, v }, n);
          if (cells.some(known)) continue;
          const hits = cells.filter((c) => side.shots[c] === 'h').length;
          for (const c of cells) if (side.shots[c] === '.') p[c] += hits ? 40 ** hits : 1;
        }
  }
  for (const s of scans) {
    const cells = area(n, 'radar', s.cell).filter((c) => side.shots[c] === '.');
    const found = area(n, 'radar', s.cell).filter((c) => side.shots[c] === 'h').length;
    if (s.count > found) cells.forEach((c) => (p[c] *= 1 + (3 * (s.count - found)) / Math.max(1, cells.length)));
  }
  return p;
}

// skill: easy | normal | hard. Returns { to, kind, cell, dir }.
export function botOrder(g, me, skill = 'normal') {
  const view = publicView(g);
  const { n } = g;
  const mine = g.sides[me];
  const foes = alive(g).filter((i) => i !== me);
  // Finish what's burning first; otherwise anyone.
  const wounded = foes.filter((i) => goodGuesses(view.sides[i], n).length);
  const to = wounded.length && Math.random() < { easy: 0.4, normal: 0.7, hard: 0.9 }[skill] ? pick(wounded) : pick(foes);
  const side = view.sides[to];
  // Not where another shot of this team is already going.
  const ours = taken(g, me, to);
  const open = [...side.shots].map((x, c) => (x === '.' && !ours.has(c) ? c : -1)).filter((c) => c >= 0);
  const near = goodGuesses(side, n).filter((c) => !ours.has(c));
  // Scorched Earth has to be the next shot.
  if (powerLeft(g, me, 'scorched') > 0) {
    const lines = foes.flatMap((i) => {
      const p = skill === 'easy' ? null : chances(view.sides[i], n, mine.scans.filter((s) => s.to === i));
      return Array.from({ length: n }, (_, k) => [{ cell: k, dir: 'col' }, { cell: k * n, dir: 'row' }]).flat().map((l) => {
        const cells = area(n, 'scorched', l.cell, l.dir).filter((c) => view.sides[i].shots[c] === '.');
        return { to: i, kind: 'scorched', ...l, score: !cells.length ? -1 : p ? cells.reduce((t, c) => t + p[c], 0) / p.reduce((t, x) => t + x, 0) : Math.random() };
      });
    });
    const { score, ...order } = lines.reduce((b, l) => (l.score > b.score ? l : b));
    if (score >= 0) return order;
  }
  if (skill === 'easy') return { to, kind: 'shot', cell: near.length && Math.random() < 0.6 ? pick(near) : pick(open) };

  const p = chances(side, n, mine.scans.filter((s) => s.to === to));
  const sum = (cells) => cells.reduce((t, c) => t + p[c], 0);
  const best = (list, score) => list.reduce((b, c) => (score(c) > score(b) ? c : b), list[0]);
  const has = (k) => powerLeft(g, me, k) > 0 && (k === 'bomb' || !ordersOf(g, me).some((o) => o.kind === k));
  if (mine.gift || (g.round > 2 && Math.random() < 0.3)) {
    if (has('bomb') && near.length) return { to, kind: 'bomb', cell: best(open, (c) => sum(area(n, 'bomb', c))) };
    if (has('radar') && !near.length) return { to, kind: 'radar', cell: best(open, (c) => sum(area(n, 'radar', c)) * (0.8 + Math.random() * 0.4)) };
    if (has('torpedo') && !near.length) {
      const lines = Array.from({ length: n }, (_, i) => [{ cell: i, dir: 'col' }, { cell: i * n, dir: 'row' }]).flat().filter((l) => area(n, 'torpedo', l.cell, l.dir).some((c) => side.shots[c] === '.' && !ours.has(c)));
      if (lines.length) return { to, kind: 'torpedo', ...best(lines, (l) => sum(area(n, 'torpedo', l.cell, l.dir))) };
    }
  }
  const ranked = open.sort((a, b) => p[b] - p[a] || Math.random() - 0.5);
  // Normal: a sensible guess, not always the very best one.
  const top = near.length ? 1 : skill === 'hard' ? 2 : Math.max(3, Math.floor(ranked.length * 0.35));
  return { to, kind: 'shot', cell: pick(ranked.slice(0, Math.max(1, top))) };
}
