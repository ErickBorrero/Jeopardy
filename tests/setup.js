// A pretend browser: enough of one to open the games. Anything a game breaks on ends up in `broken`,
// and every test fails if there's something in it.
import { afterEach, beforeEach, vi } from 'vitest';

globalThis.IS_REACT_ACT_ENVIRONMENT = false;
export const broken = [];
// The page that openPage() in play.jsx opened. If a game is left open, it goes on into the next check: it saved itself there, and
// a round began in the middle.
export const closePage = () => document.getElementById('root')?.close?.();

// The site's own settings don't count here: Netlify runs these checks with the relay's login switched on, and a computer
// can have a .env file. A check that's about a setting makes its own.
for (const key of Object.keys(process.env)) if (key.startsWith('VITE_')) delete process.env[key];

const noop = () => {};
const media = () => ({ matches: false, addEventListener: noop, removeEventListener: noop, addListener: noop, removeListener: noop });
window.matchMedia = media;
window.confirm = () => true;
window.scrollTo = noop;
window.HTMLMediaElement.prototype.play = () => Promise.resolve();
window.HTMLMediaElement.prototype.pause = noop;
window.HTMLMediaElement.prototype.load = noop;
window.HTMLCanvasElement.prototype.getContext = () => null;
window.Element.prototype.scrollIntoView = noop;
// Silent sound: any property is another silent thing, any call does nothing.
const silent = () => new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : k === Symbol.toPrimitive ? () => 0 : (t[k] ??= silent())), set: () => true, apply: () => silent(), construct: () => silent() });
window.AudioContext = silent();
window.speechSynthesis = silent();
window.SpeechSynthesisUtterance = class {};
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// QR codes need a real canvas.
vi.mock('qrcode', () => ({ default: { toDataURL: async () => 'data:image/png;base64,', toCanvas: async () => {}, toString: async () => '' } }));
// Phones reach the TV without a network.
vi.mock('peerjs', async () => ({ default: (await import('./fake-peer.js')).FakePeer }));

window.addEventListener('error', (e) => broken.push(String(e.error?.stack ?? e.message)));
process.on('unhandledRejection', (e) => broken.push(String(e?.stack ?? e)));
const realError = console.error;

beforeEach(() => {
  closePage();
  broken.length = 0;
  localStorage.clear();
  sessionStorage.clear();
  document.body.innerHTML = '';
  // The Google Sheet is never read here: the built-in questions are used (npm run check:sheet reads the real one).
  globalThis.fetch = window.fetch = async () => {
    throw new Error('offline');
  };
  console.error = (...a) => {
    const text = a.map(String).join(' ');
    if (/Could not load the|offline/.test(text)) return;
    if (/error occurred in|Uncaught|not valid|Warning: (Each child|Cannot update)/.test(text)) broken.push(text.slice(0, 600));
    else realError(...a);
  };
});
afterEach(() => {
  const first = broken[0];
  broken.length = 0;
  if (first) throw new Error(`Something crashed while this test ran:\n${first}`);
});
