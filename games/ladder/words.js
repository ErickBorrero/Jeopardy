// The word list, and finding a way from one word to another.
//
// words.json (3, 4 and 5 letter words, run together because they're all the same length):
//   all     every word a player may use, including rare ones
//   kids    everyday words. Kid-friendly ladders are solved with these.
//   common  the next most familiar words. Regular ladders are solved with these and the kids' ones.
// Crude words aren't in any of them. config.json -> "extraWords" adds words, "blockedWords" takes
// them out. The phones never load this file: the TV checks every word.
import data from './words.json';
import config from './config.json';

const upper = (list) => (list ?? []).map((w) => String(w).trim().toUpperCase()).filter((w) => /^[A-Z]+$/.test(w));
const blocked = new Set(upper(config.blockedWords));

function unpack(packed) {
  const out = [];
  for (const [n, text] of Object.entries(packed)) {
    const len = Number(n);
    for (let i = 0; i < text.length; i += len) out.push(text.slice(i, i + len).toUpperCase());
  }
  return out.filter((w) => !blocked.has(w));
}

const kids = new Set(unpack(data.kids));
const common = new Set([...kids, ...unpack(data.common)]);
const all = new Set([...common, ...unpack(data.all), ...upper(config.extraWords)]);
const LISTS = { kids, common, all };

// extra: words the host accepted during this game.
export const isWord = (word, extra = []) => all.has(word) || extra.includes(word);

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const known = { kids: new Map(), common: new Map(), all: new Map() };

// Every word in a list that's one letter away.
export function neighbors(word, list = 'all', extra = []) {
  let out = known[list].get(word);
  if (!out) {
    out = [];
    for (let i = 0; i < word.length; i++) {
      for (const ch of ABC) {
        if (ch === word[i]) continue;
        const w = word.slice(0, i) + ch + word.slice(i + 1);
        if (LISTS[list].has(w)) out.push(w);
      }
    }
    known[list].set(word, out);
  }
  if (!extra.length) return out;
  return [...out, ...extra.filter((w) => !out.includes(w) && oneApart(word, w))];
}

export function oneApart(a, b) {
  if (a.length !== b.length) return false;
  let n = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++;
  return n === 1;
}

// The shortest way from one word to another, both included, or null when there's none.
// avoid: words that can't be used again.
export function findPath(from, to, { list = 'all', avoid = [], extra = [] } = {}) {
  if (from.length !== to.length) return null;
  if (from === to) return [from];
  const off = new Set(avoid);
  off.delete(from);
  if (off.has(to)) return null;
  const cameFrom = new Map([[from, null]]);
  let edge = [from];
  while (edge.length) {
    const next = [];
    for (const w of edge) {
      const steps = neighbors(w, list, extra);
      // The last word always counts, even when it isn't on this list.
      for (const x of oneApart(w, to) ? [to] : steps) {
        if (cameFrom.has(x) || off.has(x)) continue;
        cameFrom.set(x, w);
        if (x === to) {
          const path = [];
          for (let y = to; y; y = cameFrom.get(y)) path.unshift(y);
          return path;
        }
        next.push(x);
      }
    }
    edge = next;
  }
  return null;
}

// The lists to look in, the most familiar words first.
export const wordLists = (kidFriendly) => (kidFriendly ? ['kids', 'common', 'all'] : ['common', 'all']);

// The shortest way using the most familiar words that work.
export function nicePath(from, to, { kidFriendly = false, ...opts } = {}) {
  for (const list of wordLists(kidFriendly)) {
    const path = findPath(from, to, { ...opts, list });
    if (path) return path;
  }
  return null;
}
