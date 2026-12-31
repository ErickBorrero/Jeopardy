// Reads the real Google Sheet exactly like the games do and fails if the games would skip anything in it.
// Runs on Netlify before every deploy, and with `npm run check:sheet`.
import { beforeAll, describe, expect, it } from 'vitest';
import config from '../../shared/config.json';
import { fetchCsv, spreadsheetId, tabCsvUrl } from '../../shared/sheet.js';
import { patient, WAITS } from '../patient.js';
import { boardRules, RULES } from '../sheet-rules.js';

const id = spreadsheetId(config.sheetUrl);
// Where Google can't be reached at all, there's no use in waiting long.
const waits = process.env.NETLIFY ? WAITS : [1500, 3000];
const read = async (tab) => {
  try {
    return await patient(() => fetchCsv(tabCsvUrl(id, tab)), waits);
  } catch (e) {
    throw new Error(`couldn't read the "${tab}" tab: ${e.message}`);
  }
};
const same = (a, b) => JSON.stringify(a?.[0]) === JSON.stringify(b?.[0]) && JSON.stringify(a?.[1]) === JSON.stringify(b?.[1]);

// No way to reach Google from here (some cloud workspaces). Not a pass: say so. Netlify can reach it, so there it's a failure.
let offline = null;
let first = null; // what Google sends when a tab doesn't exist: the first tab
beforeAll(async () => {
  try {
    first = await read('No tab has this name');
  } catch (e) {
    if (process.env.NETLIFY) throw e;
    offline = e;
    console.warn(`\n${'!'.repeat(78)}\n!!  THE GOOGLE SHEET WAS NOT CHECKED: ${e.message}\n!!  This is not a pass. Netlify checks it before the site goes live.\n${'!'.repeat(78)}\n`);
  }
});

describe('the real Google Sheet', () => {
  for (const tab of Object.keys(RULES)) {
    it(tab, async (t) => {
      if (offline) return t.skip();
      const table = await read(tab);
      if (same(table, first)) {
        // These have no tab: they use their built-in words. Take a game off this list when it gets one.
        expect(['Word Ladder'], `the "${tab}" tab is gone, or its name changed`).toContain(tab);
        return;
      }
      expect(RULES[tab](table), `Problems in the "${tab}" tab`).toEqual([]);
    });
  }
  it('every Jeopardy board on the Boards tab', async (t) => {
    if (offline) return t.skip();
    const [head, ...rows] = await read('Boards');
    const col = head.findIndex((h) => h.trim().toLowerCase() === 'board');
    expect(col, 'the Boards tab needs a "Board" column').toBeGreaterThanOrEqual(0);
    const names = rows.map((r) => (r[col] ?? '').trim()).filter(Boolean);
    expect(names.length).toBeGreaterThan(0);
    const problems = [];
    let firsts = 0;
    for (const name of names) {
      const table = await read(name);
      if (same(table, first) && firsts++) problems.push(`Boards lists "${name}", but no tab has that exact name.`);
      else problems.push(...boardRules(table, name));
    }
    expect(problems).toEqual([]);
  });
});
