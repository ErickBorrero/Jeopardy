import { useEffect, useReducer, useRef, useState } from 'react';
import { categories, config, currentSet, finalClue, hasFinal, isMix, markPlayed, newMix, pickDailyDoubles } from './content.js';
import { isMuted, isSpeaking, playSound, setMuted, setSpeaking } from './sounds.js';
import Splash from './Splash.jsx';
import Setup, { firstSetup, namesOf } from './Setup.jsx';
import Board from './Board.jsx';
import Scoreboard from './Scoreboard.jsx';
import ClueModal from './ClueModal.jsx';
import FinalJeopardy from './FinalJeopardy.jsx';
import Results from './Results.jsx';
import PhonesPanel from '../../shared/components/PhonesPanel.jsx';
import { buzzersWanted, onRemote, setHostInfo, setPhoneTeams, startHost, syncGame, useBuzzHost } from '../../shared/phones/host.js';
import { phoneTeamsOf } from '../../shared/components/TeamPicker.jsx';
import './jeopardy.css';

const SAVE_KEY = 'jeopardy-save-v1';
const EARLY_LOCK_KEY = 'jeopardy-early-lock';

function loadSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    return saved?.teams?.length ? saved : null;
  } catch {
    return null;
  }
}

// For the phones in Spanish: the categories, and the open clue. The answer only once the TV shows it, and
// a Daily Double's clue only after the wager. Anything without a translation stays in English.
function spanishFor(game, clue) {
  return {
    board: categories.map((c, i) => ({ name: c.es || c.name, en: c.name, left: c.clues.filter((_, r) => !game.used[`${i}-${r}`]).length })),
    clue: clue && {
      category: clue.es.category || clue.category,
      value: clue.isDouble && clue.stage === 'clue' ? clue.wager : clue.value,
      text: clue.stage === 'clue' ? clue.es.text || clue.text : null,
      answer: clue.revealed ? clue.es.answer || clue.answer : null,
    },
  };
}

export default function JeopardyApp() {
  const [game, setGame] = useState(loadSaved);
  const [entered, setEntered] = useState(Boolean(game)); // splash is skipped when resuming a saved game
  const [setup, setSetup] = useState(firstSetup);
  const [, look] = useReducer((n) => n + 1, 0); // the setup screen put something else on the board (content.js)
  const [selected, setSelected] = useState(null); // { c, r }
  const [muted, setMutedState] = useState(isMuted());
  const [speak, setSpeakState] = useState(isSpeaking());
  const [showPhones, setShowPhones] = useState(false);
  // Early-buzz lock: tapping a phone buzzer before buzzing opens locks that phone for a moment.
  // Remembered on this computer; the phones follow it right away, even mid-game.
  const [earlyLock, setEarlyLock] = useState(() => localStorage.getItem(EARLY_LOCK_KEY) !== '0');
  const [remoteClue, setRemoteClue] = useState(null); // what the open clue tells the host remote
  const buzzHost = useBuzzHost();

  // Phone buzzers stay on across refreshes once turned on.
  useEffect(() => {
    if (buzzersWanted()) startHost();
  }, []);

  // One phone per team: the phones pick their team on the setup screen already, so they have to know the teams by then.
  const onePhone = game ? Boolean(game.onePhone) : setup[currentSet].teams && setup[currentSet].onePhone;
  const phase = game?.phase ?? (onePhone ? 'setup' : null);
  const teams = game?.teams ?? (onePhone ? namesOf(setup).map((name) => ({ name, score: 0 })) : []);
  // Keep phones up to date with the teams, scores and game phase.
  useEffect(() => {
    // Teams: phones the host put on a team land there (even after a refresh).
    setPhoneTeams(game?.teamMode ? phoneTeamsOf(game.teams) : null);
    syncGame(phase, teams, 'jeopardy', { earlyLock, onePhone, ...(phase === 'board' ? spanishFor(game, remoteClue) : {}) });
  }, [phase, game?.teams, game?.used, earlyLock, remoteClue, onePhone, setup.teamNames]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (game) localStorage.setItem(SAVE_KEY, JSON.stringify(game));
    else localStorage.removeItem(SAVE_KEY);
  }, [game]);

  // Teams only. members: the phones on each team. onePhone: each team has one, its buzzer.
  const startGame = (names, { members = null, onePhone = false } = {}) =>
    setGame({
      phase: 'board',
      teamMode: Boolean(members),
      onePhone,
      teams: names.map((name, i) => ({ name, score: 0, ...(members ? { members: members[i] ?? [] } : {}) })),
      active: 0,
      used: {},
      doubles: pickDailyDoubles(),
    });

  const newGame = () => {
    if (!game || game.phase === 'over' || window.confirm('Abandon the current game and start over?')) {
      // The kids' next game has other categories, unless they only went back to fix a team.
      if (isMix() && (game?.phase !== 'board' || Object.keys(game.used).length)) newMix();
      setSelected(null);
      setGame(null);
    }
  };

  const adjust = (i, delta) =>
    setGame((g) => ({ ...g, teams: g.teams.map((t, idx) => (idx === i ? { ...t, score: t.score + delta } : t)) }));

  const pickClue = (c, r) => {
    const isDouble = game.doubles.includes(`${c}-${r}`);
    playSound(isDouble ? 'dailyDouble' : 'select');
    if (isMix()) markPlayed({ categories, final: finalClue });
    setSelected({ c, r });
  };

  const closeClue = (winner) => {
    const key = `${selected.c}-${selected.r}`;
    const used = { ...game.used, [key]: true };
    const total = categories.reduce((n, cat) => n + cat.clues.length, 0);
    const finished = Object.keys(used).length >= total;
    setSelected(null);
    setGame({
      ...game,
      used,
      active: winner ?? game.active,
      phase: finished ? (hasFinal ? 'final' : 'over') : game.phase,
    });
  };

  const endBoard = () => {
    if (window.confirm(hasFinal ? 'Skip the remaining clues and go to Final Jeopardy?' : 'End the game now?')) {
      setGame({ ...game, phase: hasFinal ? 'final' : 'over' });
    }
  };

  // Host remote (the host's phone): it sees the board, the open clue with its
  // answer, and the Final Jeopardy answer. Players' phones never get any of this.
  const finalAnswers = buzzHost.final?.answers;
  useEffect(() => {
    setHostInfo({
      kind: 'jeopardy',
      phase: game?.phase ?? 'setup',
      teams: game?.teams ?? [],
      active: game?.active ?? 0,
      board: game
        ? categories.map((cat, c) => ({
            name: cat.name,
            clues: cat.clues.map((x, r) => ({ value: x.value, used: Boolean(game.used[`${c}-${r}`]) })),
          }))
        : [],
      clue: game?.phase === 'board' ? remoteClue : null,
      final:
        game?.phase === 'final' && finalClue
          ? { category: finalClue.category, clue: finalClue.clue, answer: finalClue.answer, answerEs: finalClue.es?.answer, answers: finalAnswers ?? {} }
          : null,
    });
  }, [game, remoteClue, finalAnswers]);

  // The host remote can pick a clue from the board.
  const pickRef = useRef();
  pickRef.current = (c, r) => {
    if (game?.phase !== 'board' || selected) return;
    if (!categories[c]?.clues[r] || game.used[`${c}-${r}`]) return;
    pickClue(c, r);
  };
  useEffect(
    () => onRemote((action, arg) => action === 'pick' && pickRef.current(Number(arg?.c), Number(arg?.r))),
    []
  );

  const toggleMute = () => {
    setMuted(!muted);
    setMutedState(!muted);
  };
  const toggleEarlyLock = () => {
    localStorage.setItem(EARLY_LOCK_KEY, earlyLock ? '0' : '1');
    setEarlyLock(!earlyLock);
  };
  const toggleSpeak = () => {
    setSpeaking(!speak);
    setSpeakState(!speak);
  };

  const clue = selected && categories[selected.c].clues[selected.r];
  const maxBoardValue = Math.max(...categories.flatMap((c) => c.clues.map((x) => x.value)), 0);

  return (
    <div className="app">
      <header className="topbar">
        <span className="topbar-title">{config.title}</span>
        <div className="row">
          <a className="btn small" href="/">
            🎮 Games
          </a>
          <button className="btn small" onClick={() => setShowPhones(true)}>
            📱 Buzzers{buzzHost.status === 'off' ? '' : ` (${buzzHost.phones.filter((p) => p.name).length})`}
          </button>
          <button className="btn small" onClick={toggleMute} aria-pressed={muted}>
            {muted ? '🔇 Sound off' : '🔊 Sound on'}
          </button>
          <button className="btn small" onClick={toggleSpeak} aria-pressed={speak}>
            {speak ? '🗣 Reading clues' : '🤐 Not reading clues'}
          </button>
          <button
            className="btn small"
            onClick={toggleEarlyLock}
            aria-pressed={earlyLock}
            title="When on, a phone that buzzes before buzzing opens is locked out for a moment"
          >
            {earlyLock ? '🔒 Early-buzz lock on' : '🔓 Early-buzz lock off'}
          </button>
          {game?.phase === 'board' && (
            <button className="btn small" onClick={endBoard}>
              {hasFinal ? 'Go to Final' : 'End game'}
            </button>
          )}
          {game && (
            <button className="btn small" onClick={newGame}>
              New game
            </button>
          )}
        </div>
      </header>

      {!game && !entered && <Splash onEnter={() => setEntered(true)} />}

      {!game && entered && (
        <Setup setup={setup} onSetup={(patch) => setSetup((old) => ({ ...old, ...patch }))} onBoard={look} onStart={startGame} onPhones={() => setShowPhones(true)} />
      )}

      {game?.phase === 'board' && (
        <main>
          <Board used={game.used} onPick={pickClue} />
          <Scoreboard
            teams={game.teams}
            active={game.active}
            onSelect={(i) => setGame({ ...game, active: i })}
            onAdjust={adjust}
          />
        </main>
      )}

      {game?.phase === 'final' && (
        <FinalJeopardy
          teams={game.teams}
          onFinish={(teams) => setGame({ ...game, teams, phase: 'over' })}
        />
      )}

      {game?.phase === 'over' && <Results teams={game.teams} onNewGame={newGame} />}

      {game?.phase === 'board' && selected && (
        <ClueModal
          key={`${selected.c}-${selected.r}`}
          category={categories[selected.c]}
          clue={clue}
          isDouble={game.doubles.includes(`${selected.c}-${selected.r}`)}
          teams={game.teams}
          active={game.active}
          maxBoardValue={maxBoardValue}
          onScore={adjust}
          onClose={closeClue}
          onRemoteState={setRemoteClue}
        />
      )}

      {showPhones && (
        <PhonesPanel game="jeopardy" teams={teams} onClose={() => setShowPhones(false)} />
      )}
    </div>
  );
}
