// Prop Hunt: the rules, everything you can turn into and where it stands, and the computer players.
import { readFileSync, readdirSync } from 'node:fs';
import { afterEach, describe, expect, test, vi } from 'vitest';
import config from '../games/prophunt/config.json';
import * as G from '../games/prophunt/game.js';
import * as P from '../games/prophunt/place.js';
import * as B from '../games/prophunt/bots.js';
import { viewOf } from '../games/prophunt/world.js';
import { MAPS } from '../shared/hideseek/index.js';
import { WALL, ahead, rayBoxes, roomAt } from '../shared/hideseek/map.js';
import { randomSpot, route } from '../shared/hideseek/paths.js';
import { dice, freeze } from './play.jsx';

const S = { map: 'house', seekers: 'auto', rounds: 'all', hide: 120, seek: 180, whistle: 'normal', zaps: 2 };
const people = (n) => Array.from({ length: n }, (_, i) => ({ name: `P${i}` }));
// A round that's just started, with nothing in it that can change.
const hiding = (n, settings) => freeze(G.nextRound(G.newGame(people(n), { ...S, ...settings }), 0));
// The same with the hunt on since 0. s: a seeker, h: a hider.
const hunting = (n, settings) => {
  const g = freeze(G.startSeek(hiding(n, settings), 0));
  return { g, s: g.roles.indexOf('s'), h: g.roles.indexOf('h') };
};

afterEach(() => vi.restoreAllMocks());

describe('Prop Hunt rules', () => {
  test('as many seekers as in Wallflowers: 2 of 8 players, and a third with the 10th', () => {
    const seekers = (n) => hiding(n).roles.filter((r) => r === 's').length;
    expect([2, 4, 5, 6, 8, 9, 10].map(seekers)).toEqual([1, 1, 1, 2, 2, 2, 3]);
  });
  test.each(config.zapOptions)('out after %i zaps, and not before', (zaps) => {
    let { g, s, h } = hunting(5, { zaps });
    for (let n = 1; n < zaps; n++) {
      g = freeze(G.zap(g, h, s, 20000));
      expect([g.roles[h], g.hits[h], g.found[h]]).toEqual(['h', n, undefined]);
    }
    g = freeze(G.zap(g, h, s, 61000));
    expect([g.roles[h], g.found[h]]).toEqual(['x', { by: s, at: 61000 }]);
    expect(g.roles.filter((r) => r === 's'), 'they watch, and don’t join the seekers').toHaveLength(1);
    expect(G.zap(g, h, s), 'out is out').toBe(null);
  });
  test('only a seeker can zap, only hiders get zapped, and only during the hunt', () => {
    const { g, s, h } = hunting(8);
    const other = g.roles.lastIndexOf('s');
    expect(G.zap(g, s, h)).toBe(null);
    expect(G.zap(g, other, s)).toBe(null);
    expect(G.zap(hiding(4), 0, 1) ?? G.zap(hiding(4), 1, 0)).toBe(null);
  });
  test('zaps don’t carry over into the next round', () => {
    const { g, s, h } = hunting(4);
    const after = G.endRound(G.zap(g, h, s, 20000), 30000);
    expect(after.hits[h]).toBe(1);
    expect(G.nextRound(after).hits).toEqual({});
  });
  test('points: for staying in, for getting somebody out, but none for a zap they walked away from', () => {
    const { every, survived, find } = config.points;
    let { g, s } = hunting(4);
    const [a, b, c] = G.hidersLeft(g);
    g = G.zap(G.zap(g, a, s, 40000), a, s, 61000); // out
    g = G.zap(g, b, s, 90000); // got away
    const { gained, scores, hidersWon } = G.endRound(freeze(g), 180000);
    expect([gained[s], gained[a], gained[b], gained[c]]).toEqual([find, Math.floor(61 / every), 180 / every + survived, 180 / every + survived]);
    expect(scores).toEqual(gained);
    expect(hidersWon).toBe(true);
  });
  test('everybody whistles as often as setup says, and more in the last half minute', () => {
    const { g } = hunting(4);
    const gaps = (now) => Array.from({ length: 200 }, () => G.whistleGap(g, now) / 1000);
    const [from, to] = config.whistles.normal.every;
    expect([from, to]).toEqual([20, 30]);
    expect(Math.min(...gaps(0))).toBeGreaterThanOrEqual(from);
    expect(Math.max(...gaps(0))).toBeLessThanOrEqual(to);
    expect(Math.max(...gaps(160000))).toBeLessThanOrEqual(config.lastWhistles.every[1]);
  });
  test('changing takes longer to come back once the hunt is on', () => {
    expect(G.changeWait(hiding(4))).toBe(config.change.hide);
    expect(G.changeWait(hunting(4).g)).toBe(config.change.hunt);
    expect(config.change.hunt).toBeGreaterThan(config.change.hide);
  });
  // Some of the family's phones and the TV computer draw a newer one as an empty box.
  test('only emojis from 2019 or before', () => {
    const newer = /[\u{1F6D6}-\u{1F6DF}\u{1F6FB}-\u{1F6FF}\u{1F7F0}\u{1F90C}\u{1F972}\u{1F977}-\u{1F979}\u{1F9A3}\u{1F9A4}\u{1F9AB}-\u{1F9AD}\u{1F9CB}\u{1F9CC}\u{1FA74}-\u{1FA77}\u{1FA7B}-\u{1FA7F}\u{1FA83}-\u{1FA8F}\u{1FA96}-\u{1FAFF}]/gu;
    const texts = readdirSync('games/prophunt').map((f) => [f, readFileSync(`games/prophunt/${f}`, 'utf8').match(newer)]);
    expect(texts.filter(([, found]) => found)).toEqual([]);
  });
});

const QUARTER = Math.PI / 2;
const square = (t) => Math.abs(t.turn / QUARTER - Math.round(t.turn / QUARTER)) < 1e-6;
// How far a thing at t, turned by a quarter or not at all, sticks into a box, in meters.
function inside(thing, t, b) {
  const [w, d] = Math.round(t.turn / QUARTER) % 2 ? [thing.d, thing.w] : [thing.w, thing.d];
  if (thing.round) {
    const gap = Math.hypot(t.x - Math.max(b[0], Math.min(b[3], t.x)), t.z - Math.max(b[2], Math.min(b[5], t.z)));
    return Math.min(w / 2 - gap, t.y + thing.h - b[1], b[4] - t.y);
  }
  return Math.min(t.x + w / 2 - b[0], b[3] - t.x + w / 2, t.z + d / 2 - b[2], b[5] - t.z + d / 2, t.y + thing.h - b[1], b[4] - t.y);
}

describe.each(Object.keys(MAPS))('Prop Hunt place: %s', (id) => {
  const map = P.bareOf(id);
  // Twelve rounds, the same ones every time.
  const rounds = Array.from({ length: 12 }, (_, i) => P.placeOf(id, P.packLoose(P.shuffle(id, dice(i)))));
  const every = (look) => rounds.forEach((place, round) => place.loose.forEach((t) => look(t, map.kinds[t.kind], place, round)));
  const moves = (t) => !map.kinds[t.kind].stays;

  test('has a long list of things, not just furniture, and all of them come up', () => {
    const list = map.kinds.slice(1);
    expect(list.length).toBeGreaterThan(35);
    expect(list.filter((k) => !k.name || !(k.w > 0.2 && k.d > 0.2 && k.h > 0.3 && k.h < 2.1)).map((k) => k.id)).toEqual([]);
    const seen = new Set(rounds.flatMap((p) => p.loose.map((t) => t.kind)));
    expect(list.filter((_, i) => !seen.has(i + 1)).map((k) => k.name)).toEqual([]);
    const cone = list.findIndex((k) => k.name === 'traffic cone') + 1;
    expect(rounds.every((p) => p.loose.some((t) => t.kind === cone))).toBe(true);
  });
  test('is full of things, and they’re somewhere else every round', () => {
    const spots = rounds.map((p) => p.loose.filter(moves).map((t) => [t.kind, t.x.toFixed(1), t.z.toFixed(1)].join()));
    expect(Math.min(...spots.map((s) => s.length))).toBeGreaterThan(60);
    // (There's nearly always a chair at the table. It may even be the same one.)
    const same = spots.slice(1).map((s, i) => s.filter((t) => spots[i].includes(t)).length / s.length);
    expect(Math.max(...same)).toBeLessThan(0.3);
  });
  test('nothing stands inside a wall, the furniture or something else', () => {
    let looked = 0;
    every((t, thing, place) => {
      if (!moves(t) || !square(t)) return;
      looked++;
      const others = place.loose.filter((o) => o !== t).flatMap((o) => P.solidsOf(map.kinds[o.kind], o));
      const deepest = Math.max(...[...map.solid, ...others].map((b) => inside(thing, t, b)));
      expect(deepest, `${thing.id} at ${t.x} ${t.y} ${t.z}`).toBeLessThan(0.05);
    });
    expect(looked).toBeGreaterThan(300);
  });
  // Bug: a cake or a crate could stand right in front of everybody's nose when a round started.
  test('the first steps from the start are free, and so are the doorways', () => {
    const [ax, az] = ahead(map.spawn.yaw);
    rounds.forEach((place) => {
      const things = place.solid.slice(map.solid.length);
      for (let k = 0; k < G.MAX_PLAYERS; k++) {
        const from = [map.spawn.x + (k % 5) * 0.75, 0.3, map.spawn.z + (k % 2 ? 0.45 : -0.45)];
        expect(rayBoxes(things, from, [ax, 0, az], 2), `player ${k}`).toBe(null);
      }
      const blocked = place.loose.filter((t) => t.y === 0 && moves(t) && map.doors.some((d) => Math.hypot(d.x - t.x, d.z - t.z) < 0.9));
      expect(blocked).toEqual([]);
    });
  });
  test('every room can be walked to, however things stand', () => {
    rounds.forEach((place) => {
      expect(P.walkable(place)).toBe(true);
      map.rooms.forEach((r) => {
        const [x, z] = randomSpot(place, r.id);
        expect(roomAt(map, x, z)?.id).toBe(r.id);
      });
    });
  });

  test('you turn into what’s next to you, but not through a wall', () => {
    let [near, through] = [0, 0];
    every((t, thing) => {
      if (thing.at !== 'wall') return;
      // Its back is to a wall, so in front of it there's floor. Behind that wall there may be another room.
      const [fx, fz] = [Math.sin(t.turn), Math.cos(t.turn)];
      const at = (far) => ({ x: t.x + fx * far, y: 0, z: t.z + fz * far });
      const front = at(thing.d / 2 + 0.4);
      const back = at(-thing.d / 2 - WALL - 0.35);
      if (roomAt(map, front.x, front.z) !== roomAt(map, t.x, t.z)) return;
      near++;
      expect(P.reaches(map, t, front, config.change.reach), `${thing.id} from the front`).toBe(true);
      expect(P.reaches(map, t, at(thing.d / 2 + 1.2), config.change.reach), `${thing.id} from too far`).toBe(false);
      if (!roomAt(map, back.x, back.z) || roomAt(map, back.x, back.z) === roomAt(map, t.x, t.z)) return;
      through++;
      expect(P.farFrom(map, t, back), 'close enough, if it weren’t for the wall').toBeLessThan(config.change.reach);
      expect(P.reaches(map, t, back, config.change.reach), `${thing.id} through the wall`).toBe(false);
    });
    expect(near).toBeGreaterThan(100);
    expect(through).toBeGreaterThan(20);
  });
  test('whatever you turn into is put down neatly, or not at all', () => {
    const rand = dice(1);
    vi.spyOn(Math, 'random').mockImplementation(rand);
    let fine = 0;
    rounds.forEach((place) => {
      for (let i = 0; i < 60; i++) {
        const [x, z] = randomSpot(place);
        const thing = map.kinds[1 + Math.floor(rand() * (map.kinds.length - 1))];
        const a = { x, y: 0, z, turn: Math.floor(rand() * 4) * QUARTER };
        const to = P.settle(place, a, thing, { reach: 1 });
        if (!to) continue;
        fine++;
        expect(Math.hypot(to.x - x, to.z - z)).toBeLessThanOrEqual(1);
        const deepest = Math.max(...place.solid.map((b) => inside(thing, { ...a, ...to }, b)));
        expect(deepest, `${thing.id} at ${to.x} ${to.z}`).toBeLessThan(0.05);
      }
    });
    expect(fine).toBeGreaterThan(500);
  });
  test('up on a table, all of it is on the table', () => {
    const small = map.kinds.find((k) => k?.at === 'top');
    let fine = 0;
    map.tops.filter((b) => Math.min(b[3] - b[0], b[5] - b[2]) > 0.7).forEach((b) => {
      // Right at its corner. When there's something on it already, there may be no room.
      const to = P.settle(map, { x: b[0] + 0.02, y: b[4], z: b[2] + 0.02, turn: 0 }, small);
      if (!to) return;
      fine++;
      const over = Math.max(b[0] - to.x + small.w / 2, to.x + small.w / 2 - b[3], b[2] - to.z + small.d / 2, to.z + small.d / 2 - b[5]);
      expect(over, `over the edge of ${b}`).toBeLessThan(0.02);
    });
    expect(fine).toBeGreaterThan(3);
  });

  // Bug: a wall or a cupboard slid in front of the camera while it moved in on a hiding spot, and sometimes it jumped.
  test('the reveal always shows the hider, with a camera that doesn’t jump', () => {
    vi.spyOn(Math, 'random').mockImplementation(dice(2));
    rounds.forEach((place) => {
      for (let i = 0; i < 6; i++) {
        const { spot } = B.plan(place, map.spawn, []);
        const a = { ...spot, yaw: spot.turn };
        const thing = map.kinds[a.kind];
        let last = null;
        for (let near = 0; near <= 1; near += 0.05) {
          const v = viewOf(place, a, near);
          // Its middle, and a bit to the left and right of that. A thin pole in front of one of them is fine.
          const seen = [-0.25, 0, 0.25].filter((k) => {
            const to = [a.x + Math.cos(v.yaw) * thing.w * k - v.x, a.y + thing.h / 2 - v.y, a.z - Math.sin(v.yaw) * thing.w * k - v.z];
            const far = Math.hypot(...to);
            return !rayBoxes(place.solid, [v.x, v.y, v.z], to.map((d) => d / far), far - 0.05);
          });
          expect(seen.length, `${thing.id} at ${a.x} ${a.z}, ${near}`).toBeGreaterThan(1);
          if (last) expect(Math.hypot(v.x - last.x, v.z - last.z)).toBeLessThan(0.5);
          last = v;
        }
      }
    });
  });

  describe('computer players', () => {
    const place = rounds[0];
    const walker = (at) => ({ ...at, y: 0, yaw: 0, kind: 0, mv: 0, changeAt: 0, loadAt: 0 });

    test('go to a thing, become it, and stand somewhere as one', () => {
      vi.spyOn(Math, 'random').mockImplementation(dice(3));
      for (let k = 0; k < 15; k++) {
        const a = walker(map.spawn);
        const mind = {};
        let went;
        for (let now = 0, there = false; !there; now += 50) {
          went = mind.plan ??= B.plan(place, a, []); // it makes another one when it can't get to that thing
          const was = a.kind;
          there = B.hiderStep(place, a, mind, now, 0.05, config.speed.hider, 2);
          // Not from any further away than a person could.
          if (a.kind !== was) expect(P.reaches(place, place.loose[went.copy], a, config.change.reach)).toBe(true);
          expect(now, 'there in time').toBeLessThan(60000);
        }
        const { copy, spot } = went;
        expect([a.kind, a.x, a.y, a.z, a.yaw]).toEqual([spot.kind, spot.x, spot.y, spot.z, spot.turn]);
        expect(place.loose[copy].kind).toBe(spot.kind);
        expect(map.kinds[spot.kind].stays, 'there’s only one of those').toBeFalsy();
      }
    });
    // How long a computer seeker takes to zap somebody right in front of it, in seconds.
    const takes = (hider, most = 90) => {
      const a = { ...walker({ x: 0, z: 0 }), ...hider.from };
      const mind = { pause: Infinity }; // it stays where it is, looking that way
      const { yaw } = a;
      for (let now = 0; now < most * 1000; now += 50) {
        const shot = B.seekerStep(place, a, [{ i: 7, a: hider }], mind, now, 0.05, config.speed.seeker);
        if (shot?.who === 7) return now / 1000;
        if (!mind.after) Object.assign(a, hider.from, { yaw });
      }
      return Infinity;
    };
    // Somebody who looks like the traffic cone, two meters in front of the seeker. Nothing's between them.
    const facing = () => {
      const [ax, az] = ahead(map.spawn.yaw);
      const kind = map.kinds.findIndex((k) => k?.name === 'traffic cone');
      return { x: map.spawn.x + ax * 2, y: 0, z: map.spawn.z + az * 2, yaw: 0, kind, mv: 0, from: { x: map.spawn.x, z: map.spawn.z, yaw: map.spawn.yaw } };
    };
    test('notice right away who’s on the move, but not who holds still', () => {
      const all = (hider) => Array.from({ length: 12 }, (_, i) => (vi.spyOn(Math, 'random').mockImplementation(dice(i)), takes(hider)));
      const middle = (list) => list.sort((x, y) => x - y)[6];
      expect(middle(all({ ...facing(), mv: 1 }))).toBeLessThan(5);
      const still = middle(all(facing()));
      expect(still).toBeGreaterThan(8);
      expect(still).toBeLessThan(60);
    });
    test('can’t see through a wall', () => {
      // The same two meters apart, with an outside wall's worth of wall in between.
      const hider = facing();
      const [ax, az] = ahead(map.spawn.yaw);
      const [x, z] = [map.spawn.x + ax, map.spawn.z + az];
      const wall = [x - 0.08 - Math.abs(az) * 4, 0, z - 0.08 - Math.abs(ax) * 4, x + 0.08 + Math.abs(az) * 4, 2.8, z + 0.08 + Math.abs(ax) * 4];
      const walled = { ...place, solid: [...place.solid, wall] };
      const mind = { pause: Infinity };
      const a = { ...walker({}), ...hider.from };
      for (let now = 0; now < 20000; now += 50) B.seekerStep(walled, a, [{ i: 7, a: { ...hider, mv: 1 } }], mind, now, 0.05, config.speed.seeker);
      expect(mind.doubt[7]).toBe(0);
    });
    test('go and look where somebody whistled', () => {
      vi.spyOn(Math, 'random').mockReturnValue(0.2);
      const [x, z] = randomSpot(place, map.rooms.find((r) => r.id !== roomAt(map, map.spawn.x, map.spawn.z).id).id);
      const a = walker(map.spawn);
      const mind = {};
      B.hearWhistle(mind, a, { x, z }, 0);
      let least = Infinity;
      for (let now = 0; now < 12000; now += 50) {
        B.seekerStep(place, a, [], mind, now, 0.05, config.speed.seeker);
        least = Math.min(least, Math.hypot(a.x - x, a.z - z));
      }
      expect(least).toBeLessThan(2.5);
    });
  });
});

// Bug: with chairs all around the spot, there was no way at all, and the computer player who wanted to go there froze.
test('the way to a closed-in spot goes as near to it as you can get', () => {
  const map = P.bareOf('house');
  const { x, z } = { x: 5, z: 15.9 };
  const fence = [[x - 1, z - 1, x + 1, z - 0.8], [x - 1, z + 0.8, x + 1, z + 1], [x - 1, z - 1, x - 0.8, z + 1], [x + 0.8, z - 1, x + 1, z + 1]].map(([x0, z0, x1, z1]) => [x0, 0, z0, x1, 1, z1]);
  const way = route({ ...map, solid: [...map.solid, ...fence] }, map.spawn.x, map.spawn.z, x, z);
  const [ex, ez] = way.at(-1);
  expect(way.length).toBeGreaterThan(1);
  expect(Math.hypot(ex - x, ez - z)).toBeLessThan(1.8);
});
