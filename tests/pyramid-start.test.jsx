// Pyramid: a round starts from the host remote or the TV, never from a team's phone (Erick, 2026-12-27). Without a host remote
// the clue-giver's phone used to have the button. The team still picks its category and who gives the clues.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import PyramidApp from '../games/pyramid/PyramidApp.jsx';
import PyramidRemote from '../games/pyramid/Remote.jsx';
import { loadPyramid } from '../games/pyramid/content.js';
import { lines } from './fake-peer.js';
import { closeAll, hostPhone, key, phone, phonesOn, show, until } from './play.jsx';

const NAMES = ['Ava', 'Ben'];
const saved = () => JSON.parse(localStorage.getItem('pyramid-save-v1'));
const buttons = (p) => [...p.box.querySelectorAll('button')].map((b) => b.textContent.trim());

// Ava and Ben are a team, and the pyramid is up.
async function pyramid({ set = null } = {}) {
  const tv = show(<PyramidApp />);
  const phones = [];
  for (const n of NAMES) phones.push(await phone(n));
  await tv.see('Ava & Ben');
  if (set) await tv.type('[aria-label="Words for team 1"]', set);
  await tv.tap('Next: how to play');
  await tv.tap('Show the pyramid');
  await until('the pyramid', () => saved()?.phase === 'pick');
  return { tv, phones };
}

// Both take a turn at giving the clues and try to start the clock. It goes straight down the phone's line to the TV, so it also
// counts for a phone that still has the old page open. The switch right behind it shows that the TV heard it.
async function nobodyStarts() {
  for (const _ of NAMES) {
    const { giver } = saved();
    const line = lines.findLast((l) => l.open && l.log.some((m) => m.me === NAMES[giver]));
    line.send({ type: 'player', action: 'start' });
    line.send({ type: 'player', action: 'giver', arg: 1 - giver });
    await until(`the TV to hear ${NAMES[giver]}`, () => saved().giver !== giver || saved().phase !== 'ready');
    expect(saved().phase, `${NAMES[giver]}'s phone started the clock`).toBe('ready');
  }
}

describe('Pyramid: who starts a round', () => {
  beforeEach(async () => {
    localStorage.setItem('pyramid-settings-v1', JSON.stringify({ timer: 30, circleTime: 60, rounds: 1 }));
    await loadPyramid();
    await phonesOn();
  });
  afterEach(closeAll);

  it('without a host remote: the TV, and the phones do everything else', async () => {
    const { tv, phones } = await pyramid();
    const [ava, ben] = phones;
    // Who gives the clues, and the category: still theirs.
    await ava.see('Pick a category');
    await ava.tap('🗣️ Ben');
    await until('Ben to give the clues', () => saved().giver === 1);
    await ben.tap('.py-phone-tile');
    await until('the category', () => saved().phase === 'ready');

    await ben.see('You give the clues');
    for (const p of phones) {
      await p.see('Start the clock on the TV.');
      expect(buttons(p)).toEqual(['👤', expect.stringContaining('🗣️'), expect.stringContaining('🗣️')]);
    }
    await tv.see("so Ben's phone marks the words");
    expect(tv.text()).not.toContain('phone starts the clock');
    await nobodyStarts();

    await tv.tap('Start the clock');
    await until('the clock', () => saved().phase === 'play');
    // Marking the words, and going on after the round: still theirs too.
    await ben.tap('Got it');
    await until('the first word', () => saved().run.marks[0] === 'right');
    for (let i = 1; i < 7; i++) await key('ArrowRight');
    await tv.see('Perfect!');
    await ava.tap('Next');
    await until("the Winner's Circle", () => saved().run.kind === 'circle' && saved().phase === 'ready');

    for (const p of phones) {
      await p.see('Start the clock on the TV.');
      expect(buttons(p).join()).not.toMatch(/start/i);
    }
    await nobodyStarts();
    await key('Enter');
    await until('the clock', () => saved().phase === 'play');
  });

  it('with a host remote: the host, or the TV', async () => {
    const { tv, phones } = await pyramid();
    const host = await hostPhone(PyramidRemote);
    await phones[0].tap('.py-phone-tile');
    for (const p of phones) {
      await p.see('The host starts the clock.');
      expect(buttons(p).join()).not.toMatch(/start/i);
    }
    await tv.see('Or start it from the host remote.');
    await nobodyStarts();
    await host.tap('Start the clock');
    await until('the clock', () => saved().phase === 'play');
  });

  it('a team with the Spanish words reads it in Spanish', async () => {
    const { phones } = await pyramid({ set: 'spanish' });
    await phones[0].tap('.py-phone-tile');
    for (const p of phones) {
      await p.see('Pongan en marcha el reloj en la tele.');
      expect(buttons(p).join()).not.toMatch(/empezar|start/i);
    }
    await nobodyStarts();
  });
});
