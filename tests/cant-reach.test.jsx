// Phones that couldn't connect to the TV, again and again on the game night of 2026-12-24. Since Android 17 a browser
// can't reach the TV until it's allowed to in the phone's settings, and nobody was told. Now the phone says so.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLOCK, closeAll, pass, phonesOn, show } from './play.jsx';
import { wall } from './fake-peer.js';
import PhoneEntry from '../shared/phones/PhoneEntry.jsx';
import BingoRemote from '../games/bingo/Remote.jsx';
import { whoToAllow } from '../shared/components/CantReach.jsx';

// A phone's browser. android: the version it only tells when it's asked.
const CHROME = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const browser = (ua, { android, brand } = {}) => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ua);
  const more = android && {
    brands: [{ brand: 'Not)A;Brand' }, { brand: 'Chromium' }, { brand }],
    getHighEntropyValues: async () => ({ platformVersion: android }),
  };
  Object.defineProperty(navigator, 'userAgentData', { value: more, configurable: true });
};
afterEach(() => {
  delete navigator.userAgentData;
  vi.restoreAllMocks();
});

describe('a phone that has to allow its browser first', () => {
  it.each([
    ['Chrome on Android 17', CHROME, { android: '17.0.0', brand: 'Google Chrome' }, { kind: 'android', browser: 'Chrome' }],
    ['Samsung’s browser on Android 17', CHROME, { android: '17.0.0', brand: 'Samsung Internet' }, { kind: 'android', browser: 'Samsung Internet' }],
    ['Firefox on Android 18', 'Mozilla/5.0 (Android 18; Mobile; rv:150.0) Gecko/150.0 Firefox/150.0', {}, { kind: 'android', browser: 'Firefox' }],
    ['an Android browser that doesn’t tell', CHROME, {}, { kind: 'android', browser: 'Chrome' }],
    ['Chrome on Android 16', CHROME, { android: '16.0.0', brand: 'Google Chrome' }, { kind: null }],
    ['Chrome on an iPhone', `${IPHONE} CriOS/156.0.0.0 Mobile/15E148 Safari/604.1`, {}, { kind: 'iphone', browser: 'Chrome' }],
    ['Safari on an iPhone', `${IPHONE} Version/26.1 Mobile/15E148 Safari/604.1`, {}, { kind: null }],
  ])('%s', async (_, ua, rest, want) => {
    browser(ua, rest);
    expect(await whoToAllow()).toEqual(want);
  });
});

describe('a phone that can’t reach the TV', () => {
  beforeEach(async () => {
    await phonesOn();
    browser(CHROME, { android: '17.0.0', brand: 'Google Chrome' });
    wall.up = true;
    vi.useFakeTimers({ toFake: CLOCK });
  });
  afterEach(async () => {
    wall.up = false;
    vi.useRealTimers();
    await closeAll();
  });

  it('says what to do after a while, until it gets in', async () => {
    const p = show(<PhoneEntry code="TEST" />);
    await pass(5000);
    expect(p.text()).toContain('Connecting');
    expect(p.text(), 'too early to worry anybody').not.toContain('Settings');
    await pass(8000);
    expect(p.text()).toContain('Settings → Apps → Chrome → Permissions → Nearby devices → Allow');
    expect(p.text()).toContain('same Wi-Fi');
    wall.up = false;
    await pass(11000);
    expect(p.text()).toContain("Who's playing?");
    expect(p.text()).not.toContain('Settings');
  });
  it('says it in Spanish too', async () => {
    localStorage.setItem('phone-lang', 'es');
    const p = show(<PhoneEntry code="TEST" />);
    await pass(13000);
    expect(p.text()).toContain('Permisos → Dispositivos cercanos → Permitir');
  });
  it('says it on the host’s phone too', async () => {
    const p = show(<BingoRemote code="TEST" />);
    await pass(13000);
    expect(p.text()).toContain('Nearby devices');
  });
});
