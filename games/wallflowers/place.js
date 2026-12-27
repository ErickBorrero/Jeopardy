// Where a round is played: a place from shared/hideseek, with all of its small things or without them. Prop Hunt's hiders turn
// into those, so the newer places are full of them: traffic cones, chairs, boxes, balls… Here they're mostly in the way, so
// setup can put them away. No 3D engine in here.
import { cleared } from '../../shared/hideseek/map.js';
import { getMap } from '../../shared/hideseek/index.js';
import { modelOf } from '../../shared/hideseek/things.js';

// These two were made for Wallflowers, with only half as much in them. They stay the way they are.
const AS_THEY_ARE = ['house', 'museum'];
export const hasClutter = (id) => !AS_THEY_ARE.includes(id);

// What stays anyway: whatever stands against a wall and is taller than a seeker, like a plant, a suit of armor or a
// nutcracker. That's as good as furniture. What isn't loose (tables, shelves, a carousel) always stays.
const TALL = 1.15;
// And one chair, at the end of the school's hallway: [x, z]. When a seeker gets up on it, they can see somebody who's lying on top
// of the lockers. From the floor you can't.
const KEPT = { school: [0.62, 9.6] };
function stays(map, u) {
  const { at } = Object.values(map.things).find((t) => t.make === u.make);
  return KEPT[map.id]?.join() === [u.x, u.z].join() || (u.y === 0 && at === 'wall' && modelOf(u.make).h > TALL);
}

const tidy = {};
// clutter: true for all of it.
export function placeOf(id, clutter) {
  const map = getMap(id);
  if (clutter || !hasClutter(map.id)) return map;
  // (usual: which of its parts are whose is only right for the whole place.)
  return (tidy[map.id] ??= { ...cleared(map, (u) => !stays(map, u)), usual: map.usual.filter((u) => stays(map, u)).map(({ parts, solid, ...u }) => u) });
}
