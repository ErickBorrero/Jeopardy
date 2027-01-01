// Battleship in teams, all at once (2026-12-27): everybody on both teams fires in every round, on bigger oceans with more ships.
// First the rules, then the same on the screens: the TV, the phones and the host's phone.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BattleshipApp from '../games/battleship/BattleshipApp.jsx';
import BattleshipRemote from '../games/battleship/Remote.jsx';
import { botOrder } from '../games/battleship/bots.js';
import config from '../games/battleship/config.json';
import { KID_COLS, KID_ROWS, colName, leadMs, mayFire, ordersOf, publicView, randomFleet, reduce, rowName, scorchedNow, secretFor, shares, shipCells, shipNames, showMs, startGame, validFleet, waitingFor } from '../games/battleship/game.js';
import { howTo, sidesSoFar, teamNews } from '../games/battleship/parts.jsx';
import { closeAll, dice, freeze, hostPhone, openPage, phone, phonesOn, show, until } from './play.jsx';

const settings = { who: 'teams', level: 'regular', turns: 'all', powers: true, scorched: false, time: 0, size: 'auto', skill: 'normal', seaChoice: 0 };
const NAMES = [['Mom', 'Dad', 'Ana', 'Eva', 'Ben', 'Joe'], ['Leo', 'Zoe', 'Sam', 'Kim', 'Tom', 'Amy']];
const sidesOf = (a, b) => [a, b].map((k, i) => ({ name: i ? 'Red Fleet' : 'Blue Fleet', members: NAMES[i].slice(0, k) }));

// A battle in round 5. Every ship lies in its own row (rows 1, 2, 3…), all of it hit except the squares in `keep`.
function battle(a, b, s = {}, keep = {}) {
  const g = startGame({ sides: sidesOf(a, b), settings: { ...settings, ...s } });
  const sides = g.sides.map((side, i) => {
    const ships = g.fleet.map((type, y) => ({ type, x: 0, y, v: false }));
    const hits = keep[i] ? ships.flatMap((x) => shipCells(x, g.n)).filter((c) => !keep[i].includes(c)) : [];
    return { ...side, ships, ready: true, shots: [...side.shots].map((x, c) => (hits.includes(c) ? 'h' : x)).join('') };
  });
  return { ...g, sides, phase: 'aim', round: 6 };
}
const has = (g, side) => ({ ...g, sides: g.sides.map((s, i) => (i === side ? { ...s, scorched: true, powers: { ...s.powers, scorched: 1 } } : s)) });
const fire = (g, side, by, o = {}) => reduce(g, { type: 'order', side, to: 1 - side, by, ...o });
// Water squares at the bottom, one after the other.
const water = (g, k = 0) => g.n * g.n - 1 - k;
// Everybody who still has a shot fires it into the water.
function splash(g, side) {
  let k = 0;
  while (g.phase === 'aim' && Object.keys(shares(g, side)).length) g = fire(g, side, Object.keys(shares(g, side))[0], { cell: water(g, 20 * (side + 1) + k++) });
  return g;
}
const next = (g) => reduce(reduce(g, { type: 'land' }), { type: 'next', now: 0 });
const total = (o) => Object.values(o).reduce((a, b) => a + b, 0);

describe('Battleship teams, all at once: the oceans', () => {
  it('get bigger with more people, and have more ships', () => {
    for (const level of ['regular', 'kids']) {
      const all = [1, 2, 3, 4, 5, 6].map((k) => startGame({ sides: sidesOf(k, 1), settings: { ...settings, level } }));
      all.forEach((g, i) => {
        expect(g.salvo).toBe(i + 1);
        expect(validFleet(randomFleet(g.fleet, g.n), g.fleet, g.n)).toBe(true);
        for (let k = 0; k < g.n; k++) expect([colName(level === 'kids', k), rowName(level === 'kids', k)].every(Boolean), `square ${k + 1} of ${g.n}`).toBe(true);
        if (!i) return;
        expect(g.n).toBeGreaterThanOrEqual(all[i - 1].n);
        expect(g.fleet.length).toBeGreaterThanOrEqual(all[i - 1].fleet.length);
      });
      // Two against two already has more room and more ships than when teams take turns.
      const turns = startGame({ sides: sidesOf(2, 2), settings: { ...settings, level, turns: 'one' } });
      expect(turns.salvo).toBe(0);
      expect(all[1].n).toBeGreaterThan(turns.n);
      expect(all[1].fleet.length).toBeGreaterThan(turns.fleet.length);
    }
    expect([new Set(KID_COLS).size, new Set(KID_ROWS).size]).toEqual([KID_COLS.length, KID_ROWS.length]);
  });
  it('a size picked in setup counts, and one from another kind of game doesn’t', () => {
    const size = (s) => startGame({ sides: sidesOf(2, 2), settings: { ...settings, size: s } }).n;
    expect(size('team16')).toBe(16);
    expect(size('duel')).toBe(size('auto'));
  });
  it('two ships of a kind are two ships', () => {
    expect(shipNames([{ type: 'destroyer' }, { type: 'patrol' }, { type: 'destroyer' }])).toEqual(['destroyer', 'patrol', 'destroyer2']);
  });
  it('one on one, everybody for themselves, and teams that take turns are as they were', () => {
    const game = (s, sides) => startGame({ sides, settings: { ...settings, ...s } });
    const people = (k) => Array.from({ length: k }, (_, i) => ({ name: `P${i}` }));
    expect(game({ who: 'duel', turns: 'one' }, people(2))).toMatchObject({ n: 10, salvo: 0, fleet: config.fleets.regular });
    expect(game({ who: 'duel', turns: 'all' }, people(2))).toMatchObject({ n: 10, salvo: 0 });
    expect(game({ who: 'ffa' }, people(4))).toMatchObject({ n: 12, salvo: 0, fleet: config.fleets.regular });
    expect(game({ who: 'ffa' }, people(6))).toMatchObject({ n: 13, salvo: 0 });
    expect(game({ turns: 'one' }, sidesOf(3, 2))).toMatchObject({ n: 12, salvo: 0, fleet: config.fleets.regular });
  });
});

describe('Battleship teams, all at once: who fires', () => {
  it('everybody, and nothing takes off before the last one has', () => {
    let g = freeze(battle(3, 3));
    for (const [side, by, cell] of [[0, 'Mom', 200], [1, 'Leo', 200], [1, 'Zoe', 201], [0, 'Ana', 201], [0, 'Dad', 202]]) {
      g = freeze(fire(g, side, by, { cell }));
      expect(g.phase).toBe('aim');
    }
    expect(waitingFor(g)).toEqual([1]);
    expect(shares(g, 1)).toEqual({ Sam: 1 });
    g = fire(g, 1, 'Sam', { cell: 202 });
    expect(g.phase).toBe('fly');
    expect(g.volley.shots.map((s) => [s.from, s.by])).toEqual([[0, 'Mom'], [0, 'Ana'], [0, 'Dad'], [1, 'Leo'], [1, 'Zoe'], [1, 'Sam']]);
    expect(next(g)).toMatchObject({ phase: 'aim', round: 7, orders: {} });
  });
  it('both teams get the same number of shots, and the smaller team’s extra ones go around', () => {
    let g = battle(3, 2);
    const twice = [];
    for (let k = 0; k < 4; k++) {
      expect([total(shares(g, 0)), total(shares(g, 1))]).toEqual([3, 3]);
      twice.push(Object.entries(shares(g, 1)).find(([, n]) => n === 2)[0]);
      g = splash(splash(g, 0), 1);
      expect(g.phase).toBe('fly');
      g = next(g);
    }
    expect(twice[0]).not.toBe(twice[1]);
    expect(twice.slice(0, 2)).toEqual(twice.slice(2));
    // One against four: that one fires four times.
    expect(shares(battle(4, 1), 1)).toEqual({ Leo: 4 });
  });
  it('someone who has fired waits, the others don’t', () => {
    const g = fire(battle(2, 2), 0, 'Mom', { cell: 100 });
    expect(mayFire(g, 0, 'Mom')).toBe(false);
    expect(mayFire(g, 0, ' dad ')).toBe(true);
    expect(mayFire(g, 0, 'Leo'), 'somebody of the other team').toBe(false);
  });
  it('a phone that’s gone leaves its shots to the rest of the team, and gets them back', () => {
    const g = battle(3, 3);
    expect(total(shares(g, 0, ['mom', 'ana', 'leo']))).toBe(3);
    expect(Object.keys(shares(g, 0, ['mom', 'ana', 'leo'])).sort()).toEqual(['Ana', 'Mom']);
    // Mom has fired hers already: Dad's goes to Ana, who hasn't.
    const later = fire(g, 0, 'Mom', { cell: 100 });
    expect(shares(later, 0, ['mom', 'ana'])).toEqual({ Ana: 1, Mom: 1 });
    expect(shares(later, 0, ['mom', 'dad', 'ana'])).toEqual({ Dad: 1, Ana: 1 });
    expect(shares(g, 0, []), 'nobody is there').toEqual({});
  });
  it('two of a team can’t fire at the same square, or scan the same spot', () => {
    let g = fire(battle(3, 3), 0, 'Mom', { cell: 100 });
    expect(fire(g, 0, 'Dad', { cell: 100 })).toBe(g);
    // A big bomb still finds new squares there.
    expect(ordersOf(fire(g, 0, 'Dad', { cell: 100, kind: 'bomb' }), 0)).toHaveLength(2);
    g = fire(g, 0, 'Dad', { cell: 50, kind: 'radar' });
    expect(fire(g, 0, 'Ana', { cell: 50, kind: 'radar' })).toBe(g);
    expect(ordersOf(fire(g, 0, 'Ana', { cell: 51, kind: 'radar' }), 0)).toHaveLength(3);
    // The other team may, of course: it's another ocean.
    expect(ordersOf(fire(g, 1, 'Leo', { cell: 100 }), 1)).toHaveLength(1);
  });
  it('except when there’s hardly any square left', () => {
    const g = battle(2, 2, {}, { 1: [0] });
    g.sides[1] = { ...g.sides[1], shots: g.sides[1].shots.replaceAll('.', 'm').replace('m', '.') };
    expect(g.sides[1].shots[0]).toBe('.');
    const once = fire(g, 0, 'Mom', { cell: 0 });
    expect(ordersOf(fire(once, 0, 'Dad', { cell: 0 }), 0)).toHaveLength(2);
  });
  it('the team shares its specials: three radars, two big bombs, two torpedoes', () => {
    const powers = { radar: 3, bomb: 2, torpedo: 2 };
    expect(battle(2, 2).sides.map((s) => s.powers)).toEqual([powers, powers]);
    expect(battle(2, 2, { turns: 'one' }).sides[0].powers, 'also when they take turns').toEqual(powers);
    expect(startGame({ sides: [{ name: 'A' }, { name: 'B' }], settings: { ...settings, who: 'duel' } }).sides[0].powers).toEqual(config.powers);
    let g = battle(3, 3);
    g.sides[0] = { ...g.sides[0], powers: { ...powers, bomb: 1 } };
    g = fire(g, 0, 'Mom', { cell: 100, kind: 'bomb' });
    expect(fire(g, 0, 'Dad', { cell: 60, kind: 'bomb' }), 'the last one is on its way').toBe(g);
    g = splash(splash(g, 0), 1);
    expect(reduce(g, { type: 'land' }).sides[0].powers).toMatchObject({ bomb: 0, radar: 3 });
  });
  it('somebody who comes later fires too, and so does somebody who changes teams', () => {
    let g = reduce(battle(2, 2), { type: 'join', side: 0, name: ' Uncle ' });
    expect(g.sides[0].members).toEqual(['Mom', 'Dad', 'Uncle']);
    expect([total(shares(g, 0)), total(shares(g, 1))]).toEqual([3, 3]);
    expect(reduce(g, { type: 'join', side: 0, name: 'mom' }), 'she’s in already').toBe(g);
    g = reduce(g, { type: 'join', side: 1, name: 'Uncle' });
    expect(g.sides.map((s) => s.members.length)).toEqual([2, 3]);
    // Three against one had three shots. Now it's two and two, and nobody has to wait for a third one.
    const all = splash(battle(3, 1), 0);
    const two = fire(fire(all, 1, 'Leo', { cell: 1 }), 1, 'Leo', { cell: 2 });
    expect(two.phase).toBe('aim');
    expect(reduce(two, { type: 'join', side: 1, name: 'Ana' }).phase).toBe('fly');
  });
});

describe('Battleship teams, all at once: Scorched Earth', () => {
  const top = { kind: 'scorched', cell: 0, dir: 'row' };
  // Red has one square left, and it's their Scorched Earth.
  const earned = () => has(battle(3, 3, { scorched: true }, { 1: [0] }), 1);

  it('everybody on the team can fire it, it goes first, and then the others fire as usual', () => {
    let g = earned();
    expect(publicView(g).sides.map((s) => [s.due, s.shooter])).toEqual([[false, 'Mom'], [true, null]]);
    for (const by of NAMES[1].slice(0, 3)) expect([mayFire(g, 1, by, 'scorched'), mayFire(g, 1, by, 'shot'), mayFire(g, 1, by, 'bomb')], by).toEqual([true, false, false]);
    expect(mayFire(g, 0, 'Mom', 'shot'), 'the other team isn’t held up').toBe(true);
    g = fire(g, 1, 'Zoe', top);
    expect(publicView(g).sides[1].due).toBe(false);
    expect(['Leo', 'Zoe', 'Sam'].map((by) => mayFire(g, 1, by, 'shot')), 'Zoe has fired').toEqual([true, false, true]);
    expect(fire(g, 1, 'Sam', top), 'there’s only one').toBe(g);
    g = splash(splash(g, 1), 0);
    expect(g.volley.shots.filter((s) => s.from === 1).map((s) => [s.by, s.kind]), 'the biggest lands last').toEqual([['Leo', 'shot'], ['Sam', 'shot'], ['Zoe', 'scorched']]);
    expect(reduce(g, { type: 'land' }).sides[1].powers.scorched).toBe(0);
  });
  it('there’s always a shot left for it', () => {
    const g = fire(fire(earned(), 1, 'Leo', { cell: 200 }), 1, 'Zoe', { cell: 201 });
    expect(scorchedNow(g, 1)).toBe(true);
    expect(fire(g, 1, 'Sam', { cell: 202 }), 'a missile instead').toBe(g);
    expect(ordersOf(fire(g, 1, 'Sam', top), 1)).toHaveLength(3);
  });
  it('belongs to all of them, whoever’s phone drops off or comes back', () => {
    const g = earned();
    const team = ['leo', 'zoe', 'sam'];
    for (const online of [null, team, team.slice(1), team.slice(0, 1), ['mom'], []]) {
      expect(['Leo', 'Zoe', 'Sam'].map((by) => mayFire(g, 1, by, 'scorched', online)), `phones: ${online}`).toEqual([true, true, true]);
      expect(publicView(g, online).sides[1], `phones: ${online}`).toMatchObject({ due: true, shooter: null });
    }
  });
  it('a team that’s sunk first gets one last shot, and everybody waits for it', () => {
    let g = battle(2, 2, { scorched: true }, { 0: [0, 1], 1: [0] });
    g = next(splash(splash(fire(g, 0, 'Mom', { cell: 0 }), 0), 1));
    expect(g).toMatchObject({ phase: 'aim', parting: [1] });
    expect(waitingFor(g)).toEqual([1]);
    expect(shares(g, 0)).toEqual({});
    for (const by of NAMES[1].slice(0, 2)) {
      expect([mayFire(g, 1, by, 'scorched'), mayFire(g, 1, by, 'shot')], by).toEqual([true, false]);
      const after = fire(g, 1, by, top);
      expect(after.phase, 'one shot is all of it').toBe('fly');
      expect(next(after)).toMatchObject({ phase: 'over', winners: [0, 1] });
    }
  });
  it('both sunk in the same round is a draw right away', () => {
    let g = battle(2, 2, { scorched: true }, { 0: [0], 1: [0] });
    g = fire(fire(g, 0, 'Mom', { cell: 0 }), 1, 'Leo', { cell: 0 });
    expect(next(splash(splash(g, 0), 1))).toMatchObject({ phase: 'over', winners: [0, 1] });
  });
  it('goes off somewhere when the time runs out, along with everybody else’s shots', () => {
    for (let k = 0; k < 10; k++) {
      const g = reduce(fire(earned(), 0, 'Mom', { cell: 5 }), { type: 'auto' });
      expect(g.phase).toBe('fly');
      expect(g.volley.shots.map((s) => [s.from, s.kind])).toEqual([[0, 'shot'], [0, 'shot'], [0, 'shot'], [1, 'shot'], [1, 'shot'], [1, 'scorched']]);
      const cells = g.volley.shots.filter((s) => s.from === 0).map((s) => s.cell);
      expect(new Set(cells).size, 'never twice at the same square').toBe(3);
    }
  });
  it('the host can fire for one of them, and leaves it to the others for as long as they have a shot', () => {
    const auto = (g, by) => reduce(g, { type: 'auto', side: 1, by, shots: 1 });
    const a = auto(earned(), 'Leo');
    expect(ordersOf(a, 1)).toMatchObject([{ by: 'Leo', kind: 'shot' }]);
    expect(ordersOf(a, 0)).toEqual([]);
    expect(ordersOf(auto(auto(a, 'Zoe'), 'Sam'), 1)).toMatchObject([{ by: 'Leo', kind: 'shot' }, { by: 'Zoe', kind: 'shot' }, { by: 'Sam', kind: 'scorched' }]);
    // Somebody has fired it already: then it's a normal shot.
    expect(ordersOf(auto(auto(fire(earned(), 1, 'Zoe', top), 'Leo'), 'Sam'), 1).map((o) => o.kind)).toEqual(['scorched', 'shot', 'shot']);
  });
});

describe('Battleship teams, all at once: whole battles', () => {
  afterEach(() => vi.restoreAllMocks());
  it.each([['regular', 2, 2], ['regular', 3, 2], ['regular', 5, 1], ['kids', 2, 2], ['kids', 4, 3]])('%s, %i against %i: they end, and not in a few rounds', (level, a, b) => {
    vi.spyOn(Math, 'random').mockImplementation(dice(a * 10 + b));
    const rounds = [];
    for (let k = 0; k < 6; k++) {
      let g = startGame({ sides: sidesOf(a, b).map((s) => ({ ...s, bot: true })), settings: { ...settings, level, scorched: k % 2 > 0, powers: k % 3 > 0 } });
      g = reduce(g, { type: 'begin' });
      for (let i = 0; i < 6000 && g.phase !== 'over'; i++) {
        if (g.phase !== 'aim') g = reduce(reduce(g, { type: 'land' }), { type: 'next', now: 0 });
        else {
          const side = waitingFor(g)[0];
          const after = reduce(g, { type: 'order', side, ...botOrder(g, side), by: Object.keys(shares(g, side))[0] });
          expect(after, 'the computer picked something that isn’t allowed').not.toBe(g);
          g = after;
        }
      }
      expect(g.phase).toBe('over');
      rounds.push(g.round);
    }
    rounds.sort((x, y) => x - y);
    expect(rounds[2], `rounds: ${rounds}`).toBeGreaterThan(level === 'kids' ? 9 : 15);
    expect(rounds[3], `rounds: ${rounds}`).toBeLessThan(level === 'kids' ? 30 : 55);
  });
  it('a team without anybody is played by the computer, with as many shots', () => {
    const g = startGame({ sides: [sidesOf(3, 0)[0], { name: 'Red Fleet', members: [], bot: true }], settings });
    const on = { ...g, phase: 'aim', round: 1 };
    let s = splash(on, 0);
    expect(waitingFor(s)).toEqual([1]);
    for (let k = 0; k < 3; k++) s = reduce(s, { type: 'order', side: 1, ...botOrder(s, 1) });
    expect(s.phase).toBe('fly');
  });
});

describe('Battleship teams, all at once: what everybody gets to see', () => {
  const landed = (g) => reduce(g, { type: 'land' });

  it('one team’s shots land, and then the other’s', () => {
    let g = fire(battle(3, 3), 0, 'Mom', { cell: 0, kind: 'torpedo', dir: 'row' });
    g = landed(splash(splash(g, 0), 1));
    const at = g.volley.shots.map((_, k) => leadMs(g.volley, k));
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(g.volley.shots.map((s) => s.from)).toEqual([0, 0, 0, 1, 1, 1]);
    expect(at[3] - at[2]).toBeGreaterThan(at[1] - at[0]);
    expect(showMs(g.volley)).toBeGreaterThan(at[5] + 1000);
  });
  it('a ship is sunk once, also when two of them hit its last square', () => {
    // The patrol boat is the last ship. One square of it is left.
    const g0 = battle(2, 2);
    const y = g0.fleet.length - 1;
    const g = battle(2, 2, {}, { 1: [0, 1, 2, y * g0.n] });
    const v = landed(splash(fire(fire(g, 0, 'Mom', { cell: y * g.n }), 0, 'Dad', { cell: y * g.n, kind: 'bomb' }), 1)).volley;
    expect(v.shots.filter((s) => s.from === 0).map((s) => s.sunk.length)).toEqual([1, 0]);
  });
  it('the news: hits by name, and everybody who missed on one line', () => {
    let g = battle(3, 3);
    g = fire(fire(g, 0, 'Mom', { cell: 2 }), 0, 'Dad', { cell: g.n + 1 });
    const view = publicView(landed(splash(splash(g, 0), 1)));
    const [ours, theirs] = [0, 1].map((from) => view.volley.shots.filter((s) => s.from === from));
    const text = (...a) => teamNews(view, ...a).map((d) => d.text);
    expect(text(ours)).toEqual(['🔥 Hits: Mom C1, Dad B2', '💦 Ana missed']);
    expect(text(theirs)).toEqual(['💦 Leo, Zoe & Sam missed'.replace(/Leo, Zoe & Sam/, theirs.map((s) => s.by).join(', ').replace(/, (\w+)$/, ' & $1'))]);
    // On Dad's phone, and on the other team's.
    expect(text(ours, 0, 'Dad')).toEqual(['🔥 Hits: You B2, Mom C1', '💦 Ana missed']);
    expect(text(theirs, 1, theirs[2].by)[0]).toMatch(/^💦 You, .* missed$/);
    expect(text(ours, 1, 'Leo')).toEqual(['🔥 You were hit: Mom C1, Dad B2', '💦 Ana missed']);
  });
  it('the ship icons don’t give away what goes down before it has', () => {
    const start = battle(2, 2);
    const last = start.n * (start.fleet.length - 1); // where the patrol boat is
    // Blue's shots land first. Then Red sinks Blue's last ship.
    let g = battle(2, 2, {}, { 0: [last] });
    g = splash(fire(splash(g, 0), 1, 'Leo', { cell: last }), 1);
    const view = publicView(landed(g));
    const at = view.volley.shots.findIndex((s) => s.sunk.length);
    expect(at).toBe(2);
    const blue = (k) => sidesSoFar(view, k)[0];
    expect([blue(0).ships.at(-1).sunk, blue(at).ships.at(-1).sunk, blue(at + 1).ships.at(-1).sunk]).toEqual([false, false, true]);
    expect(blue(at).ships.slice(0, -1).every((x) => x.sunk), 'the ones that were gone already').toBe(true);
    expect([blue(0).out, blue(4).out]).toEqual([null, 6]);
  });
  it('nobody finds out where the other team is aiming', () => {
    const g = fire(battle(2, 2), 0, 'Mom', { cell: 123 });
    const view = publicView(g);
    expect(view.sides[0]).toMatchObject({ locked: 1, left: { Dad: 1 } });
    expect(JSON.stringify(view)).not.toContain('123');
    expect(JSON.stringify(secretFor(g, 1))).not.toContain('123');
    expect(secretFor(g, 0).orders).toMatchObject([{ by: 'Mom', cell: 123 }]);
  });
  it('How to play says it the way it is', () => {
    const says = (g) => howTo(publicView(g)).steps.map((s) => s.text).join(' ');
    const now = says(battle(3, 2, { scorched: true }));
    expect(now).toContain('Everybody on both teams aims at the same time');
    expect(now).toContain('Both teams get 3 shots a round');
    expect(now).toContain('Your team shares 3 📡, 2 💣, 2 🐟');
    expect(now).toContain('Anybody on your team can fire it: whoever presses FIRE first.');
    expect(now).not.toMatch(/take turns|other side’s turn/);
    expect(says(battle(3, 3))).not.toContain('fire twice');
    expect(says(battle(3, 2, { turns: 'one', scorched: true }))).toMatch(/Teammates take turns firing.*whoever presses FIRE first/);
  });
});

// ---------------------------------------------------------------- on the screens

const SAVE = 'battleship-save-v1';
const SETTINGS = 'battleship-settings-v1';
const saved = () => JSON.parse(localStorage.getItem(SAVE));
// A canvas that can be painted on (the flat board), so a tap on a phone lands somewhere.
const paper = (canvas) => {
  const own = { canvas, createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), measureText: () => ({ width: 10 }), createPattern: () => ({}) };
  own.createRadialGradient = own.createLinearGradient = own.createConicGradient = () => ({ addColorStop() {} });
  return new Proxy(own, { get: (t, k) => t[k] ?? (() => {}) });
};
const words = (screen) => {
  screen.text = () => screen.box.textContent.replace(/\s+/g, ' ');
  screen.see = (t) => until(`"${t}"`, () => screen.text().includes(t));
  return screen;
};
async function tvWith(g) {
  if (g) localStorage.setItem(SAVE, JSON.stringify(g));
  else localStorage.removeItem(SAVE);
  await phonesOn();
  return words(show(<BattleshipApp />));
}
async function join(name, side) {
  const p = words(await phone(name, { late: true }));
  await p.tap(side);
  if (!p.box.querySelector('.bs-play')) p.box.querySelector('form')?.requestSubmit();
  await until(`${name} to be in the battle`, () => p.box.querySelector('.bs-play'));
  return p;
}
const label = (cell) => `${'ABCDEFGHIJKLMNOP'[cell % saved().n]}${Math.floor(cell / saved().n) + 1}`;
async function aimAt(p, cell) {
  const { n } = saved();
  await until(`the aim on ${label(cell)}`, () => {
    if ([...p.box.querySelectorAll('.bs-fire')].some((b) => b.textContent.endsWith(` ${label(cell)}`))) return true;
    const canvas = p.box.querySelector('.bs-canvas');
    if (!canvas?.stage) return false;
    canvas.stage.pick = () => ({ cell, x: cell % n, y: Math.floor(cell / n) });
    canvas.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, buttons: 1 }));
    canvas.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, button: 0 }));
    return false;
  });
}
async function fireAt(p, cell) {
  await aimAt(p, cell);
  await p.tap('FIRE');
}

describe('Battleship teams, all at once: on the screens', () => {
  const before = HTMLCanvasElement.prototype.getContext;
  const seconds = { ...config.showSeconds };
  const { flySeconds, scorchedSeconds, salvoGapMs, salvoTurnMs } = config;
  beforeEach(() => {
    HTMLCanvasElement.prototype.getContext = function (kind) {
      return kind === '2d' ? (this.paper ??= paper(this)) : null;
    };
    const box = { left: 0, top: 0, width: 400, height: 700, right: 400, bottom: 700 };
    Object.defineProperties(HTMLCanvasElement.prototype, { clientWidth: { configurable: true, value: box.width }, clientHeight: { configurable: true, value: box.height }, getBoundingClientRect: { configurable: true, value: () => box } });
    Object.assign(config.showSeconds, { miss: 0.3, hit: 0.3, sunk: 0.3, radar: 0.3 });
    Object.assign(config, { flySeconds: 0.05, scorchedSeconds: 0.05, salvoGapMs: 10, salvoTurnMs: 20 });
  });
  afterEach(async () => {
    await closeAll();
    Object.assign(config.showSeconds, seconds);
    Object.assign(config, { flySeconds, scorchedSeconds, salvoGapMs, salvoTurnMs });
    HTMLCanvasElement.prototype.getContext = before;
    ['clientWidth', 'clientHeight', 'getBoundingClientRect'].forEach((k) => delete HTMLCanvasElement.prototype[k]);
    localStorage.removeItem(SETTINGS);
  });

  it('a round of two against one: everybody fires, and the one alone fires twice', async () => {
    const tv = await tvWith(battle(2, 1));
    const mom = await join('Mom', 'Blue Fleet');
    const dad = await join('Dad', 'Blue Fleet');
    const leo = await join('Leo', 'Red Fleet');
    await leo.see('You’ve got 2 shots');
    await mom.see('Take aim!');
    await dad.see('Take aim!');
    await tv.see('Everybody, take aim!');
    for (const name of ['Mom', 'Dad', 'Leo']) await tv.see(name);

    await fireAt(mom, 2);
    await mom.see('Locked on!');
    await mom.see('Waiting for');
    await dad.see('Mom C1');
    // Dad can't take the same square, and his phone says why.
    await aimAt(dad, 2);
    await dad.see('A teammate is firing there already.');
    expect([...dad.box.querySelectorAll('.bs-fire')].every((b) => b.disabled)).toBe(true);
    expect(tv.text(), 'the TV says nothing about where').not.toContain('C1');
    expect(tv.box.querySelectorAll('.bs-pips i.on').length).toBe(1);
    await fireAt(dad, 100);
    await fireAt(leo, 101);
    await until('Leo’s first shot to be in', () => saved().orders[1]?.length === 1);
    await fireAt(leo, 102);
    await tv.see('Mom hit C1');
    await tv.see('Dad missed');
    await tv.see('Leo (2) missed');
    await mom.see('You hit C1');
    await leo.see('Mom hit you at C1');
    await until('the next round', () => saved().round === 7 && saved().phase === 'aim');
    await mom.see('Take aim!');
  });

  it('the arrows move the aim by one square on a big ocean', async () => {
    await tvWith(battle(2, 2));
    const mom = await join('Mom', 'Blue Fleet');
    await mom.see('Take aim!');
    await aimAt(mom, 100);
    await mom.tap('▶');
    await mom.tap('▼');
    await mom.see(`FIRE ${label(100 + 1 + saved().n)}`);
  });

  it('a phone that goes dark: a teammate gets the shot', async () => {
    await tvWith(battle(2, 2));
    const mom = await join('Mom', 'Blue Fleet');
    const dad = await join('Dad', 'Blue Fleet');
    await fireAt(mom, 100);
    await mom.see('Locked on!');
    dad.sleep();
    await mom.see('Take aim!');
    await fireAt(mom, 101);
    await until('both shots to be in', () => saved().orders[0]?.length === 2);
    expect(saved().orders[0].map((o) => o.by)).toEqual(['Mom', 'Mom']);
  });

  it('the host fires for one person, and the others keep aiming', async () => {
    await tvWith(battle(2, 2));
    const mom = await join('Mom', 'Blue Fleet');
    await join('Dad', 'Blue Fleet');
    const host = words(await hostPhone(BattleshipRemote));
    await host.see('Fire for Dad');
    await host.tap('Fire for Dad');
    await until('Dad’s shot to be in', () => saved().orders[0]?.length === 1);
    expect(saved().orders[0][0].by).toBe('Dad');
    expect(host.text()).not.toContain('Fire for Dad');
    await host.see('Fire for Mom');
    await mom.see('Take aim!');
  });

  it('Scorched Earth: both of them can aim it, and when one has fired it, the other one fires as usual', async () => {
    await tvWith(has(battle(1, 2, { scorched: true }, { 0: [0, 1, 2], 1: [0] }), 1));
    const leo = await join('Leo', 'Red Fleet');
    const zoe = await join('Zoe', 'Red Fleet');
    const mom = await join('Mom', 'Blue Fleet');
    const missile = (p) => p.box.querySelector('.bs-powers button');
    for (const p of [leo, zoe]) {
      await p.see('You’ve got Scorched Earth!');
      await p.see('Whoever presses FIRE first fires it.');
      expect(missile(p).disabled, 'the missile is locked').toBe(true);
    }
    expect(mom.text()).not.toMatch(/Scorched Earth|🔒/);
    await aimAt(leo, 150);
    await fireAt(zoe, 140);
    await leo.see('Zoe fired Scorched Earth!');
    await zoe.see('Locked on!');
    // The square Leo picked was for Scorched Earth. He's not one tap away from a missile there.
    expect(missile(leo).disabled).toBe(false);
    expect(leo.box.querySelector('.bs-fire').textContent.trim()).toBe('FIRE');
    expect(leo.box.querySelector('.bs-fire').disabled).toBe(true);
    await fireAt(leo, 100);
    await until('both shots to be in', () => saved().orders[1]?.length === 2);
    expect(saved().orders[1]).toMatchObject([{ by: 'Zoe', kind: 'scorched', cell: 140 }, { by: 'Leo', kind: 'shot', cell: 100 }]);
    await fireAt(mom, 100);
    await until('Mom’s first shot to be in', () => saved().orders[0]?.length === 1);
    await fireAt(mom, 101);
    await until('the next round', () => saved().round === 7 && saved().phase === 'aim');
    expect(saved().sides[1].powers.scorched).toBe(0);
  });

  it('somebody who comes later fires too', async () => {
    await tvWith(battle(2, 2));
    await join('Mom', 'Blue Fleet');
    const uncle = await join('Uncle', 'Red Fleet');
    await uncle.see('Take aim!');
    expect(saved()).toMatchObject({ salvo: 3 });
    expect(saved().sides[1].members).toEqual(['Leo', 'Zoe', 'Uncle']);
  });

  it('setup starts teams out all at once, also when this TV remembers the old way', async () => {
    const firing = (tv) => [...tv.box.querySelectorAll('.bs-option')].find((o) => o.textContent.startsWith('Firing')).querySelector('select');
    localStorage.setItem(SETTINGS, JSON.stringify({ who: 'teams', level: 'regular', turnsFor: { duel: 'all', teams: 'one', ffa: 'all' } }));
    let tv = await tvWith(null);
    await until('setup', () => tv.box.querySelector('.bs-setup'));
    expect(firing(tv).value).toBe('all');
    await tv.see('everybody fires');
    await tv.see('lots of ships');
    // Taking turns is still there, and then it's remembered.
    await tv.type('.bs-option:nth-child(2) select', 'one');
    expect(firing(tv).value).toBe('one');
    await tv.see('5 ships');
    await closeAll();
    tv = await tvWith(null);
    await until('setup', () => tv.box.querySelector('.bs-setup'));
    expect(firing(tv).value).toBe('one');
    await tv.tap('One on one');
    expect(firing(tv).value, 'one on one is as it was').toBe('all');
  });

  // Nothing has a size in here. Eight ships were wider than half a phone, so they ran into the other team's tab.
  it('a team’s ships shrink to stay inside their own tab', () => {
    const css = readFileSync('games/battleship/battleship.css', 'utf8');
    expect(css).toMatch(/\.bs-tabs \.bs-fleet \{[^}]*max-width: 100%/);
    expect(css).toMatch(/\.bs-tabs \.bs-ship \{ flex: 0 1 auto; min-width: 0; \}/);
  });

  it('to look at it without phones: &demo=teams', async () => {
    const tv = await openPage('/?game=battleship&demo=teams');
    await until('the battle', () => tv.textContent.includes('Everybody, take aim!') && tv.querySelectorAll('.bs-pips i').length === 6);
    const mine = await openPage('/?game=battleship&demo=teams&play=phone');
    await until('my own shot', () => /Take aim!|You’ve got/.test(mine.textContent));
  });
});
