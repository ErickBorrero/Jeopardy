// Bingo rules: no screens, sounds or randomness in here.
//
// phase: howto → play ⇄ win (someone got it; the calling stops) → over
// places: how many can win (as many as there are players when it's played until everyone finishes).
// players: [{ name, phone, help, number, cells }]. A player without a phone uses a printed card,
//   so they have no number or cells here: the host checks their card by its number.
// marks: one list of square indexes per player. winners: [{ player, name, place, cells, marks, line, number }]
// check: a printed card the host is looking at: { number, player, cells, hit, line }

const ROWS = [0, 1, 2, 3, 4].map((r) => [0, 1, 2, 3, 4].map((c) => r * 5 + c));
const COLS = [0, 1, 2, 3, 4].map((c) => [0, 1, 2, 3, 4].map((r) => r * 5 + c));
const DIAGS = [[0, 6, 12, 18, 24], [4, 8, 12, 16, 20]];
const ALL = Array.from({ length: 25 }, (_, i) => i);
const FREE = 12;

// Each pattern: any one of its `lines` wins. show: what the little picture of it lights up.
export const PATTERNS = {
  line: { name: 'Any line', text: 'Five in a row: across, down or corner to corner', lines: [...ROWS, ...COLS, ...DIAGS], show: ROWS[1] },
  corners: { name: 'Four corners', text: 'All four corners of your card', lines: [[0, 4, 20, 24]], show: [0, 4, 20, 24] },
  x: { name: 'Big X', text: 'Both lines from corner to corner', lines: [[...new Set(DIAGS.flat())]], show: DIAGS.flat() },
  frame: { name: 'Picture frame', text: 'Every square around the edge', lines: [ALL.filter((i) => i < 5 || i > 19 || i % 5 === 0 || i % 5 === 4)], show: ALL.filter((i) => i < 5 || i > 19 || i % 5 === 0 || i % 5 === 4) },
  blackout: { name: 'Blackout', text: 'The whole card!', lines: [ALL], show: ALL },
};
const linesOf = (key) => (PATTERNS[key] ?? PATTERNS.line).lines;

// The squares of a finished pattern, or null.
export function winningLine(pattern, marks) {
  const on = new Set([...marks, FREE]);
  return linesOf(pattern).find((line) => line.every((i) => on.has(i))) ?? null;
}
// How many more squares this card needs.
export function toGo(pattern, marks) {
  const on = new Set([...marks, FREE]);
  return Math.min(...linesOf(pattern).map((line) => line.filter((i) => !on.has(i)).length));
}

// 0 → '1st', 1 → '2nd', 3 → '4th', 20 → '21st'
export const placeName = (i) => {
  const n = i + 1;
  const teen = n % 100 > 10 && n % 100 < 14;
  return `${n}${(!teen && ['th', 'st', 'nd', 'rd'][n % 10]) || 'th'}`;
};

// players: [{ name, phone, help, number, cells }]; order: every item id, shuffled.
export function startGame({ players, set, pattern, places, everyone = false, order, series = {}, phase = 'howto' }) {
  return { v: 1, phase, set, pattern, places, everyone, players, order, calls: 0, marks: players.map(() => []), winners: [], check: null, series };
}

export const calledIds = (g) => g.order.slice(0, g.calls);
export const hasWon = (g, player) => g.winners.some((w) => w.player === player);
// Are there prizes left, and anyone left to win them?
export const moreToWin = (g) => g.winners.length < g.places && g.players.some((_, i) => !hasWon(g, i));

function addWinner(g, w) {
  const winners = [...g.winners, { ...w, place: g.winners.length }];
  // Tonight's tally counts first places.
  const series = winners.length === 1 ? { ...g.series, [w.name]: (g.series[w.name] ?? 0) + 1 } : g.series;
  return { ...g, phase: 'win', winners, series, check: null };
}

export function reduce(g, a) {
  switch (a.type) {
    case 'begin':
      return g.phase === 'howto' ? { ...g, phase: 'play' } : g;
    case 'call':
      return g.phase === 'play' && !g.check && g.calls < g.order.length ? { ...g, calls: g.calls + 1 } : g;
    case 'uncall': {
      // Take back the last call, and the marks people already put on it.
      if (g.phase !== 'play' || g.check || !g.calls) return g;
      const id = g.order[g.calls - 1];
      return { ...g, calls: g.calls - 1, marks: g.marks.map((m, p) => m.filter((i) => g.players[p].cells?.[i] !== id)) };
    }
    case 'mark': {
      // Only squares that were called. People who just missed a win can keep marking during the cheering.
      const id = g.players[a.player]?.cells?.[a.cell];
      if (!['play', 'win'].includes(g.phase) || !id || hasWon(g, a.player)) return g;
      if (g.marks[a.player].includes(a.cell) || !calledIds(g).includes(id)) return g;
      return { ...g, marks: g.marks.map((m, p) => (p === a.player ? [...m, a.cell] : m)) };
    }
    case 'claim': {
      // BINGO! from a phone. First to press it takes the next place.
      const p = g.players[a.player];
      if (!['play', 'win'].includes(g.phase) || !p?.cells || hasWon(g, a.player) || g.winners.length >= g.places) return g;
      const line = winningLine(g.pattern, g.marks[a.player]);
      if (!line) return g;
      return addWinner(g, { player: a.player, name: p.name, number: p.number, cells: p.cells, marks: g.marks[a.player], line });
    }
    case 'check': {
      // A printed card: light up everything that's been called on it.
      if (!['play', 'win'].includes(g.phase) || g.winners.length >= g.places) return g;
      const called = new Set(calledIds(g));
      const hit = ALL.filter((i) => a.cells[i] && called.has(a.cells[i]));
      const player = g.players[a.player] && !g.players[a.player].cells && !hasWon(g, a.player) ? a.player : null;
      return { ...g, check: { number: a.number, player, cells: a.cells, hit, line: winningLine(g.pattern, hit), toGo: toGo(g.pattern, hit) } };
    }
    case 'closeCheck':
      return g.check ? { ...g, check: null } : g;
    case 'acceptCheck': {
      const c = g.check;
      if (!c?.line || g.winners.some((w) => w.number === c.number)) return g;
      return addWinner(g, { player: c.player, name: g.players[c.player]?.name ?? `Card ${c.number}`, number: c.number, cells: c.cells, marks: c.hit, line: c.line });
    }
    case 'help':
      // 🧒 Help on or off for one player, also in the middle of a game.
      return g.players[a.player]?.cells ? { ...g, players: g.players.map((p, i) => (i === a.player ? { ...p, help: !p.help } : p)) } : g;
    case 'resume':
      if (g.phase !== 'win') return g;
      return { ...g, phase: moreToWin(g) ? 'play' : 'over', check: null };
    case 'end':
      return ['play', 'win'].includes(g.phase) ? { ...g, phase: 'over', check: null } : g;
    default:
      return g;
  }
}

// What every phone may see (nobody's card is in here).
export function publicView(g) {
  if (!g) return null;
  return {
    phase: g.phase,
    set: g.set,
    pattern: g.pattern,
    places: g.places,
    called: calledIds(g),
    total: g.order.length,
    winners: g.winners.map(({ player, name, place }) => ({ player, name, place })),
    players: g.players.map((p, i) => ({ name: p.name, phone: p.phone, toGo: p.cells ? toGo(g.pattern, g.marks[i]) : null, won: hasWon(g, i) })),
    open: g.winners.length < g.places,
  };
}
