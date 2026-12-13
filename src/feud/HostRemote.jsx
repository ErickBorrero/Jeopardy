// The host's phone: sees every answer and runs the Family Feud board.
// Opened from the "Host remote" QR code (/?room=CODE&host=1).
import { useEffect, useRef, useState } from 'react';
import { Peer, loadRelay, peerIdFor } from '../buzz/peer.js';
import './feud.css';

export default function HostRemote({ code }) {
  const [status, setStatus] = useState('connecting');
  const [info, setInfo] = useState(null);
  const [buzz, setBuzz] = useState(null);
  const connRef = useRef(null);

  useEffect(() => {
    let dead = false;
    let peer = null;
    let retry = null;
    const again = (ms = 2000) => {
      clearTimeout(retry);
      if (!dead) retry = setTimeout(connect, ms);
    };
    function connect() {
      if (dead || !peer || peer.destroyed) return;
      if (peer.disconnected) {
        peer.reconnect();
        return again();
      }
      connRef.current?.close();
      const conn = peer.connect(peerIdFor(code), { reliable: true });
      connRef.current = conn;
      const giveUp = setTimeout(() => {
        if (connRef.current === conn && !conn.open) {
          conn.close();
          again(500);
        }
      }, 10000);
      conn.on('open', () => {
        clearTimeout(giveUp);
        setStatus('connected');
        conn.send({ type: 'host' });
      });
      conn.on('data', (msg) => {
        if (msg?.type !== 'host') return;
        setInfo(msg.info);
        setBuzz(msg.buzz);
      });
      conn.on('close', () => {
        if (connRef.current !== conn) return;
        setStatus('connecting');
        again();
      });
    }
    loadRelay().then(() => {
      if (dead) return;
      peer = new Peer();
      peer.on('open', connect);
      peer.on('error', (err) => {
        setStatus(err.type === 'peer-unavailable' ? 'missing' : 'connecting');
        again(3000);
      });
    });
    const onVisible = () => document.visibilityState === 'visible' && !connRef.current?.open && connect();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      dead = true;
      clearTimeout(retry);
      document.removeEventListener('visibilitychange', onVisible);
      peer?.destroy();
    };
  }, [code]);

  const press = (action, arg) => {
    if (connRef.current?.open) connRef.current.send({ type: 'remote', action, arg });
    navigator.vibrate?.(30);
  };

  if (status !== 'connected' || !info) {
    return (
      <div className="phone remote">
        <div className="phone-code">Host remote · game {code}</div>
        <p className="phone-msg">
          {status === 'missing' ? "Can't find this game. Turn on phones on the TV." : 'Connecting to the TV…'}
        </p>
      </div>
    );
  }

  const teams = info.teams ?? [];
  const head = (
    <div className="remote-head">
      <span>🎤 Host remote</span>
      <span>{teams.map((t) => `${t.name} ${t.score}`).join(' · ')}</span>
    </div>
  );

  if (info.phase === 'setup' || !info.phase) {
    return (
      <div className="phone remote">
        {head}
        <p className="phone-msg">Connected! Start the game on the TV. The answers will show up here.</p>
      </div>
    );
  }

  if (info.phase === 'fast' && info.review) {
    return (
      <div className="phone remote">
        {head}
        <div className="feud-logo remote-title">FAST MONEY</div>
        <p className="muted">
          Player {info.player + 1}'s answers. Tap "Show" to reveal it on the TV, then tap the matching survey answer.
        </p>
        {info.review.map((r, i) => (
          <div key={i} className="remote-review">
            <div className="remote-q">
              {i + 1}. {r.question}
            </div>
            <div className="remote-said">
              They said: <b>{r.said || '(nothing)'}</b>
              {r.points != null ? (
                <span className="remote-scored"> · {r.points} pts</span>
              ) : (
                !r.shown && (
                  <button className="btn small" onClick={() => press('fastShow', i)}>
                    Show on TV
                  </button>
                )
              )}
            </div>
            <ol className="remote-answers">
              {r.answers.map((a, k) => (
                <li key={k}>
                  <button
                    className={`remote-answer ${r.points != null ? (r.points > 0 && a.points === r.points ? 'matched' : 'revealed') : ''}`}
                    disabled={r.points != null || info.step !== 'reveal'}
                    onClick={() => press('fastScore', { i, points: a.points })}
                  >
                    <span>{a.text}</span>
                    <b>{a.points}</b>
                  </button>
                </li>
              ))}
              {r.points == null && info.step === 'reveal' && (
                <li>
                  <button className="btn bad remote-answer" onClick={() => press('fastScore', { i, points: 0 })}>
                    <span>Not on the board</span>
                    <b>0</b>
                  </button>
                </li>
              )}
            </ol>
          </div>
        ))}
        <button className="btn small" onClick={() => press('undo')}>
          ↩ Undo
        </button>
      </div>
    );
  }

  if (info.phase === 'fast') {
    return (
      <div className="phone remote">
        {head}
        <div className="feud-logo remote-title">FAST MONEY</div>
        <p className="muted">Player {info.player + 1} · type the answers on the TV</p>
        {info.question && (
          <>
            <div className="remote-q">{info.question}</div>
            <ol className="remote-answers">
              {info.answers.map((a, i) => (
                <li key={i} className="remote-answer static">
                  <span>{a.text}</span>
                  <b>{a.points}</b>
                </li>
              ))}
            </ol>
          </>
        )}
        <button className="btn small" onClick={() => press('undo')}>
          ↩ Undo
        </button>
      </div>
    );
  }

  if (info.phase === 'over') {
    return (
      <div className="phone remote">
        {head}
        <p className="phone-msg">Game over! 🎉</p>
      </div>
    );
  }

  const { stage, control } = info;
  const buzzed = buzz?.winner != null ? (buzz.winnerName ? `${buzz.winnerName} (${teams[buzz.winner]?.name})` : teams[buzz.winner]?.name) : null;
  const status2 =
    stage === 'faceoff'
      ? buzzed
        ? `🔔 ${buzzed} buzzed in`
        : buzz?.open
          ? 'Buzzing is open…'
          : buzz?.opening
            ? 'Get ready…'
            : 'Face-off'
      : stage === 'play'
        ? `${teams[control]?.name} playing · ${'✗'.repeat(info.strikes) || 'no strikes'}`
        : stage === 'steal'
          ? `${teams[1 - control]?.name} can steal!`
          : `${teams[info.roundWinner]?.name} won ${info.awarded} pts`;

  return (
    <div className="phone remote">
      {head}
      <div className="remote-status">
        Round {info.roundNum}
        {info.mult > 1 ? ` (×${info.mult})` : ''} · bank {info.bank * info.mult} · {status2}
      </div>
      <div className="remote-q">{info.question}</div>
      <ol className="remote-answers">
        {info.answers.map((a, i) => (
          <li key={i}>
            <button className={`remote-answer ${a.revealed ? 'revealed' : ''}`} disabled={a.revealed} onClick={() => press('reveal', i)}>
              <span>
                {i + 1}. {a.text}
              </span>
              <b>{a.points}</b>
            </button>
          </li>
        ))}
      </ol>

      <div className="remote-buttons">
        {stage !== 'done' && (
          <button className="btn bad remote-big" onClick={() => press('strike')}>
            ✗ {stage === 'faceoff' ? 'Not on the board' : stage === 'steal' ? 'Steal fails' : 'Strike'}
          </button>
        )}
        {stage === 'faceoff' && (
          <button className="btn remote-big" onClick={() => press('buzz')}>
            🔔 {buzzed ? 'Reopen' : 'Open'} buzzing
          </button>
        )}
        {(stage === 'faceoff' || stage === 'play') && (
          <div className="row">
            {teams.map((t, i) => (
              <button key={i} className={`btn ${control === i ? 'chosen' : ''}`} onClick={() => press('play', i)}>
                {t.name} plays
              </button>
            ))}
          </div>
        )}
        {stage === 'done' && (
          <>
            {info.answers.some((a) => !a.revealed) && (
              <button className="btn remote-big" onClick={() => press('revealRest')}>
                Show the rest
              </button>
            )}
            <button className="btn primary remote-big" onClick={() => press('next')}>
              Next ▶
            </button>
          </>
        )}
        <button className="btn small" onClick={() => press('undo')}>
          ↩ Undo
        </button>
      </div>
    </div>
  );
}
