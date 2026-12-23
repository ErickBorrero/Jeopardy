// Family Feud questions: from the Google Sheet's "Feud" tab when there is one,
// otherwise from games/feud/questions.json.
//
// Sheet columns (header names are not case-sensitive, order doesn't matter):
//   Question | Round | Answer 1 | Points 1 | Answer 2 | Points 2 | … up to Answer 8 / Points 8
// For players whose phone is in Spanish (optional; a blank cell shows the English there):
//   Question (Spanish) | Answer 1 (Spanish) | … up to Answer 8 (Spanish)
// Leave Round blank for a normal round, or write "Fast Money" for a Fast Money question.
import feudConfig from './config.json';
import bundled from './questions.json';
import sharedConfig from '../../shared/config.json';
import { fetchCsv, spreadsheetId, tabCsvUrl } from '../../shared/sheet.js';

export const config = feudConfig;

// Live bindings, filled in by loadFeud().
export let rounds = [];
export let fastQuestions = [];
export let source = { kind: 'files' }; // { kind: 'sheet' | 'files', error?: string }

const MAX_ANSWERS = 8;

// The built-in questions in Spanish, for sheet rows whose Spanish cells are empty.
const known = new Map([...bundled.rounds, ...bundled.fastMoney].map((q) => [q.question.toLowerCase(), q]));
const builtInEs = (q, text) => q?.answers.find((a) => a.text.toLowerCase() === text.toLowerCase())?.es;

export function fromRows(table) {
  const [header, ...body] = table;
  const key = (h) => String(h).toLowerCase().replace(/[^a-z0-9]/g, '');
  const col = Object.fromEntries((header ?? []).map((h, i) => [key(h), i]));
  if (col.question === undefined) throw new Error('The Feud tab needs a "Question" column in its first row.');
  const get = (row, name) => (col[name] === undefined ? '' : String(row[col[name]] ?? '').trim());

  const out = { rounds: [], fastMoney: [] };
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
    (fast ? out.fastMoney : out.rounds).push({ question, ...(es ? { es } : {}), answers });
  }
  if (!out.rounds.length) throw new Error('No Feud questions were found in the sheet.');
  return out;
}

function apply(data) {
  const withIds = (list, prefix) => list.map((q, i) => ({ ...q, id: `${prefix}${i}:${q.question}` }));
  rounds = withIds(data.rounds ?? [], 'r');
  fastQuestions = withIds(data.fastMoney ?? [], 'f');
  // Not enough Fast Money questions? Borrow from the regular rounds.
  if (fastQuestions.length < 5) fastQuestions = [...fastQuestions, ...rounds.slice(-(5 - fastQuestions.length))];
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

// Picks questions the family hasn't seen recently, so games don't repeat.
const USED_KEY = 'feud-used';
function usedIds() {
  try {
    return new Set(JSON.parse(localStorage.getItem(USED_KEY)) ?? []);
  } catch {
    return new Set();
  }
}
export function markUsed(ids) {
  const used = usedIds();
  ids.forEach((i) => used.add(i));
  try {
    localStorage.setItem(USED_KEY, JSON.stringify([...used]));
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
// Fresh questions first (shuffled), then the ones already played.
export function pickQuestions(list, count = list.length) {
  const used = usedIds();
  const fresh = shuffle(list.filter((q) => !used.has(q.id)));
  const seen = shuffle(list.filter((q) => used.has(q.id)));
  return [...fresh, ...seen].slice(0, count);
}
