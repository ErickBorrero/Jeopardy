// Phones joining, leaving and coming back.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import MillionaireApp from '../games/millionaire/MillionaireApp.jsx';
import { loadMillionaire } from '../games/millionaire/content.js';
import PhoneEntry from '../shared/phones/PhoneEntry.jsx';
import { lines } from './fake-peer.js';
import { closeAll, phone, phonesOn, show, until, wait } from './play.jsx';

beforeEach(async () => {
  await loadMillionaire();
  await phonesOn();
});
afterEach(closeAll);

describe('phones', () => {
  // Bug of 2026-12-15: a player removed with ✕ never came back.
  it('a removed player can join again', async () => {
    const tv = show(<MillionaireApp />);
    const sam = await phone('Sam');
    const row = () => [...tv.box.querySelectorAll('.phone-row')].find((r) => r.textContent.includes('Sam'));
    await until('Sam on the TV', row);
    tv.box.querySelector('[aria-label="Remove Sam"]').click();
    await until('Sam to be gone', () => !row());
    sam.close();
    await phone('Sam');
    await until('Sam back on the TV', row);
  });
  it('the TV remembers a language by name', async () => {
    const tv = show(<MillionaireApp />);
    const a = await phone('Abuela', { es: true });
    await until('🌐 Español on the TV', () => tv.box.querySelector('.phone-row .lang-toggle.on'));
    a.close();
    await wait(50);
    // A new phone, not set to Spanish: the TV knows her by name.
    ['phone-lang', 'buzz-device', 'jeopardy-phone-name', 'jeopardy-phone-team'].forEach((k) => {
      localStorage.removeItem(k);
      sessionStorage.removeItem(k);
    });
    const b = show(<PhoneEntry code="TEST" />);
    await b.type('.name-input', 'Abuela');
    b.box.querySelector('form').requestSubmit();
    await b.see('¡Ya estás, Abuela!');
  });
  // Bug of 2026-12-31, in these checks and not in the games: on a busy computer everything stood still for a while, the phones
  // connected again, all said they were the phone that joined last, and all but one stepped aside.
  it('everybody comes back after the computer stood still for 20 seconds', async () => {
    const tv = show(<MillionaireApp />);
    const names = ['Mom', 'Dad', 'Leo'];
    const phones = [];
    for (const name of names) phones.push(await phone(name));
    const before = lines.length;
    const real = Date.now;
    Date.now = () => real() + 20000;
    try {
      document.dispatchEvent(new Event('visibilitychange'));
      await until('three new connections', () => lines.length === before + 3 && lines.slice(before).every((l) => l.open));
      await until('all three on the TV', () => names.every((n) => [...tv.box.querySelectorAll('.phone-row')].some((r) => r.textContent.includes(n))));
      await wait(500);
      for (const [i, p] of phones.entries()) {
        expect(p.text()).not.toContain('stepped aside');
        expect(p.text()).toContain(`You're in, ${names[i]}!`);
      }
    } finally {
      Date.now = real;
    }
  });
  // Found on 2027-01-01, in these checks and not in the games: with ten runs at once, 8 seconds were over after ten looks or so, and
  // a phone that was still connecting made the check fail.
  it('a computer that’s very busy gets to look a bit longer, and not forever', async () => {
    const real = Date.now;
    let busy = 0;
    Date.now = () => real() + busy;
    let looks = 0;
    const slowly = (fn) => () => {
      busy += 1000;
      looks++;
      return fn();
    };
    try {
      await until('the twelfth look', slowly(() => looks === 12));
      looks = 0;
      await expect(until('pigs to fly', slowly(() => false))).rejects.toThrow('never happened: pigs to fly');
      expect(looks).toBeLessThan(20);
    } finally {
      Date.now = real;
    }
  });
});
