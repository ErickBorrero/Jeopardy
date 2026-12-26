// What Wallflowers and Prop Hunt share: the camera that shows where everybody was, and the way around the furniture.
// (Their places are checked in places/, and their music in hideseek-music.test.jsx.)
import { existsSync } from 'node:fs';
import { expect, test, vi } from 'vitest';
import { viewOf as wallflowersView } from '../games/wallflowers/world.js';
import { bareOf } from '../games/prophunt/place.js';
import { MAPS } from '../shared/hideseek/index.js';
import { MIDDLE, SLIM, roomAt } from '../shared/hideseek/map.js';
import { randomSpot, route } from '../shared/hideseek/paths.js';
import { inSight } from './sight.js';

test('every place has its checks', () => {
  expect(Object.keys(MAPS).filter((id) => !existsSync(`tests/places/${id}.test.js`))).toEqual([]);
});

// Bug: with furniture all around them, or a thin pole in front, the camera showed the back of that instead of the hider.
test.each([
  ['boxed in', (x, z) => [[[x - 0.5, z - 0.5, x + 0.5, z - 0.4], [x - 0.5, z + 0.4, x + 0.5, z + 0.5], [x - 0.5, z - 0.5, x - 0.4, z + 0.5], [x + 0.4, z - 0.5, x + 0.5, z + 0.5]]]],
  ['behind a pole', (x, z) => Array.from({ length: 24 }, (_, i) => [-0.6 + i * 0.05, 1.5 + (i % 3) * 0.5]).map(([ang, far]) => [[x - Math.sin(ang) * far - 0.02, z - Math.cos(ang) * far - 0.02, x - Math.sin(ang) * far + 0.02, z - Math.cos(ang) * far + 0.02]])],
])('the reveal still shows somebody who is %s', (_, around) => {
  const bare = bareOf('house');
  const a = { x: 5, y: 0, z: 15.9, yaw: 0, pose: 'stand' };
  around(a.x, a.z).forEach((things) => {
    const boxes = things.map(([x0, z0, x1, z1]) => ({ k: 'box', b: [x0, 0, z0, x1, things.length > 1 ? 0.8 : 2, z1] }));
    const map = { ...bare, parts: [...bare.parts, ...boxes] };
    const seen = inSight(map, a, MIDDLE, SLIM * 2);
    for (let near = 0; near <= 1; near += 0.05) expect(seen(wallflowersView(map, a, near)), `${things[0]} at ${near}`).toBeGreaterThan(2);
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

// Bug: a computer player on the way to a small room, like the prison's tunnel, now and then went back to the start instead. It
// drew 200 spots from the whole place, and none of them was in that room.
test('a computer player who wants to go to a room gets a spot in that room', () => {
  const random = vi.spyOn(Math, 'random');
  try {
    Object.keys(MAPS).forEach((id) => {
      const map = bareOf(id);
      map.rooms.forEach((r) => [0, 0.5, 0.999].forEach((v) => {
        random.mockReturnValue(v);
        expect(roomAt(map, ...randomSpot(map, r.id))?.id, `${r.name} in the ${id}`).toBe(r.id);
      }));
    });
  } finally {
    random.mockRestore();
  }
});
