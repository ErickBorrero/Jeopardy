// Who Wants to Be a Millionaire: the rules. Plain functions on plain objects (no React),
// so the TV can save the game, undo, and send it to the host remote.
//
// A night of Millionaire: players take turns in the hot seat. Each turn they climb the
// money ladder until they miss, walk away, or win the million. Whatever they leave with
// is added to their total, and the biggest total at the end of the night wins.
// With teams, each "player" is a team: anyone on the team's phones can answer for it.

export const LETTERS = ['A', 'B', 'C', 'D'];

// Safe havens: once you've answered the question at that step, you can't drop below it.
// levels: which difficulty (1–15) each step's question comes from.
export const LADDERS = {
  classic: {
    label: 'Classic: 15 questions',
    amounts: [100, 200, 300, 500, 1000, 2000, 4000, 8000, 16000, 32000, 64000, 125000, 250000, 500000, 1000000],
    safe: [4, 9],
    levels: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  },
  quick: {
    label: 'Quick: 10 questions',
    amounts: [500, 1000, 2000, 5000, 10000, 25000, 50000, 100000, 250000, 1000000],
    safe: [3, 6],
    levels: [1, 2, 4, 5, 7, 9, 10, 12, 14, 15],
  },
};

// Question sets. Each player (or team) has their own: the hot seat asks them questions from
// it, and in Fastest Finger each phone gets an order question from its player's set.
export const SETS = {
  standard: 'Adults',
  kids: 'Kids',
  toddler: 'Toddlers',
  spanish: 'Español',
  bible: 'Bible',
};
const okSet = (s, fallback = 'standard') => (SETS[s] ? s : fallback);
// A player's set (games saved before sets were per player have one set for everyone: g.set).
export const setOf = (g, player) => okSet(g.players[player]?.set, okSet(g.set));
// The sets the players in a Fastest Finger round use, in SETS order. who: player indexes.
export const setsIn = (g, who) => Object.keys(SETS).filter((k) => who.some((i) => setOf(g, i) === k));

export const money = (n) => `$${Math.round(n).toLocaleString('en-US')}`;
export const ladderOf = (g) => LADDERS[g.ladder] ?? LADDERS.classic;

// What the contestant has banked (answered correctly so far).
export function banked(g) {
  const h = g.hot;
  const { amounts } = ladderOf(g);
  if (!h) return 0;
  if (h.stage === 'right' || h.stage === 'won') return amounts[h.step];
  return h.step > 0 ? amounts[h.step - 1] : 0;
}
// What they keep if they get the current question wrong.
export function guaranteed(g) {
  const h = g.hot;
  const { amounts, safe } = ladderOf(g);
  if (!h) return 0;
  const reached = safe.filter((s) => s < h.step);
  return reached.length ? amounts[reached[reached.length - 1]] : 0;
}
export const playingFor = (g) => (g.hot ? ladderOf(g).amounts[g.hot.step] : 0);
export const levelFor = (g, step) => ladderOf(g).levels[step] ?? 15;
export const isLastStep = (g) => g.hot && g.hot.step === ladderOf(g).amounts.length - 1;
// The contestant's turn is over (they leave with hot.winnings).
export const turnOver = (h) => h && ['wrong', 'walked', 'won'].includes(h.stage);

// members (teams only): the names of the phones on each team, e.g. [['Mom', 'Sam'], ['Dad']].
// sets: each player's (team's) question set, e.g. ['standard', 'toddler']; set: the default.
export function startGame({ names, ladder, set, sets = [], members = null }) {
  const def = okSet(set);
  return {
    v: 1,
    phase: 'pick', // pick (who's next) | ff (Fastest Finger First) | hot (hot seat) | over
    teams: Boolean(members),
    players: names.map((name, i) => ({
      name,
      set: okSet(sets[i], def),
      total: 0,
      turns: 0,
      best: 0,
      ...(members ? { members: members[i] ?? [] } : {}),
    })),
    ladder: LADDERS[ladder] ? ladder : 'classic',
    set: def,
    hot: null,
    ff: null,
    last: null, // the last turn: { player, amount, how }
  };
}

function newSeat(player, q) {
  return {
    player,
    step: 0,
    q, // { id, question, answers[4], correct }
    stage: 'ask', // ask | final (locked in) | right | wrong | walked | won
    selected: null,
    hidden: [], // answers taken away by 50:50
    used: { fifty: false, audience: false, phone: false },
    audience: null, // { stage: 'voting' } | { stage: 'shown', pct[4], votes, simulated }
    phoneEnds: null, // Phone a Friend timer: when it runs out (ms timestamp)
    friend: null, // the AI friend's answer: { pick, sure: 'sure'|'think'|'guess', pct, at }
    winnings: 0,
  };
}

// Ask the Audience results: turn vote counts into percentages that add up to 100.
export function toPercents(counts) {
  const total = counts.reduce((a, b) => a + b, 0);
  if (!total) return counts.map(() => 0);
  const raw = counts.map((c) => (c * 100) / total);
  const pct = raw.map(Math.floor);
  let left = 100 - pct.reduce((a, b) => a + b, 0);
  raw
    .map((r, i) => [r - Math.floor(r), i])
    .sort((a, b) => b[0] - a[0])
    .forEach(([, i]) => left-- > 0 && pct[i]++);
  return pct;
}

const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
// How often the pretend helpers (studio audience, AI friend) know the answer: almost always on
// the easy questions, about two times in three on the million-dollar one.
const knowsIt = (level) => Math.random() < 0.97 - (level - 1) * 0.02;

// No phones voted: a pretend studio audience. When it knows the answer it's sure on easy
// questions and less sure on hard ones. When it's wrong it's never sure: the vote is split,
// with the right answer a close second.
export function studioAudience(correct, hidden, level) {
  const open = [0, 1, 2, 3].filter((i) => !hidden.includes(i));
  const wrong = open.filter((i) => i !== correct);
  const shares = [0, 0, 0, 0];
  if (knowsIt(level) || !wrong.length) {
    shares[correct] = Math.min(0.92, Math.max(0.4, 0.8 - (level - 1) * 0.028 + rand(-0.07, 0.07)) + (open.length === 2 ? 0.12 : 0));
  } else {
    const fav = pickOne(wrong);
    if (open.length === 2) {
      shares[fav] = rand(0.52, 0.6);
    } else {
      shares[fav] = rand(0.31, 0.4);
      shares[correct] = shares[fav] - rand(0.03, 0.1);
    }
  }
  const left = 1 - shares.reduce((x, y) => x + y, 0);
  const rest = open.filter((i) => !shares[i]);
  const weights = rest.map(() => rand(0.3, 1));
  const total = weights.reduce((x, y) => x + y, 0) || 1;
  rest.forEach((i, k) => (shares[i] = (left * weights[k]) / total));
  return toPercents(shares.map((x) => Math.round(x * 1000)));
}

// Phone a Friend with nobody to call: a pretend "AI friend". It's right most of the time
// (more on easy questions), and when it's wrong it doesn't sound sure.
export function aiFriend(correct, hidden, level) {
  const open = [0, 1, 2, 3].filter((i) => !hidden.includes(i));
  const wrong = open.filter((i) => i !== correct);
  const right = knowsIt(level) || !wrong.length;
  const pick = right ? correct : pickOne(wrong);
  let sure;
  if (right) sure = Math.random() < Math.max(0.2, 0.85 - (level - 1) * 0.05) ? 'sure' : Math.random() < 0.75 ? 'think' : 'guess';
  else sure = Math.random() < 0.55 ? 'think' : 'guess';
  const pct = Math.round(sure === 'sure' ? rand(85, 99) : sure === 'think' ? rand(55, 78) : rand(30, 50));
  return { pick, sure, pct };
}

// Fastest Finger results from the phones' answers, fastest right answer first.
export function ffResults(g, poll) {
  if (!poll || poll.kind !== 'order' || !g.ff) return [];
  return Object.values(poll.responses)
    .filter((r) => r.team != null && g.players[r.team])
    .map((r) => {
      // Each player is checked against their own set's question.
      const q = g.ff.qs[setOf(g, r.team)];
      return { player: r.team, ms: r.ms, correct: Boolean(q) && r.value.every((v, k) => v === q.order[k]) };
    })
    .sort((a, b) => b.correct - a.correct || a.ms - b.ms);
}
export function reduce(g, a) {
  const h = g.hot;
  const patchHot = (p) => ({ ...g, hot: { ...h, ...p } });
  switch (a.type) {
    // ---- who plays next
    case 'seat':
      if (g.phase === 'hot' || g.phase === 'over' || !g.players[a.player] || !a.q) return g;
      return { ...g, phase: 'hot', ff: null, hot: newSeat(a.player, a.q) };

    // Change a player's question set between turns (the next question they get comes from it).
    case 'playerSet':
      if (!g.players[a.player] || !SETS[a.set] || (g.phase === 'hot' && g.hot.player === a.player)) return g;
      return { ...g, players: g.players.map((p, i) => (i === a.player ? { ...p, set: a.set } : p)) };

    // qs: one order question per set in play, e.g. { standard: q, toddler: q }
    case 'ffStart':
      if (g.phase !== 'pick' || !a.qs || !Object.keys(a.qs).length) return g;
      return { ...g, phase: 'ff', ff: { qs: a.qs, stage: 'open', revealed: 0, results: [] } };
    // results: [{ player, ms, correct }], fastest first
    case 'ffStop':
      if (g.phase !== 'ff' || g.ff.stage !== 'open') return g;
      return { ...g, ff: { ...g.ff, stage: 'reveal', results: a.results } };
    case 'ffReveal':
      if (g.phase !== 'ff' || g.ff.stage !== 'reveal') return g;
      return {
        ...g,
        ff: { ...g.ff, revealed: g.ff.revealed + 1, stage: g.ff.revealed + 1 >= 4 ? 'results' : 'reveal' },
      };
    case 'ffCancel':
      if (g.phase !== 'ff') return g;
      return { ...g, phase: 'pick', ff: null };

    // ---- the hot seat
    case 'select':
      if (g.phase !== 'hot' || h.stage !== 'ask' || !(a.i >= 0 && a.i < 4) || h.hidden.includes(a.i)) return g;
      // keep: from the contestant's phone, a tap always picks (never un-picks).
      return patchHot({ selected: h.selected === a.i && !a.keep ? null : a.i });
    case 'final':
      if (g.phase !== 'hot' || h.stage !== 'ask' || h.selected == null) return g;
      return patchHot({ stage: 'final', phoneEnds: null, audience: h.audience?.stage === 'voting' ? null : h.audience });
    case 'reveal': {
      if (g.phase !== 'hot' || h.stage !== 'final') return g;
      if (h.selected !== h.q.correct) return patchHot({ stage: 'wrong', winnings: guaranteed(g) });
      if (isLastStep(g)) return patchHot({ stage: 'won', winnings: ladderOf(g).amounts[h.step] });
      return patchHot({ stage: 'right' });
    }
    case 'next':
      if (g.phase !== 'hot' || h.stage !== 'right' || !a.q) return g;
      return patchHot({ step: h.step + 1, q: a.q, stage: 'ask', selected: null, hidden: [], audience: null, phoneEnds: null, friend: null });
    // Host override (from the host remote): a wrong answer counts as right, so they keep climbing.
    case 'forgive':
      if (g.phase !== 'hot' || h.stage !== 'wrong') return g;
      if (isLastStep(g)) return patchHot({ stage: 'won', winnings: ladderOf(g).amounts[h.step] });
      return patchHot({ stage: 'right', winnings: 0 });
    case 'walk':
      if (g.phase !== 'hot' || h.stage !== 'ask') return g;
      return patchHot({ stage: 'walked', winnings: banked(g), phoneEnds: null, audience: null });

    // ---- lifelines
    case 'fifty': {
      if (g.phase !== 'hot' || h.stage !== 'ask' || h.used.fifty) return g;
      const wrong = [0, 1, 2, 3].filter((i) => i !== h.q.correct && !h.hidden.includes(i));
      // Keep one wrong answer (at random), take away the others.
      const keep = wrong[Math.floor(Math.random() * wrong.length)];
      const hidden = wrong.filter((i) => i !== keep);
      return patchHot({
        used: { ...h.used, fifty: true },
        hidden,
        selected: hidden.includes(h.selected) ? null : h.selected,
      });
    }
    case 'audience':
      if (g.phase !== 'hot' || h.stage !== 'ask' || h.used.audience) return g;
      return patchHot({ used: { ...h.used, audience: true }, audience: { stage: 'voting' } });
    // counts: votes for A–D from the phones (all zero = use the studio audience)
    case 'audienceShow': {
      if (g.phase !== 'hot' || h.audience?.stage !== 'voting') return g;
      const counts = (a.counts ?? [0, 0, 0, 0]).map((c, i) => (h.hidden.includes(i) ? 0 : c));
      const votes = counts.reduce((x, y) => x + y, 0);
      const pct = votes ? toPercents(counts) : studioAudience(h.q.correct, h.hidden, levelFor(g, h.step));
      return patchHot({ audience: { stage: 'shown', pct, votes, simulated: !votes } });
    }
    case 'audienceHide':
      if (g.phase !== 'hot' || !h.audience) return g;
      return patchHot({ audience: h.audience.stage === 'voting' ? null : { ...h.audience, stage: 'hidden' } });
    case 'phone':
      if (g.phase !== 'hot' || h.stage !== 'ask' || h.used.phone) return g;
      return patchHot({ used: { ...h.used, phone: true }, phoneEnds: a.now + a.seconds * 1000 });
    case 'phoneEnd':
      if (g.phase !== 'hot' || h.phoneEnds == null) return g;
      return patchHot({ phoneEnds: null });
    // Nobody to call? Ask the AI friend instead (uses up Phone a Friend).
    case 'aiFriend': {
      if (g.phase !== 'hot' || h.stage !== 'ask' || h.friend) return g;
      const friend = { ...aiFriend(h.q.correct, h.hidden, levelFor(g, h.step)), at: a.now };
      return patchHot({ used: { ...h.used, phone: true }, phoneEnds: null, friend });
    }

    // The host gives a used lifeline back (which: 'fifty' | 'audience' | 'phone').
    // Anything it already did on this question stays (answers taken away, votes shown).
    case 'restore': {
      if (g.phase !== 'hot' || !(a.which in h.used) || !h.used[a.which]) return g;
      return patchHot({ used: { ...h.used, [a.which]: false } });
    }

    // ---- end of a turn: add the winnings to the player's total
    case 'bank': {
      if (g.phase !== 'hot' || !turnOver(h)) return g;
      const players = g.players.map((p, i) =>
        i === h.player ? { ...p, total: p.total + h.winnings, turns: p.turns + 1, best: Math.max(p.best, h.winnings) } : p
      );
      return { ...g, phase: 'pick', players, hot: null, last: { player: h.player, amount: h.winnings, how: h.stage } };
    }

    case 'end':
      if (g.phase === 'hot' && !turnOver(h)) return g;
      if (g.phase === 'hot') return { ...reduce(g, { type: 'bank' }), phase: 'over' };
      return { ...g, phase: 'over', ff: null };
    case 'resume':
      if (g.phase !== 'over') return g;
      return { ...g, phase: 'pick' };
    default:
      return g;
  }
}
