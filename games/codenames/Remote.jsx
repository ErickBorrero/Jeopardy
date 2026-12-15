// The host's phone for Codenames: shows the whole key (so it works when a spymaster has no phone),
// enters the clue, turns cards over for players without phones, and runs the game from the couch.
// Opened from the "Host remote" QR code in the 📱 Phones panel (/?room=CODE&host=codenames).
import { useEffect, useMemo, useRef, useState } from 'react';
import useHostRemote from '../../shared/phones/useHostRemote.js';
import RemoteWaiting from '../../shared/components/RemoteWaiting.jsx';
import Grid from './Grid.jsx';
import { CLUE_TEXT, ClueForm, TEAM_CLASS, clueText, teamName } from './parts.jsx';
import { useNow } from '../../shared/time.js';
import './codenames.css';

export default function CodenamesRemote({ code }) {
  const { status, info, press, reclaim } = useHostRemote(code);
  const [sel, setSel] = useState(null);
  const got = useRef({ now: 0, at: 0 });
  if (info?.now && info.now !== got.current.now) got.current = { now: info.now, at: Date.now() };
  const skew = got.current.at - got.current.now;
  const clock = useMemo(() => () => Date.now() - skew, [skew]);
  const v = info?.view ?? {};
  const revealedCount = Object.keys(v.revealed ?? {}).length;
  useEffect(() => setSel(null), [v.phase, v.turnNo, revealedCount]);

  if (status !== 'connected' || !info) return <RemoteWaiting className="phone cn-phone cn-remote" code={code} status={status} reclaim={reclaim} />;
  if (info.kind !== 'codenames') {
    return (
      <div className="phone cn-phone cn-remote">
        <div className="phone-code">Host remote · game {code}</div>
        <p className="phone-msg">The TV isn't playing Codenames right now. Scan the host remote code from the game that's on.</p>
      </div>
    );
  }

  const coop = v.mode === 'coop';
  const players = v.players ?? [];
  const spyName = players[v.spymaster]?.name ?? '';
  const left = v.left ?? {};
  const wrap = (body) => (
    <div className="phone cn-phone cn-remote">
      <div className="remote-head">
        <span>🎤 Host remote</span>
        <button className="btn small" onClick={() => press('undo')}>
          ↩ Undo
        </button>
      </div>
      {v.left && (
        <div className="cn-phone-score">
          {coop ? (
            <>
              <span className="family">🕵️ {left.f} left</span>
              <span>
                Turn {v.turnNo}
                {v.turns ? ` of ${v.turns}` : ''}
              </span>
            </>
          ) : (
            <>
              <span className={`red ${v.turn === 0 ? 'now' : ''}`}>Red {left.r}</span>
              <span className={`blue ${v.turn === 1 ? 'now' : ''}`}>Blue {left.b}</span>
            </>
          )}
        </div>
      )}
      {body}
    </div>
  );

  if (info.phase === 'setup') return wrap(<p className="phone-msg">Connected! Set up the game on the TV. The key will show up here.</p>);

  if (info.phase === 'intro') {
    return wrap(
      <>
        <p className="phone-msg">The rules are on the TV. Ready?</p>
        {!coop && (
          <div className="remote-buttons">
            <span className="muted">Who goes first?</span>
            <div className="row">
              {[
                [null, '🎲 Random'],
                [0, 'Red'],
                [1, 'Blue'],
              ].map(([val, label]) => (
                <button key={label} className={`btn small ${(v.first ?? null) === val ? 'primary' : ''}`} onClick={() => press('firstTeam', val)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
        <button className="btn primary remote-big" onClick={() => press('deal')}>
          Deal the board
        </button>
      </>
    );
  }

  if (info.phase === 'over') {
    const title = coop ? (v.winner === 'family' ? 'The family wins! 🎉' : 'The board wins…') : v.winner == null ? 'Game over' : `${teamName(v.winner)} wins! 🎉`;
    return wrap(
      <>
        <div className={`cn-phone-title big ${coop ? 'family' : TEAM_CLASS[v.winner] ?? ''}`}>{title}</div>
        <Grid board={v.board} shown={v.shown} revealedBy={v.revealed} over className="handheld" />
        <p className="phone-msg">Play again from the TV.</p>
      </>
    );
  }

  const points = Object.entries(v.points ?? {}).map(([p, index]) => ({ index, name: players[p]?.name ?? '' }));
  const spyPhone = info.phones?.[v.spymaster];
  const problem = (w) => {
    const n = String(w).trim().toLowerCase();
    return (v.board ?? []).some((c, i) => !v.revealed?.[i] && c.word.toLowerCase() === n) ? CLUE_TEXT.en.onBoard : null;
  };

  return wrap(
    <>
      {v.phase === 'clue' ? (
        <div className="remote-status">
          🕵️ {spyName}
          {coop ? '' : ` (${teamName(v.turn)})`} is thinking{spyPhone ? '' : ': no phone, show them this screen'}
          <RemoteClock endsAt={v.endsAt} clock={clock} timeUp={v.timeUp} />
        </div>
      ) : (
        <div className={`cn-phone-clue ${coop ? 'family' : TEAM_CLASS[v.turn]}`}>
          <span className="cn-clue">{clueText(v.clue)}</span>
          <small>{v.guessesLeft == null ? 'No limit' : `${v.guessesLeft} left`}</small>
          <RemoteClock endsAt={v.endsAt} clock={clock} />
        </div>
      )}
      <Grid
        board={v.board}
        shown={v.shown}
        secret={info.key}
        revealedBy={v.revealed}
        points={points}
        selected={sel}
        onTap={v.phase === 'guess' ? (i) => setSel(sel === i ? null : i) : undefined}
        className="handheld"
      />
      <div className="remote-buttons">
        {v.phase === 'clue' && <ClueForm compact problem={problem} onSend={(c) => press('clue', c)} />}
        {v.phase === 'guess' && sel != null && (
          <button className="btn primary remote-big" onClick={() => press('pick', sel)}>
            Turn over {v.board[sel].word.toUpperCase()}
          </button>
        )}
        {v.phase === 'guess' && sel == null && <span className="muted">Tap a card for players without a phone.</span>}
        {v.phase === 'guess' && (
          <button className="btn" onClick={() => press('endTurn')}>
            ✋ End the turn
          </button>
        )}
        {v.phase === 'clue' && (
          <button className="btn small" onClick={() => window.confirm('Skip this turn without a clue?') && press('endTurn', 'force')}>
            ⏭ Skip this turn
          </button>
        )}
        <button className="btn small" onClick={() => window.confirm('End the game now?') && press('end')}>
          🏁 End the game
        </button>
      </div>
    </>
  );
}

function RemoteClock({ endsAt, clock, timeUp = false }) {
  const now = useNow(250, endsAt != null, clock);
  if (timeUp) return <span className="cn-phone-clock low"> ⏱ Time's up!</span>;
  if (endsAt == null) return null;
  const s = Math.max(0, Math.ceil((endsAt - now) / 1000));
  return <span className={`cn-phone-clock ${s <= 10 ? 'low' : ''}`}> ⏱ {s}</span>;
}
