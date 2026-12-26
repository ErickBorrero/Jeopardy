// Wallflowers on a hider's own phone. Nothing can be drawn in here, so a stand-in for the 3D engine remembers every
// picture instead: where the camera was, and who was left out.
import { afterEach, expect, it, vi } from 'vitest';
import { openPage, until, wait } from './play.jsx';
import { MIDDLE, canSee } from '../shared/hideseek/map.js';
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

// Bug: under a table the camera looked down on it from above, or came so close that you weren't in the picture.
it('the camera comes along under a table, and you can see yourself', async () => {
  localStorage.setItem('wallflowers-phone-choices', JSON.stringify({ role: 'h', bots: 2, map: 'house', hide: 180 }));
  localStorage.setItem('wallflowers-rules-seen', '1');
  root = await openPage('/?game=wallflowers&play=phone');
  (await until('the start button', () => root.querySelector('.phone-start-go'))).click();
  const me = await until('the hider', () => window.__wf?.p && window.__wf);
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
