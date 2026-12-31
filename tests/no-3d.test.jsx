// The 3D games in a browser that won't draw 3D, or stops halfway because its graphics crashed. On 2026-12-24
// Chrome did that on the family's laptop, and Battleship only showed a message. A real graphics crash also wipes
// every canvas, and a browser keeps the graphics memory of old games until the page is told to hand it back.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openPage, until, wait } from './play.jsx';
import { bringBack3D, start3D, watch3D } from '../shared/start3d.js';

// Stands in for the 3D engine: it draws nothing, but remembers what it was given.
const made = vi.hoisted(() => []);
vi.mock('three', async (original) => {
  const real = await original();
  class WebGLRenderer {
    constructor({ canvas, antialias }) {
      if (!canvas.getContext('webgl2')) throw new Error('Error creating WebGL context.');
      Object.assign(this, { canvas, antialias, shadowMap: {}, ratio: 1, freed: false });
      made.push(this);
    }
    getPixelRatio() {
      return this.ratio;
    }
    setPixelRatio(r) {
      this.ratio = r;
    }
    render(scene) {
      // Children of the Night draws its forest first, and then puts it on the screen with the names on top.
      if (!(this.scene?.children.length > scene.children.length)) this.scene = scene;
    }
    forceContextLoss() {
      this.freed = true;
    }
    getContext() {
      return { isContextLost: () => false };
    }
    setClearColor() {}
    setRenderTarget() {}
    readRenderTargetPixels() {}
    setSize(w, h) {
      this.size = [w, h];
    }
    setViewport() {}
    setScissor() {}
    setScissorTest() {}
    dispose() {}
  }
  class PMREMGenerator {
    fromScene() {
      return { texture: new real.Texture(), dispose() {} };
    }
    dispose() {}
  }
  return { ...real, WebGLRenderer, PMREMGenerator };
});

// Stands in for a canvas you can paint on: counts what's done to it.
const pixels = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
function paper(canvas) {
  const did = {};
  const own = { canvas, did, createImageData: pixels, getImageData: (x, y, w, h) => pixels(w, h), measureText: () => ({ width: 10 }), createPattern: () => ({}) };
  own.createRadialGradient = own.createLinearGradient = own.createConicGradient = () => ({ addColorStop() {} });
  return new Proxy(own, { get: (t, k) => t[k] ?? (() => void (did[k] = (did[k] ?? 0) + 1)) });
}

globalThis.Path2D ??= class { moveTo() {} lineTo() {} quadraticCurveTo() {} bezierCurveTo() {} closePath() {} arc() {} ellipse() {} addPath() {} };

const POLICY = 'WebGL2 is disabled by enterprise policy or commandline switch';
const CRASHED = 'Could not create a WebGL context, VENDOR = 0xffff, GL_VENDOR = Disabled';
let refuse; // the browser's reason for not doing 3D
const canvasBefore = HTMLCanvasElement.prototype.getContext;
const realTimeout = globalThis.setTimeout;
beforeEach(() => {
  refuse = null;
  made.length = 0;
  HTMLCanvasElement.prototype.getContext = function (kind) {
    if (kind === '2d') return this.had3D ? null : (this.paper ??= paper(this)); // it's one or the other
    if (!refuse) return (this.had3D ??= {});
    this.dispatchEvent(Object.assign(new Event('webglcontextcreationerror'), { statusMessage: refuse }));
    return null;
  };
  const box = { left: 0, top: 0, width: 800, height: 600 };
  Object.defineProperties(HTMLCanvasElement.prototype, { clientWidth: { configurable: true, value: box.width }, clientHeight: { configurable: true, value: box.height }, getBoundingClientRect: { configurable: true, value: () => box } });
  // The seconds of waiting for 3D to come back go by quickly.
  globalThis.setTimeout = (fn, ms, ...rest) => realTimeout(fn, ms === 1000 ? 20 : ms, ...rest);
  ['battleship', 'labyrinth', 'wallflowers', 'prophunt', 'night'].forEach((g) => localStorage.setItem(`${g}-rules-seen`, '1'));
});
afterEach(async () => {
  await leave();
  globalThis.setTimeout = realTimeout;
  HTMLCanvasElement.prototype.getContext = canvasBefore;
  ['clientWidth', 'clientHeight', 'getBoundingClientRect'].forEach((k) => delete HTMLCanvasElement.prototype[k]);
});

const SCREENS = [
  ['Battleship on the TV', '/?game=battleship&demo=battle', '.bs-canvas'],
  ['Battleship on a phone', '/?game=battleship&play=phone', '.bs-canvas'],
  ['Labyrinth on the TV', '/?game=labyrinth&demo=race', '.lab-canvas'],
  ['Labyrinth on a phone', '/?game=labyrinth&play=phone', '.lab-canvas'],
  ['Wallflowers on the TV', '/?game=wallflowers&demo=hide', '.wf-canvas'],
  ['Wallflowers on a phone', '/?game=wallflowers&play=phone', '.wf-canvas'],
  ['Prop Hunt on the TV', '/?game=prophunt&demo=hide', '.ph-canvas'],
  ['Prop Hunt on a phone', '/?game=prophunt&play=phone', '.ph-canvas'],
  ['Children of the Night on the TV', '/?game=night&demo=hide', '.nt-canvas'],
  ['Children of the Night on a phone', '/?game=night&play=phone', '.nt-canvas'],
];
let page = null; // the game that's open
async function play(address) {
  page = await openPage(address);
  page.querySelector('.phone-start-go')?.click();
  return page;
}
async function leave() {
  if (!page) return;
  const root = page;
  page = null;
  (root.querySelector('.here-leave') ?? [...root.querySelectorAll('button')].find((b) => b.textContent.trim() === 'New game')).click();
  await until('the game to close', () => !root.querySelector('canvas:not(.fx-canvas)'));
  await wait(20);
}
const happens = (canvas, what) => canvas.dispatchEvent(new Event(what));
const flatNote = 'This browser isn’t drawing 3D, so here’s the flat board.';
const noPicture = 'This browser isn’t drawing 3D right now';

describe.each(SCREENS)('%s', (name, address, selector) => {
  const battleship = name.startsWith('Battleship');
  const withoutIt = async (root) => {
    await until('a word about 3D', () => root.textContent.includes(battleship ? flatNote : noPicture));
    expect(root.textContent).toContain('chrome://restart');
    if (!battleship) return;
    // The battle goes on, on the flat board.
    const canvas = await until('the flat board', () => root.querySelector(selector));
    await until('the flat board to be painted', () => canvas.paper?.did.fillText > 0 && canvas.paper.did.drawImage > 0);
    expect(root.querySelector('.bs-broken')).toBe(null);
  };

  it('goes on in 3D when the graphics crash and come back, and hands its memory back at the end', async () => {
    const root = await play(address);
    const canvas = await until('the 3D view', () => root.querySelector(selector));
    const engine = await until('the first picture', () => made.findLast((r) => r.canvas === canvas && r.scene));
    // A crash wipes every canvas, so no picture in the 3D world may live on one.
    const pictures = new Set();
    engine.scene.traverse((o) => [].concat(o.material ?? []).forEach((m) => [...Object.values(m), ...Object.values(m.uniforms ?? {}).map((u) => u.value)].forEach((t) => t?.isTexture && pictures.add(t))));
    expect(pictures.size).toBeGreaterThan(2);
    expect([...pictures].filter((t) => t.image instanceof HTMLCanvasElement)).toHaveLength(0);

    const { scene } = engine;
    engine.shadowMap.needsUpdate = false;
    happens(canvas, 'webglcontextlost');
    happens(canvas, 'webglcontextrestored');
    // Battleship builds its sea again; the others only have to draw their shadows again.
    await until('everything to be drawn again', () => (battleship ? engine.scene !== scene : engine.shadowMap.needsUpdate));
    await wait(100);
    expect(root.textContent).not.toMatch(/isn’t drawing 3D/);
    expect(root.querySelector(selector)).toBe(canvas);

    expect(engine.freed).toBe(false);
    await leave();
    const kept = [...new Set(made.map((r) => r.canvas))].filter((c) => !made.some((r) => r.canvas === c && r.freed));
    expect(kept, 'canvases that still have their graphics memory').toHaveLength(0);
  });

  it('says what to do when the graphics crash and stay away', async () => {
    const root = await play(address);
    const canvas = await until('the 3D view', () => root.querySelector(selector));
    await until('the first picture', () => made.some((r) => r.canvas === canvas && r.scene));
    happens(canvas, 'webglcontextlost');
    await withoutIt(root);
  });

  it('says what to do when the browser won’t start 3D at all', async () => {
    refuse = CRASHED;
    const root = await play(address);
    await withoutIt(root);
    expect(made).toHaveLength(0);
  });
});

// From the game night of 2026-12-24, when the TV was very laggy.
// Some browsers don't tell which graphics chip they draw with. That isn't the same as having none.
it('Children of the Night only gets its simple picture without a graphics chip, not when the browser keeps the chip’s name to itself', async () => {
  const root = await play('/?game=night&demo=hide');
  const canvas = await until('the 3D view', () => root.querySelector('.nt-canvas'));
  const engine = await until('the first picture', () => made.findLast((r) => r.canvas === canvas && r.scene));
  expect(engine.antialias).toBe(true);
});

describe('3D that isn’t too much work for the computer', () => {
  const picture = async (address, selector) => {
    const root = await play(address);
    const canvas = await until('the 3D view', () => root.querySelector(selector));
    return until('the first picture', () => made.findLast((r) => r.canvas === canvas && r.scene));
  };
  // What's drawn without colors, to find out what's hidden before doing the light and shadows.
  const uncolored = (scene) => {
    const all = [];
    scene.traverse((o) => o.isMesh && all.push(o));
    const first = all.filter((o) => !o.material.colorWrite);
    first.forEach((o) => expect(o.renderOrder).toBeLessThan(Math.min(...all.filter((x) => x.material.colorWrite).map((x) => x.renderOrder))));
    // They have to be exactly where the real walls are, also when those move.
    return first.map((o) => all.find((x) => x !== o && x.geometry === o.geometry && x.instanceMatrix === o.instanceMatrix && x.castShadow));
  };

  it.each(SCREENS.filter(([name]) => name.endsWith('TV')))('%s: at most Full HD on a 4K TV', async (name, address, selector) => {
    Object.defineProperties(HTMLCanvasElement.prototype, { clientWidth: { configurable: true, value: 3840 }, clientHeight: { configurable: true, value: 2160 } });
    const engine = await picture(address, selector);
    const [w, h] = engine.size;
    expect(w).toBe(3840);
    expect(Math.round(w * h * engine.ratio ** 2)).toBeLessThanOrEqual(1920 * 1080);
  });

  it.each([['Labyrinth', 2], ['Wallflowers', 20]])('%s works out which walls are hidden first on the TV; a phone does that by itself', async (name, least) => {
    const [tv, onPhone] = SCREENS.filter(([n]) => n.startsWith(name));
    const walls = uncolored((await picture(tv[1], tv[2])).scene);
    expect(walls.length).toBeGreaterThanOrEqual(least);
    expect(walls.every(Boolean)).toBe(true);
    await leave();
    expect(uncolored((await picture(onPhone[1], onPhone[2])).scene)).toHaveLength(0);
  });
});

describe('the flat board in Battleship', () => {
  const flatBoard = async () => {
    refuse = CRASHED;
    const root = await play('/?game=battleship&demo=ffa');
    const canvas = await until('the flat board', () => root.querySelector('.bs-canvas'));
    const stage = await until('its first picture', () => canvas.paper?.did.drawImage > 0 && canvas.stage);
    return { canvas, stage };
  };

  it('a tap lands on the square that’s painted there, from the first picture on', async () => {
    const { stage } = await flatBoard();
    expect(stage.boards).toHaveLength(4);
    // The first picture again: until then, the camera hasn't been turned to look at anything.
    stage.camera.quaternion.identity();
    stage.camera.updateMatrixWorld();
    stage.frame(0);
    stage.boards.forEach((b, board) => {
      for (let cell = 0; cell < stage.n * stage.n; cell++) {
        const { x, z } = stage.spot(board, cell);
        expect(stage.pick(stage.renderer.X(x), stage.renderer.Y(z), board)?.cell).toBe(cell);
      }
    });
  });

  it('paints everything again after another crash', async () => {
    const { canvas, stage } = await flatBoard();
    const { pictures, water } = stage.renderer;
    expect(Object.keys(pictures).length).toBeGreaterThan(0);
    happens(canvas, 'contextrestored');
    await until('new pictures', () => stage.renderer.pictures !== pictures && stage.renderer.water !== water && Object.keys(stage.renderer.pictures).length > 0);
  });

  it('can be asked for, and then it doesn’t explain itself', async () => {
    const root = await play('/?game=battleship&demo=battle&flat=1');
    const canvas = await until('the board', () => root.querySelector('.bs-canvas'));
    await until('its first picture', () => canvas.paper?.did.drawImage > 0);
    expect(made).toHaveLength(0);
    expect(root.textContent).not.toContain(flatNote);
  });

  it('a page in the background doesn’t count as a slow computer', async () => {
    const { stage } = await flatBoard();
    stage.renderer.setPixelRatio(1.5);
    for (let i = 0; i < 200; i++) stage.keepUp(1);
    expect(stage.renderer.getPixelRatio()).toBe(1.5);
    for (let i = 0; i < 200; i++) stage.keepUp(0.05);
    expect(stage.renderer.getPixelRatio()).toBeLessThan(1.5);
  });
});

describe('3D that stops', () => {
  const setup = () => {
    vi.useFakeTimers();
    const stage = { canvas: document.createElement('canvas'), rebuild: vi.fn() };
    const tell = vi.fn();
    return { stage, tell, stop: watch3D(stage, tell) };
  };
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('gets a few seconds to come back', () => {
    const { stage, tell } = setup();
    happens(stage.canvas, 'webglcontextlost');
    vi.advanceTimersByTime(2500);
    happens(stage.canvas, 'webglcontextrestored');
    vi.advanceTimersByTime(9000);
    expect(stage.rebuild).toHaveBeenCalledTimes(1);
    expect(tell).not.toHaveBeenCalled();
    happens(stage.canvas, 'webglcontextlost');
    vi.advanceTimersByTime(3500);
    expect(tell).toHaveBeenCalledTimes(1);
    expect(tell.mock.lastCall[0]).toBeTruthy();
    happens(stage.canvas, 'webglcontextrestored');
    expect(tell).toHaveBeenLastCalledWith(null);
  });

  it('isn’t missed while the page is in the background', () => {
    const { stage, tell } = setup();
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    happens(stage.canvas, 'webglcontextlost');
    vi.advanceTimersByTime(60000);
    expect(tell).not.toHaveBeenCalled();
    hidden.mockReturnValue(false);
    vi.advanceTimersByTime(3500);
    expect(tell).toHaveBeenCalledTimes(1);
  });

  it('isn’t waited for once the game is gone', () => {
    const { stage, tell, stop } = setup();
    happens(stage.canvas, 'webglcontextlost');
    stop();
    vi.advanceTimersByTime(9000);
    expect(tell).not.toHaveBeenCalled();
  });

  it('the advice fits the reason and the device', () => {
    refuse = POLICY;
    const canvas = document.createElement('canvas');
    const { stage, why } = start3D(canvas, () => {
      if (!canvas.getContext('webgl2')) throw new Error('no');
      return {};
    });
    expect(stage).toBe(undefined);
    expect(bringBack3D(why)).toMatch(/another browser/);
    expect(bringBack3D(CRASHED)).toMatch(/chrome:\/\/restart/);
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Linux; Android 16) Chrome/159 Mobile Safari/537.36');
    expect(bringBack3D(CRASHED)).toMatch(/close the browser/);
    expect(bringBack3D(CRASHED)).not.toMatch(/chrome:/);
  });
});
