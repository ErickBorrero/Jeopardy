// Playing the games in a test: open the TV, join with phones, tap things, read the screens.
import React from 'react';
import { expect, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import PhoneEntry from '../shared/phones/PhoneEntry.jsx';
import { lines } from './fake-peer.js';
import { broken, closePage } from './setup.js';

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Looks every 10 ms, for 8 seconds. On a computer that's very busy, those can be over after a handful of looks, before the phones
// have even connected. Then it gets to look for up to twice as long.
export async function until(what, fn, ms = 8000) {
  const end = Date.now() + ms;
  for (let looks = 1; ; looks++) {
    const v = fn();
    if (v) return v;
    if (broken.length) throw new Error(`crashed while waiting for ${what}:\n${broken[0]}`);
    const late = Date.now() - end;
    if (late > 0 && (looks > ms / 80 || late > ms)) throw new Error(`never happened: ${what}\nOn the screen: ${document.body.textContent.slice(0, 1500)}`);
    await wait(10);
  }
}

// With vi.useFakeTimers({ toFake: CLOCK }): let this much time go by, and the screens keep up. It goes by the clock, because
// with shouldAdvanceTime that also runs by itself: on a busy computer, 49 seconds in one go came out as 50.
export const CLOCK = ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'];
export async function pass(ms) {
  const breathe = () => new Promise((r) => setImmediate(r));
  await breathe();
  for (let left = ms, end = Date.now() + ms; left > 0; left = end - Date.now()) {
    await vi.advanceTimersByTimeAsync(Math.min(250, left));
    await breathe();
  }
}

// Dice that always fall the same way: dice(1) is like Math.random, but with the same numbers every time. So a random game
// that goes wrong goes wrong again.
export const dice = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// Nothing in here can change anymore. The undo button goes back to the game as it was, so a rule that changes the old game
// instead of making a new one has to crash.
export function freeze(x) {
  if (x && typeof x === 'object' && !Object.isFrozen(x)) Object.values(Object.freeze(x)).forEach(freeze);
  return x;
}

// A canvas that can be painted on (Battleship's flat board), so a tap on a phone lands somewhere. What's painted goes nowhere:
// nobody looks at it, and keeping every dot made a busy computer stand still for seconds.
export const paper = (canvas) => {
  const own = { canvas, createImageData: (w, h) => ({ width: w, height: h, data: { set() {} } }), getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), measureText: () => ({ width: 10 }), createPattern: () => ({}) };
  own.createRadialGradient = own.createLinearGradient = own.createConicGradient = () => ({ addColorStop() {} });
  return new Proxy(own, { get: (t, k) => t[k] ?? (() => {}) });
};

const screens = [];
export function show(element) {
  const box = document.createElement('div');
  document.body.append(box);
  const root = createRoot(box);
  root.render(element);
  const text = () => {
    // Block by block, so words of different lines don't run together.
    const out = [];
    const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) out.push(walk.currentNode.data);
    return out.join(' ').replace(/\s+/g, ' ');
  };
  const buttons = () => [...box.querySelectorAll('button')].filter((b) => !b.disabled);
  const screen = {
    box,
    text,
    see: (t, ms) => until(`"${t}"`, () => text().toLowerCase().includes(String(t).toLowerCase()), ms),
    tap: async (t) => {
      const b = await until(`a button "${t}"`, () => (t instanceof RegExp ? buttons().find((x) => t.test(x.textContent)) : buttons().find((x) => x.textContent.includes(t)) ?? box.querySelector(CSS_LIKE.test(t) ? t : 'no-such')));
      b.click();
      await wait(20);
    },
    type: async (selector, value) => {
      const el = await until(selector, () => box.querySelector(selector));
      const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement : el.tagName === 'SELECT' ? HTMLSelectElement : HTMLInputElement;
      Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(el, value);
      el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
      await wait(10);
    },
    close: () => {
      root.unmount();
      box.remove();
    },
  };
  screens.push(screen);
  return screen;
}
const CSS_LIKE = /^[.#[]/;
export async function closeAll() {
  screens.splice(0).forEach((s) => s.close());
  const { stopHost, syncGame } = await import('../shared/phones/host.js');
  syncGame(null, [], null);
  stopHost();
  lines.length = 0;
  await wait(20);
}

// Start a round of Wallflowers or Prop Hunt on the TV: tap this button, and get past the vote on the map. Nobody votes, and the
// dice see to it that it's the big house. (Or the museum, right after a round in the house: the same one never comes back at once.)
export async function startRound(tv, button) {
  const own = Math.random;
  Math.random = () => 0;
  await tv.tap(button);
  await tv.tap('Count the votes now');
  Math.random = own;
  await tv.tap('Go now');
}

export const key = async (k) => {
  window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
  await wait(20);
};

// A player's phone. es: they tap the 🌐 button before joining. The TV remembers that by name for the rest of the file, so
// give them a name that nobody has in the other checks. late: the game is already on, and they still have to pick a team.
// color: the game piece they had last time.
export async function phone(name, { es = false, late = false, color = null } = {}) {
  // Every phone is its own device.
  ['buzz-device', 'phone-lang', 'phone-color', 'jeopardy-phone-name', 'jeopardy-phone-team'].forEach((k) => {
    localStorage.removeItem(k);
    sessionStorage.removeItem(k);
  });
  if (color) localStorage.setItem('phone-color', color);
  const p = show(<PhoneEntry code={localStorage.getItem('jeopardy-room')} />);
  await until('the name box', () => p.box.querySelector('.name-input'));
  if (es) {
    await p.tap('Español');
    await p.see('¿Quién juega?');
  }
  await p.type('.name-input', name);
  if (!late) {
    p.box.querySelector('form').requestSubmit();
    await p.see(es ? `¡Ya estás, ${name}!` : `You're in, ${name}!`);
  }
  // The phone's screen goes dark: it's gone from the TV until somebody picks it up again.
  p.sleep = () => {
    const line = lines.findLast((l) => l.open && l.log.some((m) => m.me === name));
    p.close();
    line.close();
  };
  return p;
}

// A team's phone, when each team plays on one: it scans in and picks its team (0, 1…), without a name. null: it hasn't picked yet.
// owner: the name somebody typed on it in an earlier game. again: this phone, that went to sleep, is picked up again.
export async function teamPhone(team, { es = false, owner = null, again = null } = {}) {
  ['buzz-device', 'phone-lang', 'phone-color', 'jeopardy-phone-name', 'jeopardy-phone-team', 'phone-for-team'].forEach((k) => {
    localStorage.removeItem(k);
    sessionStorage.removeItem(k);
  });
  if (owner) localStorage.setItem('jeopardy-phone-name', owner);
  if (again) sessionStorage.setItem('phone-for-team', again.tab);
  const p = show(<PhoneEntry code={localStorage.getItem('jeopardy-room')} />);
  await until('the phone to get through', () => p.box.querySelector('.join-phone, .phone-teams, .buzzer'));
  const line = lines.findLast((l) => l.open);
  // Its screen goes dark, with the page still open: that tab knows which team it's for. (All the phones in a test share one storage.)
  p.sleep = () => {
    const last = line.log.findLast((m) => m.type === 'state' && m.you != null);
    p.tab = JSON.stringify(last ? { i: last.you, name: last.teams[last.you].name } : null);
    p.close();
    line.close();
  };
  if (again) return p;
  if (es) await p.tap('Español');
  await p.see(es ? '¿Para qué equipo es este teléfono?' : 'Which team is this phone for?');
  if (team == null) return p;
  await wait(20); // nobody taps the moment it's there
  p.box.querySelectorAll('.join-pteams button, .phone-teams button')[team].click();
  await until('the phone to be in', () => !p.box.querySelector('.join-pteams, .phone-teams'));
  return p;
}

// The host's phone, running the game. Remote: the game's Remote.jsx.
export async function hostPhone(Remote) {
  localStorage.removeItem('buzz-device');
  sessionStorage.removeItem('buzz-device');
  const p = show(<Remote code={localStorage.getItem('jeopardy-room')} />);
  await p.see('Host remote');
  return p;
}

// Open the site at an address, like a browser does. That also closes the page that was open before.
export async function openPage(address) {
  closePage();
  vi.resetModules();
  vi.doMock('react-dom/client', async (original) => {
    const dom = await original();
    const open = (el) => {
      const root = dom.createRoot(el);
      el.close = () => root.unmount();
      return root;
    };
    return { ...dom, createRoot: open };
  });
  document.body.innerHTML = '<div id="root"></div>';
  window.history.replaceState(null, '', address);
  await import('../main.jsx');
  const root = document.getElementById('root');
  await until(`${address} to open`, () => root.textContent.trim().length > 15 && !root.querySelector(':scope > .loading') && root.querySelector('button, a'));
  await wait(60);
  expect(broken).toEqual([]);
  return root;
}

// Turn the TV's phones on before opening a game.
export async function phonesOn() {
  localStorage.setItem('jeopardy-buzzers-on', '1');
  localStorage.setItem('jeopardy-room', 'TEST');
  const { startHost } = await import('../shared/phones/host.js');
  await startHost();
  await wait(20);
}

// Fails if any phone was ever SENT this (not just shown it). text: words, or { field: words } for a whole field.
export function nobodyHeard(text, why) {
  const field = typeof text === 'object';
  const needle = JSON.stringify(text).slice(1, -1);
  if (field) text = Object.values(text)[0];
  const heard = lines.some((l) => l.log.some((m) => m.type === 'state' && JSON.stringify(m).includes(needle)));
  if (heard) throw new Error(`${why}: a phone was sent "${text}" too early`);
}

// Fails if a phone in Spanish still has English on it. ignore: words that are allowed to be there.
export function allSpanish(p, ignore = []) {
  let text = p.text();
  for (const x of ignore) text = text.split(x).join(' ');
  const english = text.match(/\b(the|you|your|you're|wait|waiting|watch|answers?|vote|voting|voted|sent|correct|wrong|guess|guesses|playing|picked|tap|locked|ready|turn|question|team|change|look|score|time|with|and|is|for)\b/gi);
  if (english) throw new Error(`English on a phone that's in Spanish: "${english.join('", "')}"\nThe phone says: ${text}`);
  if (/\{t\.|undefined|\[object/.test(text)) throw new Error(`Broken text on the phone: ${text}`);
}
