// Family Feud rules, as plain functions: reduce(state, action) -> new state.
// Kept separate from the screens so the rules are easy to read and change.
import { config } from './content.js';

export const FAST_COUNT = 5;

export function multiplier(roundNum) {
  const list = config.multipliers?.length ? config.multipliers : [1];
  return list[Math.min(roundNum - 1, list.length - 1)];
}

const total = (answers, revealed) => answers.reduce((n, a, i) => n + (revealed[i] ? a.points : 0), 0);

function newRound(state, roundNum) {
  const [q, ...queue] = state.queue;
  if (!q) return finishGame(state); // out of questions
  return {
    ...state,
    phase: 'round',
    queue,
    roundNum,
    q,
    revealed: q.answers.map(() => false),
    // ready: the face-off players come up, question still hidden | faceoff: question shown, buzz in
    stage: 'ready', // ready | faceoff | play | steal | done
    // Who faces off for each team: null = take turns through the team's phones,
    // '*' = anyone on the team, otherwise a player's name.
    facers: [null, null],
    strikes: 0,
    control: null,
    bank: 0,
    roundWinner: null,
    flash: null,
  };
}

function finishGame(state) {
  return { ...state, phase: 'over', stage: 'done' };
}

// Gives the round's points (bank × multiplier) to a team and ends the round.
function award(state, team) {
  const points = state.bank * multiplier(state.roundNum);
  return {
    ...state,
    stage: 'done',
    roundWinner: team,
    awarded: points,
    teams: state.teams.map((t, i) => (i === team ? { ...t, score: t.score + points } : t)),
  };
}

export function leader(teams) {
  return teams[0].score >= teams[1].score ? 0 : 1;
}

// members: the phones the host put on each team, e.g. [['Mom', 'Sam'], ['Dad']].
export function startGame({ names, members = null, target, fastMoney, rounds, fast }) {
  return newRound(
    {
      teams: names.map((name, i) => ({ name, score: 0, ...(members?.[i]?.length ? { members: members[i] } : {}) })),
      target,
      fastMoney,
      queue: rounds,
      fastPool: fast,
      fast: null,
    },
    1
  );
}

function revealAnswer(state, i) {
  if (state.phase !== 'round' || state.stage === 'ready' || i < 0 || i >= state.q.answers.length || state.revealed[i]) return state;
  const revealed = state.revealed.map((r, idx) => r || idx === i);
  const s = { ...state, revealed };
  if (state.stage === 'done') return s; // showing what nobody guessed: no points
  s.bank = total(state.q.answers, revealed);
  if (state.stage === 'steal') return award(s, 1 - state.control);
  if (state.stage === 'play' && revealed.every(Boolean)) return award(s, state.control);
  return s;
}

function strike(state) {
  if (state.phase !== 'round' || state.stage === 'done' || state.stage === 'ready') return state;
  const id = (state.flash?.id ?? 0) + 1;
  if (state.stage === 'faceoff') return { ...state, flash: { id, count: 1 } };
  if (state.stage === 'steal') return { ...award(state, state.control), flash: { id, count: 1 } };
  const strikes = state.strikes + 1;
  return { ...state, strikes, flash: { id, count: strikes }, stage: strikes >= 3 ? 'steal' : 'play' };
}

function next(state) {
  if (state.phase !== 'round' || state.stage !== 'done') return state;
  const top = leader(state.teams);
  if (state.teams[top].score >= state.target) {
    return state.fastMoney ? startFast(state, top) : finishGame(state);
  }
  return newRound(state, state.roundNum + 1);
}

// ---- Fast Money ----

const emptyAnswers = () => Array.from({ length: FAST_COUNT }, () => ({ text: '', points: null, shown: false, done: false }));

function startFast(state, team) {
  return {
    ...state,
    phase: 'fast',
    fast: {
      team,
      questions: state.fastPool.slice(0, FAST_COUNT),
      player: 0,
      step: 'ready', // ready | answering | reveal | done
      idx: 0,
      endsAt: null,
      answers: [emptyAnswers(), emptyAnswers()],
    },
  };
}

// The next question still to answer after `from` (wrapping around), or -1.
function nextOpen(list, from, includeFrom = false) {
  for (let k = includeFrom ? 0 : 1; k <= FAST_COUNT; k++) {
    const i = (from + k) % FAST_COUNT;
    if (!list[i].done && (k < FAST_COUNT || includeFrom)) return i;
  }
  return -1;
}

export const fastTotal = (fast) =>
  fast.answers.flat().reduce((n, a) => n + (a.shown && a.points != null ? a.points : 0), 0);

function fast(state, action) {
  const f = state.fast;
  if (state.phase !== 'fast' || !f) return state;
  const mine = f.answers[f.player];
  const setMine = (list, extra = {}) => ({
    ...state,
    fast: { ...f, ...extra, answers: f.answers.map((a, p) => (p === f.player ? list : a)) },
  });

  switch (action.type) {
    case 'fastStart': {
      if (f.step !== 'ready') return state;
      const secs = config.fastMoneySeconds?.[f.player] ?? (f.player ? 25 : 20);
      return { ...state, fast: { ...f, step: 'answering', idx: 0, endsAt: Date.now() + secs * 1000 } };
    }
    case 'fastAnswer': {
      if (f.step !== 'answering') return state;
      const list = mine.map((a, i) => (i === f.idx ? { ...a, text: String(action.text ?? '').trim(), done: true } : a));
      const idx = nextOpen(list, f.idx);
      return setMine(list, idx < 0 ? { step: 'reveal', idx: 0, endsAt: null } : { idx });
    }
    case 'fastPass': {
      if (f.step !== 'answering') return state;
      const idx = nextOpen(mine, f.idx);
      return idx < 0 ? state : { ...state, fast: { ...f, idx } };
    }
    case 'fastTimeUp':
      return f.step === 'answering' ? { ...state, fast: { ...f, step: 'reveal', idx: 0, endsAt: null } } : state;
    case 'fastShow':
      if (f.step !== 'reveal') return state;
      return setMine(mine.map((a, i) => (i === action.i ? { ...a, shown: true } : a)));
    case 'fastScore':
      if (f.step !== 'reveal') return state;
      return setMine(mine.map((a, i) => (i === action.i ? { ...a, shown: true, points: Math.max(0, action.points) } : a)));
    case 'fastNextPlayer':
      if (f.step !== 'reveal' || f.player !== 0) return state;
      return { ...state, fast: { ...f, player: 1, step: 'ready', idx: 0 } };
    case 'fastDone':
      return f.step === 'reveal' ? { ...state, fast: { ...f, step: 'done' } } : state;
    default:
      return state;
  }
}

export function reduce(state, action) {
  if (!state) return state;
  switch (action.type) {
    case 'reveal':
      return revealAnswer(state, action.i);
    case 'strike':
      return strike(state);
    // Face-off: choose who comes up for a team (before the question is shown).
    case 'facer':
      if (state.phase !== 'round' || state.stage !== 'ready' || ![0, 1].includes(action.team)) return state;
      return { ...state, facers: (state.facers ?? [null, null]).map((f, i) => (i === action.team ? action.name ?? null : f)) };
    // Players are up front: show the question (buzzing opens with it).
    case 'startFaceoff':
      if (state.phase !== 'round' || state.stage !== 'ready') return state;
      return { ...state, stage: 'faceoff', faceoffNum: (state.faceoffNum ?? 0) + 1 };
    case 'play':
      if (state.phase !== 'round' || !['ready', 'faceoff', 'play'].includes(state.stage) || ![0, 1].includes(action.team)) return state;
      return { ...state, stage: 'play', control: action.team };
    case 'next':
      return next(state);
    case 'swapQuestion':
      // Don't like this one? Only before anything is revealed.
      if (state.phase !== 'round' || !['ready', 'faceoff'].includes(state.stage) || state.revealed.some(Boolean)) return state;
      // Keep the face-off players; a swap before the reveal stays hidden.
      return { ...newRound({ ...state, queue: [...state.queue, state.q] }, state.roundNum), facers: state.facers, stage: state.stage === 'faceoff' ? 'faceoff' : 'ready' };
    case 'adjust':
      return { ...state, teams: state.teams.map((t, i) => (i === action.team ? { ...t, score: t.score + action.delta } : t)) };
    case 'endGame':
      return finishGame(state);
    case 'toFast':
      return startFast(state, leader(state.teams));
    default:
      return fast(state, action);
  }
}
