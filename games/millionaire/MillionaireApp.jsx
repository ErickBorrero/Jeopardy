// Who Wants to Be a Millionaire on the TV. The rules are in game.js; this file is the screens.
//
// Host keys:  A–D pick an answer · Enter: final answer → reveal → next question
//             F 50:50 · V ask the audience (again to show the results) · P phone a friend
//             W walk away · Space Fastest Finger First (between players) · U undo
import { useCallback, useEffect, useRef, useState } from 'react';
import { SET_KEYS, anyFastest, config, fastest, markUsed, pickFastest, pickQuestion, pools, source } from './content.js';
import {
  LADDERS,
  LETTERS,
  SETS,
  banked,
  guaranteed,
  isLastStep,
  ladderOf,
  levelFor,
  money,
  playingFor,
  ffResults,
  reduce,
  setOf,
  setsIn,
  startGame,
  turnOver,
} from './game.js';
import { hasMilFile, loopMil, playMil, stopMil } from './sounds.js';
import { isMuted, playSound, setMuted } from '../../shared/sounds.js';
import {
  buzzersWanted,
  endPoll,
  onPlayer,
  onRemote,
  setHostInfo,
  setPhoneTeams,
  removePhone,
  startHost,
  startPoll,
  syncGame,
  useBuzzHost,
} from '../../shared/phones/host.js';
import PhonesPanel from '../../shared/components/PhonesPanel.jsx';
import TeamPicker, { ModeSwitch, RemovedPhones, membersOf, phoneTeamsOf } from '../../shared/components/TeamPicker.jsx';
import LangToggle from '../../shared/components/LangToggle.jsx';
import HostRemoteQr from '../../shared/components/HostRemoteQr.jsx';
import Celebration from '../../shared/components/Celebration.jsx';
import HereBar from '../../shared/components/HereBar.jsx';
import PhoneStart from '../../shared/components/PhoneStart.jsx';
import { HERE, saveKey, useAway } from '../../shared/play.js';
import './millionaire.css';

const SAVE_KEY = saveKey('millionaire-save-v1');
const FF_SECONDS = config.fastestFingerSeconds ?? 20;
const PHONE_SECONDS = config.phoneAFriendSeconds ?? 30;
const norm = (s) => s.trim().toLowerCase();

// Test shortcuts (for trying the end screens without playing a whole game):
//   /?game=millionaire&demo=winner   the end-of-game leaderboard with the winner celebration
//   /?game=millionaire&demo=million  the $1,000,000 question with the right answer locked in: press Enter to reveal
// A demo game is never saved, so it doesn't replace a real game in progress.
const DEMO = new URLSearchParams(window.location.search).get('demo');
function demoGame() {
  const names = ['Mom', 'Dad', 'Sam'];
  if (DEMO === 'winner') {
    const g = startGame({ names, ladder: 'classic', set: 'standard' });
    const totals = [32000, 64000, 1000];
    return {
      ...g,
      phase: 'over',
      players: g.players.map((p, i) => ({ ...p, total: totals[i], turns: 2, best: totals[i] })),
    };
  }
  if (DEMO === 'million') {
    let g = startGame({ names, ladder: 'classic', set: 'standard' });
    g = reduce(g, { type: 'seat', player: 1, q: pickQuestion(g.set, 15) });
    const last = ladderOf(g).amounts.length - 1;
    return { ...g, hot: { ...g.hot, step: last, selected: g.hot.q.correct, stage: 'final' } };
  }
  return null;
}

function loadSaved() {
  if (DEMO) return demoGame();
  try {
    const g = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (g?.v !== 1 || !g.players?.length) return null;
    // The phones' answers don't survive a refresh, so a Fastest Finger in progress starts over.
    if (g.phase === 'ff') return { ...g, phase: 'pick', ff: null };
    return g;
  } catch {
    return null;
  }
}

function soundsFor(prev, next, action) {
  const h = next.hot;
  switch (action.type) {
    case 'seat':
    case 'next':
      return playMil('letsPlay');
    case 'final':
      return playMil('finalAnswer');
    case 'reveal':
      return playMil(h.stage === 'won' ? 'million' : h.stage === 'right' ? 'correct' : 'wrong');
    case 'walk':
      return playMil('walkAway');
    case 'forgive':
      stopMil('wrong');
      return playMil(h.stage === 'won' ? 'million' : 'correct');
    case 'fifty':
      return playMil('fifty');
    case 'audience':
      return playMil('askAudience');
    case 'phone':
      return playMil('phoneAFriend');
    case 'phoneEnd':
    case 'aiFriend':
      return stopMil('phoneAFriend');
    case 'audienceShow':
    case 'audienceHide':
      return stopMil('askAudience');
    case 'ffStart':
      // Only with a file: no built-in sound here, the Fastest Finger music starts right away.
      return hasMilFile('fastestFinger') ? playMil('fastestFinger') : undefined;
    case 'ffReveal':
      return playMil(next.ff.stage === 'results' && next.ff.results.some((r) => r.correct) ? 'fastestFingerWin' : 'phoneClock');
    default:
  }
}

const voteCounts = (poll) => {
  const counts = [0, 0, 0, 0];
  if (poll?.kind === 'vote') Object.values(poll.responses).forEach((r) => counts[r.value]++);
  return counts;
};

export default function MillionaireApp() {
  const [game, setGame] = useState(loadSaved);
  const gameRef = useRef(game);
  const [history, setHistory] = useState([]);
  const [muted, setMutedState] = useState(isMuted());
  const [showPhones, setShowPhones] = useState(false);
  const buzz = useBuzzHost();
  const pollRef = useRef(buzz.poll);
  pollRef.current = buzz.poll;
  const phonesRef = useRef(buzz.phones);
  phonesRef.current = buzz.phones;

  const dispatch = useCallback((action) => {
    const prev = gameRef.current;
    if (!prev) return;
    const next = reduce(prev, action);
    if (next === prev) return;
    soundsFor(prev, next, action);
    gameRef.current = next;
    setHistory((h) => [...h.slice(-60), prev]);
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
      const h = g.hot;
      if (action === 'undo') return undo();
      if (action === 'seat') {
        const q = pickQuestion(setOf(g, Number(arg)), levelFor(g, 0));
        if (q) markUsed(q.id);
        return dispatch({ type: 'seat', player: Number(arg), q });
      }
      if (action === 'next') {
        if (h?.stage !== 'right') return;
        const q = pickQuestion(setOf(g, h.player), levelFor(g, h.step + 1), [h.q.id]);
        if (q) markUsed(q.id);
        return dispatch({ type: 'next', q });
      }
      if (action === 'enter') {
        // One key runs the whole question: final answer → reveal → next (or back to the players).
        if (g.phase === 'pick') return act('ff');
        if (g.phase === 'ff') {
          const s = g.ff.stage;
          return act(s === 'open' ? 'ffStop' : s === 'reveal' ? 'ffReveal' : 'ffSeat');
        }
        if (g.phase !== 'hot') return;
        if (h.stage === 'ask') return dispatch({ type: 'final' });
        if (h.stage === 'final') return dispatch({ type: 'reveal' });
        if (h.stage === 'right') return act('next');
        if (turnOver(h)) return dispatch({ type: 'bank' });
        return;
      }
      if (action === 'ff') {
        if (g.phase !== 'pick') return;
        // One order question per question set in play (everyone on Adults gets the same one),
        // and each phone gets its own player's question.
        const onPhones = [...new Set((phonesRef.current ?? []).map((p) => p.team).filter((t) => t != null && g.players[t]))];
        const who = onPhones.length ? onPhones : g.players.map((_, i) => i);
        const qs = {};
        for (const set of setsIn(g, who)) {
          const q = pickFastest(set);
          if (q) qs[set] = q;
        }
        const first = Object.values(qs)[0];
        if (!first) return;
        Object.values(qs).forEach((q) => markUsed(q.id));
        dispatch({ type: 'ffStart', qs });
        const byTeam = {};
        g.players.forEach((_, i) => {
          const set = setOf(g, i);
          const q = qs[set];
          if (q) byTeam[i] = { options: q.items, prompt: q.prompt, es: q.es, lang: set === 'spanish' ? 'es' : null };
        });
        startPoll({ kind: 'order', options: first.items, prompt: first.prompt, byTeam });
        return;
      }
      if (action === 'playerSet') return dispatch({ type: 'playerSet', player: Number(arg?.player), set: arg?.set });
      if (action === 'ffStop') return dispatch({ type: 'ffStop', results: ffResults(g, pollRef.current) });
      if (action === 'ffSeat') {
        const win = g.ff?.results.find((r) => r.correct);
        if (g.ff?.stage === 'results' && win) act('seat', win.player);
        return;
      }
      if (action === 'audience') {
        if (h?.audience?.stage === 'voting') return dispatch({ type: 'audienceShow', counts: voteCounts(pollRef.current) });
        if (h?.audience) return dispatch({ type: 'audienceHide' });
        if (h?.stage !== 'ask' || h.used.audience) return;
        dispatch({ type: 'audience' });
        // Right on a phone there's nobody to vote: the studio audience answers at once.
        if (HERE) return dispatch({ type: 'audienceShow', counts: [0, 0, 0, 0] });
        startPoll({ kind: 'vote', options: LETTERS, hidden: h.hidden, exclude: [h.player] });
        return;
      }
      if (action === 'audienceShow') return dispatch({ type: 'audienceShow', counts: voteCounts(pollRef.current) });
      if (action === 'phone' && HERE) return act('aiFriend');
      if (action === 'phone') return dispatch({ type: 'phone', now: Date.now(), seconds: PHONE_SECONDS });
      if (action === 'aiFriend') return dispatch({ type: 'aiFriend', now: Date.now() });
      if (action === 'select') return dispatch({ type: 'select', i: Number(arg) });
      if (action === 'restore') return dispatch({ type: 'restore', which: String(arg) });
      if (['final', 'reveal', 'walk', 'fifty', 'audienceHide', 'phoneEnd', 'bank', 'forgive', 'ffReveal', 'ffCancel', 'end', 'resume'].includes(action))
        return dispatch({ type: action });
    },
    [dispatch, undo]
  );

  const start = (opts) => {
    const g = startGame(opts);
    gameRef.current = g;
    setHistory([]);
    setGame(g);
  };
  // Right on a phone: straight to the hot seat, and the answer comes by itself after a pause.
  const startHere = (c) => {
    start({ names: ['You'], ladder: c.ladder, sets: [c.set] });
    act('seat', 0);
  };
  // A new question starts at the top of the screen.
  useEffect(() => {
    if (HERE) window.scrollTo(0, 0);
  }, [game?.hot?.q.id]);
  const locked = HERE && game?.hot?.stage === 'final';
  useEffect(() => {
    if (!locked) return undefined;
    const t = setTimeout(() => act('reveal'), 1800);
    return () => clearTimeout(t);
  }, [locked, act]);
  const newGame = () => {
    if (!game || game.phase === 'over' || (HERE && turnOver(game.hot)) || window.confirm('End this game and start over? Everyone goes back to $0.')) {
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

  // Phones: players are the "teams", their score is their total winnings.
  useEffect(() => {
    if (!HERE && buzzersWanted()) startHost();
  }, []);
  const h = game?.hot;
  let extra = !game
    ? null
    : game.phase === 'hot'
      ? {
          seat: h.player,
          seatName: game.players[h.player]?.name,
          playingFor: playingFor(game),
          question: h.q.question,
          answers: h.q.answers,
          es: h.q.es ?? null,
          hidden: h.hidden,
          stage: h.stage,
          selected: h.selected,
          correct: ['ask', 'final'].includes(h.stage) ? null : h.q.correct,
          winnings: h.winnings,
        }
      : game.phase === 'ff'
        ? { prompt: ffRounds(game)[0]?.prompt, items: ffRounds(game)[0]?.items, stage: game.ff.stage }
        : game.last
          ? { last: { ...game.last, name: game.players[game.last.player]?.name } }
          : null;
  if (extra && game.teams) extra.teams = true;
  // Players on the Spanish questions: their phones are all in Spanish.
  const spanish = game?.players.map((_, i) => i).filter((i) => setOf(game, i) === 'spanish') ?? [];
  if (spanish.length) extra = { ...extra, spanish };
  const extraKey = JSON.stringify(extra);
  const teams = game?.players.map((p) => ({ name: p.name, score: p.total })) ?? [];
  const teamsKey = JSON.stringify(teams);
  // Teams: which phone is on which team, so each phone lands on its team (even after a refresh).
  const phoneTeams = game?.teams ? phoneTeamsOf(game.players) : {};
  const phoneTeamsKey = JSON.stringify(phoneTeams);
  useEffect(() => {
    setPhoneTeams(game?.teams ? phoneTeams : null);
    syncGame(game?.phase ?? null, teams, 'millionaire', extra);
  }, [game?.phase, teamsKey, extraKey, phoneTeamsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Phone polls only while the game wants answers from the phones.
  const wantPoll = (game?.phase === 'ff' && game.ff.stage === 'open') || h?.audience?.stage === 'voting';
  useEffect(() => {
    if (!wantPoll) endPoll();
  }, [wantPoll]);

  // Host remote: keep it up to date, and act on its buttons.
  const answered = buzz.poll ? Object.keys(buzz.poll.responses).length : 0;
  useEffect(() => {
    setHostInfo(hostInfo(game, answered));
  }, [game, answered]);
  useEffect(() => onRemote((action, arg) => act(action, arg)), [act]);
  // The contestant's phone can pick an answer and lock it in. Only the contestant, and
  // nothing else: lifelines, walking away and the reveal stay with the host.
  useEffect(
    () =>
      onPlayer((team, action, arg) => {
        const g = gameRef.current;
        if (g?.phase !== 'hot' || g.hot.player !== team || g.hot.stage !== 'ask') return;
        const i = Number(arg);
        if (action === 'select') dispatch({ type: 'select', i, keep: true });
        else if (action === 'final') {
          if (g.hot.selected !== i) dispatch({ type: 'select', i, keep: true });
          dispatch({ type: 'final' });
        }
      }),
    [dispatch]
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
      else if (g.phase === 'pick' && k === ' ') act('ff');
      else if (g.phase === 'ff' && k === ' ') act('enter');
      else if (g.phase === 'hot' && ['a', 'b', 'c', 'd'].includes(k)) act('select', 'abcd'.indexOf(k));
      else if (g.phase === 'hot' && k === 'f') act('fifty');
      else if (g.phase === 'hot' && k === 'v') act('audience');
      else if (g.phase === 'hot' && k === 'p') act('phone');
      else if (g.phase === 'hot' && k === 'i') act('aiFriend');
      else if (g.phase === 'hot' && k === 'w') {
        if (g.hot.stage === 'ask' && window.confirm(`Walk away with ${money(banked(g))}?`)) act('walk');
      } else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [act, undo]);

  // Background music: the intro between players, Fastest Finger music while phones answer,
  // the thinking music while a question is up (paused while Phone a Friend's music plays).
  const level = game?.phase === 'hot' ? levelFor(game, h.step) : 0;
  // (Ask the Audience's voting music pauses it the same way.)
  const phoning =
    (h?.phoneEnds != null && hasMilFile('phoneAFriend')) || (h?.audience?.stage === 'voting' && hasMilFile('askAudience'));
  const music =
    !game || game.phase === 'pick'
      ? 'intro'
      : game.phase === 'ff' && game.ff.stage === 'open'
        ? 'fastestFingerMusic'
        : game.phase === 'hot' && h.stage === 'ask' && !phoning
          ? `${isLastStep(game) ? 'thinkMillion' : level >= 11 ? 'thinkHard' : 'think'}:${h.step}`
          : null;
  const away = useAway();
  useEffect(() => (music && !away ? loopMil(music.split(':')[0]) : undefined), [music, muted, away]);
  // The final answer's music stops at the reveal, and a lifeline's when it's over (also after an undo).
  const final = h?.stage === 'final';
  const voting = h?.audience?.stage === 'voting';
  const phoneOn = h?.phoneEnds != null;
  useEffect(() => {
    if (!final) stopMil('finalAnswer');
    if (!voting) stopMil('askAudience');
    if (!phoneOn) stopMil('phoneAFriend');
  }, [final, voting, phoneOn]);

  const toggleMute = () => {
    setMuted(!muted);
    setMutedState(!muted);
  };

  return (
    <div className={`app mil-app ${HERE ? 'here' : ''}`}>
      {HERE && <HereBar title="MILLIONAIRE" playing={Boolean(game)} muted={muted} onMute={toggleMute} onNew={newGame} />}
      {!HERE && <header className="topbar">
        <span className="topbar-title">MILLIONAIRE</span>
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

      {!game && HERE && <MilPhoneStart onStart={startHere} />}
      {!game && !HERE && <MilSetup onStart={start} onPhones={() => setShowPhones(true)} />}
      {game?.phase === 'pick' && <PickScreen game={game} act={act} phones={buzz} />}
      {game?.phase === 'ff' && <FastestFinger game={game} act={act} buzz={buzz} />}
      {game?.phase === 'hot' && <HotSeat game={game} act={act} buzz={buzz} onAgain={() => startHere({ ladder: game.ladder, set: setOf(game, 0) })} onNewGame={newGame} />}
      {game?.phase === 'over' && <Results game={game} act={act} onNewGame={newGame} />}

      {showPhones && (
        <PhonesPanel teams={game ? teams : []} onClose={() => setShowPhones(false)}>
          <HostRemoteQr code={buzz.code} remotes={buzz.remotes ?? 0} game="millionaire" />
        </PhonesPanel>
      )}
    </div>
  );
}

// Playing right on a phone: one player, straight into the hot seat.
function MilPhoneStart({ onStart }) {
  return (
    <PhoneStart
      game="millionaire"
      title="WHO WANTS TO BE A MILLIONAIRE?"
      blurb="Climb the money ladder. Three lifelines, one hot seat, and it’s all yours."
      defaults={{ set: 'standard', ladder: 'classic' }}
      options={() => [
        { key: 'set', label: 'Questions', choices: Object.entries(SETS) },
        { key: 'ladder', label: 'Game', choices: [['classic', '15 questions'], ['quick', '10 questions']] },
      ]}
      onStart={onStart}
    />
  );
}

// The Fastest Finger questions in play, one per question set: [{ set, label, prompt, items, order }]
function ffRounds(g) {
  return Object.entries(g.ff?.qs ?? {}).map(([set, q]) => ({ set, label: SETS[set] ?? set, ...q }));
}

// What the host remote shows. It has the right answers, so keep that phone hidden!
function hostInfo(g, answered) {
  if (!g) return { kind: 'millionaire', phase: 'setup' };
  const base = {
    kind: 'millionaire',
    phase: g.phase,
    players: g.players.map((p, i) => ({ name: p.name, total: p.total, turns: p.turns, set: setOf(g, i) })),
    last: g.last,
    amounts: ladderOf(g).amounts,
    safe: ladderOf(g).safe,
  };
  if (g.phase === 'hot') {
    const h = g.hot;
    return {
      ...base,
      hot: {
        player: h.player,
        step: h.step,
        stage: h.stage,
        question: h.q.question,
        answers: h.q.answers,
        correct: h.q.correct,
        selected: h.selected,
        hidden: h.hidden,
        used: h.used,
        audience: h.audience,
        phoneEnds: h.phoneEnds,
        friend: h.friend ?? null,
        winnings: h.winnings,
        playingFor: playingFor(g),
        banked: banked(g),
        guaranteed: guaranteed(g),
        votes: h.audience?.stage === 'voting' ? answered : null,
      },
    };
  }
  if (g.phase === 'ff') {
    const f = g.ff;
    return { ...base, ff: { rounds: ffRounds(g), stage: f.stage, revealed: f.revealed, results: f.results, answered } };
  }
  return base;
}

// ---------------------------------------------------------------- setup

function MilSetup({ onStart, onPhones }) {
  const [mode, setMode] = useState('players'); // players (everyone for themselves) | teams
  const [names, setNames] = useState(['Player 1', 'Player 2']);
  const [teamNames, setTeamNames] = useState(['Team 1', 'Team 2']);
  const [assign, setAssign] = useState({}); // teams: { lowercased phone name: team index }
  const [ladder, setLadder] = useState('classic');
  // Each player's (team's) question set. Phones and teams by name, typed-in players by row.
  const [nameSets, setNameSets] = useState({}); // { lowercased name: set }
  const [typedSets, setTypedSets] = useState(['standard', 'standard']);
  const setForName = (n) => nameSets[norm(n)] ?? 'standard';
  const pickSetForName = (n, s) => setNameSets({ ...nameSets, [norm(n)]: s });
  const host = useBuzzHost();
  const teams = mode === 'teams';

  // Everyone who joins from a phone (with their name) becomes a player, or goes on a team.
  const [touched, setTouched] = useState(false);
  const typed = new Set(teams ? [] : names.map(norm).filter(Boolean));
  const phonePlayers = [];
  for (const p of host.status === 'ready' ? host.phones : []) {
    const n = (p.name || '').trim();
    const key = norm(n);
    if (!n || typed.has(key) || host.removed.includes(key) || phonePlayers.some((t) => norm(t) === key)) continue;
    phonePlayers.push(n);
  }
  useEffect(() => {
    if (phonePlayers.length && !touched) {
      setNames([]);
      setTouched(true);
    }
  }, [phonePlayers.length, touched]);
  const edit = (list, sets = typedSets) => {
    setTouched(true);
    setNames(list);
    setTypedSets(list.map((_, i) => sets[i] ?? 'standard'));
  };
  useEffect(() => {
    if (phonePlayers.length && !touched) setTypedSets([]);
  }, [phonePlayers.length, touched]);

  const submit = (e) => {
    e.preventDefault();
    if (teams) {
      if (!teamNames.length) return;
      const tnames = teamNames.map((n, i) => n.trim() || `Team ${i + 1}`);
      const members = membersOf(assign, phonePlayers, teamNames.length);
      onStart({ names: tnames, members, ladder, sets: tnames.map(setForName) });
      return;
    }
    const all = [...phonePlayers, ...names.map((n, i) => n.trim() || `Player ${phonePlayers.length + i + 1}`)];
    const sets = [...phonePlayers.map(setForName), ...names.map((_, i) => typedSets[i] ?? 'standard')];
    if (all.length) onStart({ names: all, ladder, sets });
  };

  const counts = SET_KEYS.map((k) => `${SETS[k]} ${pools[k]?.length ?? 0}`).join(' · ');
  const ffCount = SET_KEYS.reduce((n, k) => n + (fastest[k]?.length ?? 0), 0);
  return (
    <form className="setup mil-setup" onSubmit={submit}>
      <div className="mil-logo-wrap">
        <h1 className="logo mil-logo">
          <small>WHO WANTS TO BE A</small>
          MILLIONAIRE?
        </h1>
      </div>
      <p className="muted">
        {source.kind === 'sheet'
          ? `Questions from your Google Sheet: ${counts} (and ${ffCount} Fastest Finger)`
          : `Built-in questions: ${counts}. Add a "Millionaire" tab to your Google Sheet to use your own.`}
      </p>
      {source.error && <p className="notice">Couldn't load the Millionaire tab ({source.error}). Using the built-in questions.</p>}

      <h2>Who's playing?</h2>
      <ModeSwitch teams={teams} onChange={(t) => setMode(t ? 'teams' : 'players')} />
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

      {teams ? (
        <>
          <TeamPicker
            teamNames={teamNames}
            onTeamNames={setTeamNames}
            phones={phonePlayers}
            assign={assign}
            onAssign={setAssign}
            onRemovePhone={removePhone}
          />
          {teamNames.length > 0 && (
            <div className="mil-team-sets">
              <h3>Questions for each team</h3>
              {teamNames.map((n, i) => {
                const label = n.trim() || `Team ${i + 1}`;
                return (
                  <div className="team-row" key={i}>
                    <span className="mil-team-set-name">{label}</span>
                    <SetPicker value={setForName(label)} onChange={(s) => pickSetForName(label, s)} who={label} />
                  </div>
                );
              })}
            </div>
          )}
          <p className="muted">Anyone on a team's phones can lock in the answer when it's their team in the hot seat.</p>
        </>
      ) : (
        <>
          {phonePlayers.map((n) => (
            <div className="team-row phone-row" key={`phone-${n}`}>
              <span className="phone-player">📱 {n}</span>
              <LangToggle name={n} />
              <SetPicker value={setForName(n)} onChange={(s) => pickSetForName(n, s)} who={n} />
              <button type="button" className="btn small" onClick={() => removePhone(n)} aria-label={`Remove ${n}`}>
                ✕
              </button>
            </div>
          ))}
          {names.map((n, i) => (
            <div className="team-row" key={i}>
              <input
                value={n}
                maxLength={24}
                aria-label={`Player ${i + 1} name`}
                onChange={(e) => edit(names.map((x, j) => (j === i ? e.target.value : x)))}
              />
              <SetPicker
                value={typedSets[i] ?? 'standard'}
                onChange={(s) => setTypedSets(names.map((_, j) => (j === i ? s : typedSets[j] ?? 'standard')))}
                who={n || `Player ${i + 1}`}
              />
              <button
                type="button"
                className="btn small"
                onClick={() =>
                  edit(
                    names.filter((_, j) => j !== i),
                    typedSets.filter((_, j) => j !== i)
                  )
                }
                aria-label="Remove player"
              >
                ✕
              </button>
            </div>
          ))}
          <button type="button" className="btn small" onClick={() => edit([...names, `Player ${phonePlayers.length + names.length + 1}`])}>
            + Add a player
          </button>
        </>
      )}

      <div className="mil-options">
        <label className="mil-option">
          <span>Money ladder</span>
          <select value={ladder} onChange={(e) => setLadder(e.target.value)}>
            {Object.entries(LADDERS).map(([k, l]) => (
              <option key={k} value={k}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <button type="submit" className="btn primary" disabled={teams ? !teamNames.length : !phonePlayers.length && !names.length}>
        Start the game
      </button>
      <p className="muted mil-keys">
        Host keys: <b>A–D</b> pick the answer · <b>Enter</b> final answer, reveal, next · <b>F</b> 50:50 · <b>V</b> ask the
        audience · <b>P</b> phone a friend · <b>I</b> AI friend · <b>W</b> walk away · <b>Space</b> Fastest Finger · <b>U</b> undo
      </p>
    </form>
  );
}

// Which questions a player (or team) gets: Adults, Kids, Toddlers, Español or Bible.
function SetPicker({ value, onChange, who }) {
  return (
    <select className="mil-set-pick" value={value} onChange={(e) => onChange(e.target.value)} aria-label={`Questions for ${who}`}>
      {Object.entries(SETS).map(([k, label]) => (
        <option key={k} value={k}>
          {label}
        </option>
      ))}
    </select>
  );
}

// ---------------------------------------------------------------- who's next?

function PickScreen({ game, act, phones }) {
  const phonePlayers = new Set(phones.phones.filter((p) => p.team != null).map((p) => p.team));
  const last = game.last;
  const lastName = last && game.players[last.player]?.name;
  return (
    <main className="mil-pick">
      {last && (
        <div className={`mil-last ${last.how}`}>
          {last.how === 'won' ? (
            <>🏆 {lastName} won {money(last.amount)}!</>
          ) : last.how === 'walked' ? (
            <>{lastName} walked away with {money(last.amount)}</>
          ) : (
            <>{lastName} leaves with {money(last.amount)}</>
          )}
        </div>
      )}
      <h1 className="mil-title">Who's next in the hot seat?</h1>

      <button className="btn primary mil-ff-btn" onClick={() => act('ff')} disabled={!anyFastest()}>
        ⚡ Fastest Finger First
        <small>
          {(() => {
            const who = game.teams ? 'team' : 'player';
            return phonePlayers.size
              ? `${phonePlayers.size} ${who}${phonePlayers.size === 1 ? '' : 's'} on phones`
              : `${game.teams ? 'Teams' : 'Players'} answer on their phones`;
          })()}
        </small>
      </button>
      {!phonePlayers.size && (
        <p className="muted">No phones are connected, so pick someone below (📱 Phones to connect them).</p>
      )}

      <p className="mil-or">or pick who plays</p>
      <div className="mil-players">
        {game.players.map((p, i) => (
          <div key={i} className="mil-player-card">
            <button className="mil-player" onClick={() => act('seat', i)}>
              <span className="mil-player-name">
                {phonePlayers.has(i) && '📱 '}
                {p.name}
              </span>
              {p.members?.length > 0 && <span className="mil-player-members">{p.members.join(', ')}</span>}
              <span className="mil-player-total">{money(p.total)}</span>
              <span className="mil-player-turns">{p.turns ? `${p.turns} turn${p.turns === 1 ? '' : 's'}` : 'Hasn’t played yet'}</span>
            </button>
            <SetPicker value={setOf(game, i)} onChange={(set) => act('playerSet', { player: i, set })} who={p.name} />
          </div>
        ))}
      </div>
      <button className="btn" onClick={() => window.confirm('End the night and see who won?') && act('end')}>
        🏁 End the game
      </button>
    </main>
  );
}

// ---------------------------------------------------------------- Fastest Finger First

function FastestFinger({ game, act, buzz }) {
  const f = game.ff;
  const poll = buzz.poll;
  const [now, setNow] = useState(Date.now());
  const playing = new Set(buzz.phones.filter((p) => p.team != null && game.players[p.team]).map((p) => p.team));
  const answeredTeams = new Set(poll ? Object.values(poll.responses).map((r) => r.team) : []);
  const left = poll ? Math.max(0, FF_SECONDS - (now - poll.openedAt) / 1000) : FF_SECONDS;

  // Stop when everyone has answered or time is up.
  useEffect(() => {
    if (f.stage !== 'open') return;
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, [f.stage]);
  const allIn = playing.size > 0 && [...playing].every((t) => answeredTeams.has(t));
  useEffect(() => {
    if (f.stage === 'open' && poll && (allIn || left <= 0)) act('ffStop');
  }, [f.stage, allIn, left <= 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const winner = f.stage === 'results' ? f.results.find((r) => r.correct) : null;
  const name = (i) => game.players[i]?.name ?? '?';
  const rounds = ffRounds(game);
  // With mixed sets: who answers each question (the players on phones, or everyone).
  const whoOn = (set) => {
    const list = (playing.size ? [...playing] : game.players.map((_, i) => i)).filter((i) => setOf(game, i) === set);
    return list.map(name).join(', ');
  };

  return (
    <main className="mil-ff">
      <div className="mil-ff-head">⚡ FASTEST FINGER FIRST</div>
      {rounds.length === 1 && <h2 className="mil-ff-prompt">{rounds[0].prompt}</h2>}

      <div className="mil-ff-body">
        <div className={`mil-ff-rounds ${rounds.length > 1 ? 'multi' : ''}`}>
          {rounds.map((r) => (
            <div className="mil-ff-items" key={r.set}>
              {rounds.length > 1 && (
                <div className="mil-ff-round-head">
                  <span className="mil-ff-set">{r.label}</span>
                  <span className="mil-ff-round-who">{whoOn(r.set)}</span>
                  <h3 className="mil-ff-prompt small">{r.prompt}</h3>
                </div>
              )}
              {f.stage === 'open'
                ? r.items.map((item, i) => (
                    <div key={i} className="mil-answer static">
                      <span className="mil-letter">{LETTERS[i]}:</span> {item}
                    </div>
                  ))
                : r.order.map((idx, k) => (
                    <div key={k} className={`mil-answer static ${k < f.revealed ? `correct${k < f.revealed - 1 ? ' soft' : ''}` : 'pending'}`}>
                      <span className="mil-letter">{k + 1}.</span>
                      {k < f.revealed ? (
                        <>
                          <span className="mil-letter">{LETTERS[idx]}:</span> {r.items[idx]}
                        </>
                      ) : (
                        '?'
                      )}
                    </div>
                  ))}
            </div>
          ))}
        </div>

        <div className="mil-ff-side">
          {f.stage === 'open' ? (
            <>
              <div className="mil-ff-clock">{Math.ceil(left)}</div>
              <p>
                {answeredTeams.size} of {playing.size || '?'} answered
              </p>
              <ul className="mil-ff-who">
                {[...playing].map((t) => (
                  <li key={t} className={answeredTeams.has(t) ? 'in' : ''}>
                    {answeredTeams.has(t) ? '✓' : '…'} {name(t)}
                  </li>
                ))}
              </ul>
              {!playing.size && <p className="muted">No players are connected on phones.</p>}
            </>
          ) : f.stage === 'reveal' ? (
            <p className="mil-ff-hint">The correct order is…</p>
          ) : (
            <ol className="mil-ff-results">
              {f.results.map((r) => (
                <li key={r.player} className={r === winner ? 'winner' : r.correct ? 'right' : 'wrong'}>
                  <span>
                    {r.correct ? '✓' : '✗'} {name(r.player)}
                  </span>
                  <b>{r.correct ? `${(r.ms / 1000).toFixed(2)}s` : ''}</b>
                </li>
              ))}
              {!f.results.length && <li className="wrong">Nobody answered</li>}
            </ol>
          )}
        </div>
      </div>

      {winner && <div className="mil-ff-winner">🎉 {name(winner.player)} is in the hot seat!</div>}
      {f.stage === 'results' && !winner && f.results.length > 0 && <div className="mil-ff-winner">Nobody got the order right!</div>}

      <div className="mil-controls">
        {f.stage === 'open' && (
          <button className="btn primary" onClick={() => act('ffStop')}>
            Stop answers (Enter)
          </button>
        )}
        {f.stage === 'reveal' && (
          <button className="btn primary" onClick={() => act('ffReveal')}>
            Reveal #{f.revealed + 1} (Enter)
          </button>
        )}
        {winner && (
          <button className="btn primary" onClick={() => act('ffSeat')}>
            💺 {name(winner.player)} takes the hot seat (Enter)
          </button>
        )}
        <button className="btn" onClick={() => act('ffCancel')}>
          {f.stage === 'results' && !winner ? 'Back to the players' : 'Cancel'}
        </button>
      </div>
    </main>
  );
}

// ---------------------------------------------------------------- the hot seat

function HotSeat({ game, act, buzz, onAgain, onNewGame }) {
  const h = game.hot;
  const ladder = ladderOf(game);
  const player = game.players[h.player];
  const done = turnOver(h);
  const revealed = h.stage !== 'ask' && h.stage !== 'final';
  const votes = h.audience?.stage === 'voting' && buzz.poll ? Object.keys(buzz.poll.responses).length : 0;

  const answerClass = (i) => {
    if (h.hidden.includes(i)) return 'hidden';
    if (revealed && i === h.q.correct) return h.stage === 'walked' ? 'correct soft' : 'correct';
    if (revealed && i === h.selected && h.stage === 'wrong') return 'wrong';
    if (i === h.selected) return h.stage === 'final' ? 'locked' : 'selected';
    return '';
  };

  let banner = null;
  if (h.stage === 'right') banner = <div className="mil-banner right">Correct! {money(playingFor(game))}</div>;
  if (h.stage === 'wrong')
    banner = (
      <div className="mil-banner wrong">
        The answer was {LETTERS[h.q.correct]}. {HERE ? 'You leave' : `${player.name} leaves`} with {money(h.winnings)}
      </div>
    );
  if (h.stage === 'walked')
    banner = (
      <div className="mil-banner walked">
        {HERE ? 'You walk' : `${player.name} walks`} away with {money(h.winnings)}
      </div>
    );
  if (h.stage === 'won') banner = <div className="mil-banner won">🏆 {HERE ? 'You’re' : `${player.name} is`} a MILLIONAIRE! 🏆</div>;

  return (
    <main className="mil-hot">
      {h.stage === 'won' && <Celebration duration={14000} sound />}
      <div className="mil-hot-main">
        <div className="mil-seat">
          {!HERE && <span className="mil-seat-name">💺 {player.name}</span>}
          {game.players.some((_, i) => setOf(game, i) !== 'standard') && <span className="mil-ff-set">{SETS[setOf(game, h.player)]}</span>}
          <span>
            Question {h.step + 1} for <b>{money(playingFor(game))}</b>
          </span>
          <span className="muted">
            Banked {money(banked(game))} · safe {money(guaranteed(game))}
          </span>
        </div>

        <div className="mil-question">{h.q.question}</div>
        <div className="mil-answers">
          {h.q.answers.map((a, i) => (
            <button
              key={i}
              className={`mil-answer ${answerClass(i)}`}
              disabled={h.stage !== 'ask' || h.hidden.includes(i)}
              onClick={() => act('select', i)}
            >
              {!h.hidden.includes(i) && (
                <>
                  <span className="mil-letter">{LETTERS[i]}:</span> {a}
                </>
              )}
            </button>
          ))}
        </div>

        {banner}
        {h.audience && h.audience.stage !== 'hidden' && <AudienceChart audience={h.audience} hidden={h.hidden} votes={votes} />}
        {h.phoneEnds && <PhoneTimer ends={h.phoneEnds} onDone={() => act('phoneEnd')} />}
        {h.friend && <AiFriend friend={h.friend} answers={h.q.answers} />}
        {!HERE && h.stage === 'ask' && !h.friend && (h.phoneEnds || !h.used.phone) && (
          <button className="btn mil-ai-btn" onClick={() => act('aiFriend')} title="No one to call? Ask the AI friend (I)">
            🤖 {h.phoneEnds ? 'No one to ask? Call the AI friend' : 'Phone the AI friend'} (I)
          </button>
        )}

        <div className="mil-controls">
          {h.stage === 'ask' && (
            <>
              <button className="btn primary" disabled={h.selected == null} onClick={() => act('final')}>
                {h.selected == null ? (HERE ? 'Tap your answer' : 'Pick an answer (A–D)') : `Final answer: ${LETTERS[h.selected]}${HERE ? '' : ' (Enter)'}`}
              </button>
              {h.step > 0 && (
                <button className="btn" onClick={() => window.confirm(`Walk away with ${money(banked(game))}?`) && act('walk')}>
                  🚶 Walk away with {money(banked(game))}
                </button>
              )}
            </>
          )}
          {h.stage === 'final' && !HERE && (
            <button className="btn primary" onClick={() => act('reveal')}>
              Reveal the answer (Enter)
            </button>
          )}
          {h.stage === 'right' && (
            <button className="btn primary" onClick={() => act('next')}>
              Next question for {money(ladder.amounts[h.step + 1])}
              {!HERE && ' (Enter)'}
            </button>
          )}
          {done && HERE && (
            <>
              <button className="btn primary" onClick={onAgain}>
                Play again
              </button>
              <button className="btn" onClick={onNewGame}>
                Change questions
              </button>
            </>
          )}
          {done && !HERE && (
            <>
              <button className="btn primary" onClick={() => act('bank')}>
                Next contestant (Enter)
              </button>
              <button className="btn" onClick={() => act('end')}>
                🏁 End the game
              </button>
            </>
          )}
          {h.audience?.stage === 'voting' && (
            <button className="btn good" onClick={() => act('audienceShow')}>
              Show the audience's votes (V)
            </button>
          )}
          {h.audience?.stage === 'shown' && (
            <button className="btn small" onClick={() => act('audienceHide')}>
              Hide the chart
            </button>
          )}
        </div>
      </div>

      <aside className="mil-side">
        <Lifelines h={h} act={act} />
        <Ladder game={game} />
      </aside>
    </main>
  );
}

function Lifelines({ h, act }) {
  const can = h.stage === 'ask';
  const items = [
    { key: 'fifty', label: '50:50', title: '50:50: take away two wrong answers (F)' },
    { key: 'audience', label: '👥', title: 'Ask the Audience: everyone votes on their phones (V)' },
    { key: 'phone', label: '📞', title: `Phone a Friend: ${PHONE_SECONDS} seconds to ask someone (P)` },
  ];
  return (
    <div className="mil-lifelines">
      {items.map((l) => (
        <button
          key={l.key}
          className={`mil-lifeline ${h.used[l.key] ? 'used' : ''}`}
          title={l.title}
          aria-label={l.title}
          disabled={!can || h.used[l.key]}
          onClick={() => act(l.key)}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}

function Ladder({ game }) {
  const h = game.hot;
  const { amounts, safe } = ladderOf(game);
  const reached = h.stage === 'right' || h.stage === 'won' ? h.step : h.step - 1;
  return (
    <ol className="mil-ladder">
      {amounts
        .map((amt, i) => (
          <li
            key={i}
            className={[
              i === h.step ? 'current' : '',
              i <= reached ? 'passed' : '',
              safe.includes(i) || i === amounts.length - 1 ? 'safe' : '',
            ].join(' ')}
          >
            <span className="mil-step">{i + 1}</span>
            <span className="mil-dot">{i <= reached ? '◆' : ''}</span>
            <span className="mil-amt">{money(amt)}</span>
          </li>
        ))
        .reverse()}
    </ol>
  );
}

function AudienceChart({ audience, hidden, votes }) {
  if (audience.stage === 'voting') {
    return (
      <div className="mil-audience voting">
        👥 The audience is voting on their phones…
        <b>
          {votes} vote{votes === 1 ? '' : 's'}
        </b>
      </div>
    );
  }
  return (
    <div className="mil-audience">
      <div className="mil-bars">
        {audience.pct.map((p, i) => (
          <div key={i} className={`mil-bar ${hidden.includes(i) ? 'off' : ''}`}>
            <span className="mil-bar-pct">{hidden.includes(i) ? '' : `${p}%`}</span>
            <span className="mil-bar-fill" style={{ height: `${Math.max(p, 1)}%` }} />
            <span className="mil-letter">{LETTERS[i]}</span>
          </div>
        ))}
      </div>
      <div className="muted">
        {audience.simulated ? (HERE ? 'The studio audience' : 'Studio audience (no phone votes)') : `${audience.votes} vote${audience.votes === 1 ? '' : 's'}`}
      </div>
    </div>
  );
}

// The AI friend "picks up" after a couple of rings, then gives its answer.
const RING_MS = 2500;
function AiFriend({ friend, answers }) {
  const [now, setNow] = useState(Date.now());
  const ringing = now < friend.at + RING_MS;
  useEffect(() => {
    if (!ringing) return undefined;
    const t = setTimeout(() => setNow(Date.now()), friend.at + RING_MS - Date.now() + 20);
    return () => clearTimeout(t);
  }, [ringing, friend.at]);
  if (ringing) return <div className="mil-friend ringing">🤖 📞 Calling your AI friend…</div>;
  const ans = `${LETTERS[friend.pick]}: ${answers[friend.pick]}`;
  const line =
    friend.sure === 'sure'
      ? `Oh, I know this one! It's ${ans}. I'm ${friend.pct}% sure.`
      : friend.sure === 'think'
        ? `Hmm… I think it's ${ans}. Maybe ${friend.pct}% sure.`
        : `Ooh, that's a tough one. If I had to guess… ${ans}? Only about ${friend.pct}% sure.`;
  return (
    <div className={`mil-friend ${friend.sure}`}>
      <span className="mil-friend-who">🤖 AI friend</span>
      <span>“{line}”</span>
    </div>
  );
}

function PhoneTimer({ ends, onDone }) {
  const [now, setNow] = useState(Date.now());
  const left = Math.max(0, Math.ceil((ends - now) / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (left > 0 && left <= 10 && !hasMilFile('phoneAFriend')) playMil('phoneClock');
    if (left === 0) stopMil('phoneAFriend');
    if (left === 0) {
      const t = setTimeout(onDone, 2500);
      return () => clearTimeout(t);
    }
  }, [left]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={`mil-phone-timer ${left <= 5 ? 'low' : ''}`}>
      📞 {left > 0 ? `${left}` : "Time's up!"}
    </div>
  );
}

// ---------------------------------------------------------------- the end

function Results({ game, act, onNewGame }) {
  const ranked = game.players.map((p, i) => ({ ...p, i })).sort((a, b) => b.total - a.total);
  const top = ranked[0]?.total ?? 0;
  // Winner music (the "winner" sound) while the confetti flies.
  useEffect(() => {
    if (top <= 0) return undefined;
    playMil('winner');
    playSound('fanfare');
    return () => stopMil('winner');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <main className="mil-results">
      {top > 0 && <Celebration duration={12000} sound />}
      <h1 className="mil-title">{top > 0 ? `${ranked.filter((p) => p.total === top).map((p) => p.name).join(' & ')} wins!` : 'Game over'}</h1>
      <ol className="mil-board">
        {ranked.map((p) => (
          <li key={p.i} className={p.total === top && top > 0 ? 'top' : ''}>
            <span>
              {p.name}
              {p.members?.length > 0 && <small className="mil-board-members"> ({p.members.join(', ')})</small>}
            </span>
            <span className="muted">
              {p.turns} turn{p.turns === 1 ? '' : 's'} · best {money(p.best)}
            </span>
            <b>{money(p.total)}</b>
          </li>
        ))}
      </ol>
      <div className="row">
        <button className="btn" onClick={() => act('resume')}>
          Keep playing
        </button>
        <button className="btn primary" onClick={onNewGame}>
          New game
        </button>
      </div>
    </main>
  );
}
