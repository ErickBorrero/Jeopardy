// The name of a game at the top of "Play on this phone". iPhones don't have its lettering (Impact) and use Helvetica, which is
// wider: WALLFLOWERS stuck out of the screen by 5 pixels, and the whole page slid sideways.
// Nothing has a size in here, so this adds up the letters.
import { readFileSync, readdirSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { GAMES } from '../shared/home/games.js';
import { openPage } from './play.jsx';

// How wide each letter is in Helvetica, in thousandths of its height.
const WIDE = {
  A: 667, B: 667, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, I: 278, J: 500, K: 667, L: 556, M: 833, N: 722, O: 778, P: 667, Q: 778,
  R: 722, S: 667, T: 611, U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611, '!': 278, '?': 556, '’': 222, '-': 333,
};
const EDGES = 32; // the page keeps 1rem free on both sides
const PAGE = 460; // and never gets wider than this

// "clamp(2.2rem, 12vw, 3.4rem)" in pixels, on a phone that's this wide.
const pixels = (size, phone, em) =>
  Function('clamp', `return ${size.replace(/([\d.]+)(rem|em|vw|px)/g, (_, n, unit) => n * { rem: 16, em, vw: phone / 100, px: 1 }[unit])}`)((a, b, c) =>
    Math.min(Math.max(a, b), c)
  );

describe('the name of a game fits on a phone', () => {
  beforeEach(() => {
    const files = ['shared/styles.css', ...readdirSync('games', { recursive: true }).filter((f) => f.endsWith('.css')).map((f) => `games/${f}`)];
    document.head.replaceChildren(...files.map((f) => Object.assign(document.createElement('style'), { textContent: readFileSync(f, 'utf8') })));
  });

  for (const { id } of GAMES)
    it(id, async () => {
      const root = await openPage(`/?game=${id}&play=phone`);
      const title = root.querySelector('.phone-start-title');
      const rules = [...document.styleSheets].flatMap((s) => [...s.cssRules]).filter((r) => r.selectorText && title.matches(r.selectorText));
      const look = (what) => rules.map((r) => r.style.getPropertyValue(what)).filter(Boolean).pop(); // a game's own style comes last
      for (const phone of [320, 360, 390, 430]) {
        const size = pixels(look('font-size'), phone);
        for (const word of title.textContent.toUpperCase().split(' ')) {
          const wide = [...word].reduce((sum, letter) => sum + (WIDE[letter] / 1000) * size + pixels(look('letter-spacing'), phone, size), 0);
          expect(wide, `${word} on a phone that’s ${phone} pixels wide`).toBeLessThanOrEqual(Math.min(phone, PAGE) - EDGES);
        }
      }
    });
});
