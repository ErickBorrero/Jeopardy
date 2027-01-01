// Battleship on the TV. The rules are in game.js and the 3D world in world.js; this file runs the
// game (orders from the phones, the clock, the computer captains, the camera) and draws the screens.
//
// Host keys:  Enter: next step · F: fire for whoever everyone is waiting for · C: action camera on / off · ?: how to play
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import config from './config.json';
import { COLORS, MAX_SIDES, PAIR, POWERS, SPECIALS, alive, allAtOnce, area, fleetFor, flyMs, isKids, lastChance, leadMs, mayFire, oceanFor, pairName, pairsOf, playAgain, publicView, reduce, salvoFor, same, scorchedAt, scorchedNow, secretFor, shares, shipCells, shotsLeft, showMs, sizesFor, startGame, waitingFor } from './game.js';
import { botOrder } from './bots.js';
import useStage from './useStage.js';
import PairPicker, { useSeats } from './PairPicker.jsx';
import { SEAS } from './sea.js';
import { loopShip, playShip, sameSong } from './sounds.js';
import { Clock, FlatNote, FleetIcons, News, accuracy, atStake, howTo, outcome, sidesSoFar, useLanded, waitingLine } from './parts.jsx';
import { isMuted, playSound, setMuted } from '../../shared/sounds.js';
import { buzzersWanted, onPlayer, onRemote, pieceOf, piecesFor, pretendPhones, removePhone, setHostInfo, setPhoneTeams, startHost, syncGame, syncSecrets, useBuzzHost } from '../../shared/phones/host.js';
import { playerColors } from '../../shared/phones/pawns.js';
import PhonesPanel from '../../shared/components/PhonesPanel.jsx';
import HowToPlay from '../../shared/components/HowToPlay.jsx';
import Celebration from '../../shared/components/Celebration.jsx';
import TeamPicker, { RemovedPhones, membersOf, normName, phoneNames, phoneTeamsOf } from '../../shared/components/TeamPicker.jsx';
import HereBar from '../../shared/components/HereBar.jsx';
import HerePhone from '../../shared/components/HerePhone.jsx';
import PhoneStart from '../../shared/components/PhoneStart.jsx';
import { HERE, firstTime, saveKey, useAway } from '../../shared/play.js';
import BattleshipPhone from './Phone.jsx';
import './battleship.css';

const SAVE_KEY = saveKey('battleship-save-v1');
const SETTINGS_KEY = 'battleship-settings-v1';
const CAMERA_KEY = 'battleship-camera';
const BOTS = ['🤖 Admiral Byte', '🤖 Captain Chip', '🤖 Commander Bolt', '🤖 Skipper Dot', '🤖 Ensign Pixel'];

// Test shortcuts: /?game=battleship&demo=place | battle | ffa | teams | pairs | scorched | last | gang | over (computer captains only).
// demo=scorched: two fleets are left, and one has its Scorched Earth. demo=last: that one is sunk before it could fire it.
// Both with &who=pairs or &who=teams as well: then it's the first pair's or the first team's, and the others have more ships left.
// demo=gang: three captains have just fired at the same fleet, which gets a free special for it. With &play=phone, that one is
// you in all three.
// demo=teams: two teams of three, everybody at once. demo=pairs: twelve people in teams of two. With &play=phone, you're one of
// them, and the computer plays the others.
// demo=setup: the setup screen of teams of two, with eleven people who aren't really there.
// Add &sea=0, 1 or 2 (day, sunset, moonlight), &level=kids, &flat=1 (the board without 3D). A demo game is never saved.
const PARAMS = new URLSearchParams(window.location.search);
const DEMO = PARAMS.get('demo');

const baseSettings = { who: 'duel', level: 'regular', powers: true, scorched: false, turnsFor: { duel: 'one', teams: 'all', pairs: 'all', ffa: 'all' }, time: 0, size: 'auto', sea: 'switch', skill: 'normal' };
// What a game needs from the setup screen's choices.
const rulesOf = (s) => ({ who: s.who, level: s.level, powers: s.powers, scorched: Boolean(s.scorched), turns: s.turnsFor?.[s.who] ?? 'one', time: s.time, size: s.size, seaChoice: s.sea, skill: s.skill, solo: HERE });
const seaNow = (choice) => (Number.isInteger(choice) ? choice : Math.floor(Math.random() * SEAS.length));

function demoGame() {
  const count = DEMO === 'ffa' ? 4 : 2;
  const level = PARAMS.get('level') === 'kids' ? 'kids' : 'regular';
  let g = startGame({ sides: BOTS.slice(0, count).map((name) => ({ name, bot: true })), settings: rulesOf({ ...baseSettings, who: count > 2 ? 'ffa' : 'duel', level }), sea: Number(PARAMS.get('sea') ?? 0) });
  if (DEMO === 'howto') return g;
  g = reduce(g, { type: 'begin' });
  if (DEMO === 'place') return { ...g, phase: 'place', round: 0, sides: g.sides.map((s, i) => ({ ...s, ready: i === 0 })) };
  for (let k = 0; k < (DEMO === 'over' ? 9999 : 24) && g.phase !== 'over'; k++) {
    for (const i of waitingFor(g)) g = reduce(g, { type: 'order', side: i, ...botOrder(g, i, 'hard') });
    g = reduce(reduce(g, { type: 'land' }), { type: 'next' });
  }
  return g;
}

// Two teams of three, or twelve people in pairs.
const LAST_DEMO = ['scorched', 'last'].includes(DEMO);
const DEMO_TEAMS = ['teams', 'pairs'].find((who) => who === (LAST_DEMO ? PARAMS.get('who') : DEMO));
const PRETEND = DEMO_TEAMS && HERE ? ['Dad', 'Ana'] : []; // your teammates, played by the computer
function teamsOfDemo() {
  const me = HERE ? 'You' : 'Mom';
  const pairs = [[me, 'Dad'], ['Leo', 'Zoe'], ['Sam', 'Kim'], ['Grandma', 'Grandpa'], ['Tom', 'Amy'], ['Eva', 'Ben']];
  return DEMO_TEAMS === 'pairs' ? pairs.map((members, i) => ({ name: pairName(members), members, bot: i > 0 || !HERE })) : [{ name: 'Blue Fleet', members: [me, 'Dad', 'Ana'], bot: !HERE }, { name: 'Red Fleet', members: ['Leo', 'Zoe', 'Sam'], bot: true }];
}
// A few rounds into the battle.
function teamsDemo() {
  const level = PARAMS.get('level') === 'kids' ? 'kids' : 'regular';
  let g = startGame({ sides: teamsOfDemo(), settings: rulesOf({ ...baseSettings, who: DEMO_TEAMS, level, scorched: true }), sea: Number(PARAMS.get('sea') ?? 0) });
  g = { ...g, sides: g.sides.map((s) => ({ ...s, ready: true })) };
  g = reduce({ ...g, phase: 'land', volley: { lost: [], shots: [] } }, { type: 'next' });
  for (let k = 0; k < (DEMO_TEAMS === 'pairs' ? 12 : 6) && g.phase !== 'over'; k++) {
    while (g.phase === 'aim') {
      const i = waitingFor(g)[0];
      g = reduce(g, { type: 'order', side: i, ...botOrder(g, i), by: Object.keys(shares(g, i))[0] });
    }
    g = reduce(reduce(g, { type: 'land' }), { type: 'next' });
  }
  return g;
}

// The last two fleets: the first one has one square left and its Scorched Earth, and all that's left of the other one is half
// a patrol boat. sunk: a missile is on its way to that last square. Otherwise it's the first one's turn.
// With teams, the others have two ships left. They fire all at once, so nothing can be on its way yet: sunk is sunk already.
function scorchedDemo(sunk) {
  const level = PARAMS.get('level') === 'kids' ? 'kids' : 'regular';
  const names = DEMO_TEAMS ? teamsOfDemo() : HERE ? [{ name: 'You' }, { name: BOTS[0], bot: true }] : BOTS.slice(0, 2).map((name) => ({ name, bot: true }));
  const g = startGame({ sides: names, settings: rulesOf({ ...baseSettings, who: DEMO_TEAMS ?? 'duel', level, scorched: true }), sea: Number(PARAMS.get('sea') ?? 0) });
  const cellsOf = (ships) => ships.flatMap((x) => shipCells(x, g.n));
  const last = g.sides.map((s) => cellsOf(s.ships.slice(-1))[0]);
  const sides = g.sides.map((s, i) => {
    const left = !DEMO_TEAMS ? [last[i]] : i ? cellsOf(s.ships.slice(-2)) : sunk ? [] : [last[i]];
    const hits = cellsOf(s.ships).filter((c) => !left.includes(c));
    return { ...s, ready: true, shots: [...s.shots].map((x, c) => (hits.includes(c) ? 'h' : x)).join(''), ...(i === 0 ? { scorched: true, powers: { ...s.powers, scorched: 1 } } : {}), ...(left.length ? {} : { out: 19 }) };
  });
  const ready = { ...g, sides, phase: 'aim', round: 20, turn: sunk ? 1 : 0 };
  if (!sunk) return ready;
  return DEMO_TEAMS ? { ...ready, parting: [0] } : reduce(ready, { type: 'order', side: 1, to: 0, cell: last[0] });
}

// Four fleets, early on, and three of them have just fired at the first one.
function gangDemo() {
  const names = [HERE ? { name: 'You' } : { name: BOTS[3], bot: true }, ...BOTS.slice(0, 3).map((name) => ({ name, bot: true }))];
  const g = startGame({ sides: names, settings: rulesOf({ ...baseSettings, who: 'ffa', level: PARAMS.get('level') === 'kids' ? 'kids' : 'regular' }), sea: Number(PARAMS.get('sea') ?? 0) });
  const ready = { ...g, sides: g.sides.map((s) => ({ ...s, ready: true })), phase: 'aim', round: 5 };
  return g.sides.reduce((x, _, side) => reduce(x, { type: 'order', side, to: side ? 0 : 1, cell: side * 2 }), ready);
}

function loadSaved() {
  if (DEMO === 'setup') return null;
  if (DEMO === 'gang') return gangDemo();
  if (LAST_DEMO) return scorchedDemo(DEMO === 'last');
  if (DEMO_TEAMS) return teamsDemo();
  if (DEMO) return demoGame();
  try {
    const g = JSON.parse(localStorage.getItem(SAVE_KEY));
    return g?.v === 1 && g.sides?.length ? g : null;
  } catch {
    return null;
  }
}

// Bombs all the way across: a boom for every hit, and a splash here and there.
function scorchedSounds(g, shot, lead) {
  const line = area(g.n, shot.kind, shot.cell, shot.dir);
  const steps = {};
  shot.cells.forEach(([c, hit]) => {
    const at = scorchedAt(g.n, line.indexOf(c));
    steps[at] = steps[at] || Boolean(hit);
  });
  Object.entries(steps).forEach(([at, hit], i) => (hit || i % 3 === 0) && playShip(hit ? 'explosion' : 'splash', lead - (1 - Number(at)) * config.scorchedSeconds * 1000));
}

function soundsFor(prev, next) {
  if (next.phase === 'place' && next.sides.some((s, i) => s.ready && !prev.sides[i].ready)) playShip('fleetReady');
  if (prev.phase === 'place' && next.phase === 'aim') return playShip('battleStations');
  if (next.phase === 'aim' && prev.phase === 'land' && (next.settings.turns !== 'all' || lastChance(next) != null)) return playShip('turn');
  if (next.phase === 'fly' && prev.phase !== 'fly') {
    next.volley.shots.forEach((s, k) => playShip({ shot: 'launch', bomb: 'bomb', torpedo: 'torpedo', radar: 'radar', scorched: 'scorched' }[s.kind], next.volley.salvo ? leadMs(next.volley, k) - (s.kind === 'scorched' ? config.scorchedSeconds * 1000 : 0) : k * 130));
    return;
  }
  if (next.phase === 'land' && prev.phase === 'fly') {
    next.volley.shots.forEach((s, k) => {
      if (s.kind === 'radar') return;
      const lead = leadMs(next.volley, k);
      const hit = s.cells.some(([, h]) => h);
      if (s.kind === 'scorched') scorchedSounds(next, s, lead);
      else playShip(hit ? 'explosion' : 'splash', lead);
      if (s.sunk.length) playShip('sunk', lead + 380);
    });
    if (next.volley.lost.length) playShip('fleetLost', leadMs(next.volley, next.volley.shots.length - 1) + 2300);
    if (next.volley.refresh) playShip('refresh', leadMs(next.volley, next.volley.shots.length - 1) + 1500);
    return;
  }
  if (next.phase === 'over' && prev.phase !== 'over' && next.winners.length) {
    // On a phone, losing to the computer doesn't get a cheer.
    if (HERE && !next.winners.includes(0)) return;
    playSound('fanfare');
    playShip('winner');
  }
}

export default function BattleshipApp() {
  const [game, setGame] = useState(loadSaved);
  const gameRef = useRef(game);
  const [muted, setMutedState] = useState(isMuted());
  const [action, setAction] = useState(() => localStorage.getItem(CAMERA_KEY) !== '0');
  const [showPhones, setShowPhones] = useState(false);
  const [rules, setRules] = useState(false);
  const buzz = useBuzzHost();
  const onlineRef = useRef([]); // the names of the phones that are connected

  const put = useCallback((next) => {
    gameRef.current = next;
    setGame(next);
  }, []);
  const dispatch = useCallback(
    (a) => {
      const prev = gameRef.current;
      if (!prev) return;
      const next = reduce(prev, a);
      if (next === prev) return;
      soundsFor(prev, next);
      put(next);
    },
    [put]
  );
  const again = useCallback(() => {
    const g = gameRef.current;
    if (!g) return;
    const next = playAgain(g);
    put(reduce(Number.isInteger(g.settings.seaChoice) ? { ...next, sea: g.sea } : next, { type: 'begin' }));
  }, [put]);

  // Every button, key and remote press goes through here.
  const act = useCallback(
    (name, arg) => {
      const g = gameRef.current;
      if (!g) return;
      if (name === 'next') {
        if (g.phase === 'howto') dispatch({ type: 'begin' });
        else if (g.phase === 'over') again();
      } else if (name === 'auto' && g.sides[arg?.side] && typeof arg.by === 'string') {
        // Whole teams at once: only for this one player.
        const [by, shots] = Object.entries(shares(g, arg.side, HERE ? null : onlineRef.current)).find(([m]) => same(m, arg.by)) ?? [];
        if (by) dispatch({ type: 'auto', side: arg.side, by, shots });
      } else if (name === 'auto') dispatch({ type: 'auto', side: Number.isInteger(arg) ? arg : null });
      else if (name === 'end') dispatch({ type: 'end' });
    },
    [again, dispatch]
  );
  const toggleAction = useCallback(
    () =>
      setAction((on) => {
        localStorage.setItem(CAMERA_KEY, on ? '0' : '1');
        return !on;
      }),
    []
  );

  // Save after every change so a refresh picks up where you left off.
  useEffect(() => {
    if (DEMO) return;
    try {
      if (game) localStorage.setItem(SAVE_KEY, JSON.stringify(game));
      else localStorage.removeItem(SAVE_KEY);
    } catch {
      /* storage unavailable */
    }
  }, [game]);

  // The missiles fly, land, and it's the next turn.
  const volleyId = game?.volley?.id;
  useEffect(() => {
    if (game?.phase === 'fly') {
      const id = setTimeout(() => dispatch({ type: 'land' }), flyMs(game.volley));
      return () => clearTimeout(id);
    }
    if (game?.phase === 'land') {
      const id = setTimeout(() => dispatch({ type: 'next' }), showMs(game.volley));
      return () => clearTimeout(id);
    }
    return undefined;
  }, [game?.id, game?.phase, volleyId, dispatch]); // eslint-disable-line react-hooks/exhaustive-deps

  // Computer captains take a moment to think.
  const orderCount = game ? Object.keys(game.orders).length : 0;
  useEffect(() => {
    if (game?.phase !== 'aim') return undefined;
    const timers = waitingFor(game)
      .filter((i) => game.sides[i].bot || (i === 0 && PRETEND.length))
      .flatMap((i) => Array.from({ length: shotsLeft(game, i) }, () => i))
      .map((i) =>
        setTimeout(() => {
          const g = gameRef.current;
          if (g?.phase !== 'aim' || g.id !== game.id || !waitingFor(g).includes(i)) return;
          const { bot } = g.sides[i];
          const by = Object.keys(shares(g, i)).find((m) => bot || PRETEND.includes(m)) ?? null;
          // Your pretend teammates leave Scorched Earth to you.
          const yours = !bot && scorchedNow(g, i) && { ...g, sides: g.sides.map((s, k) => (k === i ? { ...s, powers: { ...s.powers, scorched: 0 } } : s)) };
          if (by || bot) dispatch({ type: 'order', side: i, ...botOrder(yours || g, i, g.settings.skill), by });
        }, 900 + Math.random() * 1300)
      );
    return () => timers.forEach(clearTimeout);
  }, [game?.id, game?.phase, game?.round, dispatch]); // eslint-disable-line react-hooks/exhaustive-deps

  // The clock, when there is one.
  useEffect(() => {
    if (game?.phase !== 'aim' || !game.endsAt) return undefined;
    let last = null;
    const id = setInterval(() => {
      const s = Math.ceil((game.endsAt - Date.now()) / 1000);
      if (s <= 0) {
        clearInterval(id);
        playShip('timeUp');
        dispatch({ type: 'auto' });
      } else if (s <= 5 && s !== last) {
        last = s;
        playShip('tick');
      }
    }, 150);
    return () => clearInterval(id);
  }, [game?.phase, game?.endsAt, dispatch]);

  // Phones: each side is a "team", and each phone only gets its own side's ships.
  useEffect(() => {
    if (DEMO === 'setup') pretendPhones(['Mom', 'Dad', 'Leo', 'Zoe', 'Sam', 'Kim', 'Grandma', 'Grandpa', 'Tom', 'Amy', 'Eva'], 'DEMO');
    else if (!HERE && buzzersWanted()) startHost();
  }, []);
  const onlineKey = buzz.phones.filter((p) => p.team != null && p.name).map((p) => `${p.team}:${normName(p.name)}`).sort().join('|');
  const online = useMemo(() => (onlineKey ? onlineKey.split('|').map((k) => k.slice(k.indexOf(':') + 1)) : []), [onlineKey]);
  onlineRef.current = online;
  // Whole teams at once: somebody who comes to a team later, or picks the other one on their phone, fires for it. Right after
  // a new game starts, the phones may still be on their old teams: then only people who aren't in either one count.
  const lastGame = useRef(null);
  useEffect(() => {
    const started = lastGame.current === game?.id;
    lastGame.current = game?.id;
    if (!game?.salvo) return;
    buzz.phones.forEach((p) => {
      if (p.team != null && p.name && (started || !game.sides.some((s) => s.members.some((m) => same(m, p.name))))) dispatch({ type: 'join', side: p.team, name: p.name });
    });
  }, [game?.id, onlineKey, dispatch]); // eslint-disable-line react-hooks/exhaustive-deps
  // The same view as before when nothing in it has changed. A teammate who moves their aim changes something every second,
  // and only for the rest of their team: with twelve phones the others shouldn't hear about it every time.
  const lastView = useRef({ text: null, view: null });
  const view = useMemo(() => {
    const next = publicView(game, HERE || DEMO_TEAMS ? null : online);
    const text = JSON.stringify(next);
    if (text !== lastView.current.text) lastView.current = { text, view: next };
    return lastView.current.view;
  }, [game, online]);
  const teams = game ? game.sides.map((s) => ({ name: s.name, score: game.series[s.name] ?? 0 })) : [];
  const secrets = () => game && Object.fromEntries(game.sides.map((s, i) => [i, s.bot ? null : ({ kids }) => secretFor(game, i, kids)]));
  useEffect(() => {
    if (!HERE) setPhoneTeams(game && view.teams ? phoneTeamsOf(game.sides) : null);
    syncGame(game?.phase ?? null, teams, 'battleship', view, secrets());
    setHostInfo({ kind: 'battleship', view });
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => syncSecrets(secrets()), [game]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => onRemote((name, arg) => act(name, arg)), [act]);
  useEffect(
    () =>
      onPlayer((side, name, arg) => {
        const g = gameRef.current;
        if (!g || !arg || g.sides[side]?.bot) return;
        if (name === 'place') dispatch({ type: 'place', side, ships: arg.ships });
        else if (name === 'ready') {
          if (arg.ships) dispatch({ type: 'place', side, ships: arg.ships });
          dispatch({ type: 'ready', side, on: arg.on !== false });
        } else if (name === 'refill') dispatch({ type: 'refill', side, kind: arg.kind });
        else if (name === 'point') dispatch({ type: 'point', side, name: arg.by, to: arg.to, cell: arg.cell });
        else if (name === 'order') {
          // On a team, only the one whose turn it is can fire, or everybody who still has a shot. Scorched Earth: whoever is first.
          if (!mayFire(g, side, arg.by, arg.kind, HERE ? null : onlineRef.current)) return;
          dispatch({ type: 'order', side, to: arg.to, kind: arg.kind, cell: arg.cell, dir: arg.dir, by: typeof arg.by === 'string' ? arg.by.slice(0, 20) : null });
        }
      }),
    [dispatch]
  );

  // Keyboard shortcuts for the host.
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select') || e.metaKey || e.altKey || e.ctrlKey || e.repeat) return;
      const g = gameRef.current;
      if (!g || showPhones || rules) return;
      const k = e.key.toLowerCase();
      if (k === 'enter' && ['howto', 'over'].includes(g.phase)) {
        if (document.activeElement?.tagName === 'BUTTON') document.activeElement.blur();
        act('next');
      } else if (k === 'f' && g.phase === 'aim') act('auto');
      else if (k === 'c') toggleAction();
      else if (k === '?' || k === 'h') setRules(true);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [act, rules, showPhones, toggleAction]);

  const phase = game?.phase;
  const playing = game && phase !== 'howto';
  const music = !game || phase === 'howto' ? 'intro' : phase === 'place' ? 'placeMusic' : phase === 'over' ? null : 'battle';
  // The same song on both screens keeps playing from one to the next.
  const song = music === 'intro' && sameSong('intro', 'placeMusic') ? 'placeMusic' : music;
  const away = useAway();
  useEffect(() => (song && !away ? loopShip(song) : undefined), [song, muted, away]);

  const begin = (sides, settings) => {
    const g = startGame({ sides, settings: rulesOf(settings), sea: seaNow(settings.sea) });
    // On a phone the rules only come up the first time.
    put(HERE && !firstTime('battleship') ? reduce(g, { type: 'begin' }) : g);
  };
  const leave = () => {
    if (!game || ['over', 'howto'].includes(game.phase) || window.confirm('End this game and start over?')) put(null);
  };
  const toggleMute = () => {
    setMuted(!muted);
    setMutedState(!muted);
  };
  const how = view && howTo(view);

  return (
    <div className={`app bs-app ${playing ? 'playing' : ''} ${HERE ? 'here' : ''}`}>
      {HERE && <HereBar title={config.title} playing={Boolean(game)} muted={muted} onMute={toggleMute} onRules={playing ? () => setRules(true) : null} onNew={leave} />}
      {!HERE && (
        <header className="topbar">
          <span className="topbar-title">{config.title}</span>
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
            {playing && (
              <button className="btn small" onClick={toggleAction} aria-pressed={action} title="The camera flies in for every shot (C)">
                {action ? '🎬 Action camera on' : '🎬 Action camera off'}
              </button>
            )}
            {playing && (
              <button className="btn small" onClick={() => setRules(true)}>
                ❓ Rules
              </button>
            )}
            {playing && phase !== 'over' && (
              <button className="btn small" onClick={() => window.confirm('End the battle now?') && act('end')}>
                🏁 End battle
              </button>
            )}
            {game && (
              <button className="btn small" onClick={leave}>
                New game
              </button>
            )}
          </div>
        </header>
      )}

      {!game && HERE && <BattleshipPhoneStart onStart={begin} />}
      {!game && !HERE && <Setup onStart={begin} onPhones={() => setShowPhones(true)} />}
      {phase === 'howto' && <HowToPlay className="bs-howto" {...how} startLabel="Hide your ships" onStart={() => act('next')} />}
      {playing && HERE && <HerePhone screen={BattleshipPhone} onAgain={again} onNew={leave} />}
      {playing && !HERE && <Battle view={view} action={action} act={act} onNew={leave} />}

      {rules && how && <HowToPlay className="bs-howto" {...how} overlay onClose={() => setRules(false)} />}
      {showPhones && (
        <PhonesPanel game="battleship" teams={teams} onClose={() => setShowPhones(false)} />
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the battle on the TV

// The part of the TV to keep clear of the oceans: names on top, the banner (or the winner) below.
const padFor = (view) => ({ top: view.sides.length === 4 ? 0.02 : 0.1, right: 0.02, bottom: view.phase === 'over' ? 0.34 : view.settings.turns === 'all' ? 0.16 : 0.12, left: 0.02 });

function Battle({ view, action, act, onNew }) {
  const canvasRef = useRef(null);
  const plates = useRef([]);
  const latest = useRef({});
  const drawn = useRef(null);
  const phaseAt = useRef({ key: '', at: 0 });
  const key = `${view.id}-${view.phase}-${view.volley?.id}`;
  if (phaseAt.current.key !== key) phaseAt.current = { key, at: performance.now() };
  latest.current = { view, action };

  // Where the camera should be: over everything, or right where the shot lands.
  const direct = (stage, v) => {
    const all = { kind: 'all', pad: padFor(v), lit: v.phase !== 'aim' ? null : v.parting.length ? alive(v) : v.settings.turns !== 'all' ? alive(v).filter((i) => i !== v.turn) : null, speed: 2.2 };
    if (!latest.current.action || !v.volley || !['fly', 'land'].includes(v.phase)) return all;
    const since = (performance.now() - phaseAt.current.at) / 1000;
    const { shots } = v.volley;
    // A ship going down gets the camera, whoever sank it.
    if (v.volley.salvo) {
      // Whole teams: when everything has landed, a look at what sank. With something to see on both oceans, it stays back.
      const sunk = shots.filter((s) => s.sunk?.length);
      if (v.phase !== 'land' || !sunk.length || sunk.some((s) => s.to !== sunk[0].to) || since < leadMs(v.volley, shots.length - 1) / 1000 + 0.5) return all;
    }
    if (v.phase === 'land') {
      const k = shots.findIndex((s) => s.sunk?.length);
      if (k >= 0 && since > leadMs(v.volley, k) / 1000 - (shots.length === 1 ? 9 : 0)) {
        const ship = stage.shipSpot(shots[k].to, shots[k].sunk[0]);
        return { kind: 'spot', x: ship.x, z: ship.z, range: 15, tilt: 22, angle: ship.turn ? 0.95 : 0.35, speed: v.volley.salvo ? 2.6 : 1.6 };
      }
    }
    if (shots.length > 1 || (v.phase === 'fly' && since < 0.55 && shots[0].kind !== 'radar')) return all;
    const s = shots[0];
    const p = stage.spot(s.to, ['torpedo', 'scorched'].includes(s.kind) ? (s.dir === 'row' ? Math.floor(s.cell / v.n) * v.n + Math.floor(v.n / 2) : Math.floor(v.n / 2) * v.n + (s.cell % v.n)) : s.cell);
    const from = stage.boards[s.from];
    const side = Math.sign(p.x - from.x) || 1;
    return { kind: 'spot', x: p.x, z: p.z, range: { torpedo: 30, scorched: 32, radar: 22, bomb: 20 }[s.kind] ?? 17, tilt: s.kind === 'radar' ? 48 : 27, angle: side * 0.42, speed: 2.4 };
  };

  const { no3d, broken, canvasKey } = useStage(canvasRef, {
    each: (stage) => {
      const v = latest.current.view;
      if (drawn.current !== v || stage.id !== v.id) {
        stage.sync(v);
        drawn.current = v;
      }
      stage.look(direct(stage, v));
      if (!stage.w) return;
      const wide = stage.view.kind === 'all';
      plates.current.forEach((el, i) => {
        if (!el || !stage.boards[i]) return;
        const p = stage.plate(i);
        const y = p.side === 'top' ? Math.max(p.y, el.offsetHeight + 4) : p.y;
        const x = p.side === 'left' ? Math.max(p.x, el.offsetWidth + 6) : p.side === 'right' ? Math.min(p.x, stage.w - el.offsetWidth - 6) : p.x;
        el.style.transform = `translate(${{ top: '-50%, -100%', left: '-100%, -50%', right: '0, -50%' }[p.side]}) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        el.style.opacity = wide && p.on ? 1 : 0;
      });
    },
  });

  const over = view.phase === 'over';
  const sides = sidesSoFar(view, useLanded(view));
  return (
    <>
      {no3d != null && !broken && <FlatNote why={no3d} />}
      <div className={`bs-stage ${view.pairs ? 'pairs' : ''}`} data-phase={view.phase}>
        <canvas key={canvasKey} ref={canvasRef} className="bs-canvas" />
        {broken && <div className="bs-broken">This browser can’t draw the board. The phones still work; try Chrome or Edge on the TV computer.</div>}
        {sides.map((s, i) => (
          <div key={i} ref={(el) => (plates.current[i] = el)} className={`bs-plate ${s.out != null ? 'out' : ''} ${view.firing.includes(i) && view.waiting.includes(i) ? 'up' : ''}`} style={{ '--me': s.color, '--small': view.sides.length > 2 ? 0.8 : 1 }}>
            <b>
              {s.name}
              {view.phase === 'place' && (s.ready ? ' ✅' : ' 🫣')}
              {s.out != null && ' ☠️'}
              {s.powers.scorched > 0 && !over && ` ${POWERS.scorched.icon}`}
              {over && view.winners.includes(i) && ' 🏆'}
            </b>
            <span className="bs-under">
              <FleetIcons ships={s.ships} />
              {view.salvo > 0 && view.phase === 'aim' && !view.parting.length && (
                <span className="bs-pips" aria-label={`${s.locked} of ${view.salvo} shots ready`}>
                  {Array.from({ length: view.salvo }, (_, k) => (
                    <i key={k} className={k < s.locked ? 'on' : ''} />
                  ))}
                </span>
              )}
            </span>
          </div>
        ))}
        {!over && <Banner view={view} />}
        <News view={view} className={view.volley?.shots.length > 1 ? 'many' : ''} columns={sides.length < 4 ? sides.length : sides.length === 4 ? 2 : 3} />
        {over && <Over view={view} act={act} onNew={onNew} />}
      </div>
    </>
  );
}

function Banner({ view }) {
  if (view.phase === 'place') {
    const n = view.waiting.length;
    return (
      <div className="bs-banner">
        <b>Hide your ships!</b>
        <span>{n === 1 ? `Waiting for ${view.sides[view.waiting[0]].name}` : `${view.sides.length - n} of ${view.sides.length} fleets are ready`}</span>
      </div>
    );
  }
  if (view.phase !== 'aim') return null;
  const all = view.settings.turns === 'all';
  const side = view.sides[view.turn];
  if (view.parting.length)
    return (
      <div className="bs-banner" style={{ '--me': view.sides[view.parting[0]].color }}>
        <b>
          {POWERS.scorched.icon} {view.parting.map((i) => view.sides[i].name).join(' and ')}: one last shot!
        </b>
        <span>{atStake(view) ?? 'Scorched Earth is on its way'}</span>
        {view.endsAt && <Clock endsAt={view.endsAt} />}
      </div>
    );
  return (
    <div className="bs-banner" style={all ? undefined : { '--me': side.color }}>
      {all ? (
        <>
          <b>Everybody, take aim!</b>
          <span>Waiting for {waitingLine(view)}</span>
        </>
      ) : (
        <>
          <b>{view.teams && side.shooter ? `${side.shooter} is taking aim` : `${side.name} is taking aim`}</b>
          {view.teams && side.shooter && <span>for {side.name}</span>}
        </>
      )}
      {view.endsAt && <Clock endsAt={view.endsAt} />}
    </div>
  );
}

function Over({ view, act, onNew }) {
  const tally = Object.entries(view.series).sort((a, b) => b[1] - a[1]);
  return (
    <>
      {view.winners.length > 0 && <Celebration duration={11000} sound />}
      <div className="bs-over">
        <h1>{outcome(view)}</h1>
        <p>
          {view.sides.map((s, i) => (
            <span key={i} style={{ '--me': s.color }}>
              <i className="bs-dot" /> {s.name}: {accuracy(s)}
            </span>
          ))}
        </p>
        {tally.reduce((n, [, w]) => n + w, 0) > 1 && <p>Wins tonight: {tally.map(([n, w]) => `${n} ${w}`).join(' · ')}</p>}
        <div className="row">
          <button className="btn primary bs-big" onClick={() => act('next')}>
            Play again (Enter)
          </button>
          <button className="btn" onClick={onNew}>
            Change players or rules
          </button>
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- playing right on a phone

const SCORCHED_NOTE = `Down to your very last square, or just sunk? Your next shot bombs ${config.scorchedLines} whole rows or columns.`;

function BattleshipPhoneStart({ onStart }) {
  return (
    <PhoneStart
      game="battleship"
      title="BATTLESHIP"
      blurb="Hide your fleet, then hunt down the computer’s."
      defaults={{ level: 'regular', bots: 1, powers: 'yes', scorched: 'no', skill: 'normal', sea: 'switch' }}
      options={(c) => [
        { key: 'level', label: 'Ocean', choices: [['regular', '⚓ Regular'], ['kids', '🐙 Kids']] },
        { key: 'powers', label: 'Play', choices: [['no', 'Classic'], ['yes', '⚡ With specials']] },
        { key: 'scorched', label: `${POWERS.scorched.icon} Scorched Earth`, choices: [['no', 'Off'], ['yes', 'On']], note: c.scorched === 'yes' ? SCORCHED_NOTE : null },
        { key: 'bots', label: 'Against', choices: [[1, 'One captain'], [2, 'Two'], [3, 'Three']], note: c.bots > 1 ? 'Everybody fires at once, and the last fleet afloat wins.' : null },
        { key: 'skill', label: 'They play', choices: [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']] },
        { key: 'sea', label: 'Sea', choices: [['switch', '🔀 Surprise me'], ...SEAS.map((s, i) => [i, s.name])] },
      ]}
      onStart={(c) => onStart([{ name: 'You' }, ...BOTS.slice(0, c.bots).map((name) => ({ name, bot: true }))], { ...baseSettings, who: c.bots > 1 ? 'ffa' : 'duel', level: c.level, powers: c.powers === 'yes', scorched: c.scorched === 'yes', skill: c.skill, sea: c.sea })}
    />
  );
}

// ---------------------------------------------------------------- setup

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY)) ?? {};
    const s = { ...baseSettings, ...saved };
    // Saved before whole teams could fire at once: teams start out with the new way.
    return { ...s, v: 2, turnsFor: { ...baseSettings.turnsFor, ...s.turnsFor, ...(saved.v === 2 ? {} : { teams: baseSettings.turnsFor.teams }) } };
  } catch {
    return baseSettings;
  }
}

function Setup({ onStart, onPhones }) {
  const host = useBuzzHost();
  const [s, setS] = useState(() => (DEMO === 'setup' ? { ...baseSettings, who: 'pairs' } : loadSettings()));
  const set = (patch) =>
    setS((old) => {
      const next = { ...old, ...patch };
      try {
        if (!DEMO) localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  const phones = phoneNames(host);
  const [bots, setBots] = useState(1); // computer captains wanted in a free-for-all
  const [sitting, setSitting] = useState([]); // one on one: phones that sit this one out
  const [teamNames, setTeamNames] = useState(['Blue Fleet', 'Red Fleet']);
  const [assign, setAssign] = useState({});
  const [seats, setSeats] = useSeats(phones); // teams of two: who's with who
  const [pairBots, setPairBots] = useState(0); // and the computer captains they want to play against

  const teamsMode = s.who === 'teams';
  const pairsMode = s.who === 'pairs';
  const pairs = pairsOf(seats, phones);
  // One on one: the first two who aren't sitting out.
  const playing = s.who === 'duel' ? phones.filter((n) => !sitting.includes(normName(n))).slice(0, 2) : phones.slice(0, MAX_SIDES);
  const swapIn = (n) => {
    const out = playing.length > 1 ? [normName(playing[0])] : [];
    // Everyone who isn't playing now sits out, except the one coming in.
    const now = phones.filter((p) => !playing.includes(p) && p !== n).map(normName);
    setSitting([...new Set([...now, ...out])]);
  };
  const members = membersOf(assign, phones, 2);
  const loose = phones.filter((n) => !members.flat().includes(n)).length;
  const needBots = s.who === 'duel' ? Math.max(0, 2 - playing.length) : s.who === 'ffa' ? Math.min(MAX_SIDES - playing.length, Math.max(bots, 2 - playing.length)) : 0;
  const captains = pairsMode ? Math.min(MAX_SIDES - pairs.length, Math.max(pairBots, 2 - pairs.length)) : needBots;
  const sides = pairsMode
    ? [...pairs.map((members) => ({ name: pairName(members), members })), ...BOTS.slice(0, captains).map((name) => ({ name, bot: true }))]
    : teamsMode
      ? teamNames.map((n, i) => ({ name: n.trim() || `Team ${i + 1}`, members: members[i], ...(!members[i].length && !loose ? { bot: true } : {}) }))
      : [...playing.map((name) => ({ name, piece: pieceOf(name) })), ...BOTS.slice(0, needBots).map((name) => ({ name, bot: true }))];
  if (teamsMode && normName(sides[0].name) === normName(sides[1].name)) sides[1].name += ' 2';
  // Every pair has the color of its game pieces on the join screen.
  if (pairsMode) piecesFor(sides.map((x) => x.name)).forEach((piece, i) => (sides[i].piece = piece));
  const anyBots = sides.some((x) => x.bot);
  const colors = playerColors(sides, COLORS);
  const ready = phones.length > 0 && sides.length > 1;

  const rules = { ...rulesOf(s), size: 'auto' };
  const sizes = sizesFor(rules);
  const auto = sizes[oceanFor(rules, sides)];
  const salvo = salvoFor(rules, sides);
  const counts = sides.map((x) => x.members?.length ?? 0);
  const choice = (key, value, title, text, on = s[key] === value) => (
    <button key={String(value)} type="button" role="radio" aria-checked={on} className={`bs-choice ${on ? 'on' : ''}`} onClick={() => set({ [key]: value })}>
      <b>{title}</b>
      <span>{text}</span>
    </button>
  );
  const pick = (label, value, options, onPick) => (
    <label className="bs-option">
      <span>{label}</span>
      <select value={String(value)} onChange={(e) => onPick(options.find(([v]) => String(v) === e.target.value)[0])}>
        {options.map(([v, text]) => (
          <option key={v} value={String(v)}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <form
      className="setup bs-setup"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onStart(sides, s);
      }}
    >
      <h1 className="logo bs-logo">BATTLESHIP</h1>
      <p className="bs-tagline">Your ships are hidden on your phone. Find theirs first.</p>

      <div className="bs-choices" role="radiogroup" aria-label="Who plays against who">
        {choice('who', 'duel', '⚔️ One on one', 'Two players')}
        {choice('who', 'teams', '👥 Two teams', s.turnsFor.teams === 'all' ? 'One big fleet each, and everybody fires' : 'One fleet per team')}
        {choice('who', 'ffa', '🌊 Free-for-all', `Up to ${MAX_SIDES} players, and the last fleet afloat wins`)}
        {choice('who', 'pairs', '🤝 Teams of two', `A free-for-all in pairs, up to ${MAX_SIDES * PAIR} players`)}
      </div>
      <div className="bs-choices" role="radiogroup" aria-label="Regular or kids">
        {choice('level', 'regular', '⚓ Regular', teamsMode && salvo ? 'Letters, numbers and lots of ships' : 'Letters, numbers and 5 ships')}
        {choice('level', 'kids', '🐙 Kids', 'Small ocean, pictures, fewer ships')}
      </div>
      <div className="bs-choices" role="radiogroup" aria-label="Classic or specials">
        {choice('powers', false, '🎯 Classic', 'One shot at a time')}
        {choice('powers', true, '⚡ Specials', SPECIALS.map((k) => `${POWERS[k].icon} ${POWERS[k].name}`).join('  '))}
      </div>
      <div className="bs-choices" role="radiogroup" aria-label="Scorched Earth">
        {choice('scorched', false, '🏳️ No last stand', 'Sunk is sunk')}
        {choice('scorched', true, `${POWERS.scorched.icon} Scorched Earth`, SCORCHED_NOTE)}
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
      {teamsMode ? (
        <>
          <TeamPicker teamNames={teamNames} onTeamNames={setTeamNames} phones={phones} assign={assign} onAssign={setAssign} onRemovePhone={removePhone} fixed />
          {phones.length > 0 && sides.filter((x) => x.bot).map((x) => <p key={x.name} className="muted">🤖 Nobody is on {x.name}, so the computer will play for them.</p>)}
        </>
      ) : pairsMode ? (
        <PairPicker seats={seats} onSeats={setSeats} phones={phones} colors={colors} captains={sides.filter((x) => x.bot)} canRemove={sides.length > 2} canAdd={sides.length < MAX_SIDES && captains < BOTS.length} onCaptains={setPairBots} />
      ) : (
        <>
          {phones.map((n) => {
            const at = playing.indexOf(n);
            return (
              <div className={`team-row phone-row ${at < 0 ? 'bs-sits' : ''}`} key={n}>
                <span className="phone-player" style={{ '--me': colors[at] }}>
                  {at >= 0 && <i className="bs-dot" />} {n}
                  {at < 0 && ' (watching)'}
                </span>
                {at < 0 && s.who === 'duel' && (
                  <button type="button" className="btn small" onClick={() => swapIn(n)}>
                    Play this one
                  </button>
                )}
                <button type="button" className="btn small" onClick={() => removePhone(n)} aria-label={`Remove ${n}`}>
                  ✕
                </button>
              </div>
            );
          })}
          {phones.length > 0 &&
            sides.filter((x) => x.bot).map((x, i) => (
              <div className="team-row" key={x.name}>
                <span className="phone-player" style={{ '--me': colors[playing.length + i] }}>
                  <i className="bs-dot" /> {x.name}
                </span>
                {s.who === 'ffa' && playing.length + needBots > 2 && (
                  <button type="button" className="btn small" onClick={() => setBots(needBots - 1)} aria-label={`Remove ${x.name}`}>
                    ✕
                  </button>
                )}
              </div>
            ))}
          {s.who === 'ffa' && phones.length > 0 && sides.length < MAX_SIDES && needBots < BOTS.length && (
            <button type="button" className="btn small" onClick={() => setBots(needBots + 1)}>
              + Add a computer captain
            </button>
          )}
        </>
      )}

      <div className="bs-options">
        {pick('Ocean', sizes[s.size] ? s.size : 'auto', [['auto', `Automatic (${auto} × ${auto})`], ...Object.entries(sizes).map(([k, n]) => [k, `${n} × ${n}`])], (v) => set({ size: v }))}
        {pick('Firing', s.turnsFor[s.who], teamsMode ? [['all', 'The whole team at once'], ['one', 'Take turns, one shot per team']] : pairsMode ? [['all', 'Everybody at once'], ['one', 'Take turns, one shot per pair (slow)']] : [['one', 'Take turns'], ['all', 'Everybody at once (faster)']], (v) => set({ turnsFor: { ...s.turnsFor, [s.who]: v } }))}
        {pick('Time to aim', s.time, config.timeOptions.map((n) => [n, n ? `${n} seconds` : 'No limit']), (v) => set({ time: v }))}
        {pick('Sea', s.sea, [['switch', 'A new one each game'], ...SEAS.map((x, i) => [i, x.name])], (v) => set({ sea: v }))}
        {anyBots && pick('Computer captains', s.skill, [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']], (v) => set({ skill: v }))}
      </div>
      <p className="muted">
        {pairsMode && salvo > 0
          ? `Each pair hides one fleet of ${fleetFor(rules, oceanFor(rules, sides), sides).length} ships, and every fleet gets ${salvo === 1 ? 'one shot' : `${salvo} shots`} a round.${salvo > 1 && counts.includes(1) ? ' Whoever has no partner fires twice.' : ''}`
          : salvo > 0
            ? `${salvo > 1 ? `Both teams get ${salvo} shots a round and hide ${fleetFor(rules, null, sides).length} ships.` : 'With more people the oceans get bigger, with more ships.'}${Math.min(...counts) > 0 && counts[0] !== counts[1] ? ' On the smaller team, somebody gets to fire twice.' : ''}`
            : s.size === 'auto' && 'The ocean gets bigger by itself when more than two people play.'}
      </p>

      <button type="submit" className="btn primary bs-big" disabled={!ready}>
        Next: how to play ▶
      </button>
      {!phones.length && <p className="muted">At least one phone needs to join, because ships are hidden on the phones.</p>}
      <p className="muted">
        Host keys: <b>F</b> fire for whoever is taking too long · <b>C</b> action camera · <b>?</b> rules
      </p>
    </form>
  );
}
