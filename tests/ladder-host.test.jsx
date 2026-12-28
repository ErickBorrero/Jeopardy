// Word Ladder: only the host remote and the TV start a ladder and go on to the next one (Erick, 2026-12-27). Every player's
// phone used to have those buttons. What stays on the phones are the players' own moves: words, passing, a step back, a hint.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LadderApp from '../games/ladder/LadderApp.jsx';
import LadderRemote from '../games/ladder/Remote.jsx';
import { loadPairs } from '../games/ladder/content.js';
import { lines } from './fake-peer.js';
import { closeAll, hostPhone, key, phone, phonesOn, show, until, wait } from './play.jsx';

// The pretend browser has no canvas for the confetti.
vi.mock('../shared/components/Celebration.jsx', () => ({ default: () => null }));

const FIRST = 'The host starts the first ladder.';
const NEXT = 'The host brings up the next two words.';
const CHANGE = 'Change player'; // the button at the top of every phone
const saved = () => JSON.parse(localStorage.getItem('ladder-save-v1'));
const phase = (p) => until(`the game to be at "${p}"`, () => saved()?.phase === p);
const buttons = (p) => [...p.box.querySelectorAll('button')].map((b) => b.textContent.trim());

// These people join with their phones, everyone for themselves, and the TV shows how to play.
async function game(names, settings) {
  localStorage.setItem('ladder-settings-v1', JSON.stringify({ who: 'players', level: '1', turnSecs: 0, ...settings }));
  const tv = show(<LadderApp />);
  const phones = [];
  for (const n of names) phones.push(await phone(n));
  await tv.see(`Phones (${names.length})`);
  await wait(50);
  await tv.tap('Start the game');
  await phase('intro');
  expect(saved().teams.map((t) => t.name)).toEqual(names);
  await tv.see('The host starts every ladder');
  return { tv, phones };
}

// The phones say who goes on, and have no button for it.
async function waiting(phones, text) {
  for (const p of phones) {
    await p.see(text);
    expect(buttons(p)).toEqual([CHANGE]);
  }
}

// Everything the host can do, sent straight down each phone's line to the TV, so it also counts for a phone that still has the
// old page open. The TV hears it all, and nothing changes.
let sent = 0;
async function notForPlayers(names, at) {
  const before = saved();
  expect(before.phase).toBe(at);
  for (const name of names) {
    const line = lines.findLast((l) => l.open && l.log.some((m) => m.me === name));
    // The old page sent along which screen its button was on.
    for (const [action, arg] of [['go', `${at}:${before.round}`], ['go'], ['undo'], ['pause'], ['accept', 0], ['stopRound'], ['end'], ['keepPlaying']]) {
      const n = ++sent;
      line.send({ type: 'player', action, arg, n });
      await until(`the TV to hear "${action}" from ${name}`, () => line.other.log.some((m) => m.n === n));
      await wait(20);
      expect(saved(), `${name}'s phone did "${action}" while the game was at "${at}"`).toEqual(before);
    }
  }
}

// Play words on a phone, one after the other: tap the letter, the new one, and Play. (The first one waits for 3, 2, 1, go.)
async function play(p, from, ...words) {
  const tiles = () => [...p.box.querySelectorAll('.ld-picker:not(.off) .ld-pick .ld-tile')];
  for (const word of words) {
    await until(`${from} on the phone`, () => tiles().map((b) => b.textContent.trim()).join('') === from);
    await wait(30);
    const i = [...from].findIndex((ch, k) => ch !== word[k]);
    tiles()[i].click();
    await wait(20);
    [...p.box.querySelectorAll('.ld-key')].find((b) => b.textContent.trim() === word[i]).click();
    await wait(20);
    await p.tap(`Play ${word}`);
    from = word;
  }
}

describe('Word Ladder: the host starts the ladders', () => {
  beforeEach(async () => {
    await loadPairs();
    await phonesOn();
  });
  afterEach(closeAll);

  it('taking turns, without a host remote: the TV starts and goes on, and the phones play and pass', async () => {
    const names = ['Ava', 'Ben'];
    const { tv, phones } = await game(names, { mode: 'turns', goal: 100 });
    await waiting(phones, FIRST);
    await notForPlayers(names, 'intro');

    await tv.tap('Show the first two words');
    await phase('turns');
    await notForPlayers(names, 'turns');
    await tv.tap('Skip this ladder');
    await phase('roundOver');
    await waiting(phones, NEXT);
    await notForPlayers(names, 'roundOver');

    await key('Enter');
    await phase('turns');
    const { path } = saved().pair;
    const up = () => phones[saved().turns.turn];
    const first = up();
    await first.see('Your turn!');
    await play(first, path[0], path[1]);
    await until('the first step', () => saved().turns.words.length === 2);
    expect(up()).not.toBe(first);
    await up().tap('Pass (');
    await until('the pass', () => saved().turns.last?.pass);
    expect(up()).toBe(first);
    for (let i = 2; i < path.length; i++) {
      await play(up(), path[i - 1], path[i]);
      await until(`${path[i]} on the ladder`, () => saved().turns.words.at(-1).w === path[i]);
    }
    await phase('roundOver');
    await waiting(phones, 'The host shows the winner.');
    await notForPlayers(names, 'roundOver');
    await tv.tap('See the winner');
    await phase('over');
    await notForPlayers(names, 'over');
  });

  it('a race, with a host remote that drops off in the middle', async () => {
    const names = ['Ava', 'Ben'];
    const { tv, phones } = await game(names, { mode: 'race', goal: 1000, raceSecs: 180 });
    const [ava, ben] = phones;
    const host = await hostPhone(LadderRemote);
    await host.see('Start the first ladder');
    const line = lines.findLast((l) => l.open); // the host's: it joined last
    await waiting(phones, FIRST);
    await notForPlayers(names, 'intro');
    await host.tap('Start the first ladder');
    await phase('race');
    await host.tap('Skip this ladder');
    await phase('roundOver');
    await waiting(phones, NEXT);
    await notForPlayers(names, 'roundOver');
    await host.tap('Next two words');
    await phase('race');

    const { path } = saved().pair;
    await play(ava, path[0], path[1]);
    await until('Ava’s first step', () => saved().runs[0].words.length === 2);
    await ava.tap('Step back');
    await until('Ava to be back at the start', () => saved().runs[0].words.length === 1);
    await ava.tap('Which letter?');
    await until('Ava’s hint', () => saved().runs[0].hints === 1);

    host.close();
    line.close();
    await wait(50);
    await notForPlayers(names, 'race');
    await play(ben, ...path);
    await phase('roundOver');
    await tv.see('Ben got there first!');
    await waiting(phones, NEXT);
    await notForPlayers(names, 'roundOver');
    await tv.tap('Next two words');
    await phase('race');
  });

  it('solo on the TV, with one phone', async () => {
    const { tv, phones } = await game(['Ava'], { mode: 'solo', rounds: 1 });
    await waiting(phones, FIRST);
    await notForPlayers(['Ava'], 'intro');
    await tv.tap('Show the first two words');
    await phase('solo');
    await play(phones[0], ...saved().pair.path);
    await phase('roundOver');
    await waiting(phones, 'The host shows your stars.');
    await notForPlayers(['Ava'], 'roundOver');
    await tv.tap('See your stars');
    await phase('over');
  });
});
