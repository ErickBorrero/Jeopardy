// Codenames words (and pictures for the little ones).
//
// Words come from the Google Sheet's "Codenames" tab when there is one, otherwise from
// games/codenames/cards.json. Sheet columns (header names are not case-sensitive, order doesn't matter):
//   Word | Set | Picture
//   Word: the word on the card (for picture cards: the picture's name, shown small under it).
//   Set: blank for the regular words, "Kids" for easy words, "Pictures" for picture cards,
//        "Spanish" (or "Español") for the Spanish set.
//   Spanish: the word in Spanish, for players whose phone is in Spanish (optional; blank: the built-in one).
//   Picture: an emoji (picture cards only; a row with a picture goes in the picture set).
import cnConfig from './config.json';
import bundled from './cards.json';
import bundledEs from './es.json'; // { English word: Spanish }, for players whose phone is in Spanish
import { SETS, SIZE } from './game.js';
import sharedConfig from '../../shared/config.json';
import { fetchCsv, spreadsheetId, tabCsvUrl } from '../../shared/sheet.js';

export const config = cnConfig;

// A card: { id, word, emoji?, set }
const emptyPools = () => Object.fromEntries(Object.keys(SETS).map((k) => [k, []]));
export let pools = emptyPools();
export let source = { kind: 'files' }; // { kind: 'sheet' | 'files', error?: string }

export function setFor(text, picture = '') {
  const t = String(text ?? '').toLowerCase();
  if (String(picture).trim() || /pic|emoji|dibujo/.test(t)) return 'pictures';
  if (/span|espa[ñn]ol/.test(t)) return 'spanish';
  if (/kid|ni[ñn]o/.test(t)) return 'kids';
  return 'standard';
}

const card = (set, word, emoji = '', prefix = '', es = '') => ({ id: `${prefix}${set}:${emoji}${word}`, word, ...(emoji ? { emoji } : {}), ...(set !== 'spanish' && (es || bundledEs[word]) ? { es: es || bundledEs[word] } : {}), set });

function fromBundled(data) {
  const out = emptyPools();
  for (const set of Object.keys(out)) {
    for (const item of data[set] ?? []) {
      if (Array.isArray(item)) {
        const [emoji, word] = item;
        if (emoji && word) out[set].push(card(set, word.trim(), emoji.trim()));
      } else if (item && String(item).trim()) out[set].push(card(set, String(item).trim()));
    }
  }
  return out;
}

export function fromRows(table) {
  const [header, ...body] = table;
  const key = (h) => String(h).toLowerCase().replace(/[^a-z]/g, '');
  const col = Object.fromEntries((header ?? []).map((h, i) => [key(h), i]));
  if (col.word === undefined) throw new Error('The Codenames tab needs a "Word" column in its first row.');
  const get = (row, name) => (col[name] === undefined ? '' : String(row[col[name]] ?? '').trim());
  const out = emptyPools();
  const seen = new Set();
  for (const row of body) {
    const word = get(row, 'word');
    if (!word) continue;
    const pic = get(row, 'picture') || get(row, 'emoji');
    const set = setFor(get(row, 'set'), pic);
    if (set === 'pictures' && !pic) continue; // a picture card needs its picture
    const id = `${set}:${word.toLowerCase()}`;
    if (seen.has(id)) continue;
    seen.add(id);
    out[set].push(card(set, word, set === 'pictures' ? pic : '', 'sheet-', get(row, 'spanish')));
  }
  if (!Object.values(out).some((list) => list.length)) throw new Error('No words were found in the sheet.');
  return out;
}

const sheetId = () => spreadsheetId(config.sheetUrl || sharedConfig.sheetUrl || '');

export async function loadWords() {
  const builtIn = fromBundled(bundled);
  pools = builtIn;
  const id = sheetId();
  if (!id) return;
  try {
    const data = fromRows(await fetchCsv(tabCsvUrl(id, config.sheetTab || 'Codenames')));
    // A set needs a whole board's worth of words; otherwise it keeps its built-in words.
    pools = Object.fromEntries(Object.keys(builtIn).map((k) => [k, data[k].length >= SIZE ? data[k] : builtIn[k]]));
    source = { kind: 'sheet', short: Object.keys(builtIn).filter((k) => data[k].length > 0 && data[k].length < SIZE) };
  } catch (err) {
    // No Codenames tab yet (Google then sends the first tab), or it couldn't be read.
    source = { kind: 'files', error: err.message || String(err) };
  }
}

// For tests: use these words instead of loading anything.
export function setPools(next) {
  pools = next;
}

// ---- 25 cards the family hasn't seen recently ----

const USED_KEY = 'codenames-used';
function recent() {
  try {
    return new Set(JSON.parse(localStorage.getItem(USED_KEY)) ?? []);
  } catch {
    return new Set();
  }
}

export function pickBoard(set, rand = Math.random) {
  const pool = pools[set]?.length >= SIZE ? pools[set] : pools.standard;
  const used = recent();
  const shuffle = (list) => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const fresh = shuffle(pool.filter((c) => !used.has(c.id)));
  const rest = shuffle(pool.filter((c) => used.has(c.id)));
  const board = [...fresh, ...rest].slice(0, SIZE);
  try {
    const keep = [...used].filter((id) => !board.some((c) => c.id === id));
    localStorage.setItem(USED_KEY, JSON.stringify([...keep, ...board.map((c) => c.id)].slice(-400)));
  } catch {
    /* storage unavailable */
  }
  return board.map((c) => ({ word: c.word, ...(c.emoji ? { emoji: c.emoji } : {}), ...(c.es ? { es: c.es } : {}) }));
}

// ---- co-op: the family's best game (most turns to spare), per turn limit ----

const BEST_KEY = 'codenames-coop-best';
function bests() {
  try {
    return JSON.parse(localStorage.getItem(BEST_KEY)) ?? {};
  } catch {
    return {};
  }
}
export const coopBest = (turns) => bests()[turns] ?? null;
// Returns true if this win beat the family best for this turn limit.
export function saveCoopWin(turns, spare, date) {
  const all = bests();
  const before = all[turns];
  if (before && before.spare >= spare) return false;
  all[turns] = { spare, date };
  try {
    localStorage.setItem(BEST_KEY, JSON.stringify(all));
  } catch {
    /* storage unavailable */
  }
  return true;
}
