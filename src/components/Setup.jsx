import { useEffect, useState } from 'react';
import { config, categories, source, boards, currentBoard, loadBoard } from '../content.js';
import { playIntro } from '../sounds.js';

export default function Setup({ onStart }) {
  const max = config.maxTeams ?? 6;
  const [names, setNames] = useState(() =>
    (config.defaultTeams?.length ? config.defaultTeams : ['Team 1', 'Team 2']).slice(0, max)
  );

  const [board, setBoard] = useState(currentBoard);
  const [loading, setLoading] = useState(false);

  const pickBoard = async (name) => {
    setBoard(name);
    setLoading(true);
    await loadBoard(name);
    setLoading(false);
  };
  const boardInfo = boards.find((b) => b.name === board);

  const setName = (i, value) => setNames(names.map((n, idx) => (idx === i ? value : n)));
  const addTeam = () => setNames([...names, `Team ${names.length + 1}`]);
  const removeTeam = (i) => setNames(names.filter((_, idx) => idx !== i));

  // Intro music plays while teams are being set up.
  useEffect(() => playIntro(), []);

  const start = (e) => {
    e.preventDefault();
    onStart(names.map((n, i) => n.trim() || `Team ${i + 1}`));
  };

  return (
    <form className="setup" onSubmit={start}>
      <h1 className="logo">{config.title}</h1>
      {boards.length > 1 && (
        <label className="board-picker">
          <span>Choose a game</span>
          <select value={board ?? ''} disabled={loading} onChange={(e) => pickBoard(e.target.value)}>
            {boards.map((b) => (
              <option key={b.name} value={b.name}>
                {b.name}
              </option>
            ))}
          </select>
          {boardInfo?.description && <span className="muted">{boardInfo.description}</span>}
        </label>
      )}
      <p className="muted">
        {loading ? (
          'Loading game…'
        ) : (
          <>
            {categories.length} categories loaded from{' '}
            {source.kind === 'sheet' ? 'the Google Sheet' : <code>game/categories</code>}
          </>
        )}
      </p>
      {source.error && (
        <p className="notice">
          Couldn't load the Google Sheet ({source.error}). Using the built-in questions instead.
        </p>
      )}
      <h2>Who is playing?</h2>
      {names.map((n, i) => (
        <div className="team-row" key={i}>
          <input
            value={n}
            maxLength={24}
            aria-label={`Team ${i + 1} name`}
            onChange={(e) => setName(i, e.target.value)}
          />
          {names.length > 1 && (
            <button type="button" className="btn small" onClick={() => removeTeam(i)} aria-label="Remove team">
              ✕
            </button>
          )}
        </div>
      ))}
      <div className="row">
        {names.length < max && (
          <button type="button" className="btn" onClick={addTeam}>
            + Add team
          </button>
        )}
        <button type="submit" className="btn primary" disabled={loading}>
          Start game
        </button>
      </div>
    </form>
  );
}
