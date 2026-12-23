// Loads the game content: config, categories and the Final Jeopardy clue.
//
// Questions come from a Google Sheet when `sheetUrl` is set in shared/config.json,
// so you can change them without redeploying. If the sheet isn't set or can't
// be loaded, categories/ and final.json in this folder are used.
import sharedConfig from '../../shared/config.json';
import { fetchCsv, spreadsheetId, tabCsvUrl, toCsvUrl } from '../../shared/sheet.js';
import config from './config.json';
import bundledFinal from './final.json';

const modules = import.meta.glob('./categories/*.json', { eager: true });

// Live bindings: they are filled in by loadContent() before the app renders.
export let categories = [];
export let finalClue = null;
export let rows = 0;
export let hasFinal = false;
// Where the questions came from: { kind: 'sheet' | 'files', error?: string }
export let source = { kind: 'files' };
// Games listed in the sheet's "Boards" tab: [{ name, description }]
export let boards = [];
export let currentBoard = null;

const BOARDS_TAB = 'Boards';
const BOARD_KEY = 'jeopardy-board';

export { config };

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
Object.values(modules).forEach((mod) => {
  const data = mod.default ?? mod;
  (data.clues ?? []).forEach((c) => c.es && known.set(plain(c.clue), { category: data.nameEs, ...c.es }));
});
if (bundledFinal.es) known.set(plain(bundledFinal.clue), bundledFinal.es);

const truthy = (v) => /^(true|yes|y|x|1|✓|✔)$/i.test(String(v ?? '').trim());

// Turns sheet rows into { categories, final }.
// Columns (header names are not case-sensitive, order doesn't matter):
//   Category | Clue | Answer | Value | Daily Double | Image | Round
// For players whose phone is in Spanish (optional; a blank cell shows the English there):
//   Category (Spanish) | Clue (Spanish) | Answer (Spanish)
// Clues are listed in tier order within each category. Categories appear on
// the board in the order they first show up in the sheet. A row with
// Round = "Final" is the Final Jeopardy clue.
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
  let final = null;

  for (const row of body) {
    const category = get(row, 'category');
    const clue = get(row, 'clue');
    const answer = get(row, 'answer');
    if (!category && !clue && !answer) continue; // blank row
    const built = known.get(plain(clue)) ?? {};
    const es = { category: get(row, 'categoryspanish') || built.category, clue: get(row, 'cluespanish') || built.clue, answer: get(row, 'answerspanish') || built.answer };

    if (/^final/i.test(get(row, 'round'))) {
      final = { category, clue, answer, ...(es.category || es.clue || es.answer ? { es } : {}) };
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
  return { categories: cats, final };
}

// Reads the "Boards" tab: a "Board" column with tab names, optional "Description".
async function fetchBoards(id) {
  const [header = [], ...body] = await fetchCsv(tabCsvUrl(id, BOARDS_TAB));
  const key = (h) => h.toLowerCase().replace(/[^a-z]/g, '');
  const nameCol = header.findIndex((h) => key(h) === 'board');
  if (nameCol < 0) return []; // no Boards tab (Google returns the first tab instead)
  const descCol = header.findIndex((h) => key(h) === 'description');
  return body
    .map((r) => ({ name: (r[nameCol] ?? '').trim(), description: (r[descCol] ?? '').trim() }))
    .filter((b) => b.name && b.name !== BOARDS_TAB);
}

function remembered() {
  try {
    return localStorage.getItem(BOARD_KEY);
  } catch {
    return null;
  }
}

// Loads one board (a tab of the sheet) by name. Used by the setup screen's picker.
export async function loadBoard(name) {
  const id = spreadsheetId(sheetUrl());
  currentBoard = name;
  try {
    localStorage.setItem(BOARD_KEY, name);
  } catch {
    /* storage unavailable */
  }
  try {
    const sheet = fromRows(await fetchCsv(tabCsvUrl(id, name)));
    apply(sheet.categories, sheet.final);
    source = { kind: 'sheet' };
  } catch (err) {
    console.error(`Could not load the "${name}" board, using the built-in questions instead.`, err);
    source = { kind: 'files', error: `"${name}": ${err.message || err}` };
    apply(fromFiles(), bundledFinal);
  }
}

async function fromSheet(url) {
  return fromRows(await fetchCsv(toCsvUrl(url)));
}

function apply(cats, final) {
  categories = cats;
  finalClue = final;
  rows = Math.max(config.values.length, ...categories.map((c) => c.clues.length), 0);
  hasFinal = Boolean(config.finalJeopardy && finalClue?.clue);
}

// Call once before rendering the app.
export async function loadContent() {
  const url = sheetUrl();
  const id = url && spreadsheetId(url);
  if (id) {
    try {
      boards = await fetchBoards(id);
    } catch {
      boards = [];
    }
    if (boards.length) {
      const saved = remembered();
      await loadBoard(boards.some((b) => b.name === saved) ? saved : boards[0].name);
      return;
    }
  }
  if (url) {
    try {
      const sheet = await fromSheet(url);
      apply(sheet.categories, sheet.final);
      source = { kind: 'sheet' };
      return;
    } catch (err) {
      console.error('Could not load the Google Sheet, using the built-in questions instead.', err);
      source = { kind: 'files', error: err.message || String(err) };
    }
  }
  apply(fromFiles(), bundledFinal);
}

// Picks Daily Double cells: those flagged in the categories, otherwise random ones.
export function pickDailyDoubles() {
  const flagged = [];
  const candidates = [];
  categories.forEach((cat, c) =>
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
