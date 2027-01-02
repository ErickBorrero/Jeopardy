// The rules of Children of the Night that have nothing to do with time or with where anybody is: who's who, the settings,
// the lantern's ways, and what each phone may know. What happens in the forest is in match.js.
import config from './config.json';
import { playerColors } from '../../shared/phones/pawns.js';
import { pickSeekers } from '../../shared/hideseek/rules.js';
import { H, W, stones } from './board.js';
import { packGrid } from './grid.js';
import { lightAt } from './light.js';

export const MAX_PLAYERS = 7; // a Seeker, and six different children
export const MIN_PLAYERS = 3;
// A color for every game piece from the join screen: the glow of a child's necklace, so all of them can be seen at night.
export const COLORS = { green: '#4fe06a', red: '#ff4a3d', purple: '#a873ff', sky: '#38a0ff', yellow: '#ffd84a', pink: '#ff63c8', teal: '#25d8c4', orange: '#ff962e', lime: '#b6f03c', white: '#f4f0e6', brown: '#d08a4e', black: '#9aa4b8' };

// Their names are Erick's (2026-12-31).
export const CREATURES = {
  wood: { name: 'Bramble', icon: '🦌', can: `Fireflies come to you from ${config.wood.catch} meters away, even across a ray of light.` },
  bat: { name: 'Vesper', kind: 'bat', icon: '🦇', can: `Flies anywhere, over light and trees, and uses up fewer steps there than on foot. ${config.bat.wait > 1 ? `After a flight the wings rest for ${config.bat.wait === 2 ? 'one round' : `${config.bat.wait - 1} rounds`}.` : 'Every round.'} Goes a little farther than the others, too.`, button: 'Fly' },
  frog: { name: 'Mire', kind: 'frog', icon: '🐸', can: 'Dives in the pond, where the light can’t freeze you, but never two rounds in a row. Leaps out of the water without using up steps.', button: 'Leap' },
  raven: { name: 'Marrow', kind: 'raven', icon: '🐦‍⬛', can: `Whenever the Seeker listens for the children, your decoy call makes it hear somebody in ${config.raven.decoys} more places.`, button: 'Decoy' },
  fox: { name: 'Pip', kind: 'fox', icon: '🦊', can: `Quick on its feet: walks ${config.fox.steps === 2 ? 'twice' : `${config.fox.steps} times`} as far as the others every round.` },
  stone: { name: 'Cinder', kind: 'stone child', icon: '🪨', can: `The fire inside melts the ice: after ${config.stone.thaw === 1 ? 'one round' : `${config.stone.thaw} rounds`} you wake up all by yourself, if it’s dark where you are.` },
};
export const IDS = Object.keys(CREATURES);
export const fullName = (who) => (who === 'wood' ? `${CREATURES[who].name} with the antlers` : `${CREATURES[who].name} the ${CREATURES[who].kind}`);
export const settings = { seekers: 1, light: 6, steps: config.steps, flies: config.flies, turn: config.turnSeconds, skill: 'normal' };

export function newGame(players, s = {}, before = null) {
  const colors = playerColors(players, COLORS);
  return {
    v: 1,
    phase: 'intro',
    settings: { ...settings, ...s },
    players: players.map((p, i) => ({ name: p.name, bot: Boolean(p.bot), piece: p.piece, color: colors[i] })),
    sought: before?.sought ?? players.map(() => 0), // how often everybody has been the Seeker
    wins: before?.wins ?? players.map(() => 0),
    picked: before?.picked ?? [], // the host's choice for the next Seeker
    wish: before?.wish ?? players.map(() => null), // which child everybody wants to be
    seeker: null,
    is: players.map(() => null), // which child everybody is
    turn: 0,
    frozen: {},
    flies: [],
    done: {},
    news: null,
    winner: null,
  };
}

// Somebody wants to be this child. No two can be the same one.
export function choose(g, i, id) {
  if (!['intro', 'over'].includes(g.phase) || !CREATURES[id] || g.wish.some((w, j) => j !== i && w === id)) return g;
  return { ...g, wish: g.wish.map((w, j) => (j === i ? (w === id ? null : id) : w)) };
}

// The Seeker: the host's choice, or whoever has been it the fewest times. People go before computer players, as long as
// there are at least two of them to take turns.
export function nextSeeker(g) {
  const people = g.players.filter((p) => !p.bot).length;
  const count = g.players.map((p, i) => (p.bot && people > 1 ? 1000 : g.sought[i]));
  return pickSeekers(count, 1, g.picked)[0];
}
// Who's which child: what they wished for, and the rest get one that's left.
export function cast(g, seeker, random = Math.random) {
  const wish = g.wish.map((w, i) => (i === seeker ? null : w));
  const left = IDS.filter((id) => !wish.includes(id)).sort(() => random() - 0.5);
  return wish.map((w, i) => (i === seeker ? null : (w ?? left.pop())));
}
export const kidsOf = (g) => g.players.map((_, i) => i).filter((i) => i !== g.seeker);
export const freeKids = (g) => kidsOf(g).filter((i) => !g.frozen[i]);
export const fliesLeft = (g) => g.flies.filter((f) => !f.gone);

// ---- the lantern. It can't turn around on a trail, only at the end of one, on a crossing or on a red stone.
export const forward = (at, prev) => {
  const o = stones[at].nb.filter((n) => n !== prev);
  return o.length ? o : [prev];
};
export const waysFrom = (at, prev, first) => (first && (stones[at].t !== 'stone' || prev == null) ? stones[at].nb : forward(at, prev));
// The ways the Seeker can pick from now, or null when there's nothing to pick.
export function choices(g) {
  if (g.phase !== 'seek') return null;
  if (g.fork) return g.fork;
  if (g.roll) return null;
  const o = waysFrom(g.at, g.prev, true);
  return o.length > 1 ? o : null;
}
// The frog is under water: the light can't freeze it.
export const under = (g, i) => g.dive?.[i] === g.turn && g.phase === 'seek';
export const canDive = (g, i) => g.is[i] === 'frog' && g.dive?.[i] !== g.turn;
// Its leap out of the pond, once every round
export const canLeap = (g, i) => g.is[i] === 'frog' && g.leap?.[i] !== g.turn;
// How many meters a child gets every turn. The fox and the bat get more than the setting says, in whole meters.
export const stepsOf = (who, steps) => Math.ceil(Number((steps * (config[who]?.steps ?? 1)).toFixed(6)));
// Rounds until the bat can fly again. 0: now.
export const rest = (g, i) => (g.fly?.[i] == null ? 0 : Math.max(0, g.fly[i] + config.bat.wait - g.turn));

// Rounds until a frozen stone child melts free. 0: as soon as it's dark there.
export const thaw = (g, i) => Math.max(0, g.frozen[i] + config.stone.thaw - g.turn);

// ---- the Seeker's ears. Every few rounds, right before it rolls, it hears which parts of the forest the children are in.
// The forest is cut into cols x rows areas, numbered from the back left.
export const areaAt = (x, y) => {
  const { cols, rows } = config.ping;
  const cell = (n, all, size) => Math.max(0, Math.min(all - 1, Math.floor((n / size) * all)));
  return cell(y, rows, H) * cols + cell(x, cols, W);
};
export const areaBox = (a) => {
  const { cols, rows } = config.ping;
  return { x: ((a % cols) * W) / cols, y: (Math.floor(a / cols) * H) / rows, w: W / cols, h: H / rows };
};
// Rounds until it listens again. 0: at the start of the Seeker's next turn.
export const pingIn = (g) => config.ping.every - 1 - (g.turn % config.ping.every);
// What it hears right now, or null
export const heard = (g) => (g.phase === 'seek' && g.ping?.turn === g.turn ? g.ping.areas : null);

// ---- what everybody may know: the TV shows it, and it goes to every phone
let packed = {};
export function publicView(g) {
  if (!g) return null;
  const { phase, rid, players, picked, wish, seeker, is, turn, frozen, flies, done, news, winner, why, wins, at, prev, pick, fork, roll, ping, endsAt, startAt, settings: s } = g;
  if (at != null && (packed.at !== at || packed.level !== s.light)) packed = { at, level: s.light, grid: packGrid(lightAt(at, s.light)) };
  return { phase, rid, players, picked, seekers: 1, wish, seeker, is, turn, frozen, flies, done, news, winner, why, wins, at, prev, pick, fork, roll, ping, endsAt, startAt, steps: s.steps, level: s.light, dawn: config.dawn, light: at != null ? packed.grid : null };
}
// ---- and what only one child's phone knows. The Seeker's phone gets nothing: those are the children's secrets.
export function secretsFor(g) {
  if (!g || g.seeker == null || !['hide', 'seek', 'sneak'].includes(g.phase)) return null;
  return Object.fromEntries(
    kidsOf(g).map((i) => [
      i,
      {
        meet: g.meet ?? null,
        budget: g.budget?.[i] ?? 0,
        ...(g.is[i] === 'bat' ? { rest: rest(g, i) } : {}),
        ...(g.is[i] === 'frog' ? { under: under(g, i), canDive: canDive(g, i), canLeap: canLeap(g, i) } : {}),
        ...(g.is[i] === 'raven' ? { decoy: [g.decoy ?? []].flat() } : {}),
      },
    ])
  );
}
