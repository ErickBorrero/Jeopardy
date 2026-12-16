// Chain Reaction rules. Everything here is a pure function of the game state, so the TV can
// save it, undo it and test it. The TV picks the chains (randomly) and passes them in.
//
// A chain is a ladder of words where each word joins the next: HOT → DOG → HOUSE → PARTY.
// The top and bottom words are given; the teams work out the ones in between.
//
// Modes
//   classic  Teams take turns. The team up picks the next word down from the top or up from the
//            bottom, a letter of it is revealed, and they say their guess out loud. The host
//            judges it. Right: points, and they go again. Wrong: the next team is up.
//            Without a host (noHost) they type the guess and the game judges it; a team gets
//            `tries` wrong guesses before the next team is up (0: until they get it or pass).
//   race     Every team plays its own chain at the same time, typing guesses on their phones.
//            They can work down from the top or up from the bottom, and switch any time.
//            Each team has its own clock. A hint (one more letter) unlocks after a few wrong
//            guesses and costs time. First to finish wins; if more than one finishes, the most
//            time left wins; if nobody finishes, the most words solved (then the fewest hints).
//   solo     One player against the clock (race rules, one team).
// Speed rounds (a timed chain for one team, for extra points):
//   classic  after each round, the round's winner plays one (none after a tied round)
//   race     one at the end of the game, for the leader (or a team the host picks)

export const COUNTDOWN_MS = 3000;

export const MODES = {
  classic: { label: 'Classic', blurb: 'Teams take turns. Say the word out loud; the host judges.' },
  race: { label: 'Race', blurb: 'Every team races its own chain at once, typing on their phones.' },
  solo: { label: 'Solo', blurb: 'One player, one chain, against the clock.' },
};
export const SETS = {
  standard: 'Regular chains',
  kids: 'Kid-friendly chains',
  spanish: 'Spanish chains (Español)',
  spanishKids: 'Spanish kid-friendly chains (Español para niños)',
};
export const isKidSet = (set) => /kids/i.test(set ?? '');

// The letters (and digits) of a word, for checking answers and counting letters.
// Accents don't matter, so CANCION matches CANCIÓN and ANO matches AÑO (phones often can't type them).
export const letters = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
export const letterCount = (w) => letters(w).length;

// The word with only its first `shown` letters visible: 'HOUSE', 2 → 'HO___'.
// Spaces and dashes in a word always show.
export function mask(word, shown) {
  let n = 0;
  return [...word]
    .map((ch) => {
      if (!/[\p{L}\p{N}]/u.test(ch)) return ch;
      n++;
      return n <= shown ? ch : '_';
    })
    .join('');
}

// Is a guess right? Capitals, accents, spaces and punctuation don't matter.
export const matches = (guess, word) => letters(guess) !== '' && letters(guess) === letters(word);

// Points for each word in a round (round is 1-based): rising every round.
export function wordValue(cfg, round) {
  const v = cfg.wordValues?.length ? cfg.wordValues : [100, 200, 300];
  return round <= v.length ? v[round - 1] : v[v.length - 1] + (round - v.length) * 100;
}
// How hard the chains get: round 1 easy, round 2 medium, round 3+ hard (kids top out at medium).
export const levelFor = (game, round, set = game.set) => Math.min(isKidSet(set) ? 2 : 3, Math.max(1, round));
// Short names for the chain sets (shown next to a team when teams play different sets).
export const SET_TAGS = { standard: 'Regular', kids: 'Kids', spanish: 'Español', spanishKids: 'Español niños' };
// The chain set a team plays: race mode can give each team its own (kids vs. adults, a Spanish team…).
export const teamSet = (game, i) => game.teams[i]?.set ?? game.set;
export const mixedSets = (game) => new Set(game.teams.map((_, i) => teamSet(game, i))).size > 1;

// ---------------------------------------------------------------- start

// opts: { mode, teams: [{ name, members? }], set, length, rounds, clock (s), hintPenalty (s), bonus, cfg }
export function startGame({ mode = 'classic', teams, set = 'standard', length = 7, rounds = 3, clock = 120, hintPenalty = 10, bonus = true, noHost = false, tries = 3, cfg = {} }) {
  return {
    v: 1,
    mode,
    set,
    length,
    rounds: mode === 'solo' ? Math.max(1, rounds) : rounds,
    clock,
    hintPenalty,
    bonus: mode !== 'solo' && bonus,
    noHost: mode !== 'solo' && noHost, // the game judges, and players' phones move it along
    tries,
    // Settings from games/chain/config.json, kept with the game so it plays the same after a refresh.
    cfg: {
      wordValues: cfg.wordValues ?? [100, 200, 300, 400, 500],
      raceWinBonus: cfg.raceWinBonus ?? 3,
      hintAfterWrong: cfg.hintAfterWrong ?? 3,
      wrongLockMs: Math.round((cfg.wrongLockSeconds ?? 1.5) * 1000),
      bonusSeconds: cfg.bonusSeconds ?? 60,
      bonusPrize: cfg.bonusPrize ?? 1000,
    },
    teams: teams.map((t) => ({
      name: t.name,
      members: t.members ?? [],
      score: 0,
      // Race only: this team's own chain set (otherwise everyone plays `set`).
      ...(mode === 'race' && t.set && t.set !== set ? { set: t.set } : {}),
    })),
    round: 1,
    phase: 'intro', // intro | classic | race | roundOver | bonusPick | bonus | bonusOver | over
    classic: null,
    race: null,
    results: null,
    history: [], // one entry per finished round: { round, rows }
    bonusTeam: null,
    bonusResult: null,
    speedKind: null, // 'round': the round winner's speed chain (classic) | 'final': the end-of-game one (race)
  };
}

// ---------------------------------------------------------------- race runs (race, solo, bonus)

function newRun(words, endsAt) {
  const last = words.length - 1;
  return {
    words,
    shown: words.map((w, i) => (i === 0 || i === last ? letterCount(w) : 1)),
    solved: words.map((_, i) => i === 0 || i === last), // the top and bottom words are given
    at: 1, // the word being guessed: the next one down from the top or up from the bottom
    end: 'top', // which end the team is working from (they can switch any time)
    wrong: 0, // wrong guesses since the last hint
    wrongTotal: 0,
    hints: 0,
    endsAt,
    doneAt: null,
    finished: false,
    leftMs: null,
    lockUntil: 0,
    guesses: [], // the latest few: { text, ok, at }
  };
}

export const runDone = (run) => run.doneAt != null;
// Which words are solved. (Games saved before teams could work from the bottom only have `at`.)
export const solvedList = (run) => run.solved ?? run.words.map((_, i) => i === 0 || i === run.words.length - 1 || i < run.at || run.finished);
export const runTop = (run) => solvedList(run).findIndex((x) => !x);
export const runBottom = (run) => solvedList(run).lastIndexOf(false);
export const solvedCount = (run) => solvedList(run).filter(Boolean).length - 2;
export const hiddenCount = (run) => run.words.length - 2;
export const hintReady = (run, cfg) =>
  !runDone(run) && run.wrong >= cfg.hintAfterWrong && run.shown[run.at] < letterCount(run.words[run.at]) - 1;
// Milliseconds left on a run's clock at `now` (the clock stands still while paused).
export function msLeft(race, run, now) {
  if (runDone(run)) return run.leftMs ?? 0;
  const t = race.pausedAt ?? now;
  return Math.max(0, run.endsAt - Math.max(t, race.startsAt));
}

const pushGuess = (run, text, ok, now) => [...run.guesses, { text: String(text).trim().slice(0, 40), ok, at: now }].slice(-4);

// Point a run at the next word from one end: 'top' (next one down) or 'bottom' (next one up).
function aimRun(run, end) {
  const i = end === 'bottom' ? runBottom(run) : runTop(run);
  return i < 0 ? run : { ...run, solved: solvedList(run), end, at: i };
}

function solveWord(run, now) {
  const shown = [...run.shown];
  shown[run.at] = letterCount(run.words[run.at]);
  const solved = [...solvedList(run)];
  solved[run.at] = true;
  const finished = solved.every(Boolean);
  const next = { ...run, solved };
  const at = finished ? run.at : (run.end === 'bottom' ? runBottom(next) : runTop(next));
  return {
    ...run,
    shown,
    solved,
    at,
    wrong: 0,
    finished,
    doneAt: finished ? now : null,
    leftMs: finished ? Math.max(0, run.endsAt - now) : null,
  };
}

function timeUp(run, now) {
  return { ...run, doneAt: Math.min(now, run.endsAt), leftMs: 0 };
}

// Rank race runs: finishers by time left, then everyone else by words solved, then fewest hints.
export function raceRows(runs) {
  const rows = runs.map((run, team) => ({
    team,
    solved: solvedCount(run),
    total: hiddenCount(run),
    finished: run.finished,
    leftMs: run.finished ? run.leftMs : 0,
    hints: run.hints,
  }));
  const key = (r) => [r.finished ? 1 : 0, r.finished ? r.leftMs : r.solved, r.finished ? 0 : -r.hints];
  const cmp = (a, b) => {
    const ka = key(a);
    const kb = key(b);
    for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return kb[i] - ka[i];
    return 0;
  };
  const sorted = [...rows].sort(cmp);
  const best = sorted[0];
  const anyone = best && (best.finished || best.solved > 0);
  return sorted.map((r) => ({ ...r, won: Boolean(anyone && cmp(r, best) === 0) }));
}

// Every run is done: score the round.
function finishRace(game) {
  const race = game.race;
  if (!race.runs.every(runDone)) return game;
  const value = wordValue(game.cfg, game.round);
  if (race.bonus) {
    const run = race.runs[0];
    const solved = solvedCount(run);
    const points = run.finished ? game.cfg.bonusPrize : solved * Math.round(game.cfg.bonusPrize / 10);
    const teams = game.teams.map((t, i) => (i === game.bonusTeam ? { ...t, score: t.score + points } : t));
    return {
      ...game,
      teams,
      phase: 'bonusOver',
      bonusResult: { team: game.bonusTeam, finished: run.finished, solved, total: hiddenCount(run), leftMs: run.leftMs ?? 0, hints: run.hints, points },
    };
  }
  const rows = raceRows(race.runs).map((r) => ({
    ...r,
    points: r.solved * value + (r.won ? value * game.cfg.raceWinBonus : 0),
  }));
  const teams = game.teams.map((t, i) => ({ ...t, score: t.score + (rows.find((r) => r.team === i)?.points ?? 0) }));
  const results = { round: game.round, mode: 'race', value, rows };
  return { ...game, teams, phase: 'roundOver', results, history: [...game.history, results] };
}

function updateRun(game, team, fn) {
  const race = game.race;
  const run = race?.runs[team];
  if (!run) return game;
  const next = fn(run);
  if (next === run) return game;
  const runs = race.runs.map((r, i) => (i === team ? next : r));
  return finishRace({ ...game, race: { ...race, runs } });
}

const raceLive = (game, now) =>
  ['race', 'bonus'].includes(game.phase) && game.race && game.race.pausedAt == null && now >= game.race.startsAt;

// ---------------------------------------------------------------- classic

const firstOpen = (c) => c.solvedBy.findIndex((s) => s == null);
const lastOpen = (c) => c.solvedBy.length - 1 - [...c.solvedBy].reverse().findIndex((s) => s == null);

function newClassic(words, turn) {
  const last = words.length - 1;
  return {
    words,
    shown: words.map((w, i) => (i === 0 || i === last ? letterCount(w) : 0)),
    solvedBy: words.map((_, i) => (i === 0 || i === last ? -1 : null)), // -1: given
    turn,
    stage: 'pick', // pick | guess
    target: null,
    misses: 0, // wrong guesses at this word this turn (no host)
    last: null, // the last guess: { team, ok, i, text?, again? } (again: they can still try)
    points: [], // this round's points per team
  };
}

function classicOver(game, c) {
  const value = wordValue(game.cfg, game.round);
  const rows = game.teams.map((_, team) => {
    const solved = c.solvedBy.filter((s) => s === team).length;
    return { team, solved, total: c.words.length - 2, points: solved * value };
  });
  const top = Math.max(...rows.map((r) => r.points));
  const ranked = rows.map((r) => ({ ...r, won: top > 0 && r.points === top })).sort((a, b) => b.points - a.points);
  const results = { round: game.round, mode: 'classic', value, rows: ranked };
  return { ...game, classic: c, phase: 'roundOver', results, history: [...game.history, results] };
}

// Where the game goes after a round (and its speed chain, if any): the next round, the final
// speed chain (race), or the end.
function afterSpeed(game) {
  const clear = { classic: null, race: null, speedKind: null };
  if (game.round < game.rounds) return { ...game, ...clear, round: game.round + 1, phase: 'intro' };
  if (game.mode !== 'classic' && game.bonus) {
    const top = Math.max(...game.teams.map((t) => t.score));
    return { ...game, ...clear, phase: 'bonusPick', speedKind: 'final', bonusTeam: game.teams.findIndex((t) => t.score === top), bonusResult: null };
  }
  return { ...game, ...clear, phase: 'over' };
}

// ---------------------------------------------------------------- the reducer

export function reduce(game, action) {
  const now = action.now ?? Date.now();
  const c = game.classic;
  switch (action.type) {
    // ---- rounds
    case 'startRound': {
      if (game.phase !== 'intro' || !action.chains?.length) return game;
      const results = null;
      if (game.mode === 'classic') {
        const turn = (game.round - 1) % game.teams.length;
        return { ...game, phase: 'classic', results, classic: newClassic(action.chains[0].words, turn), race: null };
      }
      const startsAt = now + COUNTDOWN_MS;
      const endsAt = startsAt + game.clock * 1000;
      const runs = game.teams.map((_, i) => newRun(action.chains[i % action.chains.length].words, endsAt));
      return { ...game, phase: 'race', results, classic: null, race: { startsAt, pausedAt: null, bonus: false, runs } };
    }
    case 'nextRound': {
      if (game.phase !== 'roundOver') return game;
      // Classic: the round's winner (if there is just one) plays a speed chain first.
      if (game.mode === 'classic' && game.bonus) {
        const winners = game.results?.rows.filter((r) => r.won) ?? [];
        if (winners.length === 1) return { ...game, phase: 'bonusPick', speedKind: 'round', bonusTeam: winners[0].team, bonusResult: null, classic: null, race: null };
      }
      return afterSpeed(game);
    }
    case 'moreRounds': // from the end screen: keep playing
      if (game.phase !== 'over') return game;
      return { ...game, rounds: game.round + 1, round: game.round + 1, phase: 'intro', results: null, bonusResult: null };
    case 'end':
      return game.phase === 'over' ? game : { ...game, phase: 'over', classic: null, race: null };
    case 'skipBonus':
      return game.phase === 'bonusPick' ? (game.speedKind === 'round' ? afterSpeed(game) : { ...game, phase: 'over', speedKind: null }) : game;

    // ---- bonus round
    case 'bonusTeam': {
      const t = Number(action.team);
      // A round's speed chain belongs to the round's winner.
      if (game.phase !== 'bonusPick' || game.speedKind === 'round' || !game.teams[t]) return game;
      return { ...game, bonusTeam: t };
    }
    case 'startBonus': {
      if (game.phase !== 'bonusPick' || game.bonusTeam == null || !action.chain) return game;
      const startsAt = now + COUNTDOWN_MS;
      const run = newRun(action.chain.words, startsAt + game.cfg.bonusSeconds * 1000);
      return { ...game, phase: 'bonus', race: { startsAt, pausedAt: null, bonus: true, runs: [run] } };
    }
    case 'finishBonus':
      if (game.phase !== 'bonusOver') return game;
      return game.speedKind === 'round' ? afterSpeed(game) : { ...game, phase: 'over', race: null, speedKind: null };

    // ---- race (also solo and the bonus round). In the bonus round the bonus team is run 0.
    case 'guess': {
      if (!raceLive(game, now)) return game;
      const team = game.phase === 'bonus' ? (action.team === game.bonusTeam || action.team == null ? 0 : -1) : action.team;
      return updateRun(game, team, (run) => {
        if (runDone(run) || now < run.lockUntil || !letters(action.text)) return run;
        if (run.endsAt <= now) return timeUp(run, now);
        if (matches(action.text, run.words[run.at])) return { ...solveWord(run, now), guesses: pushGuess(run, action.text, true, now) };
        return {
          ...run,
          wrong: run.wrong + 1,
          wrongTotal: run.wrongTotal + 1,
          lockUntil: now + game.cfg.wrongLockMs,
          guesses: pushGuess(run, action.text, false, now),
        };
      });
    }
    // A team switches between guessing the next word from the top and the next one from the bottom.
    case 'aim': {
      if (!['race', 'bonus'].includes(game.phase) || !game.race) return game;
      const team = game.phase === 'bonus' ? (action.team === game.bonusTeam || action.team == null ? 0 : -1) : action.team;
      const race = game.race;
      const run = race.runs[team];
      if (!run || runDone(run)) return game;
      const next = aimRun(run, action.end === 'bottom' ? 'bottom' : 'top');
      if (next.at === run.at && next.end === run.end) return game;
      return { ...game, race: { ...race, runs: race.runs.map((r, i) => (i === team ? next : r)) } };
    }
    case 'hint': {
      if (!raceLive(game, now)) return game;
      const team = game.phase === 'bonus' ? (action.team === game.bonusTeam || action.team == null ? 0 : -1) : action.team;
      return updateRun(game, team, (run) => {
        if (!hintReady(run, game.cfg)) return run;
        const shown = [...run.shown];
        shown[run.at] += 1;
        const endsAt = run.endsAt - game.hintPenalty * 1000;
        const next = { ...run, shown, wrong: 0, hints: run.hints + 1, endsAt };
        return endsAt <= now ? timeUp(next, now) : next;
      });
    }
    // The host says a team's word is right (a typo, or an answer said out loud).
    case 'accept': {
      if (!raceLive(game, now)) return game;
      const team = game.phase === 'bonus' ? 0 : action.team;
      return updateRun(game, team, (run) => {
        if (runDone(run)) return run;
        return { ...solveWord(run, now), guesses: pushGuess(run, run.words[run.at], true, now) };
      });
    }
    // The host ends a team's run early (e.g. they give up).
    case 'giveUp': {
      if (!['race', 'bonus'].includes(game.phase)) return game;
      const team = game.phase === 'bonus' ? 0 : action.team;
      return updateRun(game, team, (run) => (runDone(run) ? run : { ...run, doneAt: now, leftMs: 0 }));
    }
    case 'tick': {
      if (!raceLive(game, now)) return game;
      const race = game.race;
      if (!race.runs.some((r) => !runDone(r) && r.endsAt <= now)) return game;
      const runs = race.runs.map((r) => (!runDone(r) && r.endsAt <= now ? timeUp(r, now) : r));
      return finishRace({ ...game, race: { ...race, runs } });
    }
    case 'pause': {
      const race = game.race;
      if (!['race', 'bonus'].includes(game.phase) || !race || race.pausedAt != null) return game;
      return { ...game, race: { ...race, pausedAt: now } };
    }
    case 'resume': {
      const race = game.race;
      if (!['race', 'bonus'].includes(game.phase) || race?.pausedAt == null) return game;
      const shift = now - race.pausedAt;
      const runs = race.runs.map((r) => (runDone(r) ? r : { ...r, endsAt: r.endsAt + shift, lockUntil: r.lockUntil + shift }));
      const startsAt = race.startsAt > race.pausedAt ? race.startsAt + shift : race.startsAt;
      return { ...game, race: { ...race, pausedAt: null, startsAt, runs } };
    }

    // ---- classic
    case 'pick': {
      if (game.phase !== 'classic' || c.stage !== 'pick') return game;
      const i = action.end === 'bottom' ? lastOpen(c) : firstOpen(c);
      if (i < 0) return game;
      const shown = [...c.shown];
      if (shown[i] < letterCount(c.words[i]) - 1) shown[i] += 1;
      return { ...game, classic: { ...c, shown, stage: 'guess', target: i, misses: 0, last: game.noHost ? null : c.last } };
    }
    // No host: the team types its guess and the game judges it.
    case 'say': {
      if (!game.noHost || game.phase !== 'classic' || c.stage !== 'guess' || action.team !== c.turn || !letters(action.text)) return game;
      const text = String(action.text).trim().slice(0, 40);
      const ok = matches(text, c.words[c.target]);
      const misses = (c.misses ?? 0) + 1;
      if (!ok && (!game.tries || misses < game.tries)) return { ...game, classic: { ...c, misses, last: { team: c.turn, ok, i: c.target, text, again: true } } };
      const next = reduce(game, { type: ok ? 'right' : 'wrong', now });
      return { ...next, classic: { ...next.classic, last: { ...next.classic.last, text } } };
    }
    // One more letter of the word being guessed (the host's call).
    case 'reveal': {
      if (game.phase !== 'classic' || c.stage !== 'guess') return game;
      const shown = [...c.shown];
      if (shown[c.target] >= letterCount(c.words[c.target]) - 1) return game;
      shown[c.target] += 1;
      return { ...game, classic: { ...c, shown } };
    }
    case 'right': {
      if (game.phase !== 'classic' || c.stage !== 'guess') return game;
      const value = wordValue(game.cfg, game.round);
      const shown = [...c.shown];
      shown[c.target] = letterCount(c.words[c.target]);
      const solvedBy = c.solvedBy.map((s, i) => (i === c.target ? c.turn : s));
      const teams = game.teams.map((t, i) => (i === c.turn ? { ...t, score: t.score + value } : t));
      const next = { ...c, shown, solvedBy, stage: 'pick', target: null, last: { team: c.turn, ok: true, i: c.target } };
      if (solvedBy.every((s) => s != null)) return classicOver({ ...game, teams }, next);
      return { ...game, teams, classic: next };
    }
    case 'wrong': {
      if (game.phase !== 'classic' || c.stage !== 'guess') return game;
      const turn = (c.turn + 1) % game.teams.length;
      return { ...game, classic: { ...c, turn, stage: 'pick', target: null, last: { team: c.turn, ok: false, i: c.target } } };
    }
    // Skip the team that's up (they pass).
    case 'pass': {
      if (game.phase !== 'classic') return game;
      const turn = (c.turn + 1) % game.teams.length;
      return { ...game, classic: { ...c, turn, stage: 'pick', target: null, last: null } };
    }
    default:
      return game;
  }
}

// ---------------------------------------------------------------- what the phones see

// A word as the players see it: { text (hidden letters as _), solved, len }.
// by: the team that solved it (classic), -1 for the given top and bottom words.
// Every word gets as many boxes as the longest word in the chain (`width`), so the boxes don't give
// away how long a word is: the extra boxes look hidden ('_') until the word is solved, then empty ('·').
export const PAD = '·';
const shownWord = (w, n, solved, by = null, width = 0) => {
  const text = mask(w, n);
  const extra = Math.max(0, width - [...text].length);
  return { text: text + (solved ? PAD : '_').repeat(extra), solved: Boolean(solved), by };
};
const widthOf = (words) => Math.max(...words.map((w) => [...w].length));

// Everything the phones need, without any hidden letters (phones can't peek).
// revealAll: show every word (after the round).
export function publicView(game) {
  if (!game) return null;
  const base = {
    mode: game.mode,
    phase: game.phase,
    round: game.round,
    rounds: game.rounds,
    value: wordValue(game.cfg, game.round),
    bonusTeam: game.bonusTeam,
    speedKind: game.speedKind,
    noHost: Boolean(game.noHost),
  };
  if (game.phase === 'classic' || (game.phase === 'roundOver' && game.classic)) {
    const c = game.classic;
    const done = game.phase !== 'classic';
    return {
      ...base,
      classic: {
        words: c.words.map((w, i) => shownWord(w, done ? letterCount(w) : c.shown[i], c.solvedBy[i] != null, c.solvedBy[i], widthOf(c.words))),
        turn: c.turn,
        stage: c.stage,
        target: c.target,
        top: firstOpen(c),
        bottom: lastOpen(c),
        last: c.last,
        misses: c.misses ?? 0,
        triesLeft: game.noHost && game.tries ? game.tries - (c.misses ?? 0) : null,
      },
    };
  }
  if (game.race && ['race', 'bonus', 'roundOver', 'bonusOver'].includes(game.phase)) {
    const r = game.race;
    const done = !['race', 'bonus'].includes(game.phase);
    return {
      ...base,
      race: {
        bonus: r.bonus,
        startsAt: r.startsAt,
        pausedAt: r.pausedAt,
        runs: r.runs.map((run) => ({
          words: run.words.map((w, i) =>
            shownWord(
              w,
              done || runDone(run) ? letterCount(w) : run.shown[i],
              done || runDone(run) || solvedList(run)[i],
              null,
              widthOf(run.words)
            )
          ),
          at: run.at,
          end: run.end ?? 'top',
          top: runTop(run),
          bottom: runBottom(run),
          wrong: run.wrong,
          hints: run.hints,
          hintReady: hintReady(run, game.cfg),
          endsAt: run.endsAt,
          doneAt: run.doneAt,
          finished: run.finished,
          leftMs: run.leftMs,
          lockUntil: run.lockUntil,
          solved: solvedCount(run),
          total: hiddenCount(run),
          guesses: run.guesses,
        })),
      },
      hintAfter: game.cfg.hintAfterWrong,
      hintPenalty: game.hintPenalty,
    };
  }
  return base;
}
