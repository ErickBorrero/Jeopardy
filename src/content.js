// Loads the game content: config, categories and the Final Jeopardy clue.
//
// Questions come from a Google Sheet when `sheetUrl` is set in game/config.json,
// so you can change them without redeploying. If the sheet isn't set or can't
// be loaded, the JSON files in game/categories/ and game/final.json are used.
import config from '../game/config.json';
import bundledFinal from '../game/final.json';
import { parseCsv } from './csv.js';

const modules = import.meta.glob('../game/categories/*.json', { eager: true });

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
      return { id: path, name: data.name ?? 'Untitled', clues: withValues(data.clues ?? []) };
    });
}

// Accepts any of these and returns a URL that serves CSV:
//   - "Publish to web" CSV link:  https://docs.google.com/spreadsheets/d/e/2PACX-.../pub?output=csv
//   - "Publish to web" page link: https://docs.google.com/spreadsheets/d/e/2PACX-.../pubhtml
//   - normal share/edit link:     https://docs.google.com/spreadsheets/d/<ID>/edit#gid=0
//     (the sheet must be shared as "Anyone with the link can view")
export function toCsvUrl(url) {
  const u = new URL(url.trim(), globalThis.location?.href);
  if (u.hostname !== 'docs.google.com') return u.toString();

  const published = u.pathname.match(/\/spreadsheets\/d\/e\/([^/]+)/);
  if (published) {
    const out = new URL(`https://docs.google.com/spreadsheets/d/e/${published[1]}/pub`);
    const gid = u.searchParams.get('gid') ?? u.hash.match(/gid=(\d+)/)?.[1];
    if (gid) out.searchParams.set('gid', gid);
    out.searchParams.set('single', 'true');
    out.searchParams.set('output', 'csv');
    return out.toString();
  }

  const shared = u.pathname.match(/\/spreadsheets\/d\/([^/]+)/);
  if (shared) {
    const out = new URL(`https://docs.google.com/spreadsheets/d/${shared[1]}/gviz/tq`);
    out.searchParams.set('tqx', 'out:csv');
    out.searchParams.set('headers', '1');
    const gid = u.searchParams.get('gid') ?? u.hash.match(/gid=(\d+)/)?.[1];
    if (gid) out.searchParams.set('gid', gid);
    return out.toString();
  }

  return u.toString();
}

const truthy = (v) => /^(true|yes|y|x|1|✓|✔)$/i.test(String(v ?? '').trim());

// Turns sheet rows into { categories, final }.
// Columns (header names are not case-sensitive, order doesn't matter):
//   Category | Clue | Answer | Value | Daily Double | Image | Round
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
  let final = null;

  for (const row of body) {
    const category = get(row, 'category');
    const clue = get(row, 'clue');
    const answer = get(row, 'answer');
    if (!category && !clue && !answer) continue; // blank row

    if (/^final/i.test(get(row, 'round'))) {
      final = { category, clue, answer };
      continue;
    }
    if (!category) continue;

    const item = { clue, answer };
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
    clues: withValues(clues),
  }));
  return { categories: cats, final };
}

// The spreadsheet ID from a normal share/edit link (not a "Publish to web" link).
export function spreadsheetId(url) {
  try {
    const m = new URL(url.trim()).pathname.match(/\/spreadsheets\/d\/(?!e\/)([^/]+)/);
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

// CSV link for one tab, picked by its name.
export function tabCsvUrl(id, tabName) {
  const out = new URL(`https://docs.google.com/spreadsheets/d/${id}/gviz/tq`);
  out.searchParams.set('tqx', 'out:csv');
  out.searchParams.set('headers', '1');
  out.searchParams.set('sheet', tabName);
  return out.toString();
}

export async function fetchCsv(csvUrl) {
  const res = await fetch(csvUrl, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Google returned ${res.status}. Check that the sheet is shared or published.`);
  const text = await res.text();
  if (/^\s*<(!doctype|html)/i.test(text)) {
    throw new Error('Got a web page instead of CSV. Share the sheet as "Anyone with the link can view", or publish it to the web.');
  }
  return parseCsv(text);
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
  const id = spreadsheetId(config.sheetUrl ?? '');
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
    console.error(`Could not load the "${name}" board, using the game/ files instead.`, err);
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
  const url = config.sheetUrl?.trim();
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
      console.error('Could not load the Google Sheet, using the game/ files instead.', err);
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
