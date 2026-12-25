// Is a typed answer right? Used when a game is played solo and there's no host to judge.
// Capitals, accents, punctuation, "the" and small typos don't matter.

export const plain = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’.]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const SMALL = new Set('a an the my your our their his her its some to of in on at up out it for and el la los las un una de del y'.split(' '));
const words = (s) => {
  const all = plain(s).split(' ').filter(Boolean);
  const big = all.filter((w) => !SMALL.has(w));
  return big.length ? big : all;
};

// The same player's name, however it was typed.
const key = (name) => String(name ?? '').trim().toLowerCase();
export const samePlayer = (a, b) => key(a) !== '' && key(a) === key(b);

// Letters to add, drop, change or swap to get from one word to the other.
export function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

// The same but for a typo or two in longer words. Numbers have to be exact.
function near(a, b) {
  if (a === b) return true;
  if (/\d/.test(a + b)) return false;
  const n = Math.min(a.length, b.length);
  return n > 4 && distance(a, b) <= (n > 8 ? 2 : 1);
}

// ---- Jeopardy: "Who is Isaac Newton? (the newton)" takes "isaac newton", "newton" or "the newton".
export function answersOf(text) {
  const out = [];
  const inside = [...String(text).matchAll(/\(([^)]*)\)/g)].map((m) => m[1]);
  for (const part of [String(text).replace(/\([^)]*\)/g, ' '), ...inside]) {
    for (const one of part.split(/\s+or\s+|\s+o\s+|\/|;/i)) {
      const t = plain(one).replace(/^(what|who|where|when|que|quien|quienes|donde|cual)( is| are| was| were|s| es| son| fue| era)?\s+/, '');
      const w = words(t);
      if (w.length) out.push(w.join(' '));
    }
  }
  return out;
}
export function isRight(guess, answer) {
  const g = answersOf(guess)[0];
  if (!g) return false;
  return answersOf(answer).some((a) => {
    if (near(g, a) || near(g.replace(/ /g, ''), a.replace(/ /g, ''))) return true;
    // A person's last name is enough.
    const last = a.split(' ').pop();
    return /^\s*(who|quien|quién)/i.test(answer) && a.includes(' ') && last.length > 3 && near(g, last);
  });
}

// ---- Family Feud: a guess only has to share the word that matters: "phone" takes "Check phone".
const SAME = [
  ['tv', 'television'], ['phone', 'cellphone', 'cell', 'mobile', 'smartphone'], ['bathroom', 'toilet', 'restroom', 'potty', 'pee'], ['kid', 'child', 'children'],
  ['car', 'vehicle', 'auto'], ['mom', 'mother', 'mommy', 'mama'], ['dad', 'father', 'daddy', 'papa'], ['couch', 'sofa'], ['fridge', 'refrigerator'], ['trash', 'garbage'],
  ['money', 'cash'], ['soda', 'pop', 'coke'], ['doctor', 'physician'], ['police', 'cop'], ['photo', 'picture', 'pic'], ['pajama', 'pj'], ['spouse', 'husband', 'wife'],
  ['bike', 'bicycle'], ['plane', 'airplane'], ['burger', 'hamburger', 'cheeseburger'], ['fry', 'french'], ['sick', 'ill'], ['present', 'gift'], ['movie', 'film'], ['store', 'shop'],
];
const stem = (w) => {
  let s = w;
  if (s.length > 4) s = s.replace(/ies$/, 'y').replace(/(ing|ed)$/, '');
  if (s.length > 3) s = s.replace(/([^s])s$/, '$1').replace(/e$/, '');
  return s.replace(/(.)\1$/, '$1');
};
const meaning = (w) => {
  const s = stem(w);
  const i = SAME.findIndex((set) => set.some((x) => stem(x) === s));
  return i < 0 ? s : `=${i}`;
};
const share = (a, b) => a.filter((x) => b.some((y) => x === y || near(x, y))).length;

// Which of these answers a guess means: its index, or -1. skip: indexes already on the board.
export function findAnswer(guess, answers, skip = []) {
  const g = words(guess).map(meaning);
  if (!g.length) return -1;
  let best = -1;
  let score = 0;
  answers.forEach((text, i) => {
    if (skip.includes(i)) return;
    const a = words(text).map(meaning);
    const same = share(g, a);
    // Every word of the shorter one has to be in the longer one.
    if (!same || same < Math.min(g.length, a.length)) return;
    const s = same / Math.max(g.length, a.length);
    if (s > score) {
      score = s;
      best = i;
    }
  });
  return best;
}
