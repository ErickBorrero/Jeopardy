// Wallflowers: the rules, both places you can hide in, how a hider is built, and the paint helper.
import { describe, expect, test } from 'vitest';
import * as THREE from 'three';
import * as G from '../games/wallflowers/game.js';
import * as M from '../shared/hideseek/map.js';
import * as B from '../games/wallflowers/bots.js';
import { BLANK, Bud, packSkin, unpackSkin } from '../shared/hideseek/bud.js';
import { MAPS, getMap, placeFor } from '../shared/hideseek/index.js';
import { SCALE } from '../shared/hideseek/textures.js';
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
  // Bug: from the top of a cupboard, "Down the wall" went right on into the cupboard. Nobody could ever see them in there.
  test('nobody slides down the wall into a cupboard', () => {
    const inside = insideOf(map);
    const lost = [];
    let tops = 0;
    map.solid.forEach((b) => {
      const y = b[4];
      for (let x = b[0] + 0.05; x < b[3]; x += 0.15)
        for (let z = b[2] + 0.05; z < b[5]; z += 0.15) {
          if (y < 0.3 || M.groundAt(map, x, y, z, M.SLIM) !== y || !M.fits(map, x, y, z, M.LOW, M.SLIM)) continue;
          const w = M.wallNear(map, { x, y, z });
          if (!w) continue;
          tops++;
          let down = y;
          while (down > 0 && M.wallBehind(map, w, down - 0.12)) down -= 0.12;
          if (inside(w.x, down + M.MIDDLE, w.z)) lost.push(`${w.x} ${down} ${w.z}`);
        }
    });
    expect(tops).toBeGreaterThan(100);
    expect(lost).toEqual([]);
  });
  // Bug: once hiders got slim, next to nothing of them showed behind a curtain.
  test('at least two hands of a hider always show, flat on a wall or lying down', () => {
    // Everywhere somebody can get to: the floor, and whatever they can jump onto from there
    const apart = (a, b) => Math.hypot(Math.max(0, a[0] - b[3], b[0] - a[3]), Math.max(0, a[2] - b[5], b[2] - a[5]));
    const tops = [[0, 0, 0, map.size[0], 0, map.size[1]]];
    [...map.solid].sort((a, b) => a[4] - b[4]).forEach((b) => tops.some((c) => c[4] > b[4] - 1.3 && apart(b, c) < 0.9) && tops.push(b));
    const places = (tall, r) =>
      tops.flatMap((b) => {
        const out = [];
        for (let x = b[0] + 0.15; x < b[3]; x += 0.3)
          for (let z = b[2] + 0.15; z < b[5]; z += 0.3) if (M.groundAt(map, x, b[4], z, r) === b[4] && M.fits(map, x, b[4], z, tall, r)) out.push([x, b[4], z]);
        return out;
      });
    const eyes = places(M.TALL, M.RADIUS).map(([x, y, z]) => [x, y + 0.74, z]);
    // What's in the way: everything you can see, but not leaves. Round things count as the boxes that fit inside them.
    const blocks = map.parts.filter((p) => p.look?.tex !== 'bush').flatMap((p) => {
      if (p.k === 'box') return [p.b];
      const box = (y, h, r) => [p.x - r * 0.7, y, p.z - r * 0.7, p.x + r * 0.7, y + h, p.z + r * 0.7];
      if (p.k === 'ball') return [box(p.y - p.r * p.sy * 0.7, p.r * p.sy * 1.4, p.r * 0.7)];
      const r = (i) => p.r + ((p.r2 - p.r) * i) / 4;
      return p.r === p.r2 ? [box(p.y, p.h, p.r)] : [0, 1, 2, 3].map((i) => box(p.y + (p.h * i) / 4, p.h / 4, Math.min(r(i), r(i + 1))));
    });
    const once = (make, kept = {}) => (...key) => (kept[key] ??= make(...key));
    // Where seekers can stand to look at this square meter (they spray up to 3.4 m), and what could be in the way
    const around = once((x, z) => {
      const far = (p) => Math.hypot(p[0] - x, p[2] - z);
      return { eyes: eyes.filter((e) => far(e) < 3.4).sort((a, b) => far(a) - far(b)), blocks: blocks.filter((b) => apart(b, [x, 0, z, x, 0, z]) < 4.4) };
    });
    // Spots on the hider: near the six ends of the body, both hands, both feet and both leaves
    const bud = new Bud({});
    const body = once((pose, yaw) => {
      bud.place({ x: 0, y: 0, z: 0, yaw, pose });
      bud.group.updateMatrixWorld(true);
      return bud.parts.flatMap((m) => {
        const box = new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position);
        const [middle, half] = [box.getCenter(new THREE.Vector3()), box.getSize(new THREE.Vector3()).multiplyScalar(0.425)];
        return M.SIDES.map((d) => new THREE.Vector3(...d).multiply(half).add(middle).applyMatrix4(m.matrixWorld).toArray());
      });
    });
    const shows = ([x, y, z], pose, yaw) => {
      const near = around(Math.round(x), Math.round(z));
      return near.eyes.some((e) => {
        const seen = body(pose, yaw).filter((s) => {
          const d = [s[0] + x - e[0], s[1] + y - e[1], s[2] + z - e[2]];
          const far = Math.hypot(...d);
          return !M.rayBoxes(near.blocks, e, d.map((v) => v / far), far - 0.03);
        });
        return seen.length > 1;
      });
    };
    let tried = 0;
    const lost = [];
    const hide = (at, pose, yaw) => ++tried && !shows(at, pose, yaw) && lost.push(`${pose} at ${at.map((v) => v.toFixed(2)).join(' ')}`);
    places(M.LOW, M.SLIM).forEach((p) => {
      [0, Math.PI / 2].forEach((yaw) => hide(p, 'rug', yaw));
      const w = M.wallNear(map, { x: p[0], y: p[1], z: p[2] }, 0.4);
      if (w) for (let y = p[1]; M.wallBehind(map, w, y) && y < map.height - M.SHORT; y += 0.4) hide([w.x, y, w.z], 'wall', w.yaw);
    });
    expect(tried).toBeGreaterThan(10000);
    expect(lost).toEqual([]);
  });
  // Bug: pressed against a painting in the museum, a hider sank into it. Only the belly stuck out, no arms and no sprout.
  test('a flat hider is in front of the pictures on the wall', () => {
    const pictures = map.parts.filter((p) => {
      const [w, h, d] = p.k === 'box' && !map.solid.includes(p.b) ? [p.b[3] - p.b[0], p.b[4] - p.b[1], p.b[5] - p.b[2]] : [0, 0, 0];
      return p.b?.[1] > 0.2 && h > 0.4 && Math.max(w, d) > 0.4 && Math.min(w, d) < 0.1;
    });
    let deep = 0;
    let hung = 0;
    pictures.forEach(({ b }) => {
      const at = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2];
      const along = b[3] - b[0] < b[5] - b[2] ? 0 : 2;
      [-1, 1].forEach((side) => {
        // From the front of the picture to the wall it hangs on
        const front = at.map((v, i) => (i === along ? (side < 0 ? b[i] : b[i + 3]) : v));
        const wall = M.rayBoxes(map.solid, front, [0, 1, 2].map((i) => (i === along ? -side : 0)), 0.15);
        if (!wall) return;
        hung++;
        deep = Math.max(deep, wall.t);
      });
    });
    expect(hung).toBeGreaterThan(15);
    expect(deep).toBeLessThan(M.OFF_WALL);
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
