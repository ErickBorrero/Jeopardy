// The host's phone: moves the game along and picks what the TV shows. It never shows where anybody
// is hiding. Opened from the "Host remote" QR code in the 📱 Phones panel (/?room=CODE&host=wallflowers).
import { useMemo, useRef } from 'react';
import useHostRemote from '../../shared/phones/useHostRemote.js';
import RemoteWaiting from '../../shared/components/RemoteWaiting.jsx';
import FirstSeekers from '../../shared/hideseek/FirstSeekers.jsx';
import { VoteOnRemote } from '../../shared/hideseek/MapVote.jsx';
import { winLine } from '../../shared/format.js';
import { secs, useNow } from '../../shared/time.js';
import './wallflowers.css';

export default function WallflowersRemote({ code }) {
  const { status, info, press, reclaim } = useHostRemote(code);
  const got = useRef({ now: 0, at: 0 });
  if (info?.now && info.now !== got.current.now) got.current = { now: info.now, at: Date.now() };
  const skew = got.current.at - got.current.now;
  const clock = useMemo(() => () => Date.now() - skew, [skew]);
  const now = useNow(250, true, clock);

  if (status !== 'connected' || !info) return <RemoteWaiting className="phone wf-phone wf-remote" code={code} status={status} reclaim={reclaim} />;
  const v = info.view;
  const wrap = (body) => (
    <div className="phone wf-phone wf-remote">
      <div className="remote-head">
        <span>🎤 Host remote</span>
        {(v?.round > 0 || v?.phase === 'vote') && (
          <span>
            Round {v.round + (v.phase === 'vote' ? 1 : 0)} of {v.rounds}
          </span>
        )}
      </div>
      {body}
    </div>
  );
  if (info.kind !== 'wallflowers') return wrap(<p className="phone-msg">The TV isn't playing Wallflowers right now. Scan the host remote code from the game that's on.</p>);
  if (info.phase === 'setup') return wrap(<p className="phone-msg">Connected! Set up the game on the TV.</p>);
  const big = (text) => (
    <button className="btn primary remote-big" onClick={() => press('next')}>
      {text}
    </button>
  );
  const name = (i) => v.players[i]?.name;
  const firstSeekers = <FirstSeekers view={v} onPick={(i) => press('first', i)} />;
  if (v.phase === 'intro') {
    return wrap(
      <>
        <p className="phone-msg">The rules are on the TV. Everyone ready?</p>
        {firstSeekers}
        {big('Start round 1')}
      </>
    );
  }
  if (v.phase === 'vote') return wrap(<VoteOnRemote view={v} now={now} onNext={() => press('next')} />);
  if (v.phase === 'round' || v.phase === 'over') {
    const table = v.players.map((_, i) => i).sort((a, b) => v.scores[b] - v.scores[a]);
    const votes = Object.keys(v.votes).length;
    return wrap(
      <>
        <div className="wf-title">{v.phase === 'over' ? `${winLine(v.winners.map(name))} 🏆` : v.hidersWon ? 'The hiders win! 🌿' : 'Everyone was found! 💦'}</div>
        <ol className="wf-table">
          {table.map((i) => (
            <li key={i} style={{ '--me': v.players[i].color }}>
              <span>{name(i)}</span>
              <b>{v.scores[i]}</b>
            </li>
          ))}
        </ol>
        {v.phase === 'round' && (
          <>
            <p className="muted">
              {votes} {votes === 1 ? 'vote' : 'votes'} for best disguise so far
            </p>
            <button className="btn" onClick={() => press('cam', 1)}>
              Next hiding spot ▶
            </button>
          </>
        )}
        {v.phase === 'over' && firstSeekers}
        {big(v.phase === 'over' ? 'Play again' : v.round >= v.rounds ? 'Final results' : 'Next round')}
      </>
    );
  }
  const hide = v.phase === 'hide';
  const cam = (arg, text) => (
    <button key={text} className={`btn ${info.camera === arg ? 'primary' : ''}`} onClick={() => press('camera', arg)}>
      {text}
    </button>
  );
  return wrap(
    <>
      <div className="wf-title">{secs(Math.max(0, v.endsAt - now))}</div>
      <p className="phone-msg">{hide ? 'Hiders are painting' : `${v.roles.filter((r) => r === 'h').length} still hidden`}</p>
      <ul className="wf-side">
        {v.players.map((p, i) => (
          <li key={i} className={v.found[i] ? 'out' : ''} style={{ '--me': p.color }}>
            {v.first[i] === 's' ? '🔎' : v.found[i] ? '💦' : hide ? (v.ready[i] ? '✅' : '🎨') : '🌱'} {p.name}
            {!v.found[i] && v.hits?.[i] > 0 && <em>{` 💧${v.hits[i]}/${v.sprays}`}</em>}
          </li>
        ))}
      </ul>
      {!hide && (
        <>
          <b>On the TV</b>
          <div className="row">
            {cam('auto', '🎬 Auto')}
            {cam('cams', '📹 Security cameras')}
            {v.roles.map((r, i) => r === 's' && cam(i, `🔎 ${name(i)}`))}
          </div>
        </>
      )}
      <button className="btn" onClick={() => press('cam', 1)}>
        Next camera ▶
      </button>
      <button className="btn" onClick={() => press('more')}>
        ⏱ 30 more seconds
      </button>
      {hide && big('Start the hunt now')}
      <button className="btn small" onClick={() => window.confirm('End this round now?') && press('endRound')}>
        🏁 End the round
      </button>
    </>
  );
}
