// Pyramid: the rules, what the phones get to see, and the built-in categories.
import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as content from '../games/pyramid/content.js';
import * as solo from '../games/pyramid/solo.js';
import bundled from '../games/pyramid/words.json';
import starter from '../games/pyramid/sheet-starter.csv?raw';
import { parseCsv } from '../shared/csv.js';
import { dice } from './play.jsx';
import { BOXES, WORDS, leaders, nextStep, pairUp, publicView, pyramidRows, reduce, score, secretFor, startGame, teamOf, undoTo } from '../games/pyramid/game.js';

const T0 = 1_000_000;
const tile = (n, sets = ['standard']) => ({ cats: Object.fromEntries(sets.map((s) => [s, { title: `${s} ${n}`, hint: 'hint', words: Array.from({ length: WORDS }, (_, i) => `${s}${n}w${i}`) }])) });
const tiles = (n, sets) => Array.from({ length: n }, (_, i) => tile(i, sets));
const items = Array.from({ length: BOXES }, (_, i) => `Things ${i}`);
function game({ rounds = 1, circleTime = 60, sets = ['standard', 'standard'] } = {}) {
  const teams = sets.map((set, i) => ({ name: `T${i}`, set, members: [i * 2, i * 2 + 1] }));
  return startGame({ players: teams.flatMap((t) => t.members.map((m) => ({ name: `P${m}` }))), teams, tiles: tiles(rounds * teams.length, [...new Set(sets)]), circleTime });
}
const run = (g, ...actions) => actions.reduce((s, a) => reduce(s, { now: T0, ...(typeof a === 'string' ? { type: a } : a) }), g);
const mark = (result, n = 1) => Array.from({ length: n }, () => ({ type: 'mark', result }));
const free = (g) => ({ type: 'choose', tile: g.tiles.findIndex((t) => t.by == null) });
const playRound = (g, right) => run(run(g, free(g)), 'start', ...mark('right', right), 'stop');

test('pyramid shapes and pairs', () => {
  assert.deepEqual(pyramidRows(6), [1, 2, 3]);
  assert.deepEqual(pyramidRows(8), [1, 3, 4]);
  for (let n = 1; n <= 40; n++) assert.equal(pyramidRows(n).reduce((a, b) => a + b), n);
  assert.deepEqual(pairUp([1, 2, 3, 4]), [[1, 2], [3, 4]]);
  assert.deepEqual(pairUp([1, 2, 3, 4, 5]), [[1, 2], [3, 4, 5]]);
  assert.deepEqual(pairUp([1, 2, 3]), [[1, 2, 3]]);
});

test('teams take turns, the clue-giver alternates, and each team sees its own words', () => {
  let g = run(game({ rounds: 2, sets: ['standard', 'kids'] }), 'begin');
  assert.equal(g.giver, 0);
  assert.equal(publicView(g).tiles[0].title, 'standard 0');
  g = run(playRound(g, 3), 'next');
  assert.equal(publicView(g).team, 1);
  assert.equal(g.giver, 2);
  assert.equal(publicView(g).tiles[1].title, 'kids 1');
  g = run(playRound(g, 2), 'next');
  assert.equal(g.giver, 1, 'the other partner gives the clues in round 2');
  assert.deepEqual([score(g, 0), score(g, 1)], [3, 2]);
});

test('only somebody on the team that is up can be the clue-giver, and not once the clock runs', () => {
  let g = run(game(), 'begin', { type: 'giver', player: 2 });
  assert.equal(g.giver, 0);
  g = run(g, { type: 'giver', player: 1 }, { type: 'choose', tile: 0 });
  assert.equal(g.giver, 1);
  assert.equal(run(g, 'start', { type: 'giver', player: 0 }).giver, 1);
  assert.equal(teamOf(g, 3), 1);
});

test('right, pass and bad clue', () => {
  let g = run(game(), 'begin', { type: 'choose', tile: 0 }, 'start', ...mark('right'), ...mark('pass'), ...mark('foul'));
  assert.deepEqual(g.run.queue, [3, 4, 5, 6, 1], 'a passed word goes to the back');
  assert.deepEqual(g.run.marks, { 0: 'right', 2: 'foul' });
  assert.equal(run(g, { type: 'mark', result: 'right', index: 2 }), g, 'a second tap for a word that is gone does nothing');
  g = run(g, ...mark('right', 4));
  assert.equal(g.phase, 'play');
  assert.equal(run(g, ...mark('pass')), g, 'the only word left cannot be passed');
  g = run(g, ...mark('right'));
  assert.equal(g.phase, 'result', 'no words left: the round is over');
  assert.equal(score(g, 0), 6);
});

test('the clock: time up, pausing, and correcting a word afterwards', () => {
  let g = run(game(), 'begin', { type: 'choose', tile: 0 }, 'start', ...mark('right', 2));
  assert.equal(reduce(g, { type: 'tick', now: T0 + 29_999 }), g);
  g = reduce(g, { type: 'pause', now: T0 + 10_000 });
  assert.equal(g.run.left, 20_000);
  assert.equal(reduce(g, { type: 'tick', now: T0 + 99_000 }), g, 'a paused clock never runs out');
  assert.equal(run(g, ...mark('right')), g, 'nothing counts while paused');
  g = reduce(g, { type: 'pause', now: T0 + 50_000 });
  assert.equal(g.run.endsAt, T0 + 70_000);
  g = reduce(g, { type: 'tick', now: T0 + 70_000 });
  assert.equal(g.phase, 'result');
  assert.equal(g.run.timeUp, true);
  assert.equal(score(g, 0), 2);
  g = run(g, { type: 'fix', index: 5 });
  assert.equal(score(g, 0), 3);
  g = run(g, { type: 'fix', index: 5 }, { type: 'fix', index: 0 });
  assert.equal(score(g, 0), 1);
  assert.equal(g.rounds.length, 1);
});

test('undo never gives time back', () => {
  const a = run(game(), 'begin', { type: 'choose', tile: 0 }, 'start');
  const b = run(a, ...mark('right'));
  const paused = reduce(b, { type: 'pause', now: T0 + 5_000 });
  assert.deepEqual([undoTo(paused, a).run.paused, undoTo(paused, a).run.left], [true, 25_000]);
  // Undoing the mark that ended the round: the clock waits where it stopped.
  const six = run(a, ...mark('right', 6));
  const done = reduce(six, { type: 'mark', result: 'right', now: T0 + 12_000 });
  const back = undoTo(done, six);
  assert.deepEqual([back.phase, back.run.paused, back.run.left], ['play', true, 18_000]);
  // After time ran out there is no clock to go back to: just take the last word off.
  const late = undoTo(reduce(b, { type: 'tick', now: T0 + 30_000 }), a);
  assert.equal(late.phase, 'result');
  assert.equal(score(late, 0), 0);
});

test('a tie: only the tied teams play on, until somebody is ahead', () => {
  let g = run(game({ sets: ['standard', 'standard', 'standard'] }), 'begin');
  for (const n of [4, 1, 4]) g = run(playRound(g, n), ...(nextStep(playRound(g, n)) === 'pick' ? ['next'] : []));
  assert.equal(nextStep(g), 'tie');
  assert.equal(run(g, 'next'), g, 'the TV has to bring the categories');
  g = run(g, { type: 'next', tiles: tiles(2) });
  assert.deepEqual([g.phase, g.tie, publicView(g).team], ['pick', true, 0]);
  g = run(playRound(g, 2), 'next');
  assert.equal(publicView(g).team, 2);
  assert.equal(nextStep(playRound(g, 2)), 'tie', 'still tied');
  g = playRound(g, 5);
  assert.deepEqual([nextStep(g), leaders(g)], ['circle', [2]]);
});

test("the Winner's Circle: prizes, and all six wins the big one", () => {
  let g = run(game(), 'begin');
  g = run(playRound(g, 5), 'next');
  g = run(playRound(g, 1), { type: 'next', items });
  assert.deepEqual([g.phase, g.run.kind, g.run.team, g.run.left], ['ready', 'circle', 0, 60_000]);
  g = run(g, 'start', ...mark('right', 4));
  assert.equal(run(g, 'stop').circle.prize, 250);
  assert.equal(run(g, ...mark('foul'), ...mark('right')).circle.prize, 450, 'a bad clue loses the box and the big prize');
  const won = run(g, ...mark('right', 2));
  assert.deepEqual(won.circle, { right: 6, prize: 10000, grand: true });
  const over = run(won, 'next');
  assert.equal(over.phase, 'over');
  assert.deepEqual(publicView(over).winners, [0]);
  assert.deepEqual([score(over, 0), score(over, 1)], [5, 1], "the Winner's Circle doesn't change the points");
});

test("skipping the Winner's Circle", () => {
  let g = run(game({ circleTime: 0 }), 'begin');
  g = playRound(run(playRound(g, 5), 'next'), 1);
  assert.equal(nextStep(g), 'over');
});

test('the words only go to the clue-giver', () => {
  let g = run(game({ sets: ['standard', 'kids'] }), 'begin', { type: 'choose', tile: 0 });
  assert.equal(secretFor(g, 0), null, 'not before the clock starts');
  g = run(g, 'start', ...mark('right'), ...mark('pass'));
  assert.deepEqual(secretFor(g, 0), { index: 2, word: 'standard0w2' });
  for (const p of [1, 2, 3]) assert.equal(secretFor(g, p), null);
  assert.equal(secretFor(run(g, 'pause'), 0), null, 'not while paused');
  // What every phone gets has the word that was guessed, and none of the others.
  const sent = JSON.stringify(publicView(g));
  assert.ok(sent.includes('standard0w0'));
  for (let i = 1; i < WORDS; i++) assert.ok(!sent.includes(`standard0w${i}`), `word ${i} leaked`);
  // "teams" would make the shared phone code let several phones play as one player.
  assert.equal('teams' in publicView(g), false);
});

// ---- the built-in categories, the sheet, and judging typed answers

test('every built-in category is complete', () => {
  const pools = content.fromBundled(bundled);
  for (const [set, { main, circle }] of Object.entries(pools)) {
    assert.ok(main.length >= 24 && circle.length >= 24, `${set} is short`);
    assert.equal(new Set([...main, ...circle].map((c) => c.id)).size, main.length + circle.length, `${set} has a category twice`);
    for (const c of main) {
      assert.equal(new Set(c.words.map((w) => w.trim().toLowerCase())).size, WORDS, `${set}: ${c.title}`);
      assert.ok(c.title && c.hint, c.title);
    }
    for (const c of circle) {
      assert.equal(new Set(c.clues).size, 6, `${set}: ${c.text}`);
      // The computer's clues must not say the answer.
      for (const clue of c.clues) assert.equal(solo.namesIt(clue, c.text), false, `${set}: "${clue}" gives away "${c.text}"`);
      assert.ok(solo.namesIt(c.text, c.text), c.text);
    }
  }
});

test('the starter sheet is the built-in content', () => {
  const { pools, skipped } = content.fromRows(parseCsv(starter));
  assert.equal(skipped, 0);
  assert.deepEqual(pools, content.fromBundled(bundled));
});

test('sheet rows: sets, rounds, and rows without enough words', () => {
  const head = ['Category', 'Description', 'Set', 'Round', ...Array.from({ length: 7 }, (_, i) => `word ${i + 1}`)];
  const { pools, skipped } = content.fromRows([head, ['A', 'a', 'KIDS', '', ...'1234567'], ['B', 'b', 'Español', "Winner's Circle", 'x', 'y', 'z'], ['C', 'c', '', '', 'only', 'two']]);
  assert.deepEqual([pools.kids.main.length, pools.spanish.circle.length, skipped], [1, 1, 1]);
  assert.throws(() => content.fromRows([['Category', 'Question', 'Answer'], ['x', 'y', 'z']]), /Word 1/);
});

test('drawing categories: fresh ones first, and enough even from a short list', () => {
  const pool = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
  assert.deepEqual(new Set(content.draw(pool, 2, ['a', 'c']).map((c) => c.id)), new Set(['b', 'd']));
  assert.equal(content.draw(pool, 4, ['c', 'a'])[3].id, 'a', 'the one played last comes last');
  assert.equal(content.draw(pool, 6).length, 6);
});

// A game is six boxes of the pyramid (two teams, three rounds) and the six of the Winner's Circle. All the sets are played
// on the same TV, which remembers them in one list.
test('a category stays away for many games, and an old pyramid never comes back whole', async () => {
  await content.loadPyramid(); // the built-in ones: there's no sheet in here
  const rand = dice(1);
  const GAMES = 150;
  const drawn = {}; // { 'standard main': [the titles of game 0, game 1…] }
  for (let g = 0; g < GAMES; g++) {
    const tiles = content.pickTiles(['standard', 'kids', 'spanish'], BOXES, rand);
    for (const set of ['standard', 'kids', 'spanish']) {
      (drawn[`${set} main`] ??= []).push(tiles.map((t) => t.cats[set].title));
      (drawn[`${set} circle`] ??= []).push(content.pickCircle(set, rand));
    }
  }
  // Full games between two times that the same category is played: at least this many.
  const APART = { 'standard main': 22, 'standard circle': 19, 'spanish main': 12, 'spanish circle': 11, 'kids main': 2, 'kids circle': 2 };
  for (const [name, games] of Object.entries(drawn)) {
    const [set, round] = name.split(' ');
    const last = new Map();
    let first = null; // the first game with a category that was played before
    let least = Infinity;
    games.forEach((titles, g) => {
      assert.equal(new Set(titles).size, BOXES, `${name}: a category twice in game ${g}`);
      for (const t of titles) {
        if (last.has(t)) {
          first ??= g;
          least = Math.min(least, g - last.get(t) - 1);
        }
        last.set(t, g);
      }
    });
    const size = content.pools[set][round].length;
    assert.equal(last.size, size, `${name}: some are never played`);
    assert.equal(first, Math.floor(size / BOXES), `${name}: one came back before all had been played`);
    assert.ok(least >= APART[name], `${name}: one came back after only ${least} games`);
    if (set !== 'kids') assert.equal(new Set(games.map((titles) => [...titles].sort().join('|'))).size, GAMES, `${name}: the same six came back together`);
  }
});

test('typed answers', () => {
  const yes = [['sit', 'Things you sit on'], ['stuff to sit on', 'Things you sit on'], ['yellow things', 'Things that are yellow'], ['a dentist', 'What a dentist might say'], ['cosas frias', 'Cosas frías'], ['ice cream flavor', 'Ice cream flavors']];
  const no = [['things', 'Things you sit on'], ['things you say', 'Things you sit on'], ['red', 'Things that are yellow'], ['cosas', 'Cosas frías'], ['', 'Things you open']];
  for (const [g, c] of yes) assert.equal(solo.namesIt(g, c), true, `${g} → ${c}`);
  for (const [g, c] of no) assert.equal(solo.namesIt(g, c), false, `${g} → ${c}`);
});
