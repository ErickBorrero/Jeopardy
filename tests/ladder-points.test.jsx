// Word Ladder's points (Erick, 2026-12-27). Only the last word used to score, so whoever did all the work could end up with
// nothing. In Take turns every word that gets closer earns points now, and the last one extra. The host can give whoever is up a
// hint for 20 points: which letter to change. Teams of two are gone, because partners kept getting in each other's way.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import LadderApp from '../games/ladder/LadderApp.jsx';
import LadderRemote from '../games/ladder/Remote.jsx';
import config from '../games/ladder/config.json';
import { loadPairs, makePair, pools } from '../games/ladder/content.js';
import { COUNTDOWN_MS, gameDone, openSaved, publicView, reduce, startGame, wayOn, wordsOf } from '../games/ladder/game.js';
import { neighbors } from '../games/ladder/words.js';
import { lines } from './fake-peer.js';
import { CLOCK, closeAll, dice, freeze, hostPhone, pass, phone, phonesOn, show, until, wait } from './play.jsx';

// The pretend browser has no canvas for the confetti.
vi.mock('../shared/components/Celebration.jsx', () => ({ default: () => null }));

const PLAYERS = ['Ava', 'Ben', 'Cleo'].map((name) => ({ name }));
let now = 1000;
const act = (g, type, more) => freeze(reduce(g, { type, now, ...more }));
function round(g, pair) {
  const next = act(g, 'startRound', { pair });
  now += COUNTDOWN_MS;
  return next;
}
const begin = (from, to, opts) => round(freeze(startGame({ teams: PLAYERS, cfg: config, ...opts })), makePair(from, to, opts?.set ?? 'adults'));
// Whoever is up plays these words.
const say = (g, ...words) => words.reduce((x, word) => act(x, 'play', { team: x.turns.turn, word }), g);
const scores = (g) => g.teams.map((t) => t.score);
const earned = (g) => g.turns.words.map((w) => w.pts);

beforeAll(loadPairs);

describe('Word Ladder’s points in Take turns', () => {
  it('whoever does the work gets the points, also when somebody else plays the last word', () => {
    // Ava gets closer every time. Ben only plays words that don't, until the last one is right in front of him.
    let g = begin('COLD', 'WARM', { teams: PLAYERS.slice(0, 2) });
    g = say(g, 'CORD', 'CORE', 'CARE', 'WARE', 'WARM');
    expect(earned(g)).toEqual([undefined, 50, 0, 50, 50, 100]);
    expect(g.result).toMatchObject({ reason: 'win', team: 0, points: 100, earned: [200, 50] });
    g = begin('COLD', 'WARM', { teams: PLAYERS.slice(0, 2) });
    g = say(g, 'CORD', 'CORK', 'WORK', 'WORE', 'WARE', 'WARM');
    expect(g.result.team).toBe(1);
    expect(scores(g)[0]).toBeGreaterThan(scores(g)[1]);
  });

  it('every step on the way that the game itself shows gets closer, for all the built-in pairs, both ways', () => {
    const wrong = [];
    for (const set of ['adults', 'kids'])
      for (const { from, to, path, par } of pools[set])
        for (const way of [path, [...path].reverse()]) {
          const g = say(begin(way[0], way.at(-1), { set, overtime: false }), ...way.slice(1));
          if (g.result?.reason !== 'win' || g.result.earned.reduce((a, b) => a + b) !== (par + 1) * 50) wrong.push(`${from} ${to}: ${earned(g)}`);
        }
    expect(wrong).toEqual([]);
  });

  it('a shortcut over a rare word counts too', () => {
    // With everyday words this one takes 7 steps, and with all the words the game knows fewer.
    const pair = pools.adults.map((p) => ({ p, way: rareWay(p) })).find(({ p, way }) => way.length < p.path.length - 1);
    const g = say(begin(pair.p.from, pair.p.to, { overtime: false }), ...pair.way.slice(1));
    expect(earned(g).slice(1, -1).every((n) => n === 50), `${pair.way}: ${earned(g)}`).toBe(true);
  });

  it('a word that doesn’t count, a pass and running out of time cost nothing', () => {
    let g = say(begin('COLD', 'WARM'), 'CORD');
    const before = scores(g);
    g = say(g, 'CXRD');
    expect(g.turns.last.why).toBe('unknown');
    g = act(g, 'pass', { team: 1 });
    now += 61000;
    g = act(g, 'tick');
    expect(g.turns.last).toMatchObject({ team: 2, time: true });
    expect(scores(g)).toEqual(before);
  });

  it('in a turn of several steps, going away and coming back earns nothing', () => {
    let g = say(begin('COLD', 'WARM', { overtime: false }), 'CORD', 'CARD');
    // Cleo passes, so Ava has two steps. CART is no closer to WARM than CARD was, and WART is.
    g = act(g, 'pass', { team: 2 });
    expect(g.turns).toMatchObject({ turn: 0, steps: 2 });
    expect(earned(say(g, 'CART', 'WART')).slice(-2)).toEqual([0, 50]);
    // WARD is one step from WARM. WAND is three steps away and WANE two: closer than WAND, but not than WARD.
    g = say(begin('COLD', 'WARM', { overtime: false }), 'CORD', 'WORD', 'WARD');
    g = act(g, 'pass', { team: 0 });
    expect(earned(say(g, 'WAND', 'WANE')).slice(-2)).toEqual([0, 0]);
    // The next player gets points for the same word, because their turn begins at WAND.
    g = say(begin('COLD', 'WARM', { overtime: false }), 'CORD', 'WORD', 'WARD', 'WAND', 'WANE');
    expect(earned(g).slice(-2)).toEqual([0, 50]);
  });

  it('a ladder that nobody finishes: the points for its words stay', () => {
    let g = say(begin('COLD', 'WARM'), 'CORD', 'CARD');
    g = act(g, 'stopRound');
    expect(g.result).toMatchObject({ reason: 'stopped', team: null, points: 0, earned: [50, 50, 0] });
    expect(scores(g)).toEqual([50, 50, 0]);
    g = say(round(g, makePair('LEAD', 'GOLD', 'adults')), 'LOAD');
    for (let i = 0; i < 6; i++) g = act(g, 'pass', { team: g.turns.turn });
    expect(g.result).toMatchObject({ reason: 'passes', earned: [0, 50, 0] });
    expect(scores(g)).toEqual([50, 100, 0]);
  });

  it('reaching the goal in the middle of a ladder: it’s played to its end, and whoever is alone in front wins', () => {
    let g = begin('COLD', 'WARM', { goal: 100, teams: PLAYERS.slice(0, 2) });
    g = freeze({ ...g, teams: g.teams.map((t, i) => ({ ...t, score: [50, 0][i] })) });
    expect(publicView(g).final).toBe(false);
    g = say(g, 'CORD');
    expect([g.phase, scores(g), publicView(g).final]).toEqual(['turns', [100, 0], true]);
    // Ben catches up on the way, and then there's another ladder.
    g = say(g, 'CARD', 'WARD', 'WARM');
    expect([g.phase, scores(g), gameDone(g), publicView(g).tied]).toEqual(['roundOver', [150, 150], false, [0, 1]]);
    g = round(g, makePair('COLD', 'WARM', 'adults'));
    g = say(g, 'CORD');
    g = act(g, 'stopRound');
    expect([scores(g), gameDone(g), publicView(g).tied]).toEqual([[150, 200], true, null]);
    expect(act(g, 'finish').phase).toBe('over');
  });

  it('a race and solo score as before', () => {
    let g = begin('COLD', 'WARM', { mode: 'race' });
    for (const word of ['CORD', 'CARD', 'WARD']) g = act(g, 'play', { team: 1, word });
    g = act(g, 'play', { team: 0, word: 'CORD' });
    expect(scores(g)).toEqual([0, 0, 0]);
    g = act(g, 'play', { team: 1, word: 'WARM' });
    expect([scores(g), g.result.points]).toEqual([[0, 100, 0], 100]);
    g = begin('COLD', 'WARM', { mode: 'solo', teams: [{ name: 'Ava' }] });
    for (const word of ['CORD', 'CARD', 'WARD', 'WARM']) g = act(g, 'play', { team: 0, word });
    expect([scores(g), g.result.stars]).toEqual([[300], 3]);
  });
});

describe('Word Ladder’s hint in Take turns', () => {
  it('shows which letter to change for 20 points, and changing that one gets closer', () => {
    for (const set of ['adults', 'kids'])
      for (const { from, to, path } of pools[set]) {
        const g = act(begin(from, to, { set }), 'hint', { team: 0 });
        expect([g.turns.hint, scores(g)]).toEqual([[...from].findIndex((c, i) => c !== path[1][i]), [-20, 0, 0]]);
        expect(scores(say(g, path[1]))[0]).toBe(30);
      }
  });

  it('one for each word, only for whoever is up, and gone when the turn is', () => {
    let g = begin('COLD', 'WARM');
    for (const team of [1, 2, NaN]) expect(act(g, 'hint', { team })).toBe(g);
    g = act(g, 'hint', { team: 0 });
    expect(act(g, 'hint', { team: 0 })).toBe(g);
    // A word that doesn't count doesn't take it away.
    g = say(g, 'CXLD');
    expect(g.turns.hint).not.toBeNull();
    g = act(g, 'pass', { team: 0 });
    expect([g.turns.hint, scores(g)]).toEqual([null, [-20, 0, 0]]);
    // Ben has two steps now, and can have a hint for each.
    g = act(g, 'hint', { team: 1 });
    g = say(g, 'CORD');
    expect([g.turns.turn, g.turns.hint]).toEqual([1, null]);
    g = act(g, 'hint', { team: 1 });
    expect([g.turns.hint, scores(g)]).toEqual([expect.any(Number), [-20, 10, 0]]);
  });

  it('not before "go", not during a pause, and no points off when there’s no way on', () => {
    const early = act(freeze(startGame({ teams: PLAYERS, cfg: config })), 'startRound', { pair: makePair('COLD', 'WARM', 'adults') });
    expect(act(early, 'hint', { team: 0 })).toBe(early);
    now += COUNTDOWN_MS;
    const paused = act(early, 'pause');
    expect(act(paused, 'hint', { team: 0 })).toBe(paused);
    const stuck = freeze({ ...early, pair: { ...early.pair, to: 'QXZJ' } });
    expect(wayOn(stuck, wordsOf(stuck.turns))).toBeNull();
    expect(act(stuck, 'hint', { team: 0 })).toBe(stuck);
  });
});

it('Word Ladder, 60 games at random: the scores are always what the words earned, minus the hints', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const roll = dice(seed);
    const pick = (list) => list[Math.floor(roll() * list.length)];
    const teams = Array.from({ length: 2 + (seed % 7) }, (_, i) => ({ name: `P${i}` }));
    let g = freeze(startGame({ teams, cfg: config, goal: pick([300, 500]), set: pick(['adults', 'kids']) }));
    let want = teams.map(() => 0);
    let ladders = 0;
    while (g.phase !== 'over') {
      expect(ladders++).toBeLessThan(60);
      g = round(g, pick(pools[g.set]));
      const start = scores(g);
      while (g.phase === 'turns') {
        const team = g.turns.turn;
        const used = wordsOf(g.turns);
        if (roll() < 0.1) {
          if (g.turns.hint == null) want[team] -= 20;
          g = act(g, 'hint', { team });
        }
        const way = wayOn(g, used);
        const near = neighbors(used.at(-1), 'common').filter((w) => !used.includes(w));
        const word = roll() < 0.6 || !near.length ? way[1] : pick(near);
        if (roll() < 0.05) g = act(g, 'pass', { team });
        else {
          g = act(g, 'play', { team, word });
          want[team] += g.turns.words.at(-1).pts;
        }
        expect(scores(g)).toEqual(want);
        expect(g.turns.words.slice(1).every((w) => [0, 50, 100].includes(w.pts))).toBe(true);
      }
      expect(g.result.earned).toEqual(want.map((n, i) => n - start[i]));
      if (gameDone(g)) {
        const top = Math.max(...want);
        expect([top >= g.goal, want.filter((n) => n === top).length]).toEqual([true, 1]);
        g = act(g, 'finish');
      }
    }
  }
});

// The shortest way with all the words the game knows.
function rareWay({ from, to }) {
  const cameFrom = new Map([[from, null]]);
  for (const w of cameFrom.keys())
    for (const x of neighbors(w))
      if (!cameFrom.has(x)) {
        cameFrom.set(x, w);
        if (x === to) {
          const way = [];
          for (let y = to; y; y = cameFrom.get(y)) way.unshift(y);
          return way;
        }
      }
  return null;
}

describe('Word Ladder’s points and hint on the screens', () => {
  const SAVE = 'ladder-save-v1';
  const saved = () => JSON.parse(localStorage.getItem(SAVE));
  const settings = (s) => localStorage.setItem('ladder-settings-v1', JSON.stringify({ mode: 'turns', level: '1', turnSecs: 0, goal: 1000, ...s }));
  const text = (box, selector) => [...box.querySelectorAll(selector)].map((el) => el.textContent.trim());
  const buttons = (p) => text(p.box, 'button');
  beforeEach(async () => {
    // Time passes as usual, but 3, 2, 1, go can be skipped.
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: CLOCK });
    await phonesOn();
  });
  afterEach(async () => {
    await closeAll();
    vi.useRealTimers();
    localStorage.clear();
  });

  // Everybody joins with their phone.
  async function game(names, s) {
    settings(s);
    const tv = show(<LadderApp />);
    const phones = [];
    for (const n of names) phones.push(await phone(n));
    await tv.see(`Phones (${names.length})`);
    await wait(50);
    await tv.tap('Start the game');
    await until('the game', () => saved()?.phase === 'intro');
    expect(saved().teams.map((t) => t.name)).toEqual(names);
    return { tv, phones };
  }
  async function ladder(tv) {
    await tv.tap(/first two words|Next two words|One more ladder/);
    await until('the ladder', () => saved().phase === 'turns');
    await pass(COUNTDOWN_MS + 200);
    return wayOn(saved(), [saved().pair.from]);
  }
  // A word, sent the way a phone sends it.
  const lineOf = (name) => lines.findLast((l) => l.open && l.log.some((m) => m.me === name));
  async function send(name, action, arg) {
    const n = Math.random();
    const line = lineOf(name);
    line.send({ type: 'player', action, arg, n });
    await until(`the TV to hear "${action}" from ${name}`, () => line.other.log.some((m) => m.n === n));
    await wait(30);
  }

  it('the points show up on the TV and on the phones as they’re earned, and Undo takes them back', async () => {
    const { tv, phones } = await game(['Ava', 'Ben']);
    const [ava, ben] = phones;
    await ava.see('Every word that gets closer to the last one earns 50 points, and landing on it earns 50 more!');
    await tv.see('50 points for every word that gets closer to the last one, and 50 extra for landing on it.');
    const path = await ladder(tv);
    await tv.see('Closer +50 · Last word +100');

    await send('Ava', 'play', path[1]);
    await tv.see(`Ava played ${path[1]} +50`);
    await ava.see(`You played ${path[1]} +50`);
    await ben.see(`Ava played ${path[1]} +50`);
    expect(text(tv.box, '.ld-score')).toEqual(['Ava50+50', 'Ben0']);
    expect(text(tv.box, '.ld-pts')).toEqual(['+50']);
    await ava.see('50 pts');

    await tv.tap('Undo');
    expect(text(tv.box, '.ld-score')).toEqual(['Ava0', 'Ben0']);
    await ava.see('Your turn!');
    await ava.see('0 pts');

    for (let i = 1; i < path.length; i++) await send(['Ben', 'Ava'][i % 2], 'play', path[i]);
    await tv.see('finished it!');
    await tv.see('+100 points for the last word');
    const total = text(tv.box, '.ld-earned li');
    expect(total).toHaveLength(2);
    for (const p of phones) expect(text(p.box, '.ld-earned li')).toEqual(total);
    expect(saved().teams.map((t) => t.score).reduce((a, b) => a + b)).toBe(path.length * 50);
  });

  // 2026-12-31: on some ladders every word gets closer (CLIMB to SLIDE). When the dice picked one of those, this check played
  // "undefined" and stopped a deploy. So the ladder has to be one with a word that doesn't.
  it('a word that gets no closer says so', async () => {
    const noCloser = ({ from, to }) => {
      const g = begin(from, to, { teams: PLAYERS.slice(0, 2) });
      return neighbors(from, 'common').find((w) => say(g, w).turns.last?.pts === 0);
    };
    const { tv, phones } = await game(['Ava', 'Ben']);
    const all = [...pools.adults];
    // The game may turn a ladder around, so both ways.
    const good = all.filter((p) => noCloser(p) && noCloser({ from: p.to, to: p.from }));
    pools.adults.splice(0, all.length, ...good);
    expect(pools.adults.length).toBeGreaterThan(0);
    expect(pools.adults.length, 'every ladder has one now, so the dice can pick any').toBeLessThan(all.length);
    await ladder(tv);
    pools.adults.splice(0, pools.adults.length, ...all);
    const away = noCloser(saved().pair);
    expect(away, `a word that gets no closer from ${saved().pair.from} to ${saved().pair.to}`).toBeTruthy();
    await send('Ava', 'play', away);
    await tv.see(`Ava played ${away}. It’s no closer, so no points.`);
    await phones[0].see(`You played ${away}. It’s no closer, so no points.`);
    expect(text(tv.box, '.ld-score')).toEqual(['Ava0', 'Ben0']);
  });

  it('a hint from the host’s phone: whoever is up sees which letter, on their phone and the TV, and it costs 20 points', async () => {
    const { tv, phones } = await game(['Ava', 'Ben']);
    const [ava, ben] = phones;
    const host = await hostPhone(LadderRemote);
    const path = await ladder(tv);
    const slot = [...path[0]].findIndex((c, i) => c !== path[1][i]);
    const nth = ['1st', '2nd', '3rd', '4th', '5th'][slot];
    // Players can't take one themselves, also not a phone that sends it anyway.
    for (const p of phones) expect(buttons(p).filter((b) => /hint|which letter/i.test(b))).toEqual([]);
    await send('Ava', 'hint');
    expect(saved().turns.hint).toBeNull();

    await host.tap('Show Ava which letter to change (−20)');
    await until('the hint', () => saved().turns.hint === slot);
    await tv.see(`Ava: change the ${nth} letter −20`);
    await ava.see(`Change the ${nth} letter −20`);
    await ben.see(`Ava: change the ${nth} letter −20`);
    for (const s of [tv, ava, ben]) {
      const tiles = [...s.box.querySelectorAll('.ld-word .ld-tile')].filter((x) => x.classList.contains('hint'));
      expect(tiles.map((x) => x.textContent.trim())).toEqual([path[0][slot]]);
    }
    // On Ava's phone that letter is picked already, and what to change it to isn't said anywhere.
    await until('the letter', () => [...ava.box.querySelectorAll('.ld-pick .ld-tile')].findIndex((b) => b.classList.contains('at')) === slot);
    for (const s of [tv, ava, ben]) expect(s.text()).not.toContain(path[1]);
    expect(text(tv.box, '.ld-score')).toEqual(['Ava−20−20', 'Ben0']);
    await host.see(`Ava can see it’s the ${nth} letter`);
    expect([...host.box.querySelectorAll('button')].find((b) => b.textContent.includes('can see')).disabled).toBe(true);

    await send('Ava', 'play', path[1]);
    await tv.see('Ben is up');
    expect(tv.box.querySelector('.ld-tile.hint')).toBeNull();
    expect(saved().teams.map((t) => t.score)).toEqual([30, 0]);
    await host.see('Show Ben which letter to change (−20)');
  });

  it('a hint from the TV, and Undo gives the points back', async () => {
    const { tv } = await game(['Ava', 'Ben']);
    await ladder(tv);
    await tv.tap('Hint: which letter? (−20)');
    await until('the hint', () => saved().turns.hint != null);
    expect(saved().teams[0].score).toBe(-20);
    expect([...tv.box.querySelectorAll('button')].find((b) => b.textContent.includes('Hint: which')).disabled).toBe(true);
    await tv.tap('Undo');
    await until('the points back', () => saved().teams[0].score === 0);
    expect(saved().turns.hint).toBeNull();
  });

  it('level at the goal: the TV, the phones and the host say that one more ladder decides it', async () => {
    const { tv, phones } = await game(['Ava', 'Ben'], { goal: 300 });
    const host = await hostPhone(LadderRemote);
    await ladder(tv);
    // As if Ava and Ben had 300 each.
    const g = { ...saved(), teams: saved().teams.map((t) => ({ ...t, score: 300 })) };
    tv.close();
    localStorage.setItem(SAVE, JSON.stringify(g));
    const again = show(<LadderApp />);
    await again.see('🏁 Last ladder');
    await again.tap('Skip this ladder');
    for (const s of [again, ...phones, host]) await s.see('Ava and Ben are level at the top, so one more ladder decides it!');
    await host.tap('One more ladder');
    await until('another ladder', () => saved().phase === 'turns');
  });

  it('no teams anymore: a TV that remembers "teams" opens with players, and every phone is one of them', async () => {
    settings({ who: 'teams' });
    const tv = show(<LadderApp />);
    await tv.see('Who’s playing?');
    expect([...tv.box.querySelectorAll('.team-row input')].map((i) => i.value)).toEqual(['Player 1', 'Player 2']);
    const phones = [];
    for (const n of ['Ava', 'Ben', 'Cleo']) phones.push(await phone(n));
    await tv.see('📱 Cleo');
    expect(tv.text()).not.toMatch(/teams?\b/i);
    await tv.tap('Start the game');
    await tv.see('How to play');
    expect(saved().teams.map((t) => t.name)).toEqual(['Ava', 'Ben', 'Cleo']);
    expect(tv.text()).not.toMatch(/teams?\b|partner/i);
    for (const p of phones) {
      await p.see('Take turns changing one letter');
      expect(p.text()).not.toMatch(/teams?\b|partner/i);
      expect(buttons(p)).toEqual(['Change player']);
    }
  });

  it('a game from before the change, with teams of two, still opens and goes on with the new points', async () => {
    const pair = makePair('COLD', 'WARM', 'adults');
    const words = [{ w: 'COLD', by: null }, { w: 'CORD', by: 0, who: 'Ava' }];
    const old = {
      v: 1, mode: 'turns', set: 'adults', level: 'mixed', letters: 0, goal: 1000, turnSecs: 0, raceSecs: 180, rounds: 5, overtime: true,
      cfg: { points: [100, 200, 300], wrongLockMs: 1500, hintLockMs: 10000 },
      teams: [{ name: 'Ava & Ben', members: ['Ava', 'Ben'], score: 100, goes: 1 }, { name: 'Cleo', members: ['Cleo'], score: 0, goes: 0 }],
      round: 2, phase: 'turns', pair, value: 100, startsAt: 1, endsAt: null, pausedAt: null,
      turns: { words, turn: 1, steps: 1, passes: 0, last: { team: 0, word: 'CORD', ok: true, id: 3 } },
      runs: null, accepted: [], result: null, played: [pair.id], seq: 4,
    };
    localStorage.setItem(SAVE, JSON.stringify(old));
    const tv = show(<LadderApp />);
    await tv.see('Cleo is up');
    const [ava, ben, cleo] = [await phone('Ava', { late: true }), await phone('Ben', { late: true }), await phone('Cleo', { late: true })];
    for (const p of [ava, ben]) await p.tap('Ava & Ben');
    await cleo.tap(/^Cleo$/);
    await cleo.see('Your turn!');
    for (const p of [ava, ben]) await p.see('Ava & Ben · 100 pts');
    expect(ben.text()).not.toContain('Another phone');
    await send('Cleo', 'play', 'CARD');
    await tv.see('Cleo played CARD +50');
    await tv.tap('Hint: which letter?');
    for (const p of [ava, ben]) await p.see('80 pts');
    await send('Ben', 'play', 'WARD');
    await send('Cleo', 'play', 'WARM');
    await tv.see('Cleo finished it!');
    expect(saved().teams.map((t) => t.score)).toEqual([130, 150]);

    // One that was between two ladders, where nobody had points for their words yet.
    await closeAll();
    await phonesOn();
    localStorage.setItem(SAVE, JSON.stringify({ ...old, phase: 'roundOver', result: { reason: 'passes', team: null, points: 0 } }));
    const between = show(<LadderApp />);
    await between.see('Nobody scores this one.');
    expect(openSaved(old, config).cfg).toMatchObject({ closer: 50, finish: 50, hintCost: 20, hintLockMs: 10000 });
  });

  it('a race with ten phones: a lane for everybody, in two rows, and their own color', async () => {
    const names = ['Ava', 'Ben', 'Cleo', 'Dan', 'Eva', 'Finn', 'Gus', 'Hope', 'Ian', 'Jo'];
    const { tv, phones } = await game(names, { mode: 'race' });
    await phones[9].see('Everybody gets the same two words.');
    await tv.tap('Show the first two words');
    await until('the race', () => saved().phase === 'race');
    await pass(COUNTDOWN_MS + 200);
    expect(text(tv.box, '.ld-lane b')).toEqual(names);
    expect(tv.box.querySelector('.ld-lanes').style.getPropertyValue('--cols')).toBe('5');
    expect(new Set([...tv.box.querySelectorAll('.ld-lane')].map((l) => l.style.getPropertyValue('--who'))).size).toBe(10);
    const { path, level } = saved().pair;
    for (const word of path.slice(1)) await send('Jo', 'play', word);
    await tv.see('Jo got there first!');
    expect(saved().teams.map((t) => t.score)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, level * 100]);
    expect(tv.box.querySelectorAll('.ld-ladders .ld-panel')).toHaveLength(10);
  });
});
