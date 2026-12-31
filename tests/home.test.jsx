// The home screen: the game closet, on the TV and on a phone, and the prize wheel behind its drawer.
// Every game has to be in both, with a picture of its own (Erick, 2026-12-25). A new game that isn't, doesn't go out.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTo, fill, shelvesFor } from '../shared/home/Closet.jsx';
import { GAMES, onPhone, onTv, picture, smallPicture } from '../shared/home/games.js';
import { atPointer, nameOn, pick, stopAt } from '../shared/home/wheel.js';
import { key, openPage, until, wait } from './play.jsx';

const heard = vi.hoisted(() => []);
vi.mock('../shared/sounds.js', async (original) => ({ ...(await original()), playSound: (name) => heard.push(name) }));

// What the browser says about the screen. upright: a phone. calm: this person doesn't want things to move.
let screen;
const realMedia = window.matchMedia;
beforeEach(() => {
  heard.length = 0;
  screen = { upright: false, calm: false };
  window.matchMedia = (query) => ({ ...realMedia(query), matches: query.includes('reduced-motion') ? screen.calm : query.includes('aspect-ratio') && screen.upright });
});
afterEach(() => {
  vi.restoreAllMocks();
  window.matchMedia = realMedia;
});

const IDS = GAMES.map((g) => g.id);
const $ = (selector) => document.querySelector(selector);
const boxes = () => [...document.querySelectorAll('.hm-box')];
const box = (id) => $(`#box-${id}`);
const name = () => $('.hm-picked h2')?.textContent;
const links = () => [...document.querySelectorAll('.hm-play a')].map((a) => a.getAttribute('href'));
// Click a link. Says whether a browser would go where it leads (this one can't).
function follow(el, how = {}) {
  let goes;
  window.addEventListener('click', (e) => {
    goes = !e.defaultPrevented;
    e.preventDefault();
  }, { once: true });
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...how }));
  return goes;
}
const onScreen = (what, fn) => until(what, fn, 3000);

// How wide and high a .webp is.
function sizeOf(file) {
  const b = readFileSync(file);
  expect(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 12), `${file} isn’t a .webp picture`).toBe('RIFFWEBP');
  const kind = b.toString('latin1', 12, 16);
  if (kind === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  if (kind === 'VP8L') return [(b.readUInt32LE(21) & 0x3fff) + 1, ((b.readUInt32LE(21) >> 14) & 0x3fff) + 1];
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}

// How well a color stands out on another one, the way accessibility rules count it: 1 is not at all, 21 is black on white.
const light = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
const WALL = '#1427a1'; // behind the closet on the TV, where it's at its lightest

describe('every game is on the home screen', () => {
  const folders = readdirSync('games', { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);

  it('the browser’s tab says Family Game Night (it said Jeopardy!, whatever was open)', () => {
    expect(readFileSync('index.html', 'utf8')).toContain('<title>Family Game Night</title>');
  });
  it('shared/home/games.js has every game in games/, once', () => {
    expect([...IDS].sort()).toEqual(folders.sort());
  });
  it.each(folders)('%s has a picture of its own, big and small', (id) => {
    const g = GAMES.find((x) => x.id === id) ?? { id };
    for (const [file, least, most] of [[`public${picture(g)}`, 600, 1200], [`public${smallPicture(g)}`, 160, 320]]) {
      expect(existsSync(file), `${file} isn’t there. How to make it: art/README.md`).toBe(true);
      const [w, h] = sizeOf(file);
      expect(w, `${file} has to be as wide as it’s high`).toBe(h);
      expect(w, file).toBeGreaterThanOrEqual(least);
      expect(w, file).toBeLessThanOrEqual(most);
      const bytes = readFileSync(file);
      for (const other of folders) if (other !== id && existsSync(file.replace(id, other))) expect(bytes.equals(readFileSync(file.replace(id, other))), `${file} is the picture of ${other}`).toBe(false);
    }
  });
  it.each(folders)('%s has everything its box and its slice need', (id) => {
    const g = GAMES.find((x) => x.id === id);
    for (const part of ['name', 'blurb', 'phone', 'ink', 'color', 'print']) expect(g?.[part], `${id} has no "${part}" in shared/home/games.js`).toBeTruthy();
    for (const [, file] of g.print.matchAll(/url\(([^)]+)\)/g)) expect(existsSync(`public${file}`), `${file} isn’t there, so there’s nothing on the box of ${id}`).toBe(true);
    expect(g.name).toBe(g.name.toUpperCase());
    // Big enough to read from the couch: the wheel is drawn 880 wide.
    expect(nameOn(g.name, GAMES.length).size, `“${g.name}” is too small on the wheel`).toBeGreaterThanOrEqual(24);
    // On the TV its name is on the blue wall too, so dark letters that look fine on a light box can't be read there.
    expect(contrast(g.ink, WALL), `“${g.name}” in ${g.ink} can’t be read on the TV’s blue wall. Take a light "ink"`).toBeGreaterThanOrEqual(4.5);
    expect(contrast(g.ink, g.color), `“${g.name}” in ${g.ink} can’t be read on its slice (${g.color})`).toBeGreaterThanOrEqual(2);
  });

  it.each([['the TV', false], ['a phone', true]])('a box for every game, and a slice, on %s', async (_, upright) => {
    screen.upright = upright;
    await openPage('/');
    expect(boxes().map((b) => b.getAttribute('href'))).toEqual(GAMES.map(onTv));
    expect(boxes().map((b) => b.textContent)).toEqual(GAMES.map((g) => g.name));
    expect(boxes().map((b) => b.querySelector('img').getAttribute('src'))).toEqual(GAMES.map(smallPicture));
    await openPage('/#wheel');
    const slices = [...document.querySelectorAll('[data-game]')];
    expect(slices.map((s) => s.dataset.game)).toEqual(IDS);
    expect(slices.map((s) => [...s.querySelectorAll('text')].map((t) => t.textContent).join(' '))).toEqual(GAMES.map((g) => g.name));
    expect(slices.map((s) => s.querySelector('image').getAttribute('href'))).toEqual(GAMES.map(smallPicture));
  });

  it('there’s room for more: up to 18 on the TV with three on a shelf, and any number on a phone', () => {
    for (let n = 1; n <= 40; n++) {
      const games = Array.from({ length: n }, (_, k) => ({ id: `g${k}` }));
      for (const upright of [false, true]) {
        const rows = fill(games, shelvesFor(n, upright));
        expect(rows.flat()).toEqual(games);
        const full = Math.max(...rows.map((r) => r.length));
        if (upright) expect(full).toBeLessThanOrEqual(4);
        else if (n <= 18) expect(full).toBeLessThanOrEqual(3);
      }
    }
    expect(GAMES.length, 'Four boxes on one of the TV’s shelves: they’re getting thin. Time for a wider closet').toBeLessThanOrEqual(18);
  });
});

describe('the closet on the TV', () => {
  it('has a game out from the start, any of them', async () => {
    const seen = new Set();
    for (const roll of [0, 0.5, 0.999]) {
      vi.spyOn(Math, 'random').mockReturnValue(roll);
      await openPage('/');
      const g = GAMES.find((x) => x.name === name());
      seen.add(g.id);
      expect(links()).toEqual([onTv(g), onPhone(g)]);
      expect(box(g.id).getAttribute('aria-current')).toBe('true');
    }
    expect([...seen]).toEqual([IDS[0], IDS[Math.floor(IDS.length / 2)], IDS.at(-1)]);
  });

  it('a click takes a game out, and another one opens it', async () => {
    await openPage('/#jeopardy');
    expect(name()).toBe('JEOPARDY!');
    for (const g of GAMES.slice(1)) {
      expect(follow(box(g.id)), 'the first click only takes it out').toBe(false);
      await onScreen(g.name, () => name() === g.name);
      expect(links()).toEqual([onTv(g), onPhone(g)]);
      expect($('.hm-toy').getAttribute('src')).toBe(picture(g));
      expect(document.querySelectorAll('.hm-box[aria-current]').length).toBe(1);
      expect(window.location.hash).toBe(`#${g.id}`); // so that it's still out after coming back from the game
    }
    expect(follow(box(IDS.at(-1)))).toBe(true);
    expect(follow(box('bingo'), { ctrlKey: true }), 'in a new tab').toBe(true);
  });

  it('the arrow keys get to every game', async () => {
    const rows = fill(GAMES, shelvesFor(GAMES.length, false));
    const reached = new Set(['jeopardy']);
    for (const id of reached) for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) reached.add(nextTo(rows, id, k));
    expect([...reached].sort()).toEqual([...IDS].sort());
    await openPage(`/#${rows[0][0].id}`);
    await key('ArrowRight');
    expect(name()).toBe(rows[1][0].name);
    await key('ArrowDown');
    await key('ArrowDown');
    expect(name()).toBe([...rows[1], ...rows[3]][2].name);
    expect(document.activeElement).toBe($('.hm-box[aria-current]')); // so that Enter opens it
  });

  it('an address with something else behind the # is just the closet', async () => {
    await openPage('/#chess');
    expect(IDS).toContain(GAMES.find((g) => g.name === name()).id);
  });
});

describe('the closet on a phone', () => {
  beforeEach(() => (screen.upright = true));

  it('a tap brings a game’s card up, and playing on the phone comes first', async () => {
    await openPage('/');
    expect($('.hm-picked')).toBeNull();
    for (const g of GAMES) {
      expect(follow(box(g.id))).toBe(false);
      await onScreen(g.name, () => name() === g.name);
      expect(links()).toEqual([onPhone(g), onTv(g)]);
      expect($('.hm-play-first').textContent).toContain(g.phone);
      $('.hm-put-back').click();
      await onScreen('the card to go', () => !$('.hm-picked'));
      expect(window.location.hash).toBe('');
    }
  });
  it.each([
    ['the phone’s back button', () => window.history.back()],
    ['a tap next to the card', () => $('.hm-shade').click()],
    ['Escape', () => key('Escape')],
  ])('%s puts the game back, and the closet is still there', async (_, putBack) => {
    await openPage('/');
    follow(box('bingo'));
    await onScreen('BINGO', () => name() === 'BINGO');
    putBack();
    await onScreen('the card to go', () => !$('.hm-picked'));
    expect(boxes().length).toBe(GAMES.length);
  });
  it('somebody who got the link to a game can put it back too', async () => {
    await openPage('/#bingo');
    expect(name()).toBe('BINGO');
    $('.hm-put-back').click();
    await onScreen('the card to go', () => !$('.hm-picked'));
  });
  it('a phone can still join a game on the TV', async () => {
    await openPage('/');
    expect($('a[href="/?room="]').textContent).toBe('Join a game on the TV');
  });
});

describe('the prize wheel', () => {
  const angle = () => Number($('.hm-wheel-face').style.transform.match(/rotate\((-?[\d.]+)deg\)/)?.[1] ?? 0);
  const pointedAt = () => GAMES[atPointer(angle(), GAMES.length)];
  const spin = () => $('.hm-wheel-spin').click();
  const toTheWheel = async () => {
    await openPage('/');
    expect(follow($('.hm-drawer'))).toBe(false);
    await onScreen('the wheel', () => $('.hm-wheel'));
  };

  it('stops at the game it says, wherever it was and however many games there are', () => {
    for (let n = 2; n <= 20; n++)
      for (let k = 0; k < n; k++)
        for (const from of [0, 17.3, 123.4, 359.9, 4000])
          for (const off of [-0.35, 0, 0.35]) {
            const to = stopAt(from, k, n, off);
            expect(atPointer(to, n)).toBe(k);
            expect(to - from).toBeGreaterThanOrEqual(5 * 360 - 1e-6);
            expect(to - from).toBeLessThanOrEqual(6 * 360 + 1e-6);
          }
  });
  it('every game has the same chance, and never the same one twice in a row', () => {
    const count = Array(13).fill(0);
    for (let i = 0; i < 1300; i++) count[pick(13, null, () => (i + 0.5) / 1300)]++;
    expect(count).toEqual(Array(13).fill(100));
    for (let last = 0; last < 13; last++) {
      const after = Array(13).fill(0);
      for (let i = 0; i < 1200; i++) after[pick(13, last, () => (i + 0.5) / 1200)]++;
      expect(after).toEqual(Array.from({ length: 13 }, (_, k) => (k === last ? 0 : 100)));
    }
  });

  it.each([['the TV', false], ['a phone', true]])('from the drawer to a game, on %s', async (_, upright) => {
    screen.upright = upright;
    await toTheWheel();
    expect(links()).toEqual([]);
    vi.useFakeTimers({ toFake: ['performance'] });
    let last;
    for (let i = 0; i < 3; i++) {
      heard.length = 0;
      spin();
      await wait(30);
      expect(links(), 'nobody knows yet').toEqual([]);
      spin(); // pressing it again while it turns does nothing
      const start = angle();
      for (let ms = 0; ms < 5600; ms += 200) {
        vi.advanceTimersByTime(200);
        await new Promise((r) => requestAnimationFrame(r));
      }
      await onScreen('the game it picked', () => links().length);
      expect(angle()).not.toBe(start);
      const g = pointedAt();
      expect(name()).toBe(g.name);
      expect(links()).toEqual(upright ? [onPhone(g), onTv(g)] : [onTv(g), onPhone(g)]);
      expect(g).not.toBe(last);
      last = g;
      expect(heard.filter((s) => s === 'wheelTick').length).toBeGreaterThan(10);
      expect(heard.filter((s) => s === 'wheelStop').length).toBe(1);
      expect(heard.at(-1)).toBe('wheelStop');
    }
    vi.useRealTimers();
    expect(follow($('.hm-to-closet'))).toBe(false);
    await onScreen('the closet', () => boxes().length === GAMES.length);
    expect(window.location.hash).toBe('');
  });

  it('for somebody who doesn’t want things to move, it’s there right away', async () => {
    screen.calm = true;
    await toTheWheel();
    spin();
    await onScreen('the game it picked', () => links().length);
    expect(name()).toBe(pointedAt().name);
    expect(heard).toEqual(['wheelStop']);
  });
  it('Escape and the browser’s back button go to the closet', async () => {
    await toTheWheel();
    await key('Escape');
    await onScreen('the closet', () => boxes().length);
    follow($('.hm-drawer'));
    await onScreen('the wheel', () => $('.hm-wheel'));
    window.history.back();
    await onScreen('the closet', () => boxes().length);
  });
});
