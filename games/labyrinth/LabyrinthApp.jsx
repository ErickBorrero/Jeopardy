// Labyrinth on the TV. The maze rules are in game.js and the 3D world in world.js; this file runs
// the race (moves from the phones, events, the clock, the camera) and draws the TV's screens.
//
// Host keys:  Enter: next step · 1–9: show that player · A: auto camera · 0: everyone at once
//             B: lights out · S: move the walls · M: map on the TV · ?: how to play
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import config from './config.json';
import { COLORS, MAX_PLAYERS, botMove, canMove, distances, finishView, goalCells, isGoal, makeMaze, pointsFor, shiftWalls, standings, startSpots } from './game.js';
import { Stage, splitCols } from './world.js';
import { Walker } from './walker.js';
import { loopLab, playLab, raceMusic } from './sounds.js';
import { EVENTS, MODES, MapView, STYLES, WORLDS, medal } from './parts.jsx';
import { isMuted, playSound, setMuted } from '../../shared/sounds.js';
import { buzzersWanted, onPlayer, onRemote, sendLive, setHostInfo, removePhone, startHost, syncGame, useBuzzHost } from '../../shared/phones/host.js';
import { Cushion } from '../../shared/phones/smooth.js';
import PhonesPanel from '../../shared/components/PhonesPanel.jsx';
import HostRemoteQr from '../../shared/components/HostRemoteQr.jsx';
import HowToPlay from '../../shared/components/HowToPlay.jsx';
import Celebration from '../../shared/components/Celebration.jsx';
import { RemovedPhones, phoneNames } from '../../shared/components/TeamPicker.jsx';
import { winLine } from '../../shared/format.js';
import { secs, useNow } from '../../shared/time.js';
import HereBar from '../../shared/components/HereBar.jsx';
import HerePhone from '../../shared/components/HerePhone.jsx';
import PhoneStart from '../../shared/components/PhoneStart.jsx';
import { HERE, firstTime, saveKey, useAway } from '../../shared/play.js';
import { bringBack3D, start3D, watch3D } from '../../shared/start3d.js';
import LabyrinthPhone from './Phone.jsx';
import './labyrinth.css';

const SAVE_KEY = saveKey('labyrinth-save-v1');
const SETTINGS_KEY = 'labyrinth-settings-v1';
const READY_MS = 6000;
const BOTS = ['🤖 Theo', '🤖 Ariadne', '🤖 Minnie', '🤖 Daedalus'];
const norm = (s) => (s || '').trim().toLowerCase();
const rand = (a, b) => a + Math.random() * (b - a);

// Test shortcuts: /?game=labyrinth&demo=race | escape | all | over (computer players only).
// Add &style=hedge, stone, ice, desert, candy or lava. A demo game is never saved.
const PARAMS = new URLSearchParams(window.location.search);
const DEMO = PARAMS.get('demo');

const baseSettings = { mode: 'center', style: 'switch', size: 'medium', rounds: 3, time: 180, beacon: true, crumbs: true, auto: true, casual: false };
const shuffled = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

// ---------------------------------------------------------------- the game's state

// worlds: the order they come up in when there's a new one every round.
function newGame(players, settings, worlds = shuffled(WORLDS)) {
  return { v: 1, phase: 'intro', settings, players: players.map((p, i) => ({ ...p, color: COLORS[i % COLORS.length] })), round: 0, scores: players.map(() => 0), worlds, finish: [], times: {}, hints: {} };
}

function nextRound(g) {
  const s = g.settings;
  const round = g.round + 1;
  const maze = makeMaze(config.sizes[s.size] ?? config.sizes.medium);
  const spots = startSpots(maze, s.mode, g.players.length);
  const now = Date.now();
  const live = spots.map((p) => ({ ...p, fix: 0, path: [[p.x, p.y, 0]], seen: {} }));
  const game = {
    ...g,
    phase: 'ready',
    round,
    rid: `${round}-${now.toString(36)}`,
    style: s.style === 'switch' ? (g.worlds ?? WORLDS)[(round - 1) % WORLDS.length] : s.style,
    maze,
    far: Math.max(...spots.map((p) => distances(maze, goalCells(maze, s.mode))[p.y * maze.n + p.x])),
    startAt: now + READY_MS,
    endsAt: now + READY_MS + s.time * 1000,
    event: null,
    eventReadyAt: 0,
    finish: [],
    times: {},
    hints: {},
    gained: null,
    winners: null,
  };
  return { game, live };
}

function endRound(g) {
  const gained = g.players.map((_, i) => (g.finish.includes(i) ? pointsFor(config.points, g.finish.indexOf(i)) : 0));
  return { ...g, phase: 'round', event: null, gained, scores: g.scores.map((s, i) => s + gained[i]) };
}
const winnersOf = (g) => {
  const top = Math.max(...g.scores);
  return g.players.map((_, i) => i).filter((i) => g.scores[i] === top);
};

// What the phones and the host remote may know.
function publicView(g) {
  if (!g) return null;
  const { phase, round, rid, style, maze, startAt, endsAt, event, finish, scores, gained, winners, players, settings } = g;
  return { phase, round, rounds: settings.rounds, rid, style, mode: settings.mode, beacon: settings.beacon, crumbs: settings.crumbs, maze, startAt, endsAt, event, finish, scores, gained, winners, players };
}

function demoStart() {
  const settings = { ...baseSettings, mode: DEMO === 'escape' ? 'escape' : 'center', style: PARAMS.get('style') ?? 'switch', size: PARAMS.get('size') ?? 'medium' };
  return newGame(BOTS.map((name) => ({ name, bot: true })), settings);
}
function loadSaved() {
  if (DEMO) return { game: demoStart(), live: [] };
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (s?.game?.v === 1 && s.game.players?.length) return s;
  } catch {
    /* nothing saved */
  }
  return { game: null, live: [] };
}

export default function LabyrinthApp() {
  const [first] = useState(loadSaved);
  const [game, setGame] = useState(first.game);
  const gameRef = useRef(game);
  const live = useRef(first.live); // [{ x, y, d, fix, path, seen }]: changes many times a second, so it's not React state
  const walkers = useRef(first.live.map((p) => new Walker(p)));
  const cushions = useRef([]); // one for each player's phone, so their walk is smooth on the TV when the Wi-Fi isn't
  const dirty = useRef(true);
  const oldMaze = useRef(null); // the walls just before they shifted, for moves already on their way
  const [camera, setCamera] = useState(DEMO === 'all' ? 'all' : 'auto'); // 'auto' | 'all' | player
  const [shown, setShown] = useState(0); // who 'auto' is showing
  const cameraRef = useRef(camera);
  cameraRef.current = camera;
  const [muted, setMutedState] = useState(isMuted());
  const [showPhones, setShowPhones] = useState(false);
  const [howTo, setHowTo] = useState(false);
  const buzz = useBuzzHost();

  const commit = useCallback((next) => {
    if (next === gameRef.current) return;
    gameRef.current = next;
    setGame(next);
  }, []);
  const save = useCallback(() => {
    if (DEMO) return;
    try {
      if (gameRef.current) localStorage.setItem(SAVE_KEY, JSON.stringify({ game: gameRef.current, live: live.current }));
      else localStorage.removeItem(SAVE_KEY);
    } catch {
      /* storage unavailable */
    }
  }, []);
  useEffect(save, [game, save]);

  const startRound = useCallback(
    (g) => {
      const next = nextRound(g);
      live.current = next.live;
      walkers.current = next.live.map((p) => new Walker(p));
      oldMaze.current = null;
      dirty.current = true;
      setShown(Math.floor(Math.random() * g.players.length));
      commit(next.game);
    },
    [commit]
  );

  // Where a player is now. Checks the move, and whether they just made it.
  // wait: seconds until the TV shows it
  const move = useCallback(
    (i, to, rid, wait = 0) => {
      const g = gameRef.current;
      const p = live.current[i];
      if (!g || !p || rid !== g.rid || g.finish.includes(i)) return;
      const now = Date.now();
      const racing = g.phase === 'race' || (g.phase === 'ready' && now >= g.startAt - 400);
      const late = oldMaze.current && now < oldMaze.current.until ? oldMaze.current.maze : null;
      dirty.current = true;
      if (!racing || !to || !(canMove(g.maze, p, to) || (late && canMove(late, p, to)))) {
        p.fix++; // tells that phone to go back to where the TV has it
        return;
      }
      const stepped = to.x !== p.x || to.y !== p.y;
      Object.assign(p, { x: to.x, y: to.y, d: to.d });
      walkers.current[i]?.go({ x: to.x, y: to.y, d: to.d }, wait);
      if (!stepped) return;
      p.path.push([p.x, p.y, Math.max(0, now - g.startAt)]);
      if (!isGoal(g.maze, g.settings.mode, p.x, p.y)) return;
      const finish = [...g.finish, i];
      const people = g.players.map((_, j) => j).filter((j) => !g.players[j].bot);
      const waitFor = people.length ? people : g.players.map((_, j) => j);
      const next = { ...g, phase: 'race', finish, times: { ...g.times, [i]: now - g.startAt } };
      // Casual: the clock keeps going as if nothing happened.
      const lastChance = finish.length === 1 && !g.settings.casual;
      if (lastChance) next.endsAt = Math.min(g.endsAt, now + config.afterFirst * 1000);
      playLab('finish');
      if (waitFor.every((j) => finish.includes(j))) next.endsAt = Math.min(next.endsAt, now + 2500); // a moment to cheer
      else if (lastChance) playLab('hurry', 900);
      commit(next);
    },
    [commit]
  );

  const fireEvent = useCallback(
    (type) => {
      const g = gameRef.current;
      const now = Date.now();
      if (!g || g.phase !== 'race' || g.event || now < g.eventReadyAt || !EVENTS[type]) return;
      let { maze } = g;
      if (type === 'shift') {
        const still = live.current.filter((_, i) => !g.finish.includes(i));
        maze = shiftWalls(g.maze, g.settings.mode, still);
        if (!maze) return;
        oldMaze.current = { maze: g.maze, until: now + 1500 };
      }
      const until = now + config.events[type] * 1000;
      playLab(type);
      commit({ ...g, maze, event: { type, until }, eventReadyAt: until + config.events.gap * 1000 });
    },
    [commit]
  );

  // Every button, key and remote press goes through here.
  const act = useCallback(
    (action, arg) => {
      const g = gameRef.current;
      if (!g) return;
      if (action === 'next') {
        if (g.phase === 'intro') startRound(g);
        else if (g.phase === 'round') {
          if (g.round >= g.settings.rounds) {
            playSound('fanfare');
            playLab('winner');
            commit({ ...g, phase: 'over', winners: winnersOf(g) });
          } else startRound(g);
        } else if (g.phase === 'over') {
          // Carry on through the worlds where the last game stopped.
          const order = g.worlds ?? WORLDS;
          const k = g.round % order.length;
          startRound(newGame(g.players, g.settings, [...order.slice(k), ...order.slice(0, k)]));
        }
      } else if (action === 'camera') {
        if (arg === 'auto' || arg === 'all') setCamera(arg);
        else if (g.players[Number(arg)]) {
          setCamera(Number(arg));
          setShown(Number(arg));
        }
      } else if (action === 'event') fireEvent(arg);
      else if (action === 'hint') {
        const i = Number(arg);
        if (g.phase !== 'race' || !g.players[i] || g.finish.includes(i)) return;
        playLab('hint');
        commit({ ...g, hints: { ...g.hints, [i]: Date.now() + config.events.hint * 1000 } });
      } else if (action === 'endRound' && ['ready', 'race'].includes(g.phase)) {
        playLab('roundOver');
        commit(endRound(g));
      }
    },
    [commit, fireEvent, startRound]
  );

  const goal = useMemo(() => (game?.maze ? distances(game.maze, goalCells(game.maze, game.settings.mode)) : null), [game?.maze, game?.settings.mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const goalRef = useRef(goal);
  goalRef.current = goal;

  // The heartbeat of the race: countdown, clock, events running out, computer players, the auto
  // camera, and telling the phones where everyone is.
  useEffect(() => {
    let lastCount = null;
    let lastTick = null;
    let nextAuto = 0;
    let nextCut = 0;
    let lastSent = 0;
    let lastSave = 0;
    const botAt = {};
    const id = setInterval(() => {
      const g = gameRef.current;
      const now = Date.now();
      if (!g) return;
      if (g.phase === 'ready') {
        const s = Math.ceil((g.startAt - now) / 1000);
        if (s <= 3 && s > 0 && s !== lastCount) playLab('count');
        lastCount = s;
        if (now >= g.startAt) {
          playLab('go');
          nextAuto = now + 1000 * rand(...config.events.autoEvery);
          commit({ ...g, phase: 'race' });
        }
      } else if (g.phase === 'race') {
        const s = Math.ceil((g.endsAt - now) / 1000);
        if (s <= 10 && s > 0 && s !== lastTick) playLab('tick');
        lastTick = s;
        if (now >= g.endsAt) {
          playLab('roundOver');
          commit(endRound(g));
          return;
        }
        if (g.event && now >= g.event.until) commit({ ...g, event: null });
        if (!nextAuto) nextAuto = now + 1000 * rand(...config.events.autoEvery);
        if (g.settings.auto && now >= nextAuto && !g.event && g.endsAt - now > 12000) {
          nextAuto = now + 1000 * rand(...config.events.autoEvery);
          fireEvent(['blackout', 'shift', 'shift', 'peek'][Math.floor(Math.random() * 4)]);
        }
        g.players.forEach((p, i) => {
          if (!p.bot || g.finish.includes(i) || now < (botAt[i] ?? 0)) return;
          const b = live.current[i];
          const to = botMove(gameRef.current.maze, goalRef.current, b);
          const step = to.x !== b.x || to.y !== b.y;
          botAt[i] = now + (step ? 560 : 420) + Math.random() * 160;
          if (step) b.seen[to.y * g.maze.n + to.x] = (b.seen[to.y * g.maze.n + to.x] ?? 0) + 1;
          move(i, to, g.rid);
        });
        // Auto camera: cut to someone about to make it, otherwise take turns.
        if (cameraRef.current === 'auto' && now >= nextCut) {
          nextCut = now + 7000;
          setShown((was) => {
            const cur = gameRef.current;
            const racing = cur.players.map((_, i) => i).filter((i) => !cur.finish.includes(i));
            if (!racing.length) return was;
            const left = (i) => goalRef.current[live.current[i].y * cur.maze.n + live.current[i].x];
            const near = racing.filter((i) => left(i) <= 7).sort((a, b) => left(a) - left(b))[0];
            if (near != null) return near;
            const after = racing.filter((i) => i > was);
            return after[0] ?? racing[0];
          });
        }
      }
      if (['ready', 'race'].includes(g.phase)) {
        if ((dirty.current && now - lastSent >= 90) || now - lastSent > 1000) {
          dirty.current = false;
          lastSent = now;
          sendLive({ r: gameRef.current.rid, p: live.current.map((p) => [p.x, p.y, p.d, p.fix]) });
        }
        if (now - lastSave > 2000) {
          lastSave = now;
          save();
        }
      }
    }, 50);
    return () => clearInterval(id);
  }, [commit, fireEvent, move, save]);

  // Phones: every player is a "team" of one on the phones.
  useEffect(() => {
    if (!HERE && buzzersWanted()) startHost();
  }, []);
  const view = publicView(game);
  const teams = game ? game.players.map((p, i) => ({ name: p.name, score: game.scores[i] })) : [];
  useEffect(() => {
    const secrets = game ? Object.fromEntries(Object.entries(game.hints).map(([i, until]) => [i, { hint: until }])) : null;
    syncGame(game?.phase ?? null, teams, 'labyrinth', view, secrets);
    dirty.current = true;
  }, [game]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setHostInfo(game ? { kind: 'labyrinth', phase: game.phase, view, camera, shown, eventReadyAt: game.eventReadyAt } : { kind: 'labyrinth', phase: 'setup' });
  }, [game, camera, shown]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => onRemote((action, arg) => act(action, arg)), [act]);
  useEffect(
    () =>
      onPlayer((i, action, arg, _name, late) => {
        if (action !== 'move' || gameRef.current?.players[i]?.bot) return;
        const cushion = (cushions.current[i] ??= new Cushion());
        move(i, arg, arg?.r, cushion.hold(late) / 1000);
      }),
    [move]
  );

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select') || e.metaKey || e.altKey || e.ctrlKey) return;
      const g = gameRef.current;
      if (!g || howTo || showPhones) return;
      const k = e.key.toLowerCase();
      const racing = ['ready', 'race'].includes(g.phase);
      if (k === 'enter' && !racing) {
        if (document.activeElement?.tagName === 'BUTTON') document.activeElement.blur();
        act('next');
      } else if (k === '?' || k === 'h') setHowTo(true);
      else if (!racing) return;
      else if (k === 'a') act('camera', 'auto');
      else if (k === '0') act('camera', 'all');
      else if (/^[1-9]$/.test(k)) act('camera', Number(k) - 1);
      else if (k === 'b') act('event', 'blackout');
      else if (k === 's') act('event', 'shift');
      else if (k === 'm') act('event', 'peek');
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [act, howTo, showPhones]);

  const racing = game && ['ready', 'race'].includes(game.phase);
  const music = !game || game.phase === 'intro' ? 'intro' : racing ? raceMusic(game.style) : null;
  const away = useAway();
  useEffect(() => (music && !away ? loopLab(music) : undefined), [music, muted, away]);

  // Demo screens
  useEffect(() => {
    if (!DEMO || gameRef.current?.phase !== 'intro') return;
    act('next');
    if (DEMO === 'over') {
      const g = gameRef.current;
      commit({ ...endRound({ ...g, finish: [2, 0, 1] }), phase: 'over', winners: [2] });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const start = (players, settings) => {
    commit(newGame(players, settings));
    // On a phone the rules only come up the first time.
    if (HERE && !firstTime('labyrinth')) act('next');
  };
  const leave = () => {
    if (!game || game.phase === 'over' || window.confirm('End this game and start over?')) commit(null);
  };
  const toggleMute = () => {
    setMuted(!muted);
    setMutedState(!muted);
  };
  const rules = game && howToSteps(game.settings);

  return (
    <div className={`app lab-app ${racing ? 'racing' : ''} ${HERE ? 'here' : ''}`}>
      {HERE && <HereBar title={config.title || 'LABYRINTH'} playing={Boolean(game)} muted={muted} onMute={toggleMute} onRules={game && game.phase !== 'intro' ? () => setHowTo(true) : null} onNew={leave} />}
      {!HERE && <header className="topbar">
        <span className="topbar-title">{config.title || 'LABYRINTH'}</span>
        <div className="row">
          <a className="btn small" href="/">
            🎮 Games
          </a>
          <button className="btn small" onClick={() => setShowPhones(true)}>
            📱 Phones{buzz.status === 'off' ? '' : ` (${buzz.phones.filter((p) => p.name).length})`}
          </button>
          <button className="btn small" onClick={toggleMute} aria-pressed={muted}>
            {muted ? '🔇 Sound off' : '🔊 Sound on'}
          </button>
          {game && game.phase !== 'intro' && (
            <button className="btn small" onClick={() => setHowTo(true)}>
              ❓ How to play
            </button>
          )}
          {racing && (
            <button className="btn small" onClick={() => window.confirm('End this round now?') && act('endRound')}>
              🏁 End round
            </button>
          )}
          {game && (
            <button className="btn small" onClick={leave}>
              New game
            </button>
          )}
        </div>
      </header>}

      {!game && HERE && <LabyrinthPhoneStart onStart={start} />}
      {!game && !HERE && <Setup onStart={start} onPhones={() => setShowPhones(true)} />}
      {game?.phase === 'intro' && <HowToPlay className="lab-howto" title="How to play Labyrinth" {...rules} startLabel="Start round 1" onStart={() => act('next')} />}
      {racing && HERE && <HerePhone screen={LabyrinthPhone} onLeave={leave} />}
      {racing && !HERE && <Race game={game} live={live} walkers={walkers} goal={goal} camera={camera} shown={shown} act={act} />}
      {game && ['round', 'over'].includes(game.phase) && <Results game={game} live={live} act={act} />}

      {howTo && rules && <HowToPlay className="lab-howto" title="How to play Labyrinth" {...rules} overlay onClose={() => setHowTo(false)} />}
      {showPhones && (
        <PhonesPanel teams={teams} onClose={() => setShowPhones(false)}>
          <HostRemoteQr
            code={buzz.code}
            remotes={buzz.remotes ?? 0}
            game="labyrinth"
            label="see the map and run the show"
            note="The host remote shows the whole map, so the host should sit this one out. Players use the code above."
          />
        </PhonesPanel>
      )}
    </div>
  );
}

// Playing right on a phone: you against computer explorers.
function LabyrinthPhoneStart({ onStart }) {
  return (
    <PhoneStart
      game="labyrinth"
      title="LABYRINTH"
      blurb="Find your way through a 3D maze before the computer explorers do."
      defaults={{ mode: 'center', bots: 2, size: 'small', style: 'switch', rounds: 3, easy: 'yes' }}
      options={() => [
        { key: 'mode', label: 'Race', choices: [['center', '🏆 To the center'], ['escape', '🚪 To get out']] },
        { key: 'bots', label: 'Computer explorers', choices: [0, 1, 2, 3, 4].map((n) => [n, n || 'None']) },
        { key: 'size', label: 'Size', choices: Object.entries(config.sizes).map(([k, v]) => [k, v.label.replace(/ \(.*/, '')]) },
        { key: 'rounds', label: 'Rounds', choices: [1, 3, 5].map((n) => [n, n]) },
        { key: 'easy', label: 'Help finding the way', choices: [['yes', 'A light over the goal'], ['no', 'None']] },
        { key: 'style', label: 'World', choices: Object.entries(STYLES).map(([k, v]) => [k, k === 'switch' ? '🔀 A new one each round' : v]) },
      ]}
      onStart={(c) =>
        onStart([{ name: 'You' }, ...BOTS.slice(0, c.bots).map((name) => ({ name, bot: true }))], {
          ...baseSettings, mode: c.mode, size: c.size, style: c.style, rounds: c.rounds, beacon: c.easy === 'yes', crumbs: true, casual: true, time: 300,
        })
      }
    />
  );
}

function howToSteps(s) {
  const out = s.mode === 'escape';
  return {
    tagline: out ? 'Everyone starts in the middle. First one out wins!' : 'Everyone starts at the edge. First one to the center wins!',
    steps: [
      { icon: '📱', title: 'Your phone is your eyes', text: HERE ? 'You see the labyrinth from the inside, without a map.' : 'You see the labyrinth from the inside. Nobody’s phone shows a map.' },
      { icon: '🕹️', title: 'Walk and turn', text: 'Hold ▲ to walk. Tap ↰ or ↱ to turn, and ↶ to turn around. A turn button lights up when there’s a way through on that side.' },
      out
        ? { icon: '🚪', title: 'Find a way out', text: `There are 8 glowing doorways in the outer wall, and any of them will do.${s.beacon ? ' Each has a green light above it.' : ''}` }
        : { icon: '🏆', title: 'Find the golden cup', text: s.beacon ? 'A golden light shines above it. Look for it over the walls!' : 'It’s in the round middle of the labyrinth. Everyone’s walk is just as long.' },
      { icon: '🌑', title: 'Watch out', text: `The lights can go out, the walls can move, and now and then the map flashes up${HERE ? '' : ' on the TV'}.` },
      { icon: '⏱', title: 'Beat the clock', text: s.casual ? 'Everyone keeps the full time, even after the first player makes it. The sooner you finish, the more points.' : `When the first player makes it, everyone else has ${config.afterFirst} seconds left. The sooner you finish, the more points.` },
      ...(HERE ? [] : [{ icon: '📺', title: 'Watching?', text: 'The TV shows the race through the players’ eyes. The host picks whose.' }]),
    ],
    tips: [s.crumbs ? 'Dots on the ground show where you’ve already been.' : 'Remember your way: there are no tracks to follow back.', `${{ hedge: 'Flower', candy: 'Lollipop', switch: 'Flower, banner and lollipop' }[s.style] ?? 'Banner'} colors tell you which corner of the labyrinth you’re in.`],
  };
}

// ---------------------------------------------------------------- the race

function Race({ game, live, walkers, goal, camera, shown, act }) {
  const canvasRef = useRef(null);
  const [no3d, setNo3d] = useState(null); // or why there's no 3D
  const now = useNow(200);
  const latest = useRef({});
  const split = camera === 'all' && game.players.length > 1;
  latest.current = { game, split, shown };

  useEffect(() => {
    const canvas = canvasRef.current;
    const { stage, why } = start3D(canvas, () => new Stage(canvas));
    if (!stage) {
      setNo3d(why);
      return undefined;
    }
    const unwatch = watch3D(stage, setNo3d);
    let raf = 0;
    let last = performance.now();
    let rid = null;
    let open = null;
    const frame = (t) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.25, (t - last) / 1000);
      last = t;
      const { game: g, split: all, shown: who } = latest.current;
      if (rid !== g.rid) {
        rid = g.rid;
        open = g.maze.open;
        stage.dark = stage.darkTo = 0;
        stage.load({ maze: g.maze, style: g.style, mode: g.settings.mode, beacon: g.settings.beacon, players: g.players });
        if (g.settings.crumbs) live.current.forEach((p, i) => p.path.forEach(([x, y]) => stage.addCrumb(i, x, y)));
      }
      if (open !== g.maze.open) {
        open = g.maze.open;
        stage.setMaze(g.maze);
      }
      stage.darkTo = g.event?.type === 'blackout' ? 1 : 0;
      const ws = walkers.current;
      ws.forEach((w, i) => {
        if (g.finish.includes(i) && !w.busy) w.face(...finishView(g.maze, g.settings.mode, w.x, w.y));
        w.update(dt);
        if (g.settings.crumbs) stage.addCrumb(i, w.x, w.y);
      });
      stage.tick(dt, ws);
      if (g.event?.type === 'peek') return; // the map covers the view
      stage.draw(all ? ws.map((walker, me) => ({ walker, me })) : [{ walker: ws[who] ?? ws[0], me: ws[who] ? who : 0 }]);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      unwatch();
      stage.dispose();
    };
  }, [live, walkers]);

  const getLive = useCallback(() => live.current, [live]);
  const toStart = game.startAt - now;
  const left = Math.max(0, game.endsAt - now);
  const table = standings(goal, game.maze.n, live.current, game.finish);
  const peek = game.event?.type === 'peek';
  const cols = splitCols(game.players.length);
  const p = game.players[shown] ?? game.players[0];
  return (
    <div className="lab-stage">
      <canvas ref={canvasRef} className="lab-canvas" />
      {no3d != null && <div className="lab-broken">This browser isn’t drawing 3D right now, but the phones still work. {bringBack3D(no3d)}</div>}
      {peek && (
        <div className="lab-peek">
          <MapView maze={game.maze} style={game.style} mode={game.settings.mode} players={game.players} getLive={getLive} />
        </div>
      )}
      {!peek && split && (
        <div className="lab-split" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${Math.ceil(game.players.length / cols)}, 1fr)` }}>
          {game.players.map((q, i) => (
            <div key={i}>
              <span className="lab-name" style={{ '--me': q.color }}>
                {q.name}
                {game.finish.includes(i) && ' 🏁'}
              </span>
            </div>
          ))}
        </div>
      )}
      {!peek && !split && (
        <div className="lab-name big" key={shown} style={{ '--me': p.color }}>
          {p.name}
          {game.finish.includes(shown) && ' made it! 🏁'}
        </div>
      )}
      <div className={`lab-clock ${left < 15000 ? 'low' : ''}`}>
        <small>
          Round {game.round} of {game.settings.rounds}
        </small>
        {toStart > 0 ? secs(game.settings.time * 1000) : secs(left)}
      </div>
      <ol className="lab-progress" aria-label="How close everyone is">
        {table.map(({ i, left: d }, k) => {
          const q = game.players[i];
          const done = game.finish.includes(i);
          const share = done ? 1 : Math.max(0.03, Math.min(0.97, 1 - d / (game.far + 4)));
          return (
            <li key={i} className={!split && shown === i ? 'on' : ''} style={{ '--me': q.color }}>
              <button onClick={() => act('camera', i)} title={`Show ${q.name}`}>
                <span>
                  {done ? medal(k) : ''} {q.name}
                </span>
                <em>
                  <i style={{ width: `${share * 100}%` }} />
                </em>
              </button>
            </li>
          );
        })}
      </ol>
      {toStart > 0 && (
        <div className="lab-count">
          <b key={Math.ceil(toStart / 1000)}>{toStart > 3000 ? MODES[game.settings.mode] : Math.ceil(toStart / 1000)}</b>
        </div>
      )}
      {toStart <= 0 && toStart > -900 && (
        <div className="lab-count">
          <b>GO!</b>
        </div>
      )}
      {game.event && (
        <div className={`lab-banner ${game.event.type}`}>
          {EVENTS[game.event.type].icon} {EVENTS[game.event.type].tv} {peek && Math.max(1, Math.ceil((game.event.until - now) / 1000))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- after a round

function Results({ game, live, act }) {
  const over = game.phase === 'over';
  const replay = useMemo(() => live.current.map((p) => p.path), [game.rid]); // eslint-disable-line react-hooks/exhaustive-deps
  const order = game.players.map((_, i) => i).sort((a, b) => game.scores[b] - game.scores[a]);
  const byRound = [...game.finish, ...game.players.map((_, i) => i).filter((i) => !game.finish.includes(i))];
  const last = game.round >= game.settings.rounds;
  return (
    <div className="lab-results">
      {over && <Celebration duration={12000} sound />}
      <div className="lab-results-map">
        <h2>The way everyone went</h2>
        <MapView maze={game.maze} style={game.style} mode={game.settings.mode} players={game.players} replay={replay} names={false} />
      </div>
      <div className="lab-results-side">
        <h1>{over ? `${winLine(game.winners.map((i) => game.players[i].name))} 🏆` : `Round ${game.round}`}</h1>
        <ol className="lab-table">
          {(over ? order : byRound).map((i, k) => (
            <li key={i} style={{ '--me': game.players[i].color }}>
              <span>
                <i className="lab-dot" /> {over ? medal(k) : game.finish.includes(i) ? medal(k) : '🌀'} {game.players[i].name}
              </span>
              {!over && <span className="lab-time">{game.times[i] != null ? `${(game.times[i] / 1000).toFixed(1)}s` : 'still lost'}</span>}
              {!over && <span className="lab-plus">+{game.gained[i]}</span>}
              <b>{game.scores[i]}</b>
            </li>
          ))}
        </ol>
        <button className="btn primary lab-next" onClick={() => act('next')}>
          {over ? 'Play again' : last ? 'Final results' : 'Next round'}
          {!HERE && ' (Enter)'}
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- setup

function loadSettings() {
  try {
    return { ...baseSettings, ...JSON.parse(localStorage.getItem(SETTINGS_KEY)) };
  } catch {
    return baseSettings;
  }
}

function Setup({ onStart, onPhones }) {
  const [s, setS] = useState(loadSettings);
  const set = (patch) =>
    setS((old) => {
      const next = { ...old, ...patch };
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  const [bots, setBots] = useState([]);
  const host = useBuzzHost();
  const phones = phoneNames(host).slice(0, MAX_PLAYERS);
  const computer = bots.slice(0, MAX_PLAYERS - phones.length);
  const pick = (label, key, options) => (
    <label className="lab-option">
      <span>{label}</span>
      <select value={String(s[key])} onChange={(e) => set({ [key]: options.find(([v]) => String(v) === e.target.value)[0] })}>
        {options.map(([v, text]) => (
          <option key={v} value={String(v)}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
  const check = (label, key) => (
    <label className="lab-option check">
      <input type="checkbox" checked={s[key]} onChange={(e) => set({ [key]: e.target.checked })} />
      <span>{label}</span>
    </label>
  );
  return (
    <form
      className="setup lab-setup"
      onSubmit={(e) => {
        e.preventDefault();
        if (phones.length) onStart([...phones.map((name) => ({ name })), ...computer.map((name) => ({ name, bot: true }))], s);
      }}
    >
      <h1 className="logo lab-logo">LABYRINTH</h1>
      <p className="lab-tagline">Your phone is your eyes. Find your way.</p>

      <div className="lab-modes" role="radiogroup" aria-label="How to play">
        {[
          ['center', '🏆 Race to the center', 'Everyone starts at the edge'],
          ['escape', '🚪 Race to get out', 'Everyone starts in the middle'],
        ].map(([k, title, text]) => (
          <button key={k} type="button" role="radio" aria-checked={s.mode === k} className={`lab-mode ${s.mode === k ? 'on' : ''}`} onClick={() => set({ mode: k })}>
            <b>{title}</b>
            <span>{text}</span>
          </button>
        ))}
      </div>

      <h2>Who's playing?</h2>
      {host.status === 'off' ? (
        <button
          type="button"
          className="btn"
          onClick={() => {
            startHost();
            onPhones();
          }}
        >
          📱 Let players join from their phones
        </button>
      ) : (
        <p className="muted">
          📱 Players join by scanning the QR code{host.code && host.status === 'ready' && <> (game code {host.code})</>}.{' '}
          <button type="button" className="link-btn" onClick={onPhones}>
            Show QR code
          </button>
        </p>
      )}
      <RemovedPhones />
      {phones.map((n, i) => (
        <div className="team-row" key={n}>
          <span className="phone-player" style={{ '--me': COLORS[i] }}>
            <i className="lab-dot" /> {n}
          </span>
          <button type="button" className="btn small" onClick={() => removePhone(n)} aria-label={`Remove ${n}`}>
            ✕
          </button>
        </div>
      ))}
      {computer.map((n, i) => (
        <div className="team-row" key={n}>
          <span className="phone-player" style={{ '--me': COLORS[phones.length + i] }}>
            <i className="lab-dot" /> {n}
          </span>
          <button type="button" className="btn small" onClick={() => setBots(bots.filter((b) => b !== n))} aria-label={`Remove ${n}`}>
            ✕
          </button>
        </div>
      ))}
      {bots.length < BOTS.length && phones.length + bots.length < MAX_PLAYERS && (
        <button type="button" className="btn small" onClick={() => setBots([...bots, BOTS.find((b) => !bots.includes(b))])}>
          + Add a computer player
        </button>
      )}

      <div className="lab-options">
        {pick('World', 'style', Object.entries(STYLES))}
        {pick('Size', 'size', Object.entries(config.sizes).map(([k, v]) => [k, v.label]))}
        {pick('Rounds', 'rounds', config.roundOptions.map((n) => [n, String(n)]))}
        {pick('Time limit', 'time', config.timeOptions.map((n) => [n, `${n / 60} minutes`]))}
        {check(s.mode === 'escape' ? 'Lights above the exits (easier)' : 'Golden light above the center (easier)', 'beacon')}
        {check('Dots show where you’ve been (easier)', 'crumbs')}
        {check(`Casual: the clock doesn’t drop to ${config.afterFirst} seconds when the first player makes it`, 'casual')}
        {check('Surprises happen on their own (the host can always set them off)', 'auto')}
      </div>
      <button type="submit" className="btn primary" disabled={!phones.length}>
        Next: how to play ▶
      </button>
      {!phones.length && <p className="muted">At least one phone needs to join, because each player walks with their phone.</p>}
      <p className="muted lab-keys">
        Host keys: <b>1–9</b> show a player · <b>A</b> auto camera · <b>0</b> everyone · <b>B</b> lights out · <b>S</b> move the walls · <b>M</b> map · <b>?</b> how to play
      </p>
    </form>
  );
}
