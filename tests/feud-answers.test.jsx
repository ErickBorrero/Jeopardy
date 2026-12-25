// Family Feud: getting Fast Money's answers down (2026-12-24, after a game night).
// Somebody had to type every answer while the clock ran, and it went too fast. Now a microphone can write them down,
// and nothing is revealed until the host has looked them over on their phone.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import FeudApp from '../games/feud/FeudApp.jsx';
import FeudRemote from '../games/feud/Remote.jsx';
import { loadFeud } from '../games/feud/content.js';
import questions from '../games/feud/questions.json';
import { reduce, startGame } from '../games/feud/game.js';
import { answerIn, surveyMatch } from '../games/feud/heard.js';
import { peerIdFor } from '../shared/phones/peer.js';
import { FakePeer } from './fake-peer.js';
import { closeAll, hostPhone, key, nobodyHeard, phone, phonesOn, show, until, wait } from './play.jsx';

const saved = () => JSON.parse(localStorage.getItem('feud-save-v1'));

// ---- the rules
const question = (n) => ({ id: n, question: `Question ${n}`, answers: [40, 30, 20, 10].map((points, i) => ({ text: `Answer ${i + 1}`, points })) });
const newGame = () =>
  startGame({ names: ['Reds', 'Blues'], members: [['Mom', 'Sam', 'Ana'], ['Dad']], target: 300, fastMoney: true, rounds: [question(1), question(2)], fast: Array.from({ length: 5 }, (_, i) => question(`f${i}`)) });
const run = (g, ...actions) => actions.reduce((s, a) => reduce(s, typeof a === 'string' ? { type: a } : a), g);
const type = (i, text) => ({ type: 'fastType', i, text });
const hear = (i, text, more) => ({ type: 'fastHeard', player: 0, i, tries: 0, text, ...more });
const texts = (g) => g.fast.answers[g.fast.player].map((a) => a.text);
const five = Array(5).fill('fastAnswer');
const scores = Array.from({ length: 5 }, (_, i) => ({ type: 'fastScore', i, points: 10 }));

describe('Fast Money rules', () => {
  it('nothing is revealed before the answers have been checked', () => {
    let g = run(newGame(), 'toFast', 'fastStart', ...five);
    expect(g.fast.step).toBe('check');
    expect(run(g, { type: 'fastShow', i: 0 }, { type: 'fastScore', i: 0, points: 40 })).toBe(g);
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

  it('what was typed beats what was heard, and late words land on their own question', () => {
    let g = run(newGame(), 'toFast', 'fastStart', hear(0, 'pear'), hear(0, 'bear'), 'fastAnswer', type(1, 'Cat'), hear(1, 'hat'), hear(0, 'a bear'));
    expect(texts(g).slice(0, 2)).toEqual(['a bear', 'Cat']);
    // The space bar that started the clock isn't an answer.
    g = run(g, 'fastAnswer', type(2, ' '), hear(2, 'dog'), 'fastTimeUp', hear(2, 'dogs'), type(3, 'Fish'), type(3, ''), hear(3, 'swish'));
    expect(texts(g), 'still coming in while the host checks, but not over what they typed').toEqual(['a bear', 'Cat', 'dogs', '', '']);
    expect(run(g, hear(4, 'cow', { player: 1 })), 'the other player’s').toBe(g);
  });

  it('passing, or saying what player 1 said, starts that question over', () => {
    let g = run(newGame(), 'toFast', 'fastStart', hear(0, 'umm no idea'), 'fastPass');
    expect([g.fast.idx, texts(g)[0]]).toEqual([1, '']);
    expect(run(g, hear(0, 'umm no idea')), 'words from before the pass').toBe(g);
    g = run(g, ...five.slice(1));
    expect(g.fast.idx).toBe(0);
    g = run(g, hear(0, 'bear', { tries: 1 }), 'fastDuplicate');
    expect([g.fast.idx, texts(g)[0]]).toEqual([0, '']);
    expect(texts(run(g, hear(0, 'wolf', { tries: 2 })))[0]).toBe('wolf');
  });

  it('the next two in line play, unless the host picks somebody else', () => {
    const start = run(newGame(), 'startFaceoff', { type: 'play', team: 0 }, 'toFast');
    expect(start.fast.players, 'Mom faced off').toEqual(['Sam', 'Ana']);
    expect(run(newGame(), 'toFast').fast.players, 'nobody has faced off yet').toEqual(['Mom', 'Sam']);
    const pick = (player, name) => ({ type: 'fastPlayer', player, name });
    expect(run(start, pick(0, 'Ana')).fast.players, 'they swap').toEqual(['Ana', 'Sam']);
    const second = run(start, 'fastStart', ...five, 'fastReveal', ...scores, 'fastNextPlayer');
    expect(run(second, pick(1, 'Mom')).fast.players).toEqual(['Sam', 'Mom']);
    expect(run(second, pick(1, 'Sam')), 'Sam has already played').toBe(second);
  });
});

describe('Fast Money: what the microphone heard', () => {
  it('leaves out the host reading the question', () => {
    const pie = 'Name a fruit you put in a pie';
    for (const [said, answer] of [
      ['name a fruit you put in a pie apple', 'apple'],
      ['name a fruit you put in the pipe uh apple', 'apple'], // misheard
      ['put in a pie cherry', 'cherry'], // Next was pressed late
      ['name a fruit you put in a pie name a fruit you put in a pie blueberry', 'blueberry'],
      ['name a fruit you put', ''], // still reading
      ['strawberry', 'strawberry'],
      ['I would say a peach', 'peach'],
    ])
      expect(answerIn(said, pie), said).toBe(answer);
    // Answers that share words with the question.
    expect(answerIn("name something you can't live without can't live without my phone", "Name something you can't live without")).toContain('phone');
    expect(answerIn('wake up in the morning', 'Name something you hate to do in the morning')).toBe('wake up in the morning');
    expect(answerIn('di una fruta que pones en un pastel pues manzana', 'Di una fruta que pones en un pastel')).toBe('manzana');
  });

  it('every built-in answer comes through, and finds its place on the survey', () => {
    for (const q of [...questions.rounds, ...questions.fastMoney])
      q.answers.forEach((a, i) => {
        const heard = answerIn(`${q.question} ${a.text}`.toLowerCase().replace(/[^\p{L}\d' ]/gu, ' '), q.question);
        expect(surveyMatch(heard, q.answers), `${q.question} ${a.text} → “${heard}”`).toBe(i);
      });
  });
});

// ---- the TV and the phones
beforeEach(phonesOn);
afterEach(() => {
  delete window.SpeechRecognition;
  delete navigator.mediaDevices;
  Recognizer.all = [];
  return closeAll();
});

// Chrome's speech recognition: a check says what it hears.
class Recognizer {
  static all = [];
  get processLocally() {
    return false;
  }
  start(track) {
    Object.assign(this, { track, state: 'on' });
    Recognizer.all.push(this);
  }
  // Told to stop, it still has a last few words to write down.
  stop() {
    this.state = 'stopping';
  }
  abort() {
    this.state = 'off';
  }
  async say(...parts) {
    this.onresult({ results: parts.map((transcript) => [{ transcript }]) });
    await wait(20);
  }
  static async now() {
    return until('the TV to listen', () => Recognizer.all.findLast((r) => r.state === 'on'));
  }
}
// A phone that allows its microphone. Returns its sound.
function microphone() {
  const track = { live: true, stop: () => (track.live = false), addEventListener: () => {} };
  const sound = { getTracks: () => [track], getAudioTracks: () => [track] };
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => sound } });
  return track;
}

// Fast Money for Team 1: Mom goes first, Sam waits. Dad is on the other team.
async function fastMoney() {
  await loadFeud();
  const tv = show(<FeudApp />);
  const phones = {};
  for (const [n, team] of [['Mom', 0], ['Sam', 0], ['Dad', 1]]) {
    phones[n] = await phone(n);
    const row = await until(n, () => [...tv.box.querySelectorAll('.phone-row')].find((r) => r.textContent.includes(n)));
    row.querySelectorAll('.team-put .btn:not(.lang-toggle)')[team].click();
  }
  const host = await hostPhone(FeudRemote);
  await tv.tap('Start the game');
  await tv.tap('Go to Fast Money');
  await host.see('Start the clock');
  return { tv, host, phones, fast: saved().fast.questions };
}
const boxes = (p) => [...p.box.querySelectorAll('.remote-check input')];
// Next, once the question before it has been up for a moment.
async function next(host, i) {
  await wait(520);
  await host.tap('NEXT');
  await until(`question ${i + 2}, or the check`, () => saved().fast.step === 'check' || saved().fast.idx === i + 1);
  await wait(20);
}

describe('Fast Money on the TV and the host’s phone', () => {
  it('nobody types while the clock runs: the host fills in the answers before the TV shows any', async () => {
    const { tv, host, phones, fast } = await fastMoney();
    await phones.Mom.see('go to the front');
    await phones.Sam.see('leave the room');
    await wait(520);
    await host.tap('Start the clock');
    await phones.Mom.see('Say the first thing');
    for (let i = 0; i < 5; i++) {
      await host.see(fast[i].question);
      await next(host, i);
    }
    await host.see('What did Mom say?');
    await tv.see('Checking what Mom said');
    const said = fast.map((q) => q.answers[1].text);
    for (let i = 0; i < 5; i++) {
      boxes(host)[i].id = `box${i}`;
      await host.type(`#box${i}`, said[i]);
    }
    await wait(520);
    await host.tap('Reveal the answers');
    await tv.see('TOTAL');
    said.forEach((s) => expect(tv.text(), 'shown before the host said so').not.toContain(s));
    // The likely match has the gold border.
    await until('the matches', () => host.box.querySelectorAll('.remote-answer.match').length === 5);
    for (let i = 0; i < 5; i++) {
      await host.tap('Show on TV');
      await tv.see(said[i]);
      host.box.querySelector('.remote-answer.match').click();
      await until('the points', () => saved().fast.answers[0][i].points === fast[i].answers[1].points);
      await wait(20);
    }
    nobodyHeard(said[0], 'Fast Money');
    await host.tap('Sam’s turn');
    await phones.Sam.see('go to the front');
    await tv.see('Mom’s answers are hidden');
    expect(tv.text()).not.toContain(said[0]);
  });

  it('a second tap that was meant for the button before does nothing', async () => {
    const { host } = await fastMoney();
    await wait(520);
    await host.tap('Start the clock');
    await host.tap('NEXT');
    await wait(60);
    expect(saved().fast.idx).toBe(0);
    await next(host, 0);
    await host.tap('NEXT');
    await wait(60);
    expect(saved().fast.idx).toBe(1);
  });

  it('without a host’s phone the TV asks, and Enter as time runs out doesn’t skip that', async () => {
    await loadFeud();
    const tv = show(<FeudApp />);
    await tv.tap('Start the game');
    await tv.tap('Go to Fast Money');
    await key(' ');
    await tv.type('.fm-input', 'Someth');
    const enter = () => tv.box.querySelector('form').requestSubmit();
    // The last second.
    const real = Date.now;
    Date.now = () => real() + 60000;
    try {
      await tv.see('What did Player 1 say?');
      enter();
      await wait(30);
      expect(saved().fast.step).toBe('check');
      expect(tv.box.querySelector('.fm-check input').value, 'half typed').toBe('Someth');
      await wait(520);
      enter();
      await tv.see('TOTAL');
    } finally {
      Date.now = real;
    }
  });
});

describe('Fast Money by voice', () => {
  it('writes down what the host’s phone hears, each answer with its own question', async () => {
    window.SpeechRecognition = Recognizer;
    const track = microphone();
    const { tv, host, fast } = await fastMoney();
    await host.tap('Listen with this phone');
    await tv.see('Listening through the host’s phone');
    const test = await Recognizer.now();
    expect(test.track, 'the phone’s sound').toBe(track);
    await test.say('testing one two');
    await host.see('I heard: “testing one two”');

    await wait(520);
    await host.tap('Start the clock');
    const ears = [];
    const said = fast.map((q) => q.answers[0].text.toLowerCase());
    for (let i = 0; i < 5; i++) {
      const ear = await until(`a listener for question ${i + 1}`, () => Recognizer.all.findLast((r) => r.state === 'on' && r !== test && !ears.includes(r)));
      ears.push(ear);
      // The first two get their words right away, the others only after Next was pressed.
      if (i < 2) await ear.say(i ? `${fast[i].question} ` : '', said[i]);
      if (i < 2) await host.see(`“${said[i]}”`);
      await next(host, i);
      expect(ear.state).toBe('stopping');
    }
    await host.see('What did Mom say?');
    expect(boxes(host).map((b) => b.value)).toEqual([said[0], said[1], '', '', '']);
    await ears[3].say(fast[3].question, said[3]);
    await ears[2].say(fast[2].question, said[2]);
    await until('the late words', () => boxes(host)[2].value === said[2] && boxes(host)[3].value === said[3]);
    // What the host types stays, whatever still comes in.
    boxes(host)[4].id = 'last';
    await host.type('#last', 'Fixed');
    await ears[4].say('something else');
    await wait(30);
    expect(boxes(host).map((b) => b.value)).toEqual([...said.slice(0, 4), 'Fixed']);
    await wait(520);
    await host.tap('Reveal the answers');
    await until('the matches', () => host.box.querySelectorAll('.remote-answer.match').length === 5);
    expect(saved().fast.answers[0].map((a) => a.text)).toEqual([...said.slice(0, 4), 'Fixed']);
  });

  it('the microphone goes off when it isn’t needed any more', async () => {
    window.SpeechRecognition = Recognizer;
    const track = microphone();
    const { tv, host } = await fastMoney();
    await host.tap('Listen with this phone');
    await tv.see('Listening through the host’s phone');
    await host.tap('Undo'); // back to the round
    await until('the microphone to go off', () => !track.live);
    await host.see('Reveal question');
  });

  it('a phone that isn’t the host’s can’t be the microphone', async () => {
    window.SpeechRecognition = Recognizer;
    const { tv } = await fastMoney();
    const stranger = new FakePeer();
    let hungUp = false;
    stranger.call(peerIdFor('TEST'), { getAudioTracks: () => [{}] }).on('close', () => (hungUp = true));
    await until('the TV to hang up', () => hungUp);
    expect(tv.text()).not.toContain('Listening through');
  });

  it('says so when the browser on the TV can’t listen', async () => {
    const { tv, host } = await fastMoney();
    await host.see('open the game in Chrome');
    await tv.see('open the game in Chrome');
    expect(host.text()).not.toContain('Listen with this phone');
  });
});
