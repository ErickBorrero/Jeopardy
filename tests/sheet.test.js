// Bug of 2026-12-23: Google left out number answers and "FF" levels, and the game skipped those questions
// without a word. These make sure (1) the starter sheets load completely and (2) the check of the real
// sheet (npm run check:sheet) really does notice when something goes missing.
import { describe, expect, it } from 'vitest';
import { parseCsv } from '../shared/csv.js';
import liveConfig from '../vitest.live.config.js?raw';
import { patient, TIME, WAITS } from './patient.js';
import { asGoogleSends, boardRules, RULES } from './sheet-rules.js';

const files = import.meta.glob('../games/*/sheet-starter*.csv', { eager: true, query: '?raw', import: 'default' });
const starter = (game, version = '') => parseCsv(files[`../games/${game}/sheet-starter${version}.csv`]);
const TABS = { millionaire: 'Millionaire', feud: 'Feud', codenames: 'Codenames', chain: 'Chain Reaction', wavelength: 'Wavelength', ladder: 'Word Ladder', pyramid: 'Pyramid' };
// As if typed into a sheet: numbers become numbers.
const typed = (table) => table.map((r, i) => r.map((v) => (i && /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v)));

describe('starter sheets: the game uses every row', () => {
  for (const [game, tab] of Object.entries(TABS)) it(tab, () => expect(RULES[tab](starter(game))).toEqual([]));
  it('Jeopardy', () => expect(boardRules(starter('jeopardy'), 'Jeopardy')).toEqual([]));
  it('Jeopardy for kids', () => expect(RULES['Kids Mix'](starter('jeopardy', '-kids'))).toEqual([]));
});

describe('the sheet check notices what Google leaves out', () => {
  const head = ['Question', 'A', 'B', 'C', 'D', 'Correct', 'Level', 'Set'];
  const rows = [
    ['Which planet is the largest?', 'Mars', 'Jupiter', 'Venus', 'Saturn', 'B', 1, ''],
    ['Who painted the Mona Lisa?', 'Da Vinci', 'Monet', 'Dalí', 'Picasso', 'A', 2, ''],
    ['What is the capital of Italy?', 'Milan', 'Rome', 'Turin', 'Naples', 'B', 3, ''],
  ];
  const ounces = ['How many ounces are in a pound?', 12, 8, 16, 20, 'C', 3, ''];
  const fastest = ['Put these in order, smallest first', 'Ant', 'Cat', 'Lion', 'Elephant', '', 'FF', ''];
  const plainText = (t) => t.map((r) => r.map(String));

  it('a question with number answers', () => {
    const problems = RULES.Millionaire(asGoogleSends([head, ...rows, ounces]));
    expect(problems.join('\n')).toMatch(/row 5 \(How many ounces.*A, B, C, D/);
    expect(problems.join('\n')).toMatch(/4 rows in the sheet, but the game only uses 3/);
  });
  it('a Fastest Finger row', () => {
    expect(RULES.Millionaire(asGoogleSends([head, ...rows, fastest])).join('\n')).toMatch(/row 5 \(Put these in order.*Level/);
  });
  it('and has nothing to say once the columns are plain text', () => {
    expect(RULES.Millionaire(asGoogleSends(plainText([head, ...rows, ounces, fastest])))).toEqual([]);
  });
  it('a Family Feud answer that is a number', () => {
    const feud = [['Question', 'Round', 'Answer 1', 'Points 1', 'Answer 2', 'Points 2'], ['Name a lucky number', '', 7, 60, 'Three', 20], ['Name a pet', '', 'Dog', 50, 'Cat', 40], ['Name a fruit', '', 'Apple', 50, 'Pear', 40]];
    expect(RULES.Feud(asGoogleSends(feud)).join('\n')).toMatch(/row 2.*answer 1 is missing its words/);
  });
  it('a Jeopardy tab for kids without a Final, with a clue missing, or with too few categories', () => {
    const [head, ...rows] = starter('jeopardy', '-kids');
    const round = head.indexOf('Round');
    const check = (list) => RULES['Kids Mix']([head, ...list]).join('\n');
    expect(check(rows)).toBe('');
    expect(check(rows.filter((r) => r[round] !== 'Final'))).toMatch(/there's no Final/);
    expect(check(rows.slice(1))).toMatch(/has 4 clues, the others have 5/);
    expect(check([...rows.slice(0, 30), rows.at(-1)])).toMatch(/6 categories is too few/);
  });
  it('the starter sheets typed in by hand: Family Feud and Codenames survive', () => {
    expect(RULES.Feud(asGoogleSends(typed(starter('feud'))))).toEqual([]);
    expect(RULES.Codenames(asGoogleSends(typed(starter('codenames'))))).toEqual([]);
  });
});

// 2026-12-31: vitest cut the first question to Google off after 10 seconds, before it had been asked for the last time.
describe('the sheet check waits for a slow Google', () => {
  it('and asks again until it answers, or for the last time', async () => {
    const waited = [];
    const wait = async (ms) => waited.push(ms);
    let n = 0;
    expect(await patient(async () => (++n <= WAITS.length ? Promise.reject(new Error('slow')) : 'here'), WAITS, wait)).toBe('here');
    expect(waited).toEqual(WAITS);
    await expect(patient(async () => Promise.reject(new Error('gone')), WAITS, wait)).rejects.toThrow('gone');
  });
  it('without being cut off', () => {
    expect(TIME).toBeGreaterThan(2 * WAITS.reduce((a, b) => a + b));
    expect(liveConfig).toMatch(/testTimeout: TIME, hookTimeout: TIME/);
  });
});
