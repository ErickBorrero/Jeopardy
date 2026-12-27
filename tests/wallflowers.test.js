// Wallflowers: the rules, how a hider is built, and the paint helper. (The places you hide in are checked in places/.)
import { describe, expect, test } from 'vitest';
import * as THREE from 'three';
import { seekerStep } from '../games/wallflowers/bots.js';
import config from '../games/wallflowers/config.json';
import { glide, pack, unpack } from '../games/wallflowers/actor.js';
import * as G from '../games/wallflowers/game.js';
import * as M from '../shared/hideseek/map.js';
import { BLANK, Bud, POSES, packSkin, unpackSkin } from '../shared/hideseek/bud.js';
import { getMap, placeFor } from '../shared/hideseek/index.js';
import { Stage } from '../games/wallflowers/world.js';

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
  test.each(['wall', 'stand', 'star'])('a slanted line behind you runs straight on across you (%s)', (pose) => {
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
    expect(seen).toBeGreaterThan(2000);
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
