// Bingo's picture cards. The TV says a word, and somebody who can't read yet looks for its picture. So a picture can only
// stand for one word, and the FREE square needs one of its own: on the Christmas cards it was a present, like Present.
import { afterEach, describe, expect, it } from 'vitest';
import { SETS, cardFor } from '../games/bingo/content.js';
import { startGame } from '../games/bingo/game.js';
import { closeAll, openPage, until } from './play.jsx';

const sets = Object.entries(SETS).filter(([, s]) => !s.columns);
const twice = (list) => list.filter((x, i) => list.indexOf(x) !== i);
const emojis = (text) => [...new Intl.Segmenter('en').segment(text)].length;

describe('Bingo cards', () => {
  it.each(sets)('%s: every word has a picture that nothing else has', (_, set) => {
    expect(set.items.length).toBeGreaterThanOrEqual(24);
    expect(twice([set.free, ...set.items.map((x) => x.emoji)])).toEqual([]);
    expect(twice(set.items.map((x) => x.id))).toEqual([]);
  });

  // Two emojis without a space are drawn as big as one, and stick out of their square.
  it.each(sets)('%s: a picture is one, two or three emojis, with spaces in between', (_, set) => {
    const wrong = set.items.filter((x) => x.parts.length > 3 || x.parts.some((e) => emojis(e) !== 1 || !/\p{Extended_Pictographic}/u.test(e)));
    expect(wrong.map((x) => `${x.emoji} ${x.name}`)).toEqual([]);
  });
});

describe('A saved Bingo game', () => {
  afterEach(closeAll);
  const save = (change) => {
    const cells = cardFor('disney', 1234);
    const order = SETS.disney.items.map((x) => x.id);
    const game = startGame({ players: [{ name: 'Ava', phone: true, number: 1234, cells }], set: 'disney', pattern: 'line', places: 1, order, phase: 'play' });
    localStorage.setItem('bingo-save-v1', JSON.stringify({ ...game, calls: 3, ...change(order) }));
  };

  it('goes on where it was', async () => {
    save(() => ({}));
    const tv = await openPage('/?game=bingo');
    await until('the board', () => tv.textContent.includes('3 of 54 called'));
  });

  it('starts over when one of its words was replaced since', async () => {
    save((order) => ({ order: [...order.slice(0, 20), 'a-word-that-is-gone', ...order.slice(21)] }));
    const tv = await openPage('/?game=bingo');
    await until('the start screen', () => tv.textContent.includes('Which cards?'));
  });
});
