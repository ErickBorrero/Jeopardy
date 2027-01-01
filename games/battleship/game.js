// The rules of Battleship: no screens, no 3D. The TV keeps the whole game; publicView() is what
// everyone may know, and secretFor() is what only one side's phones get (their ships and radar).
//
// phase:  howto → place (everyone hides their ships) → aim → fly → land → aim … → over
// A "volley" is everything in the air at once: one shot when sides take turns, or one from every
// side when everyone fires together. A fleet that was sunk with its Scorched Earth still to come fires
// that first, all by itself (g.parting), also when only one other fleet is left: nobody has won until then.
// Two teams that fire all at once (g.salvo) get as many shots each as the bigger team has players, every round. Teams of two
// (settings.who: 'pairs') are a free-for-all with two people to a fleet: the same oceans, and two shots for each pair.
import config from './config.json' with { type: 'json' };
import { playerColors } from '../../shared/phones/pawns.js';

export const MAX_SIDES = 6;
export const PAIR = 2;
// Is it a team that has a fleet, and not one player? Two big teams, or up to six pairs.
export const inTeams = (settings) => ['teams', 'pairs'].includes(settings.who);
// Every fleet for itself, and the last one afloat wins.
export const forAll = (settings) => ['ffa', 'pairs'].includes(settings.who);
// A color for every game piece from the join screen (shared/phones/pawns.js), in the order teams and computer captains get
// them. The black piece is gray in here, because black can't be seen on the dark signs.
export const COLORS = { sky: '#4da3ff', red: '#ff5a4d', yellow: '#ffd23f', green: '#4fd67a', purple: '#c78bff', orange: '#ff9a3d', pink: '#ff86c8', teal: '#3fe0d6', lime: '#c2ec4a', white: '#f4f4f4', black: '#79818c', brown: '#a87444' };

export const SHIPS = {
  carrier: { name: 'Aircraft Carrier', len: 5 },
  battleship: { name: 'Battleship', len: 4 },
  destroyer: { name: 'Destroyer', len: 3 },
  submarine: { name: 'Submarine', len: 3 },
  patrol: { name: 'Patrol Boat', len: 2 },
};

export const POWERS = {
  radar: { icon: '📡', name: 'Radar', text: 'Scan a 3 by 3 area. Only your phone gets the result.' },
  bomb: { icon: '💣', name: 'Big bomb', text: 'Hits a square and the four around it.' },
  torpedo: { icon: '🐟', name: 'Torpedo', text: 'Runs down a whole row or column until it hits a ship.' },
  // Scorched Earth, a choice of its own in setup: nobody starts with it.
  scorched: { icon: '☄️', name: 'Scorched Earth', text: `Bombs ${config.scorchedLines} whole rows or columns, from end to end.` },
};
export const SPECIALS = Object.keys(config.powers);

// Kids get pictures along the edges instead of letters and numbers.
export const KID_COLS = ['🐙', '🐬', '🐢', '🦀', '🐠', '🐳', '🦈', '🐧', '🦞', '🐡', '🐊', '🦆'];
export const KID_ROWS = ['⭐', '🌙', '☀️', '🌈', '⚓', '🌴', '🔥', '🍕', '🎈', '🍎', '🎁', '🌻'];
export const colName = (kids, x) => (kids ? KID_COLS[x] : 'ABCDEFGHIJKLMNOP'[x]);
export const rowName = (kids, y) => (kids ? KID_ROWS[y] : String(y + 1));
export const cellName = (g, c) => `${colName(isKids(g), c % g.n)}${isKids(g) ? ' ' : ''}${rowName(isKids(g), Math.floor(c / g.n))}`;
export const isKids = (g) => g.settings.level === 'kids';

const pick = (list) => list[Math.floor(Math.random() * list.length)];

// ---------------------------------------------------------------- the ocean

export const shipCells = (s, n) => Array.from({ length: SHIPS[s.type].len }, (_, i) => (s.v ? (s.y + i) * n + s.x : s.y * n + s.x + i));
// A name for every ship of a fleet. There can be two of a kind: the second destroyer is 'destroyer2'.
export const shipNames = (ships) => ships.map((s, k) => {
  const nth = ships.slice(0, k + 1).filter((o) => o.type === s.type).length;
  return `${s.type}${nth > 1 ? nth : ''}`;
});
const inside = (s, n) => s.x >= 0 && s.y >= 0 && s.x + (s.v ? 1 : SHIPS[s.type].len) <= n && s.y + (s.v ? SHIPS[s.type].len : 1) <= n;

// Is this a fair way to hide the fleet: every ship once, inside the ocean, none on top of another?
export function validFleet(ships, fleet, n) {
  if (!Array.isArray(ships) || ships.length !== fleet.length) return false;
  const used = new Set();
  return ships.every((s, i) => {
    if (!s || s.type !== fleet[i] || !Number.isInteger(s.x) || !Number.isInteger(s.y) || !inside(s, n)) return false;
    return shipCells(s, n).every((c) => !used.has(c) && used.add(c));
  });
}

export function randomFleet(fleet, n) {
  for (;;) {
    const used = new Set();
    const ships = [];
    for (const type of fleet) {
      for (let tries = 0; tries < 200; tries++) {
        const v = Math.random() < 0.5;
        const { len } = SHIPS[type];
        const s = { type, v, x: Math.floor(Math.random() * (v ? n : n - len + 1)), y: Math.floor(Math.random() * (v ? n - len + 1 : n)) };
        const cells = shipCells(s, n);
        if (cells.some((c) => used.has(c))) continue;
        cells.forEach((c) => used.add(c));
        ships.push(s);
        break;
      }
    }
    if (ships.length === fleet.length) return ships;
  }
}

// Teams, and everybody fires in every round: how many shots each team gets. All of them get the same number, so a team
// with fewer people isn't outgunned: some of them fire twice (shares()). A pair never gets more than two, also when a third
// one joins it later. 0: not that kind of game.
export const salvoFor = (settings, sides) => (inTeams(settings) && settings.turns === 'all' ? Math.min(settings.who === 'pairs' ? PAIR : Infinity, Math.max(1, ...sides.map((s) => s.members?.length ?? 0))) : 0);
// What everybody starts out with. A team shares its specials, so it gets one more of each.
export const startPowers = (settings) => (inTeams(settings) ? config.teamPowers : config.powers);

// The oceans to choose from: { name: how many squares wide }. Two whole teams at once need more room (teamOceans: one for
// every number of shots, and the last one for more than that). Pairs play on the same ones as a free-for-all.
const bigTeams = (settings) => settings.who === 'teams' && settings.turns === 'all';
const levelOf = (list, settings) => list[settings.level] ?? list.regular;
const teamOcean = (settings, sides) => {
  const list = levelOf(config.teamOceans, settings);
  return list[Math.min(salvoFor(settings, sides), list.length) - 1];
};
export const sizesFor = (settings) => (bigTeams(settings) ? Object.fromEntries(levelOf(config.teamOceans, settings).map(({ size }) => [`team${size}`, size])) : levelOf(config.sizes, settings));

// How big is the ocean? With more people it grows, so nobody is found in the first few rounds.
export function oceanFor(settings, sides) {
  const sizes = sizesFor(settings);
  if (sizes[settings.size]) return settings.size;
  if (bigTeams(settings)) return `team${teamOcean(settings, sides).size}`;
  const people = sides.reduce((n, s) => n + Math.max(1, s.members?.length ?? 1), 0);
  if (sides.length >= 5) return 'huge';
  return sides.length > 2 || people > 2 ? 'large' : 'duel';
}
export const fleetFor = (settings, ocean, sides = []) => (bigTeams(settings) ? teamOcean(settings, sides).fleet : settings.level === 'kids' ? (ocean === 'duel' ? config.fleets.kids : config.fleets.kidsLarge) : config.fleets.regular);

// What each order would touch: squares of the ocean, in the order they're reached.
export function area(n, kind, cell, dir = 'col') {
  const x = cell % n;
  const y = Math.floor(cell / n);
  const at = (list) => list.filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < n).map(([a, b]) => b * n + a);
  if (kind === 'bomb') return at([[x, y], [x, y - 1], [x + 1, y], [x, y + 1], [x - 1, y]]);
  if (kind === 'radar') return at([-1, 0, 1].flatMap((b) => [-1, 0, 1].map((a) => [x + a, y + b])));
  // Torpedoes come from the near edge (columns) or the left edge (rows).
  if (kind === 'torpedo') return Array.from({ length: n }, (_, i) => (dir === 'row' ? y * n + i : (n - 1 - i) * n + x));
  // Scorched Earth: whole lines side by side, crossed from one end to the other.
  if (kind === 'scorched') {
    const wide = config.scorchedLines;
    const first = Math.max(0, Math.min(n - wide, (dir === 'row' ? y : x) - Math.floor((wide - 1) / 2)));
    return Array.from({ length: n }, (_, i) => Array.from({ length: wide }, (__, k) => (dir === 'row' ? (first + k) * n + i : (n - 1 - i) * n + first + k))).flat();
  }
  return [cell];
}

const setAt = (str, c, ch) => str.slice(0, c) + ch + str.slice(c + 1);
export const isSunk = (side, ship, n) => shipCells(ship, n).every((c) => side.shots[c] === 'h');
export const afloat = (side, n) => side.ships.filter((s) => !isSunk(side, s, n));
export const isOut = (side) => side.out != null;
// One square away from losing everything: that's when Scorched Earth is handed out.
const lastSquare = (side, n) => side.ships.flatMap((s) => shipCells(s, n)).filter((c) => side.shots[c] !== 'h').length === 1;
// Its own specials, without the free ones that come on top (see gangUp).
const own = (side, kind) => (side.powers[kind] ?? 0) - (side.free?.[kind] ?? 0);
// How many specials a side has used up, and so could get back. start: what it started with (startPowers()).
const missing = (side, start) => SPECIALS.reduce((k, p) => k + start[p] - own(side, p), 0);
// Whoever has Scorched Earth fires it with their very next shot: until then their other weapons are locked, so it can't be
// forgotten or lost. There's always something to aim it at, because a fleet that's afloat has a square that isn't hit yet.
export const mustScorch = (side) => side.powers.scorched > 0;
export const canRefill = (side, kind, start = config.powers) => !isOut(side) && side.picks > 0 && SPECIALS.includes(kind) && own(side, kind) < start[kind];
export const alive = (g) => g.sides.map((_, i) => i).filter((i) => !isOut(g.sides[i]));
// One fleet is left, but a parting shot can still make it a draw. Works on the game and on publicView().
export const lastChance = (g) => (g.parting?.length > 0 && alive(g).length === 1 ? alive(g)[0] : null);

// ---------------------------------------------------------------- teams of two

const lower = (name) => (name ?? '').trim().toLowerCase();
export const pairName = (members) => (members.length > 2 ? `${members.slice(0, -1).join(', ')} & ${members.at(-1)}` : members.join(' & '));

// Who's with who: a list of seats, two for every pair, with the lowercased name of whoever has it (or null).
// seats: how they were. names: the phones that are here, in the order they came. Everybody keeps their seat, also when their
// phone goes to sleep for a moment. Somebody new sits down next to somebody who's alone, or starts a pair of their own.
export function takeSeats(seats, names) {
  const here = names.map(lower);
  const out = Array.from({ length: MAX_SIDES * PAIR }, (_, k) => seats[k] ?? null);
  for (const name of here) {
    if (out.includes(name)) continue;
    const free = out.map((s, k) => (s == null ? k : -1)).filter((k) => k >= 0);
    const next = (k) => out[k ^ 1];
    const k = free.find((f) => here.includes(next(f))) ?? free.find((f) => next(f) == null) ?? free[0] ?? out.findIndex((s) => !here.includes(s));
    if (k >= 0) out[k] = name;
  }
  return out;
}
// Two of them trade places. (Or one takes a free seat.)
export const swapSeats = (seats, a, b) => seats.map((s, k) => (k === a ? seats[b] : k === b ? seats[a] : s));
// Everybody somewhere else.
export function shuffleSeats(names) {
  const list = names.map(lower);
  for (let k = list.length - 1; k > 0; k--) {
    const j = Math.floor(Math.random() * (k + 1));
    [list[k], list[j]] = [list[j], list[k]];
  }
  return takeSeats([], list);
}
// The pairs, with the names as they were typed: [['Mom', 'Dad'], ['Leo']].
export function pairsOf(seats, names) {
  const typed = Object.fromEntries(names.map((n) => [lower(n), n]));
  return Array.from({ length: MAX_SIDES }, (_, i) => [seats[i * PAIR], seats[i * PAIR + 1]].map((s) => typed[s]).filter(Boolean)).filter((p) => p.length);
}

// ---------------------------------------------------------------- starting a game

// sides: [{ name, members?: [names], piece?: the color they picked, bot?: true }]
export function startGame({ sides, settings, series = {}, sea = 0 }) {
  const ocean = oceanFor(settings, sides);
  const n = sizesFor(settings)[ocean];
  const fleet = fleetFor(settings, ocean, sides);
  const powers = startPowers(settings);
  const colors = playerColors(sides, COLORS);
  return {
    v: 1,
    id: Math.random().toString(36).slice(2, 9),
    phase: 'howto',
    settings,
    salvo: salvoFor(settings, sides),
    n,
    fleet,
    sea,
    series: Object.fromEntries(sides.map((s) => [s.name, series[s.name] ?? 0])),
    sides: sides.map((s, i) => ({
      name: s.name,
      members: s.members ?? [],
      ...(s.bot ? { bot: true } : {}),
      ...(s.piece ? { piece: s.piece } : {}),
      color: colors[i],
      ships: randomFleet(fleet, n),
      ready: Boolean(s.bot),
      shots: '.'.repeat(n * n),
      powers: settings.powers ? { ...powers } : {},
      picks: 0, // specials this side may still take back after a fleet went down
      free: {}, // specials it got for being ganged up on: on top of its own, and used up first
      gift: null, // the one it just got, until it has had a shot to use it with
      aimed: [], // who has aimed at it since its own last shot
      scorched: false, // had its Scorched Earth already
      fired: 0,
      hits: 0,
      scans: [],
      out: null,
    })),
    turn: Math.floor(Math.random() * sides.length),
    round: 0,
    orders: {},
    points: {},
    parting: [], // sunk, but with one last Scorched Earth to fire before the battle goes on
    volley: null,
    endsAt: null,
    winners: null,
  };
}

export const playAgain = (g) => startGame({ sides: g.sides, settings: g.settings, series: g.series, sea: g.sea + 1 });

// Who has to fire before this volley goes off?
export const firing = (g) => (g.parting?.length ? g.parting : g.settings.turns === 'all' ? alive(g) : [g.turn]);
export const waitingFor = (g) => (g.phase === 'aim' ? firing(g).filter((i) => shotsLeft(g, i) > 0) : g.phase === 'place' ? g.sides.map((_, i) => i).filter((i) => !g.sides[i].ready) : []);

// What a side has ordered so far this round: one shot, or a list when whole teams fire at once.
export const ordersOf = (g, i) => [g.orders[i] ?? []].flat();
// A sunk team's last shot is only one, whoever fires it.
export const allAtOnce = (g) => g.salvo > 0 && !g.parting?.length;
export const shotsLeft = (g, i) => (allAtOnce(g) ? g.salvo : 1) - ordersOf(g, i).length;
// A special that a teammate is firing this round is gone for the others.
export const powerLeft = (g, i, kind) => (g.sides[i].powers[kind] ?? 0) - ordersOf(g, i).filter((o) => o.kind === kind).length;
// Squares of ocean `to` that these orders of one side are already going to hit. (A torpedo may stop anywhere on its way.)
// shots: what that ocean looks like.
export function covered(orders, to, shots, n) {
  const cells = new Set(orders.filter((o) => o.to === to && !['radar', 'torpedo'].includes(o.kind)).flatMap((o) => area(n, o.kind, o.cell, o.dir)));
  // Hardly any squares left: then two may fire at the same one.
  return [...shots].some((x, c) => x === '.' && !cells.has(c)) ? cells : new Set();
}
// The very same radar scan or torpedo run as a teammate's.
export const repeats = (orders, o, n) => ['radar', 'torpedo'].includes(o.kind) && orders.some((p) => p.kind === o.kind && p.to === o.to && area(n, p.kind, p.cell, p.dir).join() === area(n, o.kind, o.cell, o.dir).join());
export const taken = (g, i, to) => covered(ordersOf(g, i), to, g.sides[to].shots, g.n);

export const same = (a, b) => (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();
const onHand = (side, online) => (online ? side.members.filter((m) => online.some((o) => same(o, m))) : side.members);

// Whole teams at once: who still fires this round, and how often: { name: shots }. When a team has more shots than people, the
// extra ones go around. Someone whose phone is gone (online: see shooterOf) leaves theirs to the others.
export function shares(g, i, online = null) {
  const here = onHand(g.sides[i], online);
  if (g.phase !== 'aim' || !allAtOnce(g) || !here.length) return {};
  const line = here.map((_, k) => here[(g.round + k) % here.length]);
  const fired = line.map((m) => ordersOf(g, i).filter((o) => same(o.by, m)).length);
  const left = line.map(() => 0);
  for (let k = shotsLeft(g, i); k > 0; k--) {
    const least = line.reduce((b, _, j) => (fired[j] + left[j] < fired[b] + left[b] ? j : b), 0);
    left[least]++;
  }
  return Object.fromEntries(line.map((m, j) => [m, left[j]]).filter(([, k]) => k > 0));
}
// Does this side have Scorched Earth to fire, and nobody has yet? On a team it's everybody's, and whoever fires first fires it,
// also when it's their last shot. It isn't handed to one of them: that one's phone can be asleep, and when it wakes up, it would
// take it away from a teammate who's aiming already.
export const scorchedNow = (g, i) => mustScorch(g.sides[i]) && powerLeft(g, i, 'scorched') > 0;

// May this player fire this now? The rest of the order is up to validOrder().
export function mayFire(g, i, by, kind = 'shot', online = null) {
  if (!inTeams(g.settings)) return true;
  if (scorchedNow(g, i)) return kind === 'scorched';
  if (allAtOnce(g)) return Object.keys(shares(g, i, online)).some((m) => same(m, by));
  const shooter = shooterOf(g.sides[i], online);
  return !shooter || same(shooter, by);
}

// On a team, everyone fires in turn. online: the names of the phones that are connected (someone
// who has left is skipped). null: anyone on the side may fire.
export function shooterOf(side, online = null) {
  const here = online ? side.members.filter((m) => online.includes(m.trim().toLowerCase())) : side.members;
  if (here.length < 2) return here[0] ?? null;
  for (let k = 0; k < side.members.length; k++) {
    const m = side.members[(side.fired + k) % side.members.length];
    if (here.includes(m)) return m;
  }
  return null;
}

// ---------------------------------------------------------------- orders and what they do

export function validOrder(g, from, o) {
  const me = g.sides[from];
  const target = g.sides[o?.to];
  if (g.phase !== 'aim' || !me || !target || o.to === from || isOut(target) || !firing(g).includes(from) || shotsLeft(g, from) <= 0) return false;
  if (!Number.isInteger(o.cell) || o.cell < 0 || o.cell >= g.n * g.n) return false;
  if (o.kind !== 'shot' && !(powerLeft(g, from, o.kind) > 0)) return false;
  // With a whole team firing, there only has to be a shot left for Scorched Earth.
  if (o.kind !== 'scorched' && (isOut(me) || (scorchedNow(g, from) && shotsLeft(g, from) === 1))) return false;
  if (repeats(ordersOf(g, from), o, g.n)) return false;
  if (o.kind === 'radar') return true;
  const ours = taken(g, from, o.to);
  return area(g.n, o.kind, o.cell, o.dir).some((c) => target.shots[c] === '.' && !ours.has(c));
}

// A team's shots land one after the other, the biggest last. With pairs, all the shots at one ocean do, and then the ones at
// the next: easier to follow than twelve shots all over the place.
const LAST = ['shot', 'bomb', 'torpedo', 'scorched'];
const biggestLast = (a, b) => LAST.indexOf(a.kind) - LAST.indexOf(b.kind);
const inOrder = (g) => {
  const list = Object.keys(g.orders).flatMap((from) => [...ordersOf(g, from)].sort(biggestLast).map((o) => [from, o]));
  return g.settings.who === 'pairs' && allAtOnce(g) ? list.sort(([, a], [, b]) => a.to - b.to || biggestLast(a, b)) : list;
};

// Everything in the air, worked out: which squares each one touches and what's there.
function resolve(g) {
  const shots = {};
  const board = (i) => (shots[i] ??= g.sides[i].shots);
  const done = {}; // { side: the ships it has sunk in this volley }
  return inOrder(g).map(([from, o]) => {
    const target = g.sides[o.to];
    const ships = new Set(target.ships.flatMap((s) => shipCells(s, g.n)));
    const out = { from: Number(from), to: o.to, kind: o.kind, cell: o.cell, dir: o.dir, by: o.by ?? null, cells: [], sunk: [] };
    const cells = area(g.n, o.kind, o.cell, o.dir);
    if (o.kind === 'radar') {
      const seen = cells.filter((c) => ships.has(c) && board(o.to)[c] === '.');
      return { ...out, scan: { count: seen.length, cells: seen } };
    }
    for (const c of cells) {
      // Two players firing at the same square both get the credit, but a spot that was already hit doesn't count.
      if (g.sides[o.to].shots[c] !== '.') continue;
      const hit = ships.has(c);
      out.cells.push([c, hit ? 1 : 0]);
      const was = board(o.to);
      shots[o.to] = setAt(was, c, hit ? 'h' : 'm');
      if (o.kind === 'torpedo' && hit) break;
    }
    out.sunk = target.ships.filter((s) => shipCells(s, g.n).every((c) => board(o.to)[c] === 'h') && shipCells(s, g.n).some((c) => out.cells.some(([k]) => k === c)) && !isSunk(target, s, g.n));
    // Two teammates can't sink the same ship.
    if (g.salvo) out.sunk = out.sunk.filter((s) => !done[from]?.includes(s));
    (done[from] ??= []).push(...out.sunk);
    return out;
  });
}

function launch(g) {
  return { ...g, phase: 'fly', endsAt: null, volley: { id: `${g.round}-${Object.keys(g.orders).join('')}`, ...(allAtOnce(g) ? { salvo: true, pairs: g.settings.who === 'pairs' } : {}), shots: resolve(g) } };
}

// A hidden extra in a free-for-all with specials: when everybody else who's afloat aims at the same fleet in one round, that
// fleet gets a free special before it fires again. It isn't in the rules, and only that player's phone says so. A radar or a miss
// counts too. Only with this many fleets or more in that round (gangUp in config.json): with three, two aim at the same one in
// three of four rounds anyway.
// Pairs: everybody else really is everybody, so both shots of every other pair have to go there.
function gangUp(g, sides) {
  const afloat = alive(g);
  if (!config.gangUp || afloat.length < Math.max(3, config.gangUp) || !g.settings.powers || !forAll(g.settings) || g.parting?.length) return;
  const { shots } = g.volley;
  const at = {}; // { side: [everybody it fired at] }
  shots.forEach(({ from, to }) => (at[from] ??= new Set()).add(to));
  // Everybody who fires starts counting again: when sides take turns, a round is everything between two shots of your own.
  shots.forEach(({ from }) => (sides[from].aimed = []));
  shots.forEach(({ from, to }) => at[from].size === 1 && (sides[to].aimed = [...(sides[to].aimed ?? []), from]));
  new Set(shots.map((s) => s.to)).forEach((i) => {
    const side = sides[i];
    if (isOut(side) || !afloat.every((k) => k === i || side.aimed.includes(k))) return;
    // A surprise, but one they're short of.
    const few = Math.min(...SPECIALS.map((k) => side.powers[k] ?? 0));
    side.gift = pick(SPECIALS.filter((k) => (side.powers[k] ?? 0) === few));
    side.powers[side.gift] = few + 1;
    side.free = { ...side.free, [side.gift]: (side.free?.[side.gift] ?? 0) + 1 };
    side.aimed = [];
  });
}

function land(g) {
  const sides = g.sides.map((s) => ({ ...s, powers: { ...s.powers } }));
  for (const s of g.volley.shots) {
    const me = sides[s.from];
    me.fired++;
    if (s.kind !== 'shot') me.powers[s.kind]--;
    if (me.free?.[s.kind] > 0) me.free = { ...me.free, [s.kind]: me.free[s.kind] - 1 };
    // Scorched Earth has to go first, so a free special waits for the shot after it.
    if (s.kind !== 'scorched') me.gift = null;
    if (s.kind === 'radar') {
      me.scans = [...me.scans, { to: s.to, cell: s.cell, count: s.scan.count, cells: s.scan.cells }]; // cells: see secretFor()
      continue;
    }
    for (const [c, hit] of s.cells) {
      sides[s.to].shots = setAt(sides[s.to].shots, c, hit ? 'h' : 'm');
      if (hit) me.hits++;
    }
  }
  const lost = sides.map((_, i) => i).filter((i) => !isOut(sides[i]) && !afloat(sides[i], g.n).length);
  lost.forEach((i) => (sides[i].out = g.round));
  const left = sides.filter((s) => !isOut(s));
  const parting = [];
  if (g.settings.scorched)
    sides.forEach((s, i) => {
      // Sunk before ever getting it: it's fired as a parting shot, if there's still a fleet to aim at.
      const goodbye = lost.includes(i) && left.length > 0;
      if (s.scorched || !(goodbye || (!isOut(s) && lastSquare(s, g.n)))) return;
      s.scorched = true;
      s.powers.scorched = 1;
    });
  // Someone who had it but went down before using it gets to fire it too.
  if (left.length) lost.forEach((i) => sides[i].powers.scorched > 0 && parting.push(i));
  // A fleet went down in a free-for-all: everyone still in it gets some specials back.
  const refresh = g.settings.powers && forAll(g.settings) && lost.length > 0 && left.length > 1;
  const start = startPowers(g.settings);
  if (refresh)
    left.forEach((s) => {
      s.picks = Math.min(missing(s, start), (s.picks ?? 0) + config.refresh * lost.length);
      // Nothing to choose (it all comes back), or a computer captain: done right away.
      if (s.bot || s.picks === missing(s, start)) while (s.picks > 0) refill(s, REFILL_FIRST.find((k) => canRefill(s, k, start)));
    });
  gangUp(g, sides);
  return { ...g, sides, phase: 'land', orders: {}, points: {}, parting, volley: { ...g.volley, lost, refresh } };
}
const REFILL_FIRST = ['bomb', 'radar', 'torpedo'];
function refill(side, kind) {
  side.powers[kind] = (side.powers[kind] ?? 0) + 1;
  side.picks--;
}

// The volley has been watched: on to the next one, or the end.
function carryOn(g, now) {
  const left = alive(g);
  if (left.length <= 1 && !g.parting?.length) {
    // Everybody left went down in the same volley: they share it. So does whoever sank the last ones with a parting shot.
    const { lost, shots } = g.volley;
    const winners = left.length ? left : g.sides.map((_, i) => i).filter((i) => lost.includes(i) || shots.some((s) => s.from === i && lost.includes(s.to) && s.cells.some(([, hit]) => hit)));
    const series = { ...g.series };
    winners.forEach((i) => (series[g.sides[i].name] = (series[g.sides[i].name] ?? 0) + 1));
    return { ...g, phase: 'over', winners, series, endsAt: null };
  }
  // Parting shots first; whose turn it was doesn't change.
  if (g.parting?.length) return aim({ ...g, round: g.round + 1 }, now);
  let { turn } = g;
  if (g.settings.turns !== 'all') do turn = (turn + 1) % g.sides.length; while (isOut(g.sides[turn]));
  return aim({ ...g, turn, round: g.round + 1 }, now);
}
// When everyone only waits for a parting shot to know who won, there's always a clock: the one who has to fire it may have put
// their phone away. Not on a phone by itself (solo), where nobody is waiting.
function aim(g, now) {
  const seconds = g.settings.time || (lastChance(g) != null && !g.settings.solo ? config.partingSeconds : 0);
  return { ...g, phase: 'aim', orders: {}, points: {}, volley: null, endsAt: seconds ? now + seconds * 1000 : null };
}

export function reduce(g, a) {
  const now = a.now ?? Date.now();
  switch (a.type) {
    case 'begin':
      if (g.phase !== 'howto') return g;
      // Only computer captains: their ships are hidden already.
      return g.sides.every((s) => s.ready) ? aim({ ...g, round: 1 }, now) : { ...g, phase: 'place' };
    case 'place': {
      const s = g.sides[a.side];
      if (g.phase !== 'place' || !s || s.ready || !validFleet(a.ships, g.fleet, g.n)) return g;
      const ships = a.ships.map(({ type, x, y, v }) => ({ type, x, y, v: Boolean(v) }));
      return { ...g, sides: g.sides.map((p, i) => (i === a.side ? { ...p, ships } : p)) };
    }
    case 'ready': {
      if (g.phase !== 'place' || !g.sides[a.side] || g.sides[a.side].ready === (a.on !== false)) return g;
      const sides = g.sides.map((p, i) => (i === a.side ? { ...p, ready: a.on !== false } : p));
      return sides.every((s) => s.ready) ? aim({ ...g, sides, round: 1 }, now) : { ...g, sides };
    }
    case 'point': {
      // A teammate pointing at a square, for whoever is firing.
      if (g.phase !== 'aim' || !g.sides[a.side] || typeof a.name !== 'string' || !Number.isInteger(a.cell) || a.to === a.side || !g.sides[a.to]) return g;
      return { ...g, points: { ...g.points, [a.side]: { ...g.points[a.side], [a.name.slice(0, 20)]: { to: a.to, cell: a.cell } } } };
    }
    case 'order': {
      const o = { to: a.to, kind: a.kind ?? 'shot', cell: a.cell, dir: a.dir === 'row' ? 'row' : 'col', by: a.by ?? null };
      if (!validOrder(g, a.side, o)) return g;
      const next = { ...g, orders: { ...g.orders, [a.side]: g.salvo ? [...ordersOf(g, a.side), o] : o } };
      return waitingFor(next).length ? next : launch(next);
    }
    case 'join': {
      // Somebody who came to a team (or changed teams) in the middle of a battle fires for it from now on. All teams still
      // get as many shots. A pair is called what its people are called.
      const s = g.sides[a.side];
      if (!g.salvo || g.phase === 'over' || !s || s.bot || !a.name?.trim() || s.members.some((m) => same(m, a.name))) return g;
      const sides = g.sides.map((p, i) => {
        const members = i === a.side ? [...p.members, a.name.trim()] : p.members.filter((m) => !same(m, a.name));
        return { ...p, members, name: g.settings.who === 'pairs' && members.length && members.length !== p.members.length ? pairName(members) : p.name };
      });
      const series = Object.fromEntries(sides.map((p, i) => [p.name, g.series[g.sides[i].name] ?? 0]));
      const next = { ...g, sides, series, salvo: salvoFor(g.settings, sides) };
      return next.phase === 'aim' && !waitingFor(next).length ? launch(next) : next;
    }
    case 'refill': {
      // One of the specials a side may take back.
      if (['howto', 'place', 'over'].includes(g.phase) || !g.sides[a.side] || !canRefill(g.sides[a.side], a.kind, startPowers(g.settings))) return g;
      const sides = g.sides.map((s) => ({ ...s, powers: { ...s.powers } }));
      refill(sides[a.side], a.kind);
      return { ...g, sides };
    }
    case 'auto': {
      // Fire a random shot for everyone who hasn't (time's up, or the host is done waiting): Scorched Earth for whoever has it.
      if (g.phase === 'place') return waitingFor(g).filter((i) => a.side == null || i === a.side).reduce((s, side) => reduce(s, { type: 'ready', side, now }), g);
      // by: only for this one of a team, who has this many shots. A teammate may be aiming their Scorched Earth, so it's left alone
      // for as long as there's another shot to fire it with.
      const auto = (s, side) => {
        const to = pick(alive(s).filter((i) => i !== side));
        const ours = taken(s, side, to);
        const cells = [...s.sides[to].shots].map((x, c) => (x === '.' && !ours.has(c) ? c : -1)).filter((c) => c >= 0);
        const kind = scorchedNow(s, side) && (a.by == null || shotsLeft(s, side) === 1) ? 'scorched' : 'shot';
        return reduce(s, { type: 'order', side, to, kind, cell: pick(cells), dir: pick(['row', 'col']), by: a.by, now });
      };
      return waitingFor(g).filter((i) => a.side == null || i === a.side).reduce((s, side) => {
        for (let k = Math.min(shotsLeft(s, side), a.shots ?? Infinity); k > 0; k--) s = auto(s, side);
        return s;
      }, g);
    }
    case 'land':
      return g.phase === 'fly' ? land(g) : g;
    case 'next':
      return g.phase === 'land' ? carryOn(g, now) : g;
    case 'end': {
      if (['howto', 'over'].includes(g.phase)) return g;
      // Stopped early: whoever has lost the fewest ship squares.
      const left = g.sides.map((s) => (isOut(s) ? -1 : s.ships.flatMap((x) => shipCells(x, g.n)).filter((c) => s.shots[c] !== 'h').length));
      const best = Math.max(...left);
      const winners = g.round > 1 ? left.map((v, i) => (v === best ? i : -1)).filter((i) => i >= 0) : [];
      const series = { ...g.series };
      if (winners.length === 1) series[g.sides[winners[0]].name]++;
      return { ...g, phase: 'over', winners, series, orders: {}, volley: null, endsAt: null, early: true };
    }
    default:
      return g;
  }
}

// How far into its run Scorched Earth reaches the i-th square of area(), from 0 to 1.
export const scorchedAt = (n, i) => Math.floor(i / config.scorchedLines) / Math.max(1, n - 1);

// ---------------------------------------------------------------- how long things take (the TV and the phones agree)

const onlyRadar = (volley) => volley.shots.every((s) => s.kind === 'radar');
export const flyMs = (volley) => (onlyRadar(volley) ? 0.7 : config.flySeconds) * 1000;
// When each shot of a landed volley hits, in ms after the first: one after the other, and a
// torpedo still has to run down its line.
const plainLeadMs = (volley, k) => k * 420 + (volley.shots[k].kind === 'scorched' ? config.scorchedSeconds * 1000 : 0) + (volley.shots[k].kind === 'torpedo' ? 250 + (volley.shots[k].cells?.length ?? 0) * 110 : 0);
// When whole teams fire, one ocean gets it, and then the next one: easier to follow than all over the place. (Only one team
// has something coming for each of them, except with pairs.)
function salvoLeadMs({ shots, pairs }, k) {
  let at = 0;
  for (let j = 0; j <= k; j++) {
    const s = shots[j];
    if (j) at += s.to === shots[j - 1].to ? config.salvoGapMs : pairs ? config.pairTurnMs : config.salvoTurnMs;
    if (s.kind === 'scorched') at += config.scorchedSeconds * 1000;
    if (s.kind === 'torpedo') at += 250 + (s.cells?.length ?? 0) * 110;
  }
  return at;
}
export const leadMs = (volley, k) => (volley.salvo ? salvoLeadMs : plainLeadMs)(volley, k);
export function showMs(volley) {
  const t = config.showSeconds;
  // Time to go and look at what sank, after the last one has landed.
  const look = volley.salvo && volley.shots.some((s) => s.sunk.length) ? leadMs(volley, volley.shots.length - 1) + 3400 : 0;
  return Math.max(look, ...volley.shots.map((s, k) => leadMs(volley, k) + 1000 * (s.kind === 'radar' ? t.radar : s.sunk.length ? t.sunk : s.cells.some(([, hit]) => hit) ? t.hit : t.miss)));
}

// ---------------------------------------------------------------- who may know what

export function publicView(g, online = null) {
  if (!g) return null;
  const over = g.phase === 'over';
  return {
    id: g.id,
    phase: g.phase,
    settings: g.settings,
    teams: inTeams(g.settings), // phones are members of a side, not a player each
    pairs: g.settings.who === 'pairs',
    salvo: g.salvo ?? 0, // whole teams at once: how many shots each team has in every round
    n: g.n,
    fleet: g.fleet,
    sea: g.sea,
    flight: g.volley ? flyMs(g.volley) / 1000 : null,
    round: g.round,
    turn: g.turn,
    endsAt: g.endsAt,
    early: Boolean(g.early),
    winners: g.winners,
    series: g.series,
    firing: g.phase === 'aim' ? firing(g) : [],
    parting: g.parting ?? [],
    waiting: waitingFor(g),
    sides: g.sides.map((s, i) => ({
      name: s.name,
      members: s.members,
      bot: Boolean(s.bot),
      color: s.color,
      ready: s.ready,
      shots: s.shots,
      powers: s.powers,
      picks: s.picks ?? 0,
      free: s.free ?? {},
      fired: s.fired,
      hits: s.hits,
      out: s.out,
      due: scorchedNow(g, i), // Scorched Earth has to be fired
      shooter: scorchedNow(g, i) ? null : shooterOf(s, online), // null: anybody on this side
      ...(g.salvo ? { left: shares(g, i, online), locked: ordersOf(g, i).length } : {}),
      // Ships still hiding are only given by type; where they are shows once they're sunk (or it's over).
      ships: s.ships.map((x) => ({ type: x.type, sunk: isSunk(s, x, g.n), ...(over || isSunk(s, x, g.n) ? { x: x.x, y: x.y, v: x.v } : {}) })),
    })),
    // While it's in the air nobody gets to know how it ends, and a radar's result is never shown.
    volley: g.volley && {
      id: g.volley.id,
      ...(g.volley.salvo ? { salvo: true, pairs: Boolean(g.volley.pairs) } : {}),
      lost: g.phase === 'land' ? g.volley.lost : [],
      refresh: g.phase === 'land' && Boolean(g.volley.refresh),
      shots: g.volley.shots.map(({ from, to, kind, cell, dir, by, cells, sunk }) => ({ from, to, kind, cell, dir, by, ...(g.phase === 'land' ? { cells, sunk } : {}) })),
    },
  };
}

// help: the phone that asks has its kids' help on. Only then does it get the exact squares a radar found, or when everybody plays
// on the kids' ocean. The others only get how many there are, a teammate's phone too.
export function secretFor(g, i, help = false) {
  const s = g.sides[i];
  return s && { ships: s.ships, scans: help || isKids(g) ? s.scans : s.scans.map(({ cells, ...scan }) => scan), points: g.points[i] ?? {}, ...(allAtOnce(g) ? { order: null, orders: ordersOf(g, i) } : { order: ordersOf(g, i)[0] ?? null }), gift: s.gift ?? null };
}

// Squares worth trying next to a hit that isn't a sunk ship yet (they glow for kids). side: from publicView().
export function goodGuesses(side, n) {
  const sunk = new Set(side.ships.filter((s) => s.sunk).flatMap((s) => shipCells(s, n)));
  const open = [...side.shots].map((x, c) => (x === 'h' && !sunk.has(c) ? c : -1)).filter((c) => c >= 0);
  const isOpen = (c) => open.includes(c);
  const out = new Set();
  for (const c of open) {
    const x = c % n;
    const across = [x > 0 ? c - 1 : -1, x < n - 1 ? c + 1 : -1];
    const down = [c - n, c + n < n * n ? c + n : -1];
    // Two hits in a line: only that line is worth following.
    const lines = across.some(isOpen) ? [across] : down.some(isOpen) ? [down] : [across, down];
    lines.flat().forEach((k) => k >= 0 && side.shots[k] === '.' && out.add(k));
  }
  // The line can turn out to be two ships side by side: then look all around again.
  if (!out.size) for (const c of open) [c % n > 0 ? c - 1 : -1, c % n < n - 1 ? c + 1 : -1, c - n, c + n < n * n ? c + n : -1].forEach((k) => k >= 0 && side.shots[k] === '.' && out.add(k));
  return [...out];
}
