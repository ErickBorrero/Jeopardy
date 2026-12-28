// Pyramid categories.
//
// They come from the Google Sheet's "Pyramid" tab when there is one, otherwise from
// games/pyramid/words.json. Sheet columns (header names are not case-sensitive, order doesn't matter):
//   Set | Round | Category | Description | Word 1 | Word 2 | … | Word 7
//   Set: blank for the regular words, "Kids" for easy words, "Spanish" (or "Español") for the Spanish set.
//   Round: blank for the main game, "Winner's Circle" for the bonus round.
//   Main game: Category is the name on the pyramid ("Life's a Beach"), Description says what the words have in
//     common ("Things you see at the beach"), and there are 7 words.
//   Winner's Circle: Category is what the partner has to say ("Things you sit on"). The words are examples
//     (at least 3): only the computer uses them, as its clues when somebody plays alone on a phone.
import pyConfig from './config.json';
import bundled from './words.json';
import { BOXES, SETS, WORDS } from './game.js';
import sharedConfig from '../../shared/config.json';
import { nextCards } from '../../shared/cards.js';
import { fetchCsv, spreadsheetId, tabCsvUrl } from '../../shared/sheet.js';

export const config = pyConfig;

// pools[set] = { main: [{ id, title, hint, words }], circle: [{ id, text, clues }] }
const emptyPools = () => Object.fromEntries(Object.keys(SETS).map((k) => [k, { main: [], circle: [] }]));
export let pools = emptyPools();
export let source = { kind: 'files' }; // { kind: 'sheet' | 'files', error?: string, skipped?: rows without enough words }

export function setFor(text) {
  const t = String(text ?? '').toLowerCase();
  if (/span|espa[ñn]ol/.test(t)) return 'spanish';
  if (/kid|ni[ñn]o/.test(t)) return 'kids';
  return 'standard';
}

const mainCat = (set, title, hint, words) => ({ id: `${set}:${title.toLowerCase()}`, title, hint, words });
const circleCat = (set, text, clues) => ({ id: `${set}:wc:${text.toLowerCase()}`, text, clues });

export function fromBundled(data) {
  const out = emptyPools();
  for (const set of Object.keys(out)) {
    out[set].main = (data[set]?.main ?? []).map(([title, hint, words]) => mainCat(set, title, hint, words));
    out[set].circle = (data[set]?.circle ?? []).map(([text, clues]) => circleCat(set, text, clues));
  }
  return out;
}

export function fromRows(table) {
  const [header, ...body] = table;
  const key = (h) => String(h).toLowerCase().replace(/[^a-z0-9]/g, '');
  const col = Object.fromEntries((header ?? []).map((h, i) => [key(h), i]));
  if (col.category === undefined || col.word1 === undefined) throw new Error('The Pyramid tab needs "Category" and "Word 1" to "Word 7" columns in its first row.');
  const get = (row, name) => (col[name] === undefined ? '' : String(row[col[name]] ?? '').trim());
  const out = emptyPools();
  const seen = new Set();
  let skipped = 0;
  for (const row of body) {
    const title = get(row, 'category');
    if (!title) continue;
    const words = Array.from({ length: WORDS }, (_, i) => get(row, `word${i + 1}`)).filter(Boolean);
    const set = setFor(get(row, 'set'));
    const circle = /circle|c[ií]rculo|bonus/i.test(get(row, 'round'));
    const cat = circle ? circleCat(set, title, words) : mainCat(set, title, get(row, 'description'), words);
    if (words.length < (circle ? 3 : WORDS)) {
      skipped += 1;
      continue;
    }
    if (seen.has(cat.id)) continue;
    seen.add(cat.id);
    out[set][circle ? 'circle' : 'main'].push(cat);
  }
  if (!Object.values(out).some((p) => p.main.length || p.circle.length)) throw new Error('No categories were found in the sheet.');
  return { pools: out, skipped };
}

const sheetId = () => spreadsheetId(config.sheetUrl || sharedConfig.sheetUrl || '');

export async function loadPyramid() {
  const builtIn = fromBundled(bundled);
  pools = builtIn;
  const id = sheetId();
  if (!id) return;
  try {
    const { pools: data, skipped } = fromRows(await fetchCsv(tabCsvUrl(id, config.sheetTab || 'Pyramid')));
    // A set needs a whole pyramid's worth of categories; otherwise it keeps its built-in ones.
    pools = Object.fromEntries(
      Object.keys(builtIn).map((k) => [k, Object.fromEntries(['main', 'circle'].map((r) => [r, data[k][r].length >= BOXES ? data[k][r] : builtIn[k][r]]))])
    );
    source = { kind: 'sheet', skipped };
  } catch (err) {
    // No Pyramid tab yet (Google then sends the first tab), or it couldn't be read.
    source = { kind: 'files', error: err.message || String(err) };
  }
}

// ---- categories the family hasn't seen recently ----

// This browser remembers them, for all the sets together. The limit has to stay far above the number of categories: at
// 200 the oldest ones were forgotten, so they counted as new and came back while others had never been played.
const USED_KEY = 'pyramid-used';
const REMEMBER = 5000;
function recent() {
  try {
    return JSON.parse(localStorage.getItem(USED_KEY)) ?? [];
  } catch {
    return [];
  }
}

// n categories: the ones nobody has seen first. Once they've all been played, it's luck among the quarter that was played
// longest ago. So a category stays away for most of the list, and an old pyramid doesn't come back with the same boxes.
// A short list has a little more to choose from than it needs, for the same reason.
export function draw(pool, n, used = [], rand = Math.random) {
  const cards = nextCards(pool, n, used, rand, Math.max(n + 2, Math.ceil(pool.length / 4)));
  // When there are fewer than n, they go around again, and the one played last is the last in line.
  const age = new Map(used.map((id, i) => [id, i])); // higher: more recent
  cards.sort((a, b) => (age.get(a.id) ?? -1) - (age.get(b.id) ?? -1));
  return Array.from({ length: n }, (_, i) => cards[i % cards.length]);
}

function pick(set, round, n, rand) {
  const used = recent();
  const out = draw(pools[set][round], n, used, rand);
  try {
    const ids = [...new Set(out.map((c) => c.id))];
    localStorage.setItem(USED_KEY, JSON.stringify([...used.filter((id) => !ids.includes(id)), ...ids].slice(-REMEMBER)));
  } catch {
    /* storage unavailable */
  }
  return out;
}

// n boxes for the pyramid. Each box has a category for every set that's playing, so the pyramid can
// show each team its own.
export function pickTiles(sets, n, rand = Math.random) {
  const cats = Object.fromEntries([...new Set(sets)].map((set) => [set, pick(set, 'main', n, rand)]));
  return Array.from({ length: n }, (_, i) => ({ cats: Object.fromEntries(Object.entries(cats).map(([set, list]) => [set, { title: list[i].title, hint: list[i].hint, words: list[i].words }])) }));
}

export const pickCircle = (set, rand = Math.random) => pick(set, 'circle', BOXES, rand).map((c) => c.text);
export const pickCircleWithClues = (set, rand = Math.random) => pick(set, 'circle', BOXES, rand).map(({ text, clues }) => ({ text, clues }));
