// The host's phone: the whole labyrinth from above with everyone in it. Tap a player to put their
// view on the TV, and set off events. Opened from the "Host remote" QR code in the 📱 Phones panel
// (/?room=CODE&host=labyrinth).
import { useCallback, useMemo, useRef } from 'react';
import useHostRemote from '../../shared/phones/useHostRemote.js';
import RemoteWaiting from '../../shared/components/RemoteWaiting.jsx';
import { EVENTS, MODES, MapView, medal } from './parts.jsx';
import { secs, useNow } from '../../shared/time.js';
import './labyrinth.css';

export default function LabyrinthRemote({ code }) {
  const spots = useRef([]);
  const hear = useCallback((msg) => {
    spots.current = (msg?.p ?? []).map(([x, y, d]) => ({ x, y, d }));
  }, []);
  const { status, info, press, reclaim } = useHostRemote(code, hear);
  const got = useRef({ now: 0, at: 0 });
  if (info?.now && info.now !== got.current.now) got.current = { now: info.now, at: Date.now() };
  const skew = got.current.at - got.current.now;
  const clock = useMemo(() => () => Date.now() - skew, [skew]);
  const now = useNow(250, true, clock);
  const getLive = useCallback(() => spots.current, []);

  if (status !== 'connected' || !info) return <RemoteWaiting className="phone lab-phone lab-remote" code={code} status={status} reclaim={reclaim} />;
  const wrap = (body) => (
    <div className="phone lab-phone lab-remote">
      <div className="remote-head">
        <span>🎤 Host remote</span>
        {info.view?.round && (
          <span>
            Round {info.view.round} of {info.view.rounds}
          </span>
        )}
      </div>
      {body}
    </div>
  );
  if (info.kind !== 'labyrinth') return wrap(<p className="phone-msg">The TV isn't playing Labyrinth right now. Scan the host remote code from the game that's on.</p>);
  if (info.phase === 'setup') return wrap(<p className="phone-msg">Connected! Set up the game on the TV. The map will show up here.</p>);
  const v = info.view;
  const name = (i) => v.players[i]?.name;

  if (v.phase === 'intro') {
    return wrap(
      <>
        <p className="phone-msg">The rules are on the TV. Everyone ready?</p>
        <button className="btn primary remote-big" onClick={() => press('next')}>
          Start round 1
        </button>
      </>
    );
  }
  if (v.phase === 'round' || v.phase === 'over') {
    const table = v.players.map((p, i) => ({ i, s: v.scores[i] })).sort((a, b) => b.s - a.s);
    return wrap(
      <>
        <div className="lab-phone-title">{v.phase === 'over' ? `${v.winners.map(name).join(' & ')} wins! 🏆` : `Round ${v.round} is over`}</div>
        <ol className="lab-table">
          {table.map(({ i, s }, k) => (
            <li key={i} style={{ '--me': v.players[i].color }}>
              <span>
                <i className="lab-dot" /> {medal(k)} {name(i)}
              </span>
              <b>{s}</b>
            </li>
          ))}
        </ol>
        <button className="btn primary remote-big" onClick={() => press('next')}>
          {v.phase === 'over' ? 'Play again' : v.round >= v.rounds ? 'Final results' : 'Next round'}
        </button>
      </>
    );
  }

  const running = v.phase === 'race' && !v.event && now >= (info.eventReadyAt ?? 0);
  const shown = info.camera === 'all' ? null : info.shown;
  return wrap(
    <>
      <div className="lab-remote-bar">
        <span>{MODES[v.mode]}</span>
        <b>{v.phase === 'ready' ? `Starts in ${Math.max(0, Math.ceil((v.startAt - now) / 1000))}` : `⏱ ${secs(Math.max(0, v.endsAt - now))}`}</b>
      </div>
      <MapView maze={v.maze} style={v.style} mode={v.mode} players={v.players} getLive={getLive} picked={shown} onPick={(i) => press('camera', i)} />
      <div className="lab-onair">
        📺 {info.camera === 'all' ? 'Everyone' : name(info.shown)}
        {info.camera === 'auto' && <span className="muted"> (auto)</span>}
      </div>
      <div className="lab-cams">
        <button className={`btn small ${info.camera === 'auto' ? 'primary' : ''}`} onClick={() => press('camera', 'auto')}>
          🎬 Auto
        </button>
        {v.players.length > 1 && (
          <button className={`btn small ${info.camera === 'all' ? 'primary' : ''}`} onClick={() => press('camera', 'all')}>
            🔲 Everyone
          </button>
        )}
        {v.players.map((p, i) => (
          <button key={i} className={`btn small lab-cam ${shown === i ? 'on' : ''}`} style={{ '--me': p.color }} onClick={() => press('camera', i)}>
            <i className="lab-dot" /> {p.name}
            {v.finish.includes(i) && ' 🏁'}
          </button>
        ))}
      </div>
      <div className="lab-events">
        {Object.entries(EVENTS).map(([k, e]) => (
          <button key={k} className="btn" disabled={!running} onClick={() => press('event', k)}>
            <span>{e.icon}</span>
            {e.name}
          </button>
        ))}
        <button className="btn" disabled={v.phase !== 'race' || shown == null || v.finish.includes(shown) || v.players[shown]?.bot} onClick={() => press('hint', shown)}>
          <span>🧭</span>
          Help {shown == null ? 'a player' : name(shown)}
        </button>
      </div>
      <button className="btn small" onClick={() => window.confirm('End this round now?') && press('endRound')}>
        🏁 End the round
      </button>
    </>
  );
}
