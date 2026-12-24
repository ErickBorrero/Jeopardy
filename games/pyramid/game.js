// Pyramid rules. Teams of two: one gives clues, the other guesses, against the clock.
//   Main game:       teams take turns picking a category from the pyramid. 7 words, 30 seconds, a point each.
//   Tie-breaker:     tied teams each play one more category, until somebody is ahead.
//   Winner's Circle: the winning team climbs six boxes. The clue-giver lists things ("a couch, a stool…")
//                    and the partner has to name the category ("Things you sit on"). All six wins the big prize.
//
// Everything here is plain data in, plain data out (no React, no clocks, no randomness), so the TV, the
// undo button and the tests all share it. The TV picks the categories and passes them in.

export const SETS = { standard: 'Regular words', kids: 'Kids (easy words)', spanish: 'Spanish (Español)' };
export const WORDS = 7; // words in a category
export const BOXES = 6; // categories in the Winner's Circle
export const DEFAULTS = { timer: 30, circleTime: 60, circle: { values: [50, 50, 50, 100, 100, 200], grand: 10000 } };

// How many boxes in each row for n categories, top to bottom: 6 → [1, 2, 3], 8 → [1, 3, 4].
export function pyramidRows(n) {
  let k = 0;
  while (((k + 1) * (k + 2)) / 2 <= n) k += 1;
  const rows = Array.from({ length: k }, (_, i) => i + 1);
  let extra = n - (k * (k + 1)) / 2;
  for (let i = k - 1; extra > 0; i = i > 0 ? i - 1 : k - 1) {
    rows[i] += 1;
    extra -= 1;
  }
  return rows;
}

// Players into teams of two, in order. With an odd number, the last team has three.
export function pairUp(list) {
  const teams = [];
  for (let i = 0; i < list.length; i += 2) teams.push(list.slice(i, i + 2));
  if (teams.length > 1 && teams[teams.length - 1].length === 1) teams[teams.length - 2].push(...teams.pop());
  return teams;
}

// teams: [{ name, set, members: [player index] }]. tiles: [{ cats: { set: { title, hint, words } } }], one per turn.
export function startGame({ players, teams, tiles, timer = DEFAULTS.timer, circleTime = DEFAULTS.circleTime, cfg = {} }) {
  return {
    v: 1,
    cfg: { circle: { ...DEFAULTS.circle, ...(cfg.circle ?? {}) } },
    players: players.map((p) => ({ name: p.name })),
    teams: teams.map((t) => ({ name: t.name, set: t.set in SETS ? t.set : 'standard', members: t.members })),
    timer,
    circleTime, // 0: no Winner's Circle
    perTeam: tiles.length / teams.length, // rounds for each team
    phase: 'intro', // intro | pick | ready | play | result | over
    tiles: tiles.map((t) => ({ cats: t.cats, by: null })),
    order: teams.map((_, i) => i), // the teams taking turns (only the tied ones in a tie-breaker)
    turn: 0,
    tie: false,
    giver: null, // the player giving clues
    run: null, // the category being played
    rounds: [], // [{ team, title, points }]
    circle: null, // how the Winner's Circle went: { right, prize, grand }
  };
}

export const teamOf = (g, player) => g.teams.findIndex((t) => t.members.includes(player));
export const teamUp = (g) => g.run?.team ?? g.order[g.turn % g.order.length];
export const score = (g, team) => g.rounds.reduce((n, r) => n + (r.team === team ? r.points : 0), 0);
export function leaders(g) {
  const all = g.teams.map((_, i) => score(g, i));
  const top = Math.max(...all);
  return all.flatMap((s, i) => (s === top ? [i] : []));
}

const rightIn = (run) => Object.values(run.marks).filter((m) => m === 'right').length;
export function prizeOf(run, circle = DEFAULTS.circle) {
  if (rightIn(run) === run.items.length) return circle.grand;
  return run.items.reduce((n, _, i) => n + (run.marks[i] === 'right' ? circle.values[i] ?? 0 : 0), 0);
}

// The clue-giver takes turns within the team, until the team says otherwise.
function nextGiver(g, team) {
  const { members } = g.teams[team];
  return members[g.rounds.filter((r) => r.team === team).length % members.length];
}

function toPick(g) {
  const next = { ...g, phase: 'pick', run: null };
  return { ...next, giver: nextGiver(next, teamUp(next)) };
}

const makeRun = (kind, team, { title, hint, items, time, tile = null }) => ({
  kind, // 'round' | 'circle'
  team,
  tile,
  title,
  hint,
  items,
  queue: items.map((_, i) => i), // still to get; the first one is up now. A pass goes to the back.
  marks: {}, // { index: 'right' | 'foul' }
  time,
  left: time * 1000, // while the clock isn't running
  endsAt: null,
  paused: false,
  timeUp: false,
});

// The score of the round on the result screen (it changes when the host corrects a word).
function settle(g) {
  const { run } = g;
  if (run.kind === 'circle') return { ...g, circle: { right: rightIn(run), prize: prizeOf(run, g.cfg.circle), grand: rightIn(run) === run.items.length } };
  return { ...g, rounds: [...g.rounds.slice(0, run.at), { team: run.team, title: run.title, points: rightIn(run) }] };
}

function finishRun(g, now, timeUp = false) {
  const { run } = g;
  const left = timeUp ? 0 : run.paused ? run.left : Math.max(0, run.endsAt - now);
  return settle({ ...g, phase: 'result', run: { ...run, at: g.rounds.length, endsAt: null, paused: false, left, timeUp } });
}

// What comes after the result screen: 'pick' | 'tie' | 'circle' | 'over'. The TV has to bring the
// categories for 'tie' (tiles) and 'circle' (items).
export function nextStep(g) {
  if (g?.phase !== 'result') return null;
  if (g.run.kind === 'circle') return 'over';
  if (g.turn + 1 < g.tiles.length) return 'pick';
  if (leaders(g).length > 1) return 'tie';
  return g.circleTime ? 'circle' : 'over';
}

export function reduce(g, a) {
  if (!g) return g;
  const { run } = g;
  switch (a.type) {
    case 'begin':
      return g.phase === 'intro' ? toPick(g) : g;

    // Who gives the clues: only before the clock starts, and only somebody on the team that's up.
    case 'giver':
      if (!['pick', 'ready'].includes(g.phase) || a.player === g.giver || !g.teams[teamUp(g)].members.includes(a.player)) return g;
      return { ...g, giver: a.player };

    case 'choose': {
      const tile = g.tiles[a.tile];
      if (g.phase !== 'pick' || !tile || tile.by != null) return g;
      const team = teamUp(g);
      const cat = tile.cats[g.teams[team].set];
      return {
        ...g,
        phase: 'ready',
        tiles: g.tiles.map((t, i) => (i === a.tile ? { ...t, by: team } : t)),
        run: makeRun('round', team, { title: cat.title, hint: cat.hint, items: cat.words, time: g.timer, tile: a.tile }),
      };
    }

    case 'start':
      if (g.phase !== 'ready') return g;
      return { ...g, phase: 'play', run: { ...run, endsAt: a.now + run.left } };

    // result: 'right' | 'pass' | 'foul' (a clue that isn't allowed: the word is out).
    // index: the word the button was for, so a double tap doesn't count for the next word too.
    case 'mark': {
      if (g.phase !== 'play' || run.paused || (a.index != null && a.index !== run.queue[0])) return g;
      const [cur, ...rest] = run.queue;
      if (a.result === 'pass') return rest.length ? { ...g, run: { ...run, queue: [...rest, cur] } } : g;
      if (a.result !== 'right' && a.result !== 'foul') return g;
      const next = { ...g, run: { ...run, queue: rest, marks: { ...run.marks, [cur]: a.result } } };
      return rest.length ? next : finishRun(next, a.now);
    }

    case 'pause':
      if (g.phase !== 'play') return g;
      if (run.paused) return { ...g, run: { ...run, paused: false, endsAt: a.now + run.left } };
      return { ...g, run: { ...run, paused: true, left: Math.max(0, run.endsAt - a.now), endsAt: null } };

    case 'tick':
      return g.phase === 'play' && !run.paused && a.now >= run.endsAt ? finishRun(g, a.now, true) : g;

    // The host stops the round early.
    case 'stop':
      return g.phase === 'play' ? finishRun(g, a.now) : g;

    // On the result screen: the host corrects a word (a last-second answer, a slip of the thumb).
    case 'fix': {
      if (g.phase !== 'result' || !(a.index in run.items)) return g;
      const marks = { ...run.marks };
      if (marks[a.index] === 'right') delete marks[a.index];
      else marks[a.index] = 'right';
      return settle({ ...g, run: { ...run, marks } });
    }

    case 'next': {
      const step = nextStep(g);
      if (step === 'pick') return toPick({ ...g, turn: g.turn + 1 });
      if (step === 'tie') {
        const tied = leaders(g);
        if (a.tiles?.length !== tied.length) return g;
        return toPick({ ...g, tie: true, order: tied, turn: 0, tiles: a.tiles.map((t) => ({ cats: t.cats, by: null })) });
      }
      if (step === 'circle') {
        if (a.items?.length !== BOXES) return g;
        const team = leaders(g)[0];
        return { ...g, phase: 'ready', giver: nextGiver(g, team), run: makeRun('circle', team, { title: "Winner's Circle", hint: '', items: a.items, time: g.circleTime }) };
      }
      return step === 'over' ? { ...g, phase: 'over', run: null } : g;
    }

    case 'end':
      return g.phase === 'intro' || g.phase === 'over' ? g : { ...g, phase: 'over', run: null };

    default:
      return g;
  }
}

// Undo, without giving time back or taking it away. Undoing the mark that ended a round stops the clock
// where it was, so nobody loses seconds while the host sorts it out.
export function undoTo(cur, prev) {
  if (prev.phase !== 'play') return prev;
  if (cur.phase === 'play') return { ...prev, run: { ...prev.run, endsAt: cur.run.endsAt, left: cur.run.left, paused: cur.run.paused } };
  if (cur.phase !== 'result') return prev;
  if (cur.run.left > 0) return { ...prev, run: { ...prev.run, endsAt: null, left: cur.run.left, paused: true } };
  return finishRun(prev, 0, true);
}

// What every phone may know. The words still to guess are not in here: they only go to the clue-giver's
// phone (secretFor) and the host remote.
export function publicView(g) {
  if (!g) return null;
  const { run } = g;
  const over = g.phase === 'result' || g.phase === 'over';
  const team = g.phase === 'over' ? null : teamUp(g);
  const set = g.teams[team ?? 0].set;
  return {
    phase: g.phase,
    players: g.players,
    duos: g.teams.map((t, i) => ({ ...t, score: score(g, i) })), // not "teams": to the shared phone code that means several phones per player
    team,
    giver: g.giver,
    tie: g.tie,
    timer: g.timer,
    circleTime: g.circleTime,
    tiles: g.tiles.map((t) => ({ title: t.cats[set].title, by: t.by })),
    run: run && {
      kind: run.kind,
      title: run.title,
      hint: run.hint,
      total: run.items.length,
      right: rightIn(run),
      box: g.phase === 'play' ? run.queue[0] : null,
      marks: run.marks,
      shown: run.items.map((w, i) => (over || run.marks[i] ? w : null)),
      time: run.time,
      left: run.left,
      endsAt: run.endsAt,
      paused: run.paused,
      timeUp: run.timeUp,
    },
    circle: g.circle,
    winners: g.phase === 'over' ? leaders(g) : null,
  };
}

// The word on the clue-giver's phone, while the clock runs.
export function secretFor(g, player) {
  if (g?.phase !== 'play' || g.run.paused || player !== g.giver) return null;
  return { index: g.run.queue[0], word: g.run.items[g.run.queue[0]] };
}
