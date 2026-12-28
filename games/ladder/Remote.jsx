// The host's phone for Word Ladder: starts each ladder (the players' phones can't, only this one and
// the TV), shows the shortest way on from here, gives whoever is up a hint, and lets in a word the list
// doesn't know. Opened from the "Host remote" QR code in the 📱 Phones panel (/?room=CODE&host=ladder).
import { useMemo, useRef } from 'react';
import useHostRemote from '../../shared/phones/useHostRemote.js';
import RemoteWaiting from '../../shared/components/RemoteWaiting.jsx';
import { Clock, Earned, Said, Stars, Trail, nth, points, resultNote, resultTitle, steps, tiedNote, whyNot } from './parts.jsx';
import './ladder.css';

export default function LadderRemote({ code }) {
  const { status, info, press, reclaim } = useHostRemote(code);
  // The TV's clock, corrected for this phone's (measured when each update arrives).
  const got = useRef({ now: 0, at: 0 });
  if (info?.now && info.now !== got.current.now) got.current = { now: info.now, at: Date.now() };
  const skew = got.current.at - got.current.now;
  const clock = useMemo(() => () => Date.now() - skew, [skew]);

  if (status !== 'connected' || !info) return <RemoteWaiting className="phone ld-phone ld-remote" code={code} status={status} reclaim={reclaim} />;
  if (info.kind !== 'ladder') {
    return (
      <div className="phone ld-phone ld-remote">
        <div className="phone-code">Host remote · game {code}</div>
        <p className="phone-msg">The TV isn't playing Word Ladder right now. Scan the host remote code from the game that's on.</p>
      </div>
    );
  }

  const v = info.view ?? {};
  const teams = info.teams ?? [];
  const name = (i) => teams[i]?.name;
  const wrap = (body) => (
    <div className="phone ld-phone ld-remote">
      <div className="remote-head">
        <span>🎤 Host remote</span>
        <button className="btn small" onClick={() => press('undo')}>
          ↩ Undo
        </button>
      </div>
      {info.phase !== 'setup' && (
        <div className="ld-remote-scores">
          {teams.map((t, i) => (
            <span key={i}>
              {t.name} <b>{points(t.score)}</b>
            </span>
          ))}
        </div>
      )}
      {body}
    </div>
  );
  const end = (
    <button className="btn small" onClick={() => window.confirm('End the game now and show the winner?') && press('end')}>
      🏁 End the game
    </button>
  );

  if (info.phase === 'setup') return wrap(<p className="phone-msg">Connected! Start the game on the TV.</p>);
  if (info.phase === 'intro') {
    return wrap(
      <button className="btn primary remote-big" onClick={() => press('go')}>
        ▶ Start the first ladder
      </button>
    );
  }

  if (['turns', 'race', 'solo'].includes(info.phase)) {
    const paused = v.pausedAt != null;
    return wrap(
      <>
        <div className="ld-phone-bar">
          <b>
            {v.from} → {v.to}
          </b>
          <Clock endsAt={v.endsAt} startsAt={v.startsAt} pausedAt={v.pausedAt} clock={clock} />
        </div>
        {(info.sides ?? []).map((s) => (
          <section key={s.team} className="ld-remote-side">
            <div>
              <b>{name(s.team)}</b> {info.phase === 'turns' ? 'is up' : `· ${steps(s.words.length - 1)}`}
            </div>
            <p className="ld-remote-way">{s.way ? s.way.join(' → ') : 'No way on from here'}</p>
            {s.last?.why && <p className="muted">✗ {whyNot(s.last)}</p>}
            {s.last?.why === 'unknown' && (
              <button className="btn good" onClick={() => press('accept', s.team)}>
                ✓ Let them have {s.last.word}
              </button>
            )}
          </section>
        ))}
        {info.phase === 'turns' && (
          <>
            {!v.turns.last?.why && <Said last={v.turns.last} name={name} />}
            <button className="btn ld-remote-hint" onClick={() => press('hint', v.turns.turn)} disabled={paused || v.turns.hint != null}>
              {v.turns.hint != null ? `💡 ${name(v.turns.turn)} can see it’s the ${nth(v.turns.hint)} letter` : `💡 Show ${name(v.turns.turn)} which letter to change (−${points(v.hintCost)})`}
            </button>
            <Trail words={v.turns.words} to={v.to} size="tiny" />
          </>
        )}
        <div className="remote-buttons">
          <button className="btn remote-big" onClick={() => press('pause')}>
            {paused ? '▶ Resume' : '⏸ Pause'}
          </button>
          {info.phase === 'turns' && (
            <button className="btn" onClick={() => press('pass')}>
              Skip {name(v.turns.turn)}
            </button>
          )}
          <button className="btn" onClick={() => press('stopRound')}>
            Skip this ladder ({info.phase === 'turns' ? 'the points so far stay' : 'nobody scores'})
          </button>
          {end}
        </div>
      </>
    );
  }

  if (info.phase === 'roundOver') {
    return wrap(
      <>
        <div className="ld-phone-result">{resultTitle(v.result, v.mode, name)}</div>
        {v.result.stars > 0 && <Stars n={v.result.stars} />}
        <p className="phone-msg">{resultNote(v.result, v.mode)}</p>
        <Earned r={v.result} name={name} />
        {v.tied && <p className="phone-msg ld-tied">{tiedNote(v.tied, name)}</p>}
        <button className="btn primary remote-big" onClick={() => press('go')}>
          {v.done ? 'See the winner' : v.tied ? 'One more ladder' : 'Next two words'}
        </button>
        {!v.done && end}
      </>
    );
  }
  return wrap(
    <>
      <p className="phone-msg">Game over! 🎉</p>
      <button className="btn" onClick={() => press('keepPlaying')}>
        Keep playing
      </button>
    </>
  );
}
