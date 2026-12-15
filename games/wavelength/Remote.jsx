// The host's phone for Wavelength: shows the target (so it works when the hinter has no phone),
// moves the dial for players without phones, and runs the game from the couch.
// Opened from the "Host remote" QR code in the 📱 Phones panel (/?room=CODE&host=wavelength).
import { useMemo, useRef } from 'react';
import useHostRemote from '../../shared/phones/useHostRemote.js';
import RemoteWaiting from '../../shared/components/RemoteWaiting.jsx';
import Dial, { Ends } from './Dial.jsx';
import { useNow } from '../../shared/time.js';
import './wavelength.css';

export default function WavelengthRemote({ code }) {
  const { status, info, press, reclaim } = useHostRemote(code);
  const got = useRef({ now: 0, at: 0 });
  if (info?.now && info.now !== got.current.now) got.current = { now: info.now, at: Date.now() };
  const skew = got.current.at - got.current.now;
  const clock = useMemo(() => () => Date.now() - skew, [skew]);

  if (status !== 'connected' || !info) return <RemoteWaiting className="phone wl-phone wl-remote" code={code} status={status} reclaim={reclaim} />;
  if (info.kind !== 'wavelength') {
    return (
      <div className="phone wl-phone wl-remote">
        <div className="phone-code">Host remote · game {code}</div>
        <p className="phone-msg">The TV isn't playing Wavelength right now. Scan the host remote code from the game that's on.</p>
      </div>
    );
  }

  const v = info.view ?? {};
  const r = v.round;
  const players = info.players ?? [];
  const name = (i) => players[i]?.name;
  const wrap = (body) => (
    <div className="phone wl-phone wl-remote">
      <div className="remote-head">
        <span>🎤 Host remote</span>
        <button className="btn small" onClick={() => press('undo')}>
          ↩ Undo
        </button>
      </div>
      {info.phase !== 'setup' && (
        <div className="wl-phone-card">
          {v.card > 0 ? `Card ${v.card} of ${v.total} · ` : ''}Family score <b>{v.score ?? 0}</b>
        </div>
      )}
      {body}
    </div>
  );

  if (info.phase === 'setup') return wrap(<p className="phone-msg">Connected! Start the game on the TV. The target will show up here.</p>);

  if (info.phase === 'intro') {
    return wrap(
      <>
        <p className="phone-msg">Who gives the first clue?</p>
        <div className="remote-buttons">
          {players.map((p, i) => (
            <button key={i} className={`btn ${v.hinter === i ? 'primary' : ''}`} onClick={() => press('firstHinter', i)}>
              {p.name}
            </button>
          ))}
        </div>
        <button className="btn primary remote-big" onClick={() => press('deal')}>
          Deal the first card
        </button>
      </>
    );
  }

  if (info.phase === 'over') {
    return wrap(
      <>
        <div className="wl-phone-title">Game over!</div>
        <div className="wl-final small">{v.score}</div>
        <p className="phone-msg">{info.rating}</p>
      </>
    );
  }

  if (!r) return wrap(<p className="phone-msg">Look at the TV.</p>);

  const markers = Object.entries(r.markers ?? {}).map(([i, value]) => ({ value, name: name(Number(i)), ready: Boolean(r.ready?.[i]) }));
  const hostDial = !markers.length && ['think', 'guess'].includes(info.phase);
  const hinterPhone = players[v.hinter]?.phone;

  return wrap(
    <>
      <div className="remote-status">
        🎙️ {name(v.hinter)} is the hinter{hinterPhone ? '' : ' (no phone: show them this screen)'}
      </div>
      {info.phase === 'reveal' && (
        <div className={`wl-phone-points p${r.points}`}>
          +{r.points}
          {r.bonusCard && ' 🎁 Bonus card!'}
        </div>
      )}
      <Dial
        target={info.target}
        band={v.band}
        points={v.points}
        open
        needle={r.dial}
        locked={r.locked}
        markers={info.phase === 'guess' || info.phase === 'think' ? markers : []}
        onPick={hostDial ? (x) => press('setDial', x) : undefined}
      />
      <Ends spectrum={r.spectrum} className="small" />
      {info.phase === 'guess' && <RemoteClock endsAt={r.endsAt} clock={clock} />}

      {hostDial && (
        <div className="row">
          <button className="btn" onClick={() => press('nudge', -5)}>
            ◀◀
          </button>
          <button className="btn" onClick={() => press('nudge', -1)}>
            ◀
          </button>
          <span className="wl-dial-num">{Math.round(info.manual)}</span>
          <button className="btn" onClick={() => press('nudge', 1)}>
            ▶
          </button>
          <button className="btn" onClick={() => press('nudge', 5)}>
            ▶▶
          </button>
        </div>
      )}

      <div className="remote-buttons">
        {info.phase === 'think' && (
          <button className="btn primary remote-big" onClick={() => press('clue')}>
            {name(v.hinter)} gave the clue ▶
          </button>
        )}
        {info.phase === 'guess' && (
          <>
            <button className="btn primary remote-big" onClick={() => press('lock')}>
              🔒 Lock it in
            </button>
            {markers.length > 0 && (
              <button className="btn small" onClick={() => press('clearMarkers')}>
                Clear the markers (host moves the dial)
              </button>
            )}
          </>
        )}
        {info.phase === 'locked' && (
          <>
            <button className="btn primary remote-big" onClick={() => press('reveal')}>
              🎉 Reveal!
            </button>
            <button className="btn small" onClick={() => press('unlock')}>
              Unlock
            </button>
          </>
        )}
        {info.phase === 'reveal' && (
          <button className="btn primary remote-big" onClick={() => press('next')}>
            {v.card < v.total ? `Next card (${name((v.hinter + 1) % players.length)})` : 'See the family score'}
          </button>
        )}
        {['think', 'guess'].includes(info.phase) && (
          <div className="row">
            <button className="btn small" onClick={() => press('skipCard')}>
              🔄 New card
            </button>
            <button className="btn small" onClick={() => press('skipHinter')}>
              ⏭ Next hinter
            </button>
          </div>
        )}
        <button className="btn small" onClick={() => window.confirm('End the game now and see the family score?') && press('end')}>
          🏁 End the game
        </button>
      </div>
    </>
  );
}

function RemoteClock({ endsAt, clock }) {
  const now = useNow(250, endsAt != null, clock);
  if (endsAt == null) return null;
  const s = Math.max(0, Math.ceil((endsAt - now) / 1000));
  return <div className={`wl-phone-clock ${s <= 10 ? 'low' : ''}`}>⏱ {s}</div>;
}
