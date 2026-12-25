// Bingo card sets. The pictures are in games/bingo/cards.json ([emoji, name]); Classic is the numbers 1–75.
// A picture can be up to three emojis, with spaces in between: "🐻 🍯" is Winnie the Pooh.
//
// A card is made from its number: the same set and number always give the same card. That's how the
// TV can check a printed card: the host types its number. (Editing a set in cards.json changes its
// cards, so print new ones after editing.)
import bingoConfig from './config.json';
import cards from './cards.json';

export const config = bingoConfig;

const LETTERS = ['B', 'I', 'N', 'G', 'O'];
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

// item: { id, name, say, emoji, parts } for pictures (parts: the emojis one by one); { id, name, say, letter, col } for numbers.
const numbers = Array.from({ length: 75 }, (_, i) => {
  const col = Math.floor(i / 15);
  return { id: `n${i + 1}`, name: String(i + 1), say: `${LETTERS[col]}. ${i + 1}`, letter: LETTERS[col], col };
});
const pictures = (list) =>
  list.map(([picture, name]) => {
    const parts = picture.split(' ');
    return { id: slug(name), emoji: parts.join(''), parts, name, say: name };
  });

export const SETS = {
  classic: { name: 'Classic', blurb: 'Numbers 1–75', icon: '🎱', free: '★', items: numbers, columns: true },
  kids: { name: 'Pictures', blurb: 'Animals, food and toys', icon: '🦖', free: '❤️', items: pictures(cards.kids) },
  christmas: { name: 'Christmas', blurb: 'Santa, snow and cookies', icon: '🎄', free: '❤️', items: pictures(cards.christmas) },
  disney: { name: 'Disney', blurb: 'Characters by name', icon: '🏰', free: '🏰', items: pictures(cards.disney) },
};
export const setOf = (key) => SETS[key] ?? SETS.classic;
const byId = Object.fromEntries(Object.entries(SETS).map(([k, s]) => [k, Object.fromEntries(s.items.map((x) => [x.id, x]))]));
export const itemOf = (key, id) => byId[key]?.[id] ?? null;

// A small seeded random generator, so a card number always gives the same card.
function seeded(text) {
  let h = 1779033703;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 3432918353) ^ (h >>> 13);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle(list, random = Math.random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Printed cards are numbered 1–999; phones get bigger numbers, so the two never clash.
export const MAX_PAPER = 999;

// The 25 squares of a card, row by row: item ids, with null for the free square in the middle.
export function cardFor(key, number) {
  const set = setOf(key);
  const random = seeded(`${key}-${number}`);
  let cells;
  if (set.columns) {
    const cols = LETTERS.map((_, c) => shuffle(set.items.filter((x) => x.col === c), random).slice(0, 5));
    cells = Array.from({ length: 25 }, (_, i) => cols[i % 5][Math.floor(i / 5)].id);
  } else {
    cells = shuffle(set.items, random).slice(0, 25).map((x) => x.id);
  }
  cells[12] = null;
  return cells;
}

// A different card for each phone.
export function phoneNumbers(count) {
  const out = new Set();
  while (out.size < count) out.add(MAX_PAPER + 1 + Math.floor(Math.random() * 99000));
  return [...out];
}
