// Bingo on the TV. The rules are in game.js; this file is the screens.
//
// Host keys:  Enter: next step (start → call → call … → keep playing after a BINGO)
//             A: automatic calls on / off · R: say the last call again · U: take the last call back · C: check a printed card · ?: how to play
import { useCallback, useEffect, useRef, useState } from 'react';
import { MAX_PAPER, SETS, cardFor, config, itemOf, phoneNumbers, setOf, shuffle } from './content.js';
import { PATTERNS, placeName, calledIds, hasWon, moreToWin, publicView, reduce, startGame } from './game.js';
import { hasSound, hush, isCalling, loopBingo, playBingo, sayCall, setCalling, stopBingo } from './sounds.js';
import { AutoPicker, Ball, Card, medal, PatternIcon, Picture, howTo } from './parts.jsx';
import { PaperForm } from './Remote.jsx';
import { isMuted, playSound, setMuted } from '../../shared/sounds.js';
import { buzzersWanted, onPlayer, onRemote, setHostInfo, removePhone, startHost, syncGame, useBuzzHost } from '../../shared/phones/host.js';
import PhonesPanel from '../../shared/components/PhonesPanel.jsx';
import HostRemoteQr from '../../shared/components/HostRemoteQr.jsx';
import HowToPlay from '../../shared/components/HowToPlay.jsx';
import Celebration from '../../shared/components/Celebration.jsx';
import { RemovedPhones, normName, phoneNames } from '../../shared/components/TeamPicker.jsx';
import HereBar from '../../shared/components/HereBar.jsx';
import HerePhone from '../../shared/components/HerePhone.jsx';
import PhoneStart from '../../shared/components/PhoneStart.jsx';
import { HERE, firstTime, saveKey, useAway } from '../../shared/play.js';
import { winLine } from '../../shared/format.js';
import BingoPhone from './Phone.jsx';
import './bingo.css';

const SAVE_KEY = saveKey('bingo-save-v1');
const SETTINGS_KEY = 'bingo-settings-v1';
const AUTO_KEY = saveKey('bingo-auto-v1');
const BOTS = ['🤖 Bea', '🤖 Gus', '🤖 Olive', '🤖 Nico', '🤖 Iggy'];
// Bingo has a calm cheer of its own, so the fireworks are silent.
const CALM = hasSound('cheer');
const CALL_GAP_MS = 700; // a double press doesn't call two

// Test shortcuts: /?game=bingo&demo=howto | play | win | check | over (add &set=kids, christmas or disney).
// A demo game is never saved.
const params = new URLSearchParams(window.location.search);
const DEMO = params.get('demo');

// Deal a game: a new card for every phone, and the calls in a random order.
function deal({ players, set, pattern, places, everyone, series }) {
  const numbers = phoneNumbers(players.length);
  return startGame({
    set,
    pattern,
    places: everyone ? players.length : places,
    everyone: Boolean(everyone),
    series,
    order: shuffle(setOf(set).items.map((x) => x.id)),
    players: players.map((p, i) => ({ name: p.name, phone: p.phone, help: p.help, ...(p.bot ? { bot: true } : {}), ...(p.phone ? { number: numbers[i], cells: cardFor(set, numbers[i]) } : {}) })),
  });
}

function demoGame() {
  const set = SETS[params.get('set')] ? params.get('set') : 'classic';
  const players = ['Mom', 'Dad', 'Ava', 'Sam'].map((name) => ({ name, phone: true })).concat({ name: 'Grandma', phone: false });
  let g = deal({ players, set, pattern: 'line', places: 3 });
  if (DEMO === 'howto') return g;
  g = reduce(g, { type: 'begin' });
  const stop = DEMO === 'over' ? 3 : 1;
  for (let n = 0; n < (DEMO === 'play' || DEMO === 'check' ? 14 : 999) && g.winners.length < stop; n++) {
    g = reduce(reduce(g, { type: 'resume' }), { type: 'call' });
    const id = g.order[g.calls - 1];
    g.players.forEach((p, i) => {
      const cell = p.cells?.indexOf(id) ?? -1;
      if (cell >= 0) g = reduce(g, { type: 'mark', player: i, cell });
      if (g.winners.length < stop && DEMO !== 'play' && DEMO !== 'check') g = reduce(g, { type: 'claim', player: i });
    });
  }
  if (DEMO === 'check') g = reduce(g, { type: 'check', number: 27, player: 4, cells: cardFor(set, 27) });
  if (DEMO === 'over') g = reduce(g, { type: 'end' });
  return g;
}

function loadSaved() {
  if (DEMO) return demoGame();
  try {
    const g = JSON.parse(localStorage.getItem(SAVE_KEY));
    // A game with a word that isn't in cards.json any more can't go on: that word would have to be called sometime.
    return g?.v === 1 && g.players?.length && g.order.every((id) => itemOf(g.set, id)) ? g : null;
  } catch {
    return null;
  }
}

// Automatic calls, remembered on this computer.
function loadAuto() {
  const base = { on: false, secs: 10 };
  try {
    const a = { ...base, ...JSON.parse(localStorage.getItem(AUTO_KEY)) };
    return { on: a.on === true, secs: config.autoSeconds.includes(a.secs) ? a.secs : base.secs };
  } catch {
    return base;
  }
}

function soundsFor(prev, next) {
  if (next.phase === 'play' && prev.phase === 'howto') return playBingo('start');
  if (next.calls > prev.calls) {
    playBingo('call');
    return sayCall(itemOf(next.set, next.order[next.calls - 1]).say, 550);
  }
  if (next.calls < prev.calls) return hush();
  if (next.winners.length > prev.winners.length) {
    playBingo('bingo');
    const w = next.winners[next.winners.length - 1];
    return sayCall(HERE ? (w.player ? `${w.name.replace(/^\W+/, '')} got Bingo!` : 'Bingo! You did it!') : `Bingo! ${w.name}!`, 1900);
  }
  if (next.check && next.check !== prev.check && !next.check.line) return playBingo('notYet');
  if (next.phase === 'over' && prev.phase !== 'over') {
    hush();
    if (next.winners.length) {
      playBingo('winner');
      if (CALM) playBingo('cheer');
      else playSound('fanfare');
    }
  }
}

export default function BingoApp() {
  const [game, setGame] = useState(loadSaved);
  const gameRef = useRef(game);
  const [muted, setMutedState] = useState(isMuted());
  const [calling, setCallingState] = useState(isCalling());
  const [showPhones, setShowPhones] = useState(false);
  const [rules, setRules] = useState(false);
  const [asking, setAsking] = useState(false); // "which printed card?"
  const [auto, setAutoState] = useState(loadAuto);
  const setAuto = useCallback(
    (patch) =>
      setAutoState((old) => {
        const next = { ...old, ...patch };
        try {
          localStorage.setItem(AUTO_KEY, JSON.stringify(next));
        } catch {
          /* storage unavailable */
        }
        return next;
      }),
    []
  );
  const lastCall = useRef(0);
  const buzz = useBuzzHost();

  const put = useCallback((next) => {
    gameRef.current = next;
    setGame(next);
  }, []);
  const dispatch = useCallback(
    (action) => {
      const prev = gameRef.current;
      if (!prev) return;
      const next = reduce(prev, action);
      if (next === prev) return;
      soundsFor(prev, next);
      put(next);
    },
    [put]
  );

  const playAgain = useCallback(() => {
    const g = gameRef.current;
    stopBingo();
    if (g) put(deal(g));
  }, [put]);

  // Every button, key and remote press goes through here.
  const act = useCallback(
    (action, arg) => {
      const g = gameRef.current;
      if (!g) return;
      if (action === 'enter') {
        if (g.check) return dispatch({ type: 'closeCheck' });
        if (g.phase === 'howto') return dispatch({ type: 'begin' });
        if (g.phase === 'win') return dispatch({ type: 'resume' });
        if (g.phase !== 'play' || Date.now() - lastCall.current < CALL_GAP_MS) return;
        lastCall.current = Date.now();
        return dispatch({ type: 'call' });
      }
      if (action === 'repeat') return g.calls && sayCall(itemOf(g.set, g.order[g.calls - 1]).say);
      if (action === 'again') return g.phase === 'over' && playAgain();
      if (action === 'check') {
        const n = Number(arg?.number);
        if (!Number.isInteger(n) || n < 1 || n > MAX_PAPER) return;
        setAsking(false);
        return dispatch({ type: 'check', number: n, player: arg.player, cells: cardFor(g.set, n) });
      }
      if (action === 'help') return dispatch({ type: 'help', player: Number(arg) });
      if (action === 'auto') return setAuto(config.autoSeconds.includes(arg?.secs) ? { secs: arg.secs } : { on: Boolean(arg?.on) });
      // Taking a call back: the host wants to sort something out, so stop calling.
      if (action === 'uncall') setAuto({ on: false });
      if (['uncall', 'closeCheck', 'acceptCheck', 'end'].includes(action)) return dispatch({ type: action });
    },
    [dispatch, playAgain, setAuto]
  );

  const startHere = (c) => {
    setAuto({ on: true, secs: c.secs });
    const bots = BOTS.slice(0, c.bots).map((name) => ({ name, phone: true, bot: true }));
    put(deal({ players: [{ name: 'You', phone: true, help: c.help === 'yes' }, ...bots], set: c.set, pattern: c.pattern, places: Math.min(3, 1 + c.bots) }));
    // On a phone the rules only come up the first time.
    if (!firstTime('bingo')) act('enter');
  };
  const newGame = () => {
    if (!game || ['over', 'howto'].includes(game.phase) || window.confirm('End this game and start over?')) {
      hush();
      stopBingo();
      setAsking(false);
      put(null);
    }
  };

  // Automatic calls: the next one comes a set time after the last (however that one was called).
  const ticking = Boolean(auto.on && game?.phase === 'play' && !game.check && game.calls < game.order.length && !asking && !rules && !showPhones);
  useEffect(() => {
    if (!ticking) return undefined;
    const id = setTimeout(() => act('enter'), auto.secs * 1000);
    return () => clearTimeout(id);
  }, [ticking, auto.secs, game?.calls, act]);

  // Save after every change so a refresh picks up where you left off.
  useEffect(() => {
    if (DEMO) return;
    if (game) localStorage.setItem(SAVE_KEY, JSON.stringify(game));
    else localStorage.removeItem(SAVE_KEY);
  }, [game]);

  // Phones: each player is a "team" of one, and each phone only gets its own card.
  useEffect(() => {
    if (!HERE && buzzersWanted()) startHost();
  }, []);
  const view = publicView(game);
  const teams = game ? game.players.map((p) => ({ name: p.name, score: game.series[p.name] ?? 0 })) : [];
  useEffect(() => {
    const secrets = game && Object.fromEntries(game.players.map((p, i) => [i, p.cells ? { number: p.number, cells: p.cells, marks: game.marks[i], help: Boolean(p.help) } : null]));
    syncGame(game?.phase ?? null, teams, 'bingo', view, secrets);
    setHostInfo({ kind: 'bingo', view, auto, ...hostInfo(game) });
  }, [game, auto]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => onRemote((action, arg) => act(action, arg)), [act]);
  useEffect(
    () =>
      onPlayer((player, action, arg) => {
        if (action === 'mark') dispatch({ type: 'mark', player, cell: Number(arg) });
        else if (action === 'claim') dispatch({ type: 'claim', player });
      }),
    [dispatch]
  );

  // Right on a phone: the computer players mark their cards, and call BINGO, a moment after each ball.
  useEffect(() => {
    if (!HERE || game?.phase !== 'play') return;
    // Each ball starts its own timers, so tapping through the balls quickly doesn't leave them behind.
    const same = () => gameRef.current?.order === game.order;
    game.players.forEach((p, i) => {
      if (!p.bot || hasWon(game, i)) return;
      const look = 900 + Math.random() * 1600;
      const id = game.order[game.calls - 1];
      const cell = id ? p.cells.indexOf(id) : -1;
      if (cell >= 0) setTimeout(() => same() && dispatch({ type: 'mark', player: i, cell }), look);
      setTimeout(() => same() && gameRef.current.phase === 'play' && dispatch({ type: 'claim', player: i }), look + 900 + Math.random() * 1800);
    });
  }, [game?.calls, game?.phase, dispatch]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard shortcuts for the host.
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select') || e.metaKey || e.altKey || e.ctrlKey || e.repeat) return;
      if (!gameRef.current || showPhones || rules) return;
      const k = e.key.toLowerCase();
      if ((k === ' ' || k === 'enter') && document.activeElement?.tagName === 'BUTTON') document.activeElement.blur();
      if (k === 'enter') act('enter');
      else if (k === 'r') act('repeat');
      else if (k === 'a') act('auto', { on: !auto.on });
      else if (k === 'u') act('uncall');
      else if (k === 'c' && ['play', 'win'].includes(gameRef.current.phase)) setAsking((a) => !a);
      else if (k === 'escape') {
        setAsking(false);
        act('closeCheck');
      } else if (k === '?') setRules(true);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [act, showPhones, rules, auto.on]);

  const playing = game && ['play', 'win'].includes(game.phase);
  // One track for the whole evening when there is one (it never restarts between screens).
  const music = config.sounds?.music ? 'music' : !game || game.phase === 'howto' ? 'intro' : playing ? 'think' : null;
  const away = useAway();
  useEffect(() => (music && !away ? loopBingo(music) : undefined), [music, muted, away]);

  const toggleMute = () => {
    stopBingo();
    setMuted(!muted);
    setMutedState(!muted);
  };
  const toggleCalling = () => {
    setCalling(!calling);
    setCallingState(!calling);
  };
  const how = game && howTo({ ...game, paper: game.players.some((p) => !p.phone), help: game.players.some((p) => p.help) });

  return (
    <div className={`app bg-app ${HERE ? 'here' : ''}`} data-set={game?.set}>
      {HERE && (
        <HereBar title={config.title} playing={Boolean(game)} muted={muted} onMute={toggleMute} onRules={game ? () => setRules(true) : null} onNew={newGame}>
          <button type="button" className="btn small" onClick={toggleCalling} aria-pressed={calling} aria-label={calling ? 'Stop reading the calls out loud' : 'Read the calls out loud'}>
            {calling ? '🗣' : '🤐'}
          </button>
        </HereBar>
      )}
      {!HERE && <header className="topbar">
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
          <button className="btn small" onClick={toggleCalling} aria-pressed={calling}>
            {calling ? '🗣 Reading calls' : '🤐 Not reading calls'}
          </button>
          {game && (
            <button className="btn small" onClick={() => setRules(true)} title="How to play (?)">
              ❓ Rules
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
      </header>}

      {!game && HERE && <BingoPhoneStart onStart={startHere} />}
      {!game && !HERE && <BingoSetup auto={auto} onAuto={setAuto} onStart={(opts) => put(deal(opts))} onPhones={() => setShowPhones(true)} />}
      {game?.phase === 'howto' && <HowToPlay className="bg-howto" {...how} startLabel="Start calling" onStart={() => act('enter')} />}
      {playing && HERE && (
        <>
          <HerePhone screen={BingoPhone} />
          <div className="bg-here">
            <span>{game.players.map((p, i) => (p.bot ? `${p.name.split(' ')[1]} ${hasWon(game, i) ? '🏅' : view.players[i].toGo}` : null)).filter(Boolean).join(' · ')}</span>
            {game.phase === 'win' ? (
              <button className="btn primary" onClick={() => act('enter')}>
                {moreToWin(game) ? 'Keep playing ▶' : 'See the cards ▶'}
              </button>
            ) : (
              <button className="btn small" onClick={() => act('enter')}>
                Next ball ▶
              </button>
            )}
          </div>
        </>
      )}
      {playing && !HERE && <Board game={game} act={act} auto={auto} ticking={ticking} onAsk={() => setAsking(true)} />}
      {game?.phase === 'over' && <Over game={game} onPlayAgain={playAgain} onNewGame={newGame} />}

      {playing && game.check && <Check game={game} act={act} />}
      {playing && !game.check && asking && (
        <div className="overlay" onClick={() => setAsking(false)}>
          <div className="bg-pop" onClick={(e) => e.stopPropagation()}>
            <h2>Check a printed card</h2>
            <PaperForm info={hostInfo(game)} press={act} startOpen />
            <button className="btn small" onClick={() => setAsking(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {rules && how && <HowToPlay className="bg-howto" {...how} overlay onClose={() => setRules(false)} />}
      {showPhones && (
        <PhonesPanel teams={teams} onClose={() => setShowPhones(false)}>
          <HostRemoteQr code={buzz.code} remotes={buzz.remotes ?? 0} game="bingo" label="call from the couch" note="The host remote calls the next ball and checks printed cards, so only the host should scan this. Players use the code above." />
        </PhonesPanel>
      )}
    </div>
  );
}

const alreadyWon = (g, number) => g.winners.some((w) => w.number === number);
// Playing right on a phone: your card against the computer's, with the balls called by themselves.
function BingoPhoneStart({ onStart }) {
  return (
    <PhoneStart
      game="bingo"
      title="BINGO"
      blurb="Your card against the computer’s. Spot your squares and be first to hit BINGO!"
      defaults={{ set: 'classic', pattern: 'line', bots: 3, secs: 8, help: 'no' }}
      options={() => [
        { key: 'set', label: 'Cards', choices: Object.entries(SETS).map(([k, x]) => [k, `${x.icon} ${x.name}`]) },
        { key: 'pattern', label: 'How to win', choices: Object.entries(PATTERNS).map(([k, p]) => [k, p.name]) },
        { key: 'bots', label: 'Computer players', choices: [0, 1, 3, 5].map((n) => [n, n || 'None']) },
        { key: 'secs', label: 'Calls', choices: [[12, 'Relaxed'], [8, 'Normal'], [6, 'Fast']] },
        { key: 'help', label: 'Help', choices: [['no', 'Off'], ['yes', '✨ Light up my squares']] },
      ]}
      onStart={onStart}
    />
  );
}

function hostInfo(g) {
  if (!g) return {};
  return {
    more: moreToWin(g),
    paper: g.players.map((p, i) => ({ name: p.name, i, phone: p.phone })).filter((p) => !p.phone && !hasWon(g, p.i)),
    check: g.check && { ...g.check, used: alreadyWon(g, g.check.number) },
  };
}

// ---------------------------------------------------------------- setup

function loadSettings() {
  const base = { set: 'classic', pattern: 'line', places: 1, help: [] };
  try {
    const s = { ...base, ...JSON.parse(localStorage.getItem(SETTINGS_KEY)) };
    return { ...s, set: SETS[s.set] ? s.set : base.set, pattern: PATTERNS[s.pattern] ? s.pattern : base.pattern };
  } catch {
    return base;
  }
}

function BingoSetup({ auto, onAuto, onStart, onPhones }) {
  const host = useBuzzHost();
  const [s, setS] = useState(loadSettings);
  const change = (patch) => {
    const next = { ...s, ...patch };
    setS(next);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch {
      /* storage unavailable */
    }
  };
  const [paper, setPaper] = useState([]); // names of players with printed cards
  const phones = phoneNames(host);
  const taken = new Set(phones.map(normName));
  // Two players can't share a name: a second "Sam" becomes "Sam 2".
  const papers = paper.map((n, i) => {
    const base = n.trim() || `Paper ${i + 1}`;
    let name = base;
    for (let k = 2; taken.has(normName(name)); k++) name = `${base} ${k}`;
    taken.add(normName(name));
    return name;
  });
  const helped = (n) => s.help.includes(normName(n));
  const toggleHelp = (n) => change({ help: helped(n) ? s.help.filter((x) => x !== normName(n)) : [...s.help, normName(n)] });
  const count = phones.length + papers.length;

  const submit = (e) => {
    e.preventDefault();
    if (!count) return;
    onStart({
      set: s.set,
      pattern: s.pattern,
      places: s.places,
      everyone: s.places === 'all',
      players: [...phones.map((name) => ({ name, phone: true, help: helped(name) })), ...papers.map((name) => ({ name, phone: false }))],
    });
  };

  return (
    <form className="setup bg-setup" onSubmit={submit}>
      <h1 className="bg-logo" aria-label="Bingo">
        {[...'BINGO'].map((l, i) => (
          <span key={i} className={`bg-col-${i}`}>
            {l}
          </span>
        ))}
      </h1>

      <h2>Which cards?</h2>
      <div className="bg-choices sets" role="group" aria-label="Cards">
        {Object.entries(SETS).map(([k, x]) => (
          <button type="button" key={k} className={`bg-choice ${s.set === k ? 'on' : ''}`} aria-pressed={s.set === k} onClick={() => change({ set: k })}>
            <span className="bg-emoji">{x.icon}</span>
            <b>{x.name}</b>
            <small>{x.blurb}</small>
          </button>
        ))}
      </div>

      <h2>How do you win?</h2>
      <div className="bg-choices patterns" role="group" aria-label="Winning pattern">
        {Object.entries(PATTERNS).map(([k, p]) => (
          <button type="button" key={k} className={`bg-choice ${s.pattern === k ? 'on' : ''}`} aria-pressed={s.pattern === k} onClick={() => change({ pattern: k })} title={p.text}>
            <PatternIcon pattern={k} />
            <b>{p.name}</b>
          </button>
        ))}
      </div>
      <p className="muted">
        {PATTERNS[s.pattern].text}
        {s.pattern === 'line' ? ' (the quickest game)' : s.pattern === 'blackout' ? ' (the longest game)' : ''}
      </p>
      <div className="bg-places">
        <span>Play until</span>
        {Array.from({ length: config.maxPlaces }, (_, i) => (
          <button type="button" key={i} className={`btn small ${s.places === i + 1 ? 'primary' : ''}`} aria-pressed={s.places === i + 1} onClick={() => change({ places: i + 1 })}>
            {medal(i)} {placeName(i)} place
          </button>
        ))}
        <button type="button" className={`btn small ${s.places === 'all' ? 'primary' : ''}`} aria-pressed={s.places === 'all'} onClick={() => change({ places: 'all' })}>
          🎉 Everyone gets a BINGO
        </button>
      </div>

      <h2>Calling</h2>
      <AutoPicker auto={auto} choices={config.autoSeconds} onChange={onAuto} />
      <p className="muted">{auto.on ? 'The TV calls by itself, and stops when someone gets a BINGO.' : 'You press Enter (or use the host remote) for each call.'}</p>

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
      {phones.map((n) => (
        <div className="team-row phone-row" key={n}>
          <span className="phone-player">📱 {n}</span>
          <button type="button" className={`btn small ${helped(n) ? 'primary' : ''}`} aria-pressed={helped(n)} onClick={() => toggleHelp(n)} title="Called squares glow on their card">
            {helped(n) ? '🧒 Help is on' : '🧒 Help is off'}
          </button>
          <button type="button" className="btn small" onClick={() => removePhone(n)} aria-label={`Remove ${n}`}>
            ✕
          </button>
        </div>
      ))}
      {paper.map((n, i) => (
        <div className="team-row" key={`paper-${i}`}>
          <input value={n} maxLength={20} placeholder={`Paper ${i + 1}`} aria-label={`Paper player ${i + 1} name`} onChange={(e) => setPaper(paper.map((x, j) => (j === i ? e.target.value : x)))} />
          <button type="button" className="btn small" onClick={() => setPaper(paper.filter((_, j) => j !== i))} aria-label="Remove player">
            ✕
          </button>
        </div>
      ))}
      <div className="row">
        <button type="button" className="btn small" onClick={() => setPaper([...paper, ''])}>
          📄 Add a player with a printed card
        </button>
        <a className="btn small" href={`/?game=bingo&print=1&set=${s.set}`} target="_blank" rel="noreferrer">
          🖨 Print cards
        </a>
      </div>
      {phones.length > 0 && <p className="muted">Turn on 🧒 Help for little ones: called squares glow on their card.</p>}

      <button type="submit" className="btn primary bg-start" disabled={!count}>
        {count ? `Deal the cards (${count} player${count === 1 ? '' : 's'})` : 'Waiting for players'}
      </button>
    </form>
  );
}

// ---------------------------------------------------------------- the calling board

function Board({ game, act, auto, ticking, onAsk }) {
  const set = setOf(game.set);
  const called = calledIds(game);
  const done = new Set(called);
  const last = called[called.length - 1];
  const recent = called.slice(-5, -1).reverse();
  const view = publicView(game);
  const all = game.calls >= game.order.length;
  const latest = game.winners[game.winners.length - 1];

  return (
    <main className="bg-stage">
      <section className="bg-left">
        {last ? (
          <Ball set={game.set} id={last} key={last} className="drop" />
        ) : (
          <div className="bg-call waiting">
            <span className="bg-emoji">{set.icon}</span>
            <b>Ready?</b>
          </div>
        )}
        <div className="bg-recent" aria-label="Before that">
          {recent.map((id) => (
            <Ball key={id} set={game.set} id={id} className="mini" />
          ))}
        </div>
        <button className="btn primary bg-next" onClick={() => act('enter')} disabled={all}>
          {all ? 'Everything has been called!' : last ? 'Next call (Enter)' : 'First call (Enter)'}
        </button>
        {auto.on && !all && (
          <div className="bg-countdown" aria-hidden="true">
            {ticking && <i key={`${game.calls}-${auto.secs}`} style={{ animationDuration: `${auto.secs}s` }} />}
          </div>
        )}
        <AutoPicker auto={auto} choices={config.autoSeconds} onChange={(p) => act('auto', p)} />
        <div className="row">
          <button className="btn small" onClick={() => act('repeat')} disabled={!last}>
            🔁 Say it again
          </button>
          <button className="btn small" onClick={() => act('uncall')} disabled={!last}>
            ↩ Take it back
          </button>
          <button className="btn small" onClick={onAsk}>
            📄 Check a printed card
          </button>
        </div>
      </section>

      <section className="bg-right">
        <div className="bg-info">
          <PatternIcon pattern={game.pattern} />
          <span>
            <b>{PATTERNS[game.pattern].name}</b>
            <small>
              {game.places > 1 && `Playing for ${placeName(Math.min(game.winners.length, game.places - 1))} place · `}
              {game.calls} of {game.order.length} called
            </small>
          </span>
        </div>
        <div className={`bg-all ${set.columns ? 'numbers' : 'pictures'}`}>
          {set.columns
            ? [0, 1, 2, 3, 4].map((c) => (
                <div className="bg-all-row" key={c}>
                  <b className={`bg-col-${c}`}>{'BINGO'[c]}</b>
                  {set.items.filter((x) => x.col === c).map((x) => (
                    <span key={x.id} className={`${done.has(x.id) ? 'on' : ''} ${x.id === last ? 'last' : ''}`}>
                      {x.name}
                    </span>
                  ))}
                </div>
              ))
            : set.items.map((x) => (
                <span key={x.id} className={`${done.has(x.id) ? 'on' : ''} ${x.id === last ? 'last' : ''}`}>
                  <Picture item={x} />
                  <small>{x.name}</small>
                </span>
              ))}
        </div>
        <ul className="bg-players">
          {view.players.map((p, i) => {
            const w = game.winners.find((x) => x.player === i);
            return (
              <li key={i} className={w ? 'won' : p.toGo != null && p.toGo <= 1 ? 'close' : ''}>
                {p.phone ? (
                  <button type="button" className="bg-help" onClick={() => act('help', i)} aria-pressed={Boolean(game.players[i].help)} title={`Help is ${game.players[i].help ? 'on' : 'off'} for ${p.name}: click to turn it ${game.players[i].help ? 'off' : 'on'}`}>
                    <b>{p.name}</b>
                    {game.players[i].help && ' 🧒'}
                  </button>
                ) : (
                  <b>{p.name}</b>
                )}
                <small>{w ? `${medal(w.place)} ${placeName(w.place)}` : p.toGo == null ? '📄 paper' : p.toGo === 0 ? 'Say it!' : p.toGo === 1 ? '1 away!' : `${p.toGo} to go`}</small>
              </li>
            );
          })}
        </ul>
      </section>

      {game.phase === 'win' && !game.check && (
        <div className="overlay bg-win">
          <Celebration key={game.winners.length} duration={6000} sound={!CALM} fireworks={latest.place === 0} />
          <div className="bg-win-card">
            <div className="bg-win-text">
              <h1 className="bg-logo small" aria-label="Bingo!">
                {[...'BINGO!'].map((l, i) => (
                  <span key={i} className={`bg-col-${i % 5}`}>
                    {l}
                  </span>
                ))}
              </h1>
              <p className="bg-win-name">{latest.name}</p>
              <p>
                {medal(latest.place)} {placeName(latest.place)} place in {game.calls} calls
              </p>
              {game.winners.length > 1 && <p className="muted">{game.winners.slice(0, -1).map((w) => `${medal(w.place)} ${w.name}`).join('   ')}</p>}
              <button className="btn primary bg-next" onClick={() => act('enter')}>
                {moreToWin(game) ? `Keep playing for ${placeName(game.winners.length)} place (Enter)` : 'See the winners (Enter)'}
              </button>
              {moreToWin(game) && (
                <div className="row">
                  <button className="btn small" onClick={onAsk}>
                    📄 Check a printed card
                  </button>
                  <button className="btn small" onClick={() => act('end')}>
                    🏁 End the game here
                  </button>
                </div>
              )}
            </div>
            <Card set={game.set} cells={latest.cells} marks={latest.marks} line={latest.line} className="on-tv" />
          </div>
        </div>
      )}
    </main>
  );
}

function Check({ game, act }) {
  const c = game.check;
  const used = alreadyWon(game, c.number);
  const name = game.players[c.player]?.name;
  return (
    <div className="overlay bg-win">
      <div className="bg-win-card">
        <div className="bg-win-text">
          <h1 className={`bg-verdict ${c.line ? 'yes' : 'no'}`}>{used ? 'This card already won' : c.line ? "It's a BINGO!" : 'Not yet!'}</h1>
          <p className="bg-win-name">{name ?? `Card ${c.number}`}</p>
          {!c.line && (
            <p>
              {c.toGo} more to go for {PATTERNS[game.pattern].name.toLowerCase()}
            </p>
          )}
          {c.line && !used && (
            <button className="btn primary bg-next" onClick={() => act('acceptCheck')}>
              Give {name ?? 'them'} {placeName(game.winners.length)} place
            </button>
          )}
          <button className="btn" onClick={() => act('closeCheck')}>
            Back to the game (Esc)
          </button>
        </div>
        <Card set={game.set} cells={c.cells} marks={c.hit} line={c.line} number={c.number} className="on-tv" />
      </div>
    </div>
  );
}

function Over({ game, onPlayAgain, onNewGame }) {
  const tally = Object.entries(game.series).sort((a, b) => b[1] - a[1]);
  return (
    <main className="bg-over">
      {game.winners.length > 0 && <Celebration duration={9000} sound={!CALM} />}
      <h1 className="bg-win-name">{game.winners.length ? winLine([game.winners[0].name]) : 'Nobody got it this time'}</h1>
      <div className="bg-podium">
        {game.winners.slice(0, 3).map((w) => (
          <div key={w.place} className={`p${w.place}`}>
            <p>
              {medal(w.place)} <b>{w.name}</b>
            </p>
            <Card set={game.set} cells={w.cells} marks={w.marks} line={w.line} />
          </div>
        ))}
      </div>
      {game.winners.length > 3 && (
        <ol className="bg-rest" start={4}>
          {game.winners.slice(3).map((w) => (
            <li key={w.place}>
              {medal(w.place)} {placeName(w.place)}: <b>{w.name}</b>
            </li>
          ))}
        </ol>
      )}
      {tally.reduce((n, [, w]) => n + w, 0) > 1 && <p>Wins tonight: {tally.map(([n, w]) => `${n} ${w}`).join(' · ')}</p>}
      <div className="row">
        <button className="btn primary bg-next" onClick={onPlayAgain}>
          Play again with new cards
        </button>
        <button className="btn" onClick={onNewGame}>
          {HERE ? 'New game' : 'Change cards or players'}
        </button>
      </div>
    </main>
  );
}
