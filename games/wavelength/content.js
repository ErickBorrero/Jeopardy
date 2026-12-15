// Wavelength cards (spectrums) and the family high score.
//
// Cards come from the Google Sheet's "Wavelength" tab when there is one, otherwise from
// games/wavelength/cards.json. Sheet columns (header names are not case-sensitive, order doesn't matter):
//   Left | Right | Set
//   Left / Right: the two ends of the spectrum, e.g. "Cold" and "Hot".
//   Set: blank for the regular cards, "Kids" for the kids' set, "Spanish" (or "Español") for the Spanish set.
//
// High scores: kept on this computer, and also in the sheet's "Wavelength Scores" tab when
// "scoresUrl" in games/wavelength/config.json is set (see games/wavelength/scores-setup.md). The best score
// is kept for each deck size, so a 7-card game is compared with other 7-card games.
import wlConfig from './config.json';
import bundled from './cards.json';
import { SETS } from './game.js';
import sharedConfig from '../../shared/config.json';
import { fetchCsv, spreadsheetId, tabCsvUrl } from '../../shared/sheet.js';

export const config = wlConfig;

// A card: { id, left, right, set }
const emptyPools = () => Object.fromEntries(Object.keys(SETS).map((k) => [k, []]));
export let pools = emptyPools();
export let source = { kind: 'files' }; // { kind: 'sheet' | 'files', error?: string }

// The Set column: blank → regular, "Kids"/"Niños" → kids, "Spanish"/"Español" → Spanish
// (the Spanish set has no kids' version: "Spanish Kids" is just Spanish).
export function setFor(text) {
  const t = String(text ?? '').toLowerCase();
  if (/span|espa[ñn]ol/.test(t)) return 'spanish';
  if (/kid|ni[ñn]o/.test(t)) return 'kids';
  return 'standard';
}

const card = (set, left, right, prefix = '') => ({ id: `${prefix}${set}:${left}|${right}`, left, right, set });

function fromBundled(data) {
  const out = emptyPools();
  for (const set of Object.keys(out)) {
    for (const [left, right] of data[set] ?? []) if (left && right) out[set].push(card(set, left.trim(), right.trim()));
  }
  return out;
}

export function fromRows(table) {
  const [header, ...body] = table;
  const key = (h) => String(h).toLowerCase().replace(/[^a-z0-9]/g, '');
  const col = Object.fromEntries((header ?? []).map((h, i) => [key(h), i]));
  if (col.left === undefined || col.right === undefined) throw new Error('The Wavelength tab needs "Left" and "Right" columns in its first row.');
  const get = (row, name) => (col[name] === undefined ? '' : String(row[col[name]] ?? '').trim());
  const out = emptyPools();
  for (const row of body) {
    const left = get(row, 'left');
    const right = get(row, 'right');
    if (!left || !right) continue;
    const set = setFor(get(row, 'set'));
    out[set].push(card(set, left, right, 'sheet-'));
  }
  if (!Object.values(out).some((list) => list.length)) throw new Error('No cards were found in the sheet.');
  return out;
}

const sheetId = () => spreadsheetId(config.sheetUrl || sharedConfig.sheetUrl || '');

export async function loadCards() {
  const builtIn = fromBundled(bundled);
  const id = sheetId();
  pools = builtIn;
  if (id) {
    try {
      const data = fromRows(await fetchCsv(tabCsvUrl(id, config.sheetTab || 'Wavelength')));
      // Any set the sheet has no rows for keeps its built-in cards.
      pools = Object.fromEntries(Object.keys(builtIn).map((k) => [k, data[k].length ? data[k] : builtIn[k]]));
      source = { kind: 'sheet' };
    } catch (err) {
      // No Wavelength tab yet (Google then sends the first tab), or it couldn't be read.
      source = { kind: 'files', error: err.message || String(err) };
    }
  }
  loadSheetScores(); // in the background; the setup screen shows it when it arrives
}

// For tests: use these cards instead of loading anything.
export function setPools(next) {
  pools = next;
}

// ---- picking cards the family hasn't played recently ----

const USED_KEY = 'wavelength-used';
function recent() {
  try {
    return new Set(JSON.parse(localStorage.getItem(USED_KEY)) ?? []);
  } catch {
    return new Set();
  }
}
function markUsed(id) {
  const used = [...recent()].filter((x) => x !== id);
  used.push(id);
  try {
    localStorage.setItem(USED_KEY, JSON.stringify(used.slice(-300)));
  } catch {
    /* storage unavailable */
  }
}

// One card from `set` that isn't in `avoid` (this game's cards), preferring ones not played recently.
// An empty set borrows the regular cards.
export function pickCard(set, avoid = []) {
  const pool = pools[set]?.length ? pools[set] : pools.standard;
  if (!pool?.length) return null;
  const fresh = pool.filter((c) => !avoid.includes(c.id));
  const choices = fresh.length ? fresh : pool;
  const used = recent();
  const unplayed = choices.filter((c) => !used.has(c.id));
  const list = unplayed.length ? unplayed : choices;
  const c = list[Math.floor(Math.random() * list.length)];
  markUsed(c.id);
  return c;
}

// Where the target lands: anywhere from 5 to 95, so even the edges get used.
export const randomTarget = () => Math.round((5 + Math.random() * 90) * 10) / 10;

// ---- the family high score ----

const SCORES_KEY = 'wavelength-scores';
let sheetScores = []; // rows read from the sheet's scores tab
let sheetListeners = new Set();
export const onSheetScores = (l) => {
  sheetListeners.add(l);
  return () => sheetListeners.delete(l);
};

export function localScores() {
  try {
    const list = JSON.parse(localStorage.getItem(SCORES_KEY));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

async function loadSheetScores() {
  const id = sheetId();
  if (!id) return;
  try {
    const [header = [], ...body] = await fetchCsv(tabCsvUrl(id, config.scoresTab || 'Wavelength Scores'));
    const key = (h) => String(h).toLowerCase().replace(/[^a-z]/g, '');
    const col = Object.fromEntries(header.map((h, i) => [key(h), i]));
    if (col.score === undefined || col.deck === undefined) return; // no scores tab yet
    sheetScores = body
      .map((r) => ({
        date: r[col.date] ?? '',
        score: Number(r[col.score]),
        deck: Number(r[col.deck]),
        players: r[col.players] ?? '',
      }))
      .filter((s) => Number.isFinite(s.score) && Number.isFinite(s.deck));
    sheetListeners.forEach((l) => l());
  } catch {
    /* no scores tab */
  }
}

// The best game so far for this deck size (from this computer and the sheet): { score, date, players } or null.
export function bestFor(deck) {
  let best = null;
  for (const s of [...localScores(), ...sheetScores]) {
    if (Number(s.deck) !== Number(deck)) continue;
    if (!best || s.score > best.score) best = s;
  }
  return best;
}

// Save a finished game. Returns true if it beat the best score for its deck size.
export function saveScore(rec) {
  const before = bestFor(rec.deck);
  const list = [...localScores(), rec].slice(-200);
  try {
    localStorage.setItem(SCORES_KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable */
  }
  // The sheet only takes new rows through its Apps Script web app (games/wavelength/scores-setup.md).
  if (config.scoresUrl) {
    fetch(config.scoresUrl, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(rec) }).catch(() => {});
  }
  return rec.score > (before?.score ?? 0);
}
