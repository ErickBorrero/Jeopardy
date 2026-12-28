// Word Ladder rules. Everything here is a pure function of the game state, so the TV can save it,
// undo it and test it. The TV picks the pairs (randomly) and passes them in.
//
// Get from the first word to the last one by changing one letter at a time. Every step has to be a
// real word, and no word can be used twice in a ladder.
//
// Modes
//   turns  Everyone changes the same word, one player after the other. Every word that gets closer to
//          the last one scores, and the word that finishes the ladder scores extra. The host can give
//          whoever is up a hint (which letter to change), which costs that player some points.
//   race   Everybody gets the same two words and builds their own ladder on their phone. The first to
//          get there gets the points.
//   solo   One player, a few ladders. Fewer steps, more stars.
// Everybody plays for themselves. (`teams` in the code are the players: a phone belongs to one of them.)
//
// The game is over once somebody has reached the goal at the end of a ladder and is alone in front. In
// turns mode somebody can get there halfway up: that ladder is still played to its end, and when two
// players are level at the top, another one decides.
//
// Leaving the word a single step from the end hands the next player the extra points, so without more
// rules careful players could dodge forever. Two things keep a ladder moving in turns mode:
//   - Pass (or run out of time) and the next player gets an extra step.
//   - Once a ladder drags on (a couple of steps past the shortest way), it's overtime: every turn is
//     two steps, later three, and so on. `overtime: false` switches this off.
// A ladder can also end without anybody finishing it: no way left to reach the last word, everybody
// passed twice in a row, MAX_STEPS, or the host skips it. The points for its words stay.
import { findPath, isWord, nicePath, oneApart, wordLists } from './words.js';

export const COUNTDOWN_MS = 3000;

export const MODES = {
  turns: { label: 'Take turns', blurb: 'One word, everyone changes it. Every word that gets closer scores.' },
  race: { label: 'Race', blurb: 'Same two words for everybody, each on their own phone. First one there scores.' },
  solo: { label: 'Solo', blurb: 'One player. Find the shortest way for three stars.' },
};
export const SETS = { adults: 'Regular words', kids: 'Kid-friendly words' };
export const LEVELS = { mixed: 'Start easy, get harder', 1: 'Easy', 2: 'Medium', 3: 'Hard' };
export const LETTERS = { adults: [4, 5], kids: [3, 4] };

// How hard a pair is, from how many steps it needs.
export const levelOf = (par, set) => (set === 'kids' ? (par <= 3 ? 1 : par <= 5 ? 2 : 3) : par <= 4 ? 1 : par <= 6 ? 2 : 3);

// The level to aim for in a round. "Start easy": two easy ladders, two medium ones, then hard ones
// (kids stay on medium).
export function levelFor(g, round = g.round) {
  if (g.level !== 'mixed') return Number(g.level);
  return Math.min(g.set === 'kids' ? 2 : 3, Math.ceil(round / 2));
}

export const playing = (g) => ['turns', 'race', 'solo'].includes(g?.phase);
export const current = (words) => words[words.length - 1];
export const MAX_STEPS = 40;
// Overtime starts this many steps in, and turns grow by one more every 4 steps after that.
export const overtimeAt = (par) => par + 2;
const extraSteps = (g, taken) => (g.overtime && taken >= overtimeAt(g.pair.par) ? 1 + Math.floor((taken - overtimeAt(g.pair.par)) / 4) : 0);

// ---------------------------------------------------------------- start

const cfgOf = (cfg = {}) => ({
  points: cfg.points ?? [100, 200, 300], // race: for an easy, medium and hard ladder
  closer: cfg.closerPoints ?? 50, // turns: a word that gets closer
  finish: cfg.finishPoints ?? 50, // turns: the word that finishes the ladder gets these too
  hintCost: cfg.hintPoints ?? 20, // turns: what a hint costs
  wrongLockMs: Math.round((cfg.wrongLockSeconds ?? 1.5) * 1000),
  hintLockMs: Math.round((cfg.hintLockSeconds ?? 10) * 1000),
});

export function startGame({ mode = 'turns', teams, set = 'adults', level = 'mixed', letters = 0, goal = 1000, turnSecs = 60, raceSecs = 180, rounds = 5, overtime = true, cfg = {} }) {
  return {
    v: 1,
    mode,
    set,
    level,
    letters,
    goal,
    turnSecs,
    raceSecs,
    rounds, // solo only
    overtime,
    cfg: cfgOf(cfg),
    // The players. members: the names of the phones that play for this one, when it goes by another name.
    teams: teams.map((t) => ({ name: t.name, members: t.members ?? [], score: 0 })),
    round: 1,
    phase: 'intro', // intro | turns | race | solo | roundOver | over
    pair: null, // { id, from, to, path, par, level }
    value: 0,
    startsAt: 0,
    endsAt: null, // null: no clock
    pausedAt: null,
    // { words: [{ w, by, pts }], turn, from (how many words there were when this turn began), steps (left in this turn),
    //   hint (which letter to change, once somebody paid for it), got: [what each player earned on this ladder], passes, last }
    turns: null,
    runs: null, // race and solo: [{ words, hints, hint, lockUntil, last, tries, doneAt }]
    accepted: [], // words the host let in
    result: null,
    played: [], // pair ids
    seq: 0,
  };
}

// A game that was saved before every word scored (up to 2026-12-27) goes on with the new rules. If it had teams of two, they
// stay as they are until that game is over.
export function openSaved(g, cfg) {
  return { ...g, cfg: { ...cfgOf(cfg), ...g.cfg }, turns: g.turns && { from: g.turns.words.length, hint: null, got: g.teams.map(() => 0), ...g.turns } };
}

// ---------------------------------------------------------------- one step

// Is this word a good next step? Returns { word } or { word, why }.
export function judge(g, used, text) {
  const from = current(used);
  const word = String(text ?? '').trim().toUpperCase();
  if (word === from) return { word, why: 'same' };
  if (!oneApart(from, word)) return { word, why: 'letters' };
  if (used.includes(word)) return { word, why: 'used' };
  if (word !== g.pair.to && !isWord(word, g.accepted)) return { word, why: 'unknown' };
  return { word };
}

export const wordsOf = (turns) => turns.words.map((x) => x.w);

// The shortest way on from here, without the words already used (for hints and the host).
export function wayOn(g, used) {
  return nicePath(current(used), g.pair.to, { avoid: used, extra: g.accepted, kidFriendly: g.set === 'kids' });
}

// Which letter to change next, on that way. null when there's no way on.
function hintFor(g, used) {
  const path = wayOn(g, used);
  return path && [...path[0]].findIndex((ch, i) => ch !== path[1][i]);
}

// Does this word get closer to the last one? It does when fewer steps are left than before it. With everyday words the way
// can be longer than with all the words the game knows, and it's enough to get closer on one of the two: that way every step
// on the way the host sees counts, and so does a shortcut over a rare word.
// from: how many words there were when this turn began. In a turn of several steps, going away and coming back doesn't count.
export function getsCloser(g, used, word, from = used.length) {
  const left = (words, list) => findPath(current(words), g.pair.to, { list, avoid: words, extra: g.accepted })?.length ?? Infinity;
  return wordLists(g.set === 'kids').some((list) => {
    const best = Math.min(...used.slice(from - 1).map((_, i) => left(used.slice(0, from + i), list)));
    return best < Infinity && left([...used, word], list) < best;
  });
}

// A ladder's stars in solo: the shortest way (or shorter) gets 3, a little longer 2, any other 1.
// Each hint costs one. There's always at least one for getting there.
export function starsFor(par, steps, hints) {
  const base = steps <= par ? 3 : steps <= par + 2 ? 2 : 1;
  return Math.max(1, base - hints);
}

// ---------------------------------------------------------------- the reducer

const newRun = (g) => ({ words: [g.pair.from], hints: 0, hint: null, lockUntil: 0, last: null, tries: 0, doneAt: null });
const turnClock = (g, now) => (g.turnSecs ? now + g.turnSecs * 1000 : null);
const setRun = (g, i, patch) => ({ ...g, seq: g.seq + 1, runs: g.runs.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
const addScore = (teams, i, n) => teams.map((t, j) => (j === i ? { ...t, score: t.score + n } : t));

// Points for a player in turns mode, or points off. got: the same for this ladder alone.
const score = (g, i, n) => (n ? { ...g, teams: addScore(g.teams, i, n), turns: { ...g.turns, got: g.turns.got.map((x, j) => (j === i ? x + n : x)) } } : g);

// reason: 'win' | 'stuck' | 'limit' | 'passes' | 'time' | 'stopped'. A win also has team and points: who finished the ladder,
// and what they got for that. earned (turns): what everybody got on this ladder.
function endRound(g, reason, more = {}) {
  return {
    ...g,
    seq: g.seq + 1,
    phase: 'roundOver',
    endsAt: null,
    pausedAt: null,
    result: { reason, team: null, points: 0, ...(g.turns && { earned: g.turns.got }), ...more },
  };
}

function nextTurn(g, now, last, { passed = false } = {}) {
  const t = g.turns;
  const passes = passed ? t.passes + 1 : 0;
  const next = {
    ...g,
    seq: g.seq + 1,
    turns: { ...t, passes, last, turn: (t.turn + 1) % g.teams.length, from: t.words.length, hint: null, steps: 1 + extraSteps(g, t.words.length - 1) + (passed ? 1 : 0) },
    startsAt: now,
    endsAt: turnClock(g, now),
  };
  return passes >= g.teams.length * 2 ? endRound(next, 'passes') : next;
}

function playTurn(g, team, text, now) {
  const t = g.turns;
  if (team !== t.turn || now < g.startsAt) return g;
  const used = wordsOf(t);
  const { word, why } = judge(g, used, text);
  if (why) return { ...g, seq: g.seq + 1, turns: { ...t, last: { team, word, why, id: g.seq } } };
  const done = word === g.pair.to;
  const pts = (getsCloser(g, used, word, t.from) ? g.cfg.closer : 0) + (done ? g.cfg.finish : 0);
  const words = [...t.words, { w: word, by: team, pts }];
  const last = { team, word, ok: true, pts, id: g.seq };
  const moved = score({ ...g, turns: { ...t, words, hint: null } }, team, pts);
  if (done) return endRound({ ...moved, turns: { ...moved.turns, last } }, 'win', { team, points: pts, steps: words.length - 1 });
  // More steps left in this turn: the same player carries on, with a fresh clock.
  const next =
    t.steps > 1
      ? { ...moved, seq: g.seq + 1, turns: { ...moved.turns, steps: t.steps - 1, passes: 0, last }, startsAt: now, endsAt: turnClock(g, now) }
      : nextTurn(moved, now, last);
  // Nobody can get there any more, or it has gone on far too long.
  if (!findPath(word, g.pair.to, { avoid: [...used, word], extra: g.accepted })) return endRound(next, 'stuck');
  if (words.length - 1 >= MAX_STEPS) return endRound(next, 'limit');
  return next;
}

function playRun(g, i, text, now) {
  const run = g.runs[i];
  if (!run || now < g.startsAt || now < run.lockUntil) return g;
  const { word, why } = judge(g, run.words, text);
  if (why) {
    // A wrong guess costs a moment in a race, so trying every letter doesn't pay.
    const lockUntil = g.phase === 'race' ? now + g.cfg.wrongLockMs : 0;
    return setRun(g, i, { last: { word, why, id: g.seq }, tries: run.tries + 1, lockUntil });
  }
  const words = [...run.words, word];
  const next = setRun(g, i, { words, hint: null, last: { word, ok: true, id: g.seq }, doneAt: word === g.pair.to ? now : null });
  if (word !== g.pair.to) return next;
  const steps = words.length - 1;
  const stars = g.phase === 'solo' ? starsFor(g.pair.par, steps, run.hints) : 0;
  const points = g.phase === 'race' ? g.value : stars * 100;
  return endRound({ ...next, teams: addScore(next.teams, i, points) }, 'win', { team: i, points, steps, ms: now - g.startsAt, ...(stars && { stars }) });
}

export function reduce(g, action) {
  const now = action.now ?? Date.now();
  const { type } = action;

  if (type === 'startRound') {
    if (!['intro', 'roundOver'].includes(g.phase) || !action.pair) return g;
    const round = g.phase === 'intro' ? g.round : g.round + 1;
    const base = {
      ...g,
      seq: g.seq + 1,
      round,
      pair: action.pair,
      value: g.cfg.points[action.pair.level - 1] ?? 100,
      played: [...g.played, action.pair.id],
      result: null,
      pausedAt: null,
      startsAt: now + COUNTDOWN_MS,
      turns: null,
      runs: null,
      phase: g.mode,
    };
    if (g.mode === 'turns') {
      // Players take it in turns to go first.
      return {
        ...base,
        turns: { words: [{ w: action.pair.from, by: null }], turn: (round - 1) % g.teams.length, from: 1, steps: 1, hint: null, got: g.teams.map(() => 0), passes: 0, last: null },
        endsAt: turnClock(g, base.startsAt),
      };
    }
    return { ...base, runs: g.teams.map(() => newRun(base)), endsAt: g.mode === 'race' ? base.startsAt + g.raceSecs * 1000 : null };
  }

  if (type === 'finish') return g.phase === 'roundOver' ? { ...g, phase: 'over' } : g;
  // End early from anywhere: the scores stand.
  if (type === 'end') return g.phase === 'over' || g.phase === 'intro' ? g : { ...g, phase: 'over', endsAt: null, pausedAt: null };
  // After the winner screen: carry on with the same scores.
  if (type === 'keepPlaying') {
    if (g.phase !== 'over') return g;
    const top = Math.max(...g.teams.map((t) => t.score));
    let goal = g.goal;
    while (goal <= top) goal += 500;
    return { ...g, phase: 'roundOver', goal, rounds: g.mode === 'solo' ? Math.max(g.rounds, g.round) + 3 : g.rounds };
  }

  if (!playing(g)) return g;

  if (type === 'pause') return g.pausedAt == null ? { ...g, pausedAt: now } : g;
  if (type === 'resume') {
    if (g.pausedAt == null) return g;
    const by = now - g.pausedAt;
    return {
      ...g,
      pausedAt: null,
      startsAt: g.startsAt + by,
      endsAt: g.endsAt == null ? null : g.endsAt + by,
      runs: g.runs?.map((r) => ({ ...r, lockUntil: r.lockUntil ? r.lockUntil + by : 0 })) ?? null,
    };
  }
  if (type === 'stopRound') return endRound(g, 'stopped');
  if (g.pausedAt != null) return g;

  if (type === 'tick') {
    if (g.endsAt == null || now < g.endsAt) return g;
    if (g.phase === 'race') return endRound(g, 'time');
    return nextTurn(g, now, { team: g.turns.turn, time: true, id: g.seq }, { passed: true });
  }

  const team = Number(action.team);
  if (type === 'play') return g.phase === 'turns' ? playTurn(g, team, action.word, now) : playRun(g, team, action.word, now);

  // The host lets in a word that isn't on the list (only that player's latest try).
  if (type === 'accept') {
    const last = g.phase === 'turns' ? (g.turns.last?.team === team && g.turns.turn === team ? g.turns.last : null) : g.runs[team]?.last;
    if (last?.why !== 'unknown') return g;
    const open = { ...g, accepted: [...g.accepted, last.word] };
    if (g.phase === 'turns') return playTurn(open, team, last.word, now);
    return playRun(setRun(open, team, { lockUntil: 0 }), team, last.word, now);
  }

  if (type === 'pass') {
    if (g.phase !== 'turns' || team !== g.turns.turn || now < g.startsAt) return g;
    return nextTurn(g, now, { team, pass: true, id: g.seq }, { passed: true });
  }

  // A hint for whoever is up: which letter to change, for points off. One for each word, and it's gone when the turn is. The
  // score can go below zero, so a hint always costs the same.
  if (type === 'hint' && g.phase === 'turns') {
    const t = g.turns;
    if (team !== t.turn || t.hint != null || now < g.startsAt) return g;
    const hint = hintFor(g, wordsOf(t));
    if (hint == null) return g; // no way on, so nothing to pay for
    const last = { team, hint: true, at: hint, pts: -g.cfg.hintCost, id: g.seq };
    return { ...score({ ...g, turns: { ...t, hint, last } }, team, last.pts), seq: g.seq + 1 };
  }

  const run = g.runs?.[team];
  if (!run) return g;
  // Take back the last step (race and solo).
  if (type === 'back') {
    if (run.words.length < 2) return g;
    return setRun(g, team, { words: run.words.slice(0, -1), hint: null, last: { back: true, id: g.seq } });
  }
  // Which letter to change next. A race hint locks the phone for a while; a solo one costs a star.
  if (type === 'hint') {
    if (run.hint != null || now < run.lockUntil || now < g.startsAt) return g;
    const hint = hintFor(g, run.words);
    if (hint == null) return setRun(g, team, { hint: 'back', last: { hint: true, id: g.seq } });
    return setRun(g, team, {
      hint,
      hints: run.hints + 1,
      lockUntil: g.phase === 'race' ? now + g.cfg.hintLockMs : 0,
      last: { hint: true, id: g.seq },
    });
  }
  return g;
}

// ---------------------------------------------------------------- questions about a game

// Who has the most points, if that's enough for the goal: their places in g.teams.
export function leaders(g) {
  const top = Math.max(...g.teams.map((t) => t.score));
  return top >= g.goal ? g.teams.flatMap((t, i) => (t.score === top ? [i] : [])) : [];
}
// Was this the last ladder? Somebody has reached the goal and is alone in front, or the solo ladders are done.
export function gameDone(g) {
  return g.mode === 'solo' ? g.round >= g.rounds : leaders(g).length === 1;
}

// Which letters are already right.
export const matches = (word, to) => [...word].map((ch, i) => ch === to[i]);

// Undo and refresh bring back an old clock that may have run out: give everyone a fresh start.
export function freshClock(g, now = Date.now()) {
  if (!playing(g)) return g;
  const at = { ...g, pausedAt: null, startsAt: Math.min(g.startsAt, now) };
  if (g.phase === 'turns') return { ...at, endsAt: turnClock(g, now) };
  if (g.endsAt == null) return at;
  return { ...at, endsAt: Math.max(g.endsAt, now + 30000) };
}

// ---------------------------------------------------------------- what the phones see

// For everybody. In a race nobody sees another player's words, only how far along they are.
export function publicView(g) {
  if (!g) return null;
  const over = g.phase === 'roundOver';
  return {
    phase: g.phase,
    mode: g.mode,
    round: g.round,
    rounds: g.rounds,
    goal: g.goal,
    value: g.value,
    closer: g.cfg.closer,
    finish: g.cfg.finish,
    hintCost: g.cfg.hintCost,
    // A game from before there were only players: its partners each have a phone for the same place.
    teams: g.teams.some((t) => t.members?.length > 1),
    kids: g.set === 'kids',
    from: g.pair?.from ?? null,
    to: g.pair?.to ?? null,
    par: g.pair?.par ?? null,
    startsAt: g.startsAt,
    endsAt: g.endsAt,
    pausedAt: g.pausedAt,
    hintSecs: Math.round(g.cfg.hintLockMs / 1000),
    turns: g.turns && {
      words: g.turns.words,
      turn: g.turns.turn,
      last: g.turns.last,
      steps: g.turns.steps,
      hint: g.turns.hint,
      overtime: extraSteps(g, g.turns.words.length - 1) > 0,
    },
    runs: g.runs && g.runs.map((r) => ({ steps: r.words.length - 1, ...(over ? { words: r.words } : { marks: r.words.map((w) => matches(w, g.pair.to)) }) })),
    result: g.result,
    // Somebody has reached the goal: this ladder is the last one, unless it ends with players level at the top (tied).
    final: g.mode === 'turns' && leaders(g).length > 0,
    tied: over && leaders(g).length > 1 ? leaders(g) : null,
    path: over ? g.pair.path : null,
    done: over ? gameDone(g) : false,
  };
}

// For one player's phone only: their own ladder in a race or solo.
export function secretsFor(g) {
  if (!g?.runs || !playing(g)) return null;
  return Object.fromEntries(g.runs.map((r, i) => [i, r]));
}
