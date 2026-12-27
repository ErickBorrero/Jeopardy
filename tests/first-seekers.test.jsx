// "Who seeks first?" in Wallflowers and Prop Hunt: the host picks on the TV or on their own phone, before round 1 and
// before "Play again".
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as G from '../shared/hideseek/rules.js';

vi.mock('../shared/components/Celebration.jsx', () => ({ default: () => null })); // it needs a real canvas

const newGame = (players, settings) => G.newGame(Array.from({ length: players }, (_, i) => ({ name: `Player ${i}` })), { seekers: 'auto', rounds: 'all', hide: 60, seek: 120, ...settings });
const seekers = (g) => g.first.map((r, i) => (r === 's' ? i : -1)).filter((i) => i >= 0);

describe('The rules', () => {
  it('whoever was picked seeks first, the game picks the rest, and then everybody else gets a turn', () => {
    for (let k = 0; k < 60; k++) {
      let g = G.nextRound(G.pickFirst(newGame(6, { seekers: 2 }), 4));
      expect(seekers(g)).toContain(4);
      expect(seekers(g)).toHaveLength(2);
      while (g.round < g.rounds) g = G.nextRound({ ...g, phase: 'round' });
      expect(g.sought).toEqual([1, 1, 1, 1, 1, 1]);
    }
  });

  it('never more than there are seekers: one too many takes the place of the first one', () => {
    const pick = (g, ...list) => list.reduce(G.pickFirst, g).picked;
    expect(pick(newGame(4), 1, 3), '1 seeker').toEqual([3]);
    expect(pick(newGame(8), 1, 3, 5), '2 seekers').toEqual([3, 5]);
    expect(pick(newGame(8), 1, 3, 1), 'the same one again: not them after all').toEqual([3]);
    expect(pick(newGame(8), 1, 3, null), 'Automatic').toEqual([]);
    expect(pick(newGame(4), 4), 'nobody has that number').toEqual([]);
  });

  it('only before a game starts', () => {
    const g = G.nextRound(newGame(4));
    for (const phase of ['hide', 'seek', 'round']) expect(G.pickFirst({ ...g, phase }, 1).picked, phase).toEqual([]);
    expect(G.pickFirst({ ...g, phase: 'over' }, 1).picked).toEqual([1]);
  });
});

const GAMES = {
  Wallflowers: ['wallflowers', () => import('../games/wallflowers/WallflowersApp.jsx'), () => import('../games/wallflowers/Remote.jsx')],
  'Prop Hunt': ['prophunt', () => import('../games/prophunt/PropHuntApp.jsx'), () => import('../games/prophunt/Remote.jsx')],
};
describe.each(Object.keys(GAMES))('%s', (name) => {
  const [id, getApp, getRemote] = GAMES[name];
  let t; // the helpers in play.jsx, fresh for every test, like the game itself
  afterEach(() => t.closeAll());
  async function open(address, before) {
    vi.resetModules();
    window.history.replaceState(null, '', address);
    t = await import('./play.jsx');
    await before?.();
    const { default: App } = await getApp();
    return t.show(<App />);
  }

  it('the host picks on the TV or on their phone, and both show it', async () => {
    localStorage.setItem(`${id}-settings-v1`, JSON.stringify({ map: 'house', seekers: 1, rounds: 1, hide: 60, seek: 120 }));
    const tv = await open(`/?game=${id}`, () => t.phonesOn());
    for (const player of ['Ana', 'Ben', 'Cleo', 'Dan']) await t.phone(player);
    const host = await t.hostPhone((await getRemote()).default);
    const both = async (who) => {
      for (const screen of [tv, host]) await t.until(`only ${who} picked`, () => [...screen.box.querySelectorAll('.first-seekers [aria-pressed="true"]')].map((b) => b.textContent).join() === who);
    };
    await tv.tap('Next: how to play');
    await host.see('Who seeks first?');
    await both('🎲 Automatic');
    await tv.tap('Cleo');
    await both('Cleo');
    await host.tap('Ben');
    await both('Ben');
    await t.startRound(host, 'Start round 1');
    for (const screen of [tv, host]) await screen.see('🔎 Ben');

    // To the end of the game. Whoever has just been a seeker wouldn't be the next one, unless somebody says so.
    await host.tap('Start the hunt now');
    await host.tap('End the round');
    await host.tap('Final results');
    for (const screen of [tv, host]) await screen.see('Ana & Cleo & Dan win!');
    await both('🎲 Automatic');
    await tv.tap('Ben');
    await both('Ben');
    await t.startRound(host, 'Play again');
    for (const screen of [tv, host]) await screen.see('🔎 Ben');
  });

  it('doesn’t ask when you play right on a phone, because "Hide" or "Seek" was the first question there', async () => {
    const phone = await open(`/?game=${id}&play=phone`);
    await phone.tap('.phone-start-go');
    await phone.see('Start round 1');
    expect(phone.text()).not.toContain('Who seeks first?');
  });
});
