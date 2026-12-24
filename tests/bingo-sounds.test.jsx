// Bingo is the wind-down game: its own soft applause at the end, not the loud cheer and firework pops.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeAll, key, until } from './play.jsx';

// The pretend browser has no canvas. All that matters here is whether the fireworks are told to make noise.
const fireworks = vi.hoisted(() => []);
vi.mock('../shared/components/Celebration.jsx', () => ({
  default: ({ sound }) => {
    fireworks.push(Boolean(sound));
    return null;
  },
}));

let played;
let tv;
const RealAudio = globalThis.Audio;
beforeEach(() => {
  played = [];
  fireworks.length = 0;
  globalThis.Audio = window.Audio = class extends EventTarget {
    constructor(url) {
      super();
      this.file = String(url).split('/').pop();
    }
    play() {
      played.push(this);
      return Promise.resolve();
    }
    pause() {
      this.stopped = true;
    }
  };
});
afterEach(async () => {
  tv?.close();
  await closeAll();
  globalThis.Audio = window.Audio = RealAudio;
});

async function open(demo) {
  vi.resetModules();
  window.history.replaceState(null, '', `/?game=bingo&demo=${demo}`);
  const { show } = await import('./play.jsx');
  const { default: BingoApp } = await import('../games/bingo/BingoApp.jsx');
  tv = show(<BingoApp />);
}
const names = () => played.map((a) => a.file);

describe('Bingo sounds', () => {
  it('starts softly, and the ball sounds take turns', async () => {
    await open('howto');
    await tv.see('BINGO');
    await until('the start sound', () => key('Enter') && names().includes('game-start.mp3'));
    const now = vi.spyOn(Date, 'now');
    for (let i = 1; i <= 5; i++) {
      now.mockReturnValue(1e13 + i * 5000);
      await key('Enter');
    }
    now.mockRestore();
    expect(names().filter((n) => n.startsWith('new-ball'))).toEqual(['new-ball-1.mp3', 'new-ball-2.mp3', 'new-ball-3.mp3', 'new-ball-4.mp3', 'new-ball-1.mp3']);
  });

  it('ends with the soft applause, and Play again stops it', async () => {
    await open('win');
    await tv.tap('End the game here');
    await tv.see('Play again');
    const end = played.filter((a) => ['winner.mp3', 'soft-applause.mp3'].includes(a.file));
    expect(end.map((a) => a.file).sort()).toEqual(['soft-applause.mp3', 'winner.mp3']);
    expect(end.some((a) => a.stopped)).toBe(false);
    expect(names().filter((n) => /crowd-cheer|fireworks/.test(n))).toEqual([]);
    expect(fireworks.length).toBeGreaterThan(0);
    expect(fireworks).not.toContain(true);
    const song = played.find((a) => a.file === 'background-music.mp3');
    await tv.tap('Play again');
    expect(end.every((a) => a.stopped)).toBe(true);
    expect(song.stopped).toBeFalsy();
  });
});
