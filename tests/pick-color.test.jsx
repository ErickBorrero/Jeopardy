// Everybody picks the color of their game piece on their phone, with an arrow to the left and one to the right. The TV has the
// same piece, and so do the games where every player has a color.
import { existsSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DOT, PAWNS, TEAM_PAWNS, playerColors } from '../shared/phones/pawns.js';
import { COLORS as HIDESEEK } from '../shared/hideseek/rules.js';
import { COLORS as NIGHT } from '../games/night/game.js';
import { COLORS as LABYRINTH } from '../games/labyrinth/game.js';
import { COLORS as BATTLESHIP, playAgain, startGame } from '../games/battleship/game.js';
import { PHONE_TEXT } from '../shared/phones/spanish.jsx';

vi.mock('three', async (original) => ({ ...(await original()), WebGLRenderer: class { constructor() { throw new Error('no 3D here'); } } }));

let t; // the helpers in play.jsx, and the TV's list of who has which color: fresh for every check
beforeEach(async () => {
  vi.resetModules();
  t = await import('./play.jsx');
});
afterEach(() => t.closeAll());
const GAMES = {
  jeopardy: () => import('../games/jeopardy/JeopardyApp.jsx'),
  millionaire: () => import('../games/millionaire/MillionaireApp.jsx'),
  labyrinth: () => import('../games/labyrinth/LabyrinthApp.jsx'),
  wallflowers: () => import('../games/wallflowers/WallflowersApp.jsx'),
  prophunt: () => import('../games/prophunt/PropHuntApp.jsx'),
  night: () => import('../games/night/NightApp.jsx'),
  battleship: () => import('../games/battleship/BattleshipApp.jsx'),
};
async function openTv(game) {
  window.history.replaceState(null, '', `/?game=${game}`);
  if (game === 'millionaire') await (await import('../games/millionaire/content.js')).loadMillionaire();
  await t.phonesOn();
  const { default: Tv } = await GAMES[game]();
  return t.show(<Tv />);
}

const pieceOn = (p) => p.box.querySelector('.join-ppiece')?.getAttribute('src').match(/join\/(\w+)-front/)[1];
const arrow = (p, side) => p.box.querySelector(`.join-arrow.${side}`);
// Everything here waits for what should happen and not for a time: the computer that builds the site is slower than most.
async function step(p, side) {
  const was = pieceOn(p);
  arrow(p, side).click();
  await t.until('another color', () => pieceOn(p) !== was);
}
async function join(name, how) {
  const p = await t.phone(name, how);
  await t.until(`${name}’s piece`, () => pieceOn(p));
  return p;
}
// Who's on the TV's shelves, with their color.
const shelf = (tv) => Object.fromEntries([...tv.box.querySelectorAll('.join-plate')].map((x) => [x.textContent, x.parentElement.querySelector('.join-piece').getAttribute('src').match(/join\/(\w+)\./)[1]]));
const rgb = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;

describe('picking a color', () => {
  it('the arrows go through the colors and back again, on the phone and on the TV', async () => {
    const tv = await openTv('millionaire');
    const sam = await join('Sam');
    await tv.tap('📱');
    await t.until('Sam’s piece on the TV', () => shelf(tv).SAM);
    const seen = [pieceOn(sam)];
    for (let i = 0; i < PAWNS.length; i++) {
      const next = arrow(sam, 'right').style.background;
      await step(sam, 'right');
      seen.push(pieceOn(sam));
      await t.until('the same piece on the TV', () => shelf(tv).SAM === pieceOn(sam));
      expect(next, 'the arrow has the color that comes next').toBe(rgb(DOT[pieceOn(sam)]));
    }
    expect(new Set(seen).size, 'every color comes up').toBe(PAWNS.length);
    expect(seen.at(-1), 'and then the first one again').toBe(seen[0]);
    await step(sam, 'left');
    expect(pieceOn(sam), 'the other way').toBe(seen.at(-2));
  });

  it('every tap counts, also when they come faster than the TV answers', async () => {
    await openTv('millionaire');
    const sam = await join('Sam');
    const from = PAWNS.indexOf(pieceOn(sam));
    for (let i = 0; i < 4; i++) arrow(sam, 'right').click();
    await t.until('four colors on', () => pieceOn(sam) === PAWNS[(from + 4) % PAWNS.length]);
  });

  it('nobody can take a color that somebody else has', async () => {
    await openTv('millionaire');
    const sam = await join('Sam');
    const lily = await join('Lily');
    const hers = pieceOn(lily);
    expect(hers).not.toBe(pieceOn(sam));
    for (let i = 0; i < PAWNS.length + 2; i++) {
      await step(sam, 'right');
      expect(pieceOn(sam)).not.toBe(hers);
    }
    expect(pieceOn(lily), 'Lily still has hers').toBe(hers);
    // As soon as she has another one, it's there for Sam.
    await step(lily, 'right');
    const seen = [];
    for (let i = 0; i < PAWNS.length; i++) {
      await step(sam, 'left');
      seen.push(pieceOn(sam));
    }
    expect(seen).toContain(hers);
    expect(seen.filter((c) => c === pieceOn(lily))).toEqual([]);
  });

  it('a phone that goes to sleep gets its color back, and nobody can take it in the meantime', async () => {
    await openTv('millionaire');
    const sam = await join('Sam');
    const lily = await join('Lily');
    await step(sam, 'left');
    const his = pieceOn(sam);
    sam.sleep();
    await t.wait(60);
    for (let i = 0; i < PAWNS.length; i++) {
      await step(lily, 'right');
      expect(pieceOn(lily)).not.toBe(his);
    }
    expect(pieceOn(await join('Sam'))).toBe(his);
  });

  it('the phone remembers the color for the next game night, unless somebody was faster', async () => {
    await openTv('millionaire');
    const sam = await join('Sam', { color: 'lime' });
    expect(pieceOn(sam)).toBe('lime');
    const lily = await join('Lily', { color: 'lime' });
    expect(pieceOn(lily)).not.toBe('lime');
    await step(sam, 'right');
    await step(lily, 'right');
    expect(localStorage.getItem('phone-color'), 'the last pick is the one it keeps').toBe(pieceOn(lily));
    expect(pieceOn(await join('Leo', { color: 'sparkles' })), 'no such color').toMatch(new RegExp(`^(${PAWNS.join('|')})$`));
  });

  it('another name keeps the color, and the old name doesn’t hold on to it', async () => {
    await openTv('millionaire');
    const sam = await join('Sma');
    await step(sam, 'right');
    const his = pieceOn(sam);
    await sam.tap('Change name');
    await sam.type('.name-input', 'Sam');
    sam.box.querySelector('form').requestSubmit();
    await sam.see("You're in, Sam!");
    await t.until('the same piece', () => pieceOn(sam) === his);
    await step(sam, 'right');
    const lily = await join('Lily', { color: his });
    expect(pieceOn(lily)).toBe(his);
  });

  it('with more players than colors, everybody still has a piece and arrows that do something', async () => {
    await openTv('millionaire');
    const phones = [];
    for (let i = 0; i < 13; i++) phones.push(await join(`P${i + 1}`));
    expect(new Set(phones.slice(0, 12).map(pieceOn)).size, 'twelve people, twelve colors').toBe(12);
    const last = phones[12];
    const before = pieceOn(last);
    expect(PAWNS).toContain(before);
    await step(last, 'right');
    expect(pieceOn(last)).not.toBe(before);
  }, 30000);

  it('works without words, and what’s read out loud is in Spanish on a Spanish phone', async () => {
    await openTv('millionaire');
    const ana = await join('Ana', { es: true });
    for (const side of ['left', 'right']) expect(arrow(ana, side).textContent).toBe('');
    expect(arrow(ana, 'right').getAttribute('aria-label')).toBe(PHONE_TEXT.es.nextColor);
    expect(ana.box.querySelector('.join-ppiece').alt).toBe(PHONE_TEXT.es.colors[pieceOn(ana)]);
    t.allSpanish(ana);
    for (const l of ['en', 'es']) expect(Object.keys(PHONE_TEXT[l].colors).sort(), l).toEqual([...PAWNS].sort());
  });

  it('the TV makes a sound for it, but not for every tap in a flurry', async () => {
    const tv = await openTv('millionaire');
    const { synth } = await import('../shared/sounds.js');
    const heard = vi.spyOn(synth, 'pickColor');
    const sam = await join('Sam');
    await tv.tap('📱');
    await t.until('Sam’s piece on the TV', () => shelf(tv).SAM);
    expect(heard).not.toHaveBeenCalled();
    await step(sam, 'right');
    await t.until('a sound', () => heard.mock.calls.length === 1);
    // Six more, all in the same moment.
    await t.wait(200);
    const now = Date.now();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now);
    for (let i = 0; i < 6; i++) await step(sam, 'right');
    await t.until('the last one on the TV', () => shelf(tv).SAM === pieceOn(sam));
    clock.mockRestore();
    expect(heard).toHaveBeenCalledTimes(2);
  });
});

describe('the color goes along into the game', () => {
  const RULES = { labyrinth: LABYRINTH, wallflowers: HIDESEEK, prophunt: HIDESEEK, night: NIGHT, battleship: BATTLESHIP };
  it.each(Object.keys(RULES))('%s', async (game) => {
    const tv = await openTv(game);
    const sam = await join('Sam');
    const lily = await join('Lily');
    for (let i = 0; i < 3; i++) await step(sam, 'left');
    await step(lily, 'right');
    const want = [sam, lily].map((p) => RULES[game][pieceOn(p)]);
    const dots = () => [...tv.box.querySelectorAll('.phone-player')].slice(0, 2).map((x) => x.style.getPropertyValue('--me'));
    await t.until('their colors in the list of players', () => dots().join() === want.join());
    if (game === 'night') await tv.tap('Add a computer player'); // it takes three
    await tv.tap('Next: how to play');
    await t.until('no more arrows once it has started', () => !arrow(sam, 'left') && !pieceOn(sam));
    // What the phones were told about the players.
    const { lines } = await import('./fake-peer.js');
    const told = lines.flatMap((l) => l.log).findLast((m) => m.type === 'state' && (m.extra?.players ?? m.extra?.sides));
    expect((told.extra.players ?? told.extra.sides).filter((p) => !p.bot).map((p) => p.color)).toEqual(want);
    // A tap that comes in late doesn't change anything anymore.
    lines.find((l) => l.open).send({ type: 'color', step: 1 });
    await t.wait(30);
    expect(lines.flatMap((l) => l.log).findLast((m) => m.type === 'state' && m.me === 'Sam').arrows).toBeNull();
  });

  it('computer players get what’s left, and nobody looks like anybody else', () => {
    const colors = playerColors([{ piece: 'sky' }, { bot: true }, { piece: 'red' }, { piece: 'sky' }, {}], BATTLESHIP);
    expect(colors.slice(0, 3)).toEqual([BATTLESHIP.sky, BATTLESHIP.yellow, BATTLESHIP.red]);
    expect(new Set(colors).size).toBe(5);
    expect(playerColors([{}, {}], BATTLESHIP), 'two teams are blue and red, like before').toEqual([BATTLESHIP.sky, BATTLESHIP.red]);
    expect(playerColors(Array(14).fill({}), BATTLESHIP).every(Boolean)).toBe(true);
  });

  it('Battleship: the same colors after Play again', () => {
    const g = startGame({ sides: [{ name: 'Sam', piece: 'lime' }, { name: 'Captain', bot: true }], settings: { level: 'kids', who: 'duel', size: 'auto', turns: 'one', powers: false } });
    expect(playAgain(g).sides.map((s) => s.color)).toEqual(g.sides.map((s) => s.color));
    expect(g.sides[0].color).toBe(BATTLESHIP.lime);
  });

  it('in a game where everybody plays for themselves, the join screen keeps their colors', async () => {
    const tv = await openTv('jeopardy');
    const phones = [await join('Sam'), await join('Lily'), await join('Leo')];
    for (const p of phones) await step(p, 'left');
    const want = Object.fromEntries(['SAM', 'LILY', 'LEO'].map((n, i) => [n, pieceOn(phones[i])]));
    await tv.tap('Click to start');
    await tv.tap('Start game');
    await tv.tap('📱');
    await t.until('all three', () => Object.keys(shelf(tv)).length === 3);
    expect(shelf(tv)).toEqual(want);
    expect(tv.box.querySelector('.join-legend'), 'no key to the teams: there are none').toBeNull();
  });
});

describe('teams', () => {
  it('have their own colors, whatever their players picked', async () => {
    const tv = await openTv('battleship');
    const sam = await join('Sam', { color: 'lime' });
    const lily = await join('Lily', { color: 'white' });
    await tv.tap('Two teams');
    await tv.tap('Next: how to play');
    await sam.tap('Red Fleet');
    await lily.tap('Blue Fleet');
    await tv.tap('📱');
    await t.until('both on their team', () => Object.keys(shelf(tv)).length === 2);
    expect(shelf(tv)).toEqual({ SAM: 'red', LILY: 'sky' });
  });
});

describe('the pieces', () => {
  it('&demo=join shows the join screen with a few people in it, each in a color of their own', async () => {
    const root = await t.openPage('/?game=battleship&demo=join');
    const pieces = await t.until('their pieces', () => root.querySelectorAll('.join-piece').length === 8 && [...root.querySelectorAll('.join-piece')]);
    expect(new Set(pieces.map((x) => x.src)).size).toBe(8);
    // And on the phone's page, a phone that has joined them.
    localStorage.setItem('jeopardy-phone-name', 'Sam');
    const sam = { box: await t.openPage('/?game=battleship&demo=join&phone') };
    await t.until('Sam’s piece', () => pieceOn(sam));
    const seen = new Set();
    for (let i = 0; i < 4; i++) {
      await step(sam, 'right');
      seen.add(pieceOn(sam));
    }
    expect(seen.size, 'the four colors that are left').toBe(4);
  });
  it('there’s a picture of every one, for the TV and for the phone', () => {
    for (const c of PAWNS) for (const end of ['', '-front']) expect(existsSync(`public/join/${c}${end}.webp`), c + end).toBe(true);
  });
  it('every game with a color for each player has one for each piece', () => {
    for (const [name, colors] of Object.entries({ DOT, HIDESEEK, NIGHT, LABYRINTH, BATTLESHIP })) {
      expect(Object.keys(colors).sort(), name).toEqual([...PAWNS].sort());
      expect(new Set(Object.values(colors)).size, name).toBe(PAWNS.length);
      for (const c of Object.values(colors)) expect(c, name).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect([...TEAM_PAWNS].sort()).toEqual([...PAWNS].sort());
  });
});
