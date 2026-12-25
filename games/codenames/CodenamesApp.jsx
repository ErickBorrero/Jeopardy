// Codenames on the TV. The rules are in game.js; this file is the screens.
//
// Host keys:  Enter: next step (deal → turn over the picked card) · click a card twice to turn it over
//             E: end the turn · P: show the key (for a spymaster without a phone) · ?: how to play · U: undo
import { useCallback, useEffect, useRef, useState } from 'react';
import { config, coopBest, pickBoard, pools, saveCoopWin, source } from './content.js';
import { SETS, TEAM_KEYS, canGuess, clueProblem, makeKey, publicView, reduce, seesKey, spymasterNow, startGame } from './game.js';
import { loopCode, playCode } from './sounds.js';
import Grid from './Grid.jsx';
import { CLUE_TEXT, ClueForm, TEAM_CLASS, clueText, howToSteps, teamName } from './parts.jsx';
import { isMuted, playSound, setMuted } from '../../shared/sounds.js';
import { buzzersWanted, onPlayer, onRemote, setHostInfo, removePhone, startHost, syncGame, useBuzzHost } from '../../shared/phones/host.js';
import PhonesPanel from '../../shared/components/PhonesPanel.jsx';
import LangToggle from '../../shared/components/LangToggle.jsx';
import HostRemoteQr from '../../shared/components/HostRemoteQr.jsx';
import HowToPlay from '../../shared/components/HowToPlay.jsx';
import Celebration from '../../shared/components/Celebration.jsx';
import { RemovedPhones, phoneNames } from '../../shared/components/TeamPicker.jsx';
import { secs, useNow } from '../../shared/time.js';
import './codenames.css';

const SAVE_KEY = 'codenames-save-v1';
const SETTINGS_KEY = 'codenames-settings-v1';
const norm = (s) => (s || '').trim().toLowerCase();

// Test shortcuts: /?game=codenames&demo=howto | clue | guess | over | coop. A demo game is never saved.
const DEMO = new URLSearchParams(window.location.search).get('demo');
function demoGame() {
  const coop = DEMO === 'coop';
  const players = [
    { name: 'Mom', team: 0 },
    { name: 'Ava', team: 0 },
    { name: 'Dad', team: 1 },
    { name: 'Sam', team: 1 },
  ];
  let g = startGame({ mode: coop ? 'coop' : 'teams', players, spymasters: [0, 2], cfg: config, turns: 8 });
  if (DEMO === 'howto') return g;
  const board = pickBoard('standard', () => 0.3);
  const key = makeKey(g.mode, 0, mulberry(7), config.coop);
  const now = Date.now();
  g = reduce(g, { type: 'deal', board, key, first: 0, now });
  if (DEMO === 'clue') return g;
  g = reduce(g, { type: 'clue', word: 'Ocean', number: 2, now });
  const own = coop ? 'f' : 'r';
  const first = key.indexOf(own);
  g = reduce(g, { type: 'pick', index: first, player: 1, now });
  g = reduce(g, { type: 'point', player: 1, index: key.indexOf(own, first + 1) });
  if (DEMO === 'over') g = reduce(g, { type: 'pick', index: key.indexOf('a'), now });
  return g;
}
function mulberry(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function loadSaved() {
  if (DEMO) return demoGame();
  try {
    const g = JSON.parse(localStorage.getItem(SAVE_KEY));
    return g?.v === 1 && g.players?.length ? g : null;
  } catch {
    return null;
  }
}

// The end: the crowd cheers for a win (plus the "winner" song, if there is one).
function playEnd(winner, delay = 0) {
  if (winner === 'board') return playCode('lost', delay);
  setTimeout(() => playSound('fanfare'), delay);
  playCode('winner', delay);
}

// Sounds for what just changed, and the action that did it.
function soundsFor(prev, next, action) {
  if (prev.phase === 'intro' && next.phase === 'clue') return playCode('deal');
  const before = Object.keys(prev.revealed ?? {}).length;
  const after = Object.keys(next.revealed ?? {}).length;
  if (after > before) {
    const i = Object.keys(next.revealed).find((k) => !prev.revealed[k]);
    const k = next.key[i];
    const mine = next.mode === 'coop' ? 'f' : TEAM_KEYS[prev.turn];
    playCode(k === 'a' ? 'assassin' : k === mine ? 'right' : k === 'n' ? 'bystander' : 'wrong');
    // Your own assassin sound gets the ending to itself: no winner / lost sound on top of it.
    if (next.phase === 'over' && k === 'a' && config.sounds?.assassin) return;
    if (next.phase === 'over') playEnd(next.winner, k === 'a' ? 1600 : 900);
    else if (next.turnNo !== prev.turnNo) playCode('turn', 900);
    return;
  }
  if (next.phase === 'guess' && prev.phase === 'clue') return playCode('clue');
  if (action.type === 'tick' && next.phase === 'clue') return playCode('timeUp'); // while thinking of a clue, or while guessing
  if (next.turnNo !== prev.turnNo && next.phase === 'clue') return playCode('turn');
  if (next.phase === 'over' && prev.phase !== 'over' && next.winner != null) playEnd(next.winner);
}

export default function CodenamesApp() {
  const [game, setGame] = useState(loadSaved);
  const gameRef = useRef(game);
  const [history, setHistory] = useState([]);
  const [muted, setMutedState] = useState(isMuted());
  const [showPhones, setShowPhones] = useState(false);
  const [howTo, setHowTo] = useState(false); // the rules over the game (❓)
  const [peek, setPeek] = useState(null); // null | 'ask' | 'show': a spymaster without a phone looks at the key
  const [selected, setSelected] = useState(null); // the card the host clicked once
  const buzz = useBuzzHost();

  const commit = useCallback((next, prev, action, { undoable = true } = {}) => {
    if (next === prev) return;
    soundsFor(prev, next, action);
    gameRef.current = next;
    if (undoable) setHistory((h) => [...h.slice(-80), prev]);
    setGame(next);
  }, []);

  const dispatch = useCallback(
    (action, opts) => {
      const prev = gameRef.current;
      if (!prev) return;
      commit(reduce(prev, { now: Date.now(), ...action }), prev, action, opts);
    },
    [commit]
  );

  const undo = useCallback(() => {
    setHistory((h) => {
      if (!h.length) return h;
      const prev = h[h.length - 1];
      gameRef.current = prev;
      setGame(prev);
      return h.slice(0, -1);
    });
  }, []);

  // loser: the team that lost the last game. It goes first now, unless the host picked who does.
  const deal = useCallback(
    ({ loser = null } = {}) => {
      const g = gameRef.current;
      if (!g || g.phase !== 'intro') return;
      const first = g.mode === 'coop' ? 0 : g.first ?? loser ?? (Math.random() < 0.5 ? 0 : 1);
      dispatch({ type: 'deal', board: pickBoard(g.set), key: makeKey(g.mode, first, Math.random, g.cfg.coop), first });
    },
    [dispatch]
  );

  // Every button, key and remote press goes through here.
  const act = useCallback(
    (action, arg) => {
      const g = gameRef.current;
      if (!g) return;
      if (action === 'undo') return undo();
      if (action === 'deal') return deal();
      if (action === 'clue') return dispatch({ type: 'clue', word: arg?.word ?? '', number: arg?.number });
      if (action === 'pick') return dispatch({ type: 'pick', index: Number(arg) });
      if (action === 'endTurn') return dispatch({ type: 'endTurn', force: arg === 'force' });
      if (action === 'setSpymaster') return dispatch({ type: 'setSpymaster', player: Number(arg) });
      if (action === 'firstTeam') return dispatch({ type: 'firstTeam', team: arg === null || arg === '' ? null : Number(arg) });
      if (action === 'end') return dispatch({ type: 'end' });
    },
    [deal, dispatch, undo]
  );

  const start = (opts) => {
    const g = startGame({ ...opts, cfg: config });
    gameRef.current = g;
    setHistory([]);
    setGame(g);
  };
  // Play again with the same players. rotate: the next player on each team becomes spymaster.
  const playAgain = (rotate) => {
    const g = gameRef.current;
    if (!g) return;
    let spymasters = g.spymasters;
    if (g.mode === 'teams' && rotate) {
      spymasters = [0, 1].map((team) => {
        const list = g.players.map((p, i) => (p.team === team ? i : null)).filter((i) => i != null);
        const at = list.indexOf(g.spymasters[team]);
        return list[(at + 1) % list.length] ?? g.spymasters[team];
      });
    }
    const loser = g.winner === 0 || g.winner === 1 ? 1 - g.winner : null;
    start({ mode: g.mode, players: g.players, spymasters, set: g.set, timer: g.timer, turns: g.turns, first: g.first, series: g.series });
    // The rules were seen last time: straight to a new board.
    setTimeout(() => deal({ loser }), 0);
  };
  const newGame = () => {
    if (!game || game.phase === 'over' || window.confirm('End this game and start over?')) {
      gameRef.current = null;
      setHistory([]);
      setGame(null);
    }
  };

  // Save after every change so a refresh picks up where you left off.
  useEffect(() => {
    if (DEMO) return;
    if (game) localStorage.setItem(SAVE_KEY, JSON.stringify(game));
    else localStorage.removeItem(SAVE_KEY);
  }, [game]);

  // Co-op win: the family best (most turns to spare), once.
  useEffect(() => {
    const g = gameRef.current;
    if (!g || g.phase !== 'over' || g.saved || DEMO) return;
    let newBest = false;
    if (g.mode === 'coop' && g.winner === 'family' && g.turns) newBest = saveCoopWin(g.turns, g.turns - g.turnNo, new Date().toISOString().slice(0, 10));
    const next = { ...g, saved: true, newBest };
    gameRef.current = next;
    setGame(next);
  }, [game?.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // The clock: tick in the last 10 seconds; the reducer decides what running out means.
  const endsAt = game && ['clue', 'guess'].includes(game.phase) ? game.endsAt : null;
  useEffect(() => {
    if (!endsAt) return undefined;
    let lastTick = null;
    const id = setInterval(() => {
      const now = Date.now();
      const s = Math.ceil((endsAt - now) / 1000);
      if (s <= 10 && s > 0 && s !== lastTick) playCode('tick');
      lastTick = s;
      if (now >= endsAt) dispatch({ type: 'tick', now }, { undoable: false });
    }, 200);
    return () => clearInterval(id);
  }, [endsAt, dispatch]);

  // A click selects a card; it's forgotten when the turn moves on.
  useEffect(() => setSelected(null), [game?.phase, game?.turnNo, game && Object.keys(game.revealed ?? {}).length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setPeek(null), [game?.turnNo, game?.phase === 'over']); // eslint-disable-line react-hooks/exhaustive-deps

  // Phones: every player is a "team" of one on the phones. Spymasters' phones also get the key.
  useEffect(() => {
    if (buzzersWanted()) startHost();
  }, []);
  const view = publicView(game);
  const viewKey = JSON.stringify(view);
  const teams = game ? game.players.map((p) => ({ name: p.name, score: 0 })) : [];
  const teamsKey = JSON.stringify(teams);
  const secrets = game?.key ? Object.fromEntries(game.players.map((_, i) => [i, seesKey(game, i) ? { key: game.key } : null]).filter(([, v]) => v)) : null;
  const secretsKey = JSON.stringify(secrets);
  useEffect(() => {
    syncGame(game?.phase ?? null, teams, 'codenames', view, secrets);
  }, [game?.phase, teamsKey, viewKey, secretsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Host remote.
  useEffect(() => {
    setHostInfo(hostInfo(game, buzz));
  }, [game, buzz.phones]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => onRemote((action, arg) => act(action, arg)), [act]);

  // Players' phones: point, turn over, end the turn; the spymaster sends the clue.
  useEffect(
    () =>
      onPlayer((player, action, arg) => {
        const g = gameRef.current;
        if (!g) return;
        if (action === 'point') dispatch({ type: 'point', player, index: arg == null ? null : Number(arg) }, { undoable: false });
        else if (action === 'pick') dispatch({ type: 'pick', player, index: Number(arg) });
        else if (action === 'endTurn' && canGuess(g, player)) dispatch({ type: 'endTurn' });
        else if (action === 'clue' && g.phase === 'clue' && player === spymasterNow(g)) dispatch({ type: 'clue', word: arg?.word ?? '', number: arg?.number });
      }),
    [dispatch]
  );

  // The host clicks a card: once to pick it, again to turn it over.
  const tapCard = (i) => {
    const g = gameRef.current;
    if (!g || g.phase !== 'guess') return;
    if (selected === i) {
      setSelected(null);
      dispatch({ type: 'pick', index: i });
    } else setSelected(i);
  };

  // Keyboard shortcuts for the host.
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select') || e.metaKey || e.altKey) return;
      const g = gameRef.current;
      if (!g || howTo) return;
      const k = e.key.toLowerCase();
      if ((k === ' ' || k === 'enter') && document.activeElement?.tagName === 'BUTTON') document.activeElement.blur();
      if (k === 'u' || (e.ctrlKey && k === 'z')) undo();
      else if (e.ctrlKey) return;
      else if (k === 'enter') {
        if (peek) setPeek(peek === 'ask' ? 'show' : null);
        else if (g.phase === 'intro') deal();
        else if (g.phase === 'guess' && selected != null) tapCard(selected);
        else return;
      } else if (k === 'escape') {
        setSelected(null);
        setPeek(null);
      } else if (k === 'e' && g.phase === 'guess') act('endTurn');
      else if (k === 'p' && ['clue', 'guess'].includes(g.phase)) setPeek((p) => (p ? null : 'ask'));
      else if (k === '?' || k === 'h') setHowTo(true);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }); // re-attached every render so it sees the latest selection

  const playing = game && !['intro', 'over'].includes(game.phase);
  // Music: the intro on the setup / how-to-play screens; the think music for the whole round (clues and guessing).
  const music = !game || game.phase === 'intro' ? 'intro' : playing ? 'think' : null;
  useEffect(() => (music ? loopCode(music) : undefined), [music, muted]);

  const toggleMute = () => {
    setMuted(!muted);
    setMutedState(!muted);
  };

  const howToProps = game ? howToSteps(game.mode, { timer: game.timer, turns: game.turns, coop: game.cfg.coop, pictures: game.set === 'pictures' }) : null;
  return (
    <div className="app cn-app">
      <header className="topbar">
        <span className="topbar-title">{config.title || 'CODENAMES'}</span>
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
            <button className="btn small" onClick={() => setHowTo(true)} title="How to play (?)">
              ❓ How to play
            </button>
          )}
          {game && game.phase !== 'over' && (
            <button className="btn small" onClick={undo} disabled={!history.length} title="Undo (U)">
              ↩ Undo
            </button>
          )}
          {playing && (
            <button className="btn small" onClick={() => window.confirm('End the game now?') && act('end')}>
              🏁 End game
            </button>
          )}
          {game && (
            <button className="btn small" onClick={newGame}>
              New game
            </button>
          )}
        </div>
      </header>

      {!game && <CodenamesSetup onStart={start} onPhones={() => setShowPhones(true)} />}
      {game?.phase === 'intro' && (
        <HowToPlay className="cn-howto" title="How to play Codenames" {...howToProps} startLabel="Deal the board" onStart={deal}>
          {game.mode === 'teams' && <IntroTeams game={game} act={act} />}
        </HowToPlay>
      )}
      {playing && <Board game={game} act={act} buzz={buzz} selected={selected} tapCard={tapCard} setPeek={setPeek} />}
      {game?.phase === 'over' && <Over game={game} onPlayAgain={playAgain} onNewGame={newGame} />}

      {howTo && howToProps && <HowToPlay className="cn-howto" title="How to play Codenames" {...howToProps} overlay onClose={() => setHowTo(false)} />}
      {peek && game?.key && <Peek game={game} peek={peek} setPeek={setPeek} />}
      {showPhones && (
        <PhonesPanel teams={teams} onClose={() => setShowPhones(false)}>
          <HostRemoteQr code={buzz.code} remotes={buzz.remotes ?? 0} game="codenames" />
        </PhonesPanel>
      )}
    </div>
  );
}

// What the host remote shows: the whole key, so keep that phone away from the guessers!
function hostInfo(g, buzz) {
  if (!g) return { kind: 'codenames', phase: 'setup' };
  const withPhone = new Set(buzz.phones.filter((p) => p.team != null).map((p) => p.team));
  return {
    kind: 'codenames',
    phase: g.phase,
    view: publicView(g),
    key: g.key,
    phones: g.players.map((_, i) => withPhone.has(i)),
  };
}

// ---------------------------------------------------------------- setup

const TIMERS = config.timerOptions ?? [0, 60, 90, 120, 180];
const TURNS = config.turnOptions ?? [6, 7, 8, 9, 10, 0];

function loadSettings() {
  const base = { mode: 'teams', set: 'standard', timer: 0, turns: 8, first: 'random' };
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(SETTINGS_KEY)) };
  } catch {
    return base;
  }
}

function CodenamesSetup({ onStart, onPhones }) {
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
  const [names, setNames] = useState(['Player 1', 'Player 2', 'Player 3', 'Player 4']);
  const [teamOf, setTeamOf] = useState({}); // lowercased name → 0 / 1
  const [spies, setSpies] = useState([null, null]); // lowercased names
  const host = useBuzzHost();
  const coop = s.mode === 'coop';

  // Everyone who joins from a phone becomes a player; typed names are for players without a phone.
  const typed = new Set(names.map(norm).filter(Boolean));
  const phones = phoneNames(host).filter((n) => !typed.has(norm(n)));
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (phones.length && !touched) {
      setNames([]);
      setTouched(true);
    }
  }, [phones.length, touched]);
  const edit = (list) => {
    setTouched(true);
    setNames(list);
  };

  const list = [...phones.map((n) => ({ name: n, phone: true })), ...names.map((n, i) => ({ name: n.trim() || `Player ${phones.length + i + 1}`, phone: false, index: i }))];
  // Teams: whoever hasn't been put on a team alternates Red, Blue, Red…
  const withTeams = list.map((p, i) => ({ ...p, team: teamOf[norm(p.name)] ?? i % 2 }));
  const members = (t) => withTeams.filter((p) => p.team === t);
  // The spymaster: the one picked, or the first player on the team.
  const spyOf = (t) => {
    const picked = members(t).find((p) => norm(p.name) === spies[t]);
    return picked ?? members(t)[0] ?? null;
  };
  const count = pools[s.set]?.length ?? 0;
  const problems = [];
  if (coop && list.length < 2) problems.push('You need at least 2 players: a spymaster and someone to guess.');
  if (!coop) [0, 1].forEach((t) => members(t).length < 2 && problems.push(`The ${teamName(t)} team needs at least 2 players: a spymaster and a guesser.`));
  const canStart = problems.length === 0;

  const submit = (e) => {
    e.preventDefault();
    if (!canStart) return;
    const players = withTeams.map((p) => ({ name: p.name, team: coop ? 0 : p.team }));
    const spymasters = coop ? null : [0, 1].map((t) => withTeams.indexOf(spyOf(t)));
    onStart({
      mode: s.mode,
      players,
      spymasters,
      set: s.set,
      timer: s.timer,
      turns: s.turns,
      first: s.first === 'random' ? null : Number(s.first),
    });
  };

  const best = coop && s.turns ? coopBest(s.turns) : null;
  const row = (p, key, editor) => {
    const isSpy = !coop && spyOf(p.team) === p;
    return (
      <div className={`team-row cn-player-row ${coop ? '' : `cn-on-${TEAM_CLASS[p.team]}`}`} key={key}>
        {editor ?? <span className="phone-player">📱 {p.name}</span>}
        {p.phone && <LangToggle name={p.name} />}
        {!coop && (
          <>
            <button type="button" className={`btn small cn-team-btn ${TEAM_CLASS[p.team]}`} onClick={() => setTeamOf({ ...teamOf, [norm(p.name)]: 1 - p.team })} title="Switch team">
              {teamName(p.team)}
            </button>
            <button
              type="button"
              className={`btn small cn-spy-btn ${isSpy ? 'on' : ''}`}
              onClick={() => setSpies(spies.map((x, t) => (t === p.team ? norm(p.name) : x)))}
              title="Make this player the spymaster"
              aria-pressed={isSpy}
            >
              🕵️{isSpy ? ' Spymaster' : ''}
            </button>
          </>
        )}
        <button
          type="button"
          className="btn small"
          onClick={() => (p.phone ? removePhone(p.name) : edit(names.filter((_, j) => j !== p.index)))}
          aria-label={`Remove ${p.name}`}
        >
          ✕
        </button>
      </div>
    );
  };

  return (
    <form className="setup cn-setup" onSubmit={submit}>
      <h1 className="logo cn-logo">
        CODE<span>NAMES</span>
      </h1>
      <p className="cn-tagline">One-word clues, secret agents, and one very bad card.</p>
      <p className="muted">
        {source.kind === 'sheet' ? `${count} ${s.set === 'pictures' ? 'pictures' : 'words'} from your Google Sheet` : `${count} built-in ${s.set === 'pictures' ? 'pictures' : 'words'}. Add a "Codenames" tab to your Google Sheet to use your own.`}
      </p>
      {source.error && <p className="notice">Couldn't load the Codenames tab ({source.error}). Using the built-in words.</p>}

      <div className="cn-modes" role="radiogroup" aria-label="How to play">
        <button type="button" role="radio" aria-checked={!coop} className={`cn-mode ${!coop ? 'on' : ''}`} onClick={() => set({ mode: 'teams' })}>
          <b>🟥 Teams 🟦</b>
          <span>Red against Blue</span>
        </button>
        <button type="button" role="radio" aria-checked={coop} className={`cn-mode ${coop ? 'on' : ''}`} onClick={() => set({ mode: 'coop' })}>
          <b>🟩 Co-op</b>
          <span>The whole family against the board</span>
        </button>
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
      <p className="muted cn-note">
        {coop
          ? 'Everyone takes a turn as the spymaster, in this order. Spymasters see the key on their phone; a spymaster without a phone can peek on the TV (P).'
          : 'Tap Red/Blue to switch a player’s team, and 🕵️ to pick each team’s spymaster. Spymasters see the key on their phone.'}
      </p>

      {withTeams
        .filter((p) => p.phone)
        .map((p) => row(p, `phone-${p.name}`))}
      {withTeams
        .filter((p) => !p.phone)
        .map((p) =>
          row(
            p,
            `typed-${p.index}`,
            <input
              value={names[p.index]}
              maxLength={20}
              aria-label={`Player ${p.index + 1} name`}
              onChange={(e) => {
                const old = norm(names[p.index]);
                const nu = norm(e.target.value);
                if (teamOf[old] != null) setTeamOf({ ...teamOf, [nu]: teamOf[old] });
                setSpies(spies.map((x) => (x === old ? nu : x)));
                edit(names.map((x, j) => (j === p.index ? e.target.value : x)));
              }}
            />
          )
        )}
      <button type="button" className="btn small" onClick={() => edit([...names, `Player ${phones.length + names.length + 1}`])}>
        + Add a player
      </button>
      {!coop && (
        <p className="cn-team-count">
          <span className="red">Red: {members(0).length}</span> · <span className="blue">Blue: {members(1).length}</span>
        </p>
      )}
      {problems.map((p) => (
        <p className="muted" key={p}>
          {p}
        </p>
      ))}

      <div className="cn-options">
        <label className="cn-option">
          <span>Cards</span>
          <select value={s.set} onChange={(e) => set({ set: e.target.value })}>
            {Object.entries(SETS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {!coop && (
          <label className="cn-option">
            <span>Who goes first</span>
            <select value={s.first} onChange={(e) => set({ first: e.target.value })}>
              <option value="random">Random</option>
              <option value="0">Red</option>
              <option value="1">Blue</option>
            </select>
          </label>
        )}
        {coop && (
          <label className="cn-option">
            <span>Turns to find them all</span>
            <select value={s.turns} onChange={(e) => set({ turns: Number(e.target.value) })}>
              {TURNS.map((n) => (
                <option key={n} value={n}>
                  {n ? `${n} turns` : 'No limit'}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="cn-option">
          <span>Timer</span>
          <select value={s.timer} onChange={(e) => set({ timer: Number(e.target.value) })}>
            {TIMERS.map((n) => (
              <option key={n} value={n}>
                {n ? `${secs(n * 1000)} for each clue and each round of guessing` : 'No timer'}
              </option>
            ))}
          </select>
        </label>
      </div>
      {best && (
        <p className="cn-best">
          🏆 Family best with {s.turns} turns: won with <b>{best.spare}</b> to spare <span className="muted">({best.date})</span>
        </p>
      )}

      <button type="submit" className="btn primary" disabled={!canStart}>
        Next: how to play ▶
      </button>
      <p className="muted cn-keys">
        Host keys: <b>Enter</b> next step · click a card twice to turn it over · <b>E</b> end the turn · <b>P</b> show the key · <b>?</b> how to play · <b>U</b> undo
      </p>
    </form>
  );
}

// Teams on the how-to-play screen: who's on which team, and who goes first.
function IntroTeams({ game, act }) {
  return (
    <div className="cn-intro-teams">
      {[0, 1].map((t) => (
        <div key={t} className={`cn-roster ${TEAM_CLASS[t]}`}>
          <b>{teamName(t)}</b>
          {game.players.map((p, i) =>
            p.team === t ? (
              <span key={i}>
                {game.spymasters[t] === i ? '🕵️ ' : ''}
                {p.name}
              </span>
            ) : null
          )}
        </div>
      ))}
      <div className="cn-first">
        <span>Who goes first?</span>
        <div className="row">
          {[
            [null, '🎲 Random'],
            [0, 'Red'],
            [1, 'Blue'],
          ].map(([v, label]) => (
            <button key={label} className={`btn small ${game.first === v ? 'primary' : ''}`} onClick={() => act('firstTeam', v)}>
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the board

function Clock({ endsAt, timeUp }) {
  const now = useNow(200, endsAt != null);
  if (timeUp) return <span className="cn-clock low">⏱ Time's up!</span>;
  if (endsAt == null) return null;
  const ms = endsAt - now;
  return <span className={`cn-clock ${ms <= 10000 ? 'low' : ''}`}>⏱ {secs(ms)}</span>;
}

function Board({ game, act, buzz, selected, tapCard, setPeek }) {
  const v = publicView(game);
  const coop = game.mode === 'coop';
  const withPhone = new Set(buzz.phones.filter((p) => p.team != null).map((p) => p.team));
  const spy = spymasterNow(game);
  const spyName = game.players[spy]?.name ?? '?';
  const spyHasPhone = withPhone.has(spy);
  const teamCls = coop ? 'family' : TEAM_CLASS[game.turn];
  const points = Object.entries(game.points ?? {}).map(([p, index]) => ({ index, name: game.players[p]?.name ?? '' }));
  const [typing, setTyping] = useState(false);
  useEffect(() => setTyping(false), [game.turnNo]);
  const t = CLUE_TEXT.en;
  const problem = (w) => (clueProblem(game, w) ? t.onBoard : null);
  const turnsLeft = coop && game.turns ? game.turns - game.turnNo + 1 : null;

  let banner;
  if (game.phase === 'clue') {
    banner = (
      <>
        🕵️ <b>{spyName}</b> {coop ? 'is the spymaster' : `(${teamName(game.turn)} spymaster)`} is thinking of a clue…
        <Clock endsAt={game.endsAt} timeUp={game.timeUp} />
      </>
    );
  } else {
    banner = (
      <>
        <span className="cn-clue">{clueText(game.clue)}</span>
        <span className="cn-guesses">{game.guessesLeft == null ? 'Guess as many as you like' : `${game.guessesLeft} guess${game.guessesLeft === 1 ? '' : 'es'} left`}</span>
        <Clock endsAt={game.endsAt} />
      </>
    );
  }

  return (
    <main className="cn-stage">
      <div className="cn-status">
        {coop ? (
          <>
            <span className="cn-left family">
              🕵️ <b>{v.left.f}</b> agents left
            </span>
            <span>
              Turn <b>{game.turnNo}</b>
              {game.turns ? ` of ${game.turns}` : ''}
              {turnsLeft === 1 && <b className="cn-last"> · last turn!</b>}
            </span>
            <span className="muted">💀 {game.cfg.coop.assassins} assassins</span>
          </>
        ) : (
          <>
            <span className={`cn-left red ${game.turn === 0 ? 'now' : ''}`}>
              Red <b>{v.left.r}</b>
            </span>
            <span className="muted">{game.series[0] + game.series[1] > 0 && `Games: Red ${game.series[0]} · Blue ${game.series[1]}`}</span>
            <span className={`cn-left blue ${game.turn === 1 ? 'now' : ''}`}>
              Blue <b>{v.left.b}</b>
            </span>
          </>
        )}
      </div>
      <div className={`cn-banner ${game.phase} ${teamCls}`}>{banner}</div>

      <div className="cn-layout">
        {coop ? <div aria-hidden="true" /> : <Roster game={game} team={0} withPhone={withPhone} />}
        <Grid board={game.board} shown={v.shown} revealedBy={game.revealed} points={points} selected={selected} onTap={game.phase === 'guess' ? tapCard : undefined} className="tv" />
        {coop ? <Roster game={game} team={0} withPhone={withPhone} coop /> : <Roster game={game} team={1} withPhone={withPhone} />}
      </div>

      <div className="cn-controls">
        {game.phase === 'clue' &&
          (typing ? (
            <div className="cn-tv-clue">
              <ClueForm
                compact
                problem={problem}
                onSend={(c) => {
                  act('clue', c);
                  setTyping(false);
                }}
              />
              <button className="btn small" onClick={() => setTyping(false)}>
                Cancel
              </button>
            </div>
          ) : (
            <>
              <button className="btn primary cn-big" onClick={() => setTyping(true)}>
                ✍️ Enter {spyName}'s clue here
              </button>
              {!spyHasPhone && (
                <button className="btn" onClick={() => setPeek('ask')}>
                  👀 Show {spyName} the key (P)
                </button>
              )}
              <span className="muted">{spyHasPhone ? `…or ${spyName} sends it from their phone.` : `${spyName} has no phone: peek at the key, then enter the clue here.`}</span>
            </>
          ))}
        {game.phase === 'guess' && (
          <>
            {selected != null ? (
              <>
                <button className="btn primary cn-big" onClick={() => tapCard(selected)}>
                  Turn over {game.board[selected].word.toUpperCase()} (Enter)
                </button>
                <button className="btn small" onClick={() => tapCard(null)}>
                  Cancel
                </button>
              </>
            ) : (
              <span className="muted">Guessers tap on their phones, or click a card here twice.</span>
            )}
            <button className="btn" onClick={() => act('endTurn')}>
              ✋ End the turn (E)
            </button>
            {!spyHasPhone && (
              <button className="btn small" onClick={() => setPeek('ask')}>
                👀 Key (P)
              </button>
            )}
          </>
        )}
      </div>
      {game.log.length > 0 && !coop && <ClueLog game={game} />}
    </main>
  );
}

function Roster({ game, team, withPhone, coop = false }) {
  const spy = spymasterNow(game);
  const list = game.players.map((p, i) => ({ ...p, i })).filter((p) => coop || p.team === team);
  return (
    <aside className={`cn-roster ${coop ? 'family' : TEAM_CLASS[team]} ${!coop && game.turn === team ? 'now' : ''}`}>
      <h3>{coop ? 'Family' : teamName(team)}</h3>
      <ul>
        {list.map((p) => {
          const isSpy = coop ? p.i === spy : game.spymasters[team] === p.i;
          return (
            <li key={p.i} className={isSpy ? 'spy' : ''}>
              {isSpy ? '🕵️' : withPhone.has(p.i) ? '📱' : '🗣️'} {p.name}
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

function ClueLog({ game }) {
  return (
    <div className="cn-log">
      {game.log.slice(-6).map((e, i) => (
        <span key={i} className={`cn-log-item ${TEAM_CLASS[e.team]}`}>
          {clueText(e)}
          {e.picks.length > 0 && <small> → {e.picks.map((p) => game.board[p.index].word).join(', ')}</small>}
        </span>
      ))}
    </div>
  );
}

// A spymaster without a phone looks at the key on the TV (everyone else looks away).
function Peek({ game, peek, setPeek }) {
  const spy = game.players[spymasterNow(game)]?.name ?? 'Spymaster';
  return (
    <div className="overlay cn-peek" onClick={() => setPeek(peek === 'ask' ? 'show' : null)}>
      {peek === 'ask' ? (
        <div className="cn-peek-card">
          <h2>Everyone but {spy}, look away! 🙈</h2>
          <button className="btn primary cn-big" onClick={(e) => (e.stopPropagation(), setPeek('show'))}>
            {spy}: show me the key
          </button>
          <button className="btn small" onClick={(e) => (e.stopPropagation(), setPeek(null))}>
            Cancel
          </button>
        </div>
      ) : (
        <div className="cn-peek-card wide" onClick={(e) => e.stopPropagation()}>
          <Grid board={game.board} shown={publicView(game).shown} secret={game.key} revealedBy={game.revealed} className="tv peek" />
          <button className="btn primary cn-big" onClick={() => setPeek(null)}>
            Got it: hide the key (Enter)
          </button>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the end

const WHY = {
  found: (who) => `${who} found all their agents!`,
  assassin: () => 'Somebody found the assassin! 💀',
  turns: () => 'Out of turns!',
  ended: () => 'The game was ended early.',
};

function Over({ game, onPlayAgain, onNewGame }) {
  const v = publicView(game);
  const coop = game.mode === 'coop';
  let title;
  let cls;
  if (coop) {
    title = game.winner === 'family' ? 'The family wins! 🎉' : game.why === 'ended' ? 'Game over' : 'The board wins this time…';
    cls = game.winner === 'family' ? 'family' : 'lost';
  } else {
    title = game.winner == null ? 'Game over' : `${teamName(game.winner)} wins! 🎉`;
    cls = game.winner == null ? '' : TEAM_CLASS[game.winner];
  }
  const why = coop
    ? game.winner === 'family'
      ? game.turns
        ? `Found every agent with ${game.turns - game.turnNo} turn${game.turns - game.turnNo === 1 ? '' : 's'} to spare.`
        : `Found every agent in ${game.turnNo} turn${game.turnNo === 1 ? '' : 's'}.`
      : WHY[game.why]?.()
    : game.why === 'assassin'
      ? `${teamName(1 - game.winner)} found the assassin! 💀`
      : WHY[game.why]?.(teamName(game.winner));
  const best = coop && game.turns ? coopBest(game.turns) : null;
  return (
    <main className="cn-stage cn-over">
      {game.winner != null && game.winner !== 'board' && <Celebration duration={game.newBest ? 12000 : 7000} sound={!(game.why === 'assassin' && config.sounds?.assassin)} />}
      <h1 className={`cn-winner ${cls}`}>{title}</h1>
      <p className="cn-why">{why}</p>
      {game.newBest && <p className="cn-best">🏆 New family best for {game.turns} turns!</p>}
      {!game.newBest && best && <p className="muted">Family best for {game.turns} turns: {best.spare} to spare</p>}
      {!coop && game.series[0] + game.series[1] > 0 && (
        <p className="cn-series">
          Games tonight: <span className="red">Red {game.series[0]}</span> · <span className="blue">Blue {game.series[1]}</span>
        </p>
      )}
      <Grid board={game.board} shown={v.shown} revealedBy={game.revealed} over className="tv" />
      <div className="row">
        {!coop && (
          <button className="btn primary cn-big" onClick={() => onPlayAgain(true)}>
            Play again: new spymasters
          </button>
        )}
        <button className={`btn ${coop ? 'primary cn-big' : ''}`} onClick={() => onPlayAgain(false)}>
          {coop ? 'Play again' : 'Play again: same spymasters'}
        </button>
        <button className="btn" onClick={onNewGame}>
          New players / settings
        </button>
      </div>
    </main>
  );
}

