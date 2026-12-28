// Word Ladder without phones: everybody picks their letters on the same screen, on the TV or on one phone that's passed
// around. What one player picks and never plays isn't there for the next one.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let t; // the helpers in play.jsx, fresh for every test, like the game itself
beforeEach(() => {
  // Time passes as usual, but it can also be put forward.
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});
afterEach(async () => {
  await t.closeAll();
  vi.useRealTimers();
});

for (const [where, address] of [['the TV', '/?game=ladder&demo=turns'], ['one phone', '/?game=ladder&demo=turns&play=phone']]) {
  describe(`Word Ladder on ${where}`, () => {
    let screen;
    // The word in the picker, and what its button says: "ZARD, Play ZARD".
    const picker = () => `${[...screen.box.querySelectorAll('.ld-pick .ld-tile')].map((b) => b.textContent.trim()).join('')}, ${screen.box.querySelector('.ld-play').textContent.trim()}`;
    const letter = async (c) => {
      [...screen.box.querySelectorAll('.ld-key')].find((b) => b.textContent.trim() === c).click();
      await t.wait(20);
    };
    beforeEach(async () => {
      vi.resetModules();
      window.history.replaceState(null, '', address);
      t = await import('./play.jsx');
      await (await import('../games/ladder/content.js')).loadPairs();
      const { default: App } = await import('../games/ladder/LadderApp.jsx');
      screen = t.show(<App />);
      await screen.see('Zoe is up');
      await t.until('the picker', () => screen.box.querySelector('.ld-picker:not(.off)'));
      await t.wait(30);
      expect(picker()).toBe('CARD, Play');
      screen.box.querySelector('.ld-pick .ld-tile').click();
      await t.wait(20);
      await letter('Z');
      expect(picker()).toBe('ZARD, Play ZARD');
    });

    it('a pass: the next player starts with the word as it is', async () => {
      await screen.tap('Pass');
      await screen.see('Mom is up');
      expect(picker()).toBe('CARD, Play');
      expect(screen.box.querySelector('.ld-tile.at')).toBeNull();
    });

    it('time runs out: so does the next player', async () => {
      await vi.advanceTimersByTimeAsync(60500);
      await screen.see('Mom is up');
      expect(picker()).toBe('CARD, Play');
      expect(screen.box.querySelector('.ld-tile.at')).toBeNull();
    });

    it('a word that doesn’t count: the same player only has to change the letter', async () => {
      await screen.tap('Play ZARD');
      await screen.see('isn’t in the word list');
      expect(picker()).toBe('ZARD, Play ZARD');
      await letter('W');
      await screen.tap('Play WARD');
      await screen.see('Mom is up');
      expect(picker()).toBe('WARD, Play');
    });
  });
}
