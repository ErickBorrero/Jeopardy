// Wallflowers: the rules, both places you can hide in, how big a hider is, and the paint helper.
import { describe, expect, test } from 'vitest';
import * as THREE from 'three';
import * as G from '../games/wallflowers/game.js';
import * as M from '../games/wallflowers/map.js';
import * as B from '../games/wallflowers/bots.js';
import { BLANK, Bud, packSkin, unpackSkin } from '../games/wallflowers/bud.js';
import { MAPS, getMap, placeFor } from '../games/wallflowers/maps/index.js';
import { SCALE } from '../games/wallflowers/textures.js';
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
  test('"a different place every round" really changes the place', () => {
    let at = placeFor('switch', null);
    for (let i = 0; i < 6; i++) {
      const next = placeFor('switch', at);
      expect(MAPS[next]).toBeTruthy();
      expect(next).not.toBe(at);
      at = next;
    }
    expect(placeFor('museum', 'house')).toBe('museum');
    expect(placeFor('gone', null)).toBe('house');
  });
});

// Is a spot inside something you can see? Leaves, curtains and coats don't count: those are fine to hide in.
const insideOf = (map) => {
  const things = map.parts.filter((p) => (p.k === 'box' ? Math.min(p.b[3] - p.b[0], p.b[5] - p.b[2]) > 0.2 : p.look.tex !== 'bush'));
  return (x, y, z) =>
    things.some((p) => {
      if (p.k === 'box') return x > p.b[0] && x < p.b[3] && y > p.b[1] && y < p.b[4] && z > p.b[2] && z < p.b[5];
      const d = Math.hypot(x - p.x, z - p.z);
      if (p.k === 'cyl') return y > p.y && y < p.y + p.h && d < p.r + ((p.r2 - p.r) * (y - p.y)) / p.h;
      return Math.hypot(d, (y - p.y) / p.sy) < p.r;
    });
};

describe.each(Object.keys(MAPS))('Wallflowers place: %s', (id) => {
  const map = getMap(id);
  test('every room can be walked to from the start', () => {
    map.rooms.forEach((r) => {
      const [x, z] = B.randomSpot(map, r.id);
      expect(M.roomAt(map, x, z)?.id).toBe(r.id);
      expect(B.route(map, map.spawn.x, map.spawn.z, x, z).length).toBeGreaterThan(0);
    });
  });
  test('nobody runs through a wall', () => {
    const walls = map.solid.filter((b) => b[4] - b[1] > 2.05 && b[4] > 2.2);
    for (let k = 0; k < 60; k++) {
      const size = k % 2 ? { tall: M.SHORT, r: M.SLIM } : {}; // hiders and seekers
      const [x, z] = B.randomSpot(map);
      const p = { x, y: 0, z, vy: 0 };
      let a = Math.random() * 6.3;
      for (let i = 0; i < 200; i++) {
        if (Math.random() < 0.05) a = Math.random() * 6.3;
        const o = [p.x, p.y + 0.5, p.z];
        M.walk(map, p, Math.cos(a) * 3.2, Math.sin(a) * 3.2, 0.033, { ...size, jump: Math.random() < 0.04 });
        const d = [p.x - o[0], 0, p.z - o[2]];
        const l = Math.hypot(...d);
        if (l > 1e-4) expect(M.rayBoxes(walls, o, d.map((v) => v / l), l)).toBe(null);
      }
    }
  });
  test('computer players find somewhere to hide', () => {
    const spots = [];
    for (let i = 0; i < 6; i++) spots.push(B.hidingSpot(map, spots));
    expect(spots.filter((s) => s.pose === 'wall').length).toBeGreaterThan(3);
  });
  // Bug: some climbed up the front of a low cupboard, and hung in the air above it.
  test('computer players have wall behind them from head to toe', () => {
    for (let i = 0; i < 400; i++) {
      const s = B.hidingSpot(map);
      if (s.pose === 'wall') [0.1, 0.45].forEach((h) => expect(M.rayBoxes(map.solid, [s.x, s.y + h, s.z], [Math.sin(s.yaw), 0, Math.cos(s.yaw)], 0.12), `${s.x} ${s.y} ${s.z}`).toBeTruthy());
    }
  });
  // Bug: a small hider could crawl into the rocket or a stack of books, press itself against the inside of the tent, or
  // climb up the chimney. Nobody could ever see it there.
  test('nobody can hide inside something', () => {
    const inside = insideOf(map);
    const lost = [];
    for (let x = 0.2; x < map.size[0]; x += 0.12)
      for (let z = 0.2; z < map.size[1]; z += 0.12) {
        const p = { x, y: 0, z };
        for (let k = 0; k < 3; k++) p.y = M.groundAt(map, x, p.y, z, M.SLIM); // up the steps of a podium
        if (!M.fits(map, x, p.y, z, M.LOW, M.SLIM)) continue;
        // Tucked into a ball: is there something all around?
        if ([0, 1, 2, 3, 4, 5].every((k) => inside(x + Math.sin(k) * M.SLIM * 0.7, p.y + M.LOW / 2, z + Math.cos(k) * M.SLIM * 0.7))) lost.push(`tucked at ${x} ${z}`);
        // Flat against a wall, also further up: is there something in front?
        const w = M.wallNear(map, p, 0.4);
        if (!w) continue;
        const [ax, az] = M.ahead(w.yaw);
        for (let y = p.y; y < 1.5; y += 0.3) if (M.wallBehind(map, w, y) && [0.1, 0.45].every((h) => inside(w.x + ax * 0.05, y + h, w.z + az * 0.05))) lost.push(`on the wall at ${w.x} ${y} ${w.z}`);
      }
    expect(lost).toEqual([]);
  });
  test('every camera names a room and is inside the building', () => {
    map.cams.forEach((c) => {
      expect(map.rooms.some((r) => c.name.startsWith(r.name))).toBe(true);
      expect(c.at[0] > 0 && c.at[0] < map.size[0] && c.at[1] < map.height && c.at[2] > 0 && c.at[2] < map.size[1]).toBe(true);
    });
  });
  test('patterns that repeat across a wall or floor have a size', () => {
    map.parts.forEach((p) => p.looks?.forEach((l) => l.world && expect(SCALE[l.tex]).toBeGreaterThan(0)));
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
  const tall = (seeker) => {
    const b = new Bud({});
    b.setSeeker(seeker);
    b.place({ x: 0, y: 0, z: 0, yaw: 0, pose: 'stand' });
    const box = new THREE.Box3();
    b.group.updateMatrixWorld(true);
    b.parts.filter((m) => m.name === 'body').forEach((m) => box.expandByObject(m, true));
    return box.max.y - box.min.y;
  };
  test('is as big as map.js says, and so are the statues it can pose next to', () => {
    expect(tall(false) / tall(true)).toBeCloseTo(M.SMALL, 3);
    const bodies = getMap('museum').parts.filter((p) => p.k === 'ball' && p.x === 12.3 && p.z === 7.2 && p.look.color === '#f8f4ea');
    expect(Math.max(...bodies.map((p) => p.r))).toBeCloseTo(0.255 * M.SMALL, 3);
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
    const a = { x: 0.3, y: 0.2, z: pose === 'wall' ? 0.06 : 0.4, yaw: Math.PI, pose }; // facing +z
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
