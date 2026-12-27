// Wallflowers without the small things of its places. Prop Hunt needs dozens of traffic cones, chairs and boxes in every new
// place, and Erick found that far too much for a game where you blend in with the wallpaper. So setup can put them away.
// (What that does to each of the places is checked in places/.)
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { hasClutter, placeOf } from '../games/wallflowers/place.js';
import { MAPS, getMap } from '../shared/hideseek/index.js';

// Stands in for the 3D engine, because nothing can be drawn in here. It remembers which place it was asked to draw.
const drawn = vi.hoisted(() => []);
vi.mock('../games/wallflowers/world.js', async (original) => {
  const { Bud } = await import('../shared/hideseek/bud.js');
  class Stage {
    buds = [];
    constructor(canvas, { phone } = {}) {
      Object.assign(this, { canvas, who: phone ? 'phone' : 'TV' });
    }
    setPlayers(players) {
      this.buds = players.map((p) => new Bud(p));
    }
    blend() {
      return true;
    }
    loadMap(map) {
      drawn.push(`${this.who}: ${map.id}, ${map.usual.length} loose`);
    }
    tick() {}
    draw() {}
    splash() {}
    dispose() {}
  }
  return { ...(await original()), Stage };
});

let t; // the helpers in play.jsx, fresh for every test, like the game itself
beforeEach(() => void (drawn.length = 0));
afterEach(() => t?.closeAll());

async function open(address, before) {
  vi.resetModules();
  window.history.replaceState(null, '', address);
  t = await import('./play.jsx');
  await before?.();
  const { default: App } = await import('../games/wallflowers/WallflowersApp.jsx');
  return t.show(<App />);
}
const loose = (id, clutter) => placeOf(id, clutter).usual.length;
const everywhere = async (id, clutter) => {
  await t.until('the TV and both phones to draw it', () => drawn.filter((d) => d.startsWith('phone')).length > 1 && drawn.some((d) => d.startsWith('TV')));
  expect([...new Set(drawn)].sort()).toEqual(['TV', 'phone'].map((who) => `${who}: ${id}, ${loose(id, clutter)} loose`).sort());
};

it('every newer place has them put away, and the house and the museum never do', () => {
  expect(Object.keys(MAPS).filter((id) => !hasClutter(id))).toEqual(['house', 'museum']);
  Object.keys(MAPS).forEach((id) => {
    expect(placeOf(id, true), `${id}, with everything in it`).toBe(getMap(id));
    expect(placeOf(id, false) === getMap(id), id).toBe(!hasClutter(id));
    expect(placeOf(id, false), 'only made once, or the 3D would start over all the time').toBe(placeOf(id, false));
  });
});

const box = (tv) => [...tv.box.querySelectorAll('.wf-option')].find((o) => o.textContent.startsWith('Small things lying around')).querySelector('input');
const settings = () => JSON.parse(localStorage.getItem('wallflowers-settings-v1'));

it.each([
  ['put away, unless somebody wants them', false],
  ['all there, when setup says so', true],
])('on the TV and the phones they’re %s', async (_, clutter) => {
  localStorage.setItem('wallflowers-settings-v1', JSON.stringify({ seekers: 1, rounds: 1 }));
  const tv = await open('/?game=wallflowers', () => t.phonesOn());
  const phones = [await t.phone('Riley'), await t.phone('Ana')];
  expect(box(tv).checked).toBe(false);
  if (clutter) {
    box(tv).click();
    await t.until('the box to be ticked', () => box(tv).checked);
    expect(settings().clutter, 'remembered for the next game').toBe(true);
  }
  await tv.tap('Next: how to play');
  // The dice see to it that the prison is one of the maps to vote for.
  const random = vi.spyOn(Math, 'random').mockReturnValue(0.35);
  await tv.tap('Start round 1');
  random.mockRestore();
  for (const p of phones) await p.tap('The prison');
  await tv.tap('Go now');
  await everywhere('prison', clutter);
});

// A game that was going on when the setting came: everybody's in the middle of a round, maybe up on a chair.
it('a game from before there was a choice keeps them', async () => {
  const G = await import('../games/wallflowers/game.js');
  expect([undefined, true, false].map((clutter) => G.clutter({ settings: { clutter } }))).toEqual([true, true, false]);
});

const row = (game) => [...game.box.querySelectorAll('.phone-start-row')].find((o) => o.textContent.startsWith('Small things'));
it.each([
  ['put away', null, false],
  ['all there', 'Cones, chairs, boxes and all', true],
])('right on a phone they can be %s', async (_, choose, clutter) => {
  localStorage.setItem('wallflowers-phone-choices', JSON.stringify({ role: 'h', bots: 2, map: 'house' }));
  localStorage.setItem('wallflowers-rules-seen', '1');
  const game = await open('/?game=wallflowers&play=phone');
  await t.until('the start button', () => game.box.querySelector('.phone-start-go'));
  expect(row(game), 'there’s nothing to choose in the house').toBeUndefined();
  await game.tap('The castle');
  expect(row(game).querySelector('[aria-pressed="true"]').textContent).toBe('Put away');
  if (choose) await game.tap(choose);
  game.box.querySelector('.phone-start-go').click();
  await t.until('the castle', () => drawn.length);
  expect([...new Set(drawn)]).toEqual([`phone: castle, ${loose('castle', clutter)} loose`]);
});
