// Family Feud on the TV. The rules are in game.js; this file is the screens.
//
// Host keys: 1–8 reveal an answer · X strike · Space reveal the question / open buzzing again (face-off)
//            ← / → choose which team plays · S skip the player who's up · Enter next round · U undo
//            In Fast Money: Space starts the clock, and reveals the answers step by step · Enter next question
import { useCallback, useEffect, useRef, useState } from 'react';
import { config, markUsed, pickQuestions, questions, source } from './content.js';
import { FAST_COUNT, faceoffNow, fastSeconds, fastTarget, fastTotal, fastWon, isOut, lineup, multiplier, playerAfter, reduce, revealNext, startGame, winner } from './game.js';
import { revealAt } from './fast.js';
import { samePlayer } from '../../shared/match.js';
import { feudMusic, playFeud } from './sounds.js';
import { isMuted, setMuted } from '../../shared/sounds.js';
import {
  buzzersWanted,
  onPlayer,
  onRemote,
  openBuzzingNow,
  setBuzzers,
  resetBuzz,
  setBuzzSound,
  setHostInfo,
  setPhoneTeams,
  showBuzz,
  startHost,
  syncGame,
  useBuzzHost,
} from '../../shared/phones/host.js';
import PhonesPanel from '../../shared/components/PhonesPanel.jsx';
import SetSwitch from '../../shared/components/SetSwitch.jsx';
import TeamPicker, { OnePhoneSwitch, membersOf, phoneNames, phoneTeamsOf } from '../../shared/components/TeamPicker.jsx';
import Celebration from '../../shared/components/Celebration.jsx';
import FastMoney, { playerName } from './FastMoney.jsx';
import './feud.css';

const SAVE_KEY = 'feud-save-v1';
const SETTINGS_KEY = 'feud-settings-v1';
const ONE_PHONE = { standard: 'onePhone', kids: 'kidsOnePhone' }; // each version has its own setting for one phone per team
const ENOUGH = 20; // rounds for one game: nobody gets this far
const later = (fn, ms) => setTimeout(fn, ms);

// Who's playing, and what was said, isn't something to undo: it stays when the host takes a step back.
const LASTING = ['join', 'sit', 'fastType'];
// Fast Money's clock ran out on this one, so there's no going back to it.
const ranOut = (g) => g.phase === 'fast' && g.fast.step === 'answering' && g.fast.endsAt <= Date.now();

// The host's phone sends the same actions the TV's own buttons do (game.js). These are the ones it may send.
const FROM_REMOTE = [
  ...['startFaceoff', 'reopen', 'facer', 'swapQuestion', 'reveal', 'revealRest', 'strike', 'play', 'skip', 'sit', 'next', 'endGame'],
  ...['fastPlayer', 'fastStart', 'fastAnswer', 'fastPass', 'fastDuplicate', 'fastType', 'fastReveal', 'fastShow', 'fastScore', 'fastNextPlayer'],
];

function loadSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    return saved?.teams?.length === 2 ? saved : null;
  } catch {
    return null;
  }
}

// The setup screen's teams: their names, who's on them (assign: { lowercased player name: team index }) and the players
// without a phone. The next game starts with the same ones. This computer also remembers the version they played last (set:
// 'standard' or 'kids'), and for each whether every team plays on one phone. Kids do, unless they turn it off.
function firstSetup() {
  const names = config.defaultTeams?.length >= 2 ? config.defaultTeams.slice(0, 2) : ['Team 1', 'Team 2'];
  const setup = { names, assign: {}, noPhone: [], set: 'standard', onePhone: false, kidsOnePhone: true };
  try {
    return { ...setup, ...JSON.parse(localStorage.getItem(SETTINGS_KEY)) };
  } catch {
    return setup;
  }
}
const teamNames = ({ names }) => names.map((n, i) => n.trim() || `Team ${i + 1}`);

// What the phones see: getting ready for the face-off, then buzzing during it.
const phonePhase = (g) =>
  !g ? null : g.phase === 'round' ? (g.stage === 'ready' ? 'faceoffReady' : g.stage === 'faceoff' ? 'faceoff' : 'feud') : g.phase;

// For the phones in Spanish: the question once it's on the TV, and only the answers that are up.
function spanishFor(g) {
  if (g?.phase === 'round' && g.stage !== 'ready')
    return { question: g.q.es || g.q.question, answers: g.q.answers.map((a, i) => (g.revealed[i] ? { text: a.es || a.text, points: a.points } : null)) };
  if (g?.phase === 'fast') {
    const { player, step, idx, questions } = g.fast;
    return { fast: { player, idx, count: FAST_COUNT, question: step === 'answering' ? questions[idx].es || questions[idx].question : null } };
  }
  return null;
}

// The face-off players, for the screens. For each team: who's up (null: anyone on it), who else could be, and
// their phone: 'here' (they tapped it, so it works), 'on' (connected), 'team' (it isn't, or they have none, so
// anyone on the team can buzz for them) or null (nobody on the team has a phone).
// here: who tapped. With one phone per team that's the team's index, whoever is up.
export function faceoffPlayers(g, phones, here = []) {
  if (g?.phase !== 'round') return null;
  return g.teams.map((t, i) => {
    const up = g.facers?.[i] && g.facers[i] !== '*' ? g.facers[i] : null;
    const team = phones.filter((p) => p.team === i);
    if (g.onePhone) return { up, options: lineup(t), phone: !team.length ? null : here.includes(i) ? 'here' : 'on' };
    const mine = up && team.some((p) => samePlayer(p.name, up));
    return { up, options: lineup(t), phone: mine ? (here.some((n) => samePlayer(n, up)) ? 'here' : 'on') : team.length ? 'team' : null };
  });
}

// Who goes after the player whose turn it is, if there's anybody else.
function nextUp(g) {
  const next = g.stage === 'play' && g.turn ? playerAfter(g.teams[g.control], g.turn) : null;
  return samePlayer(next, g.turn) ? null : next;
}

// Who's up right now, in words: on the TV and on the host's phone.
export function upNow(g, facing) {
  const { teams, stage, control, first, said = [] } = g;
  const vs = facing.map((f, i) => f.up ?? teams[i].name).join(' vs ');
  if (stage === 'ready') {
    const bring = !g.onePhone ? 'Bring them up front.' : facing.every((f) => f.up) ? 'Bring them up front, with their team’s phone.' : 'Each team sends somebody up front with its phone.';
    return { main: vs, sub: `${bring} The question is still hidden.` };
  }
  if (stage === 'faceoff') {
    const now = faceoffNow(g);
    if (!now) return { main: vs, sub: 'First to buzz answers!' };
    if (now.won != null) return { main: `${teams[now.won].name} won the face-off!`, sub: 'Play or pass? Pick the team that plays.' };
    const who = now.name ?? teams[now.team].name;
    if (!said.length) return { main: `🔔 ${who}, your answer?`, sub: `${g.firstName ? `${g.firstName} (${teams[first].name})` : teams[first].name} buzzed in first` };
    const best = Math.min(...said.map((a) => (a < 0 ? Infinity : a)));
    return best < Infinity
      ? { main: `${who}, can you beat that?`, sub: `Number ${best + 1} is up. A better answer wins the face-off.` }
      : { main: `${who}, your answer?`, sub: said.length > 1 ? 'Nobody is on the board yet, so the next players get a try.' : 'That one isn’t on the board.' };
  }
  if (stage === 'play') {
    const next = nextUp(g);
    return { main: g.turn ? `${g.turn}, your turn!` : `${teams[control].name} is playing`, sub: next ? `Next: ${next}` : '' };
  }
  if (stage === 'steal') return { main: `${teams[1 - control].name} can STEAL!`, sub: 'Talk it over: one answer for the whole team.' };
  const stole = control != null && g.roundWinner !== control && g.strikes >= 3;
  return { main: `${teams[g.roundWinner].name} ${stole ? 'steal' : 'win'} ${g.awarded} points!`, sub: '' };
}

// The same for the players' phones, which work out for themselves what it means for them.
function turnsFor(g, facing) {
  if (g?.phase === 'fast') return { players: g.fast.players, step: g.fast.step, player: g.fast.player, team: g.fast.team };
  if (g?.phase !== 'round') return null;
  const now = g.stage === 'play' ? { team: g.control, name: g.turn, next: nextUp(g) } : faceoffNow(g);
  return {
    facing: ['ready', 'faceoff'].includes(g.stage) ? facing.map(({ up, phone }) => ({ up, phone })) : null,
    // The one who has to say something, and who's after them. A team's only phone also has to know without a name.
    turn: now?.name || (g.onePhone && now?.team != null) ? now : null,
    won: now?.won ?? null, // the team that won the face-off
    steal: g.stage === 'steal' ? 1 - g.control : null, // the team that can
  };
}

// Fast Money is over with its last points. They get a moment on the board before the screen says so, with the song and the
// cheering: true from then on.
const MOMENT = 1500;
function useFastResult(g) {
  const over = g?.phase === 'fast' && g.fast.step === 'done';
  const [told, setTold] = useState(over); // after a refresh there's no need to wait
  useEffect(() => {
    if (!over) return setTold(false);
    const t = setTimeout(() => setTold(true), MOMENT);
    return () => clearTimeout(t);
  }, [over]);
  return over && told;
}

// The music that goes with a screen (sounds.js). Every round starts with the intro song, while the players come up.
function musicFor(g, fastResult) {
  if (!g) return 'intro';
  if (g.phase === 'round') return g.stage === 'ready' ? 'faceoff' : g.stage === 'done' ? null : 'round';
  return g.phase === 'over' || (fastResult && fastWon(g.fast)) ? 'win' : null;
}

// Sounds that go with a change in the game.
function soundsFor(prev, next, action) {
  if (action.type === 'reveal' || action.type === 'revealRest') {
    playFeud('ding');
    if (next.stage === 'done' && prev.stage !== 'done') later(() => playFeud('roundWin'), 900);
  } else if (action.type === 'strike') {
    playFeud('strike');
    if (next.stage === 'done' && prev.stage !== 'done') later(() => playFeud('roundWin'), 1200);
  } else if (action.type === 'fastShow') {
    playFeud('youSaid');
  } else if (action.type === 'fastScore') {
    playFeud(action.points > 0 ? 'ding' : 'strike');
  } else if (action.type === 'fastTimeUp') {
    playFeud('timeUp');
  } else if (action.type === 'fastDuplicate') {
    playFeud('duplicate');
  }
}

export default function FeudApp() {
  const [game, setGame] = useState(loadSaved);
  const gameRef = useRef(game);
  const [history, setHistory] = useState([]);
  const [muted, setMutedState] = useState(isMuted());
  const [showPhones, setShowPhones] = useState(false);
  const [here, setHere] = useState({ round: 0, names: [] }); // who tapped their phone to say they're up front
  const [setup, setSetup] = useState(firstSetup);
  const buzz = useBuzzHost();

  const dispatch = useCallback((action) => {
    const prev = gameRef.current;
    let next = prev;
    if (action.type === 'revealRest') {
      prev.revealed.forEach((r, i) => !r && (next = reduce(next, { type: 'reveal', i })));
    } else {
      next = reduce(prev, action);
    }
    if (!next || next === prev) return;
    soundsFor(prev, next, action);
    gameRef.current = next;
    if (LASTING.includes(action.type)) setHistory((h) => h.map((g) => reduce(g, action)));
    else if (action.type !== 'buzzed') setHistory((h) => [...h.slice(-40), prev]);
    setGame(next);
  }, []);

  const undo = useCallback(() => {
    setHistory((h) => {
      const prev = h[h.length - 1];
      if (!prev || ranOut(prev)) return h;
      gameRef.current = prev;
      setGame(prev);
      return h.slice(0, -1);
    });
  }, []);

  const start = (opts) => {
    const { rounds, fastMoney } = questions[opts.set];
    const g = startGame({
      ...opts,
      rounds: pickQuestions(rounds, ENOUGH),
      fast: pickQuestions(fastMoney, FAST_COUNT),
    });
    gameRef.current = g;
    setHistory([]);
    setHere({ round: 0, names: [] });
    setGame(g);
  };

  const newGame = () => {
    if (!game || game.phase === 'over' || window.confirm('Abandon this game and start over?')) {
      gameRef.current = null;
      setHistory([]);
      setGame(null);
    }
  };

  // Save after every change so a refresh picks up where you left off.
  useEffect(() => {
    if (game) localStorage.setItem(SAVE_KEY, JSON.stringify(game));
    else localStorage.removeItem(SAVE_KEY);
  }, [game]);

  // Remember which questions were played so the next game gets new ones.
  useEffect(() => {
    if (game?.q?.id && game.phase === 'round') markUsed([game.q.id]);
  }, [game?.q?.id, game?.phase]);
  useEffect(() => {
    if (game?.phase === 'fast') markUsed(game.fast.questions.map((q) => q.id));
  }, [game?.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // Phones.
  useEffect(() => {
    if (buzzersWanted()) startHost();
    setBuzzSound(() => playFeud('buzz'));
  }, []);
  // Music. A win comes with a cheer.
  const fastResult = useFastResult(game);
  const music = musicFor(game, fastResult);
  useEffect(() => {
    feudMusic(music);
  }, [music, muted]);
  useEffect(() => () => feudMusic(null), []);
  useEffect(() => {
    if (music === 'win') playFeud('fanfare');
  }, [music]);

  // One phone per team: the phones pick their team on the setup screen already, so they have to know the teams by then.
  const onePhone = game ? Boolean(game.onePhone) : setup[ONE_PHONE[setup.set]];
  const phase = phonePhase(game) ?? (onePhone ? 'setup' : null);
  const teams = game?.teams ?? (onePhone ? teamNames(setup).map((name) => ({ name, score: 0 })) : []);
  const changeSetup = (patch) =>
    setSetup((old) => {
      const next = { ...old, ...patch };
      const { set, onePhone, kidsOnePhone } = next;
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify({ set, onePhone, kidsOnePhone })); // not the teams: who's there changes
      } catch {
        /* storage unavailable */
      }
      return next;
    });

  // Phones that pick their team once the game is on get a place in its line. (Not a team's only phone: that's no player.)
  useEffect(() => {
    if (!game || game.onePhone || game.phase === 'over') return;
    buzz.phones.forEach((p) => p.team != null && p.name && dispatch({ type: 'join', team: p.team, name: p.name }));
  }, [buzz.phones, game?.teams, dispatch]); // eslint-disable-line react-hooks/exhaustive-deps

  // Face-off: only the two players who are up can buzz (and their phones say so). If one's phone isn't
  // connected, or they have none, anyone on the team can buzz for them.
  const facing = faceoffPlayers(game, buzz.phones, here.round === game?.roundNum ? here.names : []);
  const facingKey = JSON.stringify(facing);
  const buzzersKey = !game?.onePhone && ['ready', 'faceoff'].includes(game?.stage) ? JSON.stringify(facing?.map((f) => (['here', 'on'].includes(f.phone) ? f.up : null)) ?? null) : 'null';
  useEffect(() => {
    const ups = JSON.parse(buzzersKey);
    const map = {};
    ups?.forEach((n, i) => n && (map[i] = n));
    setBuzzers(ups ? map : null);
  }, [buzzersKey]);
  useEffect(() => {
    // Phones the host put on a team land there (even after a refresh). With one phone per team, whose phone it is doesn't matter.
    setPhoneTeams(onePhone ? null : phoneTeamsOf(game?.teams));
    // Buzzing opens together with the question, so there's no tapping too early.
    syncGame(phase, teams, 'feud', { ...spanishFor(game), onePhone, turns: turnsFor(game, facing), wonBy: game?.phase === 'over' ? winner(game) : null, earlyLock: false });
  }, [phase, game, facingKey, onePhone, setup.names]); // eslint-disable-line react-hooks/exhaustive-deps
  // Buzzing opens at the same moment the question goes up, and it's closed outside the face-off.
  useEffect(() => {
    if (phase !== 'faceoff') resetBuzz();
    else if (game.first == null) openBuzzingNow();
    else showBuzz(game.first, game.firstName);
  }, [phase, game?.faceoffNum]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (buzz.buzz.winner != null) dispatch({ type: 'buzzed', team: buzz.buzz.winner, name: buzz.buzz.winnerName });
  }, [buzz.buzz.winner, buzz.buzz.winnerName, dispatch]);
  // Up front, the two players tap their phone: then everybody knows it works before the question is up.
  useEffect(
    () =>
      onPlayer((team, action, _arg, name) => {
        const g = gameRef.current;
        if (action !== 'here' || g?.stage !== 'ready' || !(g.onePhone || samePlayer(g.facers?.[team], name))) return;
        setHere((h) => ({ round: g.roundNum, names: [...(h.round === g.roundNum ? h.names : []), g.onePhone ? team : name] }));
      }),
    []
  );

  // Host remote: keep it up to date, and act on its buttons.
  useEffect(() => {
    setHostInfo(game ? hostInfo(game, facing) : { phase: 'setup' });
  }, [game, facingKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(
    () =>
      onRemote((action, arg) => {
        if (action === 'undo') undo();
        else if (FROM_REMOTE.includes(action)) dispatch({ ...arg, type: action });
      }),
    [dispatch, undo]
  );

  // Keyboard shortcuts for the host.
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select') || e.metaKey || e.altKey) return;
      const g = gameRef.current;
      if (!g) return;
      const k = e.key.toLowerCase();
      // Don't let Space/Enter also "click" whichever button was clicked last.
      if ((k === ' ' || k === 'enter') && document.activeElement?.tagName === 'BUTTON') document.activeElement.blur();
      if (k === 'u' || (e.ctrlKey && k === 'z')) undo();
      else if (e.ctrlKey) return;
      else if (g.phase === 'round') {
        if (/^[1-8]$/.test(k)) dispatch({ type: 'reveal', i: Number(k) - 1 });
        else if (k === 'x') dispatch({ type: 'strike' });
        else if (k === ' ') dispatch({ type: g.stage === 'ready' ? 'startFaceoff' : 'reopen' });
        else if (k === 's') dispatch({ type: 'skip' });
        else if (k === 'arrowleft') dispatch({ type: 'play', team: 0 });
        else if (k === 'arrowright') dispatch({ type: 'play', team: 1 });
        else if (k === 'enter') dispatch({ type: 'next' });
        else return;
      } else if (g.phase === 'fast' && k === ' ' && g.fast.step === 'ready') {
        dispatch({ type: 'fastStart' });
      } else if (g.phase === 'fast' && k === ' ' && g.fast.step === 'reveal') {
        const i = revealAt(g.fast.answers[g.fast.player]);
        if (i >= 0 && !e.repeat) dispatch(revealNext(g.fast, i)); // holding it down doesn't rush through them all
      } else if (g.phase === 'fast' && k === 'enter' && g.fast.step === 'answering') {
        dispatch({ type: 'fastAnswer' });
      } else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dispatch, undo]);

  const toggleMute = () => {
    setMuted(!muted);
    setMutedState(!muted);
  };

  return (
    <div className="app feud-app">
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
          {game && game.phase !== 'over' && (
            <button className="btn small" onClick={undo} disabled={!history.length} title="Undo (U)">
              ↩ Undo
            </button>
          )}
          {game?.phase === 'round' && (
            <button
              className="btn small"
              onClick={() =>
                window.confirm(game.fastMoney ? 'End the rounds now and go to Fast Money?' : 'End the game now?') &&
                dispatch({ type: game.fastMoney ? 'toFast' : 'endGame' })
              }
            >
              {game.fastMoney ? 'Go to Fast Money' : 'End game'}
            </button>
          )}
          {game && (
            <button className="btn small" onClick={newGame}>
              New game
            </button>
          )}
        </div>
      </header>

      {!game && <FeudSetup setup={setup} onSetup={changeSetup} onePhone={onePhone} onStart={start} onPhones={() => setShowPhones(true)} />}
      {game?.phase === 'round' && <Round game={game} dispatch={dispatch} facing={facing} />}
      {game?.phase === 'fast' && <FastMoney game={game} dispatch={dispatch} remote={buzz.remotes > 0} result={fastResult} />}
      {game?.phase === 'over' && <FeudResults game={game} onNewGame={newGame} />}

      {showPhones && (
        <PhonesPanel game="feud" teams={teams} onClose={() => setShowPhones(false)} />
      )}
    </div>
  );
}

// What the host remote phone shows (it has the answers, so keep the phone hidden!).
function hostInfo(g, facing) {
  const base = { phase: g.phase, teams: g.teams };
  if (g.phase === 'round') {
    return {
      ...base,
      roundNum: g.roundNum,
      mult: multiplier(g.roundNum),
      question: g.q.question,
      answers: g.q.answers.map((a, i) => ({ ...a, revealed: g.revealed[i] })),
      stage: g.stage,
      strikes: g.strikes,
      control: g.control,
      bank: g.bank,
      roundWinner: g.roundWinner,
      awarded: g.awarded,
      target: g.target,
      fastMoney: g.fastMoney,
      first: g.first,
      won: faceoffNow(g)?.won ?? null,
      turn: g.turn,
      next: nextUp(g),
      facing,
      up: upNow(g, facing),
    };
  }
  if (g.phase === 'fast') {
    const f = g.fast;
    return {
      ...base,
      step: f.step,
      team: f.team,
      player: f.player,
      players: f.players ?? [null, null],
      names: [0, 1].map((p) => playerName(f.players, p)),
      options: lineup(g.teams[f.team]),
      seconds: fastSeconds(f.player, g.set),
      idx: f.idx,
      endsAt: f.endsAt,
      total: fastTotal(f),
      target: fastTarget(),
      // All 5 questions, with what this player said. before: what player 1 said, to catch a repeat.
      questions: f.questions.map((x, i) => {
        const a = f.answers[f.player][i];
        return { question: x.question, answers: x.answers, said: a.text, done: a.done, shown: a.shown, points: a.points, before: f.player === 1 ? f.answers[0][i].text : '' };
      }),
    };
  }
  return base;
}

// ---------------------------------------------------------------- setup

function FeudSetup({ setup, onSetup, onePhone, onStart, onPhones }) {
  const { names, assign, noPhone, set } = setup;
  const { rounds, fastMoney: fastQuestions, builtIn } = questions[set];
  const [target, setTarget] = useState(config.targetScore ?? 300);
  const [fastMoney, setFastMoney] = useState(config.fastMoney !== false);
  const host = useBuzzHost();
  const phones = onePhone ? [] : phoneNames(host);
  // Their phone joined after all.
  const extras = noPhone.filter((n) => !phones.some((p) => samePlayer(p, n)));
  const players = [...phones, ...extras];

  const submit = (e) => {
    e.preventDefault();
    onStart({
      set,
      names: teamNames(setup),
      members: membersOf(assign, players, 2),
      target: Number(target) || 300,
      fastMoney,
      onePhone,
    });
  };

  return (
    <form className="setup feud-setup" onSubmit={submit}>
      <h1 className="logo feud-logo">{config.title}</h1>
      <SetSwitch set={set} onChange={(next) => onSetup({ set: next })} about="Easier questions, and more time for Fast Money." />
      <p className="muted">
        {rounds.length} {builtIn && 'built-in '}rounds and {fastQuestions.length} Fast Money questions{!builtIn && ' from your Google Sheet'}
        {source.kind !== 'sheet' && '. Add a "Feud" tab to your Google Sheet to use your own.'}
      </p>
      <OnePhoneSwitch on={onePhone} onChange={(on) => onSetup({ [ONE_PHONE[set]]: on })} />
      <TeamPicker
        teamNames={names}
        onTeamNames={(list) => onSetup({ names: list })}
        phones={players}
        assign={assign}
        onAssign={(map) => onSetup({ assign: map })}
        noPhone={extras}
        onNoPhone={(list) => onSetup({ noPhone: list })}
        onePhone={onePhone}
        fixed
      />
      <p className="muted">
        {onePhone
          ? 'With names, the TV calls everybody up in the order they’re listed. Without them, each team decides who goes.'
          : 'Everybody takes turns in the order they’re listed: in the face-offs, and while their team is playing.'}
      </p>
      <label className="feud-option">
        <span>Points to win</span>
        <select value={target} onChange={(e) => setTarget(e.target.value)}>
          {[200, 300, 400, 500].map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label className="feud-option">
        <input type="checkbox" checked={fastMoney} onChange={(e) => setFastMoney(e.target.checked)} />
        <span>Fast Money round for the winning team</span>
      </label>
      <button type="button" className="btn" onClick={onPhones}>
        📱 Phones: {onePhone ? 'one per team + host remote' : 'buzzers and host remote'}
        {host.status === 'ready' ? ` (${host.phones.filter((p) => p.name).length} joined)` : ''}
      </button>
      <button type="submit" className="btn primary">
        Start the game
      </button>
      <p className="muted feud-keys">
        Host keys: <b>Space</b> show the question · <b>1–8</b> reveal · <b>X</b> strike · <b>← →</b> pick the team that
        plays · <b>S</b> skip a player · <b>Enter</b> next round · <b>U</b> undo
      </p>
    </form>
  );
}

// ---------------------------------------------------------------- a round

function StrikeFlash({ flash }) {
  const [shown, setShown] = useState(null);
  const first = useRef(flash?.id);
  useEffect(() => {
    if (!flash || flash.id === first.current) return;
    setShown(flash);
    const t = setTimeout(() => setShown(null), 1300);
    return () => clearTimeout(t);
  }, [flash]);
  if (!shown) return null;
  return (
    <div className="strike-flash" aria-live="assertive">
      {Array.from({ length: shown.count }, (_, i) => (
        <span key={i}>✗</span>
      ))}
    </div>
  );
}

function Round({ game, dispatch, facing }) {
  const { q, revealed, stage, control, teams } = game;
  const mult = multiplier(game.roundNum);
  const half = Math.ceil(q.answers.length / 2);
  const reachedTarget = stage === 'done' && teams.some((t) => t.score >= game.target);
  const up = upNow(game, facing);
  const won = faceoffNow(game)?.won;

  return (
    <main className="feud-round">
      <div className="feud-head">
        <span className="feud-round-num">ROUND {game.roundNum}</span>
        {mult > 1 && <span className="feud-mult">{mult === 2 ? 'DOUBLE' : mult === 3 ? 'TRIPLE' : `×${mult}`} POINTS</span>}
      </div>
      <h2 className={`feud-question ${stage === 'ready' ? 'feud-faceoff-title' : ''}`}>{stage === 'ready' ? 'FACE-OFF' : q.question}</h2>

      <div className="feud-stage">
        <TeamPanel team={teams[0]} i={0} game={game} dispatch={dispatch} facing={facing[0]} />

        {stage === 'ready' ? (
          <div className="feud-center feud-faces">
            <FaceCard i={0} game={game} facing={facing} dispatch={dispatch} />
            <span className="feud-vs">VS</span>
            <FaceCard i={1} game={game} facing={facing} dispatch={dispatch} />
          </div>
        ) : (
          <div className="feud-center">
            <div className={`feud-now ${stage}`} role="status">
              <div className="feud-now-main">{up.main}</div>
              <div className="feud-now-sub">{up.sub}</div>
            </div>
            <div className="feud-board" style={{ gridTemplateRows: `repeat(${Math.max(half, 1)}, 1fr)` }}>
              {q.answers.map((a, i) => (
                <button
                  key={i}
                  className={`feud-slot ${revealed[i] ? 'revealed' : ''}`}
                  onClick={() => dispatch({ type: 'reveal', i })}
                  disabled={revealed[i]}
                  title={revealed[i] ? '' : `Reveal answer ${i + 1} (key ${i + 1})`}
                >
                  {revealed[i] ? (
                    <>
                      <span className="feud-answer">{a.text}</span>
                      <span className="feud-points">{a.points}</span>
                    </>
                  ) : (
                    <span className="feud-num">{i + 1}</span>
                  )}
                </button>
              ))}
            </div>
            <div className="feud-bank">
              {game.bank * mult}
              {mult > 1 && game.bank > 0 && <small> ({game.bank} × {mult})</small>}
            </div>
          </div>
        )}

        <TeamPanel team={teams[1]} i={1} game={game} dispatch={dispatch} facing={facing[1]} />
      </div>

      <div className="row feud-controls">
        {stage === 'ready' && (
          <>
            <button className="btn primary" onClick={() => dispatch({ type: 'startFaceoff' })} autoFocus>
              ▶ Reveal the question &amp; open buzzing <kbd>Space</kbd>
            </button>
            <button className="btn" onClick={() => dispatch({ type: 'swapQuestion' })}>
              🔀 Different question
            </button>
          </>
        )}
        {stage === 'faceoff' && (
          <>
            {game.first != null && (
              <button className="btn" onClick={() => dispatch({ type: 'reopen' })}>
                🔔 Buzz again <kbd>Space</kbd>
              </button>
            )}
            <button className="btn bad" onClick={() => dispatch({ type: 'strike' })}>
              ✗ Not on the board <kbd>X</kbd>
            </button>
            {revealed.some(Boolean) || game.first != null ? null : (
              <button className="btn" onClick={() => dispatch({ type: 'swapQuestion' })}>
                🔀 Different question
              </button>
            )}
          </>
        )}
        {nextUp(game) && (
          <button className="btn" onClick={() => dispatch({ type: 'skip' })}>
            ⏭ Skip {game.turn} <kbd>S</kbd>
          </button>
        )}
        {(stage === 'play' || stage === 'steal') && (
          <button className="btn bad" onClick={() => dispatch({ type: 'strike' })}>
            ✗ {stage === 'steal' ? 'Steal fails' : 'Strike'} <kbd>X</kbd>
          </button>
        )}
        {(stage === 'faceoff' || stage === 'play') &&
          teams.map((t, i) => (
            <button
              key={i}
              className={`btn ${control === i ? 'chosen' : ''} ${stage === 'faceoff' && (won ?? i) === i ? 'primary' : ''}`}
              onClick={() => dispatch({ type: 'play', team: i })}
            >
              {i === 0 ? '◀ ' : ''}
              {t.name} {stage === 'faceoff' ? 'plays' : control === i ? 'is playing' : 'plays instead'}
              {i === 1 ? ' ▶' : ''}
            </button>
          ))}
        {stage === 'done' && (
          <>
            {revealed.some((r) => !r) && (
              <button className="btn" onClick={() => dispatch({ type: 'revealRest' })}>
                Show the rest of the answers
              </button>
            )}
            <button className="btn primary" onClick={() => dispatch({ type: 'next' })} autoFocus>
              {reachedTarget ? (game.fastMoney ? 'On to Fast Money!' : 'See the winner') : 'Next round'} <kbd>Enter</kbd>
            </button>
          </>
        )}
      </div>

      <StrikeFlash flash={game.flash} />
      {stage === 'done' && game.awarded > 0 && <div className="feud-award" key={game.roundNum}>+{game.awarded}</div>}
    </main>
  );
}

// One of the two players coming up for the face-off, big enough to read across the room.
function FaceCard({ i, game, facing, dispatch }) {
  const team = game.teams[i];
  const f = facing[i];
  const one = game.onePhone;
  const phones = facing.some((x) => x.phone);
  const status = {
    here: '✓ Ready to buzz',
    on: one ? '📱 Up front? Tap the team’s phone' : '📱 Up front? Tap your phone',
    team: f.up ? `📱 ${f.up}’s phone isn’t connected. Anyone on ${team.name} can buzz` : `📱 Anyone on ${team.name} can buzz`,
  }[f.phone];
  return (
    <div className={`feud-face ${f.phone === 'here' ? 'here' : ''}`}>
      <div className="feud-face-team">{team.name}</div>
      <div className="feud-face-name">{f.up ?? (one && !f.options.length ? 'Who’s up?' : 'Anyone')}</div>
      {phones && <div className="feud-face-phone">{status ?? (one ? '📵 This team’s phone isn’t in' : '📵 No phones on this team')}</div>}
      {f.options.length > 0 && (
        <label className="feud-face-pick">
          Change player:
          <select value={f.up ?? '*'} onChange={(e) => dispatch({ type: 'facer', team: i, name: e.target.value })}>
            {f.options.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
            <option value="*">Anyone on the team</option>
          </select>
        </label>
      )}
    </div>
  );
}

function TeamPanel({ team, i, game, dispatch, facing }) {
  const facingOff = ['ready', 'faceoff'].includes(game.stage);
  const playing = game.control === i && !facingOff;
  const stealing = game.stage === 'steal' && game.control === 1 - i;
  const strikes = game.control === i ? game.strikes : 0;
  // Who has to answer: in the face-off whoever's up, then the player whose turn it is.
  const answering = faceoffNow(game);
  const up = facingOff ? (answering ? answering.team === i && answering.name : facing.up) : playing && game.turn;
  const next = playing && nextUp(game);
  return (
    <div className={`feud-team ${playing ? 'playing' : ''} ${stealing ? 'stealing' : ''} ${(answering?.team ?? answering?.won) === i ? 'buzzed' : ''}`}>
      <div className="feud-team-name">{team.name}</div>
      <div className="feud-team-score">{team.score}</div>
      {team.members?.length > 0 && (
        <ol className="feud-line">
          {team.members.map((m) => {
            const out = isOut(team, m);
            const mark = samePlayer(m, up) ? 'up' : samePlayer(m, next) ? 'next' : out ? 'out' : '';
            return (
              <li key={m}>
                <button className={`feud-player ${mark}`} title={out ? `${m} is back in` : `${m} sits out for now`} onClick={() => dispatch({ type: 'sit', team: i, name: m, out: !out })}>
                  {m}
                  {mark === 'next' && <small>next</small>}
                  {out && <small>sitting out</small>}
                </button>
              </li>
            );
          })}
        </ol>
      )}
      <div className="feud-strikes" aria-label={`${strikes} strikes`}>
        {[0, 1, 2].map((s) => (
          <span key={s} className={s < strikes ? 'on' : ''}>
            ✗
          </span>
        ))}
      </div>
      <div className="adjust">
        <button onClick={() => dispatch({ type: 'adjust', team: i, delta: -10 })} aria-label={`Subtract 10 from ${team.name}`}>
          −10
        </button>
        <button onClick={() => dispatch({ type: 'adjust', team: i, delta: 10 })} aria-label={`Add 10 to ${team.name}`}>
          +10
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- results

function FeudResults({ game, onNewGame }) {
  const won = winner(game); // null: it's a tie
  const f = game.fast;
  const fastPts = f && f.step === 'done' ? fastTotal(f) : null;

  return (
    <div className="final">
      <Celebration sound />
      <h2 className="final-title">{won == null ? "IT'S A TIE!" : 'WE HAVE A WINNER!'}</h2>
      {won != null && <div className="final-category">{game.teams[won].name}</div>}
      <ol className="podium">
        {[...game.teams]
          .sort((a, b) => b.score - a.score)
          .map((t, i) => (
            <li key={i} className={won == null || t === game.teams[won] ? 'winner' : ''}>
              <span>{t.name}</span>
              <span>{t.score}</span>
            </li>
          ))}
      </ol>
      {fastPts != null && (
        <p className="fm-big">
          Fast Money: {fastPts} points {fastWon(f) ? '🏆' : ''}
        </p>
      )}
      <div className="row">
        <button className="btn primary" onClick={onNewGame}>
          New game
        </button>
        <a className="btn" href="/">
          Back to games
        </a>
      </div>
    </div>
  );
}
