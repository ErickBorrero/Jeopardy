// Codenames on your own: the computer is the spymaster.
//
// solo-clues.json is its clue book: for each clue, every word on the cards that goes with it. A board is
// built from a few of those clues, and the other cards never go with any of them, so there's always a
// clean clue to give.
import book from './solo-clues.json';

export const AGENTS = 9;
export const TURNS = 7;
const same = (a, b) => a.toLowerCase() === b.toLowerCase();

const shuffle = (list, rand) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// A board of 25 words with its key ('f' yours, 'n' bystander, 'a' assassin) and the clues it was built from.
// words: every word of the set. Tries again when the random picks don't work out.
export function soloBoard(set, words, rand = Math.random) {
  const clues = Object.entries(book[set] ?? book.standard);
  for (let tries = 0; tries < 400; tries++) {
    const mine = [];
    const used = [];
    for (const [clue, list] of shuffle(clues, rand)) {
      const left = AGENTS - mine.length;
      if (!left) break;
      // Two or three words each, and nothing on the board may be the clue itself.
      const want = Math.min(left, left === 4 ? 2 : rand() < 0.65 ? 3 : 2);
      if (want < 2 || mine.some((w) => same(w, clue)) || used.some((u) => book[set][u].some((w) => same(w, clue)))) continue;
      const fresh = list.filter((w) => !mine.includes(w) && !used.some((u) => same(u, w)));
      if (fresh.length < want) continue;
      mine.push(...shuffle(fresh, rand).slice(0, want));
      used.push(clue);
    }
    if (mine.length !== AGENTS) continue;
    const off = new Set(used.flatMap((c) => [c.toLowerCase(), ...book[set][c].map((w) => w.toLowerCase())]));
    const others = shuffle(words.filter((w) => !mine.some((m) => same(m, w)) && !off.has(w.toLowerCase())), rand);
    if (others.length < 25 - AGENTS) continue;
    const cards = shuffle([...mine.map((word) => ({ word, k: 'f' })), ...others.slice(0, 25 - AGENTS).map((word, i) => ({ word, k: i ? 'n' : 'a' }))], rand);
    return { board: cards.map(({ word }) => ({ word })), key: cards.map((c) => c.k), clues: used };
  }
  return null;
}

// The computer's next clue: the one that takes in the most of your hidden words and nothing else that's
// still face down. given: clues it already gave (only repeated when nothing else works).
export function soloClue(set, g, given = [], built = []) {
  const down = g.board.map((c, i) => ({ word: c.word, k: g.key[i], i })).filter((c) => !g.revealed[c.i]);
  let best = null;
  for (const [clue, list] of Object.entries(book[set] ?? book.standard)) {
    if (down.some((c) => same(c.word, clue))) continue;
    const hit = down.filter((c) => list.some((w) => same(w, c.word)));
    if (!hit.length || hit.some((c) => c.k !== 'f')) continue;
    const old = given.includes(clue);
    // More words first; a clue it hasn't given; then one of those the board was made from.
    const score = hit.length * 10 - (old ? 15 : 0) + (built.includes(clue) ? 5 : 0);
    if (!best || score > best.score) best = { word: clue, number: hit.length, words: hit.map((c) => c.word), score };
  }
  return best;
}
