// What has to be true of each tab of the Google Sheet. Each function takes the table the game gets from Google
// (first row: the headers) and returns a list of problems, empty when everything is fine.
//
// Why: Google decides what kind of column each one is, and sends an EMPTY cell for anything that doesn't fit
// (a number in a column of words, "FF" in a column of numbers). The games skip rows with an empty cell, so
// questions disappear without a word. That hid 71 Millionaire questions until 2026-12-23.
import * as jeopardy from '../games/jeopardy/content.js';
import * as feud from '../games/feud/content.js';
import * as millionaire from '../games/millionaire/content.js';
import * as codenames from '../games/codenames/content.js';
import * as chain from '../games/chain/content.js';
import * as wavelength from '../games/wavelength/content.js';
import * as pyramid from '../games/pyramid/content.js';
import * as ladder from '../games/ladder/content.js';

const FIX = 'If the cell looks filled in, set the whole column to Format > Number > Plain text and type it again.';
const norm = (h) => String(h ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

function read(table) {
  const head = (table[0] ?? []).map(norm);
  const rows = table.slice(1).map((cells, i) => {
    const get = (name) => String(cells[head.indexOf(norm(name))] ?? '').trim();
    return { n: i + 2, get };
  });
  return { head, rows };
}

// Rows with something in `any` need something in every one of `all`.
function filled(tab, rows, any, all) {
  const out = [];
  for (const r of rows) {
    if (!any.some((c) => r.get(c))) continue;
    const empty = all(r).filter((c) => !r.get(c));
    if (empty.length) out.push(`${tab}, row ${r.n} (${any.map(r.get).find(Boolean).slice(0, 60)}): the game gets nothing for ${empty.join(', ')}. ${FIX}`);
  }
  return out;
}
const count = (tab, rows, loaded) => (rows === loaded ? [] : [`${tab}: ${rows} rows in the sheet, but the game only uses ${loaded}.`]);
const load = (tab, fn, table, then) => {
  try {
    return then(fn(table));
  } catch (e) {
    return [`${tab}: the game can't read this tab (${e.message}).`];
  }
};
const needs = (tab, head, cols) => cols.filter((c) => !head.includes(norm(c))).map((c) => `${tab}: there's no "${c}" column.`);

export const RULES = {
  Millionaire(table, tab = 'Millionaire') {
    const { head, rows } = read(table);
    const cols = ['Question', 'A', 'B', 'C', 'D'];
    const ff = (r) => /^ff|fast/i.test(r.get('Level'));
    const used = rows.filter((r) => cols.some(r.get));
    const bad = [
      ...needs(tab, head, [...cols, 'Correct', 'Level', 'Set']),
      ...filled(tab, rows, cols, (r) => [...cols, 'Level', ...(ff(r) ? [] : ['Correct'])]),
      ...used.filter((r) => r.get('Level') && !ff(r) && !(Number(r.get('Level')) >= 1 && Number(r.get('Level')) <= 15)).map((r) => `${tab}, row ${r.n}: Level "${r.get('Level')}" has to be 1 to 15, or FF.`),
    ];
    return [...bad, ...load(tab, millionaire.fromRows, table, (d) => count(tab, used.length, Object.entries(d).reduce((n, [k, v]) => n + (k === 'fastest' ? Object.values(v).flat().length : v.length), 0)))];
  },
  Feud(table, tab = 'Feud') {
    const { head, rows } = read(table);
    const slots = [1, 2, 3, 4, 5, 6, 7, 8];
    const used = rows.filter((r) => r.get('Question') || slots.some((i) => r.get(`Answer ${i}`)));
    const half = used.flatMap((r) => slots.filter((i) => Boolean(r.get(`Answer ${i}`)) !== Boolean(r.get(`Points ${i}`))).map((i) => `${tab}, row ${r.n} (${r.get('Question').slice(0, 60)}): answer ${i} is missing its ${r.get(`Answer ${i}`) ? 'points' : 'words'}. ${FIX}`));
    return [
      ...needs(tab, head, ['Question', 'Round', 'Answer 1', 'Points 1']),
      ...filled(tab, rows, ['Question', ...slots.map((i) => `Answer ${i}`)], () => ['Question', 'Answer 1']),
      ...half,
      ...load(tab, feud.fromRows, table, (d) => count(tab, used.length, Object.values(d).reduce((n, s) => n + s.rounds.length + s.fastMoney.length, 0))),
    ];
  },
  Codenames(table, tab = 'Codenames') {
    const { head, rows } = read(table);
    const used = rows.filter((r) => ['Word', 'Picture'].some(r.get));
    return [
      ...needs(tab, head, ['Word', 'Set', 'Picture']),
      ...filled(tab, rows, ['Word', 'Picture'], (r) => ['Word', ...(/pic/i.test(r.get('Set')) ? ['Picture'] : [])]),
      ...load(tab, codenames.fromRows, table, (d) => count(`${tab} (is a word in there twice?)`, used.length, Object.values(d).flat().length)),
    ];
  },
  'Chain Reaction'(table, tab = 'Chain Reaction') {
    const { head, rows } = read(table);
    // Only rows with a Level or a Set count: the Notes column has rows of its own.
    const used = rows.filter((r) => ['Chain', 'Level', 'Set'].some(r.get));
    return [
      ...needs(tab, head, ['Chain', 'Level', 'Set']),
      ...filled(tab, rows, ['Chain', 'Level', 'Set'], () => ['Chain', 'Level']),
      ...load(tab, chain.fromRows, table, (d) => count(`${tab} (a chain needs ${chain.MIN_WORDS} words or more)`, used.length, Object.values(d).flat().length)),
    ];
  },
  Wavelength(table, tab = 'Wavelength') {
    const { head, rows } = read(table);
    const used = rows.filter((r) => ['Left', 'Right'].some(r.get));
    return [
      ...needs(tab, head, ['Left', 'Right', 'Set']),
      ...filled(tab, rows, ['Left', 'Right'], () => ['Left', 'Right']),
      ...load(tab, wavelength.fromRows, table, (d) => count(tab, used.length, Object.values(d).flat().length)),
    ];
  },
  Pyramid(table, tab = 'Pyramid') {
    const { head, rows } = read(table);
    const words = [1, 2, 3, 4, 5, 6, 7].map((i) => `Word ${i}`);
    const circle = (r) => /circle|c[ií]rculo|bonus/i.test(r.get('Round')); // the Winner's Circle needs 3 words, the rest 7
    const used = rows.filter((r) => ['Category', ...words].some(r.get));
    return [
      ...needs(tab, head, ['Set', 'Round', 'Category', 'Description', ...words]),
      ...filled(tab, rows, ['Category', ...words], (r) => ['Category', ...(circle(r) ? words.slice(0, 3) : words)]),
      ...load(tab, pyramid.fromRows, table, (d) => count(`${tab} (is a category in there twice?)`, used.length, Object.values(d.pools).reduce((n, p) => n + p.main.length + p.circle.length, 0))),
    ];
  },
  'Word Ladder'(table, tab = 'Word Ladder') {
    return load(tab, ladder.fromRows, table, (d) => d.skipped.map((s) => `${tab}: the game skips ${s}.`));
  },
  // All the categories of Jeopardy's kids' version, and its Finals. The game takes six of them for a mix, and one Final.
  'Kids Mix'(table, tab = 'Kids Mix') {
    return [
      ...clueRules(table, tab, (d) => d.finals.length),
      ...load(tab, jeopardy.fromRows, table, (d) => [
        ...(d.categories.length > 6 ? [] : [`${tab}: ${d.categories.length} categories is too few. With six or less the game takes it for a board.`]),
        ...(d.finals.length ? [] : [`${tab}: there's no Final.`]),
      ]),
    ];
  },
};

// A Jeopardy board, with one Final at the most.
export const boardRules = (table, tab) => clueRules(table, tab, (d) => (d.final ? 1 : 0));

// Jeopardy's clues. Every category needs the same number of them. finals: how many Finals the game can use.
function clueRules(table, tab, finals) {
  const { head, rows } = read(table);
  const cols = ['Category', 'Clue', 'Answer'];
  const used = rows.filter((r) => cols.some(r.get));
  return [
    ...needs(tab, head, cols),
    ...filled(tab, rows, cols, () => cols),
    ...load(tab, jeopardy.fromRows, table, (d) => {
      const sizes = d.categories.map((c) => c.clues.length);
      const uneven = d.categories.filter((c) => c.clues.length !== Math.max(...sizes)).map((c) => `${tab}: "${c.name}" has ${c.clues.length} clues, the others have ${Math.max(...sizes)}.`);
      return [...uneven, ...count(tab, used.length, sizes.reduce((a, b) => a + b, 0) + finals(d))];
    }),
  ];
}

// What Google sends for a tab: in each column, everything that isn't the most common kind is left out.
export function asGoogleSends(table) {
  const [head, ...rows] = table;
  const kinds = head.map((_, c) => {
    const cells = rows.map((r) => r[c]).filter((v) => v !== '' && v != null);
    const numbers = cells.filter((v) => typeof v === 'number').length;
    return numbers * 2 > cells.length ? 'number' : 'string';
  });
  return [head.map(String), ...rows.map((r) => head.map((_, c) => (typeof r[c] === kinds[c] ? String(r[c]) : '')))];
}
