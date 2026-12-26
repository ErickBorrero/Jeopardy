// Playing Prop Hunt: on a phone by yourself, and a whole game on the TV with four phones. Nothing can be drawn in here, so a
// stand-in for the 3D engine remembers where the camera was, and hits whoever the test wants it to hit.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import config from '../games/prophunt/config.json';
import { SHORT, SLIM, WALL, canSee, fits, rayBoxes } from '../shared/hideseek/map.js';
import { route } from '../shared/hideseek/paths.js';
import { aThing, farFrom, reaches, settle } from '../games/prophunt/place.js';

vi.mock('../games/prophunt/world.js', async (original) => {
  class Stage {
    buds = [];
    pictures = 0;
    // What the laser hits: a hider ({ who }), or a wall.
    next = null;
    constructor(canvas) {
      this.canvas = canvas;
    }
    setPlayers(players) {
      this.buds = players.map(() => ({ setSeeker: () => {}, fill: () => {} }));
    }
    draw(view) {
      this.view = view;
      this.pictures++;
    }
    aimLaser() {
      return { at: [1, 1, 1], who: null, loose: null, mark: true, ...this.next };
    }
  }
  ['loadMap', 'setPlace', 'tick', 'point', 'startle', 'beam', 'dispose'].forEach((name) => (Stage.prototype[name] = () => {}));
  Object.assign(Stage.prototype, { muzzle: () => null, looseAt: () => -1, picture: () => '' });
  return { ...(await original()), Stage };
});
vi.mock('../shared/components/Celebration.jsx', () => ({ default: () => null })); // it needs a real canvas
const noises = vi.hoisted(() => []);
vi.mock('../games/prophunt/sounds.js', async (original) => ({ ...(await original()), play: (name) => noises.push({ name, at: Date.now() }) }));
const heard = (name) => noises.filter((n) => n.name === name);

let t; // the helpers in play.jsx, fresh for every test, like the game itself
let hands; // what moves each phone's player (window.__ph), in the order they started
const real = { requestAnimationFrame: window.requestAnimationFrame, cancelAnimationFrame: window.cancelAnimationFrame };
beforeEach(() => {
  noises.length = 0;
  hands = [];
  Object.defineProperty(window, '__ph', { configurable: true, get: () => hands.at(-1), set: (c) => hands.push(c) });
  // Time passes as usual, but it can also be put forward: see later(). Twenty pictures a second are enough.
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['Date', 'performance', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  window.requestAnimationFrame = (draw) => setTimeout(() => draw(performance.now()), 50);
  window.cancelAnimationFrame = (id) => clearTimeout(id);
});
afterEach(async () => {
  await t.closeAll();
  delete window.__ph;
  Object.assign(window, real);
  vi.useRealTimers();
});
const later = async (ms) => {
  for (let left = ms; left > 0; left -= 100) {
    vi.advanceTimersByTime(Math.min(100, left));
    await new Promise((r) => setImmediate(r));
  }
  await t.wait(5);
};
// Seconds from one noise to the next.
const gaps = (list) => list.slice(1).map((n, i) => (n.at - list[i].at) / 1000);

async function open(address, before) {
  vi.resetModules();
  window.history.replaceState(null, '', address);
  t = await import('./play.jsx');
  await before?.();
  const { default: App } = await import('../games/prophunt/PropHuntApp.jsx');
  return t.show(<App />);
}
// Start a round with the same seekers every time, and everything in the same spot.
async function same(start) {
  const random = vi.spyOn(Math, 'random').mockImplementation(t.dice(1));
  await start();
  random.mockRestore();
}
async function solo(choices) {
  localStorage.setItem('prophunt-phone-choices', JSON.stringify({ bots: 2, map: 'house', hide: 120, zaps: 2, rounds: 1, ...choices }));
  localStorage.setItem('prophunt-rules-seen', '1');
  const game = await open('/?game=prophunt&play=phone');
  await same(() => game.tap('.phone-start-go'));
  const me = await t.until('me in the house', () => window.__ph?.p && window.__ph);
  return { game, me };
}

// Walk there, in a few hops: the TV doesn't believe anybody who's suddenly at the other end of the house.
async function goTo(me, ...there) {
  for (const [x, z] of [...route(me.place, me.p.x, me.p.z, ...there), there]) {
    for (let far = Infinity; far > 1.6; await later(110)) {
      far = Math.hypot(x - me.p.x, z - me.p.z);
      const hop = Math.min(1, 1.6 / far) || 0;
      Object.assign(me.p, { x: me.p.x + (x - me.p.x) * hop, z: me.p.z + (z - me.p.z) * hop, y: 0, vy: 0 });
      me.put = null; // on the move
    }
  }
}
// Three small things that are easy to walk up to, none of them the same and all of them apart, the nearest first.
// Each is { i (its number), t, thing, x, z (where to stand) }.
function easy(me) {
  const { place } = me;
  const picked = [];
  place.loose
    .map((t, i) => {
      const thing = place.kinds[t.kind];
      const far = thing.d / 2 + 0.4;
      return { i, t, thing, x: t.x + Math.sin(t.turn) * far, z: t.z + Math.cos(t.turn) * far };
    })
    .filter(({ t, thing, x, z }) => t.y === 0 && Math.max(thing.w, thing.d) < 0.66 && fits(place, x, 0, z, SHORT, SLIM) && !place.loose.some((o) => o !== t && farFrom(place, o, { x, z }) < 1.2) && reaches(place, t, { x, y: 0, z }, 0.7) && settle(place, { x, y: 0, z, turn: t.turn }, thing))
    .sort((a, b) => Math.hypot(a.x - me.p.x, a.z - me.p.z) - Math.hypot(b.x - me.p.x, b.z - me.p.z))
    .forEach((a) => picked.every((b) => a.t.kind !== b.t.kind && Math.hypot(a.x - b.x, a.z - b.z) > 2.5) && picked.push(a));
  return picked;
}
const button = (screen, label) => [...screen.box.querySelectorAll('button')].find((b) => b.getAttribute('aria-label')?.startsWith(label));
const note = (screen) => screen.box.querySelector('.ph-note')?.textContent;
// Somebody who never stops zapping, with a finger or on a keyboard. (The button is off while it loads, but a finger still
// gets through to it.) Returns what the phone said in the meantime.
async function hammer(screen, seconds) {
  const said = new Set();
  for (let i = 0; i < seconds * 10; i++) {
    if (i % 2) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f' }));
    else button(screen, 'Zap').dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    await later(100);
    said.add(note(screen));
  }
  return [...said].filter(Boolean);
}

it('a hider walks up to a thing and turns into it, but not into just anything, and not again right away', async () => {
  const { game, me } = await solo({ role: 'h' });
  const [one, two] = easy(me);
  expect(button(game, 'Turn into something').disabled).toBe(true);
  await goTo(me, one.x, one.z);
  await game.see(one.thing.name);
  button(game, `Turn into ${aThing(one.thing.name)}`).click();
  await game.see(`you’re ${aThing(one.thing.name)}`);
  expect([me.p.kind, me.p.yaw]).toEqual([one.t.kind, one.t.turn]);
  expect(heard('change')).toHaveLength(1);

  me.become(two.i);
  await later(100);
  expect(note(game), 'too soon to even think about it').toBe(undefined);
  await later(config.change.hide * 1000);
  me.become(two.i);
  await later(100);
  expect(note(game)).toBe(`Walk up to the ${two.thing.name} first`);
  await later(500);
  expect(me.p.kind).toBe(one.t.kind);

  // A phone that says it's something that isn't there. The TV puts it back.
  const near = me.place.loose.filter((o) => farFrom(me.place, o, me.p) < 3).map((o) => o.kind);
  me.p.kind = me.place.loose.find((o) => !near.includes(o.kind)).kind;
  await later(500);
  expect(me.p.kind).toBe(one.t.kind);

  await goTo(me, two.x, two.z);
  await later(300);
  button(game, `Turn into ${aThing(two.thing.name)}`).click();
  await later(500);
  expect([me.p.kind, heard('change').length]).toEqual([two.t.kind, 2]);
});

// Bug: with your back to an outside wall the camera ended up out in the garden, and all you saw was the beige of that wall.
it('the camera stays in the house, and comes along under a table', async () => {
  const { me } = await solo({ role: 'h', hide: 180 });
  const { place, stage } = me;
  await goTo(me, SLIM + WALL / 2, 8.5);
  for (const pitch of [-0.9, -0.4, 0, 0.4]) {
    Object.assign(me, { yaw: -Math.PI / 2, pitch }); // the front wall right behind me
    await later(1000);
    expect(stage.view.x, `looking up ${pitch}`).toBeGreaterThan(-WALL / 2);
    expect(stage.view.x).toBeLessThan(me.p.x);
  }

  // Under a table, where there's the most room between the chairs.
  const yaws = [0, 1.57, 3.14, 4.71];
  const room = ([x, z]) => Math.min(...yaws.map((yaw) => rayBoxes(place.solid, [x, SHORT, z], [Math.sin(yaw), 0, Math.cos(yaw)], 2)?.t ?? 2));
  const under = [];
  place.tops.forEach((b) => {
    for (let x = b[0] + 0.3; x < b[3] - 0.3; x += 0.1) for (let z = b[2] + 0.3; z < b[5] - 0.3; z += 0.1) if (b[1] > SHORT && fits(place, x, 0, z, SHORT, SLIM + 0.02)) under.push([x, z]);
  });
  await goTo(me, ...under.sort((a, b) => room(b) - room(a))[0]);
  for (const yaw of yaws) {
    Object.assign(me, { yaw, pitch: 0 });
    await later(1500);
    const { view } = stage;
    const where = `looking ${yaw}`;
    expect(view.hide, where).toEqual([]);
    const roof = rayBoxes(place.solid, [me.p.x, 0.4, me.p.z], [0, 1, 0], 1);
    expect(view.y, where).toBeLessThan(0.4 + roof.t);
    expect(canSee(place, [view.x, view.y, view.z], [me.p.x, SHORT * 0.95, me.p.z]), `my head, ${where}`).toBe(true);
  }
});

it('a seeker’s blaster has one shot: 8 seconds after a miss, 5 after a hit, and silent while it loads', async () => {
  const { game, me } = await solo({ role: 's' });
  for (let i = 0; i < 70 && !game.text().includes('Go get them!'); i++) await later(1000);
  await game.see('Go get them!');
  await later(1000);
  noises.length = 0;
  await hammer(game, 17);
  expect(heard('zap')).toHaveLength(3);
  gaps(heard('zap')).forEach((s) => expect(Math.abs(s - config.laser.miss)).toBeLessThan(0.3));
  expect(heard('miss')).toHaveLength(3);
  expect(heard('loaded')).toHaveLength(2);
  expect(game.text()).toContain('Loading');

  await later(8000);
  const who = await t.until('the hiders', () => Math.max(0, me.far.findIndex((a, i) => i > 0 && a?.kind)));
  const name = `🤖 ${['Bolt', 'Pixel'][who - 1]}`;
  await goTo(me, me.far[who].x, me.far[who].z);
  noises.length = 0;
  me.stage.next = { who };
  expect(await hammer(game, 7)).toEqual([`You zapped ${name}! 1 more to go`, `You got ${name}!`]);
  expect(heard('zap')).toHaveLength(2);
  expect(Math.abs(gaps(heard('zap'))[0] - config.laser.hit)).toBeLessThan(0.3);
  expect([heard('miss').length, heard('hit').length, heard('found').length]).toEqual([0, 1, 1]);
  await game.see('1 hidden');
});

it('how long the blaster loads is up to setup, on the TV and on a phone by itself', async () => {
  const tv = await open('/?game=prophunt', () => t.phonesOn());
  const phones = { Ana: await t.phone('Ana'), Ben: await t.phone('Ben') };
  const choose = async (label, seconds) => {
    const select = [...tv.box.querySelectorAll('.ph-option')].find((o) => o.textContent.startsWith(label)).querySelector('select');
    expect(select.selectedOptions[0].textContent).toBe(`${label.endsWith('hit') ? config.laser.hit : config.laser.miss} seconds`);
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, String(seconds));
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await later(50);
  };
  await choose('Laser reloads after a hit', 2);
  await choose('Laser reloads after a miss', 3);
  await tv.tap('Next: how to play');
  await tv.see('It takes 2 seconds to load after a hit, and 3 after a miss.');
  await same(() => tv.tap('Start round 1'));
  await t.until('both in the house', () => hands.length === 2 && hands.every((c) => c.p));
  // Practicing while the others hide: a miss every 3 seconds, on that phone and on the TV
  noises.length = 0;
  const seeker = Object.values(phones).find((p) => button(p, 'Zap'));
  await hammer(seeker, 7);
  expect(heard('zap')).toHaveLength(6);
  await t.closeAll();

  const { game, me } = await solo({ role: 's', reloadHit: 3, reloadMiss: 12 });
  for (let i = 0; i < 70 && !game.text().includes('Go get them!'); i++) await later(1000);
  const who = await t.until('the hiders', () => Math.max(0, me.far.findIndex((a, i) => i > 0 && a?.kind)));
  await goTo(me, me.far[who].x, me.far[who].z);
  noises.length = 0;
  me.stage.next = { who };
  await hammer(game, 4);
  expect(gaps(heard('zap')).map(Math.round)).toEqual([3]);
});

it('one shot at a time, also when the TV is slow to answer', async () => {
  localStorage.setItem('prophunt-settings-v1', JSON.stringify({ map: 'house', seekers: 1, rounds: 1, hide: 60, seek: 120 }));
  const tv = await open('/?game=prophunt', () => t.phonesOn());
  const { lines } = await import('./fake-peer.js');
  const phones = { Ana: await t.phone('Ana'), Ben: await t.phone('Ben') };
  await tv.tap('Next: how to play');
  await same(() => tv.tap('Start round 1'));
  const now = (line) => line.log.findLast((m) => m.type === 'state');
  const line = await t.until('the seeker', () => lines.find((l) => now(l)?.extra?.roles?.[now(l).you] === 's' && now(l).extra.phase === 'hide'));
  await t.until('the seeker in the house', () => hands.length === 2 && hands.every((c) => c.p));
  for (const end of [line, line.other]) {
    const send = end.send.bind(end);
    end.send = (msg) => setTimeout(send, 250, msg);
  }
  // Practicing while the others hide
  await hammer(phones[now(line).me], 10);
  await later(600);
  expect(line.log.filter((m) => m.data?.e === 'zap')).toHaveLength(2);
  expect(heard('zap'), 'on that phone and on the TV').toHaveLength(4);
});

it('a whole game with four phones: hiding, zapping, running, votes and a winner', { timeout: 90000 }, async () => {
  localStorage.setItem('prophunt-settings-v1', JSON.stringify({ map: 'house', seekers: 2, rounds: 'all', hide: 60, seek: 120, whistle: 'normal', zaps: 2 }));
  const tv = await open('/?game=prophunt', () => t.phonesOn());
  const { lines } = await import('./fake-peer.js');
  const names = ['Ana', 'Ben', 'Cleo', 'Dan'];
  const phones = [];
  for (const name of names) phones.push(await t.phone(name));
  await tv.tap('Next: how to play');
  await tv.see('2 zaps and you’re out');
  await same(() => tv.tap('Start round 1'));
  await tv.see('Pick a thing! 0 of 2 hidden');
  // Everything the TV has said to a phone, and what it said last about the game.
  const told = (i) => lines.find((l) => l.log.some((m) => m.me === names[i])).log;
  const game = () => told(0).findLast((m) => m.type === 'state').extra;
  const hand = (i) => hands.findLast((c) => phones[i].box.contains(c.stage.canvas));
  const who = (role) => names.map((_, i) => i).filter((i) => game().roles[i] === role);
  await t.until('everybody in the house', () => names.every((_, i) => hand(i)?.p));

  // ---- round 1: hide
  const [s1, s2] = who('s');
  const [h1, h2] = who('h');
  const [one, two, three] = easy(hand(h1));
  for (const [i, { thing, x, z }] of [[h1, one], [h2, two]]) {
    await goTo(hand(i), x, z);
    await later(300);
    button(phones[i], 'Turn into').click();
    await phones[i].see(`you’re ${aThing(thing.name)}`);
  }
  // Right where the seekers will start.
  const { spawn } = hand(h1).place;
  await goTo(hand(h1), spawn.x, spawn.z - 0.45);
  await phones[h1].tap('[aria-label="I\'m hidden"]');
  await tv.see('1 of 2 hidden');
  const seen = told(s1).filter((m) => m.data?.k === 'at').map((m) => [m.data.p[h1], m.data.p[h2]]);
  expect(seen.length).toBeGreaterThan(5);
  expect(seen.flat().every((p) => p === 0), 'a seeker’s phone isn’t told where they are').toBe(true);
  noises.length = 0;
  await phones[h2].tap('[aria-label="I\'m hidden"]');
  await later(4500);
  await tv.see('The hunt is on!');
  expect(heard('huntStart')).toHaveLength(1);
  expect(heard('loaded'), 'both seekers’ phones').toHaveLength(2);
  // Bug: they could start inside a hider's crate, and see right away who it was.
  for (const s of [s1, s2]) expect(Math.hypot(hand(s).p.x - hand(h1).p.x, hand(s).p.z - hand(h1).p.z)).toBeGreaterThan(0.6);
  await tv.see('2 still hidden');

  // ---- the hunt
  const zap = async (s, h) => {
    hand(s).stage.next = { who: h };
    button(phones[s], 'Zap').dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    await later(150);
  };
  // Changing takes ten seconds to come back now, but not for somebody who got zapped.
  await goTo(hand(h1), three.x, three.z);
  await later(300);
  button(phones[h1], 'Turn into').click();
  await later(1000);
  expect(hand(h1).p.kind).toBe(three.t.kind);
  await goTo(hand(h1), one.x, one.z);
  await later(300);
  expect(button(phones[h1], 'Turn into').disabled).toBe(true);
  await zap(s1, h1);
  expect(phones[h1].text()).toContain('Run! You can change right away');
  expect(phones[h1].text()).toContain('❤️🖤');
  expect(tv.text()).toContain(`⚡ ${names[h1]} got zapped!`);
  await zap(s2, h1);
  expect(phones[s2].text(), 'a moment to get away').toContain(`${names[h1]} just got zapped. Wait a second!`);
  expect(game().hits).toEqual({ [h1]: 1 });
  button(phones[h1], 'Turn into').click();
  await later(300);
  expect(hand(h1).p.kind).toBe(one.t.kind);

  await later(5000);
  await zap(s1, h1);
  expect(tv.text()).toContain(`💥 ${names[h1]} is out!`);
  await phones[h1].see(`You got zapped by ${names[s1]}`);
  await phones[h1].see('Watch the rest of the hunt');
  await tv.see('1 still hidden');
  expect(game().roles.filter((r) => r === 's'), 'nobody joins the seekers').toHaveLength(2);
  await zap(s2, h2);
  await later(5200);
  noises.length = 0;
  await zap(s2, h2);
  await later(2500);
  await tv.see('Everybody got zapped! ⚡');
  expect(heard('seekersWin')).toHaveLength(1);
  const { find, disguise, dare, survived, every } = config.points;
  expect([s1, s2].map((s) => game().gained[s])).toEqual([find, find]);

  // ---- votes
  expect([...phones[h1].box.querySelectorAll('.ph-vote button')].map((b) => b.textContent.trim()), 'not for yourself').toEqual([names[h2]]);
  for (const i of [h1, s1, s2]) await phones[i].tap(names[h2]);
  await phones[h2].tap(names[h1]);
  const first = game().scores;
  await tv.tap('Next round');
  await tv.see('Round 2 of 2');
  expect(game().scores.map((n, i) => n - first[i])).toEqual(names.map((_, i) => (i === h2 ? disguise : 0)));
  expect(who('s'), 'the others’ turn').toEqual([h1, h2].sort());

  // ---- round 2: nobody turns into anything, and time runs out
  noises.length = 0;
  await later(61000);
  expect(heard('count')).toHaveLength(5);
  await tv.see('2 still hidden');
  for (const i of [s1, s2]) expect(hand(i).p.kind, 'the nearest thing it is, then').toBeGreaterThan(0);
  await phones[s1].tap('[aria-label="Whistle now for a point"]');
  await later(121000);
  await tv.see('The hiders win! 🎉');
  expect([heard('hurry').length, heard('tick').length, heard('hidersWin').length]).toEqual([1, 10, 1]);
  const lasts = 120 / every + survived;
  expect([s1, s2].map((i) => game().gained[i])).toEqual([lasts + dare, lasts]);
  // Every 20 to 30 seconds, and every 8 to 10 in the last half minute.
  const whistles = told(h1).filter((m) => m.data?.e === 'whistle' && m.data.i === s2).length;
  expect(whistles).toBeGreaterThanOrEqual(5);
  expect(whistles).toBeLessThanOrEqual(8);

  // ---- the end
  const { scores } = game();
  const best = names.filter((_, i) => scores[i] === Math.max(...scores));
  await tv.tap('Final results');
  await tv.see(`${best.join(' & ')}`);
  await tv.see('🏆');
  for (const i of [0, 1, 2, 3]) await phones[i].see(`You finished with ${scores[i]} points`);
  await tv.tap('Play again');
  await tv.see('Round 1 of 2');
  expect(game().scores).toEqual([0, 0, 0, 0]);
});
