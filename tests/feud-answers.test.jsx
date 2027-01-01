// Family Feud's Fast Money: from what the players say to their points.
// 2026-12-24, after a game night: somebody had to type every answer while the clock ran, and it went too fast. Now the host
// types them in when the clock has stopped, and nothing is revealed before that.
// 2027-01-01, after the next one: an answer and its points came up together. On the show it's "you said…" first and then
// "survey says…", and with 200 points it's over.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FeudApp from '../games/feud/FeudApp.jsx';
import FeudRemote from '../games/feud/Remote.jsx';
import { loadFeud } from '../games/feud/content.js';
import questions from '../games/feud/questions.json';
import kids from '../games/feud/kids.json';
import { fastTotal, fastWon, reduce, startGame } from '../games/feud/game.js';
import { revealAt, surveyMatch } from '../games/feud/fast.js';
import { CLOCK, allSpanish, closeAll, hostPhone, key, nobodyHeard, pass, phone, phonesOn, show, until } from './play.jsx';

// The pretend browser has no canvas for the confetti.
vi.mock('../shared/components/Celebration.jsx', () => ({ default: () => null }));

const saved = () => JSON.parse(localStorage.getItem('feud-save-v1'));

// ---- the rules
const question = (n) => ({ id: n, question: `Question ${n}`, answers: [40, 30, 20, 10].map((points, i) => ({ text: `Answer ${i + 1}`, points })) });
const newGame = () =>
  startGame({ names: ['Reds', 'Blues'], members: [['Mom', 'Sam', 'Ana'], ['Dad']], target: 300, fastMoney: true, rounds: [question(1), question(2)], fast: Array.from({ length: 5 }, (_, i) => question(`f${i}`)) });
const run = (g, ...actions) => actions.reduce((s, a) => reduce(s, typeof a === 'string' ? { type: a } : a), g);
const type = (i, text) => ({ type: 'fastType', i, text });
const say = (i) => ({ type: 'fastShow', i });
const score = (i, points) => ({ type: 'fastScore', i, points });
const texts = (g) => g.fast.answers[g.fast.player].map((a) => a.text);
const five = Array(5).fill('fastAnswer');
// A whole turn: five answers, and as many of them revealed as there are points.
const turn = (g, ...points) =>
  run(g, 'fastStart', ...points.map((_, i) => type(i, 'x')), type(4, 'x'), ...five, 'fastReveal', ...points.flatMap((p, i) => [say(i), score(i, p)]));

describe('Fast Money rules', () => {
  it('nothing is revealed before the answers have been checked', () => {
    let g = run(newGame(), 'toFast', 'fastStart', ...five);
    expect(g.fast.step).toBe('check');
    expect(run(g, say(0), score(0, 40))).toBe(g);
    g = run(g, type(0, 'Answer 1 '), type(3, 'Answer 4'), 'fastReveal');
    expect([g.fast.step, ...texts(g)]).toEqual(['reveal', 'Answer 1', '', '', 'Answer 4', '']);
    expect(run(g, type(0, 'too late'))).toBe(g);
  });

  it('time running out keeps what was half typed', () => {
    const g = run(newGame(), 'toFast', 'fastStart', type(0, 'Answer 1'), 'fastAnswer', type(1, 'Answ'), 'fastTimeUp');
    expect([g.fast.step, ...texts(g)]).toEqual(['check', 'Answer 1', 'Answ', '', '', '']);
  });

  it('pressing Next twice on the same question skips nothing', () => {
    const next = { type: 'fastAnswer', i: 0 };
    expect(run(newGame(), 'toFast', 'fastStart', next, next).fast.idx).toBe(1);
  });

  it('passing, or saying what player 1 said, starts that question over', () => {
    let g = run(newGame(), 'toFast', 'fastStart', type(0, 'umm'), 'fastPass');
    expect([g.fast.idx, texts(g)[0]]).toEqual([1, '']);
    g = run(g, ...five.slice(1));
    expect(g.fast.idx).toBe(0);
    g = run(g, type(0, 'bear'), 'fastDuplicate');
    expect([g.fast.idx, texts(g)[0]]).toEqual([0, '']);
  });

  it('the next two in line play, unless the host picks somebody else', () => {
    const start = run(newGame(), 'startFaceoff', { type: 'play', team: 0 }, 'toFast');
    expect(start.fast.players, 'Mom faced off').toEqual(['Sam', 'Ana']);
    expect(run(newGame(), 'toFast').fast.players, 'nobody has faced off yet').toEqual(['Mom', 'Sam']);
    const pick = (player, name) => ({ type: 'fastPlayer', player, name });
    expect(run(start, pick(0, 'Ana')).fast.players, 'they swap').toEqual(['Ana', 'Sam']);
    const second = run(turn(start, 10, 10, 10, 10, 10), 'fastNextPlayer');
    expect(run(second, pick(1, 'Mom')).fast.players).toEqual(['Sam', 'Mom']);
    expect(run(second, pick(1, 'Sam')), 'Sam has already played').toBe(second);
  });

  it('one answer at a time: first what they said, and then its points', () => {
    const g = run(newGame(), 'toFast', 'fastStart', type(0, 'Answer 1'), type(2, 'Answer 3'), ...five, 'fastReveal');
    const at = (s) => revealAt(s.fast.answers[0]);
    expect(at(g)).toBe(0);
    expect(run(g, score(0, 40)), 'points for an answer nobody has seen').toBe(g);
    const up = run(g, say(0));
    expect(up.fast.answers[0][0]).toMatchObject({ text: 'Answer 1', shown: true, points: null });
    expect([at(up), fastTotal(up.fast)]).toEqual([0, 0]);
    for (const [why, action] of [['again', say(0)], ['the next answer', say(2)], ['points for another one', score(1, 0)]])
      expect(run(up, action), `${why}, while this one waits for its points`).toBe(up);
    const one = run(up, score(0, 40));
    expect([at(one), fastTotal(one.fast)]).toEqual([1, 40]);
    expect(run(one, score(0, 30)), 'points twice').toBe(one);
    // Nothing was said to the second question, so there's nothing to show first.
    const two = run(one, score(1, 0));
    expect([at(two), fastTotal(two.fast)]).toEqual([2, 40]);
    expect(run(two, score(1, 30)), 'points twice, for nothing').toBe(two);
    expect(run(two, 'fastNextPlayer'), 'player 2, with three answers still to come').toBe(two);
  });

  it('200 points: it’s won on the spot, and the other answers stay covered', () => {
    const start = run(newGame(), 'toFast');
    const second = run(turn(start, 40, 40, 40, 40, 0), 'fastNextPlayer');
    let g = turn(second, 30, 9);
    expect([g.fast.step, fastTotal(g.fast)], 'one point short').toEqual(['reveal', 199]);
    g = turn(second, 30, 10);
    expect([g.fast.step, fastTotal(g.fast), fastWon(g.fast)]).toEqual(['done', 200, true]);
    expect(g.fast.answers[1].map((a) => a.shown)).toEqual([true, true, false, false, false]);
    expect(run(g, say(2), score(2, 40), type(2, 'y'))).toBe(g);
  });

  it('200 points for player 1 alone: player 2 doesn’t have to play anymore', () => {
    const start = run(newGame(), 'toFast');
    expect(turn(start, 40, 40, 40, 40, 39).fast.step, 'not yet').toBe('reveal');
    const g = turn(start, 40, 40, 40, 40, 40);
    expect([g.fast.step, g.fast.player, fastWon(g.fast)]).toEqual(['done', 0, true]);
    expect(run(g, 'fastNextPlayer')).toBe(g);
  });

  it('not enough: it’s over with player 2’s last points', () => {
    const second = run(turn(run(newGame(), 'toFast'), 30, 0, 0, 0, 0), 'fastNextPlayer');
    expect(turn(second, 30, 30, 30, 30).fast.step).toBe('reveal');
    const g = turn(second, 30, 30, 30, 30, 0);
    expect([g.fast.step, fastTotal(g.fast), fastWon(g.fast)]).toEqual(['done', 150, false]);
  });
});

it('every built-in answer finds its own place on the survey, in English and in Spanish', () => {
  for (const q of [questions, kids].flatMap((f) => [...f.rounds, ...f.fastMoney]))
    q.answers.forEach((a, i) => {
      for (const said of [a.text, a.es, ` ${a.text.toLowerCase()}!`]) expect(surveyMatch(said, q.answers), `${q.question} “${said}”`).toBe(i);
    });
  expect(surveyMatch('', questions.fastMoney[0].answers)).toBe(-1);
});

// ---- the TV and the phones
beforeEach(async () => {
  await phonesOn();
  // Time passes as usual, but it can also be put forward: see pass().
  vi.useFakeTimers({ toFake: CLOCK, shouldAdvanceTime: true });
});
afterEach(async () => {
  await closeAll();
  vi.useRealTimers();
});

const fast = () => saved().fast;
const answer = (i) => fast().answers[fast().player][i];
const top = (i) => fast().questions[i].answers[0];
// One of the big buttons, once it has been up for a moment.
const press = async (screen, button) => {
  await until(`a button "${button}"`, () => [...screen.box.querySelectorAll('button')].some((b) => b.textContent.includes(button)));
  await pass(520);
  await screen.tap(button);
};
const step = (is) => until(`Fast Money to be at "${is}"`, () => fast().step === is);
// The board on the TV, as [what they said, their points] for each of a player's answers.
const board = (tv, player = fast().player) => [...tv.box.querySelectorAll('.fm-row:not(.fm-names)')].map((r) => [...r.children[player].children].map((s) => s.textContent));
const total = (tv) => Number(tv.box.querySelector('.fm-total span').textContent);
// When these words first come up on the TV, by the clock of the check: { words: ms }.
function firstTime(tv, ...words) {
  const at = {};
  const look = () => words.forEach((w) => (at[w] ??= tv.text().includes(w) ? Date.now() : undefined));
  new MutationObserver(look).observe(tv.box, { subtree: true, childList: true, characterData: true });
  return at;
}

// Fast Money for Team 1, with these questions if it matters. Mom goes first, the other one waits. Dad is on the other team.
async function fastMoney({ other = 'Sam', es = false, pick } = {}) {
  await loadFeud();
  let tv = show(<FeudApp />);
  const phones = {};
  for (const [n, team] of [['Mom', 0], [other, 0], ['Dad', 1]]) {
    phones[n] = await phone(n, { es: es && n === other });
    const row = await until(n, () => [...tv.box.querySelectorAll('.phone-row')].find((r) => r.textContent.includes(n)));
    row.querySelectorAll('.team-put .btn:not(.lang-toggle)')[team].click();
  }
  await tv.tap('Start the game');
  await tv.tap('Go to Fast Money');
  await tv.see('Start the clock');
  if (pick) {
    const g = saved();
    g.fast.questions = pick;
    tv.close();
    localStorage.setItem('feud-save-v1', JSON.stringify(g));
    tv = show(<FeudApp />);
  }
  const host = await hostPhone(FeudRemote);
  await host.see('Start the clock');
  return { tv, host, phones };
}
// A player's turn: the clock runs, and the host types in what was said when it has stopped.
async function play(host, said) {
  await press(host, 'Start the clock');
  for (let i = 0; i < 5; i++) {
    await host.see(fast().questions[i].question);
    await press(host, 'NEXT');
  }
  await fillIn(host, said);
}
async function fillIn(host, said) {
  const boxes = await until('five boxes', () => host.box.querySelectorAll('.remote-check input').length === 5 && [...host.box.querySelectorAll('.remote-check input')]);
  for (let i = 0; i < 5; i++) {
    boxes[i].id = `box${i}`;
    await host.type(`#box${i}`, said[i]);
  }
}
// One answer, in its two steps, to its points.
async function reveal(host, i) {
  await press(host, 'Show the answer');
  await until('the answer', () => answer(i).shown);
  await press(host, 'Survey says');
  await until('its points', () => answer(i).points != null);
}

describe('Fast Money on the TV and the host’s phone', () => {
  it('nobody types while the clock runs: the host fills in the answers before the TV shows any', async () => {
    const { tv, host, phones } = await fastMoney();
    await phones.Mom.see('go to the front');
    await phones.Sam.see('leave the room');
    const said = fast().questions.map((q) => q.answers[1].text);
    await play(host, said);
    await phones.Mom.see('Watch the TV');
    await host.see('What did Mom say?');
    await tv.see('Checking what Mom said');
    await press(host, 'Reveal the answers');
    await tv.see('TOTAL');
    said.forEach((s) => expect(tv.text(), 'shown before the host said so').not.toContain(s));
    nobodyHeard(said[0], 'Fast Money');
  });

  it('each answer comes up by itself first, and its points are a second step', async () => {
    const { tv, host, phones } = await fastMoney();
    const { questions: qs } = fast();
    // The second one isn't on the survey, and to the third nothing was said.
    const said = [qs[0].answers[1].text, 'Zzz', '', qs[3].answers[0].es, qs[4].answers[2].text];
    const points = [qs[0].answers[1].points, 0, 0, qs[3].answers[0].points, qs[4].answers[2].points];
    await play(host, said);
    await press(host, 'Reveal the answers');
    const rows = Array.from({ length: 5 }, () => ['', '']);
    let sum = 0;
    for (let i = 0; i < 5; i++) {
      await tv.see(qs[i].question);
      await tv.see('Mom said…');
      expect([board(tv), total(tv)]).toEqual([rows, sum]);
      if (said[i]) {
        await press(host, 'Show the answer');
        rows[i] = [said[i], ''];
        await tv.see('Survey says…');
        expect([board(tv), total(tv)], `answer ${i + 1}, without its points`).toEqual([rows, sum]);
      }
      await press(host, `Survey says… ${points[i]}`);
      rows[i] = [said[i] || '—', String(points[i])];
      sum += points[i];
      await until('the points', () => answer(i).points === points[i]);
      await until(`a total of ${sum}`, () => total(tv) === sum);
      expect(board(tv)).toEqual(rows);
    }
    await press(host, 'Sam’s turn');
    await phones.Sam.see('go to the front');
    await tv.see('Mom’s answers are hidden');
    expect(tv.text()).not.toContain(said[0]);
  });

  it('a second tap that was meant for the button before does nothing', async () => {
    const { host } = await fastMoney();
    await press(host, 'Start the clock');
    await host.tap('NEXT');
    await pass(60);
    expect(fast().idx).toBe(0);
    await press(host, 'NEXT');
    await until('question 2', () => fast().idx === 1);
    await host.tap('NEXT');
    await pass(60);
    expect(fast().idx).toBe(1);
    for (let i = 1; i < 5; i++) {
      await host.see(fast().questions[i].question);
      await press(host, 'NEXT');
    }
    await fillIn(host, Array(5).fill('Zzz'));
    await press(host, 'Reveal the answers');
    await press(host, 'Show the answer');
    await host.tap('Survey says'); // it's where "Show the answer" was
    await pass(60);
    expect(answer(0)).toMatchObject({ shown: true, points: null });
    await press(host, 'Survey says');
    await host.tap('Show the answer');
    await pass(60);
    expect([answer(0).points, answer(1).shown]).toEqual([0, false]);
  });

  it('when the game has the wrong match, the host taps the right one first', async () => {
    const { tv, host } = await fastMoney();
    await play(host, ['Zzz', '', '', '', '']);
    await press(host, 'Reveal the answers');
    await press(host, 'Show the answer');
    await host.see('Survey says… 0');
    const { text, points } = fast().questions[0].answers[2];
    await host.tap(text);
    await pass(60);
    expect([board(tv)[0], total(tv)], 'choosing it doesn’t show anything yet').toEqual([['Zzz', ''], 0]);
    await press(host, `Survey says… ${points}`);
    await until('the points', () => total(tv) === points);
  });

  // The five questions with the most points for their best answer: 70, 62, 62, 54…
  const big = [...questions.fastMoney].sort((a, b) => b.answers[0].points - a.answers[0].points).slice(0, 5);

  it('200 points: the reveal stops, and after a moment the TV says they’ve won', async () => {
    const { tv, host, phones } = await fastMoney({ pick: big });
    await play(host, [top(0).text, top(1).text, 'Zzz', 'Zzz', 'Zzz']);
    await press(host, 'Reveal the answers');
    for (let i = 0; i < 5; i++) await reveal(host, i);
    const first = top(0).points + top(1).points;
    await until(`${first} points`, () => total(tv) === first);
    await press(host, 'Sam’s turn');
    await play(host, ['Zzz', top(1).text, top(2).text, top(3).text, top(4).text]);
    await press(host, 'Reveal the answers');
    for (let i = 0; i < 2; i++) await reveal(host, i);
    expect(first + top(1).points, 'the next one wins it').toBeLessThan(200);
    await press(host, 'Show the answer');
    await tv.see('Survey says…');
    const before = saved();
    const sum = first + top(1).points + top(2).points;
    const at = firstTime(tv, `TOTAL ${sum}`, 'Team 1 WIN FAST MONEY!');
    await press(host, 'Survey says');
    await step('done');
    await host.see(`They won with ${sum} points`);
    await host.tap('Final scores'); // a second tap on the last points
    await pass(60);
    expect(saved().phase).toBe('fast');
    await pass(1600);
    await tv.see('Team 1 WIN FAST MONEY!');
    expect(at['Team 1 WIN FAST MONEY!'] - at[`TOTAL ${sum}`], 'the points get a moment first').toBeGreaterThanOrEqual(1000);
    expect(board(tv).slice(3), 'what wasn’t shown stays covered').toEqual([['', ''], ['', '']]);
    expect(tv.text()).not.toContain(top(4).text);
    nobodyHeard(top(4).text, 'Fast Money');

    // One step back takes back the points, and with them the win.
    await host.tap('Undo');
    await until('the answer without its points', () => JSON.stringify(saved()) === JSON.stringify(before));
    expect(tv.text()).not.toContain('WIN FAST MONEY');
    await press(host, 'Survey says');
    await pass(1600);
    await tv.see('Team 1 WIN FAST MONEY!');
    await phones.Mom.see('no buzzing');
    // On to the final scores. They're 0 to 0, but that's not a tie: one of the teams has won Fast Money.
    await press(host, 'Final scores');
    await tv.see(`Fast Money: ${sum} points 🏆`);
    await tv.see('WE HAVE A WINNER!');
    await phones.Mom.see('YOU WON!');
    await phones.Dad.see('2nd place');
  });

  it('player 1 has 200 points alone: the phone in the other room calls its player back', async () => {
    const { tv, host, phones } = await fastMoney({ pick: big, other: 'Tata', es: true });
    await phones.Tata.see('sal del cuarto');
    await play(host, big.map((q) => q.answers[0].text));
    await press(host, 'Reveal the answers');
    for (let i = 0; i < 3; i++) await reveal(host, i);
    await phones.Tata.see('sal del cuarto');
    await reveal(host, 3);
    await step('done');
    await phones.Tata.see('¡VUELVE!');
    allSpanish(phones.Tata, ['Team 1']);
    await pass(1600);
    await tv.see('Team 1 WIN FAST MONEY!');
    await host.see('Final scores');
    expect(host.text()).not.toContain('Tata’s turn');
  });

  it('not enough points: after the last ones the TV says how many they were short', async () => {
    const { tv, host, phones } = await fastMoney();
    for (const player of ['Mom', 'Sam']) {
      if (player === 'Sam') await press(host, 'Sam’s turn');
      await play(host, ['', '', '', '', '']);
      await press(host, 'Reveal the answers');
      for (let i = 0; i < 5; i++) {
        await press(host, 'Survey says… 0');
        await until('the points', () => answer(i).points === 0);
      }
    }
    await pass(1600);
    await tv.see('So close! 200 points short');
    await host.see('200 points short.');
    await press(host, 'Final scores');
    await tv.see("IT'S A TIE!");
    await phones.Dad.see('YOU WON!');
  });

  it('Enter goes on to the next box, and only the last one sends the answers in', async () => {
    const enter = (box) => {
      box.focus();
      const e = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
      box.dispatchEvent(e);
      return !e.defaultPrevented; // then the browser sends the form
    };
    const goesDown = (boxes) => {
      for (let i = 0; i < 4; i++) {
        expect(enter(boxes[i]), `Enter in box ${i + 1}`).toBe(false);
        expect(document.activeElement).toBe(boxes[i + 1]);
      }
      expect(enter(boxes[4]), 'Enter in the last box').toBe(true);
    };
    const { tv, host } = await fastMoney();
    await play(host, ['a', 'b', 'c', 'd', 'e']);
    goesDown([...host.box.querySelectorAll('.remote-check input')]);
    await tv.tap('Type them here instead');
    goesDown([...tv.box.querySelectorAll('.fm-check input')]);
  });
});

describe('Fast Money without a host’s phone', () => {
  const start = async () => {
    await loadFeud();
    const tv = show(<FeudApp />);
    await tv.tap('Start the game');
    await tv.tap('Go to Fast Money');
    await key(' ');
    await step('answering');
    return tv;
  };
  const send = (tv) => tv.box.querySelector('form').requestSubmit();

  it('the TV asks for the answers, and Enter as time runs out doesn’t skip that', async () => {
    const tv = await start();
    await tv.type('.fm-input', 'Someth');
    await pass(20000);
    await tv.see('What did Player 1 say?');
    send(tv);
    await pass(30);
    expect(fast().step).toBe('check');
    expect(tv.box.querySelector('.fm-check input').value, 'half typed').toBe('Someth');
    await pass(520);
    send(tv);
    await tv.see('TOTAL');
  });

  it('the same two steps: with the space bar, the button, or a click on an answer', async () => {
    const tv = await start();
    for (let i = 0; i < 5; i++) {
      await until(`question ${i + 1}`, () => fast().idx === i);
      await tv.type('.fm-input', i === 2 ? 'Zzz' : top(i).text);
      await pass(520);
      send(tv);
    }
    await tv.see('What did Player 1 say?');
    await pass(520);
    send(tv);
    await tv.see('Player 1 said…');
    const rows = Array.from({ length: 5 }, () => ['', '']);
    const now = async (i, ...row) => {
      rows[i] = row;
      await until(`answer ${i + 1} to be ${row}`, () => JSON.stringify(board(tv)) === JSON.stringify(rows));
    };
    const points = (i) => String(top(i).points);
    // The space bar. Held down, it doesn't rush through them all.
    await key(' ');
    await now(0, top(0).text, '');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', repeat: true, bubbles: true }));
    await pass(30);
    await now(0, top(0).text, '');
    await key(' ');
    await now(0, top(0).text, points(0));
    // The button. A double click is only one step.
    await press(tv, 'Player 1 said…');
    await tv.tap('Survey says…');
    await now(1, top(1).text, '');
    await press(tv, 'Survey says…');
    await now(1, top(1).text, points(1));
    // The answer itself, also out of order.
    const cell = (i) => tv.box.querySelectorAll('.fm-row:not(.fm-names)')[i].children[0];
    await pass(520);
    cell(4).click();
    await now(4, top(4).text, '');
    expect(cell(2).disabled, 'another one, while this one waits for its points').toBe(true);
    await pass(520);
    cell(4).click();
    await now(4, top(4).text, points(4));
    // The survey is only on the TV when they ask for it.
    await key(' ');
    await now(2, 'Zzz', '');
    expect(tv.box.querySelector('.fm-picker')).toBe(null);
    await tv.tap('Pick it from the survey myself');
    await tv.tap(fast().questions[2].answers[1].text);
    await now(2, 'Zzz', String(fast().questions[2].answers[1].points));
  });
});
