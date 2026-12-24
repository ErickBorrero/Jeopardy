// Every game opens, on the TV and right on a phone, and so does the menu.
import { describe, expect, it, vi } from 'vitest';
import { until, wait } from './play.jsx';
import { broken } from './setup.js';

const GAMES = ['jeopardy', 'feud', 'millionaire', 'chain', 'wavelength', 'codenames', 'labyrinth', 'wallflowers', 'bingo', 'ladder', 'battleship', 'pyramid'];

async function open(address) {
  vi.resetModules();
  document.body.innerHTML = '<div id="root"></div>';
  window.history.replaceState(null, '', address);
  await import('../main.jsx');
  const root = document.getElementById('root');
  await until(`${address} to open`, () => root.textContent.trim().length > 15 && !root.querySelector(':scope > .loading') && root.querySelector('button, a'));
  await wait(60);
  expect(broken).toEqual([]);
  return root;
}

describe('every game opens', () => {
  it('the menu, with every game on it', async () => {
    const root = await open('/');
    for (const g of GAMES) expect(root.querySelector(`a[href*="game=${g}"]`), `${g} is missing from the menu`).toBeTruthy();
  });
  for (const g of GAMES) {
    it(`${g} on the TV`, () => open(`/?game=${g}`));
    it(`${g} right on a phone`, () => open(`/?game=${g}&play=phone`));
  }
});
