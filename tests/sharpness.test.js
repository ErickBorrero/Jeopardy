// How sharp the 3D games draw. On the game night of 2026-12-24 the TV was very laggy: a computer that can't keep up has
// to get a softer picture, and quickly.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('a 3D game on a big screen', () => {
  afterEach(() => vi.unstubAllGlobals());
  // w, h: how big the page is; dpr: how many pixels the screen has for each of its points.
  const draw = async (w, h, dpr, { phone = false, most = 1.5 } = {}) => {
    vi.stubGlobal('devicePixelRatio', dpr);
    const { Sharpness } = await import('../shared/sharpness.js');
    const renderer = { setPixelRatio: (r) => (renderer.ratio = r), setSize() {} };
    new Sharpness(renderer, { phone, most }).fit(w, h);
    return `${Math.round(w * renderer.ratio)} × ${Math.round(h * renderer.ratio)}`;
  };
  it('draws at most Full HD on the TV', async () => {
    expect(await draw(1920, 1080, 1)).toBe('1920 × 1080');
    // The same 4K TV, at every size Windows can make things on it.
    expect(await draw(3840, 2160, 1)).toBe('1920 × 1080');
    expect(await draw(2560, 1440, 1.5)).toBe('1920 × 1080');
    expect(await draw(1280, 720, 3)).toBe('1920 × 1080');
  });
  it('is as sharp as ever on a phone or in a small window', async () => {
    expect(await draw(400, 800, 3, { phone: true, most: 1.75 })).toBe('700 × 1400');
    expect(await draw(800, 600, 1)).toBe('800 × 600');
  });
});

describe('a 3D game on a computer that can’t keep up', () => {
  // A computer with a graphics chip that needs so many ms for a million pixels, and a screen that shows so many
  // pictures a second.
  let Sharpness;
  beforeEach(async () => {
    vi.resetModules(); // it remembers things from round to round
    ({ Sharpness } = await import('../shared/sharpness.js'));
  });
  function computer({ speed, screen = 60 }) {
    const renderer = { setPixelRatio: (r) => (renderer.ratio = r), setSize: (w, h) => (renderer.size = [w, h]) };
    const pc = {
      speed,
      width: () => Math.round(renderer.size[0] * renderer.ratio),
      took: () => Math.ceil((pc.speed * renderer.ratio ** 2 * renderer.size[0] * renderer.size[1]) / 1e6 / (1000 / screen)) * (1000 / screen),
      newRound(rate, soft) {
        pc.sharp = new Sharpness(renderer, { most: 1.5, rate, soft });
        pc.sharp.fit(1920, 1080);
      },
      // Returns the least sharp it ever was, as a width.
      play(seconds, each = pc.took) {
        let least = pc.width();
        for (let t = 0; t < seconds * 1000; ) {
          const ms = each();
          pc.sharp.keepUp(ms / 1000);
          least = Math.min(least, pc.width());
          t += ms;
        }
        return least;
      },
    };
    pc.newRound();
    return pc;
  }

  it('gets a softer picture within a few seconds, and remembers that for the next round', () => {
    const pc = computer({ speed: 25 }); // 4 screens' worth of time for a full one: 15 pictures a second
    expect(pc.width()).toBe(1920);
    expect(pc.took()).toBeGreaterThan(50);
    pc.play(4);
    expect(pc.took()).toBeLessThan(17);
    expect(pc.width()).toBeGreaterThanOrEqual(960);
    const found = pc.width();
    pc.newRound();
    expect(pc.width()).toBeLessThan(found * 1.3);
    pc.play(2);
    expect(pc.took()).toBeLessThan(17);
  });

  it('goes for 60 pictures a second in a game that asks for it', () => {
    const pc = computer({ speed: 10, screen: 120 }); // 25 ms for a full one, 40 pictures a second
    pc.play(4);
    const usual = pc.took();
    pc.newRound(60);
    pc.play(4);
    expect(usual).toBeLessThan(1000 / 45);
    expect(pc.took()).toBeLessThan(1000 / 54);
  });

  it('gets its sharp picture back when it was only busy for a moment', () => {
    const pc = computer({ speed: 25 });
    pc.play(4);
    pc.speed = 1;
    for (let round = 0; round < 5; round++) {
      pc.newRound();
      pc.play(5);
    }
    expect(pc.width()).toBe(1920);
  });

  it('never goes softer than people can still see, however slow it is', () => {
    const pc = computer({ speed: 200 });
    pc.play(30);
    expect(pc.width()).toBe(960);
    expect(pc.sharp.spent).toBe(true);
    pc.newRound(60, 0.7); // a game that looks better a bit softer than too slow
    pc.play(30);
    expect(pc.width()).toBe(672);
  });

  // The old code made the picture soft for good when a TV only shows 30 pictures a second.
  it('stays sharp when the TV only shows 30 pictures a second anyway', () => {
    const pc = computer({ speed: 2, screen: 30 });
    pc.play(5);
    expect(pc.width()).toBe(1920);
    expect(pc.sharp.spent).toBe(false);
    pc.newRound();
    expect(pc.play(30), 'the next round').toBe(1920);
  });

  it('doesn’t mind a hiccup now and then, or the page being in the background', () => {
    const pc = computer({ speed: 2 });
    let n = 0;
    expect(pc.play(30, () => (++n % 25 ? pc.took() : 180))).toBe(1920);
    expect(pc.play(300, () => 1000)).toBe(1920);
  });
});
