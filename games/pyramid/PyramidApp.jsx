// Pyramid on the TV. The rules are in game.js; this file is the screens. The TV never shows a word that
// still has to be guessed: those are on the clue-giver's phone and the host remote.
//
// Host keys:  Enter: next step (start the clock, next team) · → or R: right · P: pass · X: bad clue
//             Space: pause · S: switch who gives the clues · ?: how to play · U: undo
import { useCallback, useEffect, useRef, useState } from 'react';
import { config, pickCircle, pickTiles, pools, source } from './content.js';
import { BOXES, SETS, leaders, nextStep, pairUp, publicView, reduce, score, secretFor, startGame, teamOf, undoTo } from './game.js';
import { loopPyramid, playPyramid, sameSong, volumeOf } from './sounds.js';
import { Clock, NEXT, Pips, Pyramid, dollars, howToSteps, teamColor, useOld } from './parts.jsx';
import { isMuted, playSound, setMuted } from '../../shared/sounds.js';
import { buzzersWanted, onPlayer, onRemote, removePhone, setHostInfo, startHost, syncGame, useBuzzHost } from '../../shared/phones/host.js';
import PhonesPanel from '../../shared/components/PhonesPanel.jsx';
import HostRemoteQr from '../../shared/components/HostRemoteQr.jsx';
import HowToPlay from '../../shared/components/HowToPlay.jsx';
import Celebration from '../../shared/components/Celebration.jsx';
import { RemovedPhones, normName, phoneNames } from '../../shared/components/TeamPicker.jsx';
import { secs } from '../../shared/time.js';
import './pyramid.css';

const SAVE_KEY = 'pyramid-save-v1';
const SETTINGS_KEY = 'pyramid-settings-v1';

// Test shortcuts: /?game=pyramid&demo=howto | pick | ready | play | result | circle | circlewin | over. A demo is never saved.
const DEMO = new URLSearchParams(window.location.search).get('demo');
function demoGame() {
  const now = Date.now();
  const teams = [
    { name: 'Mom & Ava', set: 'standard', members: [0, 1] },
    { name: 'Dad & Sam', set: 'kids', members: [2, 3] },
  ];
  let g = startGame({ players: ['Mom', 'Ava', 'Dad', 'Sam'].map((name) => ({ name })), teams, tiles: pickTiles(['standard', 'kids'], 6), cfg: config });
  const go = (...actions) => actions.forEach((a) => (g = reduce(g, { now, ...a })));
  const mark = (result, n = 1) => go(...Array.from({ length: n }, () => ({ type: 'mark', result })));
  if (DEMO === 'howto') return g;
  go({ type: 'begin' }, { type: 'choose', tile: 4 }, { type: 'start' });
  mark('right', 5);
  go({ type: 'stop' }, { type: 'next' });
  if (DEMO === 'pick') return g;
  go({ type: 'choose', tile: 1 });
  if (DEMO === 'ready') return g;
  go({ type: 'start' });
  mark('right', 3);
  mark('pass');
  mark('foul');
  if (DEMO === 'play') return g;
  go({ type: 'stop' });
  if (DEMO === 'result') return g;
  while (nextStep(g) !== 'circle') {
    go({ type: 'next', tiles: pickTiles(['standard', 'kids'], 2) }, { type: 'choose', tile: g.tiles.findIndex((t) => t.by == null) });
    go({ type: 'choose', tile: g.tiles.findIndex((t) => t.by == null) }, { type: 'start' });
    mark('right', g.run.team === 0 ? 4 : 2);
    go({ type: 'stop' });
  }
  go({ type: 'next', items: pickCircle('standard') }, { type: 'start' });
  mark('right', 3);
  if (DEMO === 'circle') return g;
  mark('right', 3);
  if (DEMO === 'circlewin') return g;
  go({ type: 'next' });
  return g;
}

function loadSaved() {
  if (DEMO) return demoGame();
  try {
    const g = JSON.parse(localStorage.getItem(SAVE_KEY));
    return g?.v === 1 && g.teams?.length ? g : null;
  } catch {
    return null;
  }
}

// Sounds for what just changed.
function soundsFor(prev, next) {
  if (next.phase === 'over' && prev.phase !== 'over') return playSound('fanfare', volumeOf('cheer')); // over the outro song (see "Music" below)
  if (next.phase === 'ready' && prev.phase !== 'ready') return playPyramid(next.run.kind === 'circle' ? 'circleIntro' : 'pick');
  if (next.phase === 'play' && prev.phase === 'ready') return playPyramid('start');
  if (next.tie && !prev.tie) return playPyramid('tie');
  if (prev.phase !== 'play') return;
  const { run } = next;
  const circle = run.kind === 'circle';
  const count = (g, m) => Object.values(g.run.marks).filter((x) => x === m).length;
  const right = count(next, 'right') > count(prev, 'right');
  if (right) playPyramid(circle ? 'circleRight' : 'right');
  else if (count(next, 'foul') > count(prev, 'foul')) playPyramid('foul');
  else if (next.phase === 'play' && run.queue[0] !== prev.run.queue[0]) playPyramid('pass');
  if (next.phase !== 'result') return;
  if (run.timeUp) playPyramid('timeUp');
  const all = count(next, 'right') === run.items.length;
  if (all) playPyramid(circle ? 'circleWin' : 'perfect', 350);
  else if (circle) playPyramid('circleLost', run.timeUp ? 900 : 350);
}

export default function PyramidApp() {
  const [game, setGame] = useState(loadSaved);
  const gameRef = useRef(game);
  const historyRef = useRef([]); // the games before each step, for Undo
  const [muted, setMutedState] = useState(isMuted());
  const [showPhones, setShowPhones] = useState(false);
  const [howTo, setHowTo] = useState(false); // the rules over the game (❓)
  const buzz = useBuzzHost();

  // Who can see the words: a clue-giver with a phone, or anybody holding the host remote.
  const withPhone = new Set(buzz.phones.filter((p) => p.team != null).map((p) => p.team));
  const hostless = !buzz.remotes;
  const canSee = Boolean(DEMO) || !hostless || withPhone.has(game?.giver);
  const canSeeRef = useRef(canSee);
  canSeeRef.current = canSee;

  const put = useCallback((next) => {
    gameRef.current = next;
    setGame(next);
  }, []);

  const dispatch = useCallback(
    (action, { undoable = true } = {}) => {
      const prev = gameRef.current;
      const next = reduce(prev, { now: Date.now(), ...action });
      if (next === prev) return;
      soundsFor(prev, next);
      if (undoable) historyRef.current = [...historyRef.current.slice(-80), prev];
      put(next);
    },
    [put]
  );

  // Every button, key, phone and remote press goes through here.
  const act = useCallback(
    (action, arg) => {
      const g = gameRef.current;
      if (!g) return;
      if (action === 'undo') {
        const prev = historyRef.current.pop();
        if (prev) put(undoTo(g, prev));
      } else if (action === 'begin' || action === 'stop' || action === 'end') dispatch({ type: action });
      else if (action === 'giver') dispatch({ type: 'giver', player: Number(arg) }, { undoable: false });
      else if (action === 'choose') dispatch({ type: 'choose', tile: Number(arg) });
      else if (action === 'start') canSeeRef.current && dispatch({ type: 'start' });
      else if (['right', 'pass', 'foul'].includes(action)) dispatch({ type: 'mark', result: action, index: Number.isInteger(arg) ? arg : null });
      else if (action === 'pause') dispatch({ type: 'pause' }, { undoable: false });
      else if (action === 'fix') dispatch({ type: 'fix', index: Number(arg) });
      else if (action === 'next') {
        const step = nextStep(g);
        const tied = step === 'tie' ? leaders(g) : [];
        dispatch({
          type: 'next',
          tiles: tied.length ? pickTiles(tied.map((t) => g.teams[t].set), tied.length) : null,
          items: step === 'circle' ? pickCircle(g.teams[leaders(g)[0]].set) : null,
        });
      }
    },
    [dispatch, put]
  );

  const start = (opts) => {
    historyRef.current = [];
    put(startGame({ ...opts, tiles: pickTiles(opts.teams.map((t) => t.set), opts.teams.length * opts.rounds), cfg: config }));
  };
  const playAgain = () => {
    const g = gameRef.current;
    start({ players: g.players, teams: g.teams, timer: g.timer, circleTime: g.circleTime, rounds: g.perTeam });
    act('begin'); // they've seen the rules
  };
  const newGame = () => {
    if (gameRef.current?.phase !== 'over' && !window.confirm('End this game and start over?')) return;
    historyRef.current = [];
    put(null);
  };

  // Save after every change so a refresh picks up where you left off.
  useEffect(() => {
    if (DEMO) return;
    if (game) localStorage.setItem(SAVE_KEY, JSON.stringify(game));
    else localStorage.removeItem(SAVE_KEY);
  }, [game]);

  // The clock: tick in the last 5 seconds, then time's up.
  const endsAt = game?.phase === 'play' ? game.run.endsAt : null;
  useEffect(() => {
    if (!endsAt) return undefined;
    let lastTick = null;
    const id = setInterval(() => {
      const s = Math.ceil((endsAt - Date.now()) / 1000);
      if (s <= 5 && s > 0 && s !== lastTick) playPyramid('tick');
      lastTick = s;
      if (Date.now() >= endsAt) dispatch({ type: 'tick' }, { undoable: false });
    }, 100);
    return () => clearInterval(id);
  }, [endsAt, dispatch]);

  // Phones: every player is a "team" of one on the phones. Only the clue-giver's gets the word.
  useEffect(() => {
    if (buzzersWanted()) startHost();
  }, []);
  const view = game ? { ...publicView(game), hostless } : null;
  const viewKey = JSON.stringify(view);
  const names = game ? game.players.map((p) => ({ name: p.name, score: 0 })) : [];
  const secret = secretFor(game, game?.giver);
  const secretKey = JSON.stringify(secret);
  useEffect(() => {
    syncGame(game?.phase ?? null, names, 'pyramid', view, secret ? { [game.giver]: secret } : null);
  }, [viewKey, secretKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Host remote.
  const phonesKey = [...withPhone].sort().join();
  useEffect(() => {
    setHostInfo(
      game
        ? { kind: 'pyramid', phase: game.phase, view: publicView(game), words: game.run?.items, current: game.run?.queue[0], next: nextStep(game), phones: game.players.map((_, i) => withPhone.has(i)) }
        : { kind: 'pyramid', phase: 'setup' }
    );
  }, [game, phonesKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => onRemote(act), [act]);

  // Players' phones: the team that's up picks its category and its clue-giver. Without a host remote, the
  // clue-giver also starts the clock and marks the words.
  useEffect(
    () =>
      onPlayer((player, action, arg) => {
        const g = gameRef.current;
        if (!g || g.phase === 'over') return;
        const up = teamOf(g, player) === publicView(g).team;
        if (!up) return;
        if (action === 'giver' || (action === 'choose' && g.phase === 'pick')) act(action, arg);
        else if (hostless && (action === 'next' || (player === g.giver && ['start', 'right', 'pass'].includes(action)))) act(action, arg);
      }),
    [act, hostless]
  );

  const switchGiver = useCallback(() => {
    const g = gameRef.current;
    const members = g?.teams[publicView(g).team]?.members ?? [];
    if (members.length) act('giver', members[(members.indexOf(g.giver) + 1) % members.length]);
  }, [act]);

  // Keyboard shortcuts for the host.
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select') || e.metaKey || e.altKey) return;
      const g = gameRef.current;
      if (!g || howTo || showPhones) return;
      const k = e.key.toLowerCase();
      if ((k === ' ' || k === 'enter') && document.activeElement?.tagName === 'BUTTON') document.activeElement.blur();
      if (k === 'u' || (e.ctrlKey && k === 'z')) act('undo');
      else if (e.ctrlKey) return;
      else if (k === 'enter' && !e.repeat) act({ intro: 'begin', ready: 'start', result: 'next' }[g.phase]);
      else if (k === '?' || k === 'h') setHowTo(true);
      else if (k === 's' && ['pick', 'ready'].includes(g.phase)) switchGiver();
      else if (g.phase !== 'play') return;
      else if (k === 'arrowright' || k === 'r') act('right');
      else if (k === 'p') act('pass');
      else if (k === 'x') act('foul');
      else if (k === ' ') act('pause');
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [act, howTo, showPhones, switchGiver]);

  const phase = game?.phase;
  const playing = game && !['intro', 'over'].includes(phase);
  // Music: the intro on the setup / how-to-play screens, then pickMusic until the clock starts (the same song in
  // both plays on without starting over); while the clock runs, the round's own; the outro on the winner screen.
  const oldWinner = useOld(phase === 'over');
  let music = null;
  if (!game || phase === 'intro') music = sameSong('intro', 'pickMusic') ? 'pickMusic' : 'intro';
  else if (phase === 'pick' || phase === 'ready') music = 'pickMusic';
  else if (endsAt) music = game.run.kind === 'circle' ? 'circleMusic' : 'think';
  else if (phase === 'over' && !oldWinner) music = 'winner';
  useEffect(() => (music ? loopPyramid(music, { once: music === 'intro' || music === 'winner' }) : undefined), [music, muted]);

  const toggleMute = () => {
    setMuted(!muted);
    setMutedState(!muted);
  };

  const rules = game && { title: 'How to play Pyramid', className: 'py-howto', ...howToSteps({ timer: game.timer, circleTime: game.circleTime, grand: game.cfg.circle.grand }) };
  return (
    <div className="app py-app">
      <header className="topbar">
        <span className="topbar-title">{config.title || 'PYRAMID'}</span>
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
          {playing && (
            <button className="btn small" onClick={() => act('undo')} disabled={!historyRef.current.length} title="Undo (U)">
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

      {!game && <Setup onStart={start} onPhones={() => setShowPhones(true)} />}
      {phase === 'intro' && <HowToPlay {...rules} startLabel="Show the pyramid" onStart={() => act('begin')} />}
      {playing && (
        <main className="py-stage" style={{ '--py-team': teamColor(view.team) }}>
          <Scores view={view} />
          {phase === 'pick' && <Pick view={view} act={act} onSwitch={switchGiver} />}
          {phase === 'ready' && <Ready view={view} act={act} onSwitch={switchGiver} canSee={canSee} hostless={hostless} onPhones={() => setShowPhones(true)} />}
          {phase === 'play' && <Play view={view} act={act} cfg={game.cfg} />}
          {phase === 'result' && <Result game={game} view={view} act={act} />}
        </main>
      )}
      {phase === 'over' && <Over game={game} onPlayAgain={playAgain} onNewGame={newGame} />}

      {howTo && rules && <HowToPlay {...rules} overlay onClose={() => setHowTo(false)} />}
      {showPhones && (
        <PhonesPanel teams={names} onClose={() => setShowPhones(false)}>
          <HostRemoteQr
            code={buzz.code}
            remotes={buzz.remotes ?? 0}
            game="pyramid"
            label="run the clock and mark the words"
            note="The host remote shows every word, so only the host should scan this. Players use the code above."
          />
        </PhonesPanel>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- setup

const clockLabel = (n) => (n < 60 ? `${n} seconds` : secs(n * 1000));

function loadSettings() {
  const base = { timer: 30, circleTime: 60, rounds: 0 }; // rounds 0: 3 each for two teams, 2 each for more
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(SETTINGS_KEY)) };
  } catch {
    return base;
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
  const host = useBuzzHost();

  // Everyone who joins from a phone is a player; typed names are for players without a phone.
  const nextId = useRef(5);
  const [typed, setTyped] = useState([1, 2, 3, 4].map((n) => ({ id: `t${n}`, name: `Player ${n}` })));
  const [touched, setTouched] = useState(false);
  const typedNames = new Set(typed.map((p) => normName(p.name)));
  const phones = phoneNames(host).filter((n) => !typedNames.has(normName(n)));
  useEffect(() => {
    if (!phones.length || touched) return;
    setTyped([]);
    setTouched(true);
  }, [phones.length, touched]);
  const edit = (list) => {
    setTouched(true);
    setTyped(list);
  };
  const players = [...phones.map((name) => ({ id: `p${normName(name)}`, name, phone: true })), ...typed.map((p, i) => ({ ...p, name: p.name.trim() || `Player ${phones.length + i + 1}` }))];

  // Teams are the players two by two, in this order. Tapping two players swaps them.
  const [order, setOrder] = useState([]);
  const [picked, setPicked] = useState(null);
  const inOrder = [...order.map((id) => players.find((p) => p.id === id)).filter(Boolean), ...players.filter((p) => !order.includes(p.id))];
  const [teamInfo, setTeamInfo] = useState({}); // { team index: { name, set } }
  const teams = pairUp(inOrder).map((members, i) => ({ members, set: teamInfo[i]?.set ?? 'standard', typed: teamInfo[i]?.name ?? '', auto: members.map((p) => p.name).join(' & ') }));
  const setInfo = (i, patch) => setTeamInfo((old) => ({ ...old, [i]: { ...old[i], ...patch } }));
  const tap = (id) => {
    if (picked == null) return setPicked(id);
    if (picked !== id) {
      const ids = inOrder.map((p) => p.id);
      const [a, b] = [ids.indexOf(picked), ids.indexOf(id)];
      if (a >= 0 && b >= 0) [ids[a], ids[b]] = [ids[b], ids[a]];
      setOrder(ids);
    }
    setPicked(null);
  };
  const shuffle = () => {
    const ids = players.map((p) => p.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setOrder(ids);
    setPicked(null);
  };

  const names = players.map((p) => normName(p.name));
  const twins = names.some((n, i) => names.indexOf(n) !== i);
  const problem = players.length < 2 ? 'You need at least two players: one to give clues and one to guess.' : twins ? 'Two players have the same name. Change one so everyone gets the right screen.' : null;
  const autoRounds = teams.length > 2 ? 2 : 3;
  const rounds = s.rounds || autoRounds;

  const submit = (e) => {
    e.preventDefault();
    if (problem) return;
    onStart({
      players: inOrder.map((p) => ({ name: p.name })),
      teams: teams.map((t) => ({ name: t.typed.trim() || t.auto, set: t.set, members: t.members.map((p) => inOrder.indexOf(p)) })),
      timer: s.timer,
      circleTime: s.circleTime,
      rounds,
    });
  };

  return (
    <form className="setup py-setup" onSubmit={submit}>
      <Logo />
      <p className="py-tagline">Teams of two. Give clues, guess fast, beat the clock.</p>
      {source.error && <p className="muted">Using the built-in categories. Add a "Pyramid" tab to your Google Sheet to use your own.</p>}
      {source.kind === 'sheet' && <p className="muted">Categories from your Google Sheet{source.skipped ? ` (${source.skipped} skipped: each one needs 7 words)` : ''}</p>}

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
            Show QR code and host remote
          </button>
        </p>
      )}
      <RemovedPhones />
      {phones.map((n) => (
        <div className="team-row phone-row" key={n}>
          <span className="phone-player">📱 {n}</span>
          <button type="button" className="btn small" onClick={() => removePhone(n)} aria-label={`Remove ${n}`}>
            ✕
          </button>
        </div>
      ))}
      {typed.map((p, i) => (
        <div className="team-row" key={p.id}>
          <input value={p.name} maxLength={20} aria-label={`Player ${phones.length + i + 1} name`} onChange={(e) => edit(typed.map((x) => (x.id === p.id ? { ...x, name: e.target.value } : x)))} />
          <button type="button" className="btn small" onClick={() => edit(typed.filter((x) => x.id !== p.id))} aria-label={`Remove ${p.name}`}>
            ✕
          </button>
        </div>
      ))}
      <button type="button" className="btn small" onClick={() => edit([...typed, { id: `t${nextId.current++}`, name: `Player ${players.length + 1}` }])}>
        + Add a player without a phone
      </button>

      <h2>Teams</h2>
      {players.length > 2 && <p className="muted">{picked ? 'Now tap the player to swap with.' : 'Tap two players to swap them.'}</p>}
      {teams.map((t, i) => (
        <div className="py-team-card" key={i} style={{ '--py-team': teamColor(i) }}>
          <input value={t.typed} maxLength={24} placeholder={t.auto} aria-label={`Team ${i + 1} name`} onChange={(e) => setInfo(i, { name: e.target.value })} />
          <div className="py-members">
            {t.members.map((p) => (
              <button type="button" key={p.id} className={`btn small ${picked === p.id ? 'primary' : ''}`} aria-pressed={picked === p.id} onClick={() => tap(p.id)}>
                {p.phone ? '📱 ' : ''}
                {p.name}
              </button>
            ))}
          </div>
          <select value={t.set} aria-label={`Words for team ${i + 1}`} onChange={(e) => setInfo(i, { set: e.target.value })}>
            {Object.entries(SETS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>
      ))}
      {players.length > 2 && (
        <button type="button" className="btn small" onClick={shuffle}>
          🔀 Shuffle the teams
        </button>
      )}
      {problem && <p className="notice">{problem}</p>}

      <h2>Timers</h2>
      <label className="py-option">
        <span>Each round</span>
        <select value={s.timer} onChange={(e) => set({ timer: Number(e.target.value) })}>
          {config.timerOptions.map((n) => (
            <option key={n} value={n}>
              {clockLabel(n)}
            </option>
          ))}
        </select>
      </label>
      <label className="py-option">
        <span>Winner's Circle</span>
        <select value={s.circleTime} onChange={(e) => set({ circleTime: Number(e.target.value) })}>
          {config.circleOptions.map((n) => (
            <option key={n} value={n}>
              {n ? clockLabel(n) : 'Skip it'}
            </option>
          ))}
        </select>
      </label>
      <label className="py-option">
        <span>Rounds for each team</span>
        <select value={s.rounds} onChange={(e) => set({ rounds: Number(e.target.value) })}>
          <option value={0}>Automatic ({autoRounds})</option>
          {config.roundOptions.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>

      <button type="submit" className="btn primary py-big" disabled={Boolean(problem)}>
        Next: how to play ▶
      </button>
      <p className="muted">
        {pools.standard.main.length} regular, {pools.kids.main.length} kids and {pools.spanish.main.length} Spanish categories
      </p>
    </form>
  );
}

const Logo = () => (
  <h1 className="py-logo">
    <small>THE {dollars(config.circle.grand)}</small>
    PYRAMID
  </h1>
);

// ---------------------------------------------------------------- the game

function Scores({ view }) {
  return (
    <div className="py-scores">
      {view.duos.map((t, i) => (
        <div key={i} className={`py-score ${view.team === i ? 'now' : ''}`} style={{ '--py-team': teamColor(i) }}>
          <span>{t.name}</span>
          <b>{t.score}</b>
        </div>
      ))}
    </div>
  );
}

// "Mom gives the clues, Ava guesses", with a button to switch.
function Roles({ view, onSwitch }) {
  const { members } = view.duos[view.team];
  const name = (p) => view.players[p].name;
  return (
    <p className="py-who">
      <span>
        🗣️ <b>{name(view.giver)}</b> gives the clues
      </span>
      <span>
        🤔 <b>{members.filter((p) => p !== view.giver).map(name).join(' & ')}</b> guesses
      </span>
      <button className="btn small" onClick={onSwitch} title="Switch (S)">
        🔀 Switch
      </button>
    </p>
  );
}

function Pick({ view, act, onSwitch }) {
  return (
    <>
      <h1 className="py-headline">
        {view.tie && <small>Tie-breaker!</small>}
        <b>{view.duos[view.team].name}</b>, pick a category
      </h1>
      <Pyramid
        count={view.tiles.length}
        box={(i) => {
          const tile = view.tiles[i];
          return (
            <button key={i} className={`py-box ${tile.by != null ? 'done' : ''}`} disabled={tile.by != null} style={tile.by != null ? { '--py-by': teamColor(tile.by) } : null} onClick={() => act('choose', i)}>
              <span>{tile.title}</span>
            </button>
          );
        }}
      />
      <Roles view={view} onSwitch={onSwitch} />
    </>
  );
}

function Ready({ view, act, onSwitch, canSee, hostless, onPhones }) {
  const { run } = view;
  const circle = run.kind === 'circle';
  const giver = view.players[view.giver].name;
  return (
    <div className="py-card">
      <h1 className="py-title">{run.title}</h1>
      <p className="py-hint">{circle ? `${view.duos[view.team].name}: name all six categories in ${run.time} seconds.` : run.hint}</p>
      <Roles view={view} onSwitch={onSwitch} />
      {canSee ? (
        <>
          <button className="btn primary py-big" onClick={() => act('start')}>
            ▶ Start the clock (Enter)
          </button>
          <p className="muted">{hostless ? `No host remote is connected, so ${giver}'s phone starts the clock and marks the words.` : 'Or start it from the host remote.'}</p>
        </>
      ) : (
        <>
          <p className="notice">{giver} needs a phone to see the words. Scan in, connect the host remote, or switch who gives the clues.</p>
          <button className="btn primary" onClick={onPhones}>
            📱 Show the QR codes
          </button>
        </>
      )}
    </div>
  );
}

function Controls({ run, act }) {
  return (
    <div className="py-controls">
      <button className="btn small" disabled={run.paused} onClick={() => act('right')}>
        ✓ Right (→)
      </button>
      <button className="btn small" disabled={run.paused} onClick={() => act('pass')}>
        ⏭ Pass (P)
      </button>
      <button className="btn small" disabled={run.paused} onClick={() => act('foul')}>
        🐦 Bad clue (X)
      </button>
      <button className="btn small" onClick={() => act('pause')}>
        {run.paused ? '▶ Go on (Space)' : '⏸ Pause (Space)'}
      </button>
    </div>
  );
}

// The Winner's Circle boxes. A box opens when it's been guessed.
function CirclePyramid({ run, values }) {
  return (
    <Pyramid
      count={BOXES}
      fromBottom
      className="circle"
      box={(i) => (
        <div key={i} className={`py-box ${run.marks[i] ?? (run.shown[i] ? 'missed' : '')} ${run.box === i ? 'now' : ''}`}>
          <span>{run.shown[i] ?? dollars(values[i] ?? 0)}</span>
        </div>
      )}
    />
  );
}

function Play({ view, act, cfg }) {
  const { run } = view;
  const got = run.shown.filter((_, i) => run.marks[i] === 'right');
  if (run.kind === 'circle') {
    return (
      <>
        <div className="py-circle">
          <CirclePyramid run={run} values={cfg.circle.values} />
          <Clock run={run} />
        </div>
        <Controls run={run} act={act} />
      </>
    );
  }
  return (
    <>
      <div className="py-play">
        <div>
          <h1 className="py-title">{run.title}</h1>
          <p className="py-hint">{run.hint}</p>
          <Pips total={run.total} marks={run.marks} />
        </div>
        <Clock run={run} />
        <ul className="py-got">
          {got.map((w) => (
            <li key={w}>✓ {w}</li>
          ))}
        </ul>
      </div>
      <Controls run={run} act={act} />
    </>
  );
}

function Result({ game, view, act }) {
  const { run } = view;
  const all = run.right === run.total;
  const next = (
    <button className="btn primary py-big" onClick={() => act('next')}>
      {NEXT[nextStep(game)]} (Enter)
    </button>
  );
  if (run.kind === 'circle') {
    return (
      <>
        {all && <Celebration duration={9000} sound volume={volumeOf('fireworks')} />}
        <h1 className="py-headline">
          <b>{all ? `${dollars(view.circle.prize)}!` : dollars(view.circle.prize)}</b>
          <small>{all ? 'All six! They made it to the top.' : `${run.right} of ${run.total} boxes`}</small>
        </h1>
        <CirclePyramid run={run} values={game.cfg.circle.values} />
        {next}
      </>
    );
  }
  return (
    <div className="py-card">
      <h1 className="py-title">{run.title}</h1>
      <div className="py-points">
        {run.right} <small>out of {run.total}{all && '. Perfect!'}</small>
      </div>
      <ul className="py-words">
        {run.shown.map((w, i) => (
          <li key={i}>
            <button className={run.marks[i] ?? 'missed'} aria-pressed={run.marks[i] === 'right'} title="Marked wrong? Click to change it." onClick={() => act('fix', i)}>
              {run.marks[i] === 'right' ? '✓' : '✗'} {w}
            </button>
          </li>
        ))}
      </ul>
      {next}
    </div>
  );
}

function Over({ game, onPlayAgain, onNewGame }) {
  const top = leaders(game);
  const ranked = game.teams.map((t, i) => ({ ...t, i, score: score(game, i) })).sort((a, b) => b.score - a.score);
  return (
    <main className="py-stage py-over">
      <Celebration duration={9000} sound volume={volumeOf('fireworks')} />
      <h1 className="py-headline">
        <small>{top.length > 1 ? "It's a tie!" : 'Winners'}</small>
        <b>{top.map((i) => game.teams[i].name).join(' and ')}</b>
      </h1>
      {game.circle && <p className="py-points">{dollars(game.circle.prize)}</p>}
      {game.teams.length > 1 && (
        <ol className="podium">
          {ranked.map((t) => (
            <li key={t.i} className={top.includes(t.i) ? 'winner' : ''}>
              <span>{t.name}</span>
              <span>
                {t.score} point{t.score === 1 ? '' : 's'}
              </span>
            </li>
          ))}
        </ol>
      )}
      <div className="row">
        <button className="btn primary py-big" onClick={onPlayAgain}>
          Play again
        </button>
        <button className="btn" onClick={onNewGame}>
          New teams / settings
        </button>
      </div>
    </main>
  );
}
