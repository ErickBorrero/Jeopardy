// Family Feud's kids' version (Erick, 2027-01-01): questions kids can answer, and more time for Fast Money. The kids make up their
// own teams, with one phone for each, and the rest is the same game.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import config from '../games/feud/config.json';
import kids from '../games/feud/kids.json';
import regular from '../games/feud/questions.json';

// The pretend browser has no canvas for the confetti.
vi.mock('../shared/components/Celebration.jsx', () => ({ default: () => null }));

const text = (list) => list.map((q) => q.question);
const KIDS = text([...kids.rounds, ...kids.fastMoney]);
const REGULAR = text([...regular.rounds, ...regular.fastMoney]);
const toCsv = (rows) => rows.map((r) => r.map((x) => `"${x.replace(/"/g, '""')}"`).join(',')).join('\n');

let t; // the helpers in play.jsx, and the game, as after a refresh
let feud;
async function load() {
  vi.resetModules();
  t = await import('./play.jsx');
  feud = await import('../games/feud/content.js');
  await feud.loadFeud();
}
async function openTv({ phones = false } = {}) {
  await load();
  if (phones) await t.phonesOn();
  const { default: FeudApp } = await import('../games/feud/FeudApp.jsx');
  return t.show(<FeudApp />);
}
const switchTo = (version) => localStorage.setItem('feud-settings-v1', JSON.stringify({ set: version }));
beforeEach(() => {
  t = null;
});
afterEach(async () => {
  await t?.closeAll();
  vi.useRealTimers();
});
const saved = () => JSON.parse(localStorage.getItem('feud-save-v1'));
const only = (list, from) => expect(list.filter((q) => !from.includes(q))).toEqual([]);

it('no question is in both versions', () => {
  expect(KIDS.filter((q) => REGULAR.includes(q))).toEqual([]);
  expect(new Set(KIDS).size).toBe(KIDS.length);
});

// All the questions of the game that's on: the ones for the rounds, and for Fast Money.
const questions = () => text([saved().q, ...saved().queue, ...saved().fastPool]);

describe('on the TV', () => {
  it('the switch brings the kids’ questions, and back again the regular ones', async () => {
    const tv = await openTv();
    await tv.see(`${regular.rounds.length} built-in rounds`);
    await tv.tap('Kids');
    await tv.see('Easier questions, and more time for Fast Money.');
    await tv.see(`${kids.rounds.length} built-in rounds`);
    await tv.tap('Start the game');
    await t.until('a game', saved);
    only(questions(), KIDS);
    expect(questions().length).toBeGreaterThan(20);
    // Another question, and another round: still for kids.
    const first = saved().q.question;
    await tv.tap('Different question');
    await t.until('another question', () => saved().q.question !== first);
    only(questions(), KIDS);

    await tv.tap('New game');
    await tv.tap('Regular');
    await tv.tap('Start the game');
    await t.until('a game', saved);
    only(questions(), REGULAR);
  });

  it('a refresh keeps the version that was played last', async () => {
    let tv = await openTv();
    await tv.tap('Kids');
    tv.close();
    tv = await openTv();
    await tv.see('Easier questions');
    await tv.tap('Start the game');
    await t.until('a game', saved);
    only(questions(), KIDS);
  });

  it('kids have more time for Fast Money', async () => {
    const seconds = {};
    for (const version of ['standard', 'kids']) {
      localStorage.clear();
      switchTo(version);
      const tv = await openTv();
      await tv.tap('Start the game');
      await tv.tap('Go to Fast Money');
      const [first] = (version === 'kids' ? config.kids : config).fastMoneySeconds;
      await tv.see(`${first} seconds for 5 questions`);
      await tv.tap('Start the clock');
      seconds[version] = Math.round((saved().fast.endsAt - Date.now()) / 1000);
      expect(seconds[version]).toBe(first);
      await t.closeAll();
    }
    const { fastSeconds } = await import('../games/feud/game.js');
    for (const player of [0, 1]) expect(fastSeconds(player, 'kids')).toBeGreaterThan(fastSeconds(player, 'standard'));
    // A game from before there was a kids' version goes on like it was.
    expect(fastSeconds(0, undefined)).toBe(config.fastMoneySeconds[0]);
  });
});

// "They can form their own teams. And that's why I want to have one buzzer per team."
it('kids start with one phone per team, and each version remembers its own', async () => {
  const onePhone = (tv) => tv.box.querySelector('.one-phone [aria-pressed="true"]').textContent.includes('One phone per team');
  let tv = await openTv();
  expect(onePhone(tv)).toBe(false);
  await tv.tap('Kids');
  expect(onePhone(tv)).toBe(true);
  await tv.tap('Everyone’s own phone');
  await tv.tap('Regular');
  expect(onePhone(tv)).toBe(false);
  await tv.tap('One phone per team');
  tv.close();
  tv = await openTv();
  expect(onePhone(tv)).toBe(true);
  await tv.tap('Kids');
  expect(onePhone(tv)).toBe(false);
});

describe('two teams of kids, with one phone each, and a kid who hosts', () => {
  it('a whole game', async () => {
    switchTo('kids');
    const tv = await openTv({ phones: true });
    vi.useFakeTimers({ toFake: t.CLOCK, shouldAdvanceTime: true });
    await tv.type('[aria-label="Team 1 name"]', 'Dragons');
    await tv.type('[aria-label="Team 2 name"]', 'Ninjas');
    await tv.type('.feud-option select', '200');
    const dragons = await t.teamPhone(0);
    const ninjas = await t.teamPhone(1);
    const bothIn = () => t.until('both phones to be in', () => tv.text().split('Their phone is in').length === 3);
    await bothIn();
    const { default: Remote } = await import('../games/feud/Remote.jsx');
    const host = await t.hostPhone(Remote);
    await tv.tap('Start the game');
    only(questions(), KIDS);

    // A button on the host's phone, once it has been there for a moment.
    const press = async (button) => {
      await t.until(`"${button}" on the host’s phone`, () => [...host.box.querySelectorAll('button')].some((b) => b.textContent.includes(button)));
      await t.pass(520);
      await host.tap(button);
    };
    const tapBuzzer = async (p, label) => {
      const buzzer = await t.until(label, () => [p.box.querySelector('.buzzer')].find((b) => b?.textContent === label));
      buzzer.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    };
    // The Ninjas are first in every face-off, and know everything.
    for (let round = 1; saved().phase === 'round'; round++) {
      await tv.see(`ROUND ${round}`);
      const { question, answers } = saved().q;
      for (const p of [dragons, ninjas]) await tapBuzzer(p, "Tap when you're up front");
      await press('Reveal question');
      await tv.see(question);
      await tapBuzzer(ninjas, 'BUZZ!');
      await dragons.see('Too slow');
      for (const { text: a } of answers) {
        await host.tap(a);
        await tv.see(a);
        if (saved().stage === 'faceoff') await press('Ninjas plays');
      }
      await t.until('the points', () => saved().stage === 'done');
      await press('Next');
      await t.until('what comes next', () => saved().stage !== 'done' || saved().phase !== 'round');
    }
    expect(saved().teams[1].score).toBeGreaterThanOrEqual(200);

    // Fast Money, with the kids' time. Nobody has typed in any names, so they're player 1 and player 2.
    await dragons.see('no buzzing');
    const five = text(saved().fast.questions);
    only(five, KIDS);
    for (const player of [0, 1]) {
      await press(`Start the clock (${config.kids.fastMoneySeconds[player]} seconds)`);
      await ninjas.see('the first thing you think of');
      for (const q of five) {
        await host.see(q);
        await press('NEXT');
      }
      const boxes = await t.until('five boxes', () => host.box.querySelectorAll('.remote-check input').length === 5 && host.box.querySelectorAll('.remote-check input'));
      for (let i = 0; i < 5; i++) {
        boxes[i].id = `said${i}`;
        // The last answers of the survey first, so it takes both players.
        await host.type(`#said${i}`, saved().fast.questions[i].answers.at(player ? 0 : -1).text);
      }
      await press('Reveal the answers');
      for (let i = 0; i < 5 && saved().fast.step !== 'done'; i++) {
        await press('Show the answer');
        await press('Survey says');
        await t.until('its points', () => saved().fast.answers[player][i].points != null);
      }
      if (!player) await press('turn ▶');
    }
    await press('Final scores');
    await tv.see('WE HAVE A WINNER!');
    await t.until('the end of the game', () => saved().phase === 'over');

    // Another game: the same teams, with the same phones.
    await tv.tap('New game');
    await bothIn();
    await ninjas.see("whole team's buzzer");
    await tv.tap('Start the game');
    await ninjas.see('Ninjas ·');
    only(questions(), KIDS);
  });
});

describe('with the Google Sheet', () => {
  const HEAD = ['Question', 'Round', 'Set', 'Answer 1', 'Points 1', 'Answer 2', 'Points 2'];
  const row = (question, round, set) => [question, round, set, 'Yes', '60', 'No', '30'];
  const sheet = (...rows) => (globalThis.fetch = window.fetch = async () => new Response(toCsv([HEAD, ...rows]), { status: 200 }));
  const all = (version) => ({ rounds: text(feud.questions[version].rounds), fastMoney: text(feud.questions[version].fastMoney) });

  it('the Set column says which version a question is for', async () => {
    sheet(row('R1', '', ''), row('K1', '', 'Kids'), row('R2', '', 'Regular'), ...[1, 2, 3, 4, 5].flatMap((n) => [row(`RF${n}`, 'Fast Money', ''), row(`KF${n}`, 'fast money', 'kids')]), row('K2', '', 'Niños'));
    await load();
    expect(feud.source.kind).toBe('sheet');
    expect(all('standard')).toEqual({ rounds: ['R1', 'R2'], fastMoney: ['RF1', 'RF2', 'RF3', 'RF4', 'RF5'] });
    expect(all('kids')).toEqual({ rounds: ['K1', 'K2'], fastMoney: ['KF1', 'KF2', 'KF3', 'KF4', 'KF5'] });
  });

  it('with none for kids in there, the kids have the built-in ones', async () => {
    sheet(row('R1', '', ''), ...[1, 2, 3, 4, 5].map((n) => row(`RF${n}`, 'Fast Money', '')));
    await load();
    expect(all('standard').rounds).toEqual(['R1']);
    expect(all('kids')).toEqual({ rounds: text(kids.rounds), fastMoney: text(kids.fastMoney) });
  });

  // The setup screen said that the built-in ones for kids were in the sheet, so that's where somebody would look for them.
  it('the setup screen says where each version’s questions are from', async () => {
    sheet(row('R1', '', ''), ...[1, 2, 3, 4, 5].map((n) => row(`RF${n}`, 'Fast Money', '')));
    const tv = await openTv();
    await tv.see('1 rounds and 5 Fast Money questions from your Google Sheet');
    await tv.tap('Kids');
    await tv.see(`${kids.rounds.length} built-in rounds and ${kids.fastMoney.length} Fast Money questions`);
    expect(tv.text()).not.toContain('Google Sheet');
  });
});

// The bug from the roadmap (2026-12-25): once every question had been played, the last game's came right back.
describe('the questions of the last game don’t come right back', () => {
  for (const version of ['standard', 'kids']) {
    it(version, async () => {
      await load();
      const { rounds, fastMoney } = feud.questions[version];
      // Everything has been played. These were the last, in this order.
      feud.markUsed([...rounds, ...fastMoney].map((q) => q.id));
      const half = (list) => list.slice(Math.ceil(list.length / 2)).map((q) => q.id);
      for (let n = 0; n < 20; n++) {
        const game = [...feud.pickQuestions(rounds, 5), ...feud.pickQuestions(fastMoney, 5)].map((q) => q.id);
        expect(new Set(game).size).toBe(10);
        expect(game.filter((id) => [...half(rounds), ...half(fastMoney)].includes(id))).toEqual([]);
        feud.markUsed(game);
        const again = feud.pickQuestions(rounds, 5).map((q) => q.id);
        expect(again.filter((id) => game.includes(id)), 'the next game').toEqual([]);
        localStorage.removeItem('feud-used');
        feud.markUsed([...rounds, ...fastMoney].map((q) => q.id));
      }
    });
  }
  it('and new ones come first', async () => {
    await load();
    const { rounds } = feud.questions.kids;
    feud.markUsed(rounds.slice(3).map((q) => q.id));
    expect(feud.pickQuestions(rounds, 3).map((q) => q.id).sort()).toEqual(rounds.slice(0, 3).map((q) => q.id).sort());
  });
});

describe('alone on a phone', () => {
  const solo = () => JSON.parse(localStorage.getItem('feud-solo-v1'));
  it('has the kids’ questions too, with more time and a best score of their own', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'], shouldAdvanceTime: true });
    localStorage.setItem('feud-solo-best-1', '900');
    await load();
    const { default: Solo } = await import('../games/feud/Solo.jsx');
    const p = t.show(<Solo />);
    await p.tap('Kids');
    await p.tap(/^1$/);
    await p.tap('Play');
    await t.until('a game', solo);
    await p.see('90 seconds, one answer each');
    await p.tap('Got it');
    only(text([...solo().qs, ...solo().fast]), KIDS);
    const { question, answers } = solo().qs[0];
    await p.see(question);
    await p.type('.solo-form input', answers[0].text);
    await p.tap('Guess');
    await p.see(`✓ ${answers[0].text}!`);
    await p.tap('out of ideas');
    await p.tap('On to Fast Money');
    await p.tap('Start the clock');
    expect(Math.round((solo().endsAt - Date.now()) / 1000)).toBe(90);
    for (const q of solo().fast) {
      await p.see(q.question);
      await p.type('.solo-form input', q.answers[1].text);
      await p.tap('Next');
    }
    const points = answers[0].points + solo().fast.reduce((n, q) => n + q.answers[1].points, 0);
    await p.tap('See your score');
    await t.until('the best score', () => localStorage.getItem('feud-solo-best-kids-1') === String(points));
    expect(localStorage.getItem('feud-solo-best-1')).toBe('900');
  });
});
