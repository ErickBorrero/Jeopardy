// Wavelength rules. Everyone plays as one family team against the deck.
//
// A card is a spectrum (Cold ↔ Hot). The hinter secretly sees where the target sits on the dial
// (0 = far left, 100 = far right), says a clue out loud, and everyone else moves their own marker
// on their phone. The family dial is the average of the markers (or the host's own dial when no
// phone has a marker). Lock it in, reveal, score: 4 for a bullseye, then 3 and 2 for the outer bands.
// The game is a deck of cards; every bullseye adds a bonus card (when that's on).
//
// Everything here is plain data in, plain data out (no React, no clocks, no randomness), so the
// TV, the undo button and the tests all share it. The TV picks each card and target and passes
// them in with the 'deal' action.

export const SETS = { standard: 'Regular', kids: 'Kids', spanish: 'Spanish (Español)' };
export const PHASES = ['intro', 'think', 'guess', 'locked', 'reveal', 'over'];

export const DEFAULTS = {
  deck: 7,
  bonus: true, // a bullseye adds a card
  timer: 0, // seconds to talk it over after the clue (0: no clock)
  band: 4, // width of each scoring band, out of 100
  points: [4, 3, 2],
};

const clamp = (n, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));
const round1 = (n) => Math.round(n * 10) / 10;

// Points for a dial `dial` against target `target`: the bullseye band is `band` wide and centered on
// the target, the next bands are `band` wide on each side of it.
export function pointsFor(dial, target, band = DEFAULTS.band, points = DEFAULTS.points) {
  const d = Math.abs(dial - target);
  for (let i = 0; i < points.length; i++) if (d <= band / 2 + i * band + 1e-9) return points[i];
  return 0;
}

// The scoring zones around a target, clipped to the dial: [{ from, to, points }], left to right.
export function zonesFor(target, band = DEFAULTS.band, points = DEFAULTS.points) {
  const zones = [];
  const n = points.length;
  for (let i = -(n - 1); i <= n - 1; i++) {
    const from = target + i * band - band / 2;
    const to = from + band;
    const a = clamp(from);
    const b = clamp(to);
    if (b > a) zones.push({ from: a, to: b, points: points[Math.abs(i)] });
  }
  return zones;
}

// The players who move markers on this card (everyone but the hinter).
export const guessers = (g) => g.players.map((_, i) => i).filter((i) => i !== g.hinter);

// The family dial: the average of the guessers' markers, or the host's dial when there are none.
export function familyDial(g) {
  const r = g.round;
  if (!r) return 50;
  const values = guessers(g)
    .map((i) => r.markers[i])
    .filter((v) => Number.isFinite(v));
  if (!values.length) return r.manual;
  return round1(values.reduce((a, b) => a + b, 0) / values.length);
}

// The set the hinter's card comes from.
export const setOf = (g, i) => g.players[i]?.set || g.set || 'standard';

// The best possible score from the deck alone (no bonus cards): used for the end-of-game rating.
// A game ended early is rated on the cards it played.
export const maxScore = (g) => Math.min(g.deck, Math.max(1, g.played?.length || g.deck)) * (g.cfg.points?.[0] ?? 4);

// Did the family play the whole deck? (Only whole games count for the family best.)
export const complete = (g) => (g.played?.length ?? 0) >= g.deck;

// A rating for the final score: the label of the highest step reached. ratings: [{ at: 0–1, label }]
export function ratingFor(g, ratings) {
  const pct = maxScore(g) ? g.score / maxScore(g) : 0;
  let label = ratings?.[0]?.label ?? '';
  for (const r of ratings ?? []) if (pct >= r.at) label = r.label;
  return label;
}

export function startGame({ players, set = 'standard', deck = DEFAULTS.deck, bonus = DEFAULTS.bonus, timer = DEFAULTS.timer, band, cfg = {} }) {
  return {
    v: 1,
    cfg: { band: band ?? cfg.bandWidth ?? DEFAULTS.band, points: cfg.points ?? DEFAULTS.points },
    players: players.map((p) => ({ name: p.name, set: p.set || set })),
    set,
    deck,
    bonus,
    timer,
    total: deck, // cards in this game, bonus cards included
    card: 0, // which card is up (1-based); 0 before the first
    hinter: 0,
    score: 0,
    bullseyes: 0,
    phase: 'intro',
    round: null,
    played: [], // [{ spectrum, target, dial, points, hinter }]
    usedIds: [],
  };
}

function newRound(g, spectrum, target, now) {
  return { spectrum, target: clamp(target), markers: {}, ready: {}, clears: 0, manual: 50, dial: null, points: null, cluedAt: null, endsAt: null, dealtAt: now };
}

function lock(g) {
  const r = g.round;
  return { ...g, phase: 'locked', round: { ...r, dial: familyDial(g), endsAt: null } };
}

export function reduce(g, a) {
  if (!g) return g;
  const r = g.round;
  switch (a.type) {
    // A new card. With skip: replaces the card that's up (same hinter, same card number).
    // With nextHinter: the next player takes the card that's up (also a new card).
    case 'deal': {
      if (!a.spectrum) return g;
      const midCard = ['think', 'guess'].includes(g.phase);
      if (a.skip || a.nextHinter) {
        if (!midCard) return g;
        const hinter = a.nextHinter ? (g.hinter + 1) % g.players.length : g.hinter;
        return { ...g, hinter, phase: 'think', round: newRound(g, a.spectrum, a.target, a.now), usedIds: [...g.usedIds, a.spectrum.id] };
      }
      if (g.phase === 'intro') {
        return { ...g, card: 1, phase: 'think', round: newRound(g, a.spectrum, a.target, a.now), usedIds: [...g.usedIds, a.spectrum.id] };
      }
      if (g.phase !== 'reveal' || g.card >= g.total) return g;
      return {
        ...g,
        card: g.card + 1,
        hinter: (g.hinter + 1) % g.players.length,
        phase: 'think',
        round: newRound(g, a.spectrum, a.target, a.now),
        usedIds: [...g.usedIds, a.spectrum.id],
      };
    }
    // The hinter said the clue: the family can move their markers (and the clock starts, if there is one).
    case 'clue': {
      if (g.phase !== 'think') return g;
      return { ...g, phase: 'guess', round: { ...r, cluedAt: a.now, endsAt: g.timer ? a.now + g.timer * 1000 : null } };
    }
    // A player's marker (their phone's slider). Markers can be moved while the hinter thinks, too.
    case 'mark': {
      if (!['think', 'guess'].includes(g.phase) || a.player === g.hinter) return g;
      if (!Number.isInteger(a.player) || a.player < 0 || a.player >= g.players.length) return g;
      const v = Number(a.value);
      if (!Number.isFinite(v)) return g;
      const value = round1(clamp(v));
      if (r.markers[a.player] === value && !r.ready[a.player]) return g;
      // Moving your marker means you're not done yet.
      const ready = { ...r.ready };
      delete ready[a.player];
      return { ...g, round: { ...r, markers: { ...r.markers, [a.player]: value }, ready } };
    }
    // A player is happy with their marker (or not any more). waitFor: the players with phones (the
    // TV knows who's connected); when every one of them is happy, the dial locks by itself.
    case 'ready': {
      if (g.phase !== 'guess' || a.player === g.hinter || !Number.isFinite(r.markers[a.player])) return g;
      const ready = { ...r.ready };
      if (a.on === false) delete ready[a.player];
      else ready[a.player] = true;
      let next = { ...g, round: { ...r, ready } };
      const wait = (a.waitFor ?? []).filter((i) => i !== g.hinter);
      if (a.on !== false && wait.length && wait.every((i) => ready[i])) next = lock(next);
      return next;
    }
    // The host's own dial (TV arrows, the host remote): used when nobody has a marker down.
    case 'nudge':
    case 'setDial': {
      if (!['think', 'guess'].includes(g.phase)) return g;
      const v = a.type === 'nudge' ? r.manual + Number(a.delta || 0) : Number(a.value);
      if (!Number.isFinite(v)) return g;
      return { ...g, round: { ...r, manual: round1(clamp(v)) } };
    }
    // Take everyone's markers off (back to the host's dial).
    case 'clearMarkers': {
      if (!['think', 'guess'].includes(g.phase)) return g;
      return { ...g, round: { ...r, markers: {}, ready: {}, clears: (r.clears ?? 0) + 1 } };
    }
    case 'lock': {
      if (g.phase !== 'guess') return g;
      return lock(g);
    }
    case 'unlock': {
      if (g.phase !== 'locked') return g;
      return { ...g, phase: 'guess', round: { ...r, dial: null, ready: {} } };
    }
    // The clock ran out: lock in whatever the dial says.
    case 'tick': {
      if (g.phase !== 'guess' || r.endsAt == null || a.now < r.endsAt) return g;
      return lock(g);
    }
    case 'reveal': {
      if (g.phase !== 'locked') return g;
      const points = pointsFor(r.dial, r.target, g.cfg.band, g.cfg.points);
      const bull = points === g.cfg.points[0];
      return {
        ...g,
        phase: 'reveal',
        score: g.score + points,
        bullseyes: g.bullseyes + (bull ? 1 : 0),
        total: g.total + (bull && g.bonus ? 1 : 0),
        round: { ...r, points, bonusCard: bull && g.bonus },
        played: [...g.played, { spectrum: r.spectrum, target: r.target, dial: r.dial, points, hinter: g.hinter }],
      };
    }
    // After the last card's reveal (or any time, from the host): the end.
    case 'finish': {
      if (g.phase === 'reveal' && g.card >= g.total) return { ...g, phase: 'over' };
      return g;
    }
    case 'end': {
      if (g.phase === 'over') return g;
      return { ...g, phase: 'over' };
    }
    // Who's next to give a clue (host's choice from the intro screen).
    case 'firstHinter': {
      if (g.phase !== 'intro') return g;
      const i = Number(a.player);
      return Number.isInteger(i) && i >= 0 && i < g.players.length ? { ...g, hinter: i } : g;
    }
    default:
      return g;
  }
}

// What every phone may see (no target until the reveal).
export function publicView(g) {
  if (!g) return null;
  const r = g.round;
  const shown = g.phase === 'reveal' || g.phase === 'over';
  return {
    phase: g.phase,
    card: g.card,
    total: g.total,
    deck: g.deck,
    score: g.score,
    bullseyes: g.bullseyes,
    hinter: g.hinter,
    band: g.cfg.band,
    points: g.cfg.points,
    timer: g.timer,
    round: r && {
      spectrum: { left: r.spectrum.left, right: r.spectrum.right, set: r.spectrum.set },
      markers: r.markers,
      ready: r.ready,
      clears: r.clears ?? 0,
      dial: r.dial ?? familyDial(g),
      locked: r.dial != null,
      endsAt: r.endsAt,
      target: shown ? r.target : null,
      points: shown ? r.points : null,
      bonusCard: shown ? Boolean(r.bonusCard) : false,
    },
  };
}
