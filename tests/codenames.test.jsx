// Codenames: the rules, who gets to see the secret key, the computer as spymaster, and games on the TV, with four phones
// and without any.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CodenamesApp from '../games/codenames/CodenamesApp.jsx';
import cards from '../games/codenames/cards.json';
import clueBook from '../games/codenames/solo-clues.json';
import { coopBest, loadWords, pickBoard, saveCoopWin, setPools } from '../games/codenames/content.js';
import { INF, SIZE, canGuess, makeKey, publicView, reduce, remaining, seesKey, spymasterNow, startGame } from '../games/codenames/game.js';
import { AGENTS, TURNS, soloBoard, soloClue } from '../games/codenames/solo.js';
import { lines } from './fake-peer.js';
import { closeAll, dice, freeze, key, phone, phonesOn, show, until, wait } from './play.jsx';

// The pretend browser has no canvas for confetti.
vi.mock('../shared/components/Celebration.jsx', () => ({ default: () => null }));
// The sounds the TV plays, by name.
const heard = vi.hoisted(() => []);
vi.mock('../games/codenames/sounds.js', async (original) => {
  const real = await original();
  return { ...real, playCode: (name, delay) => heard.push(name) && real.playCode(name, delay) };
});

// Red: Mom (the spymaster), Ava and Zoe. Blue: Dad (the spymaster) and Sam.
const PLAYERS = [['Mom', 0], ['Ava', 0], ['Zoe', 0], ['Dad', 1], ['Sam', 1]].map(([name, team]) => ({ name, team }));
const [MOM, AVA, ZOE, DAD, SAM] = [0, 1, 2, 3, 4];
const everyone = PLAYERS.map((_, i) => i);
// The cards always lie in the same order: Red's nine, Blue's eight, seven bystanders and the assassin.
const WORDS = 'Anchor Bank Castle Dragon Eagle Flute Glass Hammer Island Jungle Kite Lemon Moon Needle Ocean Pirate Queen Robot Shark Tiger Umbrella Violin Whale Yard Zebra'.split(' ');
const KEY = [...'rrrrrrrrrbbbbbbbbnnnnnnna'];
const [RED, BLUE, BYSTANDER, ASSASSIN] = ['r', 'b', 'n', 'a'].map((k) => KEY.indexOf(k));
// The family against the board: twelve agents, eleven bystanders and two assassins.
const FAMILY_KEY = [...'ffffffffffffnnnnnnnnnnnaa'];

const T0 = 1_000_000;
const run = (g, ...actions) => actions.reduce((s, a) => freeze(reduce(s, { now: T0, ...(typeof a === 'string' ? { type: a } : a) })), g);
const deal = (key, first = 0) => ({ type: 'deal', board: WORDS.map((word) => ({ word })), key, first });
const teams = (options) => run(startGame({ players: PLAYERS, spymasters: [MOM, DAD], ...options }), deal(KEY));
const family = (options) => run(startGame({ mode: 'coop', players: PLAYERS.slice(0, 3), ...options }), deal(FAMILY_KEY));
const clue = (number, word = '') => ({ type: 'clue', number, word });
const point = (player, index) => ({ type: 'point', player, index });
const pick = (index, player) => ({ type: 'pick', index, player });
const picks = (from, n) => Array.from({ length: n }, (_, i) => pick(from + i));
const SKIP = { type: 'endTurn', force: true }; // the host skips a turn without a clue
const turn = (g) => [g.phase, g.turn, g.guessesLeft];
const end = (g) => [g.phase, g.winner, g.why];

describe('Codenames: the board', () => {
  const count = (key) => key.reduce((n, k) => ({ ...n, [k]: (n[k] ?? 0) + 1 }), {});

  it('nine cards for the team that goes first and eight for the other, seven bystanders and one assassin, shuffled', () => {
    expect([0, 1].map((first) => count(makeKey('teams', first)))).toEqual([{ r: 9, b: 8, n: 7, a: 1 }, { r: 8, b: 9, n: 7, a: 1 }]);
    const places = new Set(Array.from({ length: 500 }, (_, i) => makeKey('teams', 0, dice(i)).indexOf('a')));
    expect(places.size, 'places where the assassin turns up').toBe(SIZE);
  });

  it('co-op: twelve agents, eleven bystanders and two assassins, or what config.json says', () => {
    const says = (coop) => count(makeKey('coop', 0, Math.random, startGame({ mode: 'coop', players: PLAYERS, cfg: { coop } }).cfg.coop));
    expect(says(undefined)).toEqual({ f: 12, n: 11, a: 2 });
    expect(says({ family: 8 })).toEqual({ f: 8, n: 15, a: 2 });
    expect(says({ family: 99, assassins: 0 }), 'a typo in there').toEqual({ f: 20, n: 4, a: 1 });
  });

  it('the team that goes first gives the first clue, and nobody can deal again halfway', () => {
    const g = startGame({ players: PLAYERS, spymasters: [MOM, DAD] });
    expect([0, 1].map((first) => spymasterNow(run(g, deal(KEY, first))))).toEqual([MOM, DAD]);
    expect(run(g, deal(KEY.slice(1))), 'a card without a key').toBe(g);
    const on = run(g, deal(KEY), clue(1));
    expect(run(on, deal(KEY))).toBe(on);
  });

  it('the host says who goes first, or leaves it to chance, until the cards are dealt', () => {
    const g = startGame({ players: PLAYERS, spymasters: [MOM, DAD] });
    const first = (team) => ({ type: 'firstTeam', team });
    expect([0, 1, null].map((team) => run(g, first(1), first(team)).first)).toEqual([0, 1, null]);
    const on = run(g, deal(KEY));
    expect(run(on, first(1))).toBe(on);
  });
});

describe('Codenames: the clue', () => {
  it('is a number from 0 to 9 or ∞, and gives one guess more than that', () => {
    const g = teams();
    const guesses = (n) => run(g, clue(n)).guessesLeft;
    expect([1, 2, 9].map(guesses)).toEqual([2, 3, 10]);
    expect([0, INF].map(guesses), 'as many as they like').toEqual([null, null]);
    for (const n of [-1, 10, 1.5, 'two', undefined]) expect(run(g, clue(n)), `a clue for ${n}`).toBe(g);
    const given = run(g, clue(2, ' Sea '));
    expect(given.clue).toEqual({ word: 'Sea', number: 2, by: MOM, team: 0 });
    expect(run(given, clue(3, 'Sky')), 'a second clue').toBe(given);
  });

  it('can’t be a word that’s on the board, until that card is turned over', () => {
    const g = teams();
    for (const word of ['Anchor', ' anchor', 'ANCHOR ']) expect(run(g, clue(2, word)), word).toBe(g);
    const later = run(g, clue(1, 'Ship'), pick(WORDS.indexOf('Anchor')), 'endTurn');
    expect(run(later, clue(2, 'Anchor')).phase).toBe('guess');
    expect(run(later, clue(2, 'Bank')).phase).toBe('clue');
  });
});

describe('Codenames: guessing', () => {
  it('your own card: go on, up to one more than the number', () => {
    const g = run(teams(), clue(2), ...picks(RED, 2));
    expect(turn(g)).toEqual(['guess', 0, 1]);
    expect(turn(run(g, pick(RED + 2)))).toEqual(['clue', 1, null]);
    for (const n of [0, INF]) expect(turn(run(teams(), clue(n), ...picks(RED, 8))), `a clue for ${n}`).toEqual(['guess', 0, null]);
  });

  it('a bystander ends the turn, and so does a card of the other team, which counts for them', () => {
    const g = run(teams(), clue(3), pick(RED));
    expect(turn(run(g, pick(BYSTANDER)))).toEqual(['clue', 1, null]);
    const theirs = run(g, pick(BLUE));
    expect(turn(theirs)).toEqual(['clue', 1, null]);
    expect(remaining(theirs)).toEqual({ r: 8, b: 7, f: 0, n: 7, a: 1 });
  });

  it('only the guessers of the team that’s up can point at a card or turn it over, and the host can for anybody', () => {
    const early = teams();
    for (const a of [point(AVA, RED), pick(RED, AVA), pick(RED)]) expect(run(early, a), 'before the clue').toBe(early);
    const g = run(early, clue(2));
    expect(everyone.filter((p) => canGuess(g, p))).toEqual([AVA, ZOE]);
    for (const p of [MOM, DAD, SAM, 9]) for (const a of [point(p, RED), pick(RED, p)]) expect(run(g, a), `${PLAYERS[p]?.name}: ${a.type}`).toBe(g);
    expect(run(g, pick(RED, AVA)).revealed).toEqual({ [RED]: { team: 0, player: AVA } });
    expect(run(g, pick(RED)).revealed, 'the host').toEqual({ [RED]: { team: 0, player: null } });
    expect(everyone.filter((p) => canGuess(run(g, 'endTurn', clue(2)), p))).toEqual([SAM]);
  });

  it('pointing: another card moves your finger, the same card takes it away, and turning one over clears them all', () => {
    const g = run(teams(), clue(2), point(AVA, 3), point(ZOE, 3));
    expect(g.points).toEqual({ [AVA]: 3, [ZOE]: 3 });
    expect(run(g, point(AVA, 5)).points).toEqual({ [AVA]: 5, [ZOE]: 3 });
    expect(run(g, point(AVA, 3)).points).toEqual({ [ZOE]: 3 });
    const up = run(g, pick(3, AVA));
    expect(up.points).toEqual({});
    for (const a of [point(ZOE, 3), pick(3, ZOE), pick(3), pick(SIZE), pick(-1)]) expect(run(up, a), 'a card that’s turned over, or isn’t there').toBe(up);
  });

  it('a team can stop whenever it likes, and only the host can skip a turn without a clue', () => {
    const g = teams();
    expect(run(g, 'endTurn')).toBe(g);
    expect(turn(run(g, SKIP))).toEqual(['clue', 1, null]);
    const stopped = run(g, clue(3), pick(RED), point(ZOE, 4), 'endTurn');
    expect([...turn(stopped), stopped.turnNo, stopped.clue, stopped.points]).toEqual(['clue', 1, null, 2, null, {}]);
  });

  it('the TV keeps a list of the clues, and of the cards every team turned over with them', () => {
    const { log } = run(teams(), clue(3, 'Sea'), pick(RED), 'endTurn', clue(1, 'Sky'), pick(BLUE), pick(BYSTANDER));
    const list = log.map((c) => [PLAYERS[c.by].name, c.team, c.word, c.number, c.picks.map((p) => p.index)]);
    expect(list).toEqual([['Mom', 0, 'Sea', 3, [RED]], ['Dad', 1, 'Sky', 1, [BLUE, BYSTANDER]]]);
  });

  it('a new spymaster halfway: the last one can guess now, and the new one’s finger is gone', () => {
    const next = (player) => ({ type: 'setSpymaster', player });
    const g = run(teams(), clue(2), point(AVA, 3), point(ZOE, 4), next(ZOE));
    expect([spymasterNow(g), g.points, everyone.filter((p) => canGuess(g, p))]).toEqual([ZOE, { [AVA]: 3 }, [MOM, AVA]]);
    expect(run(g, next(9)), 'nobody').toBe(g);
    const f = run(family(), next(2), clue(2));
    expect([spymasterNow(f), [0, 1, 2].filter((p) => canGuess(f, p))], 'co-op').toEqual([2, [0, 1]]);
  });
});

describe('Codenames: the end', () => {
  it('the first team with all its cards wins, also when the other team turns over the last one', () => {
    // One card left, for Red and for Blue.
    const red = run(teams(), clue(INF), ...picks(RED, 8));
    const blue = run(teams(), SKIP, clue(INF), ...picks(BLUE, 7));
    for (const others of [[], ['endTurn', clue(1)]]) {
      expect(end(run(red, ...others, pick(RED + 8)))).toEqual(['over', 0, 'found']);
      expect(end(run(blue, ...others, pick(BLUE + 7)))).toEqual(['over', 1, 'found']);
    }
  });

  it('the assassin: the other team wins on the spot', () => {
    expect(end(run(teams(), clue(1), pick(ASSASSIN)))).toEqual(['over', 1, 'assassin']);
    expect(end(run(teams(), SKIP, clue(1), pick(ASSASSIN)))).toEqual(['over', 0, 'assassin']);
  });

  it('the tally of games goes on, and a game that’s ended early counts for nobody', () => {
    const g = run(teams({ series: [2, 1] }), clue(1));
    expect(run(g, pick(ASSASSIN)).series).toEqual([2, 2]);
    expect([...end(run(g, 'end')), run(g, 'end').series]).toEqual(['over', null, 'ended', [2, 1]]);
  });

  it('after that, nothing moves anymore', () => {
    const g = run(teams({ timer: 60 }), clue(3), point(ZOE, 1), pick(ASSASSIN, AVA));
    expect([g.points, g.endsAt]).toEqual([{}, null]);
    for (const a of [clue(1), point(AVA, 1), pick(1), 'endTurn', SKIP, { type: 'tick', now: T0 * 2 }, deal(KEY), { type: 'setSpymaster', player: AVA }, 'end']) expect(run(g, a), a.type ?? a).toBe(g);
  });
});

describe('Codenames: the family against the board', () => {
  const turns = (g, n) => (n ? turns(run(g, clue(1), 'endTurn'), n - 1) : g);

  it('somebody else is the spymaster every turn, and all the others guess', () => {
    const seen = [0, 1, 2, 3].map((n) => {
      const g = run(turns(family(), n), clue(1));
      return [spymasterNow(g), ...[0, 1, 2].filter((p) => canGuess(g, p))];
    });
    expect(seen).toEqual([[0, 1, 2], [1, 0, 2], [2, 0, 1], [0, 1, 2]]);
  });

  it('out of turns: the board wins. Without a limit there’s always another one', () => {
    expect(turns(family({ turns: 6 }), 5)).toMatchObject({ phase: 'clue', turnNo: 6 });
    expect(end(turns(family({ turns: 6 }), 6))).toEqual(['over', 'board', 'turns']);
    expect(turns(family({ turns: 0 }), 40)).toMatchObject({ phase: 'clue', turnNo: 41 });
  });

  it('a bystander ends the turn, and an assassin the game', () => {
    const g = run(family(), clue(3), pick(0));
    expect(run(g, pick(12))).toMatchObject({ phase: 'clue', turnNo: 2 });
    for (const i of [23, 24]) expect(end(run(g, pick(i)))).toEqual(['over', 'board', 'assassin']);
  });

  it('all the agents: the family wins, even with the last guess of the last turn', () => {
    const g = run(family({ turns: 2 }), clue(INF), ...picks(0, 10), 'endTurn', clue(1), pick(10));
    expect([g.phase, g.turnNo, g.guessesLeft]).toEqual(['guess', 2, 1]);
    expect(end(run(g, pick(11)))).toEqual(['over', 'family', 'found']);
  });

  it('remembers the best win, with the most turns to spare, for every limit', () => {
    expect([saveCoopWin(8, 3, 'Friday'), saveCoopWin(8, 3, 'Saturday'), saveCoopWin(8, 2, 'Sunday')]).toEqual([true, false, false]);
    expect(saveCoopWin(6, 0, 'Sunday')).toBe(true);
    expect(saveCoopWin(8, 4, 'Monday')).toBe(true);
    expect([6, 7, 8].map(coopBest)).toEqual([{ spare: 0, date: 'Sunday' }, null, { spare: 4, date: 'Monday' }]);
  });
});

describe('Codenames: the clock', () => {
  const at = (seconds, action) => ({ ...action, now: T0 + seconds * 1000 });
  const tick = { type: 'tick' };
  const runsOut = (g) => (g.endsAt == null ? null : (g.endsAt - T0) / 1000);

  it('starts again for every clue and every round of guessing, not for every card', () => {
    let g = teams({ timer: 60 });
    const seen = [runsOut(g)];
    for (const a of [at(10, clue(3)), at(30, pick(RED)), at(40, pick(BYSTANDER)), at(50, clue(1)), at(55, { type: 'endTurn' })]) seen.push(runsOut((g = run(g, a))));
    expect(seen).toEqual([60, 70, 70, 100, 110, 115]);
  });

  it('runs out while a team guesses: the other team is up', () => {
    const g = run(teams({ timer: 60 }), clue(2), pick(RED), point(AVA, 4));
    expect(run(g, at(59.9, tick))).toBe(g);
    const next = run(g, at(60, tick));
    expect([...turn(next), next.points, runsOut(next)]).toEqual(['clue', 1, null, {}, 120]);
  });

  it('runs out while the spymaster thinks: it only says so, and the clue still counts', () => {
    const g = run(teams({ timer: 60 }), at(60, tick));
    expect([...turn(g), g.timeUp, runsOut(g)]).toEqual(['clue', 0, null, true, null]);
    expect(run(g, at(999, tick))).toBe(g);
    const given = run(g, at(100, clue(2)));
    expect([...turn(given), given.timeUp, runsOut(given)]).toEqual(['guess', 0, 3, false, 160]);
  });

  it('without a timer nobody runs out of time', () => {
    for (const g of [teams(), run(teams(), clue(1)), run(family(), clue(1))]) expect(run(g, at(99999, tick))).toBe(g);
  });
});

describe('Codenames: the secret key', () => {
  it('nobody can tell what a card is before it’s turned over, and at the end everybody sees all of them', () => {
    const play = (key) => run(startGame({ players: PLAYERS, spymasters: [MOM, DAD] }), deal(key), clue(3), pick(RED, AVA), pick(BLUE, ZOE));
    const view = publicView(play(KEY));
    expect(view.shown).toEqual(KEY.map((k, i) => (i === RED || i === BLUE ? k : null)));
    // With two of the other cards swapped, what the phones and the TV get is exactly the same.
    const swapped = [...KEY];
    [swapped[RED + 1], swapped[ASSASSIN]] = ['a', 'r'];
    expect(publicView(play(swapped))).toEqual(view);
    expect(publicView(run(play(KEY), 'end')).shown).toEqual(KEY);
  });

  it('only spymasters see it: both of them in teams, and one at a time in co-op', () => {
    const who = (g) => g.players.map((_, i) => i).filter((p) => seesKey(g, p));
    expect(who(teams())).toEqual([MOM, DAD]);
    expect(who(run(teams(), { type: 'setSpymaster', player: ZOE })), 'Zoe takes over from Mom').toEqual([ZOE, DAD]);
    expect([who(family()), who(run(family(), clue(1), 'endTurn'))]).toEqual([[0], [1]]);
    expect(who(run(teams(), 'end')), 'when it’s over').toEqual(everyone);
  });
});

// Everybody taps whatever they like, also when it's not their turn. The dice always fall the same way, so a game that goes
// wrong goes wrong again.
describe('Codenames: whole games of people tapping at random', () => {
  const open = (g) => Object.keys(g.revealed).length;

  it.each(['teams', 'coop'])('%s: every game ends, and the right side wins', (mode) => {
    const wrong = [];
    const endings = new Set();
    for (let seed = 1; seed <= 100; seed++) {
      const roll = dice(seed);
      const some = (list) => list[Math.floor(roll() * list.length)];
      const first = some([0, 1]);
      const key = makeKey(mode, first, roll, { family: some([5, 8, 12]), assassins: some([1, 2, 3]) });
      let g = run(startGame({ mode, players: PLAYERS, spymasters: [MOM, DAD], timer: some([0, 60]), turns: some([0, 6, 8]) }), deal(key, first));
      let was;
      let now = T0;
      for (let taps = 1; g.phase !== 'over'; taps++) {
        if (taps > 5000) throw new Error(`game ${seed} never ends`);
        const player = some([undefined, ...everyone]); // undefined: the host
        const index = Math.floor(roll() * SIZE);
        const tap = some([clue(some([0, 1, 2, 3, INF]), some(['', 'Sea', WORDS[index]])), point(player, index), pick(index, player), pick(index, player), { type: 'endTurn' }, { type: 'tick' }]);
        was = g;
        g = run(g, { now: (now += roll() * 9000), ...tap });
        const more = open(g) - open(was);
        const fine =
          (more === 0 || (more === 1 && was.phase === 'guess')) &&
          [0, 1].includes(g.turnNo - was.turnNo) &&
          g.guessesLeft !== 0 &&
          Object.entries(g.points).every(([p, i]) => canGuess(g, Number(p)) && !g.revealed[i]);
        if (!fine) wrong.push(`game ${seed}, tap ${taps}: ${tap.type}`);
      }
      // Who should have won, going by the cards on the table?
      const left = remaining(g);
      const assassin = g.log.at(-1)?.picks.at(-1)?.key === 'a';
      const found = mode === 'coop' ? left.f === 0 : left.r === 0 || left.b === 0;
      const should = assassin ? ['assassin', mode === 'coop' ? 'board' : 1 - was.turn] : found ? ['found', mode === 'coop' ? 'family' : left.r === 0 ? 0 : 1] : ['turns', 'board'];
      if (`${[g.why, g.winner]}` !== `${should}` || (g.why === 'turns' && g.turnNo !== g.turns)) wrong.push(`game ${seed}: ${[g.why, g.winner]}`);
      endings.add(g.why);
    }
    expect(wrong).toEqual([]);
    expect([...endings].sort(), 'all of these have to happen, or this proves nothing').toEqual(mode === 'coop' ? ['assassin', 'found', 'turns'] : ['assassin', 'found']);
  });
});

describe('Codenames alone: the computer is the spymaster', () => {
  const has = (list, word) => list.some((w) => w.toLowerCase() === word.toLowerCase());

  it.each(Object.keys(clueBook))('%s: there’s always a clue that only goes with your own agents, and with those you win in time', (set) => {
    const wrong = [];
    for (let seed = 1; seed <= 50; seed++) {
      const { board, key, clues } = soloBoard(set, cards[set], dice(seed));
      const words = board.map((c) => c.word);
      if (new Set(words).size !== SIZE || key.filter((k) => k === 'f').length !== AGENTS || key.filter((k) => k === 'a').length !== 1) wrong.push(`board ${seed}: ${key.join('')}`);
      let g = run(startGame({ mode: 'coop', players: [{ name: 'You' }, { name: 'Computer' }], turns: TURNS }), { type: 'deal', board, key });
      const given = [];
      while (g.phase === 'clue') {
        const { word, number } = soloClue(set, g, given, clues);
        given.push(word);
        // Every card that's still face down and goes with the clue.
        const fits = [...words.keys()].filter((i) => !g.revealed[i] && has(clueBook[set][word], words[i]));
        if (fits.length !== number || fits.some((i) => key[i] !== 'f')) wrong.push(`board ${seed}: ${word} ${number} goes with ${fits.map((i) => `${words[i]} (${key[i]})`)}`);
        const guess = run(g, clue(number, word));
        if (guess.phase !== 'guess') throw new Error(`board ${seed}: “${word}” can’t be a clue`);
        g = run(guess, ...fits.map((i) => pick(i)), 'endTurn');
      }
      if (g.winner !== 'family') wrong.push(`board ${seed}: lost with ${given}`);
    }
    expect(wrong).toEqual([]);
  });

  it('never says a word that’s on the board', () => {
    // Some clues are on a card too, like “Jungle”. Here all the other cards go with it, so it would be the best one to give.
    const said = Object.entries(clueBook).flatMap(([set, clues]) =>
      Object.keys(clues)
        .filter((word) => has(cards[set], word))
        .map((word) => {
          const board = [word, ...clues[word]].map((w) => ({ word: w }));
          return [word, soloClue(set, { board, key: board.map(() => 'f'), revealed: {} })?.word];
        })
    );
    expect(said.filter(([word, clue]) => word === clue)).toEqual([]);
  });

  it('every word in its clue book is on a card', () => {
    const strays = Object.entries(clueBook).flatMap(([set, clues]) => [...new Set(Object.values(clues).flat())].filter((w) => !has(cards[set], w)));
    expect(strays).toEqual([]);
  });
});

describe('Codenames: the cards', () => {
  it('a board has 25 different ones, and first the ones nobody has seen yet', () => {
    const list = (set, n) => Array.from({ length: n }, (_, i) => ({ id: `${set}${i}`, word: `${set}${i}`, set }));
    setPools({ standard: list('word', 60), kids: list('kids', 24) });
    const [one, two, three, kids] = ['standard', 'standard', 'standard', 'kids'].map((set) => pickBoard(set).map((c) => c.word));
    for (const board of [one, two, three, kids]) expect(new Set(board).size).toBe(SIZE);
    expect(new Set([...one, ...two]).size).toBe(50);
    expect(three.filter((w) => ![...one, ...two].includes(w)), 'the last ten new ones').toHaveLength(10);
    expect(kids.filter((w) => !w.startsWith('word')), 'a set that’s too small for a board uses the regular words').toEqual([]);
  });

  it('once the family has seen them all, the cards of the last games don’t come right back', () => {
    // Four games use up all 100 words.
    setPools({ standard: Array.from({ length: 100 }, (_, i) => ({ id: `word${i}`, word: `word${i}` })) });
    const games = Array.from({ length: 20 }, () => pickBoard('standard').map((c) => c.word));
    const again = games.map((words, i) => words.filter((w) => games.slice(Math.max(0, i - 2), i).flat().includes(w)).length);
    expect(again, 'words that were also in one of the two games before').toEqual(games.map(() => 0));
    expect(new Set([...games[0], ...games[4]]).size, 'and an old board doesn’t come back as it was').toBeGreaterThan(SIZE);
  });
});

describe('Codenames on the TV, without phones', () => {
  afterEach(async () => {
    await closeAll();
    vi.useRealTimers();
  });
  const saved = () => JSON.parse(localStorage.getItem('codenames-save-v1'));
  const start = async (settings) => {
    heard.length = 0;
    localStorage.setItem('codenames-settings-v1', JSON.stringify(settings));
    await loadWords();
    const tv = show(<CodenamesApp />);
    await tv.tap('Next: how to play');
    await tv.tap('Deal the board');
    return tv;
  };
  const give = async (tv) => {
    await tv.tap('clue here');
    await tv.tap(/^1$/);
    await tv.tap('Give clue');
  };

  it('“Play again”: the team that lost goes first, every time', async () => {
    const tv = await start({});
    const first = [];
    const lost = [];
    // The team that goes first turns over the assassin in the first game. In the next two it's the other team.
    for (const other of [false, true, true]) {
      await until('a new board', () => saved()?.phase === 'clue');
      first.push(saved().turn);
      if (other) {
        await give(tv);
        await key('e');
      }
      await give(tv);
      const assassin = tv.box.querySelectorAll('.cn-card')[saved().key.indexOf('a')];
      for (let click = 0; click < 2; click++) {
        assassin.click();
        await wait(20);
      }
      await tv.see('found the assassin!');
      lost.push(1 - saved().winner);
      await tv.tap('Play again: same spymasters');
    }
    const g = await until('a new board', () => saved()?.phase === 'clue' && saved());
    expect([...first.slice(1), g.turn]).toEqual(lost);
    expect(g.key.filter((k) => k === 'rb'[g.turn]), 'and gets the ninth card').toHaveLength(9);
  });

  it('you hear it when the time is up, for a clue and for guessing', async () => {
    // Time passes as usual, but it can also be put forward.
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
    const tv = await start({ timer: 60, first: 0 });
    const minute = () => vi.advanceTimersByTimeAsync(60500);
    const sounds = () => heard.splice(0).filter((name) => name !== 'tick');
    expect(sounds()).toEqual(['deal']);
    await minute();
    expect([...sounds(), saved().turn], 'Red’s spymaster is still thinking').toEqual(['timeUp', 0]);
    await give(tv);
    await minute();
    expect([...sounds(), saved().turn], 'Red is still guessing').toEqual(['clue', 'timeUp', 1]);
    await give(tv);
    await key('e');
    expect([...sounds(), saved().turn], 'Blue stops by itself').toEqual(['clue', 'turn', 0]);
  });
});

describe('Codenames on the TV and the phones', () => {
  beforeEach(async () => {
    vi.spyOn(Math, 'random').mockImplementation(dice(1)); // the same board every time
    await phonesOn();
  });
  afterEach(async () => {
    await closeAll();
    vi.restoreAllMocks();
  });

  it('a game for four and another one after it: only the spymasters’ phones get the key', async () => {
    await loadWords();
    const tv = show(<CodenamesApp />);
    // Whoever joins is on Red and Blue in turns, and the first one on each team is the spymaster.
    const phones = {};
    for (const n of ['Mom', 'Dad', 'Ava', 'Sam']) phones[n] = await phone(n);
    const { Mom, Dad, Ava, Sam } = phones;
    await tv.see('Sam');
    await tv.tap('Next: how to play');
    await tv.tap(/^Red$/);
    await tv.tap('Deal the board');

    const saved = () => JSON.parse(localStorage.getItem('codenames-save-v1'));
    const { key, board } = await until('the board', () => saved()?.key && saved());
    // Whose phones have been sent the key of the board that's on the TV now, in any way?
    const know = () => {
      const now = JSON.stringify(saved().key);
      return [...new Set(lines.flatMap((l) => l.log).filter((m) => JSON.stringify(m).includes(now)).map((m) => m.me))].sort();
    };
    const card = (screen, i) => screen.box.querySelectorAll('.cn-card')[i];
    const tap = async (p, i) => (await until('a card to tap', () => card(p, i)?.classList.contains('tappable') && card(p, i))).click();
    const give = async (p, word, number) => {
      await p.see('Your turn to give a clue');
      await p.type('.cn-clue-input', word);
      await p.tap(new RegExp(`^${number}$`));
      await p.tap('Give clue');
    };

    const [one, two] = key.flatMap((k, i) => (k === 'r' ? [i] : []));
    await Mom.see('Your turn to give a clue');
    await Mom.type('.cn-clue-input', board[one].word);
    await Mom.see('That word is on the board');
    await give(Mom, 'clue one', 2);
    await tv.see('CLUE ONE · 2');
    await Sam.see('Red is guessing');
    expect(card(Sam, one).disabled, 'Blue has to wait').toBe(true);
    await tap(Ava, two);
    await until('Ava’s finger on the TV', () => card(tv, two).textContent.includes('Ava'));
    await tap(Ava, one);
    await Ava.tap(`Turn over ${board[one].word.toUpperCase()}`);
    await until('the card on every screen', () => [tv, ...Object.values(phones)].every((s) => card(s, one).classList.contains('up')));
    await Ava.see('2 guesses left');
    await Ava.tap('end our turn');
    await give(Dad, 'clue two', 1);
    await tap(Sam, key.indexOf('a'));
    expect(know()).toEqual(['Dad', 'Mom']);
    await Sam.tap('Turn over');
    for (const s of [tv, ...Object.values(phones)]) await s.see('Red wins!');
    await tv.see('Blue found the assassin!');
    await tv.see('Red 1 · Blue 0');

    await tv.tap('new spymasters');
    await give(Ava, 'clue three', 1);
    await tap(Mom, saved().key.indexOf('a'));
    expect(know()).toEqual(['Ava', 'Sam']);
    await Mom.tap('Turn over');
    await tv.see('Red 1 · Blue 1');
  });
});
