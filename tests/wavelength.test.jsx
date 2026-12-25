// Wavelength: the points, the family dial, the deck, who gets to see the target, and a whole game on the TV with three
// phones.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import WavelengthApp from '../games/wavelength/WavelengthApp.jsx';
import cards from '../games/wavelength/cards.json';
import soloClues from '../games/wavelength/solo-clues.json';
import { bestFor, config, loadCards, pickCard, randomTarget, saveScore, setPools } from '../games/wavelength/content.js';
import { complete, familyDial, pointsFor, publicView, ratingFor, reduce, setOf, startGame, zonesFor } from '../games/wavelength/game.js';
import { lines } from './fake-peer.js';
import { closeAll, dice, freeze, key, phone, phonesOn, show, until } from './play.jsx';

// The pretend browser has no canvas for confetti.
vi.mock('../shared/components/Celebration.jsx', () => ({ default: () => null }));

// Mom is the first hinter, then Dad, Ava and Sam.
const PLAYERS = ['Mom', 'Dad', 'Ava', 'Sam'].map((name) => ({ name }));
const [MOM, DAD, AVA, SAM] = [0, 1, 2, 3];
const T0 = 1_000_000;
const run = (g, ...actions) => actions.reduce((s, a) => freeze(reduce(s, { now: T0, ...(typeof a === 'string' ? { type: a } : a) })), g);
const start = (options) => startGame({ players: PLAYERS, ...options });
const deal = (target = 50, more) => ({ type: 'deal', spectrum: { id: 'temperature', left: 'Cold', right: 'Hot', set: 'standard' }, target, ...more });
const mark = (player, value) => ({ type: 'mark', player, value });
const nudge = (delta) => ({ type: 'nudge', delta });
const setDial = (value) => ({ type: 'setDial', value });
// One card, from the deal to the reveal. off: how far from the target the dial ends up.
const card = (g, off = 0) => run(g, deal(50), 'clue', setDial(50 + off), 'lock', 'reveal');
const [BULLSEYE, CLOSE, NEAR, MISS] = [0, 5, 9, 40];

describe('Wavelength: the points', () => {
  const sizes = Object.values(config.bandWidths);

  it('4 for a bullseye, then 3, then 2, then nothing, the same on both sides, for every target size', () => {
    for (const w of sizes) {
      const off = [0, w / 2, w / 2 + 0.1, w * 1.5, w * 1.5 + 0.1, w * 2.5, w * 2.5 + 0.1];
      for (const side of [-1, 1]) expect(off.map((d) => pointsFor(50 + side * d, 50, w)), `${w} wide`).toEqual([4, 4, 3, 3, 2, 2, 0]);
    }
  });

  it('a wider target is easier to hit', () => {
    // Normal, wide and extra wide, with the dial a little and a bit more next to it.
    const points = (off) => [4, 5, 6].map((band) => card(start({ band }), off).round.points);
    expect([points(2.2), points(3)]).toEqual([[3, 4, 4], [3, 3, 4]]);
  });

  it('are what the colors on the dial say, also at the very ends', () => {
    const wrong = [];
    for (const w of sizes)
      for (let t = 50; t <= 950; t += 7) {
        const target = t / 10;
        const zones = zonesFor(target, w);
        if (zones.some((z) => z.from < 0 || z.to > 100)) wrong.push(`target ${target}: colors next to the dial`);
        for (let dial = 0; dial <= 100; dial += 0.5) {
          const color = Math.max(0, ...zones.filter((z) => dial > z.from - 1e-6 && dial < z.to + 1e-6).map((z) => z.points));
          if (pointsFor(dial, target, w) !== color) wrong.push(`target ${target}, dial ${dial}: looks like ${color}`);
        }
      }
    expect(wrong).toEqual([]);
  });
});

describe('Wavelength: the family dial', () => {
  it('is the average of the markers, and the hinter doesn’t get one', () => {
    const g = run(start(), deal(), mark(DAD, 20), mark(AVA, 40));
    expect(familyDial(g)).toBe(30);
    expect(familyDial(run(g, mark(SAM, 45)))).toBe(35);
    expect(familyDial(run(g, mark(DAD, 61)))).toBe(50.5);
    expect(run(g, mark(MOM, 99)), 'the hinter').toBe(g);
  });

  it('is moved by the host as long as there are no markers', () => {
    const g = run(start(), deal());
    expect(familyDial(g), 'it starts in the middle').toBe(50);
    const moved = run(g, nudge(5), 'clue', nudge(-2));
    expect(familyDial(moved)).toBe(53);
    expect([nudge(-99), nudge(99), setDial(12.34)].map((a) => familyDial(run(moved, a)))).toEqual([0, 100, 12.3]);
    const marked = run(moved, mark(DAD, 80), nudge(5));
    expect(familyDial(marked)).toBe(80);
    expect(familyDial(run(marked, 'clearMarkers')), 'the markers are cleared').toBe(58);
  });

  it('when the host clears the markers, the phones notice every time', () => {
    // A phone takes its own marker away when this number changes.
    const clears = (...steps) => publicView(run(start(), deal(), mark(DAD, 80), ...steps)).round.clears;
    const seen = [clears(), clears('clearMarkers'), clears('clearMarkers', 'clue', mark(DAD, 70), 'clearMarkers')];
    expect(new Set(seen).size, seen.join()).toBe(3);
  });

  it('markers can move from the deal until it’s locked, and never off the dial', () => {
    const g = run(start(), deal(), mark(DAD, 120), 'clue', mark(AVA, -5), mark(SAM, 33.333));
    expect(g.round.markers).toEqual({ [DAD]: 100, [AVA]: 0, [SAM]: 33.3 });
    for (const a of [mark(DAD, 'left'), mark(4, 50), mark(-1, 50), setDial('left')]) expect(run(g, a), `${a.player}, ${a.value}`).toBe(g);
    for (const there of [start(), run(g, 'lock'), run(g, 'lock', 'reveal'), run(g, 'end')])
      for (const a of [mark(DAD, 20), nudge(5), setDial(5), { type: 'clearMarkers' }]) expect(run(there, a), `${there.phase}: ${a.type}`).toBe(there);
  });
});

describe('Wavelength: “I’m happy with this”', () => {
  const PHONES = [MOM, DAD, AVA]; // Sam has none
  const happy = (player, on) => ({ type: 'ready', player, on, waitFor: PHONES });
  const guessing = () => run(start(), deal(), 'clue', mark(DAD, 20), mark(AVA, 30));

  it('the dial locks when everybody with a phone is happy. It doesn’t wait for the hinter, or for players without one', () => {
    const one = run(guessing(), happy(DAD));
    expect(one.phase).toBe('guess');
    const both = run(one, happy(AVA));
    expect([both.phase, both.round.dial]).toEqual(['locked', 25]);
  });

  it('moving your marker or tapping again takes it back', () => {
    for (const a of [mark(DAD, 21), mark(DAD, 20), happy(DAD, false)]) {
      const g = run(guessing(), happy(DAD), a, happy(AVA));
      expect([g.phase, g.round.ready]).toEqual(['guess', { [AVA]: true }]);
    }
  });

  it('it doesn’t count before the clue, without a marker, or from the hinter', () => {
    const thinking = run(start(), deal(), mark(DAD, 20));
    expect(run(thinking, happy(DAD))).toBe(thinking);
    const g = guessing();
    for (const p of [SAM, MOM]) expect(run(g, happy(p)), PLAYERS[p].name).toBe(g);
  });

  it('after “Unlock” the markers are still there, and everybody has to say it again', () => {
    const g = run(guessing(), happy(DAD), happy(AVA), 'unlock');
    expect([g.phase, g.round.dial, g.round.ready, familyDial(g)]).toEqual(['guess', null, {}, 25]);
    expect(run(g, happy(DAD)).phase).toBe('guess');
  });
});

describe('Wavelength: the clock', () => {
  const tick = (seconds) => ({ type: 'tick', now: T0 + seconds * 1000 });

  it('starts with the clue, and locks the dial where it is when it runs out', () => {
    const thinking = run(start({ timer: 60 }), deal(), mark(DAD, 30));
    expect(run(thinking, tick(999)), 'the hinter can take all the time in the world').toBe(thinking);
    const g = run(thinking, { type: 'clue', now: T0 + 5000 });
    expect(run(g, tick(64.9))).toBe(g);
    const out = run(g, tick(65));
    expect([out.phase, out.round.dial]).toEqual(['locked', 30]);
    const open = run(out, 'unlock');
    expect(run(open, tick(999)), 'after “Unlock” there’s no hurry anymore').toBe(open);
  });

  it('without a timer nobody runs out of time', () => {
    const g = run(start(), deal(), 'clue');
    expect(run(g, tick(99999))).toBe(g);
  });
});

describe('Wavelength: the deck', () => {
  it('every card has another hinter, all around the table, and the game ends after the last one', () => {
    let g = start({ deck: 5, bonus: false });
    const seen = [];
    for (const off of [CLOSE, BULLSEYE, NEAR, MISS, CLOSE]) {
      expect(run(g, 'finish'), 'not yet').toBe(g);
      g = card(g, off);
      seen.push([g.card, g.hinter, g.round.points, g.score]);
    }
    expect(seen).toEqual([[1, MOM, 3, 3], [2, DAD, 4, 7], [3, AVA, 2, 9], [4, SAM, 0, 9], [5, MOM, 3, 12]]);
    expect(run(g, deal()), 'there are no cards left').toBe(g);
    expect(run(g, 'finish').phase).toBe('over');
  });

  it('a card counts once: no reveal before it’s locked, and not a second one', () => {
    const g = run(start(), deal(), 'clue');
    expect(run(g, 'reveal')).toBe(g);
    const shown = run(g, 'lock', 'reveal');
    for (const a of ['reveal', 'lock', 'unlock', 'clue']) expect(run(shown, a), a).toBe(shown);
  });

  it('a bullseye earns a bonus card, also with the last card and with a bonus card, unless that’s turned off', () => {
    let g = card(card(start({ deck: 2 }), MISS));
    expect([g.card, g.total, g.round.bonusCard]).toEqual([2, 3, true]);
    g = card(g);
    expect([g.card, g.total, g.bullseyes, g.score]).toEqual([3, 4, 2, 8]);
    g = card(g, CLOSE);
    expect([g.card, g.total, g.round.bonusCard, run(g, 'finish').phase]).toEqual([4, 4, false, 'over']);
    const off = card(start({ deck: 1, bonus: false }));
    expect([off.score, off.bullseyes, off.total, off.round.bonusCard]).toEqual([4, 1, 1, false]);
  });

  it('“New card” keeps the hinter, “Next hinter” gives the card to somebody else, and both start it over', () => {
    const g = run(card(start(), CLOSE), deal(20), nudge(9), 'clue', mark(AVA, 70), { type: 'ready', player: AVA });
    const other = { spectrum: { id: 'size', left: 'Tiny', right: 'Huge', set: 'standard' } };
    for (const [how, hinter] of [['skip', DAD], ['nextHinter', AVA]]) {
      const fresh = run(g, deal(80, { ...other, [how]: true }));
      expect([fresh.phase, fresh.card, fresh.total, fresh.score, fresh.hinter], how).toEqual(['think', 2, 7, 3, hinter]);
      expect([fresh.round.target, familyDial(fresh), fresh.round.ready], how).toEqual([80, 50, {}]);
      expect(fresh.usedIds, 'the TV doesn’t deal these again').toEqual(['temperature', 'temperature', 'size']);
      for (const late of [run(g, 'lock'), run(g, 'lock', 'reveal')]) expect(run(late, deal(80, { ...other, [how]: true })), `${how}, ${late.phase}`).toBe(late);
    }
  });

  it('the host picks who gives the first clue, and every hinter gets cards from their own set', () => {
    const hinter = (player) => ({ type: 'firstHinter', player });
    const g = run(startGame({ players: [{ name: 'Mom' }, { name: 'Abuela', set: 'spanish' }, { name: 'Riley', set: 'kids' }], set: 'standard' }), hinter(2));
    const first = card(g);
    expect([first.hinter, run(first, deal()).hinter, run(g, hinter(0)).hinter]).toEqual([2, 0, 0]);
    expect([0, 1, 2].map((p) => setOf(g, p))).toEqual(['standard', 'spanish', 'kids']);
    expect(run(first, hinter(1)), 'too late').toBe(first);
    for (const nobody of [3, -1]) expect(run(g, hinter(nobody)), nobody).toBe(g);
  });
});

describe('Wavelength: the end', () => {
  const RATINGS = [{ at: 0, label: 'cold' }, { at: 0.5, label: 'warm' }, { at: 0.9, label: 'hot' }];
  const game = (deck, off, options) => run(Array.from({ length: deck }).reduce((g) => card(g, off), start({ deck, ...options })), 'finish');

  it('the rating goes by how many of the deck’s points the family got', () => {
    const rating = (off) => ratingFor(game(4, off, { bonus: false }), RATINGS);
    expect([MISS, NEAR, CLOSE, BULLSEYE].map(rating)).toEqual(['cold', 'warm', 'warm', 'hot']);
    // The real ones have to go up from 0, or the best rating is never reached.
    const at = config.ratings.map((r) => r.at);
    expect(at).toEqual([...new Set([0, ...at])].sort((a, b) => a - b));
  });

  it('a game that’s ended early is rated on the cards it played, and isn’t a whole game', () => {
    const g = run(card(card(start({ deck: 7 }))), deal(), 'end');
    expect([g.phase, g.score, complete(g), ratingFor(g, RATINGS)]).toEqual(['over', 8, false, 'hot']);
    expect(run(g, deal(), 'clue', 'finish', 'end')).toBe(g);
    const nothing = run(start(), 'end');
    expect([nothing.phase, complete(nothing), ratingFor(nothing, RATINGS)]).toEqual(['over', false, 'cold']);
    expect(complete(game(4, MISS))).toBe(true);
  });

  it('remembers the family best for every deck size, and only a higher score beats it', () => {
    expect(bestFor(7)).toBe(null);
    const save = (deck, score) => saveScore({ deck, score });
    expect([save(7, 12), save(7, 12), save(7, 11), save(10, 9), save(7, 15)]).toEqual([true, false, false, true, true]);
    expect([5, 7, 10].map((deck) => bestFor(deck)?.score)).toEqual([undefined, 15, 9]);
  });
});

describe('Wavelength: the target', () => {
  it('nobody can tell where it is before the reveal', () => {
    // Whether it's at 20 or at 90, what the phones and the TV get is exactly the same.
    const play = (target, ...steps) => publicView(run(start(), deal(target), mark(DAD, 40), ...steps));
    for (const steps of [[], ['clue'], ['clue', 'lock'], ['clue', 'lock', 'unlock']]) {
      const view = play(20, ...steps);
      expect(view, steps.join()).toEqual(play(90, ...steps));
      // The family dial is for everybody.
      expect([view.round.dial, view.round.locked], steps.join()).toEqual([40, view.phase === 'locked']);
    }
    const { target, points, dial } = play(35, 'clue', 'lock', 'reveal').round;
    expect([target, points, dial]).toEqual([35, 3, 40]);
  });

  it('lands anywhere from 5 to 95', () => {
    const at = (n) => {
      const random = vi.spyOn(Math, 'random').mockReturnValue(n);
      const target = randomTarget();
      random.mockRestore();
      return target;
    };
    expect([0, 0.5, 0.999999].map(at)).toEqual([5, 50, 95]);
  });
});

// Everybody taps whatever they like, also when it's not their turn. The dice always fall the same way, so a game that goes
// wrong goes wrong again.
describe('Wavelength: whole games of people tapping at random', () => {
  it('every game ends, and the score always adds up', () => {
    const wrong = [];
    for (let seed = 1; seed <= 100; seed++) {
      const roll = dice(seed);
      const some = (list) => list[Math.floor(roll() * list.length)];
      let g = start({ deck: some([5, 7]), bonus: some([true, false]), timer: some([0, 30]) });
      let now = T0;
      for (let taps = 1; g.phase !== 'over'; taps++) {
        if (taps > 5000) throw new Error(`game ${seed} never ends`);
        const player = some([MOM, DAD, AVA, SAM]);
        const anywhere = Math.round(roll() * 1000) / 10;
        // Half of them know where the target is, or nobody would ever hit it.
        const value = some([anywhere, g.round?.target]);
        const tap = some([
          ...[{}, { skip: true }, { nextHinter: true }].map((how) => deal(anywhere, how)),
          ...[mark(player, value), mark(player, value), setDial(value), nudge(some([-5, 5]))],
          { type: 'ready', player, waitFor: [DAD, some([AVA, SAM])] },
          ...['clue', 'lock', 'unlock', 'reveal', 'tick', 'finish', 'clearMarkers'].map((type) => ({ type })),
        ]);
        const was = g;
        g = run(g, { now: (now += roll() * 5000), ...tap });
        const bullseyes = g.played.filter((c) => c.points === 4).length;
        const fine =
          g.score === g.played.reduce((sum, c) => sum + c.points, 0) &&
          g.bullseyes === bullseyes &&
          g.total === g.deck + (g.bonus ? bullseyes : 0) &&
          g.played.length === (['reveal', 'over'].includes(g.phase) ? g.card : Math.max(0, g.card - 1)) &&
          [0, 1].includes(g.card - was.card) &&
          !(g.hinter in (g.round?.markers ?? {}));
        if (!fine) wrong.push(`game ${seed}, tap ${taps}: ${tap.type}`);
      }
      if (g.card !== g.total || g.played.some((c) => c.points !== pointsFor(c.dial, c.target))) wrong.push(`game ${seed}: the end`);
    }
    expect(wrong).toEqual([]);
  });
});

describe('Wavelength: the cards', () => {
  const list = (n) => Array.from({ length: n }, (_, i) => ({ id: `card ${i}`, left: 'Cold', right: 'Hot', set: 'standard' }));
  const draw = (n, set = 'standard') => Array.from({ length: n }).reduce((ids) => [...ids, pickCard(set, ids).id], []);

  it('never the same one twice in a game, and first the ones nobody has played yet', () => {
    setPools({ standard: list(12), kids: [] });
    const [one, two, three] = [draw(5), draw(5), draw(5)];
    expect(new Set([...one, ...two]).size).toBe(10);
    expect(new Set(three).size).toBe(5);
    expect(three.slice(0, 2).filter((id) => [...one, ...two].includes(id)), 'the last two new ones').toEqual([]);
    expect(draw(12, 'kids'), 'an empty set borrows the regular cards').toHaveLength(12);
  });

  it('once the family has played them all, the cards of the last game don’t come right back', () => {
    // Four games of five use up all 20 cards.
    setPools({ standard: list(20) });
    const games = Array.from({ length: 20 }, () => draw(5));
    const again = games.map((ids, i) => ids.filter((id) => games[i - 1]?.includes(id)).length);
    expect(again, 'cards that were also in the game before').toEqual(games.map(() => 0));
    expect(new Set([...games[0], ...games[4]]).size, 'and an old game doesn’t come back as it was').toBeGreaterThan(5);
  });

  it('alone on a phone: every clue belongs somewhere on a real card, and the longest game has a different card every time', () => {
    for (const [set, clues] of Object.entries(soloClues)) {
      const real = new Set(cards[set].map((ends) => ends.join('|')));
      expect(clues.filter(([left, right, clue, at]) => !real.has(`${left}|${right}`) || !clue || !(at >= 0 && at <= 100)), set).toEqual([]);
      expect(new Set(clues.map(([left]) => left)).size, set).toBeGreaterThanOrEqual(10);
    }
  });
});

describe('Wavelength on the TV and the phones', () => {
  beforeEach(async () => {
    vi.spyOn(Math, 'random').mockImplementation(dice(1)); // the same cards and targets every time
    await phonesOn();
  });
  afterEach(async () => {
    await closeAll();
    vi.restoreAllMocks();
  });

  it('a whole game for three: only the hinter’s phone gets the target, and the score is on every screen', async () => {
    await loadCards();
    localStorage.setItem('wavelength-settings-v1', JSON.stringify({ deck: 3 }));
    const tv = show(<WavelengthApp />);
    const names = ['Mom', 'Dad', 'Ava'];
    const phones = {};
    for (const n of names) phones[n] = await phone(n);
    await tv.see('Ava');
    await tv.tap('Start the game');
    await tv.see('Who gives the first clue?');
    const saved = () => JSON.parse(localStorage.getItem('wavelength-save-v1'));

    // Three cards, and a bonus card for the bullseye. By then it's Mom's turn again.
    const everywhere = [tv, ...Object.values(phones)];
    for (const [i, bullseye] of [false, true, false, false].entries()) {
      const [hinter, one, two] = [0, 1, 2].map((k) => names[(i + k) % 3]);
      await key('Enter');
      await phones[hinter].see('You’re the hinter!');
      await tv.see(`Card ${i + 1} of ${i < 2 ? 3 : 4}`);
      if (i === 2) {
        const was = saved().round.spectrum.id;
        await phones[hinter].tap('New card');
        await until('another card', () => saved().round.spectrum.id !== was);
      }
      await phones[hinter].tap('I gave my clue');
      await phones[hinter].see('Shh!');
      // One of them goes too far and the other one not far enough. Or they're both way off.
      const { target, spectrum } = saved().round;
      for (const p of Object.values(phones)) for (const end of [spectrum.left, spectrum.right]) await p.see(end);
      for (const [n, off] of [[one, -5], [two, 5]]) {
        await phones[n].see(`🎙️ ${hinter}`);
        await phones[n].type('.wl-slider', bullseye ? target + off : (target + 50) % 100);
        await phones[n].tap('I’m happy with this');
      }
      for (const s of everywhere) await s.see('Locked in!');
      const sent = lines.flatMap((l) => l.log).filter((m) => m.type === 'state' && m.extra?.card === i + 1);
      expect([...new Set(sent.filter((m) => m.secret?.target != null).map((m) => m.me))], `card ${i + 1}: who knows the target`).toEqual([hinter]);
      expect(sent.filter((m) => m.extra.round.target != null), 'sent to everybody').toEqual([]);
      await key('Enter');
      for (const s of everywhere) await s.see(bullseye ? 'Bullseye!' : 'Missed it!');
      if (bullseye) for (const s of everywhere) await s.see('Bonus card!');
    }
    await key('Enter');
    for (const n of names) await phones[n].see('Game over! 4');
    await tv.see('4 cards · 1 bullseye');
    await tv.see('New family best for 3 cards!');
    expect(bestFor(3).score).toBe(4);
  });
});
