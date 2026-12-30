// The host's phone: moves the game along. It never shows where anybody is hiding. Opened from the "Host remote" QR code in the
// 📱 Phones panel (/?room=CODE&host=night).
import { useMemo, useRef } from 'react';
import * as G from './game.js';
import { ways } from './board.js';
import useHostRemote from '../../shared/phones/useHostRemote.js';
import RemoteWaiting from '../../shared/components/RemoteWaiting.jsx';
import FirstSeekers from '../../shared/hideseek/FirstSeekers.jsx';
import { secs, useNow } from '../../shared/time.js';
import './night.css';

export default function NightRemote({ code }) {
  const { status, info, press, reclaim } = useHostRemote(code);
  const got = useRef({ now: 0, at: 0 });
  if (info?.now && info.now !== got.current.now) got.current = { now: info.now, at: Date.now() };
  const skew = got.current.at - got.current.now;
  const clock = useMemo(() => () => Date.now() - skew, [skew]);
  const now = useNow(250, true, clock);

  if (status !== 'connected' || !info) return <RemoteWaiting className="phone nt-phone nt-remote" code={code} status={status} reclaim={reclaim} />;
  const v = info.view;
  const wrap = (body) => (
    <div className="phone nt-phone nt-remote">
      <div className="remote-head">
        <span>🎤 Host remote</span>
        {v?.turn > 0 && <span>Round {v.turn}</span>}
      </div>
      {body}
    </div>
  );
  if (info.kind !== 'night') return wrap(<p className="phone-msg">The TV isn't playing Children of the Night right now. Scan the host remote code from the game that's on.</p>);
  if (info.phase === 'setup') return wrap(<p className="phone-msg">Connected! Set up the game on the TV.</p>);
  const big = (text) => (
    <button className="btn primary remote-big" onClick={() => press('next')}>
      {text}
    </button>
  );
  const first = <FirstSeekers view={v} onPick={(i) => press('first', i)} />;
  if (v.phase === 'intro' || v.phase === 'over') {
    return wrap(
      <>
        {v.phase === 'over' ? <div className="nt-title">{v.winner === 'children' ? 'The children win! 🌙' : 'The Seeker wins! 🏮'}</div> : <p className="phone-msg">The rules are on the TV. Everyone ready?</p>}
        {first}
        {big(v.phase === 'over' ? 'Play again' : 'Into the forest')}
      </>
    );
  }
  const open = G.choices(v);
  return wrap(
    <>
      <div className="nt-title">{secs(Math.max(0, v.endsAt - now))}</div>
      <p className="phone-msg">{v.news?.text}</p>
      <ul className="nt-side">
        {v.players.map((p, i) => (
          <li key={i} className={v.frozen[i] ? 'out' : ''} style={{ '--me': p.color }}>
            {i === v.seeker ? '🏮' : v.frozen[i] ? '❄️' : G.CREATURES[v.is[i]].icon} {p.name}
            {v.done[i] && !v.frozen[i] && ' ✓'}
          </li>
        ))}
      </ul>
      {open && (
        <div className="nt-ways">
          {ways(v.at, open).map((w) => (
            <button key={w.id} type="button" className={v.pick === w.id ? 'on' : ''} onClick={() => press('way', w.id)} aria-label={`Way ${w.n}`}>
              {w.n}
            </button>
          ))}
        </div>
      )}
      <button className="btn" onClick={() => press('more')}>
        ⏱ 30 more seconds
      </button>
      <div className="row">
        <button className="btn" onClick={() => press('bright', -1)}>
          🌑 TV darker
        </button>
        <button className="btn" onClick={() => press('bright', 1)}>
          🌕 TV brighter
        </button>
      </div>
      {v.phase === 'seek' ? !v.roll && big('Roll for the Seeker') : big('Lantern’s turn now')}
    </>
  );
}
