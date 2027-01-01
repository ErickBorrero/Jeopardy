// Family Feud with one phone per team (2027-01-01). Erick: "each team could just play off of one phone apiece… we could just have like a team
// buzzer". The buzzers worked like that already, but the TV took the phone's owner for the whole team: "Mom vs Dad" in every round, and "Mom, your
// turn!" for every answer. And nobody could see that one phone per team was enough.
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import FeudApp from '../games/feud/FeudApp.jsx';
import FeudRemote from '../games/feud/Remote.jsx';
import { loadFeud } from '../games/feud/content.js';
import { reduce } from '../games/feud/game.js';
import { openBuzzingNow, stopHost, syncGame, useBuzzHost } from '../shared/phones/host.js';
import { allSpanish, closeAll, hostPhone, key, phone, phonesOn, show, teamPhone, until, wait } from './play.jsx';

vi.mock('../shared/components/Celebration.jsx', () => ({ default: () => null }));

const SAVE = 'feud-save-v1';
const saved = () => JSON.parse(localStorage.getItem(SAVE));
const run = (g, ...actions) => actions.reduce((s, a) => reduce(s, typeof a === 'string' ? { type: a } : a), g);

beforeEach(async () => {
  await loadFeud();
  await phonesOn();
});
afterEach(closeAll);

const button = (p, label) => until(`${label} on the phone’s button`, () => p.box.querySelector('.buzzer')?.textContent === label);
const tapBuzzer = (p) => p.box.querySelector('.buzzer').dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
const pick = async (p, team) => (await until('the teams', () => p.box.querySelectorAll('.join-pteams button, .phone-teams button')[team])).click();
const count = (tv, words) => tv.text().split(words).length - 1;
const bothIn = (tv) => until('both phones to be in', () => count(tv, 'Their phone is in') === 2);
// The TV with one phone per team. players: { name: team }, when they're typed in.
async function setup(players = {}) {
  const tv = show(<FeudApp />);
  await tv.tap('One phone per team');
  const boxes = () => tv.box.querySelectorAll('.team-add input');
  for (const [name, team] of Object.entries(players)) {
    boxes()[team].id = `add${team}`;
    await tv.type(`#add${team}`, name);
    boxes()[team].closest('.team-add').querySelector('button').click();
    await tv.see(`🙂 ${name}`);
  }
  return tv;
}
// The TV, refreshed, with the game at another point.
function at(tv, g) {
  tv.close();
  localStorage.setItem(SAVE, JSON.stringify(g));
  return show(<FeudApp />);
}

describe('the setting', () => {
  it('everybody can see that one phone per team is enough, and which team still needs one', async () => {
    let tv = show(<FeudApp />);
    await tv.see('Everybody scans in with their own phone');
    await tv.tap('One phone per team');
    await tv.see('Only one phone per team scans in');
    expect(count(tv, 'Their phone hasn’t scanned in yet')).toBe(2);
    await tv.tap('Phones: one per team');
    const pieces = () => [...tv.box.querySelectorAll('.join-piece')].map((i) => i.getAttribute('src').match(/(\w+)\.webp/)[1]);
    await tv.see('ONE PHONE PER TEAM');
    await tv.see('Scan with just one phone for each team.');
    expect(pieces()).toEqual(['plain', 'plain']);

    const a = await teamPhone(null);
    await tv.see('A phone is picking its team');
    // Everybody scans in, as they're used to.
    const crowd = [await teamPhone(null), await teamPhone(null)];
    await tv.see('3 phones scanned in, but one for each team is enough.');
    crowd.forEach((p) => p.sleep());
    await tv.see('A phone is picking its team');
    await pick(a, 1);
    await a.see("You're in!");
    await a.see("whole team's buzzer");
    expect(a.text()).not.toContain('Another phone');
    await tv.see('Team 1 still needs a phone.');
    expect(pieces()).toEqual(['plain', 'red']);
    expect(a.box.querySelector('.join-ppiece').getAttribute('src'), 'the same piece as on the TV').toContain('/red-front');

    const b = await teamPhone(null);
    expect([...b.box.querySelectorAll('.join-pteams button')].map((x) => x.textContent)).toEqual(['Team 1', 'Team 2✓ has a phone']);
    await b.see('Only one phone per team scans in');
    await pick(b, 0);
    await tv.see('Both teams are in. No more phones needed!');
    expect(pieces()).toEqual(['sky', 'red']);
    const extra = await teamPhone(null);
    await extra.see("this one isn't needed");
    await tv.tap('Done');
    await bothIn(tv);

    // It's remembered for the next time.
    tv.close();
    tv = show(<FeudApp />);
    await until('the setting to be on', () => tv.box.querySelector('.one-phone [aria-pressed="true"]')?.textContent.includes('One phone per team'));
  });

  it('a team that gets another name keeps its phone, and so does one whose phone goes to sleep', async () => {
    const tv = await setup();
    const a = await teamPhone(0);
    await teamPhone(1);
    await bothIn(tv);
    for (const name of ['T', 'Th', 'The Kids']) await tv.type('[aria-label="Team 1 name"]', name);
    await a.see('The Kids');
    expect(JSON.parse(sessionStorage.getItem('phone-for-team')), 'what its tab remembers').toEqual({ i: 0, name: 'The Kids' });
    await bothIn(tv);
    a.sleep();
    await until('their phone to be gone', () => count(tv, 'Their phone is in') === 1);
    const again = await teamPhone(null, { again: a });
    await again.see("You're in!");
    await again.see('The Kids');
    await bothIn(tv);
  });

  it('switching between the two: nobody has to scan again, and nobody is on a team by accident', async () => {
    const tv = show(<FeudApp />);
    const mom = await phone('Mom');
    const typing = await phone('Sa', { late: true }); // hasn't tapped "Join the game" yet
    await tv.see('Mom');
    await tv.tap('One phone per team');
    await mom.see('Which team is this phone for?');
    expect(tv.text()).not.toContain('Mom');
    await pick(mom, 1);
    await mom.see("You're in!");
    await pick(typing, 0);
    await bothIn(tv);

    await tv.tap('Everyone’s own phone');
    await mom.see("You're in, Mom!");
    await until('the name box', () => typing.box.querySelector('.name-input'));
    await until('only Mom in the list', () => [...tv.box.querySelectorAll('.phone-player')].map((x) => x.textContent).join() === 'Mom');
  });

  it('a phone that came in under its owner’s name still has to pick a team, also when they’re typed in as a player', async () => {
    const tv = show(<FeudApp />);
    const dad = await phone('Dad');
    await tv.see('Dad');
    tv.close();
    const again = await setup({ Dad: 0, Leo: 1 });
    await dad.see('Which team is this phone for?');
    await again.tap('Start the game');
    await until('the game', saved);
    await wait(60);
    await dad.see('Which team is this phone for?');
    await pick(dad, 1);
    await dad.see("Leo, you're up!");
    await dad.see('Team 2 ·');
    expect(dad.text()).not.toContain('Dad');
  });

  it('phones from a game where everybody had their own are nobody’s team phone in the next one', async () => {
    // The setting is on already, but this game was started without it.
    localStorage.setItem('feud-settings-v1', '{"onePhone":true}');
    const first = show(<FeudApp />);
    await first.tap('Everyone’s own phone');
    const mom = await phone('Mom');
    (await until('Mom', () => first.box.querySelector('.phone-row .team-put .btn:not(.lang-toggle)'))).click();
    await first.tap('Start the game');
    await mom.see('Team 1');
    first.close();
    localStorage.setItem('feud-settings-v1', '{"onePhone":true}');
    const tv = show(<FeudApp />);
    await mom.see("Tap when you're up front");
    await tv.tap('New game');
    await mom.see('Which team is this phone for?');
    expect(count(tv, 'Their phone hasn’t scanned in yet')).toBe(2);
  });
});

describe('a game', () => {
  it('without names: the same two phones buzz every round, and nobody hears about their owners', async () => {
    const tv = await setup();
    const one = await teamPhone(0, { owner: 'Dad' });
    const two = await teamPhone(1, { owner: 'Mom' });
    const host = await hostPhone(FeudRemote);
    const owners = () => [tv, one, two, host].map((s) => s.text()).join().match(/\b(Mom|Dad)\b/);
    await tv.tap('Start the game');
    for (const round of [1, 2]) {
      await tv.see(`ROUND ${round}`);
      await until('who’s up, twice', () => count(tv, 'Who’s up?') === 2);
      await host.see('Each team sends somebody up front with its phone');
      for (const p of [one, two]) {
        await p.see('Somebody from your team takes this phone to the front');
        tapBuzzer(p);
        await button(p, 'READY ✓');
      }
      await until('two ticks', () => count(tv, 'Ready to buzz') === 2);
      await key(' ');
      await button(one, 'BUZZ!');
      await button(two, 'BUZZ!');
      tapBuzzer(one);
      await tv.see('Team 1, your answer?');
      await tv.see('Team 1 buzzed in first');
      await button(one, "YOU'RE IN!");
      await one.see('Say your answer out loud!');
      await button(two, 'Too slow');
      await key('x');
      await tv.see('Team 2, your answer?');
      await button(two, 'YOUR TURN!');
      await one.see('Team 2 is answering');
      await key('2');
      await tv.see('Team 2 won the face-off!');
      await key('ArrowRight');
      await two.see('One at a time');
      await one.see('Team 2 is answering');
      expect(owners()).toBe(null);
      for (const k of ['x', 'x', 'x']) await key(k);
      await button(one, 'STEAL!');
      await two.see('Team 1 can steal');
      await key('1');
      await tv.see('Team 1 steal');
      expect(owners()).toBe(null);
      await key('Enter');
    }
    expect(saved().teams.map((t) => t.members)).toEqual([undefined, undefined]);
  });

  it('with names: the TV and the team’s phone call everybody up in order', async () => {
    const tv = await setup({ Sam: 0, Ana: 0, Dad: 0, Leo: 1, Nury: 1 });
    const one = await teamPhone(0);
    const two = await teamPhone(1);
    await bothIn(tv);
    await tv.tap('Start the game');
    const faces = (names) => until(names, () => [...tv.box.querySelectorAll('.feud-face-name')].map((x) => x.textContent).join(' vs ') === names);
    await faces('Sam vs Leo');
    await one.see("Sam, you're up! Take this phone to the front");
    await two.see("Leo, you're up!");
    tapBuzzer(two);
    await until('one tick', () => count(tv, 'Ready to buzz') === 1);
    await key(' ');
    await button(two, 'BUZZ!');
    tapBuzzer(two);
    await tv.see('Leo, your answer?');
    await two.see('Leo, say your answer out loud!');
    await key('x');
    await one.see('Sam, say your answer out loud!');
    await two.see('Sam is answering');
    await key('x');
    // Nobody is on the board: the next two in line.
    await tv.see('Nury, your answer?');
    await two.see('Nury, say your answer out loud!');
    await key('x');
    await key('1');
    await key('ArrowLeft');
    await tv.see('Dad, your turn!');
    await one.see('Dad, say your answer out loud! Next:\u00a0Sam'.replace('\u00a0', ' '));
    await two.see('Dad is answering');
    await key('x');
    await one.see('Sam, say your answer out loud!');
    for (const k of ['x', 'x', 'x']) await key(k);
    await key('Enter');
    await faces('Ana vs Nury');
    await one.see("Ana, you're up!");
  });

  it('Fast Money: the team’s phone sends the second player out, and calls them back', async () => {
    let tv = await setup({ Sam: 0, Ana: 0, Leo: 1 });
    const one = await teamPhone(0);
    const two = await teamPhone(1);
    await bothIn(tv);
    await tv.tap('Start the game');
    await tv.tap('Go to Fast Money');
    await one.see('Sam goes first. Ana, leave the room until we call you. No listening!');
    await two.see('no buzzing');
    await key(' ');
    await one.see('Sam, say the first thing you think of!');
    const points = (...list) => list.flatMap((p, i) => [{ type: 'fastShow', i }, { type: 'fastScore', i, points: p }]);
    const said = run(saved(), ...[0, 1, 2, 3, 4].map((i) => ({ type: 'fastType', i, text: 'x' })), ...Array(5).fill('fastAnswer'), 'fastReveal');
    tv = at(tv, run(said, ...points(10, 10, 10, 10, 10), 'fastNextPlayer'));
    await one.see('Ana, come back in and go to the front!');
    tv = at(tv, run(saved(), 'fastStart'));
    await one.see('Ana, say the first thing you think of!');
    // Or Sam has enough points alone.
    tv = at(tv, run(said, ...points(40, 40, 40, 40, 40)));
    await button(one, 'COME BACK!');
    await one.see('Ana can come back: your team already won Fast Money!');
    await two.see('no buzzing');
  });

  it('the next game has the same teams, players and phones', async () => {
    const tv = await setup({ Sam: 0, Leo: 1 });
    await tv.type('[aria-label="Team 2 name"]', 'The Kids');
    const one = await teamPhone(0);
    const two = await teamPhone(1);
    await tv.tap('Start the game');
    await one.see('Sam, you');
    await tv.tap('New game');
    await bothIn(tv);
    await two.see("You're in!");
    await tv.see('🙂 Sam');
    await tv.tap('Start the game');
    await one.see('Sam, you');
    await two.see('The Kids ·');
  });
});

describe('the team’s phone', () => {
  it('goes back to its team by itself, and another one can take its place', async () => {
    const tv = await setup();
    const one = await teamPhone(0);
    const two = await teamPhone(1);
    await bothIn(tv);
    await tv.tap('Start the game');
    await one.see("Tap when you're up front");
    one.sleep();
    await tv.see('This team’s phone isn’t in');
    const back = await teamPhone(null, { again: one });
    await back.see("Tap when you're up front");
    tapBuzzer(back);
    await button(back, 'READY ✓');

    // "Change team" means it: it asks, and doesn't go back to the old one when something happens in the game.
    await back.tap('Change team');
    await back.see('Which team is this phone for?');
    await key(' ');
    await button(two, 'BUZZ!');
    await wait(60);
    await back.see('Which team is this phone for?');
    back.close();

    const spare = await teamPhone(0);
    await button(spare, 'BUZZ!');
    tapBuzzer(spare);
    await tv.see('Team 1 buzzed in first');
  });

  it('both phones are back after the TV’s page was refreshed', async () => {
    const tv = await setup();
    const one = await teamPhone(0);
    const two = await teamPhone(1);
    await bothIn(tv);
    await tv.tap('Start the game');
    await one.see("Tap when you're up front");
    tv.close();
    stopHost();
    await one.see('Connecting');
    await phonesOn();
    const again = show(<FeudApp />);
    await until('both phones', () => count(again, 'Up front? Tap the team’s phone') === 2);
    await two.see('Team 2 ·');
    await one.see('Team 1 ·');
  });

  it('two phones on one team: both say so, and both buzz', async () => {
    const tv = await setup();
    const one = await teamPhone(0);
    const too = await teamPhone(0);
    await one.see("Another phone is Team 1's buzzer too");
    await too.see("Another phone is Team 1's buzzer too");
    await tv.tap('Start the game');
    await one.see("Tap when you're up front");
    await key(' ');
    await button(too, 'BUZZ!');
    tapBuzzer(too);
    await tv.see('Team 1 buzzed in first');
  });

  it('in Spanish, everything on it is, with and without names', async () => {
    let tv = await setup({ Sam: 0, Ana: 0, Leo: 1, Nury: 1 });
    const own = ['Team 1', 'Team 2', 'Sam', 'Ana', 'Leo', 'Nury'];
    const one = await teamPhone(0, { es: true });
    const two = await teamPhone(null, { es: true });
    await two.see('✓ ya tiene teléfono');
    allSpanish(two, own);
    await pick(two, 1);
    await two.see('¡Ya están!');
    allSpanish(one, own);
    allSpanish(two, own);
    const extra = await teamPhone(null, { es: true });
    await extra.see('este no hace falta');
    allSpanish(extra, own);
    await pick(extra, 1);
    await two.see('Otro teléfono también es el botón de Team 2');
    allSpanish(two, own);
    extra.close();
    await bothIn(tv);
    await tv.tap('Start the game');
    await one.see('¡Te toca, Sam!');

    const named = saved();
    const nameless = { ...named, facers: [null, null], teams: named.teams.map(({ name, score }) => ({ name, score })) };
    const answers = [...[0, 1, 2, 3, 4].map((i) => ({ type: 'fastType', i, text: 'x' })), ...Array(5).fill('fastAnswer'), 'fastReveal'];
    const all = (p) => [0, 1, 2, 3, 4].flatMap((i) => [{ type: 'fastShow', i }, { type: 'fastScore', i, points: p }]);
    const buzzed = { type: 'buzzed', team: 0, name: null };
    for (const [names, g] of [[true, named], [false, nameless]]) {
      const words = (withNames, without) => (names ? withNames : without);
      const steps = [
        [[], words('Pasa al frente con este teléfono', 'Alguien de tu equipo pasa al frente'), words('¡Te toca, Leo!', 'Alguien de tu equipo')],
        [['startFaceoff'], '¡YA!', '¡YA!'],
        [['startFaceoff', buzzed], words('Sam, ¡di tu respuesta', '¡Di tu respuesta'), 'Muy tarde'],
        [['startFaceoff', buzzed, 'strike'], words('Leo está respondiendo', 'Team 2 está respondiendo'), words('Leo, ¡di', '¡Di tu respuesta')],
        [['startFaceoff', buzzed, { type: 'reveal', i: 0 }], 'Team 1 ganó el cara a cara', 'Team 1 ganó el cara a cara'],
        [[{ type: 'play', team: 0 }], words('Sigue', 'Uno por uno'), 'está respondiendo'],
        [[{ type: 'play', team: 0 }, 'strike', 'strike', 'strike'], 'Team 2 puede robar', '¡A ROBAR!'],
        [[{ type: 'play', team: 0 }, 'strike', 'strike', 'strike', 'strike'], 'Mira la tele', 'Mira la tele'],
        [['toFast'], words('empieza Sam. Ana, sal del cuarto', 'empieza Jugador 1. Jugador 2, sal del cuarto'), 'aquí no se toca el botón'],
        [['toFast', 'fastStart'], '¿Estás respondiendo tú?', 'Pregunta 1 de 5'],
        [['toFast', 'fastStart', ...answers], 'Mira la tele', 'aquí no se toca el botón'],
        [['toFast', 'fastStart', ...answers, ...all(10), 'fastNextPlayer'], words('Ana, ¡vuelve', 'Jugador 2, ¡vuelve'), 'aquí no se toca'],
        [['toFast', 'fastStart', ...answers, ...all(40)], '¡VUELVE!', 'aquí no se toca'],
        [['toFast', 'fastStart', ...answers, ...all(40), 'endGame'], '¡GANASTE!', 'Fin del juego'],
      ];
      for (const [actions, first, second] of steps) {
        tv = at(tv, run(g, ...actions));
        await one.see(first);
        await two.see(second);
        allSpanish(one, own);
        allSpanish(two, own);
        // The player in the other room may have taken this phone along.
        if (first.startsWith('¿Estás')) expect(one.text()).not.toContain(saved().fast.questions[0].es ?? saved().fast.questions[0].question);
      }
    }
  });
});

// The phones don't know it's Family Feud: Jeopardy's teams can have one phone each too.
it('in another game with more teams: a list of them, and the buzzer is the team’s', async () => {
  const Buzz = () => <p>{JSON.stringify(useBuzzHost().buzz)}</p>;
  const tv = show(<Buzz />);
  const teams = (...names) => names.map((name) => ({ name, score: 0 }));
  const stayOn = vi.fn(async () => ({ release: async () => {} }));
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: stayOn } });
  onTestFinished(() => delete navigator.wakeLock);
  syncGame('setup', teams('Ants', 'Bees', 'Cats', 'Dogs', 'Emus'), 'jeopardy', { onePhone: true });
  const dogs = await teamPhone(3, { owner: 'Mom' });
  await dogs.see('Dogs');
  // The team has no other buzzer, so its screen can't go dark.
  expect(stayOn).toHaveBeenCalledWith('screen');
  const bees = await teamPhone(1);
  // A team is taken off the list: everybody else keeps theirs.
  syncGame('setup', teams('Bees', 'Cats', 'Dogs', 'Emus'), 'jeopardy', { onePhone: true });
  await wait(60);
  syncGame('board', teams('Bees', 'Cats', 'Dogs', 'Emus'), 'jeopardy', { onePhone: true });
  await bees.see('Bees ·');
  await dogs.see('Dogs ·');
  openBuzzingNow();
  await button(dogs, 'BUZZ!');
  tapBuzzer(dogs);
  await button(dogs, "YOU'RE IN!");
  await bees.see('Dogs buzzed in');
  await tv.see('"winner":2,"winnerName":null');
});
