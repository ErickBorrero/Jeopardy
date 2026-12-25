// TV pop-up for turning phone buzzers on, showing the QR code and who's connected.
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { joinUrls } from '../phones/peer.js';
import Connections from './Connections.jsx';
import LangToggle from './LangToggle.jsx';
import { speaksSpanish, startHost, stopHost, useBuzzHost } from '../phones/host.js';

export default function PhonesPanel({ teams, onClose, children }) {
  const host = useBuzzHost();
  const urls = host.code ? joinUrls(host.code) : [];
  const [which, setWhich] = useState(0);
  const url = urls[which % Math.max(1, urls.length)];
  const [qr, setQr] = useState(null);

  useEffect(() => {
    if (!url) return setQr(null);
    QRCode.toDataURL(url, { margin: 1, width: 360 }).then(setQr, () => setQr(null));
  }, [url]);

  const on = host.status !== 'off';
  const count = (i) => host.phones.filter((p) => p.team === i).length;
  const names = (i) =>
    host.phones
      .filter((p) => p.team === i && p.name && p.name.toLowerCase() !== teams[i].name.trim().toLowerCase())
      .map((p) => p.name)
      .join(', ');
  // Phones still picking a team, and phones that haven't typed a name yet (they don't count as players).
  const unassigned = host.phones.filter((p) => p.team == null && p.name).length;
  // Everyone who joined, once each: for the 🌐 language buttons.
  const players = speaksSpanish() ? [...new Map(host.phones.filter((p) => p.name).map((p) => [p.name.trim().toLowerCase(), p.name.trim()])).values()] : [];
  const nameless = host.phones.filter((p) => p.team == null && !p.name).length;

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal phones-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <span>📱 Phone buzzers</span>
          <button className="btn small" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="modal-body">
          {!on && (
            <>
              <p>Let everyone buzz in from their phone. Phones just scan a QR code, no app needed.</p>
              <button className="btn primary" onClick={startHost}>
                Turn on phone buzzers
              </button>
            </>
          )}

          {host.status === 'connecting' && <p>Setting up…</p>}
          {host.status === 'error' && <p className="notice">{host.error}</p>}

          {host.status === 'ready' && (
            <>
              <div className="join">
                {qr && <img className="qr" src={qr} alt="QR code to join" />}
                <div className="join-info">
                  <div className="muted">Scan to join, or open</div>
                  <div className="join-url">{url}</div>
                  <div className="muted">Game code</div>
                  <div className="room-code">{host.code}</div>
                  {urls.length > 1 && (
                    <button className="btn small" onClick={() => setWhich(which + 1)}>
                      Phones can't connect? Try another address
                    </button>
                  )}
                </div>
              </div>

              <div className="phone-counts">
                {teams.length ? (
                  teams.map((t, i) => (
                    <div key={i} className="phone-count">
                      <span>
                        {t.name}
                        {names(i) && <span className="muted"> · {names(i)}</span>}
                      </span>
                      <strong>{count(i)} 📱</strong>
                    </div>
                  ))
                ) : (
                  <p className="muted">Phones can join now. They pick a team once the game starts.</p>
                )}
                {(unassigned > 0 || !teams.length) && (
                  <div className="phone-count">
                    <span>{teams.length ? 'Still picking a team' : 'Joined'}</span>
                    <strong>{unassigned} 📱</strong>
                  </div>
                )}
                {nameless > 0 && (
                  <div className="phone-count muted">
                    <span>Still typing their name</span>
                    <strong>{nameless} 📱</strong>
                  </div>
                )}
              </div>
              {players.length > 0 && (
                <div className="phone-counts">
                  <p className="muted">🌐 Tap to put a player's phone in Spanish. The TV stays in English.</p>
                  {players.map((n) => (
                    <div key={n} className="phone-count">
                      <span>{n}</span>
                      <LangToggle name={n} />
                    </div>
                  ))}
                </div>
              )}
              {children}
              {host.phones.length > 0 && <Connections />}
            </>
          )}

          {on && (
            <button className="btn small" onClick={stopHost}>
              Turn off phone buzzers
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
