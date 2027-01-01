// Battleship's last two (2026-12-27): the one who's sunk still fires its Scorched Earth, and only then somebody has won. It
// can end in a draw. Here on the screens: the TV, the phones, the host's phone, and solo on a phone. The rules are checked
// in battleship.test.js. Also here: whoever has it can't fire anything else first.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BattleshipApp from '../games/battleship/BattleshipApp.jsx';
import BattleshipRemote from '../games/battleship/Remote.jsx';
import config from '../games/battleship/config.json';
import { reduce, shipCells, startGame } from '../games/battleship/game.js';
import { closeAll, hostPhone, key, openPage, phone, phonesOn, show, until } from './play.jsx';

const SAVE = 'battleship-save-v1';
const saved = () => JSON.parse(localStorage.getItem(SAVE));

// A canvas that can be painted on (the flat board), so a tap on a phone lands somewhere.
const paper = (canvas) => {
  const own = { canvas, createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), measureText: () => ({ width: 10 }), createPattern: () => ({}) };
  own.createRadialGradient = own.createLinearGradient = own.createConicGradient = () => ({ addColorStop() {} });
  return new Proxy(own, { get: (t, k) => t[k] ?? (() => {}) });
};
const before = HTMLCanvasElement.prototype.getContext;
const seconds = { ...config.showSeconds, fly: config.flySeconds, scorched: config.scorchedSeconds, parting: config.partingSeconds };
beforeEach(() => {
  HTMLCanvasElement.prototype.getContext = function (kind) {
    return kind === '2d' ? (this.paper ??= paper(this)) : null;
  };
  const box = { left: 0, top: 0, width: 400, height: 700, right: 400, bottom: 700 };
  Object.defineProperties(HTMLCanvasElement.prototype, { clientWidth: { configurable: true, value: box.width }, clientHeight: { configurable: true, value: box.height }, getBoundingClientRect: { configurable: true, value: () => box } });
  // Nobody has to watch the missiles fly.
  Object.assign(config.showSeconds, { miss: 0.05, hit: 0.05, sunk: 0.05, radar: 0.05 });
  Object.assign(config, { flySeconds: 0.05, scorchedSeconds: 0.05 });
});
afterEach(async () => {
  await closeAll();
  const { fly, scorched, parting, ...showSeconds } = seconds;
  Object.assign(config.showSeconds, showSeconds);
  Object.assign(config, { flySeconds: fly, scorchedSeconds: scorched, partingSeconds: parting });
  HTMLCanvasElement.prototype.getContext = before;
  ['clientWidth', 'clientHeight', 'getBoundingClientRect'].forEach((k) => delete HTMLCanvasElement.prototype[k]);
  vi.restoreAllMocks();
});

// Every ship lies in rows 1, 3, 5…, and all of them are gone but these squares. has: whose Scorched Earth is still to come.
function endgame(sides, left, s = {}, has = [1]) {
  const g = startGame({ sides, settings: { who: 'duel', level: 'regular', powers: true, scorched: true, turns: 'one', time: 0, skill: 'normal', seaChoice: 0, ...s } });
  return {
    ...g,
    phase: 'aim',
    round: 20,
    turn: 0,
    sides: g.sides.map((side, i) => {
      const ships = g.fleet.map((type, k) => ({ type, x: 0, y: k * 2, v: false }));
      const hits = ships.flatMap((x) => shipCells(x, g.n)).filter((c) => !left[i].includes(c));
      return { ...side, ships, ready: true, shots: [...side.shots].map((x, c) => (hits.includes(c) ? 'h' : x)).join(''), ...(has.includes(i) ? { scorched: true, powers: { ...side.powers, scorched: 1 } } : {}) };
    }),
  };
}
// Side 0 sinks side 1.
const goesDown = (g) => reduce(g, { type: 'order', side: 0, to: 1, cell: 0 });

// Every screen's words as they're on the screen: "Dad" and ": one last shot!" are one line there.
const words = (screen) => {
  screen.text = () => screen.box.textContent.replace(/\s+/g, ' ');
  screen.see = (t) => until(`"${t}"`, () => screen.text().includes(t));
  return screen;
};
async function tvWith(g) {
  localStorage.setItem(SAVE, JSON.stringify(g));
  await phonesOn();
  return words(show(<BattleshipApp />));
}
async function join(name, side) {
  const p = words(await phone(name, { late: true }));
  await p.tap(side ?? name);
  if (!p.box.querySelector('.bs-play')) p.box.querySelector('form')?.requestSubmit();
  await until(`${name} to be in the battle`, () => p.box.querySelector('.bs-play'));
  return p;
}
// A finger on this square of the ocean that's on the phone, and then the button. (no-3d.test.jsx checks that a tap lands on
// the square that's under it. Here it always does, also when this computer is busy and the view is still moving.)
async function aimAt(p, cell) {
  const { n } = saved();
  const at = { cell, x: cell % n, y: Math.floor(cell / n) };
  await until(`the button to say ${'ABCDEFGHIJKLM'[at.x]}${at.y + 1}`, () => {
    if ([...p.box.querySelectorAll('.bs-fire')].some((b) => !b.disabled && b.textContent.endsWith(` ${'ABCDEFGHIJKLM'[at.x]}${at.y + 1}`))) return true;
    const canvas = p.box.querySelector('.bs-canvas');
    if (!canvas?.stage) return false;
    canvas.stage.pick = () => at;
    canvas.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, buttons: 1 }));
    return false;
  });
  // The finger goes up again, and the rest of the team sees where.
  p.box.querySelector('.bs-canvas').dispatchEvent(new MouseEvent('pointerup', { bubbles: true, button: 0 }));
}
async function fireAt(p, cell, button = 'FIRE') {
  await aimAt(p, cell);
  await p.tap(button);
}

describe('Battleship on the TV: the last two', () => {
  const two = [{ name: 'Mom' }, { name: 'Dad' }];

  it('the one who’s sunk fires from their phone, it’s a draw, and every screen says so', async () => {
    const tv = await tvWith(endgame(two, [[0, 1], [0]]));
    const mom = await join('Mom');
    const dad = await join('Dad');
    const host = words(await hostPhone(BattleshipRemote));
    const clocks = [];
    new MutationObserver(() => tv.box.querySelectorAll('.bs-clock').forEach((c) => clocks.push(Number(c.textContent)))).observe(tv.box, { subtree: true, childList: true, characterData: true });
    await fireAt(mom, 0);

    await tv.see('Dad: one last shot!');
    await tv.see('Sink Mom too, and it’s a draw!');
    // The first clock of this battle. It used to start out with the minutes since the page was opened.
    expect(clocks.length).toBeGreaterThan(0);
    expect(Math.max(...clocks)).toBeLessThanOrEqual(config.partingSeconds);
    expect(tv.box.querySelector('.bs-clock').textContent).toMatch(/^(4[0-5]|3\d)$/);
    await dad.see('One last shot!');
    await dad.see('Sink Mom too, and it’s a draw!');
    expect(dad.text()).not.toContain('Your fleet is gone');
    await mom.see('Dad: one last shot!');
    await mom.see('If it sinks the rest of your fleet, it’s a draw.');
    expect(mom.box.querySelector('.bs-play').dataset.shown, 'Mom looks at the ocean that’s in danger').toBe('0');
    await host.see('Dad: one last shot!');
    await host.see('fires Scorched Earth');
    for (const p of [tv, mom, dad, host]) expect(p.text()).not.toMatch(/won|rules the sea|rule the sea|🏆/);

    await dad.tap('Column'); // rows, please
    await fireAt(dad, 0);
    await tv.see('It’s a draw: Mom & Dad');
    await mom.see('It’s a draw!');
    await dad.see('It’s a draw!');
    await host.see('It’s a draw: Mom & Dad');
    for (const p of [tv, mom, dad, host]) expect(p.text()).not.toMatch(/won\b|rules the sea|rule the sea/);
    expect([...tv.box.querySelectorAll('.bs-plate')].map((x) => x.textContent.includes('🏆'))).toEqual([true, true]);
    await tv.see('Wins tonight: Mom 1 · Dad 1');

    await host.tap('Play again');
    await tv.see('Hide your ships!');
    expect(saved()).toMatchObject({ winners: null, parting: [], series: { Mom: 1, Dad: 1 } });
  });

  it('a miss, and the one still afloat has won', async () => {
    const tv = await tvWith(goesDown(endgame(two, [[0, 1], [0]])));
    const mom = await join('Mom');
    const dad = await join('Dad');
    const host = words(await hostPhone(BattleshipRemote));
    await dad.see('One last shot!');
    await fireAt(dad, 99);
    await tv.see('Mom rules the sea!');
    await mom.see('You rule the sea!');
    await dad.see('Mom won');
    await host.see('Mom rules the sea!');
    expect(tv.text() + mom.text() + dad.text() + host.text()).not.toContain('draw');
  });

  it('goes off by itself when their phone is gone', async () => {
    config.partingSeconds = 1;
    await tvWith(goesDown(endgame(two, [[0, 1], [0]])));
    await until('the battle to end', () => saved().phase === 'over');
    expect(saved().sides[1].powers.scorched).toBe(0);
  });

  it('the host can fire it for them, with F or on the host’s phone', async () => {
    const tv = await tvWith(goesDown(endgame(two, [[0, 1], [0]])));
    await tv.see('Dad: one last shot!');
    await key('f');
    await until('the battle to end', () => saved().phase === 'over');
    expect(saved().sides[1].powers.scorched).toBe(0);
    await closeAll();

    await tvWith(goesDown(endgame(two, [[0, 1], [0]])));
    const host = words(await hostPhone(BattleshipRemote));
    await host.tap('Fire for them');
    await until('the battle to end', () => saved().phase === 'over');
    expect(saved().sides[1].powers.scorched).toBe(0);
  });

  it('a computer captain fires its own', async () => {
    const tv = await tvWith(endgame([{ name: 'Mom' }, { name: '🤖 Admiral Byte', bot: true }], [[0, 1], [0]]));
    const mom = await join('Mom');
    await fireAt(mom, 0);
    await mom.see('🤖 Admiral Byte: one last shot!');
    await tv.see('It’s a draw: Mom & 🤖 Admiral Byte');
    await mom.see('It’s a draw!');
  });

  it('three can share it, and somebody who was out before says who', async () => {
    const g = endgame([{ name: 'Mom' }, { name: 'Dad' }, { name: 'Ana' }, { name: 'Leo' }], [[0, 1], [0], [0], []], { who: 'ffa', turns: 'all' }, []);
    g.sides[3].out = 12;
    // Mom sinks Dad, and Dad sinks Ana.
    const fly = [[0, 1, 0], [1, 2, 0], [2, 0, 99]].reduce((s, [side, to, cell]) => reduce(s, { type: 'order', side, to, cell }), g);
    const tv = await tvWith(fly);
    const dad = await join('Dad');
    const leo = await join('Leo');
    const host = words(await hostPhone(BattleshipRemote));
    await tv.see('Dad and Ana: one last shot!');
    await host.see('Dad & Ana: one last shot!');
    await dad.tap('Column');
    await fireAt(dad, 0);
    await dad.see('Locked on!');
    await dad.see('Waiting for Ana');
    const ana = await join('Ana');
    await ana.tap('Column');
    await fireAt(ana, 0);
    await tv.see('It’s a draw: Mom, Dad & Ana');
    await leo.see('It’s a draw: Mom, Dad & Ana');
    await ana.see('It’s a draw!');
  });
});

describe('Battleship in teams that take turns', () => {
  it('the last shot: whoever presses FIRE first fires it, and they see where the others are aiming', async () => {
    const teams = [{ name: 'Blue Fleet', members: ['Mom'] }, { name: 'Red Fleet', members: ['Dad', 'Ana'] }];
    const tv = await tvWith(goesDown(endgame(teams, [[0, 1], [0]], { who: 'teams' })));
    const dad = await join('Dad', 'Red Fleet');
    const ana = await join('Ana', 'Red Fleet');
    await tv.see('Red Fleet: one last shot!');
    for (const p of [dad, ana]) {
      await p.see('One last shot!');
      await p.see('Whoever presses FIRE first fires it.');
    }
    await aimAt(dad, 1);
    await ana.see('Your team says: Dad B1');
    // It would have been Dad's turn. His phone can be asleep, and it's Ana's shot just as much.
    await ana.tap('Column');
    await fireAt(ana, 1);
    await tv.see('It’s a draw: Blue Fleet & Red Fleet');
    await dad.see('It’s a draw!');
    await ana.see('It’s a draw!');
  });

  it('a normal shot is for one of them. The others can point at a square, and hear that it was seen', async () => {
    const teams = [{ name: 'Red Fleet', members: ['Dad', 'Ana'] }, { name: 'Blue Fleet', members: ['Mom'] }];
    await tvWith(endgame(teams, [[0, 1], [0, 1, 2, 3]], { who: 'teams' }, []));
    const dad = await join('Dad', 'Red Fleet');
    const ana = await join('Ana', 'Red Fleet');
    await dad.see('Your turn!');
    await ana.see('Dad is aiming.');
    await fireAt(ana, 1, 'Point at');
    await dad.see('Your team says: Ana B1');
    await ana.see('✅ Dad sees B1');
    await fireAt(ana, 2, 'Point at');
    await dad.see('Your team says: Ana C1');
    await ana.see('✅ Dad sees C1');
    await fireAt(dad, 2);
    await until('the other team’s turn', () => saved().turn === 1 && saved().phase === 'aim');
    expect(saved().sides[1].shots[2]).toBe('h');
  });
});

describe('Battleship: whoever has Scorched Earth can’t fire anything else', () => {
  const locked = (p) => [...p.box.querySelectorAll('.bs-powers button')].filter((b) => b.disabled).map((b) => b.textContent);

  it('on their phone, and the host sees who has it', async () => {
    // Mom has two squares left, and Dad hits one of them.
    const tv = await tvWith({ ...endgame([{ name: 'Mom' }, { name: 'Dad' }], [[0, 1], [0, 1, 2]], {}, []), turn: 1 });
    const mom = await join('Mom');
    const dad = await join('Dad');
    const host = words(await hostPhone(BattleshipRemote));
    await dad.see('Your turn!');
    expect(locked(dad)).toEqual([]);
    await fireAt(dad, 1);
    await mom.see('You’ve got Scorched Earth!');
    await mom.see('It has to be your next shot.');
    await mom.see('You pick where.');
    expect(locked(mom)).toEqual(['🔒Missile', '🔒Radar ×2', '🔒Big bomb', '🔒Torpedo']);
    expect(mom.box.querySelector('.bs-powers .on').textContent).toBe('☄️Scorched Earth');
    await host.see('fires Scorched Earth (☄️) somewhere at random');
    await fireAt(mom, 99);
    // Dad's turn: nothing is locked. Then Mom's again, and she's back to normal.
    await dad.see('Your turn!');
    expect(locked(dad)).toEqual([]);
    await fireAt(dad, 55);
    await mom.see('Your turn!');
    expect(locked(mom)).toEqual([]);
    expect(mom.text()).not.toContain('Scorched Earth');
    expect(tv.text()).not.toContain('last shot');
  });

  it('in a team everybody has it, also when it isn’t their turn', async () => {
    const teams = [{ name: 'Red Fleet', members: ['Dad', 'Ana'] }, { name: 'Blue Fleet', members: ['Mom'] }];
    await tvWith(endgame(teams, [[0], [0, 1]], { who: 'teams' }, [0]));
    const dad = await join('Dad', 'Red Fleet');
    const ana = await join('Ana', 'Red Fleet');
    for (const p of [dad, ana]) {
      await p.see('You’ve got Scorched Earth!');
      await p.see('Whoever presses FIRE first fires it.');
      expect(locked(p)).toEqual(['🔒Missile', '🔒Radar ×3', '🔒Big bomb ×2', '🔒Torpedo ×2']);
    }
    await fireAt(ana, 99);
    await until('the other team’s turn', () => saved().turn === 1 && saved().phase === 'aim');
    expect(saved().sides[0].powers.scorched).toBe(0);
  });

  it('solo on a phone', async () => {
    const root = await openPage('/?game=battleship&play=phone&demo=scorched');
    await until('the lock', () => root.textContent.includes('You’ve got Scorched Earth!') && root.textContent.includes('🔒Missile'));
  });
});

describe('Battleship solo on a phone: the last shot', () => {
  it('waits for you without a clock, and How to play says how it works', async () => {
    const root = await openPage('/?game=battleship&play=phone&demo=last');
    const has = (t) => until(t, () => root.textContent.includes(t), 12000);
    await has('One last shot!');
    await has('Sink 🤖 Admiral Byte too, and it’s a draw!');
    expect(root.querySelector('.bs-clock')).toBe(null);
    [...root.querySelectorAll('button')].find((b) => /❓/.test(b.textContent)).click();
    await has('If that sinks the last fleet too, it’s a draw!');
  });
});

// Found on the way: a page that was opened, or a phone that came back, just as a shot landed crashed on its first picture,
// and never drew the ship that had gone down.
describe('Battleship: a page that’s opened while a shot is landing', () => {
  it('shows what it did', async () => {
    config.showSeconds.sunk = 30;
    const g = reduce(goesDown(endgame([{ name: 'Mom' }, { name: 'Dad' }], [[0, 1], [0]])), { type: 'land' });
    const tv = await tvWith(g);
    const { stage } = await until('the board', () => tv.box.querySelector('.bs-canvas')?.stage && tv.box.querySelector('.bs-canvas'));
    await until('the first picture', () => stage.last);
    stage.time += 1000; // everything has landed
    stage.frame(0.05);
    expect([...stage.hidden], 'still waiting to be drawn').toEqual([]);
    expect(stage.ships['1-carrier'].sunk).toBe(true);
  });
});
