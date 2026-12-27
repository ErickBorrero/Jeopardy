// Wallflowers on a hider's own phone. Nothing can be drawn in here, so a stand-in for the 3D engine remembers every
// picture instead: where the camera was, and who was left out.
import { afterEach, expect, it, vi } from 'vitest';
import { openPage, until, wait } from './play.jsx';
import { MIDDLE, SHORT, SLIM, canSee, fits } from '../shared/hideseek/map.js';
import { POSES } from '../shared/hideseek/bud.js';
import { middleOf, roomFor } from '../games/wallflowers/poses.js';
import { getMap } from '../shared/hideseek/index.js';

const pictures = vi.hoisted(() => []);
vi.mock('../games/wallflowers/world.js', async (original) => {
  const { Bud } = await import('../shared/hideseek/bud.js');
  class Stage {
    buds = [];
    constructor(canvas) {
      this.canvas = canvas;
    }
    setPlayers(players) {
      this.buds = players.map((p) => new Bud(p));
    }
    draw(view) {
      pictures.push(view);
    }
    blend() {
      return true;
    }
    loadMap() {}
    tick() {}
    splash() {}
    dispose() {}
  }
  return { ...(await original()), Stage };
});

let root;
afterEach(async () => {
  root.querySelector('.here-leave').click();
  await until('the game to close', () => !root.querySelector('canvas'));
});

// Alone on a phone in the house, hiding or seeking. Returns what the phone knows about itself (window.__wf).
async function alone(role) {
  delete window.__wf;
  localStorage.setItem('wallflowers-phone-choices', JSON.stringify({ role, bots: 2, map: 'house', hide: 180 }));
  localStorage.setItem('wallflowers-rules-seen', '1');
  root = await openPage('/?game=wallflowers&play=phone');
  (await until('the start button', () => root.querySelector('.phone-start-go'))).click();
  return until('the player', () => window.__wf?.p && window.__wf);
}
const hider = () => alone('h');

// Bug: under a table the camera looked down on it from above, or came so close that you weren't in the picture.
it('the camera comes along under a table, and you can see yourself', async () => {
  const me = await hider();
  const map = getMap('house');
  for (const [table, x, z, pose] of [['dining', 13.4, 14.1, 'stand'], ['coffee', 4.7, 14.9, 'tuck']]) {
    // In a few hops: the TV doesn't believe anybody who's suddenly at the other end of the house.
    for (let far = Infinity; far > 0.01; await wait(110)) {
      const { p } = me;
      far = Math.hypot(x - p.x, z - p.z);
      const hop = Math.min(1, 1.6 / far) || 0;
      Object.assign(p, { x: p.x + (x - p.x) * hop, z: p.z + (z - p.z) * hop, y: 0, vy: 0, pose });
    }
    for (const yaw of [0, 1.57, 3.14, 4.71]) {
      Object.assign(me, { yaw, pitch: 0 });
      pictures.length = 0;
      const view = await until('the camera to get there', () => pictures[15]);
      const where = `${table} table, looking ${yaw}`;
      expect([me.p.x, me.p.z], where).toEqual([x, z]);
      expect(view.hide, where).toEqual([]);
      expect(canSee(map, [view.x, view.y, view.z], [x, me.p.pose === 'tuck' ? 0.2 : MIDDLE, z]), where).toBe(true);
    }
  }
});

it('every pose is in the picker, and you get up again where you were', async () => {
  const me = await hider();
  const map = getMap('house');
  root.querySelector('[aria-label="Poses"]').click();
  const poses = await until('the poses', () => root.querySelector('.wf-poses'));
  const names = Object.values(POSES).map((p) => p.name);
  const button = (name) => [...poses.querySelectorAll('button')].find((b) => b.textContent.endsWith(name));
  expect(names.map((name) => Boolean(button(name)))).toEqual(names.map(() => true));
  const { x, z } = me.p;
  for (const [id, name] of [['sit', 'L shape'], ['beach', 'Beach'], ['sit', 'L shape']]) {
    button(name).click();
    await until(name, () => button(name).className === 'on');
    expect(me.p.pose).toBe(id);
    expect(roomFor(map, me.p, POSES[id])).toBe(true);
    // Turning works too, and the camera shows all of it from the front.
    const { yaw } = me.p;
    root.querySelector('[aria-label="Turn right"]').click();
    expect(me.p.yaw).toBeCloseTo(yaw - 0.2, 5);
    expect(roomFor(map, me.p, POSES[id])).toBe(true);
    pictures.length = 0;
    const view = await until('the camera to get there', () => pictures[15]);
    expect(view.hide).toEqual([]);
    expect(canSee(map, [view.x, view.y, view.z], [me.p.x, me.p.y + middleOf(me.p), me.p.z])).toBe(true);
  }
  button('Stand').click();
  await until('standing', () => button('Stand').className === 'on');
  expect([me.p.x, me.p.z, me.p.pose]).toEqual([x, z, 'stand']);
  // After a refresh the phone doesn't know anymore where that was. It still gets up, a step away from the wall.
  button('Beach').click();
  me.p.from = null;
  button('Stand').click();
  await until('standing', () => button('Stand').className === 'on');
  expect(fits(map, me.p.x, me.p.y, me.p.z, SHORT, SLIM * 0.77)).toBe(true);
});

// Erick, 2026-12-27: hiders get onto cupboards from up on a wall, so seekers need a higher jump to get up there too.
it.each([['h', 0.9, 1.1], ['s', 1.7, 1.86]])('the jump button (%s): a seeker nearly touches the ceiling, and a hider stays as they were', async (role, least, most) => {
  const me = await alone(role);
  let top = 0;
  root.querySelector('[aria-label="Jump"]').dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
  for (let k = 0; k < 90; k++) {
    await wait(16);
    top = Math.max(top, me.p.y);
  }
  expect(top).toBeGreaterThan(least);
  expect(top).toBeLessThan(most);
  expect(me.p.y).toBe(0);
});
