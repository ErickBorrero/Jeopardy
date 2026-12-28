// Kids' help on one phone (Erick's idea, 2026-12-27): everybody plays the regular game, and only the phone that has it on shows
// exactly where a radar found something, and lights up the squares to try next to a hit. The others don't even get to know.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import BattleshipApp from '../games/battleship/BattleshipApp.jsx';
import BattleshipRemote from '../games/battleship/Remote.jsx';
import config from '../games/battleship/config.json';
import { publicView, reduce, secretFor, shipCells, startGame } from '../games/battleship/game.js';
import { lines } from './fake-peer.js';
import { closeAll, hostPhone, openPage, phone, phonesOn, show, until, wait } from './play.jsx';

const base = { level: 'regular', powers: true, scorched: false, time: 0, size: 'auto', skill: 'normal', seaChoice: 0 };
const KINDS = {
  duel: { settings: { who: 'duel', turns: 'all' }, sides: [{ name: 'Mom' }, { name: 'Dad' }] },
  ffa: { settings: { who: 'ffa', turns: 'all' }, sides: [{ name: 'Mom' }, { name: 'Dad' }, { name: 'Ana' }] },
  teams: { settings: { who: 'teams', turns: 'all' }, sides: [{ name: 'Blue Fleet', members: ['Mom', 'Dad'] }, { name: 'Red Fleet', members: ['Leo', 'Zoe'] }] },
  pairs: { settings: { who: 'pairs', turns: 'all' }, sides: [{ name: 'Mom & Dad', members: ['Mom', 'Dad'] }, { name: 'Leo & Zoe', members: ['Leo', 'Zoe'] }, { name: 'Ana & Ben', members: ['Ana', 'Ben'] }] },
  turns: { settings: { who: 'teams', turns: 'one' }, sides: [{ name: 'Blue Fleet', members: ['Mom', 'Dad'] }, { name: 'Red Fleet', members: ['Leo', 'Zoe'] }] },
};
// Every ship lies in its own row, on the left (rows 1, 2, 3…), and one square of the second side is hit: C1.
const HIT = 2;
const NEXT = (g) => [1, 3, g.n + 2]; // B1, D1 and C2
function battle(kind, s = {}) {
  const g = startGame({ sides: KINDS[kind].sides, settings: { ...base, ...KINDS[kind].settings, ...s } });
  const sides = g.sides.map((side, i) => ({ ...side, ready: true, ships: g.fleet.map((type, y) => ({ type, x: 0, y, v: false })), shots: i === 1 ? `..h${side.shots.slice(3)}` : side.shots }));
  return { ...g, sides, phase: 'aim', round: 5, turn: 0 };
}
const fire = (g, side, o) => {
  const next = reduce(g, { type: 'order', side, to: side ? 0 : 1, cell: g.n * g.n - 1, ...o });
  expect(next, `side ${side} fires`).not.toBe(g);
  return next;
};
// A radar in the corner of the second side's ocean: 3 by 3 squares, nearly all of them ships, and one is hit already.
const SCAN = (g) => ({ kind: 'radar', cell: g.n + 1 });
const FOUND = (g) => g.sides[1].ships.flatMap((s) => shipCells(s, g.n)).filter((c) => c !== HIT && c % g.n < 3 && c < 3 * g.n);
function scanned(kind, s) {
  let g = battle(kind, s);
  const first = KINDS[kind].sides.map((x) => x.members ?? [null]);
  if (kind === 'turns') g = fire(g, 0, { ...SCAN(g), by: 'Mom' });
  else {
    g = fire(g, 0, { ...SCAN(g), by: first[0][0] });
    first.forEach((all, i) => all.slice(i ? 0 : 1).forEach((by, k) => (g = fire(g, i, { by, cell: g.n * g.n - 1 - k }))));
  }
  return reduce(reduce(g, { type: 'land' }), { type: 'next', now: 0 });
}

describe('Battleship, kids’ help on one phone: who gets what', () => {
  it('without it, a phone only gets how many ship squares a radar found', () => {
    expect(FOUND(battle('duel'))).toHaveLength(8);
    for (const kind of Object.keys(KINDS)) {
      const g = scanned(kind);
      expect(secretFor(g, 0).scans).toEqual([{ to: 1, cell: g.n + 1, count: 8 }]);
      expect(secretFor(g, 0, true).scans, kind).toEqual([{ to: 1, cell: g.n + 1, count: 8, cells: FOUND(g) }]);
    }
  });
  it('the rest of what a phone gets is the same', () => {
    const g = scanned('teams');
    const { scans: a, ...without } = secretFor(g, 0);
    const { scans: b, ...helped } = secretFor(g, 0, true);
    expect(helped).toEqual(without);
    expect(secretFor(g, 1, true).scans, 'and nothing of the other side’s radar').toEqual([]);
  });
  it('what everybody may know doesn’t say where either', () => {
    let g = fire(battle('duel'), 0, SCAN(battle('duel')));
    g = fire(g, 1, {});
    for (const x of [g, reduce(g, { type: 'land' }), scanned('duel')]) expect(JSON.stringify(publicView(x))).not.toMatch(/scan|"count"/);
  });
  it('on the kids’ ocean everybody still gets it', () => {
    const g = scanned('duel', { level: 'kids' });
    expect(secretFor(g, 0).scans[0].cells).toEqual(FOUND(g));
  });
  it('a battle that was saved before there was a switch goes on', () => {
    const g = scanned('duel');
    g.sides[0].scans.forEach((s) => delete s.cells);
    expect(secretFor(g, 0, true).scans).toEqual([{ to: 1, cell: g.n + 1, count: 8 }]);
  });
});

// ---------------------------------------------------------------- on the screens

const SAVE = 'battleship-save-v1';
const HELP = 'battleship-kids-phone';
// A canvas that can be painted on (the flat board).
const paper = (canvas) => {
  const own = { canvas, createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), measureText: () => ({ width: 10 }), createPattern: () => ({}) };
  own.createRadialGradient = own.createLinearGradient = own.createConicGradient = () => ({ addColorStop() {} });
  return new Proxy(own, { get: (t, k) => t[k] ?? (() => {}) });
};
async function tvWith(g) {
  localStorage.setItem(SAVE, JSON.stringify(g));
  await phonesOn();
  return show(<BattleshipApp />);
}
// What a phone has drawn on the second side's ocean: every square of a radar, or the glowing ones. null: no board yet.
const tiles = (box, what = 'scanTiles') => {
  const stage = box.querySelector('.bs-canvas')?.stage;
  return stage?.n ? stage[what].list.map((t) => ({ ...t, cell: Array.from({ length: stage.n ** 2 }, (_, c) => c).find((c) => t.x === stage.spot(1, c).x && t.z === stage.spot(1, c).z) })) : null;
};
const cellsOf = (list) => list.map((t) => t.cell).sort((a, b) => a - b);
// The glowing squares, and the pink ones.
const drawn = (box) => ({ glow: cellsOf(tiles(box, 'glows')), pink: cellsOf(tiles(box).filter((t) => t.color === '#ff5fd0')) });
async function join(name, side = name) {
  localStorage.removeItem(HELP); // another phone
  const p = await phone(name, { late: true });
  await p.tap(side);
  if (!p.box.querySelector('.bs-play, .bs-phone')) p.box.querySelector('form')?.requestSubmit();
  await until(`${name} to be in the battle`, () => p.box.querySelector('.bs-play, .bs-phone'));
  p.name = name;
  if (p.box.querySelector('.bs-play')) await until(`${name}'s board`, () => tiles(p.box));
  return p;
}
const sees = (p, what, want) => until(`${p.name}: ${what} on ${want}`, () => JSON.stringify(drawn(p.box)[what]) === JSON.stringify([...want].sort((a, b) => a - b)));
const button = (p) => p.box.querySelector('.bs-help');
// Every picture of the game this phone was sent.
const sent = (p) => lines.flatMap((l) => l.log).filter((m) => m.type === 'state' && m.me === p.name);
const heard = (p) => sent(p).some((m) => m.kids || m.secret?.scans?.some((s) => s.cells));

describe('Battleship, kids’ help on one phone: on the screens', () => {
  const before = HTMLCanvasElement.prototype.getContext;
  const { flySeconds, showSeconds, salvoGapMs, salvoTurnMs } = config;
  beforeEach(() => {
    HTMLCanvasElement.prototype.getContext = function (kind) {
      return kind === '2d' ? (this.paper ??= paper(this)) : null;
    };
    Object.assign(config, { flySeconds: 0.05, showSeconds: { miss: 0.3, hit: 0.3, sunk: 0.3, radar: 0.6 }, salvoGapMs: 10, salvoTurnMs: 20 });
  });
  afterEach(async () => {
    await closeAll();
    Object.assign(config, { flySeconds, showSeconds, salvoGapMs, salvoTurnMs });
    HTMLCanvasElement.prototype.getContext = before;
  });

  for (const [kind, how] of Object.entries({ teams: 'all at once', turns: 'taking turns', pairs: 'teams of two' }))
    it(`in a team, only the phone that has it on gets it, for an earlier radar too (${how})`, async () => {
      const g = scanned(kind);
      const [ours, theirs] = g.sides.map((x) => x.name);
      const tv = await tvWith({ ...g, turn: 0 });
      const mom = await join('Mom', ours);
      const dad = await join('Dad', ours);
      const leo = await join('Leo', theirs);
      const host = await hostPhone(BattleshipRemote);
      const all = [mom, dad, leo];
      for (const p of all) expect(button(p).textContent).toContain('Kids help: off');
      for (const p of [mom, dad]) await until('the radar to be on their boards', () => tiles(p.box).length === 9);
      for (const p of all) expect(drawn(p.box)).toEqual({ glow: [], pink: [] });

      await mom.tap('.bs-help');
      await sees(mom, 'pink', FOUND(g));
      await sees(mom, 'glow', NEXT(g));
      expect(button(mom).getAttribute('aria-pressed')).toBe('true');
      expect(mom.box.querySelector('.bs-explain').textContent).toBe('Squares to try next to a hit light up, and the radar shows exactly what it found. Only on this phone.');
      await wait(100);
      for (const p of [dad, leo]) {
        expect(button(p).textContent).toContain('off');
        expect(drawn(p.box), p.name).toEqual({ glow: [], pink: [] });
        expect(heard(p), `${p.name}'s phone was sent it`).toBe(false);
      }
      for (const p of [tv, host]) expect(p.text(), 'the TV and the host’s phone say nothing').not.toMatch(/kids|🐙|only on this phone/i);

      // And off again.
      await mom.tap('.bs-help');
      await sees(mom, 'pink', []);
      await sees(mom, 'glow', []);
      expect(sent(mom).at(-1)).toMatchObject({ kids: false, secret: { scans: [{ count: 8 }] } });
      expect(sent(mom).at(-1).secret.scans[0].cells).toBe(undefined);
    });

  for (const kind of ['duel', 'ffa'])
    it(`everybody for themselves: the squares next to a hit glow on that phone only (${kind})`, async () => {
      const g = battle(kind);
      await tvWith(g);
      const mom = await join('Mom');
      await mom.see('Your turn!');
      await mom.tap('.bs-help');
      await sees(mom, 'glow', NEXT(g));
      if (kind === 'duel') return;
      // Ana aims at Dad too, and has to find them alone.
      const ana = await join('Ana');
      await ana.see('Your turn!');
      await ana.tap('Dad');
      await wait(100);
      expect(drawn(ana.box).glow).toEqual([]);
      expect(heard(ana)).toBe(false);
      expect(drawn(mom.box).glow).toEqual([...NEXT(g)].sort((a, b) => a - b));
    });

  it('a new radar: one phone says it’s the pink squares, and the teammate’s how many', async () => {
    const g = battle('teams');
    await tvWith({ ...g, orders: { 0: [{ to: 1, dir: 'col', by: 'Mom', ...SCAN(g) }, { to: 1, kind: 'shot', cell: 100, dir: 'col', by: 'Dad' }], 1: [{ to: 0, kind: 'shot', cell: 100, dir: 'col', by: 'Leo' }] } });
    const mom = await join('Mom', 'Blue Fleet');
    const dad = await join('Dad', 'Blue Fleet');
    await mom.tap('.bs-help');
    const zoe = await join('Zoe', 'Red Fleet');
    await until('Zoe’s turn', () => /Take aim/.test(zoe.text()));
    await zoe.tap('.bs-tabs button');
    const canvas = zoe.box.querySelector('.bs-canvas');
    await until('Zoe’s shot', () => {
      canvas.stage.pick = () => ({ cell: 101, x: 101 % g.n, y: Math.floor(101 / g.n) });
      canvas.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, buttons: 1 }));
      canvas.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, button: 0 }));
      return [...zoe.box.querySelectorAll('.bs-fire')].some((b) => !b.disabled);
    });
    await zoe.tap('FIRE');
    await mom.see('Ships are hiding in the pink squares!');
    expect(mom.text()).toContain('Only this phone shows where');
    // Dad's own shot was a missile, so his phone has no radar result. It's in what he was sent.
    await until('Dad to get the count', () => sent(dad).some((m) => m.secret?.scans?.length === 1));
    expect(sent(dad).at(-1).secret.scans[0]).toEqual({ to: 1, cell: g.n + 1, count: 8 });
    expect(heard(dad)).toBe(false);
  });

  it('can be on before the battle starts, and the phone remembers it', async () => {
    const g = scanned('duel');
    await tvWith({ ...g, phase: 'howto', round: 0 });
    const mom = await join('Mom');
    await mom.see('For a young captain');
    await mom.tap('.bs-help');
    await until('the TV to know', () => sent(mom).at(-1).kids);
    expect(localStorage.getItem(HELP)).toBe('1');
    // The phone went to sleep and comes back: a new connection, so the TV doesn't know yet.
    mom.sleep();
    await wait(50);
    const from = lines.length;
    await phone('Mom', { late: true }).then((p) => p.tap('Mom'));
    await until('the TV to know again', () => lines.slice(from).some((l) => l.log.some((m) => m.kids && m.secret?.scans[0].cells)));
  });

  it('isn’t there on the kids’ ocean, where everybody has it', async () => {
    const g = scanned('duel', { level: 'kids' });
    await tvWith(g);
    const mom = await join('Mom');
    await sees(mom, 'pink', FOUND(g));
    await sees(mom, 'glow', NEXT(g));
    expect(button(mom)).toBe(null);
    expect(sent(mom).at(-1).secret.scans[0].cells).toEqual(FOUND(g));
  });

  it('solo on a phone', async () => {
    localStorage.setItem('battleship-rules-seen', '1');
    const g = scanned('duel');
    localStorage.setItem(`${SAVE}-phone`, JSON.stringify({ ...g, settings: { ...g.settings, solo: true }, sides: g.sides.map((s, i) => (i ? { ...s, name: '🤖 Admiral Byte', bot: true } : { ...s, name: 'You' })) }));
    const box = await openPage('/?game=battleship&play=phone');
    const me = { box, name: 'You' };
    await until('the radar on the board', () => tiles(box)?.length === 9);
    expect(drawn(box)).toEqual({ glow: [], pink: [] });
    (await until('the switch', () => button(me))).click();
    await sees(me, 'pink', FOUND(g));
    await sees(me, 'glow', NEXT(g));
    expect(box.textContent).not.toContain('Only on this phone');
  });
});
