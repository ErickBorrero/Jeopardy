// @vitest-environment-options { "url": "https://pending-changes--family-game-night-863.netlify.app/" }
// Every game opens, on the TV and right on a phone, and so does the menu. They're opened at the test version's address
// here (README, "Hosting on Netlify"), because its QR codes have to open the test version on the phones too. If one opened
// the live site, that phone would be playing the old version, and nobody would notice.
import { describe, expect, it, vi } from 'vitest';
import { closeAll, openPage as open, until } from './play.jsx';

const GAMES = ['jeopardy', 'feud', 'millionaire', 'chain', 'wavelength', 'codenames', 'labyrinth', 'wallflowers', 'prophunt', 'night', 'bingo', 'ladder', 'battleship', 'pyramid'];

const codes = vi.hoisted(() => []);
vi.mock('qrcode', () => ({ default: { toDataURL: async (link) => codes.push(link) && 'data:image/png;base64,' } }));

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
    it(`${g}’s QR codes open the site it’s on`, async () => {
      codes.length = 0;
      const root = await open(`/?game=${g}`);
      const tap = async (text) => (await until(`a button "${text}"`, () => [...root.querySelectorAll('button')].find((b) => b.textContent.includes(text)))).click();
      await tap('📱');
      await tap('Turn on phone buzzers');
      await until('a code for the players and one for the host', () => codes.length > 1);
      for (const link of codes) expect(link).toMatch(/^https:\/\/pending-changes--family-game-night-863\.netlify\.app\/\?room=[A-Z]{4}(&host=\w+)?$/);
      await closeAll();
    });
  }
});
