// What Wallflowers and Prop Hunt share: the camera that shows where everybody was, and the way around the furniture.
// (Their places are checked in wallflowers.test.js and prophunt.test.js, and their music in hideseek-music.test.jsx.)
import { afterEach, describe, expect, test, vi } from 'vitest';
import { hidingSpot } from '../games/wallflowers/bots.js';
import { viewOf as wallflowersView } from '../games/wallflowers/world.js';
import { plan } from '../games/prophunt/bots.js';
import { bareOf, packLoose, placeOf, shuffle } from '../games/prophunt/place.js';
import { viewOf as prophuntView } from '../games/prophunt/world.js';
import { MAPS, getMap } from '../shared/hideseek/index.js';
import { MIDDLE, SHORT, SLIM, ahead, fits, rayBoxes, roomAt, wallBehind, wallNear } from '../shared/hideseek/map.js';
import { route } from '../shared/hideseek/paths.js';
import { dice } from './play.jsx';

afterEach(() => vi.restoreAllMocks());

// 60 computer players, each hiding somewhere: { map, a, view, what, middle (how high up it is), wide }.
const HIDERS = {
  Wallflowers: (id) => {
    const map = getMap(id);
    return Array.from({ length: 60 }, () => ({ map, a: hidingSpot(map), view: wallflowersView, what: 'somebody', middle: MIDDLE, wide: SLIM * 2 }));
  },
  'Prop Hunt': (id) =>
    Array.from({ length: 60 }, () => {
      const map = placeOf(id, packLoose(shuffle(id)));
      const { spot } = plan(map, map.spawn, []);
      const thing = map.kinds[spot.kind];
      return { map, a: { ...spot, yaw: spot.turn }, view: prophuntView, what: thing.name, middle: thing.h / 2, wide: thing.w };
    }),
};
// Bug: a wall or a cupboard slid in front of the camera while it moved in on a hiding spot, and sometimes it jumped.
describe.each(Object.keys(HIDERS))('The reveal in %s', (game) => {
  test.each(Object.keys(MAPS))('always shows the hider, with a camera that doesn’t jump (%s)', (id) => {
    vi.spyOn(Math, 'random').mockImplementation(dice(2));
    HIDERS[game](id).forEach(({ map, a, view, what, middle, wide }) => {
      let last = null;
      for (let near = 0; near <= 1; near += 0.05) {
        const v = view(map, a, near);
        // The middle of it, and a bit to the left and right of that. A thin pole in front of one of them is fine.
        const seen = [-0.25, 0, 0.25].filter((k) => {
          const to = [a.x + Math.cos(v.yaw) * wide * k - v.x, a.y + middle - v.y, a.z - Math.sin(v.yaw) * wide * k - v.z];
          const far = Math.hypot(...to);
          return !rayBoxes(map.solid, [v.x, v.y, v.z], to.map((d) => d / far), far - 0.05);
        });
        expect(seen.length, `${what} at ${a.x} ${a.z}, ${near}`).toBeGreaterThan(1);
        if (last) expect(Math.hypot(v.x - last.x, v.z - last.z)).toBeLessThan(0.5);
        last = v;
      }
    });
  });
});

// Bug: somebody flat on a wall was filmed from the other side of that wall when there was more room over there. All you saw
// was their name.
test.each(Object.keys(MAPS))('the reveal never films somebody through the wall they’re on (%s)', (id) => {
  const map = bareOf(id);
  const wrong = [];
  let spots = 0;
  for (let x = 0.4; x < map.size[0]; x += 0.9) {
    for (let z = 0.4; z < map.size[1]; z += 0.9) {
      const w = roomAt(map, x, z) && fits(map, x, 0, z, SHORT, SLIM) && wallNear(map, { x, y: 0, z }, 0.7);
      [0, 1.2].forEach((y) => {
        if (!w || !wallBehind(map, w, y)) return;
        spots++;
        for (const near of [0, 0.5, 1]) {
          const v = wallflowersView(map, { ...w, y, pose: 'wall', roll: 0 }, near);
          const to = [w.x - v.x, y + MIDDLE - v.y, w.z - v.z];
          const far = Math.hypot(...to);
          const [ax, az] = ahead(w.yaw);
          // At least a bit from the front: from the side there's next to nothing of them to see.
          if (-(to[0] * ax + to[2] * az) < far * 0.2 || rayBoxes(map.solid, [v.x, v.y, v.z], to.map((d) => d / far), far - 0.05)) wrong.push([w.x, y, w.z, near]);
        }
      });
    }
  }
  expect(spots).toBeGreaterThan(100);
  expect(wrong).toEqual([]);
});

// Bug: with furniture all around them, or a thin pole in front, the camera showed the back of that instead of the hider.
test.each([
  ['boxed in', (x, z) => [[[x - 0.5, z - 0.5, x + 0.5, z - 0.4], [x - 0.5, z + 0.4, x + 0.5, z + 0.5], [x - 0.5, z - 0.5, x - 0.4, z + 0.5], [x + 0.4, z - 0.5, x + 0.5, z + 0.5]]]],
  ['behind a pole', (x, z) => Array.from({ length: 24 }, (_, i) => [-0.6 + i * 0.05, 1.5 + (i % 3) * 0.5]).map(([ang, far]) => [[x - Math.sin(ang) * far - 0.02, z - Math.cos(ang) * far - 0.02, x - Math.sin(ang) * far + 0.02, z - Math.cos(ang) * far + 0.02]])],
])('the reveal still shows somebody who is %s', (_, around) => {
  const bare = bareOf('house');
  const a = { x: 5, y: 0, z: 15.9, yaw: 0, pose: 'stand' };
  around(a.x, a.z).forEach((things) => {
    const map = { ...bare, solid: [...bare.solid, ...things.map(([x0, z0, x1, z1]) => [x0, 0, z0, x1, things.length > 1 ? 0.8 : 2, z1])] };
    for (let near = 0; near <= 1; near += 0.05) {
      const v = wallflowersView(map, a, near);
      const to = [a.x - v.x, MIDDLE - v.y, a.z - v.z];
      const far = Math.hypot(...to);
      expect(rayBoxes(map.solid, [v.x, v.y, v.z], to.map((d) => d / far), far - 0.05), `${things[0]} at ${near}`).toBe(null);
    }
  });
});

// Bug: with chairs all around the spot there was no way at all, and the computer player who wanted to go there froze.
test('the way to a closed-in spot goes as near to it as you can get', () => {
  const map = bareOf('house');
  const [x, z] = [5, 15.9];
  const fence = [[x - 1, z - 1, x + 1, z - 0.8], [x - 1, z + 0.8, x + 1, z + 1], [x - 1, z - 1, x - 0.8, z + 1], [x + 0.8, z - 1, x + 1, z + 1]].map(([x0, z0, x1, z1]) => [x0, 0, z0, x1, 1, z1]);
  const way = route({ ...map, solid: [...map.solid, ...fence] }, map.spawn.x, map.spawn.z, x, z);
  const [ex, ez] = way.at(-1);
  expect(way.length).toBeGreaterThan(1);
  expect(Math.hypot(ex - x, ez - z)).toBeLessThan(1.8);
});
