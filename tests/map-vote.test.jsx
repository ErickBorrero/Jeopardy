// The vote on the map in Wallflowers and Prop Hunt: three maps before every round, on the TV and on everybody's phone.
import { existsSync, readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as G from '../shared/hideseek/rules.js';
import { MAPS, someMaps } from '../shared/hideseek/index.js';
import { hasClutter } from '../games/wallflowers/place.js';

vi.mock('../shared/components/Celebration.jsx', () => ({ default: () => null })); // it needs a real canvas

describe('The rules', () => {
  const people = (n, bots = 0) => Array.from({ length: n }, (_, i) => ({ name: `Player ${i}`, bot: i >= n - bots }));
  const start = (n = 4, bots = 0) => G.startVote(G.newGame(people(n, bots), { seekers: 'auto', rounds: 'all', hide: 60, seek: 120 }), ['zoo', 'castle', 'town'], 20, 0);
  const votes = (g, ...list) => list.reduce((now, [who, k]) => G.voteMap(now, who, k, 5000), g);

  it('three different maps, never the one that was just played, and all of them get their turn', () => {
    const seen = new Set();
    for (let i = 0; i < 300; i++) {
      const maps = someMaps(3, 'castle');
      expect(new Set(maps).size).toBe(3);
      expect(maps).not.toContain('castle');
      maps.forEach((id) => seen.add(id));
    }
    expect([...seen].sort()).toEqual(Object.keys(MAPS).filter((id) => id !== 'castle').sort());
    expect(someMaps(3), 'before the first round it can be any of them').toHaveLength(3);
  });

  it('the most votes win, and the last vote of everybody counts', () => {
    const g = votes(start(), [0, 0], [1, 0], [2, 1], [0, 1]);
    expect(G.countVotes(g.ballot)).toEqual([1, 2, 0]);
    for (let i = 0; i < 20; i++) expect(G.closeVote(g, 4)).toMatchObject({ place: 'castle', ballot: { pick: 1, how: 'votes' } });
  });

  it('a tie is settled at random, only between the ones that are tied, and so is a vote without any votes', () => {
    const winners = (g) => new Set(Array.from({ length: 200 }, () => G.closeVote(g, 4)).map((o) => `${o.place} ${o.ballot.how}`));
    expect(winners(votes(start(), [0, 0], [1, 2]))).toEqual(new Set(['zoo tie', 'town tie']));
    expect(winners(start())).toEqual(new Set(['zoo nobody', 'castle nobody', 'town nobody']));
  });

  it('only people vote, only for what’s there, and only while it’s on', () => {
    const g = start(4, 2);
    for (const [who, k] of [[2, 0], [9, 0], [0, 3], [0, 'x'], [0, undefined]]) expect(G.voteMap(g, who, k)).toBe(g);
    const over = G.closeVote(g, 4);
    expect(G.voteMap(over, 0, 1)).toBe(over);
    expect(G.closeVote(over, 4), 'it can’t be counted twice').toBe(over);
  });

  it('is over early once everybody has voted, with a moment to change your mind', () => {
    const g = votes(start(4, 2), [0, 0]);
    expect(g.endsAt).toBe(20000);
    const all = votes(g, [1, 2]);
    expect(all.endsAt).toBe(6500);
    expect(G.countVotes(votes(all, [1, 0]).ballot)).toEqual([2, 0, 0]);
  });
});

it.each(Object.keys(MAPS))('there’s a picture of %s, a big one and a small one (art/maps.mjs draws them)', (id) => {
  for (const file of [`public/maps/${id}.webp`, `public/maps/small/${id}.webp`]) expect(existsSync(file), file).toBe(true);
  // And without the small things, for Wallflowers.
  if (hasClutter(id)) for (const file of [`public/maps/tidy/${id}.webp`, `public/maps/small/tidy/${id}.webp`]) expect(existsSync(file), file).toBe(true);
});

it('on a phone the vote starts below the bar with their name, which lies over the top of the page', () => {
  const css = readFileSync('shared/hideseek/mapvote.css', 'utf8');
  const [, rem] = css.match(/\n\.map-choices \{[^}]*padding-top: ([\d.]+)rem/) ?? [];
  expect(Number(rem) + 1.2, 'with the 1.2rem that .phone has: the bar is about 3.1rem high').toBeGreaterThan(3.2);
});

const GAMES = {
  Wallflowers: ['wallflowers', () => import('../games/wallflowers/WallflowersApp.jsx'), () => import('../games/wallflowers/Remote.jsx')],
  'Prop Hunt': ['prophunt', () => import('../games/prophunt/PropHuntApp.jsx'), () => import('../games/prophunt/Remote.jsx')],
};
describe.each(Object.keys(GAMES))('%s', (name) => {
  const [id, getApp, getRemote] = GAMES[name];
  let t; // the helpers in play.jsx, fresh for every test, like the game itself
  let App;
  let config;
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] }));
  afterEach(async () => {
    await t.closeAll();
    vi.useRealTimers();
  });
  async function open(address, before) {
    vi.resetModules();
    window.history.replaceState(null, '', address);
    t = await import('./play.jsx');
    await before?.();
    ({ default: App } = await getApp());
    ({ default: config } = await import(`../games/${id}/config.json`));
    return t.show(<App />);
  }
  async function together(...names) {
    // A map from when it was still picked in setup doesn't count anymore.
    localStorage.setItem(`${id}-settings-v1`, JSON.stringify({ map: 'museum', seekers: 1, rounds: 3, hide: 60, seek: 120 }));
    const tv = await open(`/?game=${id}`, () => t.phonesOn());
    const phones = [];
    for (const who of names) phones.push(await t.phone(who));
    const { lines } = await import('./fake-peer.js');
    const game = () => lines.findLast((l) => l.open && l.log.some((m) => m.type === 'state' && m.me)).log.findLast((m) => m.type === 'state').extra;
    expect(tv.text(), 'nothing to choose in setup').not.toMatch(/The big house|A different place every round/);
    await tv.tap('Next: how to play');
    await tv.see('everybody votes for one of 3 maps');
    return { tv, phones, game };
  }
  const onOffer = (screen) => [...screen.box.querySelectorAll('.map-choice')].map((b) => b.textContent.replace('✓ ', ''));
  const cards = (tv) => [...tv.box.querySelectorAll('.map-cards li')].map((li) => li.querySelector('b').firstChild.data);
  const counts = (tv) => [...tv.box.querySelectorAll('.map-count')].map((n) => Number(n.textContent));

  it('three maps before every round, the same on the TV and on every phone, and the one with the most votes is played', { timeout: 60000 }, async () => {
    const { tv, phones, game } = await together('Ana', 'Ben', 'Cleo');
    const played = [];
    const votes = async (label, round) => {
      await tv.tap(label);
      await tv.see(`Round ${round} of 3`);
      const { maps } = game().ballot;
      expect(maps).toHaveLength(3);
      expect(maps).not.toContain(played.at(-1));
      const names = maps.map((m) => MAPS[m].name);
      expect(cards(tv)).toEqual(names);
      for (const p of phones) expect(onOffer(p)).toEqual(names);
      // The pictures show the maps the way they'll be: in Wallflowers the small things are put away.
      const pictures = maps.map((m) => `/maps/small/${id === 'wallflowers' && hasClutter(m) ? 'tidy/' : ''}${m}.webp`);
      expect([...tv.box.querySelectorAll('.map-cards img')].map((i) => i.getAttribute('src'))).toEqual(pictures);
      for (const p of phones) expect([...p.box.querySelectorAll('.map-choice img')].map((i) => i.getAttribute('src'))).toEqual(pictures);

      // Ana changes her vote, and then two of the three want the last one.
      await phones[0].tap(names[0]);
      await t.until('one vote', () => counts(tv).join() === '1,0,0');
      expect(tv.text()).toContain('1 of 3 voted');
      await phones[0].tap(names[2]);
      await phones[1].tap(names[1]);
      await t.until('two votes', () => counts(tv).join() === '0,1,1');
      expect(phones[0].box.querySelector('[aria-pressed="true"]').textContent).toBe(`✓ ${names[2]}`);
      expect([...tv.box.querySelectorAll('.map-cards li')].map((li) => [...li.querySelectorAll('.map-fans span')].map((s) => s.textContent))).toEqual([[], ['Ben'], ['Ana']]);
      // The last one. Nobody has to press anything from here on.
      await phones[2].tap(names[2]);
      await tv.see(`${names[2]}!`);
      await tv.see('The most votes!');
      await phones[0].see('Your pick won!');
      expect(phones[1].text()).not.toContain('Your pick won!');
      await t.pass(config.mapVote.result * 1000 + 100);
      await t.until('the round', () => game().phase === 'hide');
      expect([game().map, game().round]).toEqual([maps[2], round]);
      played.push(maps[2]);
    };
    await votes('Start round 1', 1);
    for (const round of [2, 3]) {
      await tv.tap('Start the hunt now');
      await tv.tap('End round');
      await votes('Next round', round);
    }
    // Another game starts with a vote too.
    await tv.tap('Start the hunt now');
    await tv.tap('End round');
    await tv.tap('Final results');
    await votes('Play again', 1);
  });

  it('nobody has to wait for a phone that’s asleep: after 20 seconds it’s over, and the round starts by itself', async () => {
    const { tv, phones, game } = await together('Ana', 'Ben');
    await tv.tap('Start round 1');
    await tv.see('0 of 2 voted');
    phones[1].sleep();
    const { maps } = game().ballot;
    await phones[0].tap(MAPS[maps[1]].name);
    await tv.see('1 of 2 voted');
    expect(game().endsAt - game().startAt).toBe(config.mapVote.seconds * 1000);
    await t.pass(game().endsAt - Date.now() - 1500);
    expect(game().ballot.pick, 'not over yet').toBe(null);
    await t.pass(2000);
    await tv.see(`${MAPS[maps[1]].name}!`);
    await t.pass(config.mapVote.result * 1000 + 100);
    await t.until('the round', () => game().phase === 'hide');
    expect(game().map).toBe(maps[1]);
  });

  it('the host’s phone sees the votes and can end it, but a second tap doesn’t rush past it', async () => {
    const { tv, phones, game } = await together('Ana', 'Ben');
    const host = await t.hostPhone((await getRemote()).default);
    await host.see('Start round 1');
    // Twice, one right after the other.
    for (const key of ['Enter', 'Enter']) window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    await tv.see('Vote for a map!');
    await t.wait(100);
    expect(game().ballot.pick).toBe(null);
    await host.see('Round 1 of 3');
    const { maps } = game().ballot;
    await phones[0].tap(MAPS[maps[0]].name);
    await host.see('1 of 2 voted');
    expect([...host.box.querySelectorAll('.map-tally b')].map((b) => b.textContent)).toEqual(['1', '0', '0']);
    await host.tap('Count the votes now');
    await tv.see(`${MAPS[maps[0]].name}!`);
    await host.tap('Go now');
    await t.until('the round', () => game().phase === 'hide');
    expect(game().map).toBe(maps[0]);
  });

  it('the test screens: &demo=vote on the TV, and &demo=vote&phone for a phone', async () => {
    const tv = await open(`/?game=${id}&demo=vote`);
    await tv.see('Vote for a map!');
    expect(cards(tv)).toHaveLength(3);
    await t.closeAll();
    const phone = await open(`/?game=${id}&demo=vote&phone`);
    await phone.see('Vote for a map!');
    expect(phone.text()).toContain('Eva');
    const [, second] = onOffer(phone);
    await phone.tap(second);
    expect(phone.box.querySelector('[aria-pressed="true"]').textContent).toBe(`✓ ${second}`);
  });

  it('a TV that’s refreshed in the middle of a vote goes on with it', async () => {
    const { tv, phones, game } = await together('Ana', 'Ben');
    await tv.tap('Start round 1');
    const { maps } = game().ballot;
    await phones[0].tap(MAPS[maps[2]].name);
    await tv.see('1 of 2 voted');
    tv.close();
    const again = t.show(<App />);
    await again.see('1 of 2 voted');
    expect(cards(again)).toEqual(maps.map((m) => MAPS[m].name));
    await phones[1].tap(MAPS[maps[2]].name);
    await again.see(`${MAPS[maps[2]].name}!`);
  });

  it('on a phone by itself there’s nobody to vote with: it’s the map you picked', async () => {
    localStorage.setItem(`${id}-rules-seen`, '1');
    localStorage.setItem(`${id}-phone-choices`, JSON.stringify({ role: 'h', bots: 2, map: 'zoo' }));
    const phone = await open(`/?game=${id}&play=phone`);
    await phone.see('Where');
    await phone.tap('.phone-start-go');
    await t.until('the round', () => JSON.parse(localStorage.getItem(`${id}-save-v1-phone`))?.game.phase === 'hide');
    expect(JSON.parse(localStorage.getItem(`${id}-save-v1-phone`)).game.place).toBe('zoo');
    expect(phone.text()).not.toContain('Vote');
  });
});
