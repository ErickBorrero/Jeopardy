// Family Feud's music, through whole games. Every round starts with the intro song while the two players come up for the
// face-off. It used to play there at a fifth of its volume, which is easy to miss. And the sound button didn't stop the
// intro song on the setup and winner screens.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import config from '../games/feud/config.json';

// The pretend browser has no canvas for confetti.
vi.mock('../shared/components/Celebration.jsx', () => ({ default: () => null }));

const SONG = config.sounds.intro;
const CHEER = config.sounds.fanfare;
const LOUD = config.faceoffMusicVolume;
const QUIET = config.roundMusicVolume;

let t; // the helpers in play.jsx, fresh for every test, like the game itself
let players; // every <audio> the game has made
let allowed; // may a page make noise? Not until somebody clicks
const RealAudio = globalThis.Audio;
beforeEach(() => {
  players = [];
  allowed = true;
  // Time passes as usual, but it can also be put forward: see music().
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  globalThis.Audio = window.Audio = class extends EventTarget {
    on = false;
    currentTime = 0;
    volume = 1;
    constructor(url) {
      super();
      this.url = url;
      this.since = Date.now();
      players.push(this);
    }
    async play() {
      if (!allowed) throw new Error('NotAllowedError');
      this.on = true;
    }
    pause() {
      this.on = false;
    }
  };
});
afterEach(async () => {
  await t.closeAll();
  vi.doUnmock('../games/feud/config.json');
  globalThis.Audio = window.Audio = RealAudio;
  vi.useRealTimers();
});

// What's on half a second from now, when it's done getting louder or quieter: [song, volume, the second it's at].
const music = async () => {
  await vi.advanceTimersByTimeAsync(500);
  return players.filter((a) => a.on && a.loop).map((a) => [a.url, a.volume, a.currentTime]);
};
const cheers = () => players.filter((a) => a.url === CHEER).length;

// sounds: other files than the ones in config.json.
async function open(sounds) {
  vi.resetModules();
  if (sounds) vi.doMock('../games/feud/config.json', () => ({ default: { ...config, sounds: { ...config.sounds, ...sounds } } }));
  t = await import('./play.jsx');
  const { default: FeudApp } = await import('../games/feud/FeudApp.jsx');
  await (await import('../games/feud/content.js')).loadFeud();
  const tv = t.show(<FeudApp />);
  await tv.see('Family Feud');
  return tv;
}
const keys = async (...list) => {
  for (const k of list) await t.key(k);
};
// The left team plays, gets three strikes and nobody steals: the round is over.
const toTheEnd = ['ArrowLeft', 'x', 'x', 'x', 'x'];

it('every round starts with the intro song, from the top and good and loud, until the question is up', async () => {
  expect(LOUD, 'at least twice as loud as under a round').toBeGreaterThanOrEqual(2 * QUIET);
  const tv = await open();
  expect(await music()).toEqual([[SONG, 1, 0]]);
  players.find((a) => a.on).currentTime = 12;
  await tv.tap('Start the game');
  await tv.see('FACE-OFF');
  expect(await music(), 'it plays on from the setup screen').toEqual([[SONG, LOUD, 12]]);

  for (let round = 1; round <= 3; round++) {
    await tv.see(`ROUND ${round}`);
    if (round > 1) expect(await music(), `round ${round}: the players come up`).toEqual([[SONG, LOUD, 0]]);
    players.find((a) => a.on && a.loop).currentTime = 7;
    await tv.tap('Different question');
    expect(await music(), 'another question, still hidden').toEqual([[SONG, LOUD, 7]]);
    await keys(' ');
    expect(await music(), `round ${round}: the question`).toEqual([[SONG, QUIET, 7]]);
    await keys('u');
    expect(await music(), 'one step back: the question is hidden again').toEqual([[SONG, LOUD, 7]]);
    await keys(' ', 'ArrowLeft', 'x');
    expect(await music(), `round ${round}: a team plays`).toEqual([[SONG, QUIET, 7]]);
    await keys('x', 'x', 'x');
    await tv.see('Next round');
    expect(await music(), `round ${round} is won`).toEqual([]);
    await keys('Enter');
  }
});

it('a win: the song from the top with one cheer, from Fast Money’s last points through to the next game', async () => {
  const tv = await open();
  await tv.tap('Start the game');
  await keys(' ');
  await tv.tap('Go to Fast Money');
  await tv.see('FAST MONEY');
  expect(await music()).toEqual([]);
  // Both players have had their turn. 198 points, and the last answer is still covered. It's the survey's best one.
  const g = JSON.parse(localStorage.getItem('feud-save-v1'));
  g.teams[0].score = 310;
  g.fast.player = 1;
  g.fast.step = 'reveal';
  g.fast.answers = g.fast.answers.map((list) => list.map((a) => ({ ...a, text: 'x', done: true, shown: true, points: 22 })));
  g.fast.answers[1][4] = { text: g.fast.questions[4].answers[0].text, points: null, shown: false, done: true };
  tv.close();
  localStorage.setItem('feud-save-v1', JSON.stringify(g));
  const again = await open();
  await again.see('198');
  expect([await music(), cheers()]).toEqual([[], 0]);
  const before = players.length;
  await keys(' ', ' ');
  await again.see('WIN FAST MONEY');
  const [youSaid, ding, ...win] = players.slice(before);
  expect([youSaid.url, ding.url], 'what they said and its points each have their own sound').toEqual([config.sounds.youSaid, config.sounds.ding]);
  expect(win.map((a) => a.url).sort(), 'and then it’s won').toEqual([SONG, CHEER].sort());
  for (const a of win) expect(a.since - ding.since, 'the points get a moment first').toBeGreaterThanOrEqual(1000);
  expect([await music(), cheers()]).toEqual([[[SONG, 1, 0]], 1]);
  players.find((a) => a.on && a.loop).currentTime = 9;
  await again.tap('Final scores');
  await again.see('WE HAVE A WINNER');
  expect([await music(), cheers()], 'it plays on, without a second cheer').toEqual([[[SONG, 1, 9]], 1]);
  await again.tap('New game');
  await again.see('Points to win');
  expect(await music()).toEqual([[SONG, 1, 9]]);
});

it('ending the game in the middle of a round: the song starts over, with the cheer', async () => {
  const tv = await open();
  tv.box.querySelector('input[type=checkbox]').click(); // no Fast Money
  await tv.tap('Start the game');
  await keys(' ');
  players.find((a) => a.on && a.loop).currentTime = 20;
  await tv.tap('End game');
  await tv.see("IT'S A TIE");
  expect([await music(), cheers()]).toEqual([[[SONG, 1, 0]], 1]);
});

it('the sound button stops the music on every screen, and brings it back', async () => {
  const tv = await open();
  tv.box.querySelector('input[type=checkbox]').click(); // no Fast Money
  const offAndOn = async (where, volume) => {
    expect((await music()).map(([, v]) => v), where).toEqual([volume]);
    await tv.tap('Sound on');
    expect(await music(), `${where}, with the sound off`).toEqual([]);
    await tv.tap('Sound off');
    expect((await music()).map(([, v]) => v), `${where}, with the sound back on`).toEqual([volume]);
  };
  await offAndOn('setup', 1);
  await tv.tap('Start the game');
  await offAndOn('the players come up', LOUD);
  await keys(' ');
  await offAndOn('the question', QUIET);
  await tv.tap('End game');
  await offAndOn('the winner', 1);
  expect(cheers(), 'the cheer only once').toBe(1);
});

it('a song of its own for the face-off, and no music under the round', async () => {
  const tv = await open({ faceoffMusic: '/faceoff.mp3', roundMusic: 'off' });
  expect(await music()).toEqual([[SONG, 1, 0]]);
  await tv.tap('Start the game');
  expect(await music()).toEqual([['/faceoff.mp3', LOUD, 0]]);
  await keys(' ');
  expect(await music()).toEqual([]);
  await keys(...toTheEnd, 'Enter');
  expect(await music()).toEqual([['/faceoff.mp3', LOUD, 0]]);
});

it('after a refresh the browser blocks music: it starts with the first click', async () => {
  const tv = await open();
  await tv.tap('Start the game');
  tv.close();
  allowed = false;
  const again = await open();
  await again.see('FACE-OFF');
  expect(await music()).toEqual([]);
  allowed = true;
  window.dispatchEvent(new Event('pointerdown'));
  expect(await music()).toEqual([[SONG, LOUD, 0]]);
});
