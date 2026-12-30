// "Powered by Netlify": Netlify can put that badge over the bottom right corner of the live site. At game night on
// 2026-12-24 it covered most of Wallflowers' Pose and Paint buttons, and all of "Done painting".
// Nothing has a size or a place in here, so this adds up what the styles say: how far is a button from the bottom of the
// screen, at least? The badge takes up 62.5 pixels there, with the edge around it that can be tapped too.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PhoneEntry from '../shared/phones/PhoneEntry.jsx';
import { openPage, show, until } from './play.jsx';

const BADGE = 62.5;

// Stands in for the 3D views: whatever is asked of it, nothing happens. Only what somebody painted has to be a text, because
// it's sent to the phones.
vi.mock('../shared/start3d.js', async (original) => {
  const some = { then: undefined, [Symbol.iterator]: undefined, [Symbol.toPrimitive]: () => 0, save: () => 'painted' };
  const nothing = () => new Proxy(() => {}, { get: (t, k) => (k in some ? some[k] : (t[k] ??= nothing())), apply: () => nothing() });
  return { ...(await original()), start3D: () => ({ stage: nothing() }), watch3D: () => () => {}, stop3D() {} };
});

const useStyles = (...files) =>
  document.head.replaceChildren(...files.map((f) => Object.assign(document.createElement('style'), { textContent: readFileSync(f, 'utf8') })));
const badge = document.createElement('iframe');

// What --badge is for this element: its own, or that of the nearest one around it.
const room = (el) => getComputedStyle(el).getPropertyValue('--badge') || room(el.parentElement);
// "max(1rem, env(safe-area-inset-bottom), var(--badge))" in pixels. The home screen measures in dots of its drawing (--u):
// a pixel on most phones, and less than that in a small window on a computer.
let dot = 1;
const pixels = (el, size) =>
  Function(`return ${size.replaceAll('var(--badge)', () => room(el)).replaceAll('var(--u)', dot).replace(/env\(.*?\)/g, 0).replaceAll('calc', '').replaceAll('max', 'Math.max').replaceAll('rem', ' * 16').replaceAll('px', '') || 0}`)();
const roomInside = (el) => {
  const { padding, paddingBottom } = getComputedStyle(el);
  const sides = padding.match(/(\((\(.*?\)|[^()])*\)|[^\s(])+/g) ?? [''];
  return pixels(el, paddingBottom || (sides[2] ?? sides[0]));
};

// Every button that's held at the bottom right or fills the page, and how many pixels there are under it.
function buttons(root) {
  const all = {};
  for (const b of root.querySelectorAll('button')) {
    let under = 0;
    let away = Boolean(b.closest('.topbar')); // at the top or on the left, where the badge never gets
    for (let e = b.parentElement; e !== root; e = e.parentElement) {
      const { position, top, right, bottom, left } = getComputedStyle(e);
      under += roomInside(e);
      if (!['absolute', 'fixed'].includes(position)) continue;
      under += pixels(e, bottom);
      away ||= Boolean((top && !bottom) || (left && !right));
      if (position === 'fixed') break;
    }
    if (!away) all[(b.getAttribute('aria-label') ?? b.textContent).trim()] = under;
  }
  return all;
}
// Without the badge these buttons are low. With it, no button is behind it.
async function clear(root, ...names) {
  await until(names[0], () => names[0] in buttons(root));
  const low = buttons(root);
  for (const n of names) expect(low[n], n).toBeLessThan(BADGE);
  document.body.append(badge);
  for (const [n, under] of Object.entries(buttons(root))) expect(under, n).toBeGreaterThanOrEqual(BADGE);
  badge.remove();
}

async function play(game, choices) {
  useStyles('shared/styles.css', `games/${game}/${game}.css`);
  localStorage.setItem(`${game}-rules-seen`, '1');
  if (choices) localStorage.setItem(`${game}-phone-choices`, JSON.stringify(choices));
  const root = await openPage(`/?game=${game}&play=phone`);
  (await until('the start button', () => root.querySelector('.phone-start-go'))).click();
  return root;
}

it.each([
  ['that joins a TV', '.phone', () => Object.assign(show(<PhoneEntry code="TEST" />).box, { id: 'root' })],
  ['without a TV', '.here', () => openPage('/?game=bingo&play=phone')],
])('every page on a phone %s keeps room for it', async (kind, page, open) => {
  useStyles('shared/styles.css');
  const root = await open();
  const el = await until('the page', () => root.querySelector(page));
  expect(roomInside(el)).toBeLessThan(BADGE);
  document.body.append(badge);
  expect(roomInside(el)).toBeGreaterThanOrEqual(BADGE);
});

it('Wallflowers: a hider can get to every button', async () => {
  const root = await play('wallflowers', { role: 'h', bots: 2, map: 'house', hide: 180, helper: 'yes' });
  await until('the hider', () => window.__wf?.p);
  await clear(root, 'Paint yourself', 'Poses', 'Jump', "I'm hidden");
  root.querySelector('[aria-label="Paint yourself"]').click();
  await clear(root, 'Done painting', '✨ Paint me!');
});

it('Wallflowers: a seeker too', async () => {
  await clear(await play('wallflowers', { role: 's', bots: 2, map: 'house', hide: 180 }), 'Spray', 'Jump');
});

it('Prop Hunt: a hider can get to every button', async () => {
  const root = await play('prophunt', { role: 'h', bots: 2, map: 'house', hide: 120 });
  await until('the hider', () => window.__ph?.p);
  await clear(root, 'Turn into something', 'Turn', 'Jump', "I'm hidden");
});

it('Prop Hunt: a seeker too', async () => {
  await clear(await play('prophunt', { role: 's', bots: 2, map: 'house' }), 'Zap', 'Jump');
});

it('Children of the Night: a child can get to every button', async () => {
  await clear(await play('night', { role: 'child', who: 'bat', bots: 3 }), 'Meet at the hiding place next to me', 'I’m done');
});

it('Children of the Night: the Seeker can roll', async () => {
  const root = await play('night', { role: 'seeker', bots: 3 });
  await until('the forest', () => root.querySelector('.nt-play'));
  window.__nightTv.next(Date.now());
  await clear(root, '🎲 Roll');
});

it('Labyrinth: everybody who walks', async () => {
  await clear(await play('labyrinth'), 'Turn right', 'Turn around', 'Walk');
});

it('Battleship: every captain, with and without a TV', async () => {
  const root = await play('battleship');
  await clear(root, 'Ready!');
  root.querySelector('.here').classList.remove('here'); // a phone that joined a TV has no page around the game
  await clear(root, 'Ready!');
});

describe('the home screen', () => {
  const upright = (yes) => (window.matchMedia = (query) => ({ ...realMedia(query), matches: yes && query.includes('aspect-ratio') }));
  const realMedia = window.matchMedia;
  beforeEach(() => useStyles('shared/styles.css', 'shared/home/home.css'));
  afterEach(() => {
    badge.remove();
    dot = 1;
    window.matchMedia = realMedia;
  });
  const keepsRoom = (selector, under) => {
    const el = document.querySelector(selector);
    expect(under(el)).toBeLessThan(BADGE);
    document.body.append(badge);
    expect(under(el)).toBeGreaterThanOrEqual(BADGE);
  };

  it('on a phone: joining a TV, at the bottom of the closet', async () => {
    upright(true);
    await openPage('/');
    keepsRoom('.hm-closet', roomInside);
  });
  it('on a phone: “Open it for the TV”, at the bottom of a game’s card', async () => {
    upright(true);
    await openPage('/#bingo');
    keepsRoom('.hm-picked', roomInside);
  });
  it('on a phone: SPIN. The whole wheel gets smaller', async () => {
    upright(true);
    await openPage('/#wheel');
    expect(getComputedStyle(document.querySelector('.hm-prize')).getPropertyValue('--u')).toContain('var(--screen) - var(--badge)');
  });
  it.each(['/#bingo', '/#wheel'])('on the computer, in a small window: “Play solo” (%s)', async (address) => {
    dot = 0.5;
    await openPage(address);
    keepsRoom('.hm-about', (el) => pixels(el, getComputedStyle(el).bottom));
  });
});
