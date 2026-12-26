// The TV's join screen: who's in as game pieces, the same piece on the phone, the box that turns around for the host.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MillionaireApp from '../games/millionaire/MillionaireApp.jsx';
import { loadMillionaire } from '../games/millionaire/content.js';
import { closeAll, phone, phonesOn, show, until } from './play.jsx';

vi.mock('qrcode', () => ({ default: { toDataURL: async (link) => `data:image/png;base64,${btoa(link)}` } }));

beforeEach(async () => {
  await loadMillionaire();
  await phonesOn();
});
afterEach(closeAll);

const scanned = (img) => atob(img.getAttribute('src').split(',')[1]);

describe('join screen', () => {
  it('shows everybody’s piece with their name, and the same piece on their phone', async () => {
    const tv = show(<MillionaireApp />);
    const sam = await phone('Sam');
    const lily = await phone('Lily');
    await tv.tap('📱');
    await until('both plates', () => tv.box.querySelectorAll('.join-plate').length === 2);
    const pieces = [...tv.box.querySelectorAll('.join-piece')].map((i) => i.getAttribute('src'));
    expect(new Set(pieces).size).toBe(2);
    const own = (p) => p.box.querySelector('.join-ppiece').getAttribute('src').replace('-front', '');
    expect([own(sam), own(lily)]).toEqual(pieces);
  });
  it('the drawer turns the box around to the host’s code', async () => {
    const tv = show(<MillionaireApp />);
    await tv.tap('📱');
    const code = () => tv.box.querySelector('.join-card img');
    await until('the players’ code', code);
    expect(scanned(code())).toMatch(/\?room=TEST$/);
    await tv.tap('Get the remote');
    await until('the host’s code', () => code() && scanned(code()).endsWith('&host=millionaire'));
    await tv.tap('Turn the box around');
    await until('the players’ code again', () => code() && scanned(code()).endsWith('?room=TEST'));
    await tv.tap('Everyone’s in');
    await until('the screen to close', () => !tv.box.querySelector('.join-screen'));
  });
});
