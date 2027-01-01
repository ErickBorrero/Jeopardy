// Family Feud rules, as plain functions: reduce(state, action) -> new state.
// Kept separate from the screens so the rules are easy to read and change.
import { config, setting } from './content.js';
import { revealAt, surveyMatch, waiting } from './fast.js';
import { samePlayer } from '../../shared/match.js';

export const FAST_COUNT = 5;

export function multiplier(roundNum) {
  const list = config.multipliers?.length ? config.multipliers : [1];
  return list[Math.min(roundNum - 1, list.length - 1)];
}

const total = (answers, revealed) => answers.reduce((n, a, i) => n + (revealed[i] ? a.points : 0), 0);

// ---- whose turn it is ----
// team.members: the team's players, in the order they take turns. team.out: the ones sitting out for now.
// The order belongs to the game, not to the phones that happen to be connected: a phone that goes to sleep
// keeps its player's place.
const has = (list, name) => (list ?? []).some((n) => samePlayer(n, name));
export const isOut = (team, name) => has(team.out, name);
export const lineup = (team) => (team.members ?? []).filter((m) => !isOut(team, m));

// Next in line after `name`: the first player if nobody has gone yet, null if the team has no names.
export function playerAfter(team, name) {
  const all = team.members ?? [];
  const at = all.findIndex((m) => samePlayer(m, name));
  for (let k = 1; k <= all.length; k++) {
    const m = all[(at + k) % all.length];
    if (!isOut(team, m)) return m;
  }
  return null;
}
// `n` places further down the line. '*': anyone on the team, so no name.
const further = (team, name, n) => (n > 0 ? further(team, playerAfter(team, name), n - 1) : name === '*' ? null : name ?? null);

// Whoever faced off this round has had their go (team.faced); the next round's face-off goes on from there.
const facedOff = ({ stage, teams, facers }) => (stage === 'ready' ? teams : teams.map((t, i) => (facers?.[i] && facers[i] !== '*' ? { ...t, faced: facers[i] } : t)));

// The face-off once somebody has buzzed in: who answers now ({ team, name }), or which team won it ({ won }).
// Whoever buzzed answers first, then the other player. The top answer wins on the spot, otherwise the better
// one of the two. If neither is on the board, the next in line on each team get a try.
export function faceoffNow({ stage, first, firstName, said = [], facers, teams }) {
  if (stage !== 'faceoff' || first == null) return null;
  const teamOf = (k) => (k % 2 ? 1 - first : first);
  let best = -1;
  said.forEach((a, k) => a >= 0 && (best < 0 || a < said[best]) && (best = k));
  if (best >= 0 && (said[best] === 0 || said.length % 2 === 0)) return { won: teamOf(best) };
  const team = teamOf(said.length);
  const name = further(teams[team], facers?.[team], Math.floor(said.length / 2));
  // "Anyone on the team": then it's whoever buzzed.
  return { team, name: name ?? (said.length ? null : firstName ?? null) };
}

// A team starts playing: next in line after its last player in the face-off.
function firstTurn({ first, said = [], facers, teams }, team) {
  const answers = first == null ? 1 : Math.ceil((said.length - (team === first ? 0 : 1)) / 2);
  return playerAfter(teams[team], further(teams[team], facers?.[team], answers - 1) ?? teams[team].faced);
}
const nextTurn = (state) => playerAfter(state.teams[state.control], state.turn);

// `name` can't go right now: `to` takes their place wherever they were up.
function handOver(state, team, name, to) {
  if (state.phase !== 'round') return state;
  const facers = state.stage === 'ready' ? state.facers?.map((f, i) => (i === team && samePlayer(f, name) ? to : f)) : state.facers;
  return { ...state, facers, turn: state.control === team && samePlayer(state.turn, name) ? to : state.turn };
}
// Names can arrive late (a phone that picks its team once the game is on): they take the places nobody had.
function fillIn(state) {
  if (state.phase !== 'round') return state;
  if (state.stage === 'ready') return { ...state, facers: state.teams.map((t, i) => state.facers?.[i] ?? playerAfter(t, t.faced)) };
  return state.stage === 'play' && !state.turn ? { ...state, turn: firstTurn(state, state.control) } : state;
}

function newRound(state, roundNum) {
  const [q, ...queue] = state.queue;
  if (!q) return finishGame(state); // out of questions
  const teams = facedOff(state);
  return {
    ...state,
    phase: 'round',
    queue,
    roundNum,
    q,
    teams,
    revealed: q.answers.map(() => false),
    // ready: the face-off players come up, question still hidden | faceoff: question shown, buzz in
    stage: 'ready', // ready | faceoff | play | steal | done
    // Who faces off for each team: a player's name, '*' for anyone on the team, or null (no names yet).
    facers: teams.map((t) => playerAfter(t, t.faced)),
    first: null, // the team that buzzed in, and the player's name if their phone said so
    firstName: null,
    said: [], // the answers in the face-off, in order: which one on the board, or -1 for none of them
    turn: null, // who answers now, while a team is playing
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
    turn: null,
    roundWinner: team,
    awarded: points,
    teams: state.teams.map((t, i) => (i === team ? { ...t, score: t.score + points } : t)),
  };
}

export function leader(teams) {
  return teams[0].score >= teams[1].score ? 0 : 1;
}
// Who won the game: the team with the most points. With the same score it's the one that won Fast Money, or a tie: null.
export function winner({ teams, fast }) {
  if (teams[0].score !== teams[1].score) return leader(teams);
  return fast?.step === 'done' && fastWon(fast) ? fast.team : null;
}

// set: 'kids' for the kids' version. members: the players the host put on each team, e.g. [['Mom', 'Sam'], ['Dad']].
// onePhone: each team plays on one phone, its buzzer.
export function startGame({ set = 'standard', names, members = null, target, fastMoney, onePhone = false, rounds, fast }) {
  return newRound(
    {
      set,
      teams: names.map((name, i) => ({ name, score: 0, ...(members?.[i]?.length ? { members: members[i] } : {}) })),
      target,
      fastMoney,
      onePhone,
      queue: rounds,
      fastPool: fast,
      fast: null,
    },
    1
  );
}

function revealAnswer(state, i) {
  if (state.phase !== 'round' || state.stage === 'ready' || !state.q.answers[i] || state.revealed[i]) return state;
  const revealed = state.revealed.map((r, idx) => r || idx === i);
  const s = { ...state, revealed };
  if (state.stage === 'done') return s; // showing what nobody guessed: no points
  s.bank = total(state.q.answers, revealed);
  if (state.stage === 'faceoff') s.said = [...(state.said ?? []), i];
  if (state.stage === 'steal') return award(s, 1 - state.control);
  if (state.stage === 'play') {
    if (revealed.every(Boolean)) return award(s, state.control);
    s.turn = nextTurn(state);
  }
  return s;
}

function strike(state) {
  if (state.phase !== 'round' || state.stage === 'done' || state.stage === 'ready') return state;
  const id = (state.flash?.id ?? 0) + 1;
  if (state.stage === 'faceoff') return { ...state, said: [...(state.said ?? []), -1], flash: { id, count: 1 } };
  if (state.stage === 'steal') return { ...award(state, state.control), flash: { id, count: 1 } };
  const strikes = state.strikes + 1;
  const out = strikes >= 3;
  return { ...state, strikes, flash: { id, count: strikes }, stage: out ? 'steal' : 'play', turn: out ? null : nextTurn(state) };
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
// Nobody has to type while the clock runs: the answers are filled in afterwards, in the "check" step. Then they're
// revealed one at a time, in two steps like on the show: first what the player said, then what the survey says.

export const fastSeconds = (player, set) => setting('fastMoneySeconds', set)?.[player] ?? (player ? 25 : 20);
export const fastTarget = () => config.fastMoneyTarget ?? 200;

const emptyAnswers = () => Array.from({ length: FAST_COUNT }, () => ({ text: '', points: null, shown: false, done: false }));
const again = (a) => ({ ...a, text: '' });

function startFast(state, team) {
  const teams = facedOff(state);
  const one = playerAfter(teams[team], teams[team].faced);
  const two = playerAfter(teams[team], one);
  return {
    ...state,
    teams,
    phase: 'fast',
    fast: {
      team,
      players: [one, samePlayer(one, two) ? null : two], // the next two in line, unless the host picks others
      questions: state.fastPool.slice(0, FAST_COUNT),
      player: 0,
      step: 'ready', // ready | answering | check | reveal | done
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
export const fastWon = (fast) => fastTotal(fast) >= fastTarget();

// The next step of the reveal for answer i, as an action. The points are those of the survey answer it matches.
export function revealNext({ answers, player, questions }, i) {
  const { text, shown } = answers[player][i];
  if (text && !shown) return { type: 'fastShow', i };
  const survey = questions[i].answers;
  return { type: 'fastScore', i, points: survey[surveyMatch(text, survey)]?.points ?? 0 };
}

function fast(state, action) {
  const f = state.fast;
  if (state.phase !== 'fast' || !f) return state;
  const mine = f.answers[f.player];
  const setMine = (list, extra = {}) => ({
    ...state,
    fast: { ...f, ...extra, answers: f.answers.map((a, p) => (p === f.player ? list : a)) },
  });
  const edit = (i, change, extra) => setMine(mine.map((a, k) => (k === i ? change(a) : a)), extra);
  // action.i: the question a button was pressed on, so pressing it twice doesn't skip one.
  const asking = f.step === 'answering' && (action.i == null || action.i === f.idx);

  switch (action.type) {
    // Who plays, until their clock starts. Picking the other player swaps the two.
    case 'fastPlayer': {
      const { player: p, name } = action;
      if (f.step !== 'ready' || ![0, 1].includes(p) || p < f.player) return state;
      const players = [...(f.players ?? [null, null])];
      if (samePlayer(players[1 - p], name)) {
        if (f.player === 1) return state; // the first one has already played
        players[1 - p] = players[p];
      }
      players[p] = name || null;
      return { ...state, fast: { ...f, players } };
    }
    case 'fastStart':
      if (f.step !== 'ready') return state;
      return { ...state, fast: { ...f, step: 'answering', idx: 0, endsAt: Date.now() + fastSeconds(f.player, state.set) * 1000 } };
    // What they said: typed as they go, or once the clock has stopped.
    case 'fastType':
      if (!['answering', 'check'].includes(f.step) || !mine[action.i]) return state;
      return edit(action.i, (a) => ({ ...a, text: String(action.text ?? '').trimStart().slice(0, 60) }));
    // They've answered (whether or not anybody got it down): on to the next question.
    case 'fastAnswer': {
      if (!asking) return state;
      const list = mine.map((a, i) => (i === f.idx ? { ...a, done: true } : a));
      const idx = nextOpen(list, f.idx);
      return setMine(list, idx < 0 ? { step: 'check', idx: 0, endsAt: null } : { idx });
    }
    // "Pass": come back to it if there's time.
    case 'fastPass': {
      if (!asking) return state;
      const idx = nextOpen(mine, f.idx);
      return edit(f.idx, again, idx < 0 ? {} : { idx });
    }
    // Player 2 said what player 1 said: something else, please.
    case 'fastDuplicate':
      return asking ? edit(f.idx, again) : state;
    case 'fastTimeUp':
      return f.step === 'answering' ? { ...state, fast: { ...f, step: 'check', idx: 0, endsAt: null } } : state;
    // The answers are right: start revealing them.
    case 'fastReveal':
      return f.step === 'check' ? setMine(mine.map((a) => ({ ...a, text: a.text.trim() })), { step: 'reveal' }) : state;
    // Step one: what they said. The next answer has to wait until this one has its points.
    case 'fastShow': {
      const a = mine[action.i];
      if (f.step !== 'reveal' || !a || a.shown || waiting(mine) >= 0) return state;
      return edit(action.i, (x) => ({ ...x, shown: true }));
    }
    // Step two: what the survey says, for the answer that's up. (If they said nothing, there was nothing to show first.)
    case 'fastScore': {
      const a = mine[action.i];
      const up = waiting(mine);
      if (f.step !== 'reveal' || !a || a.points != null || (up < 0 ? a.text : up !== action.i)) return state;
      const s = edit(action.i, (x) => ({ ...x, shown: true, points: Math.max(0, action.points) }));
      // With enough points it's won on the spot: the rest stays covered, and Player 2 doesn't have to play anymore.
      const over = fastWon(s.fast) || (f.player === 1 && revealAt(s.fast.answers[1]) < 0);
      return over ? { ...s, fast: { ...s.fast, step: 'done' } } : s;
    }
    case 'fastNextPlayer':
      if (f.step !== 'reveal' || f.player !== 0 || revealAt(mine) >= 0) return state;
      return { ...state, fast: { ...f, player: 1, step: 'ready', idx: 0 } };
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
      return { ...state, facers: state.teams.map((t, i) => (i === action.team ? action.name || playerAfter(t, t.faced) : state.facers?.[i] ?? null)) };
    // Players are up front: show the question (buzzing opens with it).
    case 'startFaceoff':
      if (state.phase !== 'round' || state.stage !== 'ready') return state;
      return { ...state, stage: 'faceoff', faceoffNum: (state.faceoffNum ?? 0) + 1 };
    // A phone buzzed in.
    case 'buzzed':
      if (state.phase !== 'round' || state.stage !== 'faceoff' || state.first != null || ![0, 1].includes(action.team)) return state;
      return { ...state, first: action.team, firstName: action.name || null, said: [] };
    // That buzz didn't count: open it again for both players.
    case 'reopen':
      if (state.phase !== 'round' || state.stage !== 'faceoff') return state;
      return { ...state, first: null, firstName: null, said: [], faceoffNum: (state.faceoffNum ?? 0) + 1 };
    case 'play':
      if (state.phase !== 'round' || !['ready', 'faceoff', 'play'].includes(state.stage) || ![0, 1].includes(action.team)) return state;
      if (state.stage === 'play' && state.control === action.team) return state;
      return { ...state, stage: 'play', control: action.team, turn: firstTurn(state, action.team) };
    // Whoever's turn it is can't go: on to the next one.
    case 'skip': {
      if (state.phase !== 'round' || state.stage !== 'play' || (action.name && !samePlayer(action.name, state.turn))) return state;
      const turn = nextTurn(state);
      return turn && !samePlayer(turn, state.turn) ? { ...state, turn } : state;
    }
    // Somebody joins a team, at the end of its line (and leaves the other team's).
    case 'join': {
      const { team } = action;
      const name = (action.name || '').trim();
      if (!name || !state.teams[team] || has(state.teams[team].members, name)) return state;
      const without = (list) => (list ?? []).filter((n) => !samePlayer(n, name));
      const teams = state.teams.map((t, i) => (i === team ? { ...t, members: [...(t.members ?? []), name] } : { ...t, members: without(t.members), out: without(t.out) }));
      const heir = playerAfter(state.teams[1 - team], name);
      return fillIn(handOver({ ...state, teams }, 1 - team, name, samePlayer(heir, name) ? null : heir));
    }
    // Somebody sits out for a while, or is back. If they were up, the next in line goes.
    case 'sit': {
      const t = state.teams[action.team];
      const name = t?.members?.find((m) => samePlayer(m, action.name));
      if (!name || isOut(t, name) === Boolean(action.out)) return state;
      const now = { ...t, out: action.out ? [...(t.out ?? []), name] : t.out.filter((n) => !samePlayer(n, name)) };
      const s = { ...state, teams: state.teams.map((x, i) => (i === action.team ? now : x)) };
      return fillIn(action.out ? handOver(s, action.team, name, playerAfter(now, name)) : s);
    }
    case 'next':
      return next(state);
    case 'swapQuestion': {
      // Don't like this one? Only before anything is revealed.
      if (state.phase !== 'round' || !['ready', 'faceoff'].includes(state.stage) || state.revealed.some(Boolean)) return state;
      // Keep the face-off players; a swap before the reveal stays hidden. Otherwise buzzing opens for the new one.
      const s = { ...newRound({ ...state, queue: [...state.queue, state.q] }, state.roundNum), teams: state.teams, facers: state.facers };
      return state.stage === 'faceoff' ? { ...s, stage: 'faceoff', faceoffNum: (state.faceoffNum ?? 0) + 1 } : s;
    }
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
