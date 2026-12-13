// Who Wants to Be a Millionaire questions: from the Google Sheet's "Millionaire" tab
// when there is one, otherwise from game/millionaire/questions.json.
//
// Sheet columns (header names are not case-sensitive, order doesn't matter):
//   Question | A | B | C | D | Correct | Level | Set
//   Correct: the letter (A–D) or the text of the right answer.
//   Level:   1 (easiest) to 15 (hardest). Write "FF" for a Fastest Finger First question,
//            with its 4 items in A–D in the CORRECT order (the game shuffles them).
//   Set:     leave blank for the regular questions, or write "Kids" for the kid-friendly set.
// The answers are shuffled every time a question is played, so it doesn't matter which letter the right one is in.
import milConfig from '../../game/millionaire/config.json';
import bundled from '../../game/millionaire/questions.json';
import { config as jeopardyConfig, fetchCsv, spreadsheetId, tabCsvUrl } from '../content.js';

export const config = milConfig;

// Live bindings, filled in by loadMillionaire().
// A question: { id, level, question, answers: [4], correct: 0–3, shuffle }
export let pools = { standard: [], kids: [] };
// A Fastest Finger question: { id, prompt, items: [4, in the correct order] }
export let fastest = [];
export let source = { kind: 'files' }; // { kind: 'sheet' | 'files', error?: string }

const LETTERS = ['A', 'B', 'C', 'D'];

function fromBundled(data) {
  const out = { standard: [], kids: [], fastest: [] };
  for (const set of ['standard', 'kids']) {
    for (const [level, list] of Object.entries(data[set] ?? {})) {
      for (const [question, right, ...wrong] of list) {
        out[set].push({ id: `${set}:${question}`, level: Number(level), question, answers: [right, ...wrong], correct: 0, shuffle: true });
      }
    }
  }
  out.fastest = (data.fastest ?? []).map(([prompt, ...items]) => ({ id: `ff:${prompt}`, prompt, items }));
  return out;
}

export function fromRows(table) {
  const [header, ...body] = table;
  const key = (h) => String(h).toLowerCase().replace(/[^a-z0-9]/g, '');
  const col = Object.fromEntries((header ?? []).map((h, i) => [key(h), i]));
  if (col.question === undefined) throw new Error('The Millionaire tab needs a "Question" column in its first row.');
  const get = (row, name) => (col[name] === undefined ? '' : String(row[col[name]] ?? '').trim());

  const out = { standard: [], kids: [], fastest: [] };
  for (const row of body) {
    const question = get(row, 'question');
    const answers = LETTERS.map((l) => get(row, l.toLowerCase()));
    if (!question || answers.some((a) => !a)) continue;
    const level = get(row, 'level');
    if (/^ff|fast/i.test(level)) {
      out.fastest.push({ id: `sheet-ff:${question}`, prompt: question, items: answers });
      continue;
    }
    const said = get(row, 'correct');
    let correct = LETTERS.indexOf(said.toUpperCase());
    if (correct < 0) correct = answers.findIndex((a) => a.toLowerCase() === said.toLowerCase());
    if (correct < 0) continue;
    const n = Math.round(Number(level));
    const set = /kid/i.test(get(row, 'set')) ? 'kids' : 'standard';
    out[set].push({
      id: `sheet-${set}:${question}`,
      level: Number.isFinite(n) ? Math.max(1, Math.min(15, n)) : 1,
      question,
      answers,
      correct,
      shuffle: true,
    });
  }
  if (!out.standard.length && !out.kids.length) throw new Error('No Millionaire questions were found in the sheet.');
  return out;
}

function apply(data, fallback) {
  // Anything the sheet doesn't have comes from the built-in questions.
  pools = {
    standard: data.standard.length ? data.standard : fallback.standard,
    kids: data.kids.length ? data.kids : fallback.kids,
  };
  fastest = data.fastest.length ? data.fastest : fallback.fastest;
}

export async function loadMillionaire() {
  const builtIn = fromBundled(bundled);
  const id = spreadsheetId(config.sheetUrl || jeopardyConfig.sheetUrl || '');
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
  const pool = (pools[set]?.length ? pools[set] : pools.standard).filter((q) => !avoid.includes(q.id));
  if (!pool.length) return null;
  let candidates = [];
  for (let d = 0; !candidates.length && d <= 15; d++) {
    candidates = pool.filter((q) => Math.abs(q.level - level) === d);
  }
  const q = pickFresh(candidates);
  if (!q.shuffle) return { id: q.id, level: q.level, question: q.question, answers: q.answers, correct: q.correct };
  const order = shuffle([0, 1, 2, 3]);
  return {
    id: q.id,
    level: q.level,
    question: q.question,
    answers: order.map((i) => q.answers[i]),
    correct: order.indexOf(q.correct),
  };
}

// A Fastest Finger question. items: shown A–D (shuffled); order: the right order, as indexes into items.
export function pickFastest() {
  if (!fastest.length) return null;
  const q = pickFresh(fastest);
  const shown = shuffle([0, 1, 2, 3]);
  return {
    id: q.id,
    prompt: q.prompt,
    items: shown.map((i) => q.items[i]),
    order: [0, 1, 2, 3].map((k) => shown.indexOf(k)),
  };
}
