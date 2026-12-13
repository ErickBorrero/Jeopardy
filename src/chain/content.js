// Chain Reaction puzzles: from the Google Sheet's "Chain Reaction" tab when there is one,
// otherwise from game/chain/chains.json.
//
// Sheet columns (header names are not case-sensitive, order doesn't matter):
//   Chain | Level | Set
//   Chain: the words from top to bottom. Each word must join the next one, like
//          "Hot Dog House Party Animal" (hot dog, doghouse, house party, party animal).
//          Separate the words with spaces, or with commas when a word has a space in it
//          ("Ice Cream, Cheese, Cake").
//   Level: 1 (easy), 2 (medium) or 3 (hard). Round 1 uses easy chains, round 2 medium, and so on.
//   Set:   leave blank for the regular chains, or write "Kids" for the kid-friendly set.
// A chain can be any length from 4 words up. The game trims long chains to the length picked in setup.
import chainConfig from '../../game/chain/config.json';
import bundled from '../../game/chain/chains.json';
import { config as jeopardyConfig, fetchCsv, spreadsheetId, tabCsvUrl } from '../content.js';

export const config = chainConfig;

// Live bindings, filled in by loadChains().
// A chain: { id, level: 1–3, words: ['HOT', 'DOG', ...] }
export let pools = { standard: [], kids: [] };
export let source = { kind: 'files' }; // { kind: 'sheet' | 'files', error?: string }

export const MIN_WORDS = 4;

// "Hot Dog House" → ['HOT', 'DOG', 'HOUSE']; "Ice Cream, Cheese" → ['ICE CREAM', 'CHEESE'].
export function splitChain(text) {
  const s = String(text ?? '').trim();
  const parts = /[,>→|/]/.test(s) ? s.split(/\s*[,>→|/]+\s*/) : s.split(/\s+/);
  return parts.map((w) => w.replace(/\s+/g, ' ').trim().toUpperCase()).filter((w) => /[A-Z0-9]/.test(w));
}

const level = (v) => {
  const t = String(v ?? '').trim().toLowerCase();
  if (/^e/.test(t)) return 1;
  if (/^m/.test(t)) return 2;
  if (/^h/.test(t)) return 3;
  const n = Math.round(Number(t));
  return Number.isFinite(n) && n >= 1 ? Math.min(3, n) : 1;
};

function fromBundled(data) {
  const out = { standard: [], kids: [] };
  for (const set of ['standard', 'kids']) {
    for (const [lv, text] of data[set] ?? []) {
      const words = splitChain(text);
      if (words.length >= MIN_WORDS) out[set].push({ id: `${set}:${words.join(' ')}`, level: level(lv), words });
    }
  }
  return out;
}

export function fromRows(table) {
  const [header, ...body] = table;
  const key = (h) => String(h).toLowerCase().replace(/[^a-z0-9]/g, '');
  const col = Object.fromEntries((header ?? []).map((h, i) => [key(h), i]));
  const chainCol = col.chain ?? col.words ?? col.chains;
  if (chainCol === undefined) throw new Error('The Chain Reaction tab needs a "Chain" column in its first row.');
  const get = (row, name) => (col[name] === undefined ? '' : String(row[col[name]] ?? '').trim());

  const out = { standard: [], kids: [] };
  for (const row of body) {
    const words = splitChain(row[chainCol]);
    if (words.length < MIN_WORDS) continue;
    const set = /kid/i.test(get(row, 'set')) ? 'kids' : 'standard';
    out[set].push({ id: `sheet-${set}:${words.join(' ')}`, level: level(get(row, 'level')), words });
  }
  if (!out.standard.length && !out.kids.length) throw new Error('No chains were found in the sheet.');
  return out;
}

export async function loadChains() {
  const builtIn = fromBundled(bundled);
  const id = spreadsheetId(config.sheetUrl || jeopardyConfig.sheetUrl || '');
  if (id) {
    try {
      const data = fromRows(await fetchCsv(tabCsvUrl(id, config.sheetTab || 'Chain Reaction')));
      pools = {
        standard: data.standard.length ? data.standard : builtIn.standard,
        kids: data.kids.length ? data.kids : builtIn.kids,
      };
      source = { kind: 'sheet' };
      return;
    } catch (err) {
      // No Chain Reaction tab yet (Google then sends the first tab), or it couldn't be read.
      source = { kind: 'files', error: err.message || String(err) };
    }
  }
  pools = builtIn;
}

// For tests: use these chains instead of loading anything.
export function setPools(next) {
  pools = next;
}

// ---- picking chains the family hasn't played recently ----

const USED_KEY = 'chain-used';
function usedIds() {
  try {
    return new Set(JSON.parse(localStorage.getItem(USED_KEY)) ?? []);
  } catch {
    return new Set();
  }
}
function markUsed(ids) {
  const used = usedIds();
  ids.forEach((id) => used.add(id));
  try {
    localStorage.setItem(USED_KEY, JSON.stringify([...used].slice(-400)));
  } catch {
    /* storage unavailable */
  }
}
const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// A piece of a chain `length` words long (the whole chain when it's shorter).
function cut(chain, length) {
  const n = Math.min(chain.words.length, Math.max(MIN_WORDS, length || chain.words.length));
  const start = Math.floor(Math.random() * (chain.words.length - n + 1));
  return { id: chain.id, level: chain.level, words: chain.words.slice(start, start + n) };
}

// `count` different chains of the same length, as close to `lv` in difficulty as the set allows.
// Chains not played recently come first. Race mode uses one per team, so they're a fair match.
export function pickChains(set, lv, length, count = 1, avoid = []) {
  const all = (pools[set]?.length ? pools[set] : pools.standard).filter((c) => !avoid.includes(c.id));
  const pool = all.length >= count ? all : pools[set]?.length ? pools[set] : pools.standard;
  if (!pool.length) return [];
  const used = usedIds();
  // Closest level first, unplayed before played, random within each.
  const ranked = shuffle(pool).sort((a, b) => Math.abs(a.level - lv) - Math.abs(b.level - lv) || used.has(a.id) - used.has(b.id));
  const picked = [];
  for (const c of ranked) {
    if (picked.length === count) break;
    picked.push(c);
  }
  while (picked.length < count) picked.push(ranked[picked.length % ranked.length]);
  // Everyone plays the same number of words.
  const shortest = Math.min(...picked.map((c) => c.words.length));
  const n = Math.min(shortest, length || shortest);
  markUsed(picked.map((c) => c.id));
  return picked.map((c) => cut(c, n));
}
