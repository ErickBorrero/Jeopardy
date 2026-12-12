import { useEffect, useState } from 'react';
import { categories, config, hasFinal, pickDailyDoubles } from './content.js';
import { isMuted, isSpeaking, playSound, setMuted, setSpeaking } from './sounds.js';
import Splash from './components/Splash.jsx';
import Setup from './components/Setup.jsx';
import Board from './components/Board.jsx';
import Scoreboard from './components/Scoreboard.jsx';
import ClueModal from './components/ClueModal.jsx';
import FinalJeopardy from './components/FinalJeopardy.jsx';
import Results from './components/Results.jsx';
import PhonesPanel from './components/PhonesPanel.jsx';
import { buzzersWanted, startHost, syncGame, useBuzzHost } from './buzz/host.js';

const SAVE_KEY = 'jeopardy-save-v1';

function loadSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    return saved?.teams?.length ? saved : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [game, setGame] = useState(loadSaved);
  const [entered, setEntered] = useState(Boolean(game)); // splash is skipped when resuming a saved game
  const [selected, setSelected] = useState(null); // { c, r }
  const [muted, setMutedState] = useState(isMuted());
  const [speak, setSpeakState] = useState(isSpeaking());
  const [showPhones, setShowPhones] = useState(false);
  const buzzHost = useBuzzHost();

  // Phone buzzers stay on across refreshes once turned on.
  useEffect(() => {
    if (buzzersWanted()) startHost();
  }, []);

  // Keep phones up to date with the teams, scores and game phase.
  useEffect(() => {
    syncGame(game?.phase ?? null, game?.teams ?? []);
  }, [game?.phase, game?.teams]);

  useEffect(() => {
    if (game) localStorage.setItem(SAVE_KEY, JSON.stringify(game));
    else localStorage.removeItem(SAVE_KEY);
  }, [game]);

  const startGame = (names) =>
    setGame({
      phase: 'board',
      teams: names.map((name) => ({ name, score: 0 })),
      active: 0,
      used: {},
      doubles: pickDailyDoubles(),
    });

  const newGame = () => {
    if (!game || game.phase === 'over' || window.confirm('Abandon the current game and start over?')) {
      setSelected(null);
      setGame(null);
    }
  };

  const adjust = (i, delta) =>
    setGame((g) => ({ ...g, teams: g.teams.map((t, idx) => (idx === i ? { ...t, score: t.score + delta } : t)) }));

  const pickClue = (c, r) => {
    const isDouble = game.doubles.includes(`${c}-${r}`);
    playSound(isDouble ? 'dailyDouble' : 'select');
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

  const toggleMute = () => {
    setMuted(!muted);
    setMutedState(!muted);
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
            📱 Buzzers{buzzHost.status === 'off' ? '' : ` (${buzzHost.phones.length})`}
          </button>
          <button className="btn small" onClick={toggleMute} aria-pressed={muted}>
            {muted ? '🔇 Sound off' : '🔊 Sound on'}
          </button>
          <button className="btn small" onClick={toggleSpeak} aria-pressed={speak}>
            {speak ? '🗣 Reading clues' : '🤐 Not reading clues'}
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

      {!game && entered && <Setup onStart={startGame} onPhones={() => setShowPhones(true)} />}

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
        />
      )}

      {showPhones && <PhonesPanel teams={game?.teams ?? []} onClose={() => setShowPhones(false)} />}
    </div>
  );
}
