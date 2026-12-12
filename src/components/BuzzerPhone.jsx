// The page each player opens on their phone (via the QR code on the TV).
import { useEffect, useRef, useState } from 'react';
import { Peer, hasRelay, loadRelay, peerIdFor } from '../buzz/peer.js';
import { fmt } from './Scoreboard.jsx';

const TEAM_KEY = 'jeopardy-phone-team';

// Opened without a code (e.g. from the "join from a phone" link): ask for it.
export default function PhoneEntry({ code: initial }) {
  const [code, setCode] = useState(initial);
  const [typed, setTyped] = useState('');
  if (code) return <BuzzerPhone code={code} />;
  const go = (e) => {
    e.preventDefault();
    const c = typed.trim().toUpperCase();
    if (c.length !== 4) return;
    window.history.replaceState(null, '', `/?room=${c}`);
    setCode(c);
  };
  return (
    <form className="phone" onSubmit={go}>
      <h1 className="phone-title">Join the game</h1>
      <p className="phone-msg">Type the 4-letter code shown on the TV</p>
      <input
        className="code-input"
        value={typed}
        maxLength={4}
        autoCapitalize="characters"
        autoComplete="off"
        onChange={(e) => setTyped(e.target.value.toUpperCase())}
        autoFocus
      />
      <button className="btn primary" type="submit" disabled={typed.trim().length !== 4}>
        Join
      </button>
    </form>
  );
}

function BuzzerPhone({ code }) {
  const [status, setStatus] = useState('connecting'); // connecting | connected | missing | offline
  const [game, setGame] = useState(null); // latest state from the TV
  const [tooEarly, setTooEarly] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const connRef = useRef(null);
  const wantTeam = useRef(localStorage.getItem(TEAM_KEY));

  const send = (msg) => connRef.current?.open && connRef.current.send(msg);

  const joinTeam = (index, name) => {
    wantTeam.current = name;
    if (name == null) localStorage.removeItem(TEAM_KEY);
    else localStorage.setItem(TEAM_KEY, name);
    send({ type: 'join', team: index });
  };

  useEffect(() => {
    let dead = false;
    let retry = null;
    let giveUp = null;
    let peer = null;

    const schedule = (ms = 2000) => {
      if (dead) return;
      clearTimeout(retry);
      retry = setTimeout(connectToHost, ms);
    };

    function connectToHost() {
      if (dead || !peer || peer.destroyed) return;
      if (peer.disconnected) {
        peer.reconnect();
        return schedule();
      }
      connRef.current?.close();
      const conn = peer.connect(peerIdFor(code), { reliable: true });
      connRef.current = conn;
      setAttempts((n) => n + 1);
      // Some phones/networks never finish connecting and never report an error,
      // so give each attempt a time limit and try again.
      clearTimeout(giveUp);
      giveUp = setTimeout(() => {
        if (connRef.current === conn && !conn.open) {
          conn.close();
          schedule(500);
        }
      }, 10000);
      conn.on('open', () => {
        clearTimeout(giveUp);
        setStatus('connected');
        setAttempts(0);
      });
      conn.on('data', (msg) => {
        if (msg?.type !== 'state') return;
        setGame(msg);
        // Re-join our team automatically (after a refresh, a dropped connection or a new game).
        if (msg.you == null && wantTeam.current != null) {
          const i = msg.teams.findIndex((t) => t.name === wantTeam.current);
          if (i >= 0) conn.send({ type: 'join', team: i });
        }
        if (msg.buzz.winner != null && msg.buzz.winner === msg.you) navigator.vibrate?.(250);
      });
      conn.on('close', () => {
        if (connRef.current !== conn) return;
        setStatus('connecting');
        schedule();
      });
    }

    loadRelay().then(() => {
      if (dead) return;
      peer = new Peer();
      peer.on('open', connectToHost);
      peer.on('error', (err) => {
        if (err.type === 'peer-unavailable') setStatus('missing');
        else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(err.type)) setStatus('offline');
        schedule(3000);
      });
    });

    // Phones drop the connection when the screen locks; reconnect when it comes back.
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !connRef.current?.open) connectToHost();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      dead = true;
      clearTimeout(retry);
      clearTimeout(giveUp);
      document.removeEventListener('visibilitychange', onVisible);
      peer?.destroy();
    };
  }, [code]);

  const buzz = (e) => {
    e.preventDefault();
    const b = game?.buzz;
    if (!b || b.winner != null || b.lockedOut.includes(game.you)) return;
    if (b.open) {
      send({ type: 'buzz' });
    } else {
      setTooEarly(true);
      setTimeout(() => setTooEarly(false), 700);
    }
  };

  if (status !== 'connected' || !game) {
    return (
      <div className="phone">
        <div className="phone-code">Game {code}</div>
        <p className="phone-msg">
          {status === 'missing'
            ? "Can't find this game yet. Make sure buzzers are turned on on the TV."
            : status === 'offline'
              ? "Can't connect. Check this phone's Wi-Fi or internet."
              : attempts > 1
                ? `Still trying to reach the TV (try ${attempts})…`
                : 'Connecting…'}
        </p>
        {status === 'connecting' && attempts > 3 && !hasRelay() && (
          <p className="muted">
            This phone can't reach the TV directly. A relay server needs to be set up for it.
          </p>
        )}
      </div>
    );
  }

  if (!game.teams.length) {
    return (
      <div className="phone">
        <div className="phone-code">Game {code}</div>
        <p className="phone-msg">Connected! Waiting for the game to start…</p>
      </div>
    );
  }

  if (game.you == null) {
    return (
      <div className="phone">
        <h1 className="phone-title">Pick your team</h1>
        <div className="phone-teams">
          {game.teams.map((t, i) => (
            <button key={i} className="btn phone-team" onClick={() => joinTeam(i, t.name)}>
              {t.name}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const me = game.teams[game.you];
  const b = game.buzz;
  let look = 'wait';
  let label = 'Wait…';
  let sub = 'Buzzing opens after the clue is read';
  if (game.phase === 'final') {
    sub = 'Final Jeopardy: no buzzing';
  } else if (game.phase === 'over') {
    label = 'Game over';
    sub = '';
  } else if (b.winner === game.you) {
    look = 'won';
    label = "YOU'RE IN!";
    sub = 'Answer now!';
  } else if (b.winner != null) {
    look = 'lost';
    label = 'Too slow';
    sub = `${game.teams[b.winner]?.name} buzzed in`;
  } else if (b.lockedOut.includes(game.you)) {
    look = 'out';
    label = 'Locked out';
    sub = 'Your team already answered';
  } else if (b.open) {
    look = 'open';
    label = 'BUZZ!';
    sub = '';
  }

  return (
    <div className="phone">
      <div className="phone-head">
        <span>
          {me.name} · <strong>{fmt(me.score)}</strong>
        </span>
        <button className="btn small" onClick={() => joinTeam(null, null)}>
          Change team
        </button>
      </div>
      <button
        className={`buzzer ${look} ${tooEarly ? 'early' : ''}`}
        onPointerDown={buzz}
        onContextMenu={(e) => e.preventDefault()}
      >
        {tooEarly ? 'Not yet!' : label}
      </button>
      <p className="phone-msg">{sub}</p>
    </div>
  );
}
