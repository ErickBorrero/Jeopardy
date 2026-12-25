// Family Feud: whose turn it is (2026-12-24, after a game night).
// Who faced off was worked out from the phones connected at that second, so a phone going to sleep put somebody
// else up, and the player at the front couldn't buzz. Tapping as the question appeared also locked the phone.
// And nobody kept track of who had to answer next while a team was playing.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import FeudApp from '../games/feud/FeudApp.jsx';
import { loadFeud } from '../games/feud/content.js';
import { faceoffNow, lineup, reduce, startGame } from '../games/feud/game.js';
import { closeAll, key, phone, phonesOn, show, until, wait } from './play.jsx';

const saved = () => JSON.parse(localStorage.getItem('feud-save-v1'));

// ---- the rules
const question = (n) => ({ id: n, question: `Question ${n}`, answers: [40, 30, 20, 10].map((points, i) => ({ text: `Answer ${i + 1}`, points })) });
const game = (members = [['Mom', 'Sam', 'Ana'], ['Dad', 'Leo']]) =>
  startGame({ names: ['Reds', 'Blues'], members, target: 1000, fastMoney: true, rounds: Array.from({ length: 9 }, (_, i) => question(i)), fast: Array.from({ length: 5 }, (_, i) => question(`f${i}`)) });
const run = (g, ...actions) => actions.reduce((s, a) => reduce(s, typeof a === 'string' ? { type: a } : a), g);
const buzzed = (team, name) => ({ type: 'buzzed', team, name });
const reveal = (i) => ({ type: 'reveal', i });
const plays = (team) => ({ type: 'play', team });
const LOSE = ['strike', 'strike', 'strike', 'strike'];
const answers = (g) => faceoffNow(g);

describe('Family Feud rules: the face-off', () => {
  it('goes down each team’s line, one player per round', () => {
    let g = game();
    const seen = [];
    for (let i = 0; i < 7; i++) {
      seen.push(g.facers.join(' vs '));
      g = run(g, 'startFaceoff', plays(0), ...LOSE, 'next');
    }
    expect(seen).toEqual(['Mom vs Dad', 'Sam vs Leo', 'Ana vs Dad', 'Mom vs Leo', 'Sam vs Dad', 'Ana vs Leo', 'Mom vs Dad']);
  });

  it('goes on from whoever really faced off, and a different question keeps them up front', () => {
    let g = run(game(), { type: 'facer', team: 0, name: 'Ana' });
    expect(g.facers).toEqual(['Ana', 'Dad']);
    g = run(g, 'swapQuestion');
    expect(g.facers).toEqual(['Ana', 'Dad']);
    g = run(g, 'startFaceoff', 'swapQuestion');
    expect([g.stage, ...g.facers]).toEqual(['faceoff', 'Ana', 'Dad']);
    expect(run(g, plays(0), ...LOSE, 'next').facers).toEqual(['Mom', 'Leo']);
  });

  it('knows who answers: the first to buzz, the other one, then the next in line', () => {
    let g = run(game(), 'startFaceoff');
    expect(answers(g)).toBe(null);
    g = run(g, buzzed(1, 'Dad'));
    expect(answers(g)).toEqual({ team: 1, name: 'Dad' });
    g = run(g, 'strike');
    expect(answers(g)).toEqual({ team: 0, name: 'Mom' });
    g = run(g, 'strike');
    expect(answers(g)).toEqual({ team: 1, name: 'Leo' });
    g = run(g, reveal(2));
    expect(answers(g)).toEqual({ team: 0, name: 'Sam' });
    expect(answers(run(g, reveal(1)))).toEqual({ won: 0 });
    expect(answers(run(g, 'strike'))).toEqual({ won: 1 });
    expect(answers(run(g, reveal(3)))).toEqual({ won: 1 });
  });

  it('the top answer wins on the spot, and a buzz that didn’t count is forgotten', () => {
    const g = run(game(), 'startFaceoff', buzzed(0, 'Mom'), reveal(0));
    expect(answers(g)).toEqual({ won: 0 });
    const again = run(game(), 'startFaceoff', buzzed(0, 'Mom'), 'strike', 'reopen', buzzed(1, 'Dad'));
    expect(answers(again)).toEqual({ team: 1, name: 'Dad' });
    expect(run(again, buzzed(0, 'Mom')), 'too late').toBe(again);
  });
});

describe('Family Feud rules: whose turn it is while a team plays', () => {
  it('starts after the face-off player and goes round the team, on answers and on strikes', () => {
    let g = run(game(), 'startFaceoff', buzzed(0, 'Mom'), reveal(1), 'strike', plays(0));
    const turns = [g.turn];
    for (const a of [reveal(0), 'strike', reveal(2), 'strike']) turns.push((g = run(g, a)).turn);
    expect(turns).toEqual(['Sam', 'Ana', 'Mom', 'Sam', 'Ana']);
    expect(run(g, 'strike').turn, 'the steal is the whole team’s').toBe(null);
  });

  it('passing gives the turn to the other team’s next player', () => {
    expect(run(game(), 'startFaceoff', buzzed(0, 'Mom'), reveal(0), plays(1)).turn).toBe('Leo');
    // The wrong button first: the right team still starts with its own next player.
    expect(run(game(), 'startFaceoff', buzzed(0, 'Mom'), reveal(0), plays(1), plays(0)).turn).toBe('Sam');
  });

  it('skips a player for one turn, and whoever sits out until they’re back', () => {
    let g = run(game(), 'startFaceoff', buzzed(0, 'Mom'), reveal(0), plays(0));
    expect(run(g, 'skip').turn).toBe('Ana');
    expect(run(g, { type: 'skip', name: 'Mom' }), 'pressed a moment too late').toBe(g);
    g = run(g, { type: 'sit', team: 0, name: 'Sam', out: true });
    expect([g.turn, lineup(g.teams[0])]).toEqual(['Ana', ['Mom', 'Ana']]);
    g = run(g, reveal(1), reveal(2));
    expect(g.turn).toBe('Ana');
    g = run(g, { type: 'sit', team: 0, name: 'Sam', out: false }, 'strike');
    expect(g.turn).toBe('Mom');
    expect(run(g, 'strike').turn).toBe('Sam');
  });

  it('somebody who joins later gets a place at the end of the line, or fills an empty one', () => {
    let g = run(game([['Mom'], []]), { type: 'join', team: 1, name: 'Dad' });
    expect(g.facers).toEqual(['Mom', 'Dad']);
    g = run(g, { type: 'join', team: 0, name: 'Sam' }, { type: 'join', team: 0, name: 'sam' });
    expect(g.teams[0].members).toEqual(['Mom', 'Sam']);
    // Changing teams takes them out of the old line.
    g = run(g, { type: 'join', team: 1, name: 'Sam' });
    expect(g.teams.map((t) => t.members)).toEqual([['Mom'], ['Dad', 'Sam']]);
  });

  it('a team without names still plays', () => {
    let g = run(game([[], []]), 'startFaceoff', buzzed(0, null), reveal(0));
    expect(answers(g)).toEqual({ won: 0 });
    g = run(g, plays(0), 'strike', reveal(1));
    expect([g.turn, g.stage]).toEqual([null, 'play']);
    expect(run(g, 'skip')).toBe(g);
  });
});

// ---- the TV and the phones
beforeEach(phonesOn);
afterEach(closeAll);

// Mom, Sam and Ana against Dad and Leo. lola: she plays in Ana's place, with her phone in Spanish.
async function play({ lola = false } = {}) {
  const teams = { Mom: 0, Sam: 0, [lola ? 'Lola' : 'Ana']: 0, Dad: 1, Leo: 1 };
  await loadFeud();
  const tv = show(<FeudApp />);
  const phones = {};
  for (const n of Object.keys(teams)) phones[n] = await phone(n, { es: n === 'Lola' });
  await tv.see('Leo');
  for (const [n, t] of Object.entries(teams)) {
    const row = await until(n, () => [...tv.box.querySelectorAll('.phone-row')].find((r) => r.textContent.includes(n)));
    row.querySelectorAll('.team-put .btn:not(.lang-toggle)')[t].click();
    await wait(10);
  }
  await tv.tap('Start the game');
  await until('the game', saved);
  return { tv, phones };
}
// The big button itself, not the line under it ("Wait for BUZZ!").
const button = (p, label) => until(`${label} on the phone’s button`, () => p.box.querySelector('.buzzer')?.textContent === label);
const tapBuzzer = (p) => p.box.querySelector('.buzzer').dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
const upFront = (tv, names) => until(names, () => [...tv.box.querySelectorAll('.feud-face-name')].map((x) => x.textContent).join(' vs ') === names);

describe('Family Feud on the TV and the phones', () => {
  it('a phone going to sleep doesn’t change who’s up, and that player’s buzz counts', async () => {
    const { tv, phones } = await play();
    await upFront(tv, 'Mom vs Dad');
    // On to round 2: Sam against Leo.
    await key(' ');
    await key('ArrowLeft');
    for (const k of ['x', 'x', 'x', 'x']) await key(k);
    await key('Enter');
    await upFront(tv, 'Sam vs Leo');
    phones.Mom.sleep();
    await wait(80);
    await upFront(tv, 'Sam vs Leo');
    await key(' ');
    await button(phones.Sam, 'BUZZ!');
    tapBuzzer(phones.Sam);
    await tv.see('Sam (Team 1) buzzed in');
  });

  it('tapping the moment the question appears counts', async () => {
    const { phones, tv } = await play();
    await upFront(tv, 'Mom vs Dad');
    await key(' ');
    await wait(60);
    tapBuzzer(phones.Mom);
    await tv.see('Mom (Team 1) buzzed in', 700);
  });

  it('the two players check in on their phones, and only they can buzz', async () => {
    const { phones, tv } = await play();
    await phones.Mom.see('Tap when you’re up front'.replace('’', "'"));
    await phones.Sam.see('Mom vs Dad');
    expect(tv.text()).not.toContain('Ready to buzz');
    tapBuzzer(phones.Sam);
    tapBuzzer(phones.Mom);
    await phones.Mom.see('READY');
    await until('one tick', () => tv.text().split('Ready to buzz').length === 2);
    await key(' ');
    await button(phones.Dad, 'BUZZ!');
    await phones.Leo.see('Dad is facing off');
    tapBuzzer(phones.Leo);
    await wait(60);
    expect(saved().first).toBe(null);
    tapBuzzer(phones.Dad);
    await phones.Dad.see("YOU'RE IN!");
    await phones.Mom.see('Too slow');
    await key('x');
    await phones.Mom.see('YOUR TURN!');
    await phones.Dad.see('Mom is answering');
  });

  it('a teammate can buzz for a player whose phone isn’t connected', async () => {
    const { phones, tv } = await play();
    phones.Mom.sleep();
    await tv.see('Mom’s phone isn’t connected');
    await upFront(tv, 'Mom vs Dad');
    await phones.Ana.see('anyone on your team can buzz for Mom');
    await key(' ');
    await button(phones.Ana, 'BUZZ!');
    tapBuzzer(phones.Ana);
    await tv.see('Mom, your answer?');
    await tv.see('Ana (Team 1) buzzed in');
  });

  it('swapping the question or taking a step back opens the buzzers again', async () => {
    const { phones, tv } = await play();
    await key(' ');
    await button(phones.Mom, 'BUZZ!');
    await tv.tap('Different question');
    await wait(60);
    await button(phones.Mom, 'BUZZ!');
    await key('ArrowLeft');
    await tv.see('Sam, your turn!');
    await key('u');
    await button(phones.Mom, 'BUZZ!');
    tapBuzzer(phones.Mom);
    await tv.see('Mom (Team 1) buzzed in');
  });

  it('says whose turn it is and who’s next, on the TV and on the phones', async () => {
    const { phones, tv } = await play({ lola: true });
    await key(' ');
    await button(phones.Mom, 'BUZZ!');
    tapBuzzer(phones.Mom);
    await tv.see('Mom, your answer?');
    await key('1');
    await tv.see('Team 1 won the face-off!');
    await key('ArrowLeft');
    await tv.see('Sam, your turn!');
    await tv.see('Next: Lola');
    await phones.Sam.see('YOUR TURN!');
    await phones.Lola.see('Sigues tú');
    await phones.Mom.see('Sam is answering');
    await key('x');
    await tv.see('Lola, your turn!');
    await phones.Lola.see('¡TE TOCA!');
    await key('s');
    await tv.see('Mom, your turn!');
    // Sam leaves the table: tap the name on the TV.
    await tv.tap(/^Sam/);
    await key('2');
    await tv.see('Lola, your turn!');
    for (const k of ['x', 'x']) await key(k);
    await tv.see('Team 2 can STEAL!');
    await phones.Leo.see('STEAL!');
    await phones.Lola.see('Team 2 puede robar');
  });

  it('two phones with the same name on different teams don’t fight over a place', async () => {
    const { tv, phones } = await play();
    await upFront(tv, 'Mom vs Dad');
    // Somebody else calls their phone Sam too, and picks the other team.
    const other = await phone('Sam', { late: true });
    await other.tap('Team 2');
    await other.see('Sam · Team 2');
    await wait(100);
    const at = saved().teams.map((t) => t.members);
    expect(at.flat().filter((n) => n === 'Sam')).toEqual(['Sam']);
    await wait(100);
    expect(saved().teams.map((t) => t.members), 'still going back and forth').toEqual(at);
    await key(' ');
    await button(phones.Mom, 'BUZZ!');
  });

  it('players without a phone take turns too', async () => {
    await loadFeud();
    const tv = show(<FeudApp />);
    const boxes = () => tv.box.querySelectorAll('.team-add input');
    for (const [name, team] of [['Riley', 0], ['Ezra', 0], ['Nury', 1]]) {
      await until('the boxes', () => boxes()[team]);
      boxes()[team].setAttribute('data-now', team);
      await tv.type(`.team-add input[data-now="${team}"]`, name);
      boxes()[team].closest('.team-add').querySelector('button').click();
      await tv.see(`🙂 ${name}`);
    }
    await tv.tap('Start the game');
    await upFront(tv, 'Riley vs Nury');
    await key(' ');
    await key('ArrowLeft');
    await tv.see('Ezra, your turn!');
    await key('x');
    await tv.see('Riley, your turn!');
  });
});
