import { useEffect, useReducer, useState } from 'react';
import LangToggle from '../../shared/components/LangToggle.jsx';
import SetSwitch from '../../shared/components/SetSwitch.jsx';
import { boardsFor, categories, config, currentBoard, currentSet, isMix, loadBoard, loadSet, newMix, poolSize, source } from './content.js';
import { playIntro } from './sounds.js';
import { removePhone, startHost, useBuzzHost } from '../../shared/phones/host.js';
import TeamPicker, { ModeSwitch, RemovedPhones, membersOf, phoneNames } from '../../shared/components/TeamPicker.jsx';

const norm = (s) => s.trim().toLowerCase();

export default function Setup({ onStart, onPhones }) {
  const max = config.maxTeams ?? 12;
  // Everyone for themselves (each player or phone is a team), or real teams with phones on them.
  const [teamMode, setTeamMode] = useState(false);
  const [teamNames, setTeamNames] = useState(['Team 1', 'Team 2']);
  const [assign, setAssign] = useState({});
  const [names, setNames] = useState(() =>
    (config.defaultTeams?.length ? config.defaultTeams : ['Team 1', 'Team 2']).slice(0, max)
  );

  // What's on the board is in content.js. This screen only has to look again when it changes.
  const [, look] = useReducer((n) => n + 1, 0);
  const [loading, setLoading] = useState(false);
  const load = async (what) => {
    setLoading(true);
    await what;
    setLoading(false);
  };
  const kids = currentSet === 'kids';
  const boards = boardsFor(currentSet);
  const boardInfo = boards.find((b) => b.name === currentBoard);

  // Everyone who joins from a phone (with their name) becomes their own team.
  const host = useBuzzHost();
  const [touched, setTouched] = useState(false); // has the host edited the typed-in teams?
  const typed = new Set(names.map(norm).filter(Boolean));
  const phoneTeams = [];
  for (const p of host.status === 'ready' ? host.phones : []) {
    const n = (p.name || '').trim();
    const key = norm(n);
    if (!n || typed.has(key) || host.removed.includes(key) || phoneTeams.some((t) => norm(t) === key)) continue;
    phoneTeams.push(n);
  }
  const shownPhones = phoneTeams.slice(0, Math.max(0, max - names.length));
  const leftOut = phoneTeams.length - shownPhones.length; // phones past the team limit
  const total = shownPhones.length + names.length;

  // When the first phone player joins, drop the untouched placeholder teams ("Team 1"...).
  useEffect(() => {
    if (phoneTeams.length && !touched) {
      setNames([]);
      setTouched(true);
    }
  }, [phoneTeams.length, touched]);

  const setName = (i, value) => {
    setTouched(true);
    setNames(names.map((n, idx) => (idx === i ? value : n)));
  };
  const addTeam = () => {
    setTouched(true);
    setNames([...names, `Team ${total + 1}`]);
  };
  const removeTeam = (i) => {
    setTouched(true);
    setNames(names.filter((_, idx) => idx !== i));
  };

  // Intro music plays while teams are being set up.
  useEffect(() => playIntro(), []);

  const start = (e) => {
    e.preventDefault();
    if (teamMode) {
      const phones = phoneNames(host);
      const tnames = teamNames.map((n, i) => n.trim() || `Team ${i + 1}`);
      if (tnames.length) onStart(tnames, membersOf(assign, phones, tnames.length));
      return;
    }
    const teams = [...shownPhones, ...names.map((n, i) => n.trim() || `Team ${shownPhones.length + i + 1}`)];
    if (teams.length) onStart(teams);
  };

  return (
    <form className="setup" onSubmit={start}>
      <h1 className="logo">{config.title}</h1>
      <SetSwitch set={currentSet} onChange={(set) => load(loadSet(set))} about="Easier questions, and more time to answer." disabled={loading} />
      {boards.length > (kids ? 0 : 1) && (
        <label className="board-picker">
          <span>Choose a game</span>
          <select value={currentBoard ?? ''} disabled={loading} onChange={(e) => load(loadBoard(e.target.value))}>
            {kids && <option value="">A new mix every game</option>}
            {boards.map((b) => (
              <option key={b.name} value={b.name}>
                {b.name}
              </option>
            ))}
          </select>
          {boardInfo?.description && <span className="muted">{boardInfo.description}</span>}
        </label>
      )}
      {loading ? (
        <p className="muted">Loading game…</p>
      ) : isMix() ? (
        <div className="mix">
          <ul>
            {categories.map((c) => (
              <li key={c.id}>{c.name}</li>
            ))}
          </ul>
          <div className="row">
            <button
              type="button"
              className="btn small"
              onClick={() => {
                newMix();
                look();
              }}
            >
              🔀 Different categories
            </button>
            <span className="muted">
              {categories.length} of {poolSize()} categories. Every game gets new ones.
            </span>
          </div>
        </div>
      ) : (
        <p className="muted">
          {categories.length} categories loaded from{' '}
          {source.kind === 'sheet' ? 'the Google Sheet' : <code>games/jeopardy/categories</code>}
        </p>
      )}
      {source.error && (
        <p className="notice">
          Couldn't load the Google Sheet ({source.error}). Using the built-in questions instead.
        </p>
      )}
      <h2>Who is playing?</h2>
      <ModeSwitch teams={teamMode} onChange={setTeamMode} />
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
          📱 Players join by scanning the QR code
          {host.code && host.status === 'ready' && <> (game code {host.code})</>}.{' '}
          <button type="button" className="link-btn" onClick={onPhones}>
            Show QR code
          </button>
        </p>
      )}
      <RemovedPhones />
      {teamMode ? (
        <>
          <TeamPicker
            teamNames={teamNames}
            onTeamNames={setTeamNames}
            phones={phoneNames(host)}
            assign={assign}
            onAssign={setAssign}
            onRemovePhone={removePhone}
            max={max}
          />
          <p className="muted">Anyone on a team's phones can buzz in, wager and answer for the team.</p>
          <div className="row">
            <button type="submit" className="btn primary" disabled={loading || !teamNames.length}>
              Start game
            </button>
          </div>
        </>
      ) : (
        <>
      {shownPhones.map((n) => (
        <div className="team-row phone-row" key={`phone-${n}`}>
          <span className="phone-player">📱 {n}</span>
          <LangToggle name={n} />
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
            aria-label={`Team ${i + 1} name`}
            onChange={(e) => setName(i, e.target.value)}
          />
          {total > 1 && (
            <button type="button" className="btn small" onClick={() => removeTeam(i)} aria-label="Remove team">
              ✕
            </button>
          )}
        </div>
      ))}
      <div className="row">
        {total < max && (
          <button type="button" className="btn" onClick={addTeam}>
            + Add team
          </button>
        )}
        <button type="submit" className="btn primary" disabled={loading || total === 0}>
          Start game
        </button>
      </div>
      {leftOut > 0 && (
        <p className="notice">
          {leftOut} more {leftOut === 1 ? 'phone has' : 'phones have'} joined, but the game holds {max} players. Switch to 👥 Teams to
          fit everyone in (or raise <code>maxTeams</code> in games/jeopardy/config.json).
        </p>
      )}
        </>
      )}
    </form>
  );
}
