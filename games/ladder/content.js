// Word Ladder pairs (a first word and a last word): from the Google Sheet's "Word Ladder" tab when
// there is one, otherwise from games/ladder/pairs.json.
//
// Sheet columns (header names are not case-sensitive, order doesn't matter):
//   First word | Last word | Set
//   First word, Last word: 3, 4 or 5 letters each, both the same length.
//   Set: leave blank for the regular ladders, "Kids" for the kid-friendly ones.
// The game works out how many steps each pair needs, and so how hard it is. Pairs that can't be
// joined are left out, and the setup screen says which.
import ladderConfig from './config.json';
import bundled from './pairs.json';
import { nicePath } from './words.js';
import { levelOf } from './game.js';
import sharedConfig from '../../shared/config.json';
import { fetchCsv, spreadsheetId, tabCsvUrl } from '../../shared/sheet.js';

export const config = ladderConfig;

// Live bindings, filled in by loadPairs().
// A pair: { id, from, to, path: [the shortest familiar way], par: steps, level: 1-3 }
export let pools = { adults: [], kids: [] };
export let source = { kind: 'files', skipped: [] }; // { kind: 'sheet' | 'files', skipped: ['FISH → CAT', ...] }

const clean = (w) => String(w ?? '').trim().toUpperCase();

// A pair ready to play, or null when the words don't fit together.
export function makePair(from, to, set) {
  const a = clean(from);
  const b = clean(to);
  if (!/^[A-Z]{3,5}$/.test(a) || a.length !== b.length || a === b) return null;
  const path = nicePath(a, b, { kidFriendly: set === 'kids' });
  if (!path || path.length < 3) return null; // no way through, or only one step
  const par = path.length - 1;
  return { id: [a, b].sort().join('-'), from: a, to: b, path, par, level: levelOf(par, set) };
}

const setFor = (text) => (/kid/i.test(String(text ?? '')) ? 'kids' : 'adults');

export function fromRows(table) {
  const [header, ...body] = table;
  const key = (h) => String(h).toLowerCase().replace(/[^a-z]/g, '');
  const col = Object.fromEntries((header ?? []).map((h, i) => [key(h), i]));
  const from = col.firstword ?? col.first;
  const to = col.lastword ?? col.last;
  if (from === undefined || to === undefined) throw new Error('needs "First word" and "Last word" columns');
  const out = { adults: [], kids: [] };
  const skipped = [];
  for (const row of body) {
    if (!clean(row[from]) && !clean(row[to])) continue;
    const set = setFor(col.set === undefined ? '' : row[col.set]);
    const pair = makePair(row[from], row[to], set);
    if (pair) out[set].push(pair);
    else skipped.push(`${clean(row[from]) || '?'} → ${clean(row[to]) || '?'}`);
  }
  return { pools: out, skipped };
}

const builtIn = () =>
  Object.fromEntries(
    Object.entries(bundled).map(([set, list]) => [set, list.map((text) => makePair(...text.split(' '), set)).filter(Boolean)])
  );

export async function loadPairs() {
  pools = builtIn();
  source = { kind: 'files', skipped: [] };
  const id = spreadsheetId(config.sheetUrl || sharedConfig.sheetUrl || '');
  if (!id) return;
  try {
    const sheet = fromRows(await fetchCsv(tabCsvUrl(id, config.sheetTab || 'Word Ladder')));
    if (!sheet.pools.adults.length && !sheet.pools.kids.length) return;
    // A set the sheet has no pairs for keeps its built-in ones.
    pools = Object.fromEntries(Object.keys(pools).map((k) => [k, sheet.pools[k].length ? sheet.pools[k] : pools[k]]));
    source = { kind: 'sheet', skipped: sheet.skipped };
  } catch {
    // No Word Ladder tab (Google then sends the first tab), or no internet: the built-in pairs.
  }
}

// ---- picking pairs the family hasn't played recently ----

const USED_KEY = 'ladder-used';
function usedIds() {
  try {
    return JSON.parse(localStorage.getItem(USED_KEY)) ?? [];
  } catch {
    return [];
  }
}
function markUsed(id) {
  try {
    localStorage.setItem(USED_KEY, JSON.stringify([...usedIds().filter((x) => x !== id), id].slice(-250)));
  } catch {
    /* storage unavailable */
  }
}

// letters: 0 for any length. minPar: taking turns needs at least 3 steps (with 2, whoever goes
// second always wins). avoid: pairs already played in this game.
export function pickPair({ set = 'adults', level = 1, letters = 0, minPar = 2, avoid = [] }) {
  const whole = pools[set]?.length ? pools[set] : pools.adults;
  const narrow = (list, test) => {
    const kept = list.filter(test);
    return kept.length ? kept : list;
  };
  let list = narrow(whole, (p) => p.par >= minPar);
  if (letters) list = narrow(list, (p) => p.from.length === letters);
  list = narrow(list, (p) => !avoid.includes(p.id));
  const used = usedIds();
  // Closest level first; then never played, then played longest ago; random otherwise.
  const [pair] = list
    .map((p) => ({ p, r: Math.random() }))
    .sort((a, b) => Math.abs(a.p.level - level) - Math.abs(b.p.level - level) || used.indexOf(a.p.id) - used.indexOf(b.p.id) || a.r - b.r)
    .map((x) => x.p);
  if (!pair) return null;
  markUsed(pair.id);
  // Half the time, play it the other way around: WARM → COLD.
  return Math.random() < 0.5 ? pair : { ...pair, from: pair.to, to: pair.from, path: [...pair.path].reverse() };
}
