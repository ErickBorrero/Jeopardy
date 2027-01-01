// Jeopardy's kids' version (Erick, 2027-01-01): easier categories and more time to answer. The kids make up their own teams, with
// one phone for each, and the rest is the same game.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import config from '../games/jeopardy/config.json';
import built from '../games/jeopardy/kids.json';

// The pretend browser has no canvas for the confetti.
vi.mock('../shared/components/Celebration.jsx', () => ({ default: () => null }));

const KIDS = built.categories.map((c) => c.name);
const MIX = 6;
const toCsv = (rows) => rows.map((r) => r.map((x) => `"${x.replace(/"/g, '""')}"`).join(',')).join('\n');

let t; // the helpers in play.jsx, and the game, as after a refresh
let game;
async function load() {
  vi.resetModules();
  t = await import('./play.jsx');
  game = await import('../games/jeopardy/content.js');
  await game.loadContent();
}
async function openTv({ phones = false } = {}) {
  await load();
  if (phones) await t.phonesOn();
  const { default: JeopardyApp } = await import('../games/jeopardy/JeopardyApp.jsx');
  return t.show(<JeopardyApp />);
}
async function hostsPhone() {
  const { default: Remote } = await import('../games/jeopardy/Remote.jsx');
  for (const s of [localStorage, sessionStorage]) s.removeItem('buzz-device'); // another device
  return t.show(<Remote code="TEST" />);
}
// This phone taps its buzzer as soon as it's open, which is up to a second and a half after the host says so. (Time is put forward.)
async function buzz(p) {
  await t.pass(1500);
  const open = await t.until('the buzzer', () => p.box.querySelector('.buzzer.open'));
  open.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
}
beforeEach(() => {
  t = null;
});
afterEach(async () => {
  await t?.closeAll();
  vi.useRealTimers();
});
const names = () => game.categories.map((c) => c.name);
const switchTo = (version) => localStorage.setItem('jeopardy-set', version);
const saved = () => JSON.parse(localStorage.getItem('jeopardy-save-v1'));
const both = (a, b) => a.filter((x) => b.includes(x));

describe('the mix of categories', () => {
  // Plays this many games, and returns the categories and the Final of each.
  async function play(games) {
    switchTo('kids');
    await load();
    const out = [];
    for (let i = 0; i < games; i++) {
      if (i) game.newMix();
      game.markPlayed({ categories: game.categories, final: game.finalClue });
      out.push({ categories: names(), final: game.finalClue.clue });
    }
    return out;
  }

  it('every game has six others, until they have all been played', async () => {
    const games = await play(KIDS.length / MIX);
    for (const g of games) expect(g.categories).toHaveLength(MIX);
    expect(games.flatMap((g) => g.categories).sort()).toEqual([...KIDS].sort());
    expect(new Set(games.map((g) => g.final)).size, 'and another Final').toBe(games.length);
  });

  it('after that, the last few games stay away', async () => {
    const all = KIDS.length / MIX;
    const games = await play(all * 2);
    for (let i = all; i < games.length; i++) {
      const lately = games.slice(i - all / 2, i).flatMap((g) => g.categories);
      expect(both(games[i].categories, lately), `game ${i + 1}`).toEqual([]);
    }
  });

  it('asking for different categories goes through all of them too, and doesn’t count as playing', async () => {
    switchTo('kids');
    await load();
    const shown = [...names()];
    for (let i = 1; i < KIDS.length / MIX; i++) {
      game.newMix();
      shown.push(...names());
    }
    expect(shown.sort()).toEqual([...KIDS].sort());
    expect(localStorage.getItem('jeopardy-kids-played')).toBeNull();
  });
});

describe('on the TV', () => {
  const chips = (tv) => [...tv.box.querySelectorAll('.mix li')].map((x) => x.textContent);
  const board = (tv) => [...tv.box.querySelectorAll('.cell.category')].map((x) => x.textContent);

  it('the switch brings the kids’ categories, and back again the regular ones', async () => {
    const tv = await openTv();
    const regular = names();
    await tv.tap('Click to start');
    expect(both(regular, KIDS)).toEqual([]);
    expect(chips(tv)).toEqual([]);
    await tv.tap('Kids');
    await tv.see('Easier questions, and more time to answer.');
    await tv.see(`6 of ${KIDS.length} categories`);
    const mix = chips(tv);
    expect(both(mix, KIDS)).toHaveLength(MIX);
    await tv.tap('Different categories');
    expect(both(chips(tv), mix)).toEqual([]);
    await tv.tap('Regular');
    await t.until('the regular board', () => !chips(tv).length);
    expect(names()).toEqual(regular);
    await tv.tap('Start game');
    expect(board(tv)).toEqual(regular);
  });

  it('a refresh keeps the version, and the board in the middle of a game', async () => {
    let tv = await openTv();
    await tv.tap('Click to start');
    await tv.tap('Kids');
    await tv.tap('Different categories');
    const mix = chips(tv);
    await tv.tap('Start game');
    expect(board(tv)).toEqual(mix);
    await tv.tap('.cell.value');
    await tv.tap('Skip');
    tv.close();
    tv = await openTv();
    expect(board(tv)).toEqual(mix);
    expect(Object.keys(saved().used)).toEqual(['0-0']);
  });

  it('the next game has other categories, but going back to fix a team doesn’t change them', async () => {
    const tv = await openTv();
    await tv.tap('Click to start');
    await tv.tap('Kids');
    const mix = await t.until('the mix', () => chips(tv).length && chips(tv));
    await tv.tap('Start game');
    await tv.tap('New game');
    expect(chips(tv), 'nothing was played yet').toEqual(mix);
    await tv.tap('Start game');
    await tv.tap('.cell.value');
    await tv.tap('Skip');
    await tv.tap('New game');
    expect(both(chips(tv), mix), 'one clue was').toEqual([]);
  });

  // The seconds on the TV when a clue comes up, and when the Final does.
  async function clocks(version) {
    switchTo(version);
    const tv = await openTv();
    const clock = () => Number(tv.box.querySelector('.timer span').textContent);
    await tv.tap('Click to start');
    await tv.tap('Start game');
    await tv.tap('.cell.value');
    const clue = clock();
    await tv.tap('Skip');
    await tv.tap('Go to Final');
    await tv.tap('Reveal clue');
    return [clue, clock()];
  }
  it('kids have more time', async () => {
    expect(await clocks('standard')).toEqual([config.clueSeconds, config.finalSeconds]);
    await t.closeAll();
    localStorage.clear();
    const [clue, final] = await clocks('kids');
    expect([clue, final]).toEqual([config.kids.clueSeconds, config.kids.finalSeconds]);
    expect(clue).toBeGreaterThan(config.clueSeconds);
    expect(final).toBeGreaterThan(config.finalSeconds);
  });
});

// "They can form their own teams. And that's why I want to have one buzzer per team."
describe('one phone per team', () => {
  const pressed = (tv) => [...tv.box.querySelectorAll('.mode-switch [aria-pressed="true"]')].map((b) => b.textContent.replace(/^\W+/, ''));

  it('is what kids start with, and each version remembers its own', async () => {
    let tv = await openTv();
    await tv.tap('Click to start');
    expect(pressed(tv)).toEqual(['Regular', 'Everyone for themselves']);
    await tv.tap('Kids');
    expect(pressed(tv)).toEqual(['Kids', 'Teams', 'One phone per team']);
    await tv.tap('Everyone’s own phone');
    await tv.tap('Regular');
    await tv.tap('Teams');
    expect(pressed(tv)).toEqual(['Regular', 'Teams', 'Everyone’s own phone']);
    await tv.tap('One phone per team');
    tv.close();
    tv = await openTv();
    await tv.tap('Click to start');
    await tv.tap('Teams');
    expect(pressed(tv)).toEqual(['Regular', 'Teams', 'One phone per team']);
    await tv.tap('Kids');
    expect(pressed(tv)).toEqual(['Kids', 'Teams', 'Everyone’s own phone']);
  });

  it('the phones follow: a name of their own in the regular version, and a team in the kids’ one', async () => {
    const tv = await openTv({ phones: true });
    await tv.tap('Click to start');
    const mom = await t.phone('Mom');
    await tv.see('Mom');
    await tv.tap('Kids');
    await mom.see('Which team is this phone for?');
    expect(tv.text()).not.toContain('Mom');
    await tv.tap('Add a team');
    await tv.type('[aria-label="Team 3 name"]', 'Ninjas');
    await mom.tap('Ninjas');
    await mom.see("whole team's buzzer");
    await tv.see('Their phone is in');
    await tv.tap('Show QR code');
    await tv.see('ONE PHONE PER TEAM');
    await tv.see('Team 1 and Team 2 still need a phone.');
    await tv.tap('Done');
    await tv.tap('Regular');
    await mom.see("You're in, Mom!");
    await tv.see('📱 Mom');
  });
});

it('teams where everybody has their own phone: who buzzed in, and the next game keeps who’s on which team', async () => {
  const tv = await openTv({ phones: true });
  vi.useFakeTimers({ toFake: t.CLOCK, shouldAdvanceTime: true });
  await tv.tap('Click to start');
  await tv.tap('Teams');
  await tv.type('[aria-label="Team 2 name"]', 'Ninjas');
  const mom = await t.phone('Mom');
  await tv.tap('→ Ninjas');
  const dad = await t.phone('Dad');
  await tv.tap('→ Team 1');
  await tv.tap('Start game');
  await mom.see('Ninjas · $0');
  await dad.see('Team 1 · $0');
  const host = await hostsPhone();
  await tv.tap('.cell.value');
  await host.tap('Open buzzing');
  await buzz(mom);
  await dad.see('Mom (Ninjas) buzzed in');
  expect(tv.box.querySelector('.buzzed-name').textContent).toBe('Mom');
  await tv.tap('Skip');
  await tv.tap('New game');
  await tv.see('📱 Mom ✕');
  await tv.tap('Start game');
  expect(saved().teams.map((x) => [x.name, x.members])).toEqual([['Team 1', ['Dad']], ['Ninjas', ['Mom']]]);
});

// 2027-01-01: everybody's phone said "Ninjas (Ninjas) buzzed in".
it('somebody who typed their team’s name on their phone: nobody says it twice', async () => {
  const tv = await openTv({ phones: true });
  vi.useFakeTimers({ toFake: t.CLOCK, shouldAdvanceTime: true });
  await tv.tap('Click to start');
  const ninjas = await t.phone('Ninjas');
  const mom = await t.phone('Mom');
  await tv.see('Mom');
  await tv.tap('Start game');
  const host = await hostsPhone();
  await tv.tap('.cell.value');
  await host.tap('Open buzzing');
  await buzz(ninjas);
  await mom.see('Ninjas buzzed in');
  await host.see('🔔 Ninjas buzzed in');
});

describe('two teams of kids, with one phone each, and a kid who hosts', () => {
  it('a whole game', async () => {
    switchTo('kids');
    const tv = await openTv({ phones: true });
    vi.useFakeTimers({ toFake: t.CLOCK, shouldAdvanceTime: true });
    await tv.tap('Click to start');
    await tv.type('[aria-label="Team 1 name"]', 'Dragons');
    await tv.type('[aria-label="Team 2 name"]', 'Ninjas');
    const dragons = await t.teamPhone(0);
    const ninjas = await t.teamPhone(1);
    const bothIn = () => t.until('both phones to be in', () => tv.text().split('Their phone is in').length === 3);
    await bothIn();
    await tv.tap('Start game');
    const host = await hostsPhone();
    await host.see('Tap a clue to open it on the TV');
    expect(saved().teams).toEqual([{ name: 'Dragons', score: 0 }, { name: 'Ninjas', score: 0 }]);

    const clues = game.categories.flatMap((c, i) => c.clues.map((clue, r) => ({ ...clue, at: `${i}-${r}`, category: c.name })));
    const double = saved().doubles[0];
    const cell = ({ at }) => {
      const [c, r] = at.split('-').map(Number);
      return host.box.querySelectorAll('.rj-cell')[r * MIX + c];
    };
    const score = (i) => saved().teams[i].score;
    // The host taps the clue, reads it out loud and opens the buzzers, and a team buzzes in.
    async function openClue(clue) {
      await t.until('the board on the host’s phone', () => host.box.querySelector('.rj-board'));
      cell(clue).click();
      await tv.see(clue.clue);
      await host.see(clue.answer);
    }
    const buzzedIn = (team) => t.until(`${team} on the TV`, () => tv.box.querySelector('.buzzed-in')?.textContent === `🔔 ${team}!`);
    const judge = async (i, how) => {
      await t.until('the buttons', () => host.box.querySelectorAll('.rj-judge')[i]);
      host.box.querySelectorAll('.rj-judge')[i].querySelector(how ? '.good' : '.bad').click();
    };

    // The Ninjas are first, and right.
    const [one, two] = clues.filter((c) => c.at !== double && c.value === 200);
    await openClue(one);
    t.nobodyHeard(one.answer, 'Jeopardy clue');
    await host.tap('Open buzzing');
    await buzz(ninjas);
    await buzzedIn('Ninjas');
    await dragons.see('Ninjas buzzed in');
    await host.see('🔔 Ninjas buzzed in');
    await judge(1, true);
    await t.until('their points', () => score(1) === 200);
    await host.tap('Back to board');

    // The Dragons are wrong, and then the Ninjas get a turn.
    await openClue(two);
    await host.tap('Open buzzing');
    await buzz(dragons);
    await buzzedIn('Dragons');
    await judge(0, false);
    await t.until('the Dragons’ points', () => score(0) === -200);
    await dragons.see('Locked out');
    await buzz(ninjas);
    await buzzedIn('Ninjas');
    await judge(1, true);
    await t.until('the Ninjas’ points', () => score(1) === 400);
    await host.tap('Back to board');

    // The Daily Double is for the team that picks, and they type in on their phone how much they risk.
    await t.until('the board on the host’s phone', () => host.box.querySelector('.rj-board'));
    cell({ at: double }).click();
    await ninjas.see('DAILY DOUBLE');
    await ninjas.type('.wager-input', '300');
    await ninjas.tap('Lock in');
    await tv.see(clues.find((c) => c.at === double).clue);
    await host.tap('✓');
    await t.until('the Ninjas’ points', () => score(1) === 700);
    await host.tap('Back to board');

    // The Dragons catch up a little, so they can play in the Final.
    const big = clues.find((c) => c.at !== double && c.value === 1000);
    await openClue(big);
    await host.tap('Open buzzing');
    await buzz(dragons);
    await judge(0, true);
    await t.until('the Dragons’ points', () => score(0) === 800);
    await host.tap('Back to board');

    // The Final: every team writes its answer on its own phone.
    await tv.tap('Go to Final');
    await dragons.see(game.finalClue.category);
    await dragons.type('.wager-input', '800');
    await dragons.tap('Lock in');
    await ninjas.type('.wager-input', '100');
    await ninjas.tap('Lock in');
    await t.until('both on the TV', () => [...tv.box.querySelectorAll('.wagers input')].map((x) => x.value).join() === '800,100');
    await tv.tap('Reveal clue');
    await tv.see(game.finalClue.clue);
    t.nobodyHeard(game.finalClue.answer, 'the Final');
    for (const [team, says] of [[dragons, 'We know it!'], [ninjas, 'No idea']]) {
      await team.type('.answer-input', says);
      await team.tap('Submit');
    }
    await tv.see('We know it!');
    await tv.see(game.finalClue.answer);
    await tv.tap('[aria-label="Dragons correct"]');
    await tv.tap('[aria-label="Ninjas incorrect"]');
    await tv.tap('Show final results');
    await tv.see('WE HAVE A CHAMPION!');
    expect(saved().teams.map((x) => x.score)).toEqual([1600, 600]);
    await dragons.see('You won');

    // Another game: the same teams with the same phones, and other categories.
    const was = names();
    await tv.tap('New game');
    await bothIn();
    await ninjas.see("whole team's buzzer");
    expect(both(names(), was)).toEqual([]);
    await tv.tap('Start game');
    await ninjas.see('Ninjas · $0');
    expect(saved().teams.map((x) => x.name)).toEqual(['Dragons', 'Ninjas']);
  });
});

describe('alone on a phone', () => {
  const start = async () => {
    await load();
    const { default: Solo } = await import('../games/jeopardy/Solo.jsx');
    return t.show(<Solo />);
  };
  const solo = () => JSON.parse(localStorage.getItem('jeopardy-solo-v1'));

  it('has the kids’ questions too, with a best score of their own', async () => {
    localStorage.setItem('jeopardy-solo-best', '9000');
    const p = await start();
    await p.tap('Kids');
    await p.tap('Play');
    await t.until('a game', () => solo());
    const mix = solo().categories.map((c) => c.name);
    expect(both(mix, KIDS)).toHaveLength(MIX);
    expect(JSON.parse(localStorage.getItem('jeopardy-kids-played')), 'these don’t come back soon').toEqual(expect.arrayContaining(mix));
    await p.tap('Got it'); // the rules
    await p.tap('$200');
    const { c, r } = await t.until('the clue', () => solo().open);
    const { clue, answer } = solo().categories[c].clues[r];
    await p.see(clue);
    await p.type('.solo-form input', answer.replace(/\(.*\)/, ''));
    await p.tap('Answer');
    await p.see('Right!');
    await p.tap('Back to the board');
    expect(solo().score).toBe(200);
    await p.tap('Go to Final Jeopardy');
    await p.tap('All of it');
    await p.see(solo().final.clue);
    await p.type('.solo-form input', 'no idea');
    await p.tap('Answer');
    await p.tap('I was right');
    await p.tap('See how you did');
    await p.see('You finished with');
    await t.until('the best score', () => localStorage.getItem('jeopardy-solo-best-kids') === '400');
    expect(localStorage.getItem('jeopardy-solo-best')).toBe('9000');
  });

  it('the regular board is still what you get first', async () => {
    const p = await start();
    await p.tap('Play');
    await t.until('a game', () => solo());
    expect(both(solo().categories.map((c) => c.name), KIDS)).toEqual([]);
  });

  it('every answer that’s on the card counts as right', async () => {
    const { isRight } = await import('../shared/match.js');
    const clues = [...built.categories.flatMap((c) => c.clues), ...built.finals];
    for (const { clue, answer } of clues) {
      const inside = answer.match(/\((.*)\)/)?.[1];
      for (const said of [answer.replace(/\(.*\)/, ''), ...(inside ? inside.split(' or ') : [])]) expect(isRight(said, answer), `${clue} “${said}”`).toBe(true);
    }
  });
});

describe('with the Google Sheet', () => {
  // The sheet: its tabs, the first one first. Google sends that one when it's asked for a tab that isn't there.
  function sheet(tabs) {
    globalThis.fetch = window.fetch = async (url) => {
      const tab = new URL(url).searchParams.get('sheet');
      return new Response(toCsv(tabs[tab] ?? Object.values(tabs)[0]), { status: 200, headers: { 'content-type': 'text/csv' } });
    };
  }
  const tab = (categories, ...finals) => [
    ['Category', 'Clue', 'Answer', 'Value', 'Round'],
    ...categories.flatMap((c) => [1, 2, 3, 4, 5].map((n) => [c, `${c} ${n}`, `What is ${c} ${n}?`, String(n * 200), ''])),
    ...finals.map((f) => [f, `${f}?`, `What is ${f}?`, '', 'Final']),
  ];
  const many = Array.from({ length: 13 }, (_, i) => `Kids ${i + 1}`);
  const BOARDS = [['Board', 'Description', 'Set'], ['Movies', 'For grown-ups', ''], ['Frozen', 'For everybody', 'Kids'], ['Music', '', '']];
  const tabs = { Movies: tab(['M1', 'M2'], 'MF'), Boards: BOARDS, Frozen: tab(['F1', 'F2'], 'FF'), Music: tab(['S1', 'S2'], 'SF'), 'Kids Mix': tab(many, 'Final 1', 'Final 2', 'Final 3') };
  const options = (tv) => [...tv.box.querySelectorAll('.board-picker option')].map((o) => o.textContent);

  it('the mix comes from its Kids Mix tab, and the boards for kids can be picked as well', async () => {
    sheet(tabs);
    const tv = await openTv();
    await tv.tap('Click to start');
    expect(names()).toEqual(['M1', 'M2']);
    expect(options(tv), 'the regular version has every board').toEqual(['Movies', 'Frozen', 'Music']);
    await tv.tap('Kids');
    await tv.see('6 of 13 categories');
    expect(both(names(), many)).toHaveLength(MIX);
    expect(game.finalClue.category).toMatch(/^Final \d$/);
    expect(options(tv), 'the kids have theirs').toEqual(['A new mix every game', 'Frozen']);
    await tv.type('.board-picker select', 'Frozen');
    await t.until('the board', () => names().join() === 'F1,F2');
    expect(game.setting('clueSeconds'), 'with more time, too').toBe(config.kids.clueSeconds);
    // Each version remembers its own board.
    await tv.tap('Regular');
    await t.until('the regular board', () => names().join() === 'M1,M2');
    await tv.tap('Kids');
    await t.until('the kids’ board', () => names().join() === 'F1,F2');
  });

  it('a clue that’s corrected in the sheet is right after a refresh', async () => {
    switchTo('kids');
    sheet(tabs);
    await load();
    const mix = names();
    const fixed = tabs['Kids Mix'].map((row) => row.map((x) => (x === `${mix[2]} 3` ? 'Fixed!' : x)));
    sheet({ ...tabs, 'Kids Mix': fixed });
    await load();
    expect(names()).toEqual(mix);
    expect(game.categories[2].clues[2].clue).toBe('Fixed!');
  });

  it('without that tab, the built-in categories are used', async () => {
    switchTo('kids');
    const { 'Kids Mix': gone, ...rest } = tabs;
    sheet(rest);
    await load();
    expect(both(names(), KIDS)).toHaveLength(MIX);
  });

  it('when the sheet can’t be read for a moment, the game on the TV goes on, and the last board is remembered', async () => {
    switchTo('kids');
    sheet(tabs);
    await load();
    const mix = names();
    localStorage.setItem('jeopardy-board', 'Music');
    const offline = async () => {
      throw new Error('offline');
    };
    globalThis.fetch = window.fetch = offline;
    await load();
    expect(names()).toEqual(mix);
    await game.loadSet('standard');
    expect(localStorage.getItem('jeopardy-board')).toBe('Music');
  });
});
