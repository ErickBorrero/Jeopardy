// Pyramid: only the host remote and the TV start the clock, mark the words and go on after a round (Erick, 2026-12-27). Without
// a host remote, the team's phones used to have those buttons. A team still picks its category and who gives the clues.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import PyramidApp from '../games/pyramid/PyramidApp.jsx';
import PyramidRemote from '../games/pyramid/Remote.jsx';
import { loadPyramid } from '../games/pyramid/content.js';
import { lines } from './fake-peer.js';
import { closeAll, hostPhone, key, phone, phonesOn, show, until, wait } from './play.jsx';

const NAMES = ['Ava', 'Ben'];
const saved = () => JSON.parse(localStorage.getItem('pyramid-save-v1'));
const phase = (p) => until(`the game to be at "${p}"`, () => saved()?.phase === p);
const buttons = (p) => [...p.box.querySelectorAll('button')].map((b) => b.textContent.trim());
const CHANGE = '👤'; // the button that says "Change player"

// Ava and Ben are a team, and the pyramid is up.
async function pyramid({ set = null } = {}) {
  const tv = show(<PyramidApp />);
  const phones = [];
  for (const n of NAMES) phones.push(await phone(n));
  await tv.see('📱 Ben');
  if (set) await tv.type('[aria-label="Words for team 1"]', set);
  await tv.tap('Next: how to play');
  await tv.tap('Show the pyramid');
  await phase('pick');
  await tv.see('Ava & Ben');
  return { tv, phones };
}

// Everything the host can do, sent straight down both phones' lines to the TV, so it also counts for a phone that still has the
// old page open. The TV hears it all, and nothing changes.
const HOST = ['start', 'right', 'pass', 'foul', 'pause', 'stop', 'next', 'undo', 'end'];
let sent = 0;
async function notForPlayers(at) {
  const before = saved();
  expect(before.phase).toBe(at);
  for (const name of NAMES) {
    const line = lines.findLast((l) => l.open && l.log.some((m) => m.me === name));
    for (const action of HOST) {
      const n = ++sent;
      line.send({ type: 'player', action, n });
      await until(`the TV to hear "${action}" from ${name}`, () => line.other.log.some((m) => m.n === n));
      await wait(20);
      expect(saved(), `${name}'s phone did "${action}" while the game was at "${at}"`).toEqual(before);
    }
  }
}

describe('Pyramid: the host runs the rounds', () => {
  beforeEach(async () => {
    localStorage.setItem('pyramid-settings-v1', JSON.stringify({ timer: 30, circleTime: 60, rounds: 1 }));
    await loadPyramid();
    await phonesOn();
  });
  afterEach(closeAll);

  it('without a host remote, a whole round goes from the TV, and the phones only pick', async () => {
    const { tv, phones } = await pyramid();
    const [ava, ben] = phones;
    // Who gives the clues, and the category: still theirs.
    await ava.see('Pick a category');
    await ava.tap('🗣️ Ben');
    await until('Ben to give the clues', () => saved().giver === 1);
    await ben.tap('.py-phone-tile');
    await phase('ready');

    await ben.see('You give the clues');
    for (const p of phones) {
      await p.see('The host starts the clock.');
      expect(buttons(p)).toEqual([CHANGE, expect.stringContaining('🗣️'), expect.stringContaining('🗣️')]);
    }
    await tv.see('No host remote is connected, so start the clock and mark the words here.');
    await notForPlayers('ready');

    await tv.tap('Start the clock');
    await phase('play');
    await ben.see(saved().run.items[0]);
    await ava.see('Listen to Ben');
    for (const p of phones) expect(buttons(p)).toEqual([CHANGE]);
    await notForPlayers('play');

    await tv.tap('✓ Right');
    await until('the first word', () => saved().run.marks[0] === 'right');
    for (let i = 1; i < 7; i++) await key('ArrowRight');
    await phase('result');
    for (const p of phones) {
      await p.see('7 of 7');
      expect(buttons(p)).toEqual([CHANGE]);
    }
    await notForPlayers('result');

    await key('Enter');
    await phase('ready');
    await tv.see('name all six categories');
    await notForPlayers('ready');
    await key('Enter');
    await phase('play');
    await notForPlayers('play');
  });

  it('with a host remote, and when it drops off in the middle of a round', async () => {
    const { tv, phones } = await pyramid();
    const host = await hostPhone(PyramidRemote);
    await host.see('Who gives the clues?');
    const line = lines.findLast((l) => l.open); // the host's: it joined last
    await phones[0].tap('.py-phone-tile');
    await tv.see('Or start it from the host remote.');
    for (const p of phones) await p.see('The host starts the clock.');
    await notForPlayers('ready');
    await host.tap('Start the clock');
    await phase('play');
    await host.tap('RIGHT');
    await until('the first word', () => saved().run.marks[0] === 'right');
    await notForPlayers('play');

    host.close();
    line.close();
    await wait(50);
    for (const p of phones) expect(buttons(p)).toEqual([CHANGE]);
    await notForPlayers('play');
    await tv.tap('✓ Right');
    await until('the second word', () => saved().run.marks[1] === 'right');
    for (let i = 2; i < 7; i++) await key('ArrowRight');
    await phase('result');
    await key('Enter');
    await phase('ready');
    await tv.see('No host remote is connected');
  });

  it('a team with the Spanish words reads it in Spanish', async () => {
    const { phones } = await pyramid({ set: 'spanish' });
    await phones[0].tap('.py-phone-tile');
    for (const p of phones) {
      await p.see('El anfitrión pone en marcha el reloj.');
      expect(buttons(p)).toEqual([CHANGE, expect.stringContaining('🗣️'), expect.stringContaining('🗣️')]);
    }
  });
});
