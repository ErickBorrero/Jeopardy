// Wallflowers: the rules, how a hider is built, and the paint helper. (The places you hide in are checked in places/.)
import { describe, expect, test, vi } from 'vitest';
import * as THREE from 'three';
import { seekerStep } from '../games/wallflowers/bots.js';
import config from '../games/wallflowers/config.json';
import { eyes, glide, pack, unpack } from '../games/wallflowers/actor.js';
import * as G from '../games/wallflowers/game.js';
import * as M from '../shared/hideseek/map.js';
import { BLANK, Bud, POSES, packSkin, unpackSkin } from '../shared/hideseek/bud.js';
import { getMap, placeFor } from '../shared/hideseek/index.js';
import { Stage } from '../games/wallflowers/world.js';
import { roomFor, settle, turned } from '../games/wallflowers/poses.js';
import { dice } from './play.jsx';

const S = { map: 'house', seekers: 'auto', rounds: 'all', hide: 90, seek: 180, whistle: 'normal' };
const people = (n) => Array.from({ length: n }, (_, i) => ({ name: `P${i}` }));

describe('Wallflowers rules', () => {
  test('everybody gets a turn as seeker', () => {
    for (let n = 2; n <= 10; n++) {
      let g = G.newGame(people(n), S);
      for (let i = 0; i < g.rounds; i++) g = G.nextRound(g);
      expect(g.sought.every((t) => t >= 1)).toBe(true);
    }
  });
  test("a seeker's phone isn't told where hiders are until the hunt starts", () => {
    const g = G.nextRound(G.newGame(people(4), S));
    const s = g.roles.indexOf('s');
    const h = g.roles.indexOf('h');
    expect(G.maySee(g, s, h)).toBe(false);
    expect(G.maySee(G.startSeek(g), s, h)).toBe(true);
  });
  test('somebody found is out, and does not join the seekers', () => {
    const g = G.startSeek(G.nextRound(G.newGame(people(4), S)));
    const s = g.roles.indexOf('s');
    const h = g.roles.indexOf('h');
    const after = G.find(g, h, s);
    expect(after.roles[h]).toBe('x');
    expect(after.roles.filter((r) => r === 's')).toHaveLength(1);
    expect(G.find(after, h, s)).toBe(null);
  });
  test.each(config.sprayOptions)('out after %i sprays, and not before', (sprays) => {
    let g = G.startSeek(G.nextRound(G.newGame(people(5), { ...S, sprays })), 0);
    const [s, h] = [g.roles.indexOf('s'), g.roles.indexOf('h')];
    for (let n = 1; n < sprays; n++) {
      g = G.spray(g, h, s, 20000);
      expect([g.roles[h], g.hits[h], g.found[h]]).toEqual(['h', n, undefined]);
    }
    g = G.spray(g, h, s, 61000);
    expect([g.roles[h], g.found[h]]).toEqual(['x', { by: s, at: 61000 }]);
    expect(G.spray(g, h, s), 'out is out').toBe(null);
    expect(G.nextRound(G.endRound(g, 90000)).hits, 'a fresh start every round').toEqual({});
  });
  test('one spray is enough in a game from before there was a choice', () => {
    const g = G.startSeek(G.nextRound(G.newGame(people(3), S)), 0);
    const h = g.roles.indexOf('h');
    expect(G.spray({ ...g, hits: undefined }, h, g.roles.indexOf('s'), 5000).roles[h]).toBe('x');
  });
  test('sprays are only unlimited when setup says so', () => {
    expect(['endless' in config.spray, G.endless({ settings: S }), G.endless({ settings: { ...S, endless: false } }), G.endless({ settings: { ...S, endless: true } })]).toEqual([false, false, false, true]);
  });
  test('on a phone by itself it’s the map that was picked, and the house when that one is gone', () => {
    expect([placeFor('museum'), placeFor('gone'), placeFor(undefined)]).toEqual(['museum', 'house', 'house']);
  });
});

describe('A computer seeker, when it takes a few sprays', () => {
  const map = getMap('museum');
  const { x, z } = map.spawn;
  const setup = () => ({ a: { x, y: 0, z, yaw: Math.PI, tank: 5, mv: 0 }, b: { x, y: 0, z: z + 1.5, yaw: 0, pose: 'stand', mv: 0 }, mind: { doubt: { 1: 0.99 } } }); // it's nearly sure
  // Let it look for that long. Returns when it sprayed, in ms.
  const look = ({ a, b, mind }, from, to) => {
    const at = [];
    for (let now = from; now < to; now += 50) {
      if (seekerStep(map, a, [{ i: 1, a: b, painted: false }], mind, now, 0.05, 3.2) < 0) continue;
      at.push(now);
      a.tank -= 1;
      b.safeUntil = now + 3000;
    }
    return at;
  };
  test('waits until a spray counts again, and doesn’t waste its water', () => {
    const at = look(setup(), 0, 9000);
    expect(at.length).toBeGreaterThan(1);
    at.slice(1).forEach((now, i) => expect(now - at[i]).toBeGreaterThanOrEqual(3000));
  });
  test('has to find somebody who got away all over again', () => {
    const it = setup();
    const [first] = look(it, 0, 3000);
    const suspicious = it.mind.doubt[1];
    expect(suspicious).toBeGreaterThan(1);
    Object.assign(it.b, { x: x + 30 });
    look(it, first + 50, first + 100);
    expect(it.mind.doubt[1]).toBe(0);
  });
});

// Erick, 2026-12-27: hiders climb a wall in a pose and hop onto shelves and cupboards that no seeker could get up on. (Every place is
// checked for that in places/.)
describe('A seeker’s jump', () => {
  // How high somebody gets on a phone that draws this many pictures a second
  const high = (who, pictures) => {
    const p = { x: 14, y: 0, z: 9, vy: 0 };
    const open = { size: [28, 20], height: 9, solid: [] };
    let top = 0;
    for (let k = 0; k < pictures * 2; k++) top = Math.max(top, M.walk(open, p, 0, 0, 1 / pictures, { ...who, jump: k === 0 }).y);
    expect(p.y).toBe(0);
    return top;
  };
  test('is twice as high as a hider’s, also on a slow phone', () => {
    [15, 30, 60, 120].forEach((pictures) => {
      expect(high({ tall: M.TALL, r: M.RADIUS, up: G.BOOST }, pictures)).toBeGreaterThan(2);
      expect(high({ tall: M.TALL, r: M.RADIUS, up: G.BOOST }, pictures)).toBeLessThan(2.25);
      // Hiders, and everybody in Prop Hunt
      expect(high({ tall: M.SHORT, r: M.SLIM }, pictures)).toBeGreaterThan(0.95);
      expect(high({ tall: M.SHORT, r: M.SLIM }, pictures)).toBeLessThan(1.1);
    });
  });
  // The ceiling can't be seen from above, so they'd look down into the next room.
  test('never gets their eyes above the ceiling', () => {
    const map = getMap('castle');
    expect(eyes({ x: 1, y: 2.48, z: 1, yaw: 0, bob: 0.018 }, map).y).toBeLessThan(map.height - 0.1);
    expect(eyes({ x: 1, y: 0, z: 1, yaw: 0 }, map).y).toBeCloseTo(0.74);
  });
});

// Bug: up there somebody could sit inside the light on the prison's press, or inside the chimney of the machine that makes toys.
test.each([['prison', 26.0, 2.1, 12.1], ['winter', 27.2, 1.9, 10.1]])('nobody can sit inside what’s on top of the machine in the %s', (id, x, y, z) => {
  const map = getMap(id);
  for (const [dx, dz] of [[0, 0], [0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]]) expect(M.fits(map, x + dx, y, z + dz, M.LOW, M.SLIM)).toBe(false);
});

describe('A computer seeker', () => {
  const map = getMap('school');
  const lockers = map.solid.filter((b) => b[4] > 2 && b[4] < 2.2 && b[3] - b[0] > 0.3 && b[5] - b[2] > 0.3 && M.fits(map, (b[0] + b[3]) / 2, b[4], (b[2] + b[5]) / 2, M.LOW, M.SLIM));
  // Three minutes of looking for somebody who lies on top of there, painted, and whistles now and then
  const hunt = (b) => {
    const a = { x: map.spawn.x, y: 0, z: map.spawn.z, yaw: 0, tank: 5, mv: 0 };
    const h = { x: (b[0] + b[3]) / 2, y: b[4], z: (b[2] + b[5]) / 2, yaw: 0, pose: 'rug', mv: 0 };
    const mind = {};
    let top = 0;
    let found = false;
    for (let now = 0; now < 180000; now += 50) {
      if (now % 25000 === 24000) mind.go = [h.x + Math.random() - 0.5, h.z + Math.random() - 0.5];
      found ||= seekerStep(map, a, [{ i: 1, a: h, painted: true }], mind, now, 0.05, 3.2) === 1;
      top = Math.max(top, a.y);
      if (!mind.hop) expect(a.y, 'back on the floor').toBe(0);
      expect(M.roomAt(map, a.x, a.z), 'still in the school').toBeTruthy();
    }
    return { top, found };
  };
  test('jumps up on things too, finds who’s up there, and comes down again', () => {
    vi.spyOn(Math, 'random').mockImplementation(dice(5));
    expect(lockers.length).toBeGreaterThan(5);
    const hunts = lockers.slice(0, 6).map(hunt);
    vi.restoreAllMocks();
    hunts.forEach(({ top }) => expect(top).toBeGreaterThan(1.5));
    expect(hunts.filter((h) => h.found).length).toBeGreaterThan(3);
  });
  test('gets down from there when the TV is refreshed in the middle of it', () => {
    const [b] = lockers;
    [0, 0.3].forEach((above) => {
      const a = { x: (b[0] + b[3]) / 2, y: b[4] + above, z: (b[2] + b[5]) / 2, yaw: 0, tank: 5, mv: 0 };
      const mind = {};
      let now = 0;
      for (; now < 8000 && (mind.hop || !now); now += 50) seekerStep(map, a, [], mind, now, 0.05, 3.2);
      expect(a.y).toBe(0);
      expect(now).toBeLessThan(5500);
    });
  });
});

// Bug: opening the paints while facing something close squeezed the camera right up against you.
test('the painting camera stands back even when something is right in front', () => {
  const map = getMap('museum');
  const [x, z] = [12, 11.75]; // nose to a plinth
  const p = { x, y: 0, z, yaw: Math.PI, pose: 'stand' };
  const front = M.rayBoxes(map.solid, [x, 0.4, z], [0, 0, 1], 2);
  expect(front.t).toBeLessThan(0.6);
  expect(M.openSide(map, p, -0.12, 2).room).toBeGreaterThan(1.9);
});

describe('A hider', () => {
  // How big somebody is. only: just the body, without arms, feet and sprout.
  const sizeOf = (b, only) => {
    const box = new THREE.Box3();
    b.place({ x: 0, y: 0, z: 0, yaw: 0, pose: 'stand' });
    b.group.updateMatrixWorld(true);
    b.parts.filter((m) => m.visible && (!only || m.name === 'body')).forEach((m) => box.expandByObject(m, true));
    return box.getSize(new THREE.Vector3());
  };
  const hider = new Bud({});
  const seeker = new Bud({});
  seeker.setSeeker(true);
  const [slim, round] = [sizeOf(hider, true), sizeOf(seeker, true)];

  test('is as tall as map.js says, and half as wide as a seeker of that size would be', () => {
    expect(slim.y / round.y).toBeCloseTo(M.SMALL, 3);
    expect(slim.x / round.x).toBeCloseTo(M.SMALL / 2, 2);
    expect(slim.z / round.z).toBeCloseTo(M.SMALL / 2, 2);
  });
  test('can stand right next to a wall without poking into it', () => {
    expect(M.SLIM - slim.x / 2).toBeGreaterThan(0);
    expect(M.SLIM - slim.x / 2).toBeLessThan(0.03);
  });
  test('looks like the statues it can pose next to', () => {
    const statue = { x: 12.3, z: 7.2 };
    const balls = getMap('museum').parts.filter((p) => p.k === 'ball' && p.x === statue.x && p.z === statue.z && p.look.color === '#f8f4ea');
    const top = Math.max(...balls.map((p) => p.y + p.r * p.sy)) - 0.55; // it stands on a plinth
    expect(2 * Math.max(...balls.map((p) => p.r))).toBeCloseTo(slim.x, 2);
    expect(top / sizeOf(hider, true).y).toBeGreaterThan(1);
    expect(top).toBeLessThan(sizeOf(hider).y);
  });
  test('gets round as a seeker and slim again as a hider, and the brush goes where you touch it', () => {
    const b = new Bud({});
    const ray = new THREE.Raycaster();
    [true, false, true, false].forEach((on, i) => {
      b.setSeeker(on);
      expect(sizeOf(b, true).x).toBeCloseTo(on ? round.x : slim.x, 6);
      // Three dots down its front, seen from there
      [0.2, 0.3, 0.42].forEach((y, k) => {
        const color = [40 * i, 80 * k, 200];
        ray.set(new THREE.Vector3(0.01, y, -2), new THREE.Vector3(0, 0, 1));
        const hit = b.touch(ray);
        b.dab(hit.point, hit.normal, 0.02, color);
        expect(b.colorAtUV(b.touch(ray).uv)).toEqual(color);
      });
    });
  });
});

// The eyes can't be painted over, so they gave everybody away, however well they had painted themselves.
describe('The eyes', () => {
  // How it's shown on the TV and on every phone: a player's spot goes there in a small package, and the Stage draws it, 30 times a second.
  const screen = (seeker = false) => {
    const bud = new Bud({});
    bud.setSeeker(seeker);
    const stage = Object.assign(Object.create(Stage.prototype), { buds: [bud], fx: [], sharp: { keepUp() {} } });
    let drawn = null;
    const show = (a, seconds) => {
      const seen = [];
      for (let t = 0; t < seconds; t += 1 / 30) {
        drawn = glide(drawn, unpack(pack({ x: 0, y: 0, z: 0, yaw: 0, roll: 0, mv: 0, ...a })), 1 / 30);
        stage.tick(1 / 30, [drawn]);
        seen.push(bud.eyes.filter((e) => e.visible).length);
      }
      return seen;
    };
    return show;
  };
  const poses = Object.keys(POSES).filter((id) => id !== 'stand');

  test.each(poses)('are gone in a pose (%s), and back when you walk', (pose) => {
    const show = screen();
    expect(show({ pose: 'stand', mv: 1 }, 1).at(-1)).toBe(2);
    expect(show({ pose }, 0.4).at(-1), 'soon after').toBe(0);
    expect(show({ pose, mv: 1 }, 3), 'crawling along').not.toContain(2);
    expect(show({ pose: 'stand', mv: 1 }, 0.4).at(-1)).toBe(2);
  });
  test('are gone when you stand still, after a moment', () => {
    const show = screen();
    expect(show({ pose: 'stand', mv: 1 }, 1).at(-1)).toBe(2);
    expect(show({ pose: 'stand' }, 1)).not.toContain(0);
    expect(show({ pose: 'stand' }, 1).at(-1)).toBe(0);
  });
  test.each(['stand', ...poses])('don’t flash up when the hunt starts (%s)', (pose) => {
    expect(screen()({ pose }, 2)).not.toContain(2);
  });
  test('of a seeker are always there', () => {
    const show = screen(true);
    show({ pose: 'stand' }, 0.4);
    expect(show({ pose: 'stand' }, 3)).not.toContain(0);
  });
  test('only close in Prop Hunt, where nobody has a pose', () => {
    const bud = new Bud({});
    const at = { x: 0, y: 0, z: 0, yaw: 0 };
    bud.place({ ...at, moving: true }, 1);
    const [{ scale }] = bud.eyes;
    const open = scale.y;
    for (let i = 0; i < 60; i++) bud.place(at, 1 / 30);
    expect([bud.eyes[0].visible, scale.y / open]).toEqual([true, expect.closeTo(0.14, 2)]);
  });
});

describe('The poses', () => {
  const IDS = Object.keys(POSES);
  // Every corner of somebody in that pose: { body: [[x, y, z]…], armL: … }. They face -z, and their right hand is at +x.
  const cornersOf = (b, a) => {
    b.place({ x: 0, y: 0, z: 0, yaw: 0, ...a });
    b.group.updateMatrixWorld(true);
    return Object.fromEntries(b.parts.map((m) => [m.name, Array.from({ length: m.geometry.attributes.position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(m.geometry.attributes.position, i).applyMatrix4(m.matrixWorld).toArray())]));
  };
  const span = (points, k) => [Math.min(...points.map((p) => p[k])), Math.max(...points.map((p) => p[k]))];
  const all = (parts) => Object.values(parts).flat();
  const apart = (one, other) => Math.min(...one.map((p) => Math.min(...other.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])))));

  test('get to the TV and the other phones, every one of them', () => {
    expect([...G.POSE_IDS].sort()).toEqual([...IDS].sort());
    IDS.forEach((pose) => expect(unpack(pack({ x: 1, y: 0, z: 2, yaw: 0.5, pose })).pose).toBe(pose));
  });
  test('the L sits on the floor: a straight back, and the legs out in front', () => {
    const at = cornersOf(new Bud({}), { pose: 'sit' });
    expect(span(all(at), 1)[0]).toBeCloseTo(0, 2);
    const [low, high] = span(at.body, 1);
    const [front, back] = span(at.body, 2);
    expect(high - low).toBeGreaterThan(0.38);
    expect(back - front).toBeGreaterThan(0.25);
    // Nothing in the corner between them, so it's an L and not a triangle.
    expect(at.body.filter(([, y, z]) => y > 0.2 && z < -0.08)).toEqual([]);
    expect(span([...at.footL, ...at.footR], 2)[1]).toBeLessThan(front + 0.05);
    // Flat against the wall it leans on, as close as somebody in the pose for walls.
    expect(M.OFF_WALL - back).toBeGreaterThan(0.03);
  });
  test('on the beach it’s on one side, with the elbow on the floor and the hand under the head', () => {
    const at = cornersOf(new Bud({}), { pose: 'beach' });
    const [low, high] = span(all(at), 1);
    const [from, to] = span(all(at), 0);
    expect(low).toBeCloseTo(0, 2);
    expect(to - from, 'long').toBeGreaterThan(0.55);
    expect(high, 'and low').toBeLessThan(0.42);
    // The feet are at one end, the head's at the other, and it's up.
    const head = at.body.filter(([x]) => x > span(at.body, 0)[1] - 0.06);
    expect(span([...at.footL, ...at.footR], 0)[1]).toBeLessThan(-0.15);
    expect(span(head, 1)[1]).toBeGreaterThan(0.28);
    expect(span(at.body.filter(([x]) => x < 0), 1), 'the rest lies down').toEqual([expect.closeTo(0, 2), expect.any(Number)]);
    // The arm: from the floor to the head
    expect(span(at.armR, 1)[0]).toBeLessThan(0.01);
    const hand = at.armR.filter(([, y]) => y > span(at.armR, 1)[1] - 0.02);
    expect(apart(hand, head)).toBeLessThan(0.05);
  });
  test('a pose doesn’t change anybody else, and you’re yourself again when you get up', () => {
    const [one, other] = [new Bud({}), new Bud({})];
    const before = JSON.stringify(cornersOf(one, { pose: 'stand' }));
    IDS.forEach((pose) => cornersOf(other, { pose }));
    expect(JSON.stringify(cornersOf(one, { pose: 'stand' }))).toBe(before);
    expect(JSON.stringify(cornersOf(other, { pose: 'stand' }))).toBe(before);
  });
  // From all around and above, like a hider with the paints open
  const looks = (id) => [0, 1, 2, 3, 4, 5].flatMap((k) => [0.1, 0.5, 1.2].map((up) => {
    const eye = new THREE.Vector3(Math.sin(k) * Math.cos(up), Math.sin(up), Math.cos(k) * Math.cos(up)).multiplyScalar(1.5);
    return [eye, new THREE.Vector3(0, POSES[id].room ? 0.12 : POSES[id].lie ? 0.05 : 0.25, 0)];
  }));
  test.each(IDS)('the brush goes where you touch, and the paint stays on when you get up (%s)', (pose) => {
    const b = new Bud({});
    b.place({ x: 0, y: 0, z: 0, yaw: 0, pose });
    const ray = new THREE.Raycaster();
    let touched = 0;
    const spots = [];
    looks(pose).forEach(([eye, to], i) => {
      ray.set(eye, to.clone().sub(eye).normalize());
      const hit = b.touch(ray);
      if (!hit) return;
      touched++;
      const color = [10 * i, 200, 40];
      b.dab(hit.point, hit.normal, 0.02, color);
      expect(b.colorAtUV(b.touch(ray).uv)).toEqual(color);
      spots.push(hit.uv);
    });
    expect(touched).toBeGreaterThan(8);
    const painted = spots.map((uv) => b.colorAtUV(uv).join());
    b.place({ x: 0, y: 0, z: 0, yaw: 0, pose: 'stand' });
    expect(spots.map((uv) => b.colorAtUV(uv).join())).toEqual(painted);
  });
  // A seeker's spray goes by what's in the middle of their screen.
  test.each(['sit', 'beach'])('a spray hits the body where it is, not where it would be standing (%s)', (pose) => {
    const s = Object.assign(Object.create(Stage.prototype), { buds: [new Bud({})], house: [], ray: new THREE.Raycaster(), camera: new THREE.PerspectiveCamera(64, 0.5, 0.05, 60) });
    s.buds[0].place({ x: 0, y: 0, z: 0, yaw: 0, pose });
    const sprayed = (x, y, z) => {
      s.camera.position.set(0.3, 0.74, -2);
      s.camera.lookAt(x, y, z);
      return s.budUnder(0, 0, config.spray.reach, [0])?.i ?? null;
    };
    const hits = { sit: [[0, 0.3, 0], [0, 0.05, -0.2], [0.04, 0.05, -0.29]], beach: [[0.12, 0.25, 0], [0, 0.1, 0], [-0.15, 0.08, 0], [-0.26, 0.05, 0]] };
    hits[pose].forEach((at) => expect(sprayed(...at), at.join()).toBe(0));
    [[0, 0.55, 0], [-0.25, 0.4, 0], [0.4, 0.1, 0]].forEach((at) => expect(sprayed(...at), at.join()).toBe(null));
  });

  describe('that need more room', () => {
    // A room of 4 x 4 m with a wall at z = 1, another one at x = 1, and a bed in the far corner
    const m = M.builder();
    m.box(2, 0, 0.92, 4, 2.6, 0.16, '#fff');
    m.box(0.92, 0, 2, 0.16, 2.6, 4, '#fff');
    m.box(3.4, 0, 3.2, 1.2, 0.5, 1.6, '#fff');
    const room = { ...m, size: [4, 4], height: 2.6 };
    test('go up against a wall that’s close by, with their back to it', () => {
      ['sit', 'beach'].forEach((id) => {
        const to = settle(room, { x: 2.2, y: 0, z: 1.4, yaw: 0.4 }, POSES[id]);
        expect(to).toMatchObject({ y: 0, leans: true, yaw: Math.PI });
        expect(to.x).toBeCloseTo(2.2, 5);
        const back = span(all(cornersOf(new Bud({}), { ...to, pose: id })), 2)[0] - 1;
        expect(back).toBeGreaterThan(0.02);
        expect(back).toBeLessThan(0.07);
      });
    });
    test('come out of the corner as far as they have to', () => {
      ['sit', 'beach'].forEach((id) => {
        const to = settle(room, { x: 1.12, y: 0, z: 1.12, yaw: 0 }, POSES[id]);
        const parts = all(cornersOf(new Bud({}), { ...to, pose: id }));
        [0, 2].forEach((k) => expect(span(parts, k)[0]).toBeGreaterThan(1));
      });
    });
    test('stay the way they face in the middle of a room, and lie on top of a bed', () => {
      expect(settle(room, { x: 2.2, y: 0, z: 2.4, yaw: 0.4 }, POSES.beach)).toEqual({ x: 2.2, y: 0, z: 2.4, yaw: 0.4, leans: false });
      const to = settle(room, { x: 3.3, y: 0.5, z: 3, yaw: 0.4 }, POSES.beach);
      expect(to.y).toBe(0.5);
      // Not half over its edge
      const edge = settle(room, { x: 2.85, y: 0.5, z: 3, yaw: 0 }, POSES.beach);
      expect(span(all(cornersOf(new Bud({}), { ...edge, pose: 'beach' })), 0)[0]).toBeGreaterThan(2.74);
    });
    test('come down to the floor when somebody’s in the middle of a jump', () => {
      expect(settle(room, { x: 2.2, y: 0.4, z: 2.4, yaw: 0 }, POSES.sit).y).toBe(0);
    });
    test('turn on the spot, or a bit further from the wall, but never into it', () => {
      ['sit', 'beach'].forEach((id) => {
        let p = { ...settle(room, { x: 2.2, y: 0, z: 1.3, yaw: 0 }, POSES[id]) };
        for (let k = 0; k < 32; k++) {
          const to = turned(room, p, POSES[id], 0.2);
          expect(to, `${id}, turn ${k}`).not.toBe(null);
          p = { ...p, ...to };
          expect(roomFor(room, p, POSES[id])).toBe(true);
          expect(span(all(cornersOf(new Bud({}), { ...p, pose: id })), 2)[0]).toBeGreaterThan(0.98);
        }
        expect(p.leans).toBe(false);
      });
    });
    test('aren’t for a closet', () => {
      const closet = M.builder();
      [[1, 0.6, 0.6, 0.1], [1, 1.1, 0.6, 0.1], [0.7, 0.85, 0.1, 0.6], [1.3, 0.85, 0.1, 0.6]].forEach(([x, z, w, d]) => closet.box(x, 0, z, w, 2, d, '#fff'));
      expect(settle({ ...closet, size: [4, 4], height: 2.6 }, { x: 1, y: 0, z: 0.85, yaw: 0 }, POSES.beach)).toBe(null);
    });
  });
});

describe('The paint helper', () => {
  // A wall with slanted stripes, like a rainbow. at(x, y): the color there, and how far it is to the next stripe.
  const COLORS = [[228, 87, 61], [255, 210, 63], [47, 143, 139], [28, 42, 74]];
  const at = (x, y) => {
    const n = (x * 0.8 + y * 0.6) / 0.13 + 100;
    return { color: COLORS[Math.floor(n) % 4], edge: Math.min(n % 1, 1 - (n % 1)) * 0.13 };
  };
  // Stands in for the graphics chip: its picture of that wall, which is at z = 0.
  const renderer = (down = false) => {
    let camera;
    return {
      getContext: () => ({ isContextLost: () => down }),
      setRenderTarget() {},
      render: (scene, c) => (camera = c),
      readRenderTargetPixels(film, x0, y0, w, h, dots) {
        const p = new THREE.Vector3();
        for (let i = 0; i < w * h; i++) {
          p.set((((i % w) + 0.5) / w) * 2 - 1, ((Math.floor(i / w) + 0.5) / h) * 2 - 1, 0.5).unproject(camera).sub(camera.position);
          p.multiplyScalar(-camera.position.z / p.z).add(camera.position);
          dots.set([...at(p.x, p.y).color, 255], i * 4);
        }
      },
    };
  };
  const stage = (down) => Object.assign(Object.create(Stage.prototype), { map: {}, buds: [new Bud({})], renderer: renderer(down) });

  // Bug: it colored in squares, so a slanted line came out as a staircase.
  test.each([['wall', 2000], ['stand', 2000], ['star', 2000], ['beach', 2000], ['sit', 1500]])('a slanted line behind you runs straight on across you (%s)', (pose, least) => {
    const s = stage();
    const a = { x: 0.3, y: 0.2, z: pose === 'wall' ? M.OFF_WALL : 0.4, yaw: Math.PI, pose }; // facing +z
    expect(s.blend(0, a)).toBe(true);
    // Look at it like a seeker does, from three meters away.
    const eye = new THREE.Vector3(a.x, 0.74, a.z + 3);
    const ray = new THREE.Raycaster();
    let seen = 0;
    const wrong = [];
    for (let x = -0.4; x <= 0.4; x += 0.006)
      for (let y = 0; y <= 0.7; y += 0.006) {
        ray.set(eye, new THREE.Vector3(a.x + x, a.y + y, a.z).sub(eye).normalize());
        const hit = s.buds[0].touch(ray);
        if (!hit) continue;
        // Where this line of sight would have met the wall. Right at the edge of a stripe both colors are fine.
        const to = eye.clone().addScaledVector(ray.ray.direction, -eye.z / ray.ray.direction.z);
        const { color, edge } = at(to.x, to.y);
        if (edge < 0.012) continue;
        seen++;
        if (s.buds[0].colorAtUV(hit.uv).join() !== color.join()) wrong.push([x, y]);
      }
    expect(seen).toBeGreaterThan(least); // (less of you shows from the front when your legs point that way)
    expect(wrong.length / seen).toBeLessThan(0.002);
  });

  test('leaves you as you are while the graphics are down after a crash', () => {
    const s = stage(true);
    expect(s.blend(0, { x: 0, y: 0, z: 0.4, yaw: Math.PI, pose: 'stand' })).toBe(false);
    expect([...s.buds[0].image.data.slice(0, 3)]).toEqual(BLANK);
  });
});

describe('A skin on its way to the TV and the other phones', () => {
  const sent = (data) => {
    const text = packSkin(data);
    const got = new Uint8Array(data.length);
    expect(unpackSkin(text, got)).toBe(true);
    return { text, got };
  };
  const skin = (color) => {
    const data = new Uint8Array(256 * 256 * 4);
    for (let i = 0; i < 256 * 256; i++) data.set([...color(i % 256, Math.floor(i / 256)), 255], i * 4);
    return data;
  };
  // Bug: soft edges bring more than 255 colors, and then every color was rounded off, so nobody quite matched the wall.
  test('big areas keep exactly their own color, however many colors there are', () => {
    const wall = [101, 147, 131];
    const data = skin((x, y) => (y < 128 ? wall : [x, y, (x * y) & 255]));
    const { got } = sent(data);
    let off = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (i < data.length / 2) expect([...got.slice(i, i + 3)]).toEqual(wall);
      else off = Math.max(off, Math.hypot(...[0, 1, 2].map((k) => got[i + k] - data[i + k])));
    }
    expect(off).toBeLessThan(56);
  });
  test('is never too long for the TV', () => {
    const { text } = sent(skin((x, y) => [(x * 31) & 255, (y * 57) & 255, (x * y) & 255]));
    expect(text.length).toBeLessThan(200000);
  });
});
