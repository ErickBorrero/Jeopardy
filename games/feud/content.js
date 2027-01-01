// Family Feud questions: from the Google Sheet's "Feud" tab when there is one,
// otherwise from games/feud/questions.json, and kids.json for the kids' version.
//
// Sheet columns (header names are not case-sensitive, order doesn't matter):
//   Question | Round | Set | Answer 1 | Points 1 | Answer 2 | Points 2 | … up to Answer 8 / Points 8
// For players whose phone is in Spanish (optional; a blank cell shows the English there):
//   Question (Spanish) | Answer 1 (Spanish) | … up to Answer 8 (Spanish)
// Leave Round blank for a normal round, or write "Fast Money" for a Fast Money question. Set: "Kids" for the kids' version,
// blank for the regular one.
import feudConfig from './config.json';
import regular from './questions.json';
import kids from './kids.json';
import sharedConfig from '../../shared/config.json';
import { nextCards } from '../../shared/cards.js';
import { fetchCsv, spreadsheetId, tabCsvUrl } from '../../shared/sheet.js';

export const config = feudConfig;
// A setting from config.json. The kids' version has a few of its own, under "kids".
export const setting = (name, set) => (set === 'kids' ? config.kids?.[name] : null) ?? config[name];

const bundled = { standard: regular, kids };
const NONE = { rounds: [], fastMoney: [] };

// Live binding, filled in by loadFeud(): the questions of the regular version and of the kids' version. builtIn: they're not from the sheet.
export let questions = { standard: NONE, kids: NONE };
export let source = { kind: 'files' }; // { kind: 'sheet' | 'files', error?: string }

const MAX_ANSWERS = 8;
const setFor = (text) => (/kid|ni[ñn]o/i.test(text) ? 'kids' : 'standard');

// The built-in questions in Spanish, for sheet rows whose Spanish cells are empty.
const known = new Map(Object.values(bundled).flatMap((b) => [...b.rounds, ...b.fastMoney]).map((q) => [q.question.toLowerCase(), q]));
const builtInEs = (q, text) => q?.answers.find((a) => a.text.toLowerCase() === text.toLowerCase())?.es;

// Turns sheet rows into { standard: { rounds, fastMoney }, kids: { rounds, fastMoney } }.
export function fromRows(table) {
  const [header, ...body] = table;
  const key = (h) => String(h).toLowerCase().replace(/[^a-z0-9]/g, '');
  const col = Object.fromEntries((header ?? []).map((h, i) => [key(h), i]));
  if (col.question === undefined) throw new Error('The Feud tab needs a "Question" column in its first row.');
  const get = (row, name) => (col[name] === undefined ? '' : String(row[col[name]] ?? '').trim());

  const out = { standard: { rounds: [], fastMoney: [] }, kids: { rounds: [], fastMoney: [] } };
  for (const row of body) {
    const question = get(row, 'question');
    if (!question) continue;
    const answers = [];
    const built = known.get(question.toLowerCase());
    for (let i = 1; i <= MAX_ANSWERS; i++) {
      const text = get(row, `answer${i}`);
      const points = Number(get(row, `points${i}`).replace(/[^\d.-]/g, ''));
      const es = get(row, `answer${i}spanish`) || builtInEs(built, text);
      if (text) answers.push({ text, ...(es ? { es } : {}), points: Number.isFinite(points) ? Math.round(points) : 0 });
    }
    if (!answers.length) continue;
    answers.sort((a, b) => b.points - a.points);
    const fast = /fast/i.test(get(row, 'round'));
    const es = get(row, 'questionspanish') || built?.es;
    out[setFor(get(row, 'set'))][fast ? 'fastMoney' : 'rounds'].push({ question, ...(es ? { es } : {}), answers });
  }
  if (!out.standard.rounds.length) throw new Error('No Feud questions were found in the sheet.');
  return out;
}

// prefix: the kids' questions have ids of their own.
function withIds(data, prefix = '') {
  const ids = (list, kind) => list.map((q, i) => ({ ...q, id: `${prefix}${kind}${i}:${q.question}` }));
  const rounds = ids(data.rounds, 'r');
  const fastMoney = ids(data.fastMoney, 'f');
  return {
    rounds,
    // Not enough Fast Money questions? Borrow from the rounds.
    fastMoney: fastMoney.length < 5 ? [...fastMoney, ...rounds.slice(-(5 - fastMoney.length))] : fastMoney,
    builtIn: Object.values(bundled).includes(data),
  };
}
// A version with no rounds in the sheet keeps its built-in questions.
function apply(data) {
  questions = { standard: withIds(data.standard), kids: withIds(data.kids.rounds.length ? data.kids : bundled.kids, 'k') };
}

export async function loadFeud() {
  const id = spreadsheetId(config.sheetUrl || sharedConfig.sheetUrl || '');
  if (id) {
    try {
      apply(fromRows(await fetchCsv(tabCsvUrl(id, config.sheetTab || 'Feud'))));
      source = { kind: 'sheet' };
      return;
    } catch (err) {
      // No Feud tab yet (Google then sends the first tab), or it couldn't be read.
      source = { kind: 'files', error: err.message || String(err) };
    }
  }
  apply(bundled);
}

// Which questions were played, the latest at the end, so games don't repeat.
const USED_KEY = 'feud-used';
function usedIds() {
  try {
    return JSON.parse(localStorage.getItem(USED_KEY)) ?? [];
  } catch {
    return [];
  }
}
export function markUsed(ids) {
  try {
    localStorage.setItem(USED_KEY, JSON.stringify([...usedIds().filter((id) => !ids.includes(id)), ...ids]));
  } catch {
    /* storage unavailable */
  }
}
// Questions nobody has seen come first. After that it's the ones played longest ago, so the last games stay away.
export const pickQuestions = (list, count) => nextCards(list, count, usedIds());
