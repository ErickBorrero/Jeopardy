// Chain Reaction on the TV. The rules are in game.js; this file is the screens.
//
// Host keys:  Enter: start the round / next round / start the bonus
//   Classic:  ↑ or T: word from the top · ↓ or B: word from the bottom · Y: right · N: wrong
//             L: one more letter · S: skip the team (pass)
//   Race:     P: pause / resume
//   U: undo
import { useCallback, useEffect, useRef, useState } from 'react';
import { config, pickChains, pools, source } from './content.js';
import { COUNTDOWN_MS, MODES, SETS, SET_TAGS, levelFor, mixedSets, msLeft, publicView, reduce, runDone, solvedCount, startGame, teamSet, wordValue } from './game.js';
import { loopChain, playChain, stopChain } from './sounds.js';
import { Countdown, Ladder, RunClock, otherEnd, points } from './parts.jsx';
import { secs } from '../../shared/time.js';
import { isMuted, playSound, setMuted } from '../../shared/sounds.js';
import { buzzersWanted, onPlayer, onRemote, setHostInfo, setPhoneTeams, removePhone, startHost, syncGame, useBuzzHost } from '../../shared/phones/host.js';
import PhonesPanel from '../../shared/components/PhonesPanel.jsx';
import TeamPicker, { ModeSwitch, RemovedPhones, membersOf, phoneNames, phoneTeamsOf } from '../../shared/components/TeamPicker.jsx';
import HostRemoteQr from '../../shared/components/HostRemoteQr.jsx';
import Celebration from '../../shared/components/Celebration.jsx';
import HereBar from '../../shared/components/HereBar.jsx';
import HerePhone from '../../shared/components/HerePhone.jsx';
import PhoneStart from '../../shared/components/PhoneStart.jsx';
import { HERE, saveKey, useAway } from '../../shared/play.js';
import ChainPhone from './Phone.jsx';
import './chain.css';

const SAVE_KEY = saveKey('chain-save-v1');
const SETTINGS_KEY = 'chain-settings-v1';
const norm = (s) => (s || '').trim().toLowerCase();

// Test shortcuts: /?game=chain&demo=race (a race already under way), &demo=classic, &demo=winner.
// A demo game is never saved.
const DEMO = new URLSearchParams(window.location.search).get('demo');
function demoGame() {
  const teams = [{ name: 'Mom & Sam' }, { name: 'Dad & Ava' }];
  if (DEMO === 'race' || DEMO === 'classic') {
    let g = startGame({ mode: DEMO, teams, cfg: config });
    const chains = pickChains('standard', 1, 7, DEMO === 'race' ? 2 : 1);
    g = reduce(g, { type: 'startRound', chains, now: Date.now() - COUNTDOWN_MS });
    return g;
  }
  if (DEMO === 'winner') {
    const g = startGame({ mode: 'race', teams, cfg: config });
    return { ...g, phase: 'over', round: 3, teams: g.teams.map((t, i) => ({ ...t, score: [2400, 1900][i] })) };
  }
  return null;
}

// One chain per team for a race round, each from the team's own set, all the same number of words.
function raceChains(g) {
  const bySet = {};
  g.teams.forEach((_, i) => (bySet[teamSet(g, i)] ||= []).push(i));
  const chains = [];
  for (const [set, teams] of Object.entries(bySet)) {
    const picked = pickChains(set, levelFor(g, g.round, set), g.length, teams.length);
    teams.forEach((t, k) => (chains[t] = picked[k % picked.length]));
  }
  const n = Math.min(...chains.map((c) => c.words.length));
  return chains.map((c) => ({ ...c, words: c.words.slice(0, n) }));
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

// Sounds for what just changed (from any button, key, phone or the host remote).
function soundsFor(prev, next, action) {
  // With round music, the music is the start of the round; without it, a short jingle.
  if (action.type === 'startRound' || action.type === 'startBonus') {
    stopChain(); // cut off the winning music from the last round
    return config.sounds?.think ? undefined : playChain('roundStart');
  }
  // Winning music when the chain was solved: always in classic (the round ends when the chain is
  // done); in race and solo once every team is done, if at least one team finished its chain.
  if (next.phase === 'roundOver' && prev.phase !== 'roundOver') {
    const solved = next.results.mode === 'classic' || next.results.rows.some((r) => r.finished);
    return playChain(solved ? 'roundWin' : 'timeUp');
  }
  if (next.phase === 'bonusOver' && prev.phase !== 'bonusOver') return playChain(next.bonusResult.finished ? 'bonusWin' : 'timeUp');
  if (prev.phase === 'classic' && next.phase === 'classic') {
    if (action.type === 'say') return playChain(next.classic.last?.ok ? 'correct' : 'wrong');
    if (action.type === 'right') return playChain('correct');
    if (action.type === 'wrong') return playChain('wrong');
    if (action.type === 'pick' || action.type === 'reveal') return playChain('hint');
  }
  const a = prev.race?.runs;
  const b = next.race?.runs;
  if (!a || !b || a.length !== b.length) return;
  for (let i = 0; i < b.length; i++) {
    if (b[i].finished && !a[i].finished) return playChain('finish');
    if (runDone(b[i]) && !runDone(a[i])) return playChain('timeUp');
    if (solvedCount(b[i]) > solvedCount(a[i])) return playChain('correct');
    if (b[i].hints > a[i].hints) return playChain('hint');
    if (b[i].wrongTotal > a[i].wrongTotal) return playChain('wrong');
  }
}

export default function ChainApp() {
  const [game, setGame] = useState(loadSaved);
  const gameRef = useRef(game);
  const [history, setHistory] = useState([]);
  const [muted, setMutedState] = useState(isMuted());
  const [showPhones, setShowPhones] = useState(false);
  const buzz = useBuzzHost();

  const dispatch = useCallback((action) => {
    const prev = gameRef.current;
    if (!prev) return;
    const next = reduce(prev, { now: Date.now(), ...action });
    if (next === prev) return;
    soundsFor(prev, next, action);
    gameRef.current = next;
    // Clock ticks aren't worth an undo step of their own.
    if (action.type !== 'tick' && action.type !== 'aim') setHistory((h) => [...h.slice(-80), prev]);
    setGame(next);
  }, []);

  const undo = useCallback(() => {
    setHistory((h) => {
      if (!h.length) return h;
      const prev = h[h.length - 1];
      gameRef.current = prev;
      setGame(prev);
      return h.slice(0, -1);
    });
  }, []);

  // Every button, key and host-remote press goes through here.
  const act = useCallback(
    (action, arg) => {
      const g = gameRef.current;
      if (!g) return;
      if (action === 'undo') return undo();
      if (action === 'enter') {
        if (g.phase === 'intro') return act('startRound');
        if (g.phase === 'roundOver') return dispatch({ type: 'nextRound' });
        if (g.phase === 'bonusPick') return act('startBonus');
        if (g.phase === 'bonusOver') return dispatch({ type: 'finishBonus' });
        return;
      }
      if (action === 'startRound') {
        if (g.phase !== 'intro') return;
        const chains = g.mode === 'classic' ? pickChains(g.set, levelFor(g, g.round), g.length, 1) : raceChains(g);
        return dispatch({ type: 'startRound', chains });
      }
      if (action === 'startBonus') {
        if (g.phase !== 'bonusPick') return;
        const set = teamSet(g, g.bonusTeam);
        const [chain] = pickChains(set, levelFor(g, g.round, set), g.length, 1);
        return dispatch({ type: 'startBonus', chain });
      }
      if (action === 'pause') return dispatch({ type: g.race?.pausedAt != null ? 'resume' : 'pause' });
      if (['accept', 'giveUp', 'hint'].includes(action)) return dispatch({ type: action, team: Number(arg) });
      if (action === 'guess') return dispatch({ type: 'guess', team: Number(arg?.team), text: String(arg?.text ?? '') });
      if (action === 'aim') return dispatch({ type: 'aim', team: Number(arg?.team), end: arg?.end === 'bottom' ? 'bottom' : 'top' });
      if (action === 'say') return dispatch({ type: 'say', team: Number(arg?.team), text: String(arg?.text ?? '') });
      if (action === 'pick') return dispatch({ type: 'pick', end: arg === 'bottom' ? 'bottom' : 'top' });
      if (action === 'bonusTeam') return dispatch({ type: 'bonusTeam', team: Number(arg) });
      if (['right', 'wrong', 'reveal', 'pass', 'nextRound', 'skipBonus', 'finishBonus', 'end', 'moreRounds'].includes(action))
        return dispatch({ type: action });
    },
    [dispatch, undo]
  );

  const start = (opts) => {
    const g = startGame({ ...opts, cfg: config });
    gameRef.current = g;
    setHistory([]);
    setGame(g);
  };
  const newGame = () => {
    if (!game || game.phase === 'over' || window.confirm('End this game and start over? Scores go back to 0.')) {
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

  // Race clocks: check for time running out, and tick in the last 10 seconds.
  const racing = ['race', 'bonus'].includes(game?.phase);
  useEffect(() => {
    if (!racing) return undefined;
    let lastTick = null;
    const id = setInterval(() => {
      const g = gameRef.current;
      if (!g?.race) return;
      const now = Date.now();
      dispatch({ type: 'tick', now });
      if (g.race.pausedAt != null || now < g.race.startsAt) return;
      const live = g.race.runs.filter((r) => !runDone(r)).map((r) => msLeft(g.race, r, now));
      const s = live.length ? Math.ceil(Math.min(...live) / 1000) : null;
      if (s != null && s <= 10 && s > 0 && s !== lastTick) playChain('tick');
      lastTick = s;
    }, 200);
    return () => clearInterval(id);
  }, [racing, dispatch]);

  // Phones: every team (or player) is a "team" on the phones; they see the chains without the answers.
  useEffect(() => {
    if (!HERE && buzzersWanted()) startHost();
  }, []);
  const view = publicView(game);
  const extraKey = JSON.stringify(view);
  const teams = game?.teams.map((t) => ({ name: t.name, score: t.score })) ?? [];
  const teamsKey = JSON.stringify(teams);
  const phoneTeams = game ? phoneTeamsOf(game.teams) : {};
  const phoneTeamsKey = JSON.stringify(phoneTeams);
  useEffect(() => {
    setPhoneTeams(game ? phoneTeams : null);
    syncGame(game?.phase ?? null, teams, 'chain', view);
  }, [game?.phase, teamsKey, extraKey, phoneTeamsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Host remote.
  useEffect(() => {
    setHostInfo(hostInfo(game));
  }, [game]);
  useEffect(() => onRemote((action, arg) => act(action, arg)), [act]);
  // Players' phones: guesses and hints for their own team (race), picking the next word (classic, their turn).
  useEffect(
    () =>
      onPlayer((team, action, arg) => {
        const g = gameRef.current;
        if (!g) return;
        if (action === 'guess') dispatch({ type: 'guess', team, text: String(arg ?? '').slice(0, 40) });
        else if (action === 'hint') dispatch({ type: 'hint', team });
        else if (action === 'aim') dispatch({ type: 'aim', team, end: arg === 'bottom' ? 'bottom' : 'top' });
        else if (action === 'pick' && g.phase === 'classic' && g.classic.turn === team) dispatch({ type: 'pick', end: arg === 'bottom' ? 'bottom' : 'top' });
        else if (!g.noHost) return;
        else if (action === 'say') dispatch({ type: 'say', team, text: String(arg ?? '').slice(0, 40) });
        else if (action === 'pass' && g.phase === 'classic' && g.classic.turn === team) dispatch({ type: 'pass' });
        // Start / next from any phone. arg says which screen it was pressed on, so two people
        // pressing at once only move the game along one step.
        else if (action === 'go' && arg === `${g.phase}:${g.round}` && ['intro', 'roundOver', 'bonusPick', 'bonusOver'].includes(g.phase)) {
          if (g.phase !== 'bonusPick' || g.bonusTeam === team) act('enter');
        }
      }),
    [dispatch, act]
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
      else if (k === 'enter') act('enter');
      else if (g.phase === 'classic' && (k === 'arrowup' || k === 't')) act('pick', 'top');
      else if (g.phase === 'classic' && (k === 'arrowdown' || k === 'b')) act('pick', 'bottom');
      else if (g.phase === 'classic' && !g.noHost && k === 'y') act('right');
      else if (g.phase === 'classic' && !g.noHost && k === 'n') act('wrong');
      else if (g.phase === 'classic' && !g.noHost && k === 'l') act('reveal');
      else if (g.phase === 'classic' && k === 's') act('pass');
      else if ((g.phase === 'race' || g.phase === 'bonus') && k === 'p') act('pause');
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [act, undo]);

  // Music: the theme song (config "intro") on round 1's start screen, once; the round music
  // (config "think") on a loop while a chain is up, in regular rounds and speed rounds alike.
  const music =
    game?.phase === 'intro' && game.round === 1 ? 'intro' : ['classic', 'race', 'bonus'].includes(game?.phase) ? `think:${game.round}:${game.phase}` : null;
  const away = useAway();
  useEffect(() => (music && !away ? loopChain(music.split(':')[0], { once: music === 'intro' }) : undefined), [music, muted, away]);

  const toggleMute = () => {
    setMuted(!muted);
    setMutedState(!muted);
  };

  return (
    <div className={`app cr-app ${HERE ? 'here' : ''}`}>
      {HERE && (
        <HereBar title="CHAIN REACTION" playing={Boolean(game)} muted={muted} onMute={toggleMute} onNew={newGame}>
          {game?.phase === 'race' && (
            <button type="button" className="btn small" onClick={() => act('pause')}>
              {game.race.pausedAt != null ? '▶ Resume' : '⏸ Pause'}
            </button>
          )}
        </HereBar>
      )}
      {!HERE && <header className="topbar">
        <span className="topbar-title">CHAIN REACTION</span>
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
          {game && (
            <button className="btn small" onClick={newGame}>
              New game
            </button>
          )}
        </div>
      </header>}

      {!game && HERE && <ChainPhoneStart onStart={start} />}
      {!game && !HERE && <ChainSetup onStart={start} onPhones={() => setShowPhones(true)} />}
      {game && !['over'].includes(game.phase) && game.mode !== 'solo' && <Scores game={game} />}
      {game?.phase === 'intro' && <RoundIntro game={game} act={act} />}
      {game?.phase === 'classic' && <ClassicBoard game={game} view={view} act={act} />}
      {game?.phase === 'race' && HERE && <HerePhone screen={ChainPhone} />}
      {(game?.phase === 'race' || game?.phase === 'bonus') && !HERE && <RaceBoard game={game} view={view} act={act} />}
      {game?.phase === 'roundOver' && <RoundOver game={game} view={view} act={act} />}
      {game?.phase === 'bonusPick' && <BonusPick game={game} act={act} />}
      {game?.phase === 'bonusOver' && <BonusOver game={game} view={view} act={act} />}
      {game?.phase === 'over' && <Results game={game} act={act} onNewGame={newGame} />}

      {showPhones && (
        <PhonesPanel teams={game ? teams : []} onClose={() => setShowPhones(false)}>
          <HostRemoteQr code={buzz.code} remotes={buzz.remotes ?? 0} game="chain" />
        </PhonesPanel>
      )}
    </div>
  );
}

// Playing right on a phone: solo, against the clock.
function ChainPhoneStart({ onStart }) {
  return (
    <PhoneStart
      game="chain"
      title="CHAIN REACTION"
      blurb="Every word links to the next: HOT → DOG → HOUSE. Fill in the chain before the clock runs out."
      defaults={{ set: 'standard', length: 7, clock: 120, rounds: 3 }}
      options={() => [
        { key: 'set', label: 'Chains', choices: [['standard', 'Regular'], ['kids', 'Kids'], ['spanish', 'Español']] },
        { key: 'length', label: 'Words in a chain', choices: [5, 6, 7, 8].map((n) => [n, n]) },
        { key: 'clock', label: 'Clock', choices: [90, 120, 180, 300].map((n) => [n, secs(n * 1000)]) },
        { key: 'rounds', label: 'Rounds', choices: [1, 3, 5].map((n) => [n, n]) },
      ]}
      onStart={(c) => onStart({ mode: 'solo', set: c.set, length: c.length, clock: c.clock, rounds: c.rounds, hintPenalty: 10, bonus: false, teams: [{ name: 'You', members: [] }] })}
    />
  );
}

// What the host remote shows. It has every answer, so keep that phone hidden!
function hostInfo(g) {
  if (!g) return { kind: 'chain', phase: 'setup' };
  const base = {
    kind: 'chain',
    mode: g.mode,
    phase: g.phase,
    round: g.round,
    rounds: g.rounds,
    value: wordValue(g.cfg, g.round),
    teams: g.teams.map((t) => ({ name: t.name, score: t.score })),
    view: publicView(g),
    results: g.results,
    bonusTeam: g.bonusTeam,
    bonusResult: g.bonusResult,
    now: Date.now(),
  };
  if (g.classic) base.answers = g.classic.words;
  if (g.race) base.raceAnswers = g.race.runs.map((r) => r.words);
  return base;
}

// ---------------------------------------------------------------- setup

const LENGTHS = [5, 6, 7, 8];
const CLOCKS = [60, 90, 120, 150, 180, 240, 300];
const PENALTIES = [0, 5, 10, 15, 20, 30];

const TRIES = [1, 2, 3, 5, 0];
const DEFAULTS = { mode: 'classic', set: 'standard', length: 7, rounds: 3, clock: 120, hintPenalty: 10, bonus: true, noHost: false, tries: 3 };

function loadSettings() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY)) };
  } catch {
    return DEFAULTS;
  }
}

function ChainSetup({ onStart, onPhones }) {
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
  const [who, setWho] = useState('teams'); // players (everyone for themselves) | teams
  const [names, setNames] = useState(['Player 1', 'Player 2']);
  const [soloName, setSoloName] = useState('');
  const [teamNames, setTeamNames] = useState(['Team 1', 'Team 2']);
  const [assign, setAssign] = useState({});
  const [teamSets, setTeamSets] = useState({}); // race: team index → chain set, when it differs
  const host = useBuzzHost();
  const solo = s.mode === 'solo';
  const teamsMode = !solo && who === 'teams';

  // Everyone who joins from a phone becomes a player, or goes on a team.
  const typed = new Set(teamsMode ? [] : names.map(norm).filter(Boolean));
  const phones = phoneNames(host).filter((n) => !typed.has(norm(n)));
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (phones.length && !touched && !teamsMode) {
      setNames([]);
      setTouched(true);
    }
  }, [phones.length, touched, teamsMode]);
  const edit = (list) => {
    setTouched(true);
    setNames(list);
  };

  // The teams as they'll be in the game (for picking each team's chains in race mode).
  const teamList = solo
    ? []
    : teamsMode
      ? teamNames.map((n, i) => n.trim() || `Team ${i + 1}`)
      : [...phones, ...names.map((n, i) => n.trim() || `Player ${phones.length + i + 1}`)];
  const setOf = (i) => (s.mode === 'race' ? teamSets[i] ?? s.set : s.set);

  const submit = (e) => {
    e.preventDefault();
    const opts = { mode: s.mode, set: s.set, length: s.length, rounds: s.rounds, clock: s.clock, hintPenalty: s.hintPenalty, bonus: s.bonus, noHost: s.noHost, tries: s.tries };
    if (solo) {
      const name = soloName.trim() || phones[0] || 'Player';
      return onStart({ ...opts, teams: [{ name, members: [] }] });
    }
    if (teamsMode) {
      if (!teamNames.length) return;
      const members = membersOf(assign, phones, teamNames.length);
      return onStart({ ...opts, teams: teamList.map((name, i) => ({ name, members: members[i], set: setOf(i) })) });
    }
    if (teamList.length) onStart({ ...opts, teams: teamList.map((name, i) => ({ name, members: [], set: setOf(i) })) });
  };

  const count = pools[s.set]?.length ?? 0;
  const canStart = solo || (teamsMode ? teamNames.length > 0 : phones.length + names.length > 0);
  return (
    <form className="setup cr-setup" onSubmit={submit}>
      <h1 className="logo cr-logo">
        <span className="cr-logo-a">CHAIN</span>
        <span className="cr-logo-link" aria-hidden="true" />
        <span className="cr-logo-b">REACTION</span>
      </h1>
      <p className="muted">
        {source.kind === 'sheet'
          ? `${count} chains from your Google Sheet`
          : `${count} built-in chains. Add a "Chain Reaction" tab to your Google Sheet to use your own.`}
      </p>
      {source.error && <p className="notice">Couldn't load the Chain Reaction tab ({source.error}). Using the built-in chains.</p>}

      <h2>How do you want to play?</h2>
      <div className="cr-modes" role="group" aria-label="Game mode">
        {Object.entries(MODES).map(([k, m]) => (
          <button type="button" key={k} className={`btn cr-mode ${s.mode === k ? 'primary' : ''}`} aria-pressed={s.mode === k} onClick={() => set({ mode: k })}>
            <b>{m.label}</b>
            <small>{m.blurb}</small>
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
      {s.mode === 'race' && host.status === 'off' && <p className="muted">Race mode is made for phones: each team types its guesses on a phone. Without phones, type them on this screen.</p>}

      {solo ? (
        <div className="team-row">
          <input value={soloName} maxLength={24} placeholder={phones[0] || 'Your name'} aria-label="Player name" onChange={(e) => setSoloName(e.target.value)} />
        </div>
      ) : (
        <>
          <ModeSwitch teams={teamsMode} onChange={(t) => setWho(t ? 'teams' : 'players')} />
          {teamsMode ? (
            <TeamPicker
              teamNames={teamNames}
              onTeamNames={setTeamNames}
              phones={phones}
              assign={assign}
              onAssign={setAssign}
              onRemovePhone={removePhone}
            />
          ) : (
            <>
              {phones.map((n) => (
                <div className="team-row phone-row" key={`phone-${n}`}>
                  <span className="phone-player">📱 {n}</span>
                  <button type="button" className="btn small" onClick={() => removePhone(n)} aria-label={`Remove ${n}`}>
                    ✕
                  </button>
                </div>
              ))}
              {names.map((n, i) => (
                <div className="team-row" key={i}>
                  <input value={n} maxLength={24} aria-label={`Player ${i + 1} name`} onChange={(e) => edit(names.map((x, j) => (j === i ? e.target.value : x)))} />
                  <button type="button" className="btn small" onClick={() => edit(names.filter((_, j) => j !== i))} aria-label="Remove player">
                    ✕
                  </button>
                </div>
              ))}
              <button type="button" className="btn small" onClick={() => edit([...names, `Player ${phones.length + names.length + 1}`])}>
                + Add a player
              </button>
            </>
          )}
        </>
      )}

      <div className="cr-options">
        {!solo && (
          <label className="cr-option cr-check">
            <span>
              No host, so everyone can play
              <small className="cr-option-note">
                {s.mode === 'classic'
                  ? 'Teams type their answers and the game checks them. Any phone can start the next round.'
                  : 'The game already checks race answers. With this on, any phone can start the next round too.'}
              </small>
            </span>
            <input type="checkbox" checked={s.noHost} onChange={(e) => set({ noHost: e.target.checked })} />
          </label>
        )}
        {s.mode === 'classic' && s.noHost && (
          <label className="cr-option">
            <span>Wrong guesses before the next team is up</span>
            <select value={s.tries} onChange={(e) => set({ tries: Number(e.target.value) })}>
              {TRIES.map((n) => (
                <option key={n} value={n}>
                  {n || 'No limit'}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="cr-option">
          <span>Chains</span>
          <select value={s.set} onChange={(e) => set({ set: e.target.value })}>
            {Object.entries(SETS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="cr-option">
          <span>Words per chain</span>
          <select value={s.length} onChange={(e) => set({ length: Number(e.target.value) })}>
            {LENGTHS.map((n) => (
              <option key={n} value={n}>
                {n} ({n - 2} to solve)
              </option>
            ))}
          </select>
        </label>
        <label className="cr-option">
          <span>Rounds</span>
          <select value={s.rounds} onChange={(e) => set({ rounds: Number(e.target.value) })}>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        {s.mode === 'race' && teamList.length > 1 && (
          <details className="cr-team-sets" open={Object.values(teamSets).some((v) => v !== s.set)}>
            <summary>Different chains for each team (kids vs. adults, a Spanish team…)</summary>
            {teamList.map((name, i) => (
              <label className="cr-option" key={i}>
                <span>{name}</span>
                <select value={setOf(i)} onChange={(e) => setTeamSets({ ...teamSets, [i]: e.target.value })} aria-label={`Chains for ${name}`}>
                  {Object.entries(SETS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </details>
        )}
        {s.mode !== 'classic' && (
          <>
            <label className="cr-option">
              <span>Clock for each team</span>
              <select value={s.clock} onChange={(e) => set({ clock: Number(e.target.value) })}>
                {CLOCKS.map((n) => (
                  <option key={n} value={n}>
                    {secs(n * 1000)}
                    {n < 60 ? ' seconds' : ' min'}
                  </option>
                ))}
              </select>
            </label>
            <label className="cr-option">
              <span>Hint costs</span>
              <select value={s.hintPenalty} onChange={(e) => set({ hintPenalty: Number(e.target.value) })}>
                {PENALTIES.map((n) => (
                  <option key={n} value={n}>
                    {n ? `${n} seconds` : 'nothing'}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        {!solo && (
          <label className="cr-option cr-check">
            <span>{s.mode === 'classic' ? "Speed round for each round's winner" : 'Bonus speed round at the end'}</span>
            <input type="checkbox" checked={s.bonus} onChange={(e) => set({ bonus: e.target.checked })} />
          </label>
        )}
      </div>

      <button type="submit" className="btn primary" disabled={!canStart}>
        Start the game
      </button>
      <p className="muted cr-keys">
        {s.mode === 'classic' && s.noHost ? (
          <>
            Keys: <b>↑</b>/<b>↓</b> the team picks top or bottom · <b>S</b> pass · <b>Enter</b> start / next round · <b>U</b> undo
          </>
        ) : s.mode === 'classic' ? (
          <>
            Host keys: <b>↑</b>/<b>↓</b> the team picks top or bottom · <b>Y</b> right · <b>N</b> wrong · <b>L</b> one more letter · <b>S</b> skip
            the team · <b>Enter</b> start / next round · <b>U</b> undo
          </>
        ) : (
          <>
            Host keys: <b>Enter</b> start / next round · <b>P</b> pause the clocks · <b>U</b> undo. Wrong answers lock a team out for a moment;
            after {config.hintAfterWrong ?? 3} wrong guesses on a word they can buy a letter.
          </>
        )}
      </p>
    </form>
  );
}

// ---------------------------------------------------------------- scores

function Scores({ game }) {
  const turn = game.phase === 'classic' ? game.classic.turn : null;
  return (
    <div className="cr-scores">
      {game.teams.map((t, i) => (
        <div key={i} className={`cr-score ${turn === i ? 'up' : ''}`}>
          <span className="cr-score-name">
            {t.name}
            {t.members?.length > 0 && <small> {t.members.join(', ')}</small>}
          </span>
          <b>{points(t.score)}</b>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- between rounds

function RoundIntro({ game, act }) {
  const value = wordValue(game.cfg, game.round);
  const level = ['', 'Easy', 'Medium', 'Hard'][levelFor(game, game.round)];
  return (
    <main className="cr-center">
      <div className="cr-round-tag">
        {game.mode === 'solo' ? 'Solo' : MODES[game.mode].label} · Round {game.round} of {game.rounds}
      </div>
      <h1 className="cr-title">{game.round === game.rounds && game.rounds > 1 ? 'Final round!' : `Round ${game.round}`}</h1>
      <p className="cr-sub">
        {points(value)} points a word · {level} chains
      </p>
      {game.mode === 'classic' ? (
        <p className="cr-rules">
          <b>{game.teams[(game.round - 1) % game.teams.length].name}</b> goes first. Pick the next word down from the top or up from the bottom,
          get a letter, and {game.noHost ? 'type' : 'say'} your answer. Right: keep going.{' '}
          {!game.noHost || game.tries === 1
            ? 'Wrong: the next team is up.'
            : game.tries
              ? `After ${game.tries} wrong guesses, the next team is up.`
              : 'Wrong: try again, or pass to the next team.'}
          {game.bonus && <> The team that wins the round plays a {game.cfg.bonusSeconds}-second speed round.</>}
        </p>
      ) : (
        <p className="cr-rules">
          {game.mode === 'solo' ? 'Solve the chain' : 'Every team gets its own chain'} before the {secs(game.clock * 1000)} clock runs out. Type each
          word{HERE ? '' : game.mode === 'solo' ? ' on your phone or this screen' : ' on your team’s phones'}.
          {game.mode === 'race' && <> First to finish wins {points(value * game.cfg.raceWinBonus)} bonus points.</>} After{' '}
          {game.cfg.hintAfterWrong} wrong guesses on a word you can buy a letter{game.hintPenalty ? ` for ${game.hintPenalty} seconds` : ''}.
        </p>
      )}
      <button className="btn primary cr-big" onClick={() => act('startRound')}>
        {game.mode === 'classic' ? 'Show the chain' : 'Start the clock'}
      </button>
    </main>
  );
}

function RoundOver({ game, view, act }) {
  const r = game.results;
  const last = game.round >= game.rounds;
  const winners = r.rows.filter((x) => x.won).map((x) => game.teams[x.team].name);
  const race = r.mode === 'race';
  return (
    <main className="cr-center cr-round-over">
      {winners.length > 0 && <Celebration duration={4000} fireworks={false} />}
      <h1 className="cr-title">
        {game.mode === 'solo'
          ? r.rows[0].finished
            ? `Solved with ${secs(r.rows[0].leftMs)} left!`
            : "Time's up!"
          : winners.length
            ? `${winners.join(' & ')} win${winners.length === 1 ? 's' : ''} round ${r.round}!`
            : `Round ${r.round} is over`}
      </h1>
      <table className="cr-table">
        <thead>
          <tr>
            <th>{game.mode === 'solo' ? 'Player' : 'Team'}</th>
            <th>Words</th>
            {race && <th>Time left</th>}
            {race && <th>Hints</th>}
            <th>Points</th>
          </tr>
        </thead>
        <tbody>
          {r.rows.map((x) => (
            <tr key={x.team} className={x.won ? 'won' : ''}>
              <td>
                {x.won && '🏆 '}
                {game.teams[x.team].name}
              </td>
              <td>
                {x.solved} / {x.total}
              </td>
              {race && <td>{x.finished ? secs(x.leftMs) : '—'}</td>}
              {race && <td>{x.hints}</td>}
              <td>+{points(x.points)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Chains game={game} view={view} />
      <button className="btn primary cr-big" onClick={() => act('nextRound')}>
        {game.mode === 'classic' && game.bonus && winners.length === 1
          ? `⚡ ${winners[0]}'s speed round`
          : !last
            ? `On to round ${game.round + 1}`
            : game.bonus && game.mode !== 'classic'
              ? 'On to the bonus round'
              : game.mode === 'solo' ? 'See your score' : 'See the winner'}
      </button>
    </main>
  );
}

// The finished chains, all words showing.
function Chains({ game, view }) {
  const name = (i) => game.teams[i]?.name;
  if (view.classic) return <Ladder words={view.classic.words} byName={name} small />;
  if (!view.race) return null;
  const runs = view.race.runs;
  return (
    <div className="cr-chains">
      {runs.map((run, i) => (
        <div key={i} className="cr-chain-col">
          {runs.length > 1 && <h3>{view.race.bonus ? name(game.bonusTeam) : name(i)}</h3>}
          <Ladder words={run.words} small />
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- classic

// No host: a box to type on the TV, for a team without a phone.
function TypeHere({ name, open, onGuess }) {
  const [text, setText] = useState('');
  const submit = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    onGuess(text);
    setText('');
  };
  return (
    <details className="cr-tv-input" open={open}>
      <summary>⌨ Type for {name}</summary>
      <form onSubmit={submit} className="row">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Guess" aria-label={`Guess for ${name}`} autoComplete="off" autoFocus={open} maxLength={40} />
        <button className="btn small primary" type="submit">
          Guess
        </button>
      </form>
    </details>
  );
}

function ClassicBoard({ game, view, act }) {
  const c = view.classic;
  const up = game.teams[c.turn]?.name;
  const mark = c.stage === 'pick' ? (c.top === c.bottom ? { [c.top]: 'top' } : { [c.top]: 'top', [c.bottom]: 'bottom' }) : {};
  const last = c.last && game.teams[c.last.team]?.name;
  const hasPhone = useBuzzHost().phones.some((p) => p.team === c.turn);
  return (
    <main className="cr-stage cr-classic">
      <div className="cr-status">
        {c.last && (
          <div className={`cr-last ${c.last.ok ? 'ok' : 'bad'}`} key={`${c.last.team}-${c.last.i}-${c.last.ok}-${c.misses}`}>
            {c.last.ok
              ? `✓ ${last} got it!`
              : c.last.text
                ? `✗ Not ${c.last.text.toUpperCase()}${c.last.again ? (c.triesLeft ? ` · ${c.triesLeft} ${c.triesLeft === 1 ? 'try' : 'tries'} left` : ' · try again') : `, ${last}`}`
                : `✗ Not quite, ${last}`}
          </div>
        )}
        <div className="cr-turn">
          <b>{up}</b>
          {c.stage === 'pick' ? (c.top === c.bottom ? ': last word!' : ': top or bottom?') : ': what’s the word?'}
        </div>
      </div>
      <Ladder words={c.words} current={c.target ?? -1} mark={mark} byName={(i) => game.teams[i]?.name} onPick={(end) => act('pick', end)} />
      <div className="cr-controls">
        {c.stage === 'pick' ? (
          <>
            <button className="btn" onClick={() => act('pick', 'top')}>
              ▲ {c.top === c.bottom ? 'Last word' : 'Top'}
            </button>
            {c.top !== c.bottom && (
              <button className="btn" onClick={() => act('pick', 'bottom')}>
                ▼ Bottom
              </button>
            )}
            <button className="btn small" onClick={() => act('pass')}>
              Skip {up}
            </button>
          </>
        ) : game.noHost ? (
          <>
            <TypeHere key={`${c.turn}-${c.target}`} name={up} open={!hasPhone} onGuess={(text) => act('say', { team: c.turn, text })} />
            <button className="btn small" onClick={() => act('pass')}>
              Pass to the next team
            </button>
          </>
        ) : (
          <>
            <button className="btn good" onClick={() => act('right')}>
              ✓ Right (Y)
            </button>
            <button className="btn bad" onClick={() => act('wrong')}>
              ✗ Wrong (N)
            </button>
            <button className="btn small" onClick={() => act('reveal')}>
              + Letter (L)
            </button>
          </>
        )}
      </div>
      <p className="muted cr-hint-line">
        {game.noHost ? (hasPhone ? `${up}: pick and type on your phone.` : `${up}: pick and type right here.`) : 'Answers are on the host remote (📱 Phones → Host remote).'}
      </p>
    </main>
  );
}

// ---------------------------------------------------------------- race, solo and bonus

function RaceBoard({ game, view, act }) {
  const r = view.race;
  const bonus = r.bonus;
  const name = (i) => (bonus ? game.teams[game.bonusTeam]?.name : game.teams[i]?.name);
  const paused = r.pausedAt != null;
  return (
    <main className={`cr-stage cr-race ${r.runs.length > 2 ? 'many' : ''}`}>
      {bonus && (
        <div className="cr-round-tag">
          ⚡ {game.speedKind === 'round' ? `Speed round for ${game.teams[game.bonusTeam]?.name}` : 'Bonus round'}: {points(game.cfg.bonusPrize)} points for the
          whole chain
        </div>
      )}
      <Countdown startsAt={r.startsAt} pausedAt={r.pausedAt} />
      {paused && <div className="cr-paused">⏸ Paused</div>}
      <div className="cr-runs">
        {r.runs.map((run, i) => (
          <RunPanel key={i} game={game} race={game.race} run={run} raw={game.race.runs[i]} team={bonus ? game.bonusTeam : i} name={name(i)} act={act} single={r.runs.length === 1} />
        ))}
      </div>
      <div className="cr-controls">
        <button className="btn" onClick={() => act('pause')}>
          {paused ? '▶ Resume (P)' : '⏸ Pause (P)'}
        </button>
      </div>
    </main>
  );
}

function RunPanel({ game, race, run, raw, team, name, act, single }) {
  const [text, setText] = useState('');
  const done = run.doneAt != null;
  const submit = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    act('guess', { team, text });
    setText('');
  };
  return (
    <section className={`cr-run ${done ? (run.finished ? 'finished' : 'out') : ''} ${single ? 'single' : ''}`}>
      <header className="cr-run-head">
        <span className="cr-run-name">
          {name}
          {mixedSets(game) && <small className="cr-set-tag">{SET_TAGS[teamSet(game, team)] ?? ''}</small>}
        </span>
        <RunClock race={race} run={raw} />
      </header>
      <div className="cr-progress">
        <span style={{ width: `${(run.solved / Math.max(1, run.total)) * 100}%` }} />
      </div>
      <div className="cr-run-sub">
        {run.solved} / {run.total} words
        {run.hints > 0 && ` · ${run.hints} hint${run.hints === 1 ? '' : 's'}`}
        {!done && run.hintReady && ' · 💡 hint ready'}
      </div>
      <Ladder
        words={run.words}
        current={done ? -1 : run.at}
        mark={done ? {} : otherEnd(run)}
        onPick={done ? undefined : (end) => act('aim', { team, end })}
      />
      {done && <div className="cr-run-done">{run.finished ? `🏁 Finished with ${secs(run.leftMs)} left!` : "⏰ Time's up"}</div>}
      {!done && (
        <ul className="cr-guesses">
          {run.guesses
            .slice()
            .reverse()
            .map((g, k) => (
              <li key={`${g.at}-${k}`} className={g.ok ? 'ok' : 'bad'}>
                {g.ok ? '✓' : '✗'} {g.text}
              </li>
            ))}
        </ul>
      )}
      {!done && (
        <details className="cr-tv-input" open={single}>
          <summary>⌨ Type for {name}</summary>
          <form onSubmit={submit} className="row">
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Guess" aria-label={`Guess for ${name}`} autoComplete="off" />
            <button className="btn small primary" type="submit">
              Guess
            </button>
            {run.hintReady && (
              <button className="btn small" type="button" onClick={() => act('hint', team)}>
                💡 Hint (−{game.hintPenalty}s)
              </button>
            )}
          </form>
        </details>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- bonus round

function BonusPick({ game, act }) {
  const top = Math.max(...game.teams.map((t) => t.score));
  const perRound = game.speedKind === 'round';
  const team = game.teams[game.bonusTeam];
  return (
    <main className="cr-center">
      <div className="cr-round-tag">⚡ {perRound ? `Speed round · Round ${game.round}` : 'Bonus round'}</div>
      <h1 className="cr-title">{perRound ? `${team?.name} won the round!` : `One chain. ${game.cfg.bonusSeconds} seconds.`}</h1>
      <p className="cr-rules">
        {perRound && <>One chain, {game.cfg.bonusSeconds} seconds. </>}
        Solve the whole chain before time runs out for <b>{points(game.cfg.bonusPrize)}</b> points ({points(Math.round(game.cfg.bonusPrize / 10))} a
        word if you don't finish). {game.noHost ? 'Type the words on your phones.' : 'Type the words on your phones, or say them and the host accepts them on the host remote.'}
      </p>
      {!perRound && (
        <>
          <h2>Who's playing it?</h2>
          <div className="row">
            {game.teams.map((t, i) => (
              <button key={i} className={`btn ${game.bonusTeam === i ? 'primary' : ''}`} onClick={() => act('bonusTeam', i)}>
                {t.score === top && '👑 '}
                {t.name} · {points(t.score)}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="row">
        <button className="btn primary cr-big" onClick={() => act('startBonus')} disabled={game.bonusTeam == null}>
          {perRound ? `Start ${team?.name}'s speed round` : 'Start the bonus round'}
        </button>
        <button className="btn small" onClick={() => act('skipBonus')}>
          Skip it
        </button>
      </div>
    </main>
  );
}

function BonusOver({ game, view, act }) {
  const b = game.bonusResult;
  const name = game.teams[b.team]?.name;
  return (
    <main className="cr-center">
      {b.finished && <Celebration duration={6000} sound />}
      <h1 className="cr-title">{b.finished ? `${name} solved it! +${points(b.points)}` : `${name}: ${b.solved} of ${b.total} words, +${points(b.points)}`}</h1>
      <Chains game={game} view={view} />
      <button className="btn primary cr-big" onClick={() => act('finishBonus')}>
        {game.speedKind === 'round' && game.round < game.rounds ? `On to round ${game.round + 1}` : 'See the winner'}
      </button>
    </main>
  );
}

// ---------------------------------------------------------------- the end

function Results({ game, act, onNewGame }) {
  const ranked = game.teams.map((t, i) => ({ ...t, i })).sort((a, b) => b.score - a.score);
  const top = ranked[0]?.score ?? 0;
  const winners = ranked.filter((t) => t.score === top).map((t) => t.name);
  // The winner: the round music (on a loop), the crowd cheer and the fireworks pops, all at once.
  // Without round music, the built-in winner fanfare plays instead.
  useEffect(() => {
    if (top <= 0) return undefined;
    stopChain(); // cut off the winning music from the last chain
    const stopMusic = config.sounds?.think ? loopChain('think') : (playChain('winner'), () => stopChain('winner'));
    playSound('fanfare');
    return stopMusic;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <main className="cr-center cr-results">
      {top > 0 && <Celebration duration={12000} sound />}
      <h1 className="cr-title">
        {game.mode === 'solo'
          ? `${ranked[0].name}: ${points(top)} points`
          : top > 0
            ? `${winners.join(' & ')} win${winners.length === 1 ? 's' : ''}!`
            : 'Game over'}
      </h1>
      <ol className="cr-board">
        {ranked.map((t) => (
          <li key={t.i} className={t.score === top && top > 0 ? 'top' : ''}>
            <span>
              {t.name}
              {t.members?.length > 0 && <small> ({t.members.join(', ')})</small>}
            </span>
            <b>{points(t.score)}</b>
          </li>
        ))}
      </ol>
      <div className="row">
        <button className="btn" onClick={() => act('moreRounds')}>
          Play another round
        </button>
        <button className="btn primary" onClick={onNewGame}>
          New game
        </button>
      </div>
    </main>
  );
}
