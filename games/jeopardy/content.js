// Loads the game content: config, categories and the Final Jeopardy clue.
//
// Questions come from a Google Sheet when `sheetUrl` is set in shared/config.json,
// so you can change them without redeploying. If the sheet isn't set or can't
// be loaded, categories/ and final.json in this folder are used.
//
// The kids' version has its own, easier categories: the sheet's "Kids Mix" tab, or kids.json. Every game gets a mix of
// six of them that haven't been played lately.
import sharedConfig from '../../shared/config.json';
import { nextCards } from '../../shared/cards.js';
import { fetchCsv, spreadsheetId, tabCsvUrl, toCsvUrl } from '../../shared/sheet.js';
import config from './config.json';
import bundledFinal from './final.json';
import bundledKids from './kids.json';

const modules = import.meta.glob('./categories/*.json', { eager: true });

// Live bindings: they are filled in by loadContent() before the app renders.
export let categories = [];
export let finalClue = null;
export let rows = 0;
export let hasFinal = false;
// Where the questions came from: { kind: 'sheet' | 'files', error?: string }
export let source = { kind: 'files' };
export let currentSet = 'standard'; // or 'kids'
// Games listed in the sheet's "Boards" tab: [{ name, description, kids }]. The ones for kids are in both versions.
export let boards = [];
export let currentBoard = null; // null: the kids' mix, or there's no Boards tab
export const boardsFor = (set) => (set === 'kids' ? boards.filter((b) => b.kids) : boards);

const BOARDS_TAB = 'Boards';
const KIDS_TAB = 'Kids Mix';
const MIX_SIZE = 6; // categories in a mix
// What this browser remembers:
const SET_KEY = 'jeopardy-set';
const BOARD_KEYS = { standard: 'jeopardy-board', kids: 'jeopardy-kids-board' }; // the last board, for each version
const MIX_KEY = 'jeopardy-kids-mix'; // the mix on the TV, so a refresh in the middle of a game brings back the same one
const PLAYED_KEY = 'jeopardy-kids-played'; // the kids' categories and Finals that were played, the latest at the end

export { config };
// A setting from config.json. The kids' version has a few of its own, under "kids".
export const setting = (name) => (currentSet === 'kids' ? config.kids?.[name] : null) ?? config[name];

const sheetUrl = () => (config.sheetUrl || sharedConfig.sheetUrl || '').trim();

function withValues(clues) {
  return clues.map((c, i) => ({
    ...c,
    value: c.value ?? config.values[i] ?? (i + 1) * 200,
  }));
}

function fromFiles() {
  return Object.entries(modules)
    .filter(([path]) => !path.split('/').pop().startsWith('_'))
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
    .map(([path, mod]) => {
      const data = mod.default ?? mod;
      return { id: path, name: data.name ?? 'Untitled', ...(data.nameEs ? { es: data.nameEs } : {}), clues: withValues(data.clues ?? []) };
    });
}

// The built-in clues in Spanish, by their English text: for sheet rows whose Spanish cells are empty.
const plain = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const known = new Map();
[...Object.values(modules).map((mod) => mod.default ?? mod), ...bundledKids.categories].forEach((data) => {
  (data.clues ?? []).forEach((c) => c.es && known.set(plain(c.clue), { category: data.nameEs, ...c.es }));
});
[bundledFinal, ...bundledKids.finals].forEach((f) => f.es && known.set(plain(f.clue), f.es));

const truthy = (v) => /^(true|yes|y|x|1|✓|✔)$/i.test(String(v ?? '').trim());

// Turns sheet rows into { categories, final, finals }.
// Columns (header names are not case-sensitive, order doesn't matter):
//   Category | Clue | Answer | Value | Daily Double | Image | Round
// For players whose phone is in Spanish (optional; a blank cell shows the English there):
//   Category (Spanish) | Clue (Spanish) | Answer (Spanish)
// Clues are listed in tier order within each category. Categories appear on
// the board in the order they first show up in the sheet. A row with
// Round = "Final" is the Final Jeopardy clue. (The kids' tab has several: finals.)
export function fromRows(table) {
  const [header, ...body] = table;
  if (!header) throw new Error('The sheet is empty.');
  const key = (h) => h.toLowerCase().replace(/[^a-z]/g, '');
  const col = Object.fromEntries(header.map((h, i) => [key(h), i]));
  const get = (row, ...names) => {
    for (const n of names) if (col[n] !== undefined) return (row[col[n]] ?? '').trim();
    return '';
  };
  for (const required of ['category', 'clue', 'answer']) {
    if (col[required] === undefined) {
      throw new Error(`The sheet needs a "${required[0].toUpperCase() + required.slice(1)}" column in its first row.`);
    }
  }

  const byName = new Map();
  const catEs = new Map();
  const finals = [];

  for (const row of body) {
    const category = get(row, 'category');
    const clue = get(row, 'clue');
    const answer = get(row, 'answer');
    if (!category && !clue && !answer) continue; // blank row
    const built = known.get(plain(clue)) ?? {};
    const es = { category: get(row, 'categoryspanish') || built.category, clue: get(row, 'cluespanish') || built.clue, answer: get(row, 'answerspanish') || built.answer };

    if (/^final/i.test(get(row, 'round'))) {
      finals.push({ category, clue, answer, ...(es.category || es.clue || es.answer ? { es } : {}) });
      continue;
    }
    if (!category) continue;

    const item = { clue, answer, ...(es.clue || es.answer ? { es: { clue: es.clue, answer: es.answer } } : {}) };
    if (es.category && !catEs.has(category)) catEs.set(category, es.category);
    const value = Number(get(row, 'value').replace(/[$,\s]/g, ''));
    if (get(row, 'value') && Number.isFinite(value)) item.value = value;
    if (truthy(get(row, 'dailydouble', 'dd', 'double'))) item.dailyDouble = true;
    const image = get(row, 'image', 'imageurl');
    if (image) item.image = image;

    if (!byName.has(category)) byName.set(category, []);
    byName.get(category).push(item);
  }

  if (!byName.size) throw new Error('No clues were found in the sheet.');

  const cats = [...byName.entries()].map(([name, clues], i) => ({
    id: `sheet-${i}`,
    name,
    ...(catEs.has(name) ? { es: catEs.get(name) } : {}),
    clues: withValues(clues),
  }));
  return { categories: cats, final: finals.at(-1) ?? null, finals };
}

// Reads the "Boards" tab: a "Board" column with tab names, optional "Description" and "Set" (Kids: it's for kids too).
async function fetchBoards(id) {
  const [header = [], ...body] = await fetchCsv(tabCsvUrl(id, BOARDS_TAB));
  const key = (h) => h.toLowerCase().replace(/[^a-z]/g, '');
  const nameCol = header.findIndex((h) => key(h) === 'board');
  if (nameCol < 0) return []; // no Boards tab (Google returns the first tab instead)
  const descCol = header.findIndex((h) => key(h) === 'description');
  const setCol = header.findIndex((h) => key(h) === 'set');
  return body
    .map((r) => ({ name: (r[nameCol] ?? '').trim(), description: (r[descCol] ?? '').trim(), kids: /kid|ni[ñn]o/i.test(r[setCol] ?? '') }))
    .filter((b) => b.name && b.name !== BOARDS_TAB);
}

const recall = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const remember = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable */
  }
};
const recallJson = (key) => {
  try {
    return JSON.parse(recall(key));
  } catch {
    return null;
  }
};

const fromHere = () => ({ categories: fromFiles(), final: bundledFinal, source: { kind: 'files' } });

// ---- the kids' mix
let pool = null; // all the kids' categories and Finals, once they're loaded: { categories, finals, source }

async function loadPool() {
  const built = bundledKids.categories.map(({ name, nameEs, clues }) => ({ id: name, name, ...(nameEs ? { es: nameEs } : {}), clues: withValues(clues) }));
  const id = spreadsheetId(sheetUrl());
  let source = { kind: 'files' };
  if (id) {
    try {
      const sheet = fromRows(await fetchCsv(tabCsvUrl(id, KIDS_TAB)));
      // Without this tab Google sends the first one in the sheet, which is a board.
      if (sheet.categories.length <= MIX_SIZE) throw new Error(`it has no "${KIDS_TAB}" tab`);
      return { categories: sheet.categories, finals: sheet.finals, source: { kind: 'sheet' } };
    } catch (err) {
      console.error('Could not load the kids\' categories from the Google Sheet, using the built-in ones instead.', err);
      source = { kind: 'files', error: err.message || String(err) };
    }
  }
  return { categories: built, finals: bundledKids.finals, source };
}
export const poolSize = () => pool?.categories.length ?? 0;

// For picking, a category goes by its name and a Final by its clue.
const cards = (list, id) => list.map((item) => ({ id: item[id], item }));
const idsOf = ({ categories, final }) => [...categories.map((c) => c.name), ...(final ? [final.clue] : [])];
let seen = []; // in the mixes that were on the TV since the last game: asking for different categories goes through all of them

function deal() {
  const used = [...(recallJson(PLAYED_KEY) ?? []), ...seen];
  const pick = (list, id, n) => nextCards(cards(list, id), n, used).map((c) => c.item);
  return { categories: pick(pool.categories, 'name', MIX_SIZE), final: pick(pool.finals, 'clue', 1)[0] ?? null, source: pool.source };
}

// Somebody starts a game with this mix, so it's a while before these come back.
export function markPlayed(mix) {
  const ids = idsOf(mix);
  remember(PLAYED_KEY, JSON.stringify([...(recallJson(PLAYED_KEY) ?? []).filter((id) => !ids.includes(id)), ...ids]));
  seen = [];
}

// The mix from before a refresh. A clue that was changed in the sheet since then is up to date.
function lastMix() {
  const mix = recallJson(MIX_KEY);
  if (mix?.source?.kind !== pool.source.kind) return mix;
  return {
    categories: mix.categories.map((c) => pool.categories.find((p) => p.name === c.name) ?? c),
    final: pool.finals.find((f) => f.clue === mix.final?.clue) ?? mix.final,
  };
}

// ---- what's on the board
// Reads a board: { categories, final, source }. name: a tab of the sheet. Without one it's a new mix for the kids' version,
// or else what there is without a Boards tab: the sheet's only tab, or the built-in questions.
export async function readBoard(set, name) {
  if (set === 'kids' && !name) {
    pool ??= await loadPool();
    return deal();
  }
  const url = sheetUrl();
  if (!url) return fromHere();
  try {
    return { ...fromRows(await fetchCsv(name ? tabCsvUrl(spreadsheetId(url), name) : toCsvUrl(url))), source: { kind: 'sheet' } };
  } catch (err) {
    console.error(`Could not load the ${name ? `"${name}" board` : 'Google Sheet'}, using the built-in questions instead.`, err);
    return { ...fromHere(), source: { kind: 'files', error: `${name ? `"${name}": ` : ''}${err.message || err}` } };
  }
}

function show(board) {
  categories = board.categories;
  finalClue = board.final;
  source = board.source;
  rows = Math.max(config.values.length, ...categories.map((c) => c.clues.length), 0);
  hasFinal = Boolean(config.finalJeopardy && finalClue?.clue);
}
function showMix(mix) {
  remember(MIX_KEY, JSON.stringify(mix));
  show(mix);
}
export const isMix = () => currentSet === 'kids' && !currentBoard;

// Six other categories on the TV: for the next game, or because nobody likes these.
export function newMix() {
  seen = [...seen, ...idsOf({ categories, final: finalClue })];
  showMix(deal());
}

// Puts a board on the TV, by name (the kids' version has its mix without one). Used by the setup screen's picker.
export async function loadBoard(name) {
  currentBoard = name || null;
  // Without boards the sheet couldn't be read just now. Then the last one is still the last one.
  if (boards.length) remember(BOARD_KEYS[currentSet], name || '');
  const board = await readBoard(currentSet, name);
  if (isMix()) showMix({ ...(lastMix() ?? board), source: board.source });
  else show(board);
}

// Switches the TV between the regular game and the kids' version. Each goes on with the board it had last.
export async function loadSet(set) {
  currentSet = set;
  remember(SET_KEY, set);
  const names = boardsFor(set).map((b) => b.name);
  const last = recall(BOARD_KEYS[set]);
  await loadBoard(names.includes(last) ? last : set === 'kids' ? null : names[0]);
}

// Call once before rendering the app.
export async function loadContent() {
  const id = spreadsheetId(sheetUrl());
  try {
    boards = id ? await fetchBoards(id) : [];
  } catch {
    boards = [];
  }
  await loadSet(recall(SET_KEY) === 'kids' ? 'kids' : 'standard');
}

// Picks Daily Double cells: those flagged in the categories, otherwise random ones.
export function pickDailyDoubles(cats = categories) {
  const flagged = [];
  const candidates = [];
  cats.forEach((cat, c) =>
    cat.clues.forEach((clue, r) => {
      if (clue.dailyDouble) flagged.push(`${c}-${r}`);
      if (r > 0) candidates.push(`${c}-${r}`);
    })
  );
  if (flagged.length) return flagged;
  const picks = [];
  const pool = [...candidates];
  const count = Math.min(config.dailyDoubles ?? 0, pool.length);
  while (picks.length < count) {
    picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  return picks;
}
