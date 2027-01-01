// The host's phone for Battleship: start games, and fire for someone who's taking too long. It never
// shows where a ship is, so the host can play too. Opened from the "Host remote" QR code in the
// 📱 Phones panel (/?room=CODE&host=battleship).
import useHostRemote from '../../shared/phones/useHostRemote.js';
import RemoteWaiting from '../../shared/components/RemoteWaiting.jsx';
import { mustScorch } from './game.js';
import { FleetIcons, atStake, nameList, outcome, waitingLine } from './parts.jsx';
import './battleship.css';

export default function BattleshipRemote({ code }) {
  const { status, info, press, reclaim } = useHostRemote(code);
  if (status !== 'connected' || !info) return <RemoteWaiting className="phone bs-phone bs-remote" code={code} status={status} reclaim={reclaim} />;
  const x = info.view;
  const wrap = (body) => (
    <div className="phone bs-phone bs-remote">
      <div className="remote-head">
        <span>🎤 Host remote</span>
        {x?.round > 0 && <span>Round {x.round}</span>}
      </div>
      {body}
    </div>
  );
  if (info.kind !== 'battleship') return wrap(<p className="phone-msg">The TV isn't playing Battleship right now. Scan the host remote code from the game that's on.</p>);
  if (!x) return wrap(<p className="phone-msg">Connected! Set up the battle on the TV.</p>);
  const fleets = (
    <ul className="bs-remote-list">
      {x.sides.map((s, i) => (
        <li key={i} style={{ '--me': s.color }} className={s.out != null ? 'out' : ''}>
          <span>
            <i className="bs-dot" /> {s.name}
            {x.phase === 'place' && (s.ready ? ' ✅' : ' 🫣')}
            {s.out != null && ' ☠️'}
            {x.phase !== 'over' && mustScorch(s) && ' ☄️'}
            {x.winners?.includes(i) && ' 🏆'}
          </span>
          <FleetIcons ships={s.ships} />
          {/* Whole teams at once: a button for everybody who still has to fire. */}
          {x.phase === 'aim' && x.waiting.includes(i) && !s.bot && Object.keys(s.left ?? {}).map((name) => (
            <button key={name} className="btn small" onClick={() => press('auto', { side: i, by: name })}>
              Fire for {name}
            </button>
          ))}
          {x.waiting.includes(i) && !s.bot && !Object.keys(s.left ?? {}).length && (
            <button className="btn small" onClick={() => press('auto', i)}>
              {x.phase === 'place' ? 'Ready for them' : 'Fire for them'}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
  if (x.phase === 'howto')
    return wrap(
      <>
        <p className="phone-msg">The rules are on the TV. Everyone ready?</p>
        <button className="btn primary remote-big" onClick={() => press('next')}>
          Hide the ships
        </button>
      </>
    );
  if (x.phase === 'over')
    return wrap(
      <>
        <p className="phone-msg">{outcome(x)}</p>
        {fleets}
        <button className="btn primary remote-big" onClick={() => press('next')}>
          Play again
        </button>
      </>
    );
  // One of a team who's fired for leaves Scorched Earth to a teammate who still has a shot.
  const scorches = x.waiting.some((i) => x.sides[i].due && Object.keys(x.sides[i].left ?? {}).length < 2);
  return wrap(
    <>
      <p className="phone-msg">{x.phase === 'place' ? 'Everyone is hiding their ships.' : x.parting.length && x.phase === 'aim' ? `☄️ ${nameList(x.parting.map((i) => x.sides[i].name))}: one last shot! ${atStake(x) ?? ''}` : x.phase === 'aim' ? `Waiting for ${x.salvo ? waitingLine(x) : x.waiting.map((i) => (x.teams && x.sides[i].shooter) || x.sides[i].name).join(', ')}` : 'Shots in the air…'}</p>
      {fleets}
      <p className="muted">{x.salvo && !x.parting.length ? 'Firing for somebody' : '“Fire for them”'} {scorches ? 'fires Scorched Earth (☄️) somewhere at random.' : 'shoots at a random square.'}</p>
      <button className="btn small" onClick={() => window.confirm('End the battle now?') && press('end')}>
        🏁 End the battle
      </button>
    </>
  );
}
