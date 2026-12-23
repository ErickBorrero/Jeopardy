// Phones joining, leaving and coming back.
import { afterEach, beforeEach, describe, it } from 'vitest';
import MillionaireApp from '../games/millionaire/MillionaireApp.jsx';
import { loadMillionaire } from '../games/millionaire/content.js';
import PhoneEntry from '../shared/phones/PhoneEntry.jsx';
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
});
