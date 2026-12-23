// Who Wants to Be a Millionaire questions: from the Google Sheet's "Millionaire" tab
// when there is one, otherwise from games/millionaire/questions.json.
//
// Sheet columns (header names are not case-sensitive, order doesn't matter):
//   Question | A | B | C | D | Correct | Level | Set
//   Correct: the letter (A–D) or the text of the right answer.
//   Level:   1 (easiest) to 15 (hardest). Write "FF" for a Fastest Finger First question,
//            with its 4 items in A–D in the CORRECT order (the game shuffles them).
//   Set:     leave blank for the regular (adult) questions, or write Kids, Toddler, Spanish or Bible.
//            Fastest Finger rows use the Set column too, so each set has its own.
// For players whose phone is in Spanish (optional; a blank cell uses the built-in Spanish, or shows the English):
//   Question (Spanish) | A (Spanish) | B (Spanish) | C (Spanish) | D (Spanish)
// The answers are shuffled every time a question is played, so it doesn't matter which letter the right one is in.
import milConfig from './config.json';
import bundled from './questions.json';
// The same questions in Spanish, for players whose phone is in Spanish: { English question: [Spanish, { answer: respuesta }] }
import bundledEs from './es.json';
import sharedConfig from '../../shared/config.json';
import { fetchCsv, spreadsheetId, tabCsvUrl } from '../../shared/sheet.js';
import { SETS } from './game.js';

export const config = milConfig;

// Live bindings, filled in by loadMillionaire().
// A question: { id, level, question, answers: [4], correct: 0–3, shuffle }
export let pools = { standard: [], kids: [], toddler: [], spanish: [], bible: [] };
// A Fastest Finger question: { id, prompt, items: [4, in the correct order] }, per set.
export let fastest = { standard: [], kids: [], toddler: [], spanish: [], bible: [] };
export const SET_KEYS = Object.keys(SETS);
// A set with no questions borrows from the next one in its list.
const BORROW = { standard: ['standard'], kids: ['kids', 'standard'], toddler: ['toddler', 'kids', 'standard'], spanish: ['spanish', 'standard'], bible: ['bible', 'standard'] };
const chainOf = (set) => BORROW[set] ?? ['standard'];
const firstFull = (lists, set) => chainOf(set).map((k) => lists[k] ?? []).find((l) => l.length) ?? [];
export const poolFor = (set) => firstFull(pools, set);
export const fastestFor = (set) => firstFull(fastest, set);
export const anyFastest = () => SET_KEYS.some((k) => fastest[k]?.length);

// The Set column: blank = regular; Kids, Toddler, Spanish, Bible (or Niños, Bebés, Español, Biblia).
export function setFromCell(text) {
  const t = String(text ?? '').toLowerCase();
  if (/b[ií]bl/.test(t)) return 'bible';
  if (/toddl|beb[eé]|peque/.test(t)) return 'toddler';
  if (/span|espa[nñ]/.test(t)) return 'spanish';
  if (/kid|ni[nñ]o/.test(t)) return 'kids';
  return 'standard';
}
const emptySets = () => Object.fromEntries(SET_KEYS.map((k) => [k, []]));
export let source = { kind: 'files' }; // { kind: 'sheet' | 'files', error?: string }

const LETTERS = ['A', 'B', 'C', 'D'];

// A question in Spanish, answers in the same order: { question, answers }, or null when there's no translation.
// own: what the sheet says, [question, A, B, C, D] (blank: not filled in).
function spanishOf(question, answers, own = []) {
  const [q, map = {}] = bundledEs[question] ?? [];
  if (!q && !own.some(Boolean)) return null;
  return { question: own[0] || q || question, answers: answers.map((a, i) => own[i + 1] || map[a] || a) };
}

function fromBundled(data) {
  const out = { ...emptySets(), fastest: emptySets() };
  for (const set of SET_KEYS) {
    for (const [level, list] of Object.entries(data[set] ?? {})) {
      for (const [question, right, ...wrong] of list) {
        out[set].push({ id: `${set}:${question}`, level: Number(level), question, answers: [right, ...wrong], es: spanishOf(question, [right, ...wrong]), correct: 0, shuffle: true });
      }
    }
  }
  // fastest: { set: [...] } (an older file has one list, for everyone).
  const ff = Array.isArray(data.fastest) ? { standard: data.fastest } : data.fastest ?? {};
  for (const set of SET_KEYS) {
    out.fastest[set] = (ff[set] ?? []).map(([prompt, ...items]) => ({ id: set === 'standard' ? `ff:${prompt}` : `ff-${set}:${prompt}`, prompt, items, es: spanishOf(prompt, items) }));
  }
  return out;
}

export function fromRows(table) {
  const [header, ...body] = table;
  const key = (h) => String(h).toLowerCase().replace(/[^a-z0-9]/g, '');
  const col = Object.fromEntries((header ?? []).map((h, i) => [key(h), i]));
  if (col.question === undefined) throw new Error('The Millionaire tab needs a "Question" column in its first row.');
  const get = (row, name) => (col[name] === undefined ? '' : String(row[col[name]] ?? '').trim());

  const out = { ...emptySets(), fastest: emptySets() };
  for (const row of body) {
    const question = get(row, 'question');
    const answers = LETTERS.map((l) => get(row, l.toLowerCase()));
    if (!question || answers.some((a) => !a)) continue;
    const es = spanishOf(question, answers, ['questionspanish', ...LETTERS.map((l) => `${l.toLowerCase()}spanish`)].map((k) => get(row, k)));
    const level = get(row, 'level');
    const set = setFromCell(get(row, 'set'));
    if (/^ff|fast/i.test(level)) {
      out.fastest[set].push({ id: set === 'standard' ? `sheet-ff:${question}` : `sheet-ff-${set}:${question}`, prompt: question, items: answers, es });
      continue;
    }
    const said = get(row, 'correct');
    let correct = LETTERS.indexOf(said.toUpperCase());
    if (correct < 0) correct = answers.findIndex((a) => a.toLowerCase() === said.toLowerCase());
    if (correct < 0) continue;
    const n = Math.round(Number(level));
    out[set].push({
      id: `sheet-${set}:${question}`,
      level: Number.isFinite(n) ? Math.max(1, Math.min(15, n)) : 1,
      question,
      answers,
      es,
      correct,
      shuffle: true,
    });
  }
  if (!SET_KEYS.some((k) => out[k].length)) throw new Error('No Millionaire questions were found in the sheet.');
  return out;
}

function apply(data, fallback) {
  // Anything the sheet doesn't have comes from the built-in questions.
  // (per set: a sheet with only adult questions still gets the built-in toddler set, and so on)
  pools = Object.fromEntries(SET_KEYS.map((k) => [k, data[k].length ? data[k] : fallback[k]]));
  fastest = Object.fromEntries(SET_KEYS.map((k) => [k, data.fastest[k].length ? data.fastest[k] : fallback.fastest[k]]));
}

export async function loadMillionaire() {
  const builtIn = fromBundled(bundled);
  const id = spreadsheetId(config.sheetUrl || sharedConfig.sheetUrl || '');
  if (id) {
    try {
      apply(fromRows(await fetchCsv(tabCsvUrl(id, config.sheetTab || 'Millionaire'))), builtIn);
      source = { kind: 'sheet' };
      return;
    } catch (err) {
      // No Millionaire tab yet (Google then sends the first tab), or it couldn't be read.
      source = { kind: 'files', error: err.message || String(err) };
    }
  }
  apply(builtIn, builtIn);
}

// ---- picking questions the family hasn't seen recently ----

const USED_KEY = 'millionaire-used';
function usedIds() {
  try {
    return new Set(JSON.parse(localStorage.getItem(USED_KEY)) ?? []);
  } catch {
    return new Set();
  }
}
export function markUsed(id) {
  const used = usedIds();
  used.add(id);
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
const pickFresh = (list) => {
  const used = usedIds();
  const fresh = list.filter((q) => !used.has(q.id));
  const from = fresh.length ? fresh : list;
  return from[Math.floor(Math.random() * from.length)];
};

// A question for this level (or the nearest level that has one), answers shuffled.
export function pickQuestion(set, level, avoid = []) {
  const pool = poolFor(set).filter((q) => !avoid.includes(q.id));
  if (!pool.length) return null;
  let candidates = [];
  for (let d = 0; !candidates.length && d <= 15; d++) {
    candidates = pool.filter((q) => Math.abs(q.level - level) === d);
  }
  const q = pickFresh(candidates);
  if (!q.shuffle) return { id: q.id, level: q.level, question: q.question, answers: q.answers, es: q.es ?? null, correct: q.correct };
  const order = shuffle([0, 1, 2, 3]);
  return {
    id: q.id,
    level: q.level,
    question: q.question,
    answers: order.map((i) => q.answers[i]),
    es: q.es ? { question: q.es.question, answers: order.map((i) => q.es.answers[i]) } : null,
    correct: order.indexOf(q.correct),
  };
}

// A Fastest Finger question from a set. items: shown A–D (shuffled); order: the right order, as indexes into items.
export function pickFastest(set = 'standard') {
  const list = fastestFor(set);
  if (!list.length) return null;
  const q = pickFresh(list);
  const shown = shuffle([0, 1, 2, 3]);
  return {
    id: q.id,
    prompt: q.prompt,
    items: shown.map((i) => q.items[i]),
    es: q.es ? { prompt: q.es.question, options: shown.map((i) => q.es.answers[i]) } : null,
    order: [0, 1, 2, 3].map((k) => shown.indexOf(k)),
  };
}
