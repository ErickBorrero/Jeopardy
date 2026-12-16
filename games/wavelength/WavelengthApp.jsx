// Wavelength on the TV. The rules are in game.js; this file is the screens.
//
// Host keys:  Enter: next step (deal → clue given → lock in → reveal → next card)
//             ← / →: move the host's dial (Shift: bigger steps) · S: new card · H: next hinter
//             P: peek at the target (for a hinter without a phone) · U: undo
import { useCallback, useEffect, useRef, useState } from 'react';
import { bestFor, config, localScores, onSheetScores, pickCard, pools, randomTarget, saveScore, source } from './content.js';
import { SETS, complete, familyDial, guessers, publicView, ratingFor, reduce, setOf, startGame } from './game.js';
import { loopWave, playWave } from './sounds.js';
import Dial, { Ends } from './Dial.jsx';
import { isMuted, playSound, setMuted } from '../../shared/sounds.js';
import { buzzersWanted, onPlayer, onRemote, setHostInfo, removePhone, startHost, syncGame, useBuzzHost } from '../../shared/phones/host.js';
import PhonesPanel from '../../shared/components/PhonesPanel.jsx';
import HostRemoteQr from '../../shared/components/HostRemoteQr.jsx';
import Celebration from '../../shared/components/Celebration.jsx';
import { RemovedPhones, phoneNames } from '../../shared/components/TeamPicker.jsx';
import { useNow } from '../../shared/time.js';
import './wavelength.css';

const SAVE_KEY = 'wavelength-save-v1';
const SHUTTER_MS = 1450; // a bit longer than the shutter's swing in wavelength.css (1.4s)
const SETTINGS_KEY = 'wavelength-settings-v1';
const norm = (s) => (s || '').trim().toLowerCase();
const secs = (ms) => {
  const s = Math.ceil(Math.max(0, ms) / 1000);
  return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}`;
};
export const SET_TAGS = { kids: 'Kids', spanish: 'Español' };

// Test shortcuts: /?game=wavelength&demo=guess (a card being guessed), &demo=reveal, &demo=over.
// A demo game is never saved.
const DEMO = new URLSearchParams(window.location.search).get('demo');
function demoGame() {
  const players = [{ name: 'Mom' }, { name: 'Dad' }, { name: 'Ava' }, { name: 'Sam' }];
  let g = startGame({ players, cfg: config });
  const now = Date.now();
  g = reduce(g, { type: 'deal', spectrum: { id: 'demo', left: 'Cold', right: 'Hot', set: 'standard' }, target: 31, now });
  if (DEMO === 'guess' || DEMO === 'reveal') {
    g = reduce(g, { type: 'clue', now });
    g = reduce(g, { type: 'mark', player: 1, value: 24 });
    g = reduce(g, { type: 'mark', player: 2, value: 40 });
    g = reduce(g, { type: 'mark', player: 3, value: 33 });
    g = reduce(g, { type: 'ready', player: 3 });
  }
  if (DEMO === 'reveal') g = reduce(reduce(g, { type: 'lock' }), { type: 'reveal' });
  if (DEMO === 'over') {
    g = { ...g, phase: 'over', card: 8, total: 8, score: 22, bullseyes: 1, saved: true };
  }
  return g;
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

// Sounds for what just changed.
function soundsFor(prev, next) {
  if (next.phase === 'think' && (prev.phase !== 'think' || prev.round?.spectrum.id !== next.round?.spectrum.id)) return playWave('deal');
  if (next.phase === 'guess' && prev.phase === 'think') return playWave('clue');
  if (next.phase === 'locked' && prev.phase !== 'locked') return playWave('lock');
  if (next.phase === 'reveal' && prev.phase !== 'reveal') {
    playWave('reveal');
    const p = next.round.points;
    const name = p === next.cfg.points[0] ? 'bullseye' : p === next.cfg.points[1] ? 'good' : p > 0 ? 'ok' : 'miss';
    playWave(name, 1400);
    if (next.round.bonusCard) playWave('bonusCard', 3200);
  }
  if (next.phase === 'over' && prev.phase !== 'over') {
    playSound('fanfare');
    playWave('winner');
  }
}

export default function WavelengthApp() {
  const [game, setGame] = useState(loadSaved);
  const gameRef = useRef(game);
  const [history, setHistory] = useState([]);
  const [muted, setMutedState] = useState(isMuted());
  const [showPhones, setShowPhones] = useState(false);
  const [peek, setPeek] = useState(null); // null | 'ask' | 'show': the hinter looks at the TV
  const buzz = useBuzzHost();
  const buzzRef = useRef(buzz);
  buzzRef.current = buzz;

  const commit = useCallback((next, prev, { undoable = true } = {}) => {
    if (next === prev) return;
    soundsFor(prev, next);
    gameRef.current = next;
    if (undoable) setHistory((h) => [...h.slice(-60), prev]);
    setGame(next);
  }, []);

  const dispatch = useCallback(
    (action, opts) => {
      const prev = gameRef.current;
      if (!prev) return;
      commit(reduce(prev, { now: Date.now(), ...action }), prev, opts);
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

  // A new card for whoever will be the hinter.
  const deal = useCallback(
    (extra = {}) => {
      const g = gameRef.current;
      if (!g) return;
      let hinter = g.hinter;
      if (extra.nextHinter || (g.phase === 'reveal' && !extra.skip)) hinter = (g.hinter + 1) % g.players.length;
      const spectrum = pickCard(setOf(g, hinter), g.usedIds);
      if (spectrum) dispatch({ type: 'deal', spectrum, target: randomTarget(), ...extra });
    },
    [dispatch]
  );

  // The players with a phone connected right now (they're the ones the dial waits for).
  const phonePlayers = () => [...new Set(buzzRef.current.phones.filter((p) => p.team != null).map((p) => p.team))];

  // Every button, key and remote press goes through here.
  const act = useCallback(
    (action, arg) => {
      const g = gameRef.current;
      if (!g) return;
      if (action === 'undo') return undo();
      if (action === 'enter') {
        if (g.phase === 'intro') return deal();
        if (g.phase === 'think') return dispatch({ type: 'clue' });
        if (g.phase === 'guess') return dispatch({ type: 'lock' });
        if (g.phase === 'locked') return dispatch({ type: 'reveal' });
        if (g.phase === 'reveal') return g.card < g.total ? deal() : dispatch({ type: 'finish' });
        return;
      }
      if (action === 'deal' || action === 'next') {
        if (g.phase === 'intro' || (g.phase === 'reveal' && g.card < g.total)) deal();
        else if (g.phase === 'reveal') dispatch({ type: 'finish' });
        return;
      }
      if (action === 'skipCard') return deal({ skip: true });
      if (action === 'skipHinter') return deal({ nextHinter: true });
      if (action === 'nudge') return dispatch({ type: 'nudge', delta: Number(arg) || 0 }, { undoable: false });
      if (action === 'setDial') return dispatch({ type: 'setDial', value: Number(arg) }, { undoable: false });
      if (action === 'firstHinter') return dispatch({ type: 'firstHinter', player: Number(arg) });
      if (['clue', 'lock', 'unlock', 'reveal', 'finish', 'end', 'clearMarkers'].includes(action)) return dispatch({ type: action });
    },
    [deal, dispatch, undo]
  );

  const start = (opts) => {
    const g = startGame({ ...opts, cfg: config });
    gameRef.current = g;
    setHistory([]);
    setGame(g);
  };
  const playAgain = () => {
    const g = gameRef.current;
    if (!g) return;
    start({ players: g.players, set: g.set, deck: g.deck, bonus: g.bonus, timer: g.timer, band: g.cfg.band });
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

  // The end: save the score (once) and see if it's a new family best.
  useEffect(() => {
    const g = gameRef.current;
    if (!g || g.phase !== 'over' || g.saved || DEMO) return;
    const best = bestFor(g.deck);
    const rec = {
      date: new Date().toISOString().slice(0, 10),
      score: g.score,
      deck: g.deck,
      cards: g.played.length,
      bullseyes: g.bullseyes,
      rating: ratingFor(g, config.ratings),
      players: g.players.map((p) => p.name).join(', '),
      set: SETS[g.set] ?? g.set,
    };
    // A game ended early doesn't count (it would be compared with whole games).
    const newBest = complete(g) && saveScore(rec);
    const next = { ...g, saved: true, newBest, bestBefore: best?.score ?? null };
    gameRef.current = next;
    setGame(next);
  }, [game?.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // The talk-it-over clock: lock in when it runs out, tick in the last 10 seconds.
  const endsAt = game?.phase === 'guess' ? game.round?.endsAt : null;
  useEffect(() => {
    if (!endsAt) return undefined;
    let lastTick = null;
    const id = setInterval(() => {
      const now = Date.now();
      const s = Math.ceil((endsAt - now) / 1000);
      if (s <= 10 && s > 0 && s !== lastTick) playWave('tick');
      lastTick = s;
      if (now >= endsAt) dispatch({ type: 'tick', now });
    }, 200);
    return () => clearInterval(id);
  }, [endsAt, dispatch]);

  // Phones: every player is a "team" of one on the phones. The hinter's phone also gets the target.
  useEffect(() => {
    if (buzzersWanted()) startHost();
  }, []);
  const view = publicView(game);
  const viewKey = JSON.stringify(view);
  const teams = game ? game.players.map((p) => ({ name: p.name, score: game.score })) : [];
  const teamsKey = JSON.stringify(teams);
  const secretTarget = game && ['think', 'guess', 'locked'].includes(game.phase) ? game.round?.target : null;
  const secrets = game ? { [game.hinter]: { target: secretTarget } } : null;
  const secretsKey = JSON.stringify(secrets);
  const sets = game ? game.players.map((p) => p.set) : [];
  const setsKey = JSON.stringify(sets);
  useEffect(() => {
    syncGame(game?.phase ?? null, teams, 'wavelength', view && { ...view, sets }, secrets);
  }, [game?.phase, teamsKey, viewKey, secretsKey, setsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Host remote.
  useEffect(() => {
    setHostInfo(hostInfo(game, buzz));
  }, [game, buzz.phones]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => onRemote((action, arg) => act(action, arg)), [act]);

  // Players' phones: their marker and "I'm happy"; the hinter says when the clue is out or asks for a new card.
  useEffect(
    () =>
      onPlayer((player, action, arg) => {
        const g = gameRef.current;
        if (!g) return;
        if (action === 'mark') dispatch({ type: 'mark', player, value: Number(arg) }, { undoable: false });
        else if (action === 'ready') dispatch({ type: 'ready', player, on: arg !== false, waitFor: phonePlayers() }, { undoable: false });
        else if (action === 'clue' && player === g.hinter) dispatch({ type: 'clue' });
        else if (action === 'skipCard' && player === g.hinter && g.phase === 'think') deal({ skip: true });
      }),
    [dispatch, deal]
  );

  // Keyboard shortcuts for the host.
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select') || e.metaKey || e.altKey) return;
      const g = gameRef.current;
      if (!g) return;
      const k = e.key.toLowerCase();
      if ((k === ' ' || k === 'enter') && document.activeElement?.tagName === 'BUTTON') document.activeElement.blur();
      if (k === 'u' || (e.ctrlKey && k === 'z')) undo();
      else if (e.ctrlKey) return;
      else if (k === 'enter') {
        if (peek) setPeek(null);
        else act('enter');
      } else if (k === 'arrowleft') act('nudge', e.shiftKey ? -5 : -1);
      else if (k === 'arrowright') act('nudge', e.shiftKey ? 5 : 1);
      else if (k === 's' && ['think', 'guess'].includes(g.phase)) act('skipCard');
      else if (k === 'h' && ['think', 'guess'].includes(g.phase)) act('skipHinter');
      else if (k === 'p' && ['think', 'guess'].includes(g.phase)) setPeek((p) => (p ? null : 'ask'));
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [act, undo, peek]);

  // No peeking once the card changes or the family is past guessing.
  const cardId = game?.round?.spectrum?.id;
  useEffect(() => setPeek(null), [cardId, game?.hinter]);
  useEffect(() => {
    if (!['think', 'guess'].includes(game?.phase)) setPeek(null);
  }, [game?.phase]);

  const playing = game && !['intro', 'over'].includes(game.phase);
  // Music: the intro on the start screens, once; the think music for the whole game, card after card.
  const music = !game || game.phase === 'intro' ? 'intro' : playing ? 'think' : null;
  useEffect(() => (music ? loopWave(music, { once: music === 'intro' }) : undefined), [music, muted]);

  const toggleMute = () => {
    setMuted(!muted);
    setMutedState(!muted);
  };

  return (
    <div className="app wl-app">
      <header className="topbar">
        <span className="topbar-title">{config.title || 'WAVELENGTH'}</span>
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
          {game && game.phase !== 'over' && (
            <button className="btn small" onClick={undo} disabled={!history.length} title="Undo (U)">
              ↩ Undo
            </button>
          )}
          {playing && (
            <button className="btn small" onClick={() => window.confirm('End the game now and see the family score?') && act('end')}>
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

      {!game && <WavelengthSetup onStart={start} onPhones={() => setShowPhones(true)} />}
      {game?.phase === 'intro' && <Intro game={game} act={act} />}
      {playing && <CardScreen game={game} act={act} buzz={buzz} peek={peek} setPeek={setPeek} />}
      {game?.phase === 'over' && <Over game={game} onPlayAgain={playAgain} onNewGame={newGame} />}

      {showPhones && (
        <PhonesPanel teams={teams} onClose={() => setShowPhones(false)}>
          <HostRemoteQr code={buzz.code} remotes={buzz.remotes ?? 0} game="wavelength" />
        </PhonesPanel>
      )}
    </div>
  );
}

// What the host remote shows: the target too, so keep that phone away from the family!
function hostInfo(g, buzz) {
  if (!g) return { kind: 'wavelength', phase: 'setup' };
  const withPhone = new Set(buzz.phones.filter((p) => p.team != null).map((p) => p.team));
  return {
    kind: 'wavelength',
    phase: g.phase,
    view: publicView(g),
    target: g.round?.target ?? null,
    manual: g.round?.manual ?? 50,
    players: g.players.map((p, i) => ({ name: p.name, phone: withPhone.has(i) })),
    rating: g.phase === 'over' ? ratingFor(g, config.ratings) : null,
  };
}

// ---------------------------------------------------------------- setup

const DECKS = config.deckOptions ?? [5, 7, 10, 12, 15];
const TIMERS = config.timerOptions ?? [0, 30, 45, 60, 90, 120];
const BANDS = config.bandWidths ?? { normal: 4, wide: 5, extraWide: 6 };
const BAND_LABELS = { normal: 'Normal', wide: 'Wide (easier)', extraWide: 'Extra wide (easiest)' };

function loadSettings() {
  const base = { set: 'standard', deck: 7, timer: 0, bonus: true, band: 'normal' };
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(SETTINGS_KEY)) };
  } catch {
    return base;
  }
}

function WavelengthSetup({ onStart, onPhones }) {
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
  const [names, setNames] = useState(['Player 1', 'Player 2', 'Player 3']);
  const [playerSets, setPlayerSets] = useState({}); // lowercased name → set, when it differs from the main set
  const [, rerender] = useState(0);
  useEffect(() => onSheetScores(() => rerender((n) => n + 1)), []);
  const host = useBuzzHost();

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
  const setOfName = (n) => playerSets[norm(n)] ?? s.set;
  const best = bestFor(s.deck);
  const count = pools[s.set]?.length ?? 0;
  const canStart = list.length >= 2;

  const submit = (e) => {
    e.preventDefault();
    if (!canStart) return;
    onStart({
      players: list.map((p) => ({ name: p.name, set: setOfName(p.name) })),
      set: s.set,
      deck: s.deck,
      timer: s.timer,
      bonus: s.bonus,
      band: BANDS[s.band] ?? config.bandWidth,
    });
  };

  const setPicker = (n) => (
    <select className="wl-player-set" value={setOfName(n)} onChange={(e) => setPlayerSets({ ...playerSets, [norm(n)]: e.target.value })} aria-label={`Cards for ${n}`} title="Cards this player gets when they're the hinter">
      {Object.entries(SETS).map(([k, label]) => (
        <option key={k} value={k}>
          {label}
        </option>
      ))}
    </select>
  );

  return (
    <form className="setup wl-setup" onSubmit={submit}>
      <h1 className="logo wl-logo">
        WAVE<span>LENGTH</span>
      </h1>
      <p className="wl-tagline">One family, one dial. Read each other's minds!</p>
      <p className="muted">
        {source.kind === 'sheet'
          ? `${count} cards from your Google Sheet`
          : `${count} built-in cards. Add a "Wavelength" tab to your Google Sheet to use your own.`}
      </p>
      {source.error && <p className="notice">Couldn't load the Wavelength tab ({source.error}). Using the built-in cards.</p>}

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
      <p className="muted wl-note">
        Phones move their own marker on the dial. Players without a phone just talk it over; the host moves the dial for them.
      </p>

      {phones.map((n) => (
        <div className="team-row phone-row" key={`phone-${n}`}>
          <span className="phone-player">📱 {n}</span>
          {setPicker(n)}
          <button type="button" className="btn small" onClick={() => removePhone(n)} aria-label={`Remove ${n}`}>
            ✕
          </button>
        </div>
      ))}
      {names.map((n, i) => (
        <div className="team-row" key={i}>
          <input value={n} maxLength={24} aria-label={`Player ${i + 1} name`} onChange={(e) => edit(names.map((x, j) => (j === i ? e.target.value : x)))} />
          {setPicker(n.trim() || `Player ${phones.length + i + 1}`)}
          <button type="button" className="btn small" onClick={() => edit(names.filter((_, j) => j !== i))} aria-label="Remove player">
            ✕
          </button>
        </div>
      ))}
      <button type="button" className="btn small" onClick={() => edit([...names, `Player ${phones.length + names.length + 1}`])}>
        + Add a player
      </button>
      {!canStart && <p className="muted">You need at least 2 players: one gives the clue, the rest guess.</p>}

      <div className="wl-options">
        <label className="wl-option">
          <span>Cards</span>
          <select value={s.set} onChange={(e) => set({ set: e.target.value })}>
            {Object.entries(SETS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <p className="muted wl-note">Each player can also get their own cards when they're the hinter (the menu next to their name).</p>
        <label className="wl-option">
          <span>Cards in the deck</span>
          <select value={s.deck} onChange={(e) => set({ deck: Number(e.target.value) })}>
            {DECKS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label className="wl-option wl-check">
          <span>A bullseye earns a bonus card</span>
          <input type="checkbox" checked={s.bonus} onChange={(e) => set({ bonus: e.target.checked })} />
        </label>
        <label className="wl-option">
          <span>Timer to talk it over</span>
          <select value={s.timer} onChange={(e) => set({ timer: Number(e.target.value) })}>
            {TIMERS.map((n) => (
              <option key={n} value={n}>
                {n ? `${secs(n * 1000)}${n < 60 ? ' seconds' : ' min'}` : 'No timer'}
              </option>
            ))}
          </select>
        </label>
        <label className="wl-option">
          <span>Target size</span>
          <select value={s.band} onChange={(e) => set({ band: e.target.value })}>
            {Object.keys(BANDS).map((k) => (
              <option key={k} value={k}>
                {BAND_LABELS[k] ?? k}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="wl-best">
        {best ? (
          <>
            🏆 Family best with {s.deck} cards: <b>{best.score}</b>
            {best.date && <span className="muted"> ({best.date})</span>}
          </>
        ) : (
          <span className="muted">No family best with {s.deck} cards yet. Set one tonight!</span>
        )}
      </p>

      <button type="submit" className="btn primary" disabled={!canStart}>
        Start the game
      </button>
      <p className="muted wl-keys">
        Host keys: <b>Enter</b> next step · <b>←</b>/<b>→</b> move the dial (players without phones) · <b>S</b> new card · <b>H</b> next hinter ·{' '}
        <b>P</b> peek at the target · <b>U</b> undo
      </p>
    </form>
  );
}

// ---------------------------------------------------------------- screens

function Status({ game }) {
  const best = bestFor(game.deck);
  return (
    <div className="wl-status">
      <span>
        Card <b>{Math.max(1, game.card)}</b> of {game.total}
        {game.total > game.deck && <small> (+{game.total - game.deck} bonus)</small>}
      </span>
      <span className="wl-score">
        Family score <b>{game.score}</b>
      </span>
      {best && (
        <span className="muted">
          Best: {best.score}
        </span>
      )}
    </div>
  );
}

function Intro({ game, act }) {
  return (
    <div className="wl-center">
      <Status game={game} />
      <h1 className="wl-title">Get on the same wavelength!</h1>
      <ol className="wl-rules">
        <li>
          Each card has two ends, like <b>Cold</b> and <b>Hot</b>. The <b>hinter</b> secretly sees a target somewhere on the dial.
        </li>
        <li>The hinter says one clue out loud that fits that spot. Something a little cold? “A can of soda.”</li>
        <li>Everyone else moves their marker on their phone. The family dial is the average. Talk it over!</li>
        <li>
          Lock it in and reveal: <b>4</b> points for a bullseye, <b>3</b> or <b>2</b> if you're close.
          {game.bonus && ' A bullseye earns a bonus card!'}
        </li>
      </ol>
      <p className="wl-sub">Who gives the first clue?</p>
      <div className="row">
        {game.players.map((p, i) => (
          <button key={i} className={`btn ${game.hinter === i ? 'primary' : ''}`} onClick={() => act('firstHinter', i)}>
            {p.name}
          </button>
        ))}
      </div>
      <button className="btn primary wl-big" onClick={() => act('deal')}>
        Deal the first card (Enter)
      </button>
    </div>
  );
}

function Clock({ endsAt }) {
  const now = useNow(200, endsAt != null);
  if (endsAt == null) return null;
  const ms = endsAt - now;
  return <span className={`wl-clock ${ms <= 10000 ? 'low' : ''}`}>⏱ {secs(ms)}</span>;
}

function CardScreen(props) {
  return props.game.round ? <CardStage {...props} /> : null;
}

function CardStage({ game, act, buzz, peek, setPeek }) {
  const r = game.round;
  const hinter = game.players[game.hinter];
  const withPhone = new Set(buzz.phones.filter((p) => p.team != null).map((p) => p.team));
  const hinterHasPhone = withPhone.has(game.hinter);
  const markers = guessers(game)
    .filter((i) => Number.isFinite(r.markers[i]))
    .map((i) => ({ value: r.markers[i], name: game.players[i].name, ready: Boolean(r.ready[i]) }));
  const anyMarkers = markers.length > 0;
  const dial = r.dial ?? familyDial(game);
  const revealed = game.phase === 'reveal';
  const open = revealed || peek === 'show';

  // Next card while the shutter is open (after a reveal, or a peek): close the shutter over the
  // OLD card first, and only then show the new one — so the new target never flashes on the TV.
  const cardKey = `${r.spectrum.id ?? `${r.spectrum.left}|${r.spectrum.right}`}|${r.target}`;
  const [held, setHeld] = useState(null); // the old round, shown while the shutter swings shut
  const [last, setLast] = useState({ key: cardKey, round: r, dial, open });
  if (last.key !== cardKey) {
    if (last.open) setHeld({ ...last.round, dial: last.dial });
    setLast({ key: cardKey, round: r, dial, open });
  } else if (last.round !== r || last.dial !== dial || last.open !== open) {
    setLast({ key: cardKey, round: r, dial, open });
  }
  useEffect(() => {
    if (!held) return undefined;
    const id = setTimeout(() => setHeld(null), SHUTTER_MS);
    return () => clearTimeout(id);
  }, [held]);
  const shown = held ?? r;
  const tag = SET_TAGS[shown.spectrum.set];

  let banner;
  if (game.phase === 'think')
    banner = (
      <>
        🎙️ <b>{hinter.name}</b> is the hinter. {hinterHasPhone ? 'Look at your phone and think of a clue…' : 'Think of a clue…'}
      </>
    );
  else if (game.phase === 'guess')
    banner = (
      <>
        <b>{hinter.name}</b> gave the clue. {anyMarkers || withPhone.size ? 'Move your markers and talk it over!' : 'Talk it over!'}
      </>
    );
  else if (game.phase === 'locked') banner = <>🔒 Locked in! Ready for the reveal?</>;
  else banner = <PointsBanner game={game} />;

  return (
    <main className="wl-stage">
      <Status game={game} />
      <div className={`wl-banner ${game.phase}`}>
        {banner}
        {game.phase === 'guess' && <Clock endsAt={r.endsAt} />}
      </div>

      <div className="wl-board">
        <div className="wl-dial-wrap">
          {tag && <span className="wl-set-tag">{tag}</span>}
          <Dial
            target={shown.target}
            band={game.cfg.band}
            points={game.cfg.points}
            open={held ? false : open}
            needle={held ? held.dial : dial}
            locked={Boolean(held) || (game.phase !== 'think' && game.phase !== 'guess')}
            markers={held || revealed || game.phase === 'locked' ? [] : markers}
            onPick={!held && ['think', 'guess'].includes(game.phase) && !anyMarkers ? (v) => act('setDial', v) : undefined}
          />
          <Ends spectrum={shown.spectrum} />
        </div>

        <aside className="wl-side">
          <h3>Players</h3>
          <ul className="wl-players">
            {game.players.map((p, i) => (
              <li key={i} className={i === game.hinter ? 'hinter' : ''}>
                <span>
                  {i === game.hinter ? '🎙️ ' : withPhone.has(i) ? '📱 ' : '🗣️ '}
                  {p.name}
                </span>
                <small>
                  {i === game.hinter
                    ? 'hinter'
                    : r.ready[i]
                      ? '✓ happy'
                      : Number.isFinite(r.markers[i])
                        ? 'placed'
                        : withPhone.has(i)
                          ? '…'
                          : ''}
                </small>
              </li>
            ))}
          </ul>
          {['think', 'guess'].includes(game.phase) && !anyMarkers && (
            <p className="muted wl-note">No markers yet: the dial follows the host (← → keys, drag it, or the host remote).</p>
          )}
        </aside>
      </div>

      <div className="wl-controls">
        {game.phase === 'think' && (
          <>
            <button className="btn primary wl-big" onClick={() => act('clue')}>
              {hinter.name} gave the clue ▶ (Enter)
            </button>
            {!hinterHasPhone && (
              <button className="btn" onClick={() => setPeek('ask')}>
                👀 Show {hinter.name} the target (P)
              </button>
            )}
          </>
        )}
        {game.phase === 'guess' && (
          <>
            <button className="btn primary wl-big" onClick={() => act('lock')}>
              🔒 Lock it in (Enter)
            </button>
            {!anyMarkers && (
              <span className="row">
                <button className="btn" onClick={() => act('nudge', -2)} aria-label="Move the dial left">
                  ◀
                </button>
                <button className="btn" onClick={() => act('nudge', 2)} aria-label="Move the dial right">
                  ▶
                </button>
              </span>
            )}
            {anyMarkers && (
              <button className="btn small" onClick={() => act('clearMarkers')}>
                Clear the markers
              </button>
            )}
            {!hinterHasPhone && (
              <button className="btn small" onClick={() => setPeek('ask')}>
                👀 Peek (P)
              </button>
            )}
          </>
        )}
        {['think', 'guess'].includes(game.phase) && (
          <>
            <button className="btn small" onClick={() => act('skipCard')} title="S">
              🔄 New card
            </button>
            <button className="btn small" onClick={() => act('skipHinter')} title="H">
              ⏭ Next hinter
            </button>
          </>
        )}
        {game.phase === 'locked' && (
          <>
            <button className="btn primary wl-big" onClick={() => act('reveal')}>
              🎉 Reveal! (Enter)
            </button>
            <button className="btn small" onClick={() => act('unlock')}>
              Unlock
            </button>
          </>
        )}
        {game.phase === 'reveal' && (
          <button className="btn primary wl-big" onClick={() => act('next')}>
            {game.card < game.total ? `Next card: ${game.players[(game.hinter + 1) % game.players.length].name} is up (Enter)` : 'See the family score (Enter)'}
          </button>
        )}
      </div>

      {peek && (
        <div className="overlay wl-peek" onClick={() => setPeek(peek === 'ask' ? 'show' : null)}>
          {peek === 'ask' ? (
            <div className="wl-peek-card">
              <h2>Everyone but {hinter.name}, look away! 🙈</h2>
              <button className="btn primary wl-big" onClick={(e) => (e.stopPropagation(), setPeek('show'))}>
                {hinter.name}: show me the target
              </button>
              <button className="btn small" onClick={(e) => (e.stopPropagation(), setPeek(null))}>
                Cancel
              </button>
            </div>
          ) : (
            <div className="wl-peek-card">
              <Dial target={r.target} band={game.cfg.band} points={game.cfg.points} open />
              <Ends spectrum={r.spectrum} />
              <button className="btn primary wl-big" onClick={(e) => (e.stopPropagation(), setPeek(null))}>
                Got it: hide it (Enter)
              </button>
            </div>
          )}
        </div>
      )}
    </main>
  );
}

const POINT_WORDS = { 4: 'BULLSEYE!', 3: 'So close!', 2: 'Not bad!', 0: 'Missed it!' };
function PointsBanner({ game }) {
  const r = game.round;
  return (
    <span className={`wl-points p${r.points}`}>
      <b>+{r.points}</b> {POINT_WORDS[r.points] ?? ''}
      {r.bonusCard && <span className="wl-bonus"> 🎁 Bonus card!</span>}
    </span>
  );
}

function Over({ game, onPlayAgain, onNewGame }) {
  const rating = ratingFor(game, config.ratings);
  const best = bestFor(game.deck);
  return (
    <div className="wl-center wl-over">
      <Celebration duration={game.newBest ? 14000 : 6000} sound={Boolean(game.newBest)} fireworks={Boolean(game.newBest)} />
      <div className="wl-final-label">Family score</div>
      <div className="wl-final">{game.score}</div>
      <div className="wl-rating">{rating}</div>
      <p className="wl-sub">
        {game.played.length} cards · {game.bullseyes} bullseye{game.bullseyes === 1 ? '' : 's'}
      </p>
      {!complete(game) && <p className="muted">The game ended early, so this score doesn't count for the family best.</p>}
      {game.newBest ? (
        <p className="wl-newbest">🏆 New family best for {game.deck} cards!{game.bestBefore != null && ` (old best: ${game.bestBefore})`}</p>
      ) : (
        best && (
          <p className="muted">
            Family best for {game.deck} cards: {best.score}
          </p>
        )
      )}
      {game.played.length > 0 && (
        <ul className="wl-played">
          {game.played.map((c, i) => (
            <li key={i}>
              <span>
                {c.spectrum.left} ↔ {c.spectrum.right}
              </span>
              <small>{game.players[c.hinter]?.name}</small>
              <b className={`p${c.points}`}>{c.points}</b>
            </li>
          ))}
        </ul>
      )}
      <div className="row">
        <button className="btn primary wl-big" onClick={onPlayAgain}>
          Play again
        </button>
        <button className="btn" onClick={onNewGame}>
          New players / settings
        </button>
      </div>
      <ScoresNote />
    </div>
  );
}

function ScoresNote() {
  if (config.scoresUrl || !localScores().length) return null;
  return <p className="muted wl-note">Family bests are saved on this computer.</p>;
}
