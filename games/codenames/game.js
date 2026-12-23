// Codenames rules. Two ways to play:
//   teams: Red against Blue. Each team has a spymaster who sees the secret key and gives one-word
//          clues; the team taps cards to find its own words. Hit the assassin and you lose.
//   coop:  the whole family against the board. The spymaster role rotates every turn; find all the
//          family's words before the turns run out, and stay away from the assassins.
//
// Everything here is plain data in, plain data out (no React, no clocks, no randomness), so the
// TV, the undo button and the tests all share it. The TV picks the words and the key (makeKey) and
// passes them in with the 'deal' action.
//
// Key letters: r = red, b = blue, f = family (co-op), n = bystander, a = assassin.

export const SETS = { standard: 'Regular words', kids: 'Kids (easy words)', pictures: 'Kids (pictures)', spanish: 'Spanish (Español)' };
export const TEAM_KEYS = ['r', 'b'];
export const TEAM_NAMES = ['Red', 'Blue'];
export const SIZE = 25;
export const INF = 'inf'; // a clue for "as many as you like" (∞)

export const DEFAULTS = {
  timer: 0, // seconds for each clue and each round of guessing (0: no clock)
  turns: 8, // co-op: turns to find every family word (0: no limit)
  coop: { family: 12, assassins: 2 },
};

// A shuffled key for a new board. first: the team that goes first (it gets the extra card).
export function makeKey(mode, first = 0, rand = Math.random, coop = DEFAULTS.coop) {
  const letters = [];
  const add = (l, n) => {
    for (let i = 0; i < n; i++) letters.push(l);
  };
  if (mode === 'coop') {
    const family = Math.min(20, Math.max(5, coop.family ?? 12));
    const assassins = Math.min(3, Math.max(1, coop.assassins ?? 2));
    add('f', family);
    add('a', assassins);
    add('n', SIZE - family - assassins);
  } else {
    add(TEAM_KEYS[first], 9);
    add(TEAM_KEYS[1 - first], 8);
    add('a', 1);
    add('n', SIZE - 18);
  }
  for (let i = letters.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [letters[i], letters[j]] = [letters[j], letters[i]];
  }
  return letters;
}

const norm = (s) => String(s ?? '').trim().toLowerCase();

// How many of each key letter are still face down: { r, b, f, n, a }.
export function remaining(g) {
  const out = { r: 0, b: 0, f: 0, n: 0, a: 0 };
  (g.key ?? []).forEach((k, i) => {
    if (!g.revealed?.[i]) out[k] += 1;
  });
  return out;
}

// Who gives the clue this turn (a player index), or null if nobody is set.
export function spymasterNow(g) {
  if (!g) return null;
  return g.mode === 'coop' ? g.spy : g.spymasters?.[g.turn] ?? null;
}

// Is this player a spymaster who should see the key right now?
export function seesKey(g, player) {
  if (!g || player == null) return false;
  if (g.phase === 'over') return true;
  if (g.mode === 'coop') return player === g.spy;
  return g.spymasters?.includes(player) ?? false;
}

// May this player point at / pick cards right now? (A guesser on the team whose turn it is.)
export function canGuess(g, player) {
  if (!g || g.phase !== 'guess' || !Number.isInteger(player) || !g.players[player]) return false;
  if (player === spymasterNow(g)) return false;
  return g.mode === 'coop' || g.players[player].team === g.turn;
}

// A card's Spanish words ("Bate / Murciélago" is two), for players whose phone is in Spanish.
export const spanishWords = (c) => (c.es ? c.es.split('/').map(norm) : []);

// A clue that's one of the face-down words on the board isn't allowed.
export function clueProblem(g, word) {
  const w = norm(word);
  if (!w) return null;
  const hit = (g.board ?? []).findIndex((c, i) => !g.revealed?.[i] && (norm(c.word) === w || (c.label && norm(c.label) === w)));
  return hit >= 0 ? 'board' : null;
}

export function startGame({ mode = 'teams', players, spymasters = [null, null], set = 'standard', timer = DEFAULTS.timer, turns = DEFAULTS.turns, first = null, series = null, cfg = {} }) {
  const coop = mode === 'coop';
  return {
    v: 1,
    mode: coop ? 'coop' : 'teams',
    cfg: { coop: { ...DEFAULTS.coop, ...(cfg.coop ?? {}) } },
    players: players.map((p) => ({ name: p.name, team: coop ? 0 : p.team === 1 ? 1 : 0 })),
    spymasters: coop ? null : spymasters,
    spy: coop ? 0 : null,
    set,
    timer,
    turns: coop ? turns : 0,
    first, // null: random, 0 or 1: that team goes first
    series: series ?? [0, 0],
    phase: 'intro',
    board: null,
    key: null,
    revealed: {},
    turn: 0,
    turnNo: 0,
    clue: null,
    guessesLeft: null,
    points: {},
    endsAt: null,
    timeUp: false,
    log: [],
    winner: null, // 0 / 1 (a team), 'family' or 'board' (co-op), null while playing or ended early
    why: null, // 'found' | 'assassin' | 'turns' | 'ended'
  };
}

function newTurn(g, now) {
  return { ...g, phase: 'clue', clue: null, guessesLeft: null, points: {}, timeUp: false, endsAt: g.timer ? now + g.timer * 1000 : null };
}

function finish(g, winner, why) {
  const series = [...(g.series ?? [0, 0])];
  if (winner === 0 || winner === 1) series[winner] += 1;
  return { ...g, phase: 'over', winner, why, series, endsAt: null, points: {}, guessesLeft: null };
}

function nextTurn(g, now) {
  if (g.mode === 'coop') {
    if (g.turns && g.turnNo >= g.turns) return finish(g, 'board', 'turns');
    return newTurn({ ...g, turnNo: g.turnNo + 1, spy: (g.spy + 1) % g.players.length }, now);
  }
  return newTurn({ ...g, turnNo: g.turnNo + 1, turn: 1 - g.turn }, now);
}

const okIndex = (g, i) => Number.isInteger(i) && i >= 0 && i < (g.board?.length ?? 0);

export function reduce(g, a) {
  if (!g) return g;
  switch (a.type) {
    // The board: 25 cards ({ word, label?, emoji? }) and their key. Only from the intro screen.
    case 'deal': {
      if (g.phase !== 'intro' || !Array.isArray(a.board) || a.board.length !== SIZE || !Array.isArray(a.key) || a.key.length !== SIZE) return g;
      const first = g.mode === 'coop' ? 0 : a.first === 1 ? 1 : 0;
      return newTurn({ ...g, board: a.board, key: a.key, revealed: {}, turn: first, turnNo: 1, log: [], winner: null, why: null }, a.now);
    }
    // Who goes first (intro): null = random.
    case 'firstTeam': {
      if (g.phase !== 'intro' || g.mode === 'coop') return g;
      return { ...g, first: a.team === 0 || a.team === 1 ? a.team : null };
    }
    // The spymaster's clue: one word (optional; it's also said out loud) and a number (0–9 or ∞).
    case 'clue': {
      if (g.phase !== 'clue') return g;
      const word = String(a.word ?? '').trim().slice(0, 30);
      if (word && clueProblem(g, word)) return g;
      const n = a.number === INF ? INF : Number(a.number);
      if (n !== INF && !(Number.isInteger(n) && n >= 0 && n <= 9)) return g;
      const guessesLeft = n === INF || n === 0 ? null : n + 1;
      const clue = { word, number: n, by: spymasterNow(g), team: g.turn };
      return {
        ...g,
        phase: 'guess',
        clue,
        guessesLeft,
        points: {},
        timeUp: false,
        endsAt: g.timer ? a.now + g.timer * 1000 : null,
        log: [...g.log, { ...clue, turnNo: g.turnNo, picks: [] }],
      };
    }
    // A guesser points at a card (tap again to stop pointing). Everyone sees who's pointing where.
    case 'point': {
      if (!canGuess(g, a.player)) return g;
      const i = a.index;
      if (i != null && (!okIndex(g, i) || g.revealed[i])) return g;
      const points = { ...g.points };
      if (i == null || points[a.player] === i) delete points[a.player];
      else points[a.player] = i;
      return { ...g, points };
    }
    // Turn a card over. From a guesser's phone (player set) or from the host (no player).
    case 'pick': {
      if (g.phase !== 'guess' || !okIndex(g, a.index) || g.revealed[a.index]) return g;
      if (a.player != null && !canGuess(g, a.player)) return g;
      const i = a.index;
      const k = g.key[i];
      const revealed = { ...g.revealed, [i]: { team: g.turn, player: a.player ?? null } };
      const log = g.log.map((e, j) => (j === g.log.length - 1 ? { ...e, picks: [...e.picks, { index: i, key: k }] } : e));
      let next = { ...g, revealed, log, points: {} };
      const left = remaining(next);
      if (g.mode === 'coop') {
        if (k === 'a') return finish(next, 'board', 'assassin');
        if (left.f === 0) return finish(next, 'family', 'found');
        if (k !== 'f') return nextTurn(next, a.now);
      } else {
        const mine = TEAM_KEYS[g.turn];
        const theirs = TEAM_KEYS[1 - g.turn];
        if (k === 'a') return finish(next, 1 - g.turn, 'assassin');
        if (left[mine] === 0) return finish(next, g.turn, 'found');
        if (left[theirs] === 0) return finish(next, 1 - g.turn, 'found');
        if (k !== mine) return nextTurn(next, a.now);
      }
      // Right! Keep going, unless that was the last guess.
      if (next.guessesLeft != null) {
        next = { ...next, guessesLeft: next.guessesLeft - 1 };
        if (next.guessesLeft <= 0) return nextTurn(next, a.now);
      }
      return next;
    }
    // The team stops guessing (or the host passes the turn).
    case 'endTurn': {
      if (g.phase !== 'guess' && !(g.phase === 'clue' && a.force)) return g;
      return nextTurn(g, a.now);
    }
    // The clock: guessing time over ends the turn; clue time over just says so.
    case 'tick': {
      if (g.endsAt == null || a.now < g.endsAt) return g;
      if (g.phase === 'guess') return nextTurn(g, a.now);
      if (g.phase === 'clue') return { ...g, timeUp: true, endsAt: null };
      return g;
    }
    // Change a team's spymaster (teams) or this turn's spymaster (co-op).
    case 'setSpymaster': {
      if (g.phase === 'over' || !Number.isInteger(a.player) || !g.players[a.player]) return g;
      if (g.mode === 'coop') return { ...g, spy: a.player, points: {} };
      const team = g.players[a.player].team;
      const spymasters = [...g.spymasters];
      spymasters[team] = a.player;
      const points = { ...g.points };
      delete points[a.player];
      return { ...g, spymasters, points };
    }
    case 'end': {
      if (g.phase === 'over') return g;
      return finish(g, null, 'ended');
    }
    default:
      return g;
  }
}

// What every phone and the TV may see. The key only shows for revealed cards (all of it at the end).
export function publicView(g) {
  if (!g) return null;
  const over = g.phase === 'over';
  return {
    mode: g.mode,
    phase: g.phase,
    set: g.set,
    players: g.players,
    spymasters: g.spymasters,
    spy: g.spy,
    spymaster: spymasterNow(g),
    turn: g.turn,
    first: g.first,
    turnNo: g.turnNo,
    turns: g.turns,
    clue: g.clue,
    guessesLeft: g.guessesLeft,
    points: g.points,
    endsAt: g.endsAt,
    timeUp: g.timeUp,
    board: g.board,
    shown: g.key ? g.key.map((k, i) => (over || g.revealed[i] ? k : null)) : null,
    revealed: g.revealed,
    left: g.key ? remaining(g) : null,
    winner: g.winner,
    why: g.why,
    series: g.series,
    log: g.log.map((e) => ({ word: e.word, number: e.number, team: e.team, by: e.by, picks: e.picks })),
  };
}
