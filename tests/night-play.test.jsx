// A whole game of Children of the Night on the TV with three phones and a computer player, and one right on a phone. There's no
// 3D in here, so this also checks that everything works on the flat map.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { hides, stones } from '../games/night/board.js';
import { lightAt } from '../games/night/light.js';
import { lit, mapFor, roomFor, toWorld } from '../games/night/place.js';

const noises = vi.hoisted(() => []);
vi.mock('../games/night/sounds.js', async (original) => ({
  ...(await original()),
  play: (name) => noises.push(name),
  loop: (name, when, { lead } = {}) => (noises.push(name), lead && noises.push(lead), () => {}), // the sound that opens the song
}));

let t;
let hands; // each phone's own player (window.__night), in the order they started
const real = { requestAnimationFrame: window.requestAnimationFrame, cancelAnimationFrame: window.cancelAnimationFrame };
beforeEach(() => {
  noises.length = 0;
  hands = [];
  Object.defineProperty(window, '__night', { configurable: true, get: () => hands.at(-1), set: (c) => hands.push(c) });
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['Date', 'performance', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  window.requestAnimationFrame = (draw) => setTimeout(() => draw(performance.now()), 50);
  window.cancelAnimationFrame = (id) => clearTimeout(id);
});
afterEach(async () => {
  await t.closeAll();
  delete window.__night;
  Object.assign(window, real);
  vi.useRealTimers();
});
async function open(address, before) {
  vi.resetModules();
  window.history.replaceState(null, '', address);
  t = await import('./play.jsx');
  await before?.();
  const { default: App } = await import('../games/night/NightApp.jsx');
  return t.show(<App />);
}
const label = (screen, text) => t.until(`the button "${text}"`, () => [...screen.box.querySelectorAll('button')].find((b) => !b.disabled && b.getAttribute('aria-label')?.startsWith(text)));
const press = async (screen, text) => (await label(screen, text)).click();
// The TV puts a child somewhere. Their phone goes along.
const place = async (match, i, p) => {
  Object.assign(match.kids[i], { x: p.x, z: p.z, fix: match.kids[i].fix + 1 });
  match.moved = true;
  await t.pass(400);
};
const clearSpot = (match, ok) => {
  for (let x = 1; x < 26; x += 0.5) for (let z = 1; z < 17; z += 0.5) if (roomFor(mapFor('bat'), { x, z }) && !lit(match.grid, { x, z }) && ok({ x, z })) return { x, z };
  throw new Error('no such spot');
};

it('a whole game with phones: hide, the lantern, sneaking, waking, fireflies and the tree', async () => {
  localStorage.setItem('night-settings-v2', JSON.stringify({ flies: 1 }));
  const tv = await open('/?game=night', () => t.phonesOn());
  const ana = await t.phone('Ana');
  const ben = await t.phone('Ben');
  await tv.see('You need at least 3 players');
  const cleo = await t.phone('Cleo');
  const host = await t.hostPhone((await import('../games/night/Remote.jsx')).default);
  await tv.tap('Next: how to play');
  await ben.tap('Vesper the bat');
  await tv.see('🦇 Ben');
  await cleo.see('Ben took this one');
  await cleo.tap('Bramble with the antlers');
  await tv.tap('Ana'); // carries the lantern
  await ana.see('You’re the Seeker');
  await host.tap('Into the forest');
  const match = window.__nightTv;

  // Hiding: the phones know what they are, and the TV gives nothing away.
  await ana.see('The children are hiding');
  await ben.see('Find a dark spot');
  await tv.see('🏮 Ana');
  await tv.see('here’s the flat map');
  const of = (i) => t.until('their player', () => hands.findLast((c) => c.p && match.kids[i] && Math.hypot(c.p.x - match.kids[i].x, c.p.z - match.kids[i].z) < 0.3));
  const her = await of(2);
  const was = { ...match.kids[2] };
  her.joy = { x: 0, y: -1 };
  await t.pass(700);
  her.joy = { x: 0.7, y: 0.7 };
  await t.pass(700);
  her.joy = { x: 0, y: 0 };
  await t.pass(300);
  expect(Math.hypot(match.kids[2].x - was.x, match.kids[2].z - was.z), 'she walked').toBeGreaterThan(0.2);
  await press(ben, 'I’m done');
  await press(cleo, 'I’m done');

  // The lantern: Ben stands where it's about to shine.
  await ana.see('Roll the dice', 9000);
  await ben.see('Hold still');
  const [first] = stones[match.g.at].nb;
  const [x, z] = toWorld(stones[first].x, stones[first].y);
  await place(match, 1, { x, z });
  await place(match, 2, clearSpot(match, (p) => Math.hypot(p.x - x, p.z - z) > 14 && stones.every((s) => !lit(lightAt(s.id, 4), p) || Math.hypot(toWorld(s.x, s.y)[0] - x, toWorld(s.x, s.y)[1] - z) > 9)));
  vi.spyOn(Math, 'random').mockReturnValue(0); // two ones
  await ana.tap('Roll');
  vi.mocked(Math.random).mockRestore();
  expect(match.g.roll.dice).toEqual([1, 1]);
  await tv.see('Ben is frozen!');
  await ben.see('You’re frozen!');
  // Only Ben can be seen on the Seeker's phone.
  await t.pass(300);
  const hers = hands.find((c) => c.far[1] && !c.p);
  expect(Array.from(hers.far, Boolean)).toEqual([false, true, false]);

  // Sneaking: Cleo wakes Ben up, and gets the fireflies.
  for (let k = 0; k < 40 && match.g.phase === 'seek'; k++) {
    if (match.g.fork) match.pickWay(match.g.fork[0]);
    await t.pass(500);
  }
  await cleo.see('Catch the fireflies');
  await ana.see('sneaking around');
  const spot = clearSpot(match, (p) => ['x', 'z'].every((k) => p[k] > 3) && !lit(match.grid, { x: p.x + 1.5, z: p.z }) && roomFor(mapFor('bat'), { x: p.x + 1.5, z: p.z }) && roomFor(mapFor('bat'), { x: p.x + 0.7, z: p.z }));
  await place(match, 1, { x: spot.x + 1.5, z: spot.z });
  match.set({ flies: [{ id: 0, x: spot.x + 0.2, z: spot.z }, { id: 1, x: spot.x, z: spot.z - 0.2 }] });
  await place(match, 2, spot);
  her.joy = { x: 1, y: 0 };
  await tv.see('Now the children only have to meet!');
  await tv.see('Time to meet!');
  await t.until('Ben awake', () => !match.g.frozen[1]);
  her.joy = { x: 0, y: 0 };
  expect(noises).toEqual(expect.arrayContaining(['start', 'seekerTurn', 'roll', 'step', 'freeze', 'childrenTurn', 'wake', 'allCaught']));

  // Meeting: Ben shows the others where. The Seeker doesn't hear about it.
  await press(ben, 'Meet at');
  await cleo.see(': meet at the');
  expect(ana.text() + tv.text() + host.text()).not.toContain('meet at the');
  const h = hides[match.g.meet.tree];
  const [a, b] = Array.from({ length: 24 }, (_, k) => toWorld(h.x + Math.cos(k * 0.26) * (h.r + 14), h.y + Math.sin(k * 0.26) * (h.r + 14))).map(([px, pz]) => ({ x: px, z: pz })).filter((p) => roomFor(mapFor('bat'), p) && !lit(match.grid, p));
  await place(match, 1, a);
  await place(match, 2, b);
  her.joy = { x: 0.3, y: 0 };
  for (const screen of [tv, ana, ben, cleo, host]) await screen.see('The children win!');
  // Fireflies, and no fireworks (Erick, 2026-12-31)
  for (const screen of [tv, ana, ben, cleo]) expect([screen.box.querySelectorAll('.nt-flies').length, screen.box.querySelector('.nt-over > canvas:not(.nt-flies), .nt-phone > canvas:not(.nt-flies)'), screen.box.querySelector('.nt-frost')]).toEqual([1, null, null]);
  // The song and the sound before it are only on the TV, not on everybody's phone too (Erick, 2026-12-31)
  expect(noises.filter((n) => ['winnerChildren', 'childrenWin'].includes(n))).toEqual(['winnerChildren', 'childrenWin']);
  her.joy = { x: 0, y: 0 };
  await host.tap('Play again');
  // Somebody else has the lantern now.
  await t.until('another Seeker', () => match.g.phase === 'hide' && match.g.seeker !== 0);
  await (match.g.seeker === 1 ? ben : cleo).see('🏮 Seeker');
}, 60000);

it('right on a phone: a child runs out of steps and is done, and the light is a wall', async () => {
  localStorage.setItem('night-rules-seen', '1');
  localStorage.setItem('night-phone-choices', JSON.stringify({ role: 'child', who: 'stone', bots: 3 }));
  const game = await open('/?game=night&play=phone');
  await game.tap('.phone-start-go');
  await game.see('🪨 Cinder');
  const match = window.__nightTv;
  const me = await t.until('me', () => window.__night?.p && window.__night);
  expect(match.g.seeker).toBe(1);
  expect(match.g.settings.light).toBe(6); // the usual
  match.g = { ...match.g, turn: 1 };
  match.sneak(Date.now());
  await game.see('8.0 m left');
  // Straight at the lantern, and then around it
  let blocked = false;
  const target = toWorld(stones[match.g.at].x, stones[match.g.at].y);
  for (let k = 0; k < 180 && !match.g.done[0]; k++) {
    const [dx, dz] = [target[0] - me.p.x, target[1] - me.p.z];
    const d = Math.hypot(dx, dz);
    const aside = k % 30 > 20 ? 1 : 0;
    me.joy = aside ? { x: -dz / d, y: dx / d } : { x: dx / d, y: dz / d };
    await t.pass(100);
    blocked ||= Boolean(me.blocked);
    expect(lit(match.grid, me.p)).toBe(false);
  }
  await t.until('done', () => match.g.done[0] || blocked);
  expect(match.kids[0].walked).toBeLessThan(8.4);
  // Leaves rustle under your own feet, with every step
  const rustles = noises.filter((n) => n === 'rustle').length;
  expect(rustles).toBeGreaterThan(match.kids[0].walked / 0.6 - 3);
  expect(rustles).toBeLessThan(match.kids[0].walked / 0.6 + 2);
}, 40000);

it('a game goes on where it was after the TV is refreshed', async () => {
  const tv = await open('/?game=night&play=phone');
  localStorage.setItem('night-rules-seen', '1');
  await tv.tap('.phone-start-go');
  await tv.see('Find a dark spot');
  await t.pass(3000);
  const { g } = window.__nightTv;
  tv.close();
  const again = await open('/?game=night&play=phone');
  await again.see('Find a dark spot');
  expect(window.__nightTv.g).toMatchObject({ rid: g.rid, is: g.is, seeker: g.seeker });
});

it('ice fogs up the screen when the Seeker wins, and its sound is only played once', async () => {
  localStorage.setItem('night-rules-seen', '1');
  localStorage.setItem('night-phone-choices', JSON.stringify({ role: 'child', who: 'fox', bots: 3 }));
  const game = await open('/?game=night&play=phone');
  await game.tap('.phone-start-go');
  await game.see('🦊 Pip');
  const match = window.__nightTv;
  await t.until('everybody', () => match.kids.filter(Boolean).length === 3);
  // The light is on the last child who isn't frozen.
  const to = stones[match.g.at].nb[0];
  match.g = { ...match.g, phase: 'seek', turn: 2, roll: { dice: [1, 1], left: 1 }, frozen: Object.fromEntries(match.g.players.map((_, i) => i).filter((i) => i > 0 && i !== match.g.seeker).map((i) => [i, 1])) };
  const [x, z] = toWorld(stones[to].x, stones[to].y);
  Object.assign(match.kids[0], { x, z });
  noises.length = 0;
  match.go(to, Date.now());
  await game.see('wins with the lantern!');
  expect(noises.filter((n) => ['freeze', 'seekerWins'].includes(n))).toEqual(['seekerWins']);
  expect([game.box.querySelectorAll('.nt-frost').length, game.box.querySelector('.nt-flies')]).toEqual([1, null]);
});

it('right on a phone: the lantern is as bright as you picked', async () => {
  localStorage.setItem('night-rules-seen', '1');
  localStorage.setItem('night-phone-choices', JSON.stringify({ role: 'seeker', bots: 3 }));
  const game = await open('/?game=night&play=phone');
  const row = [...game.box.querySelectorAll('*')].filter((e) => e.textContent.includes('How bright the lantern is') && e.querySelector('button')).at(-1);
  [...row.querySelectorAll('button')].find((b) => b.textContent.trim() === '4').click();
  await game.tap('.phone-start-go');
  expect((await t.until('the game', () => window.__nightTv?.g)).settings.light).toBe(4);
}, 30000);
