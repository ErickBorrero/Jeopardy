// Family Feud on the TV. The rules are in game.js; this file is the screens.
//
// Host keys: 1–8 reveal an answer · X strike · Space open buzzing (face-off)
//            ← / → choose which team plays · Enter next round · U undo
import { useCallback, useEffect, useRef, useState } from 'react';
import { config, fastQuestions, markUsed, pickQuestions, rounds, source } from './content.js';
import { FAST_COUNT, fastTotal, leader, multiplier, reduce, startGame } from './game.js';
import { feudIntroPlaying, playFeud, playFeudBed, playFeudIntro } from './sounds.js';
import { isMuted, setMuted } from '../../shared/sounds.js';
import {
  buzzersWanted,
  onRemote,
  openBuzzing,
  setBuzzers,
  resetBuzz,
  setBuzzSound,
  setHostInfo,
  setPhoneTeams,
  startHost,
  syncGame,
  useBuzzHost,
} from '../../shared/phones/host.js';
import { joinUrls } from '../../shared/phones/peer.js';
import PhonesPanel from '../../shared/components/PhonesPanel.jsx';
import TeamPicker, { membersOf, phoneNames, phoneTeamsOf } from '../../shared/components/TeamPicker.jsx';
import Celebration from '../../shared/components/Celebration.jsx';
import QRCode from 'qrcode';
import './feud.css';

const SAVE_KEY = 'feud-save-v1';
const later = (fn, ms) => setTimeout(fn, ms);

function loadSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    return saved?.teams?.length === 2 ? saved : null;
  } catch {
    return null;
  }
}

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

// The face-off players: for each team, the players on its phones (named ones, in the order the
// host put them on the team) and who's up. By default each team takes turns, one per round.
export function faceoffPlayers(g, phones) {
  if (!g || g.phase !== 'round') return null;
  return g.teams.map((t, i) => {
    const live = phones.filter((p) => p.team === i && p.name).map((p) => p.name);
    const order = [...(t.members ?? []).filter((m) => live.includes(m)), ...live.filter((n) => !(t.members ?? []).includes(n))];
    const pick = g.facers?.[i] ?? null;
    const up = pick === '*' ? null : pick ?? (order.length ? order[(g.roundNum - 1) % order.length] : null);
    return { options: order, pick, up };
  });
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
  }
}

export default function FeudApp() {
  const [game, setGame] = useState(loadSaved);
  const gameRef = useRef(game);
  const [history, setHistory] = useState([]);
  const [muted, setMutedState] = useState(isMuted());
  const [showPhones, setShowPhones] = useState(false);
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
    setHistory((h) => [...h.slice(-40), prev]);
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

  const start = (opts) => {
    const g = startGame({
      ...opts,
      rounds: pickQuestions(rounds),
      fast: pickQuestions(fastQuestions, FAST_COUNT),
    });
    gameRef.current = g;
    setHistory([]);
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
  // Background music while a round is being played (stops when the round is won).
  const inRound = game?.phase === 'round' && game.stage !== 'done';
  useEffect(() => (inRound ? playFeudBed() : undefined), [inRound, game?.roundNum, muted]);

  const phase = phonePhase(game);
  // Face-off: only the two players who are up can buzz (and their phones say so).
  const facing = faceoffPlayers(game, buzz.phones);
  const buzzersKey = ['ready', 'faceoff'].includes(game?.stage) ? JSON.stringify(facing?.map((f) => f.up) ?? null) : 'null';
  useEffect(() => {
    const ups = JSON.parse(buzzersKey);
    const map = {};
    ups?.forEach((n, i) => n && (map[i] = n));
    setBuzzers(ups ? map : null);
  }, [buzzersKey]);
  useEffect(() => {
    // Phones the host put on a team land there (even after a refresh).
    setPhoneTeams(phoneTeamsOf(game?.teams));
    syncGame(phase, game?.teams ?? [], 'feud', spanishFor(game));
  }, [phase, game]);
  // A fresh buzz for every face-off; no buzzing outside it.
  useEffect(() => {
    resetBuzz();
  }, [phase, game?.q?.id]);
  // The question goes up and buzzing opens at the same moment.
  useEffect(() => {
    if (game?.stage === 'faceoff' && game.faceoffNum) openBuzzing();
  }, [game?.faceoffNum]); // eslint-disable-line react-hooks/exhaustive-deps

  // Host remote: keep it up to date, and act on its buttons.
  useEffect(() => {
    setHostInfo(game ? { ...hostInfo(game), facing } : { phase: 'setup' });
  }, [game, JSON.stringify(facing)]); // eslint-disable-line react-hooks/exhaustive-deps
  const openBuzz = useCallback(() => {
    if (phonePhase(gameRef.current) === 'faceoff') openBuzzing();
  }, []);
  useEffect(
    () =>
      onRemote((action, arg) => {
        if (action === 'undo') undo();
        else if (action === 'buzz') openBuzz();
        else if (action === 'reveal') dispatch({ type: 'reveal', i: Number(arg) });
        else if (action === 'play') dispatch({ type: 'play', team: Number(arg) });
        else if (action === 'facer') dispatch({ type: 'facer', team: Number(arg?.team), name: arg?.name ?? null });
        else if (action === 'fastShow') dispatch({ type: 'fastShow', i: Number(arg) });
        else if (action === 'fastScore') dispatch({ type: 'fastScore', i: Number(arg?.i), points: Number(arg?.points) || 0 });
        else if (['strike', 'next', 'revealRest', 'swapQuestion', 'startFaceoff'].includes(action)) dispatch({ type: action });
      }),
    [dispatch, undo, openBuzz]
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
        else if (k === ' ') g.stage === 'ready' ? dispatch({ type: 'startFaceoff' }) : openBuzz();
        else if (k === 'arrowleft') dispatch({ type: 'play', team: 0 });
        else if (k === 'arrowright') dispatch({ type: 'play', team: 1 });
        else if (k === 'enter') dispatch({ type: 'next' });
        else return;
      } else if (g.phase === 'fast' && k === ' ' && g.fast.step === 'ready') {
        dispatch({ type: 'fastStart' });
      } else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dispatch, undo, openBuzz]);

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

      {!game && <FeudSetup onStart={start} onPhones={() => setShowPhones(true)} />}
      {game?.phase === 'round' && <Round game={game} dispatch={dispatch} buzz={buzz.buzz} onBuzz={openBuzz} facing={facing} />}
      {game?.phase === 'fast' && <FastMoney game={game} dispatch={dispatch} />}
      {game?.phase === 'over' && <FeudResults game={game} onNewGame={newGame} />}

      {showPhones && (
        <PhonesPanel teams={game?.teams ?? []} onClose={() => setShowPhones(false)}>
          <HostRemoteQr code={buzz.code} remotes={buzz.remotes ?? 0} />
        </PhonesPanel>
      )}
    </div>
  );
}

// What the host remote phone shows (it has the answers, so keep the phone hidden!).
function hostInfo(g) {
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
    };
  }
  if (g.phase === 'fast') {
    const f = g.fast;
    const q = f.questions[f.idx];
    // While going over the answers, the remote gets all 5 questions with what the player said.
    const review =
      f.step === 'reveal' || f.step === 'done'
        ? f.questions.map((x, i) => {
            const a = f.answers[f.player][i];
            return { question: x.question, answers: x.answers, said: a.text, shown: a.shown, points: a.points };
          })
        : null;
    return { ...base, step: f.step, player: f.player, question: q?.question, answers: q?.answers ?? [], review };
  }
  return base;
}

// ---------------------------------------------------------------- setup

function FeudSetup({ onStart, onPhones }) {
  const defaults = config.defaultTeams?.length >= 2 ? config.defaultTeams : ['Team 1', 'Team 2'];
  const [names, setNames] = useState(defaults.slice(0, 2));
  const [target, setTarget] = useState(config.targetScore ?? 300);
  const [fastMoney, setFastMoney] = useState(config.fastMoney !== false);
  const host = useBuzzHost();
  const [assign, setAssign] = useState({}); // { lowercased phone name: team index }
  const phones = phoneNames(host);

  useEffect(() => playFeudIntro(), []);

  const submit = (e) => {
    e.preventDefault();
    onStart({
      names: names.map((n, i) => n.trim() || `Team ${i + 1}`),
      members: membersOf(assign, phones, 2),
      target: Number(target) || 300,
      fastMoney,
    });
  };

  return (
    <form className="setup feud-setup" onSubmit={submit}>
      <h1 className="logo feud-logo">{config.title}</h1>
      <p className="muted">
        {source.kind === 'sheet'
          ? `${rounds.length} rounds and ${fastQuestions.length} Fast Money questions from your Google Sheet`
          : `${rounds.length} built-in rounds. Add a "Feud" tab to your Google Sheet to use your own.`}
      </p>
      {phones.length ? (
        <TeamPicker teamNames={names} onTeamNames={setNames} phones={phones} assign={assign} onAssign={setAssign} fixed />
      ) : (
        names.map((n, i) => (
          <div className="team-row" key={i}>
            <input
              value={n}
              maxLength={24}
              aria-label={`Team ${i + 1} name`}
              onChange={(e) => setNames(names.map((x, j) => (j === i ? e.target.value : x)))}
            />
          </div>
        ))
      )}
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
        📱 Phones: buzzers and host remote{host.status === 'ready' ? ` (${host.phones.filter((p) => p.name).length} joined)` : ''}
      </button>
      <button type="submit" className="btn primary">
        Start the game
      </button>
      <p className="muted feud-keys">
        Host keys: <b>1–8</b> reveal · <b>X</b> strike · <b>Space</b> open buzzing · <b>← →</b> pick the team that
        plays · <b>Enter</b> next round · <b>U</b> undo
      </p>
    </form>
  );
}

function HostRemoteQr({ code, remotes }) {
  const url = code ? `${joinUrls(code)[0]}&host=1` : null;
  const [qr, setQr] = useState(null);
  useEffect(() => {
    if (url) QRCode.toDataURL(url, { margin: 1, width: 220 }).then(setQr, () => setQr(null));
  }, [url]);
  if (!url) return null;
  return (
    <details className="host-remote-qr">
      <summary>🎤 Host remote{remotes ? ` (${remotes} connected)` : ''}: run the game from your phone</summary>
      <p className="muted">
        The host remote shows every answer, so only the host should scan this. Players use the code above.
      </p>
      {qr && <img className="qr" src={qr} alt="QR code for the host remote" />}
      <div className="join-url">{url}</div>
    </details>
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

function Round({ game, dispatch, buzz, onBuzz, facing }) {
  const { q, revealed, stage, control, teams } = game;
  const mult = multiplier(game.roundNum);
  const half = Math.ceil(q.answers.length / 2);
  const other = control == null ? null : 1 - control;
  const reachedTarget = stage === 'done' && teams.some((t) => t.score >= game.target);
  const buzzTeam = buzz.winner;

  const ups = facing?.map((f, i) => f.up ?? `someone from ${teams[i].name}`);
  const titleUps = facing?.map((f, i) => f.up ?? teams[i].name);
  let hint;
  if (stage === 'ready') {
    hint = `Face-off! Bring up ${ups[0]} and ${ups[1]}. When they're ready, reveal the question: buzzing opens with it.`;
  } else if (stage === 'faceoff') {
    hint =
      buzzTeam != null
        ? `🔔 ${buzz.winnerName ? `${buzz.winnerName} (${teams[buzzTeam]?.name})` : teams[buzzTeam]?.name} buzzed in!`
        : `Face-off: ${ups[0]} vs ${ups[1]}. First to buzz answers. Reveal answers as they guess, then pick the team that plays.`;
  } else if (stage === 'play') {
    hint = `${teams[control].name} is playing. Reveal answers they get, ✗ the ones they miss.`;
  } else if (stage === 'steal') {
    hint = `${teams[other].name} can STEAL! Reveal their answer if it's up there, or ✗ if not.`;
  } else {
    hint = `${teams[game.roundWinner].name} ${game.roundWinner === other && control != null && game.strikes >= 3 ? 'steal' : 'win'} ${game.awarded} points!`;
  }

  return (
    <main className="feud-round">
      <div className="feud-head">
        <span className="feud-round-num">ROUND {game.roundNum}</span>
        {mult > 1 && <span className="feud-mult">{mult === 2 ? 'DOUBLE' : mult === 3 ? 'TRIPLE' : `×${mult}`} POINTS</span>}
      </div>
      {stage === 'ready' ? (
        <h2 className="feud-question feud-faceoff-title">
          FACE-OFF
          <small>
            {titleUps[0]} <span>vs</span> {titleUps[1]}
          </small>
        </h2>
      ) : (
        <h2 className="feud-question">{q.question}</h2>
      )}

      <div className="feud-stage">
        <TeamPanel team={teams[0]} i={0} game={game} buzzTeam={buzzTeam} dispatch={dispatch} facing={facing?.[0]} />

        <div className="feud-center">
          <div className="feud-bank">
            {game.bank * mult}
            {mult > 1 && game.bank > 0 && <small> ({game.bank} × {mult})</small>}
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
        </div>

        <TeamPanel team={teams[1]} i={1} game={game} buzzTeam={buzzTeam} dispatch={dispatch} facing={facing?.[1]} />
      </div>

      <p className={`feud-hint ${stage}`}>{hint}</p>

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
            <button className="btn" onClick={onBuzz}>
              🔔 {buzzTeam != null ? 'Reopen' : 'Open'} buzzing <kbd>Space</kbd>
            </button>
            <button className="btn bad" onClick={() => dispatch({ type: 'strike' })}>
              ✗ Not on the board <kbd>X</kbd>
            </button>
            {revealed.some(Boolean) || buzzTeam != null ? null : (
              <button className="btn" onClick={() => dispatch({ type: 'swapQuestion' })}>
                🔀 Different question
              </button>
            )}
          </>
        )}
        {(stage === 'faceoff' || stage === 'play') &&
          teams.map((t, i) => (
            <button
              key={i}
              className={`btn ${control === i ? 'chosen' : ''} ${stage === 'faceoff' ? 'primary' : ''}`}
              onClick={() => dispatch({ type: 'play', team: i })}
            >
              {i === 0 ? '◀ ' : ''}
              {t.name} {stage === 'faceoff' ? 'plays' : control === i ? 'is playing' : 'plays instead'}
              {i === 1 ? ' ▶' : ''}
            </button>
          ))}
        {(stage === 'play' || stage === 'steal') && (
          <button className="btn bad" onClick={() => dispatch({ type: 'strike' })}>
            ✗ {stage === 'steal' ? 'Steal fails' : 'Strike'} <kbd>X</kbd>
          </button>
        )}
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

function TeamPanel({ team, i, game, buzzTeam, dispatch, facing }) {
  const playing = game.control === i && !['ready', 'faceoff'].includes(game.stage);
  const stealing = game.stage === 'steal' && game.control === 1 - i;
  const strikes = game.control === i ? game.strikes : 0;
  return (
    <div className={`feud-team ${playing ? 'playing' : ''} ${stealing ? 'stealing' : ''} ${buzzTeam === i && game.stage === 'faceoff' ? 'buzzed' : ''}`}>
      <div className="feud-team-name">{team.name}</div>
      {team.members?.length > 0 && <div className="team-members-line">{team.members.join(', ')}</div>}
      <div className="feud-team-score">{team.score}</div>
      {['ready', 'faceoff'].includes(game.stage) && <Facer i={i} game={game} facing={facing} dispatch={dispatch} />}
      <div className="feud-strikes" aria-label={`${strikes} strikes`}>
        {[0, 1, 2].map((s) => (
          <span key={s} className={s < strikes ? 'on' : ''}>
            ✗
          </span>
        ))}
      </div>
      {stealing && <div className="feud-steal">STEAL!</div>}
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

// ---------------------------------------------------------------- Fast Money

function useCountdown(endsAt, onDone) {
  const [left, setLeft] = useState(() => (endsAt ? Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)) : null));
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!endsAt) return setLeft(null);
    let last = null;
    const tick = () => {
      const s = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      if (s !== last) {
        last = s;
        setLeft(s);
        if (s > 0 && s <= 5) playFeud('tick');
        if (s === 0) done.current();
      }
    };
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [endsAt]);
  return left;
}

function FastMoney({ game, dispatch }) {
  const f = game.fast;
  const team = game.teams[f.team];
  const target = config.fastMoneyTarget ?? 200;
  const totalPts = fastTotal(f);
  const [typed, setTyped] = useState('');
  const [picking, setPicking] = useState(null); // row being matched to a survey answer
  const left = useCountdown(f.step === 'answering' ? f.endsAt : null, () => dispatch({ type: 'fastTimeUp' }));
  const mine = f.answers[f.player];
  const allScored = mine.every((a) => a.points != null);
  const won = totalPts >= target;

  useEffect(() => setTyped(''), [f.idx, f.player, f.step]);
  useEffect(() => setPicking(null), [f.player, f.step]);
  // A Fast Money win: the intro song starts with the confetti and fireworks and
  // keeps going onto the winner screen.
  useEffect(() => {
    if (f.step !== 'done' || !won) return;
    return celebrate();
  }, [f.step, won]);

  const submit = (e) => {
    e.preventDefault();
    dispatch({ type: 'fastAnswer', text: typed });
  };

  // Player 1's answers stay covered while player 2 is answering.
  const covered = (p) => p === 0 && f.player === 1 && f.step !== 'reveal' && f.step !== 'done';
  const cell = (p, i) => {
    const a = f.answers[p][i];
    if (covered(p)) return <div className="fm-cell covered" key={p} />;
    const clickable = p === f.player && f.step === 'reveal' && a.points == null;
    return (
      <button
        key={p}
        className={`fm-cell ${a.shown ? 'shown' : ''} ${picking === i && p === f.player ? 'picking' : ''}`}
        disabled={!clickable}
        onClick={() => {
          dispatch({ type: 'fastShow', i });
          setPicking(i);
        }}
      >
        <span className="fm-text">{a.shown ? a.text || '—' : ''}</span>
        <span className="fm-pts">{a.shown && a.points != null ? a.points : ''}</span>
      </button>
    );
  };

  const nextUnscored = mine.findIndex((a) => a.points == null);

  return (
    <main className="feud-fast">
      <h2 className="feud-logo fm-title">FAST MONEY</h2>
      <div className="fm-sub">
        {team.name} · Player {f.player + 1} · {target} points to win
      </div>

      {f.step === 'ready' && (
        <div className="fm-ready">
          <p className="fm-big">
            {f.player === 0
              ? 'Pick two players. Player 2, leave the room!'
              : "Bring Player 2 back in. Player 1's answers are hidden."}
          </p>
          <p className="muted">
            {config.fastMoneySeconds?.[f.player] ?? (f.player ? 25 : 20)} seconds for {FAST_COUNT} questions. Read
            each question out loud and type what they say.
            {f.player === 1 && ' If they repeat one of Player 1\'s answers, press "Duplicate" and they must try again.'}
          </p>
          <button className="btn primary splash-btn" onClick={() => dispatch({ type: 'fastStart' })} autoFocus>
            Start the clock <kbd>Space</kbd>
          </button>
        </div>
      )}

      {f.step === 'answering' && (
        <form className="fm-answering" onSubmit={submit}>
          <div className={`fm-clock ${left <= 5 ? 'low' : ''}`}>{left}</div>
          <div className="fm-q-num">
            Question {f.idx + 1} of {FAST_COUNT}
          </div>
          <div className="feud-question">{f.questions[f.idx].question}</div>
          <input
            className="fm-input"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Type their answer, then Enter"
            aria-label="Their answer"
            autoFocus
          />
          <div className="row">
            <button className="btn primary" type="submit">
              Next ⏎
            </button>
            <button className="btn" type="button" onClick={() => dispatch({ type: 'fastPass' })}>
              Pass (come back later)
            </button>
            {f.player === 1 && (
              <button
                className="btn bad"
                type="button"
                onClick={() => {
                  playFeud('duplicate');
                  setTyped('');
                }}
              >
                ✗ Duplicate! Try again
              </button>
            )}
          </div>
          <div className="fm-dots">
            {mine.map((a, i) => (
              <span key={i} className={a.done ? 'done' : i === f.idx ? 'now' : ''} />
            ))}
          </div>
        </form>
      )}

      {(f.step === 'reveal' || f.step === 'done' || (f.step === 'ready' && f.player === 1)) && (
        <>
          <div className="fm-board">
            {f.questions.map((q, i) => (
              <div className="fm-row" key={i}>
                {cell(0, i)}
                {cell(1, i)}
              </div>
            ))}
          </div>
          <div className="fm-total">
            TOTAL <span>{totalPts}</span>
          </div>
        </>
      )}

      {f.step === 'reveal' && picking != null && mine[picking].points == null && (
        <div className="fm-picker">
          <div className="muted">
            {f.questions[picking].question}: they said <b>“{mine[picking].text || 'nothing'}”</b>. Survey says…
          </div>
          <div className="row">
            {f.questions[picking].answers.map((a, k) => (
              <button key={k} className="btn" onClick={() => dispatch({ type: 'fastScore', i: picking, points: a.points })}>
                {a.text} <b>{a.points}</b>
              </button>
            ))}
            <button className="btn bad" onClick={() => dispatch({ type: 'fastScore', i: picking, points: 0 })}>
              Not on the board (0)
            </button>
          </div>
        </div>
      )}

      {f.step === 'reveal' && (
        <div className="row">
          {!allScored && picking == null && nextUnscored >= 0 && (
            <span className="muted">Click each answer to reveal it.</span>
          )}
          {allScored && f.player === 0 && (
            <button className="btn primary" onClick={() => dispatch({ type: 'fastNextPlayer' })}>
              Player 2's turn ▶
            </button>
          )}
          {allScored && f.player === 1 && (
            <button className="btn primary" onClick={() => dispatch({ type: 'fastDone' })}>
              Did they make it?
            </button>
          )}
        </div>
      )}

      {f.step === 'done' && (
        <div className="fm-result">
          {won && <Celebration sound />}
          <div className="final-title">{won ? `${team.name} WIN FAST MONEY!` : `So close! ${target - totalPts} points short`}</div>
          <button className="btn primary" onClick={() => dispatch({ type: 'endGame' })}>
            Final scores
          </button>
        </div>
      )}
    </main>
  );
}

// ---------------------------------------------------------------- results

// Winning: the fanfare (cheering) and the intro song start together, and the song
// loops until the screen is left. If the song is already going (from a Fast Money
// win), it just keeps going, with no second fanfare. Returns a stop function.
function celebrate() {
  if (!config.sounds?.intro) {
    playFeud('fanfare');
    return () => {};
  }
  const fresh = !feudIntroPlaying();
  const stop = playFeudIntro();
  if (fresh) playFeud('fanfare');
  return stop;
}

function FeudResults({ game, onNewGame }) {
  const top = leader(game.teams);
  const tie = game.teams[0].score === game.teams[1].score;
  const f = game.fast;
  const fastPts = f && f.step === 'done' ? fastTotal(f) : null;

  // The intro song loops with the confetti and fireworks until leaving this screen.
  useEffect(() => celebrate(), []);

  return (
    <div className="final">
      <Celebration sound />
      <h2 className="final-title">{tie ? "IT'S A TIE!" : 'WE HAVE A WINNER!'}</h2>
      {!tie && <div className="final-category">{game.teams[top].name}</div>}
      <ol className="podium">
        {[...game.teams]
          .sort((a, b) => b.score - a.score)
          .map((t, i) => (
            <li key={i} className={t.score === game.teams[top].score ? 'winner' : ''}>
              <span>{t.name}</span>
              <span>{t.score}</span>
            </li>
          ))}
      </ol>
      {fastPts != null && (
        <p className="fm-big">
          Fast Money: {fastPts} points {fastPts >= (config.fastMoneyTarget ?? 200) ? '🏆' : ''}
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

// Who's facing off for a team: a picker before the question is up, then just the name.
function Facer({ i, game, facing, dispatch }) {
  if (!facing) return null;
  const label = facing.up ?? 'Anyone on the team';
  if (game.stage !== 'ready' || !facing.options.length) {
    return <div className="feud-facer">🎤 {label}</div>;
  }
  const value = facing.pick ?? '';
  return (
    <label className="feud-facer">
      🎤 Facing off
      <select value={value} onChange={(e) => dispatch({ type: 'facer', team: i, name: e.target.value || null })}>
        <option value="">Take turns ({facing.options[(game.roundNum - 1) % facing.options.length]})</option>
        {facing.options.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
        <option value="*">Anyone on the team</option>
      </select>
    </label>
  );
}
