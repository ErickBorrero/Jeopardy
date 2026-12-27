// The rules of hide and seek, the same in every game that uses them, with no screens in them. A game gives its own
// numbers (points, whistles) from its config.json. Roles: 'h' hiding, 's' seeking, 'x' found (watching).
import { playerColors } from '../phones/pawns.js';

// A color for every game piece from the join screen (shared/phones/pawns.js), in the order computer players get them. The black
// piece is gray in here, because black can't be seen on the dark signs.
export const COLORS = { red: '#e4573d', sky: '#3f8fd2', green: '#5bb450', yellow: '#f7c62f', purple: '#8e5bc2', pink: '#ff7fa8', teal: '#2fa39c', brown: '#a5672f', black: '#74777c', lime: '#bfd93a', orange: '#f98d28', white: '#f4f0e6' };
export const MAX_PLAYERS = 10;
const rand = (a, b) => a + Math.random() * (b - a);

export const autoSeekers = (n) => Math.max(1, Math.round(n / 4));
export const seekerCount = (settings, n) => Math.max(1, Math.min(n - 1, settings.seekers === 'auto' ? autoSeekers(n) : Number(settings.seekers) || 1));
// 'all': enough rounds for everybody to seek once.
export const roundCount = (settings, n) => (settings.rounds === 'all' ? Math.ceil(n / seekerCount(settings, n)) : Number(settings.rounds) || 1);

// players: [{ name, piece (the color they picked), bot }]
export function newGame(players, settings) {
  const colors = playerColors(players, COLORS);
  return {
    v: 1,
    phase: 'intro',
    settings,
    players: players.map((p, i) => ({ ...p, color: colors[i] })),
    round: 0,
    rounds: roundCount(settings, players.length),
    scores: players.map(() => 0),
    sought: players.map(() => 0),
    picked: [],
    roles: players.map(() => 'h'),
    first: players.map(() => 'h'),
    ready: {},
    found: {},
    hits: {},
    dares: {},
    votes: {},
    gained: null,
    winners: null,
  };
}

// Whoever has been a seeker the fewest times is next (a coin toss between equals). picked: these go before anybody else.
export function pickSeekers(sought, count, picked = []) {
  const others = sought
    .map((n, i) => ({ i, k: n + Math.random() * 0.5 }))
    .filter((o) => !picked.includes(o.i))
    .sort((a, b) => a.k - b.k)
    .map((o) => o.i);
  return [...picked, ...others].slice(0, count);
}

// Before a game starts the host can pick who seeks first. The same player again takes them off, and one too many takes the
// place of whoever was picked first. i: a player, or null to leave all of it to the game.
export function pickFirst(g, i) {
  if (!['intro', 'over'].includes(g.phase)) return g;
  if (i == null) return { ...g, picked: [] };
  if (!g.players[i]) return g;
  const picked = g.picked ?? [];
  return { ...g, picked: picked.includes(i) ? picked.filter((j) => j !== i) : [...picked, i].slice(-seekerCount(g.settings, g.players.length)) };
}

// ---- which map: before every round everybody with a phone votes on a few of them. (Computer players don't.)
// ballot: { maps (what there is to choose from), votes: { player: which one }, pick (the winner, or null while the vote is on),
// how: 'votes', 'tie' or 'nobody' }. startAt: when the vote started, and later when the winner came up. endsAt: when that's over.
export function startVote(g, maps, seconds, now = Date.now()) {
  return { ...g, phase: 'vote', ballot: { maps, votes: {}, pick: null, how: null }, startAt: now, endsAt: now + seconds * 1000 };
}
export const voters = (g) => g.players.map((p, i) => (p.bot ? -1 : i)).filter((i) => i >= 0);
// The last one counts, so everybody can change their mind until it's over.
export function voteMap(g, by, k, now = Date.now()) {
  if (g.phase !== 'vote' || g.ballot.pick != null || !voters(g).includes(by) || !g.ballot.maps[k] || g.ballot.votes[by] === k) return g;
  const votes = { ...g.ballot.votes, [by]: k };
  // Everybody has voted: no need to wait for the clock, but whoever tapped the wrong one has a moment.
  const all = voters(g).every((i) => votes[i] != null);
  return { ...g, ballot: { ...g.ballot, votes }, endsAt: all ? Math.min(g.endsAt, now + LAST_CHANCE) : g.endsAt };
}
const LAST_CHANCE = 1500; // ms
export const countVotes = ({ maps, votes }) => maps.map((_, k) => Object.values(votes).filter((v) => v === k).length);
// The most votes win. A tie is settled at random, and so is a vote that nobody took part in. seconds: how long the winner is up.
export function closeVote(g, seconds, now = Date.now()) {
  if (g.phase !== 'vote' || g.ballot.pick != null) return g;
  const counts = countVotes(g.ballot);
  const most = Math.max(...counts);
  const best = counts.map((n, k) => (n === most ? k : -1)).filter((k) => k >= 0);
  const pick = best[Math.floor(Math.random() * best.length)];
  return { ...g, place: g.ballot.maps[pick], ballot: { ...g.ballot, pick, how: !most ? 'nobody' : best.length > 1 ? 'tie' : 'votes' }, startAt: now, endsAt: now + seconds * 1000 };
}
// A second tap, or a key that's still held down, was meant for the screen before: the host can't rush past the vote by accident.
export const justUp = (g, now = Date.now()) => g.phase === 'vote' && now - g.startAt < 800;

export function nextRound(g, now = Date.now()) {
  const seekers = pickSeekers(g.sought, seekerCount(g.settings, g.players.length), g.picked);
  const roles = g.players.map((_, i) => (seekers.includes(i) ? 's' : 'h'));
  return {
    ...g,
    phase: 'hide',
    round: g.round + 1,
    rid: `${g.round + 1}-${now.toString(36)}`,
    roles,
    first: roles,
    sought: g.sought.map((n, i) => n + (seekers.includes(i) ? 1 : 0)),
    picked: [],
    ready: {},
    found: {},
    hits: {},
    dares: {},
    votes: {},
    gained: null,
    winners: null,
    startAt: now,
    endsAt: now + g.settings.hide * 1000,
    seekAt: null,
  };
}

export const startSeek = (g, now = Date.now()) => ({ ...g, phase: 'seek', seekAt: now, endsAt: now + g.settings.seek * 1000 });

export const hidersLeft = (g) => g.roles.map((r, i) => (r === 'h' ? i : -1)).filter((i) => i >= 0);
export const allReady = (g) => hidersLeft(g).every((i) => g.ready[i]);

// Found! Returns the game with i out, or null if that doesn't count.
export function find(g, i, by, now = Date.now()) {
  if (g.phase !== 'seek' || g.roles[i] !== 'h' || g.roles[by] !== 's') return null;
  return { ...g, roles: g.roles.map((r, j) => (j === i ? 'x' : r)), found: { ...g.found, [i]: { by, at: now - g.seekAt } } };
}

// It can take a few hits to get somebody out, so they get to run. needed: how many. Returns the game with this one in it
// (hits: { hider: how many so far }), or null if it doesn't count. The last one is the one that finds them.
export function hit(g, i, by, needed, now = Date.now()) {
  const found = find(g, i, by, now);
  if (!found) return null;
  const hits = { ...g.hits, [i]: (g.hits?.[i] ?? 0) + 1 };
  return { ...(hits[i] >= needed ? found : g), hits };
}

// ---- best hiding spot: everyone votes for somebody else's
export function vote(g, by, i) {
  if (g.phase !== 'round' || by === i || g.first[i] !== 'h' || !g.players[by]) return g;
  return { ...g, votes: { ...g.votes, [by]: i } };
}
export function bestDisguise(g) {
  const n = {};
  Object.values(g.votes).forEach((i) => (n[i] = (n[i] ?? 0) + 1));
  const most = Math.max(0, ...Object.values(n));
  return { counts: n, best: most ? Object.keys(n).filter((i) => n[i] === most).map(Number) : [] };
}
export function finish(g) {
  const top = Math.max(...g.scores);
  return { ...g, phase: 'over', winners: g.scores.map((s, i) => (s === top ? i : -1)).filter((i) => i >= 0) };
}

// Whether player a's phone may know where player b is. Seekers can't see anybody hiding until the hunt starts.
export function maySee(g, a, b) {
  if (g.roles[b] === 'x') return false;
  if (g.phase === 'hide') return g.first[a] !== 's' || g.roles[b] === 's';
  return true;
}

// The parts that go by a game's own numbers. points: { every (seconds), survived, find, disguise, dare }.
export function byTheNumbers({ points, whistles, lastWhistles }) {
  function gains(g, now = Date.now()) {
    const long = Math.min(now, g.endsAt) - g.seekAt;
    return g.players.map((_, i) => {
      if (g.first[i] === 's') return points.find * Object.values(g.found).filter((f) => f.by === i).length;
      const f = g.found[i];
      return Math.floor((f ? f.at : long) / 1000 / points.every) + (f ? 0 : points.survived) + (g.dares[i] ?? 0) * points.dare;
    });
  }
  function endRound(g, now = Date.now()) {
    // Ended before the hunt started: nobody gets anything.
    const gained = g.phase === 'seek' ? gains(g, now) : g.players.map(() => 0);
    return { ...g, phase: 'round', endedAt: now, gained, scores: g.scores.map((s, i) => s + gained[i]), hidersWon: hidersLeft(g).length > 0 };
  }
  function withBonus(g) {
    const { best } = bestDisguise(g);
    return { ...g, scores: g.scores.map((s, i) => s + (best.includes(i) ? points.disguise : 0)) };
  }
  // How long until somebody whistles again, in ms.
  function whistleGap(g, now = Date.now()) {
    const late = g.endsAt - now <= lastWhistles.seconds * 1000;
    const [a, b] = late ? lastWhistles.every : (whistles[g.settings.whistle] ?? whistles.normal).every;
    return rand(a, b) * 1000;
  }
  return { gains, endRound, withBonus, whistleGap };
}
