// What Wallflowers and Prop Hunt share: the camera that shows where everybody was, and the way around the furniture.
// (Their places are checked in wallflowers.test.js and prophunt.test.js, and their music in hideseek-music.test.jsx.)
import { afterEach, describe, expect, test, vi } from 'vitest';
import { hidingSpot } from '../games/wallflowers/bots.js';
import { viewOf as wallflowersView } from '../games/wallflowers/world.js';
import { plan } from '../games/prophunt/bots.js';
import { bareOf, packLoose, placeOf, shuffle } from '../games/prophunt/place.js';
import { viewOf as prophuntView } from '../games/prophunt/world.js';
import { MAPS, getMap } from '../shared/hideseek/index.js';
import { MIDDLE, SLIM, rayBoxes } from '../shared/hideseek/map.js';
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
