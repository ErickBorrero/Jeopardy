// Every game opens, on the TV and right on a phone, and so does the menu.
import { describe, expect, it } from 'vitest';
import { openPage as open } from './play.jsx';

const GAMES = ['jeopardy', 'feud', 'millionaire', 'chain', 'wavelength', 'codenames', 'labyrinth', 'wallflowers', 'bingo', 'ladder', 'battleship', 'pyramid'];

describe('every game opens', () => {
  it('the menu, with every game on it', async () => {
    const root = await open('/');
    for (const g of GAMES) expect(root.querySelector(`a[href*="game=${g}"]`), `${g} is missing from the menu`).toBeTruthy();
  });
  for (const g of GAMES) {
    it(`${g} on the TV`, () => open(`/?game=${g}`));
    it(`${g} right on a phone`, async () => {
      const root = await open(`/?game=${g}&play=phone`);
      // This page keeps room at the bottom for Netlify's badge (netlify-badge.test.jsx).
      expect(root.querySelector(':scope > .here')).toBeTruthy();
    });
  }
});
