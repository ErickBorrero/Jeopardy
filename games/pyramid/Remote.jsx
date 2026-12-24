// The host's phone for Pyramid: starts the clock, shows the word, and marks it right, passed or not allowed.
// Opened from the "Host remote" QR code in the 📱 Phones panel (/?room=CODE&host=pyramid).
import { useMemo, useRef } from 'react';
import useHostRemote from '../../shared/phones/useHostRemote.js';
import RemoteWaiting from '../../shared/components/RemoteWaiting.jsx';
import { Clock, NEXT, Pips, dollars, teamColor } from './parts.jsx';
import './pyramid.css';

export default function PyramidRemote({ code }) {
  const { status, info, press, reclaim } = useHostRemote(code);
  const got = useRef({ now: 0, at: 0 });
  if (info?.now && info.now !== got.current.now) got.current = { now: info.now, at: Date.now() };
  const skew = got.current.at - got.current.now;
  const clock = useMemo(() => () => Date.now() - skew, [skew]);

  if (status !== 'connected' || !info) return <RemoteWaiting className="phone py-phone py-remote" code={code} status={status} reclaim={reclaim} />;
  if (info.kind !== 'pyramid') {
    return (
      <div className="phone py-phone py-remote">
        <div className="phone-code">Host remote · game {code}</div>
        <p className="phone-msg">The TV isn't playing Pyramid right now. Scan the host remote code from the game that's on.</p>
      </div>
    );
  }

  const v = info.view ?? {};
  const team = v.duos?.[v.team];
  const name = (p) => v.players?.[p]?.name ?? '';
  const wrap = (body, cls = '') => (
    <div className={`phone py-phone py-remote ${cls}`} style={{ '--py-team': teamColor(v.team ?? 0) }}>
      <div className="phone-head">
        <span>🎤 Host remote</span>
        <button className="btn small" onClick={() => press('undo')}>
          ↩ Undo
        </button>
      </div>
      {body}
    </div>
  );
  const endButton = (
    <button className="btn small" onClick={() => window.confirm('End the game now?') && press('end')}>
      🏁 End the game
    </button>
  );

  if (info.phase === 'setup') return wrap(<p className="phone-msg">Connected! Set up the teams on the TV. You'll run the clock from here.</p>);
  if (info.phase === 'intro') {
    return wrap(
      <>
        <p className="phone-msg">The rules are on the TV. Ready?</p>
        <button className="btn primary py-phone-big" onClick={() => press('begin')}>
          Show the pyramid ▶
        </button>
      </>
    );
  }
  if (info.phase === 'over') {
    return wrap(
      <>
        <div className="py-phone-title big">{v.winners?.map((i) => v.duos[i].name).join(' & ')} 🎉</div>
        <p className="phone-msg">Play again from the TV.</p>
      </>
    );
  }

  const roles = (
    <fieldset className="py-roles">
      <legend>Who gives the clues?</legend>
      <div>
        {team.members.map((p) => (
          <button key={p} type="button" className={`btn ${v.giver === p ? 'on' : ''}`} aria-pressed={v.giver === p} onClick={() => press('giver', p)}>
            🗣️ {name(p)}
          </button>
        ))}
      </div>
    </fieldset>
  );
  const noPhone = !info.phones?.[v.giver];

  if (info.phase === 'pick') {
    return wrap(
      <>
        <div className="py-phone-title">{team.name}</div>
        {roles}
        <div className="py-phone-pick">
          <b>They can pick on their phones, or tap it here</b>
          {v.tiles.map((tile, i) =>
            tile.by == null ? (
              <button key={i} className="btn py-phone-tile" onClick={() => press('choose', i)}>
                {tile.title}
              </button>
            ) : null
          )}
        </div>
        {endButton}
      </>,
      'top'
    );
  }

  const { run } = v;
  const circle = run.kind === 'circle';
  if (info.phase === 'ready') {
    return wrap(
      <>
        <p className="py-phone-cat">{circle ? "Winner's Circle" : run.title}</p>
        {run.hint && <p className="py-phone-hint">{run.hint}</p>}
        <div className="py-phone-title">{team.name}</div>
        {roles}
        {noPhone && <p className="notice">{name(v.giver)} has no phone. Hold this one up so they see the words, and nobody else does.</p>}
        <button className="btn primary py-phone-big" onClick={() => press('start')}>
          ▶ Start the clock ({run.time}s)
        </button>
      </>
    );
  }

  if (info.phase === 'play') {
    const at = info.current;
    return wrap(
      <>
        <div className="py-remote-top">
          <Clock run={run} clock={clock} className="small" />
          <button className="btn" onClick={() => press('pause')}>
            {run.paused ? '▶ Go on' : '⏸ Pause'}
          </button>
        </div>
        <p className="py-phone-hint">{circle ? 'They have to say:' : run.hint || run.title}</p>
        <div className={`py-word ${circle ? 'long' : ''}`} key={at}>
          {info.words[at]}
        </div>
        <Pips total={run.total} marks={run.marks} />
        <button className="btn good py-mark-right" disabled={run.paused} onClick={() => press('right', at)}>
          ✓ RIGHT
        </button>
        <div className="py-mark-row">
          <button className="btn py-mark" disabled={run.paused} onClick={() => press('pass', at)}>
            ⏭ Pass
          </button>
          <button className="btn bad py-mark" disabled={run.paused} onClick={() => press('foul', at)}>
            🐦 Bad clue
          </button>
        </div>
        <button className="btn small" onClick={() => press('stop')}>
          Stop this round
        </button>
      </>
    );
  }

  // The result: tap a word to correct it.
  return wrap(
    <>
      <p className="py-phone-cat">{circle ? "Winner's Circle" : run.title}</p>
      <div className="py-phone-count">{circle ? dollars(v.circle?.prize ?? 0) : `${run.right} of ${run.total}`}</div>
      <ul className="py-phone-words">
        {info.words.map((w, i) => (
          <li key={i}>
            <button className={run.marks[i] ?? 'missed'} aria-pressed={run.marks[i] === 'right'} onClick={() => press('fix', i)}>
              {run.marks[i] === 'right' ? '✓' : '✗'} {w}
            </button>
          </li>
        ))}
      </ul>
      <p className="muted">Marked one wrong? Tap it to change it.</p>
      <button className="btn primary py-phone-big" onClick={() => press('next')}>
        {NEXT[info.next]} ▶
      </button>
    </>
  );
}
