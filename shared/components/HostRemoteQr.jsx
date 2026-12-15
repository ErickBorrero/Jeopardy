// QR code for the host's phone, shown inside the 📱 Buzzers panel. The host remote
// shows the answers, so only the host should scan it.
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { joinUrls } from '../phones/peer.js';

export default function HostRemoteQr({ code, remotes, game, label = 'see the answers on your phone', note = 'The host remote shows every answer, so only the host should scan this. Players use the code above.' }) {
  const url = code ? `${joinUrls(code)[0]}&host=${game}` : null;
  const [qr, setQr] = useState(null);
  useEffect(() => {
    if (url) QRCode.toDataURL(url, { margin: 1, width: 220 }).then(setQr, () => setQr(null));
  }, [url]);
  if (!url) return null;
  return (
    <details className="host-remote-qr">
      <summary>🎤 Host remote{remotes ? ` (${remotes} connected)` : ''}: {label}</summary>
      <p className="muted">{note}</p>
      {qr && <img className="qr" src={qr} alt="QR code for the host remote" />}
      <div className="join-url">{url}</div>
    </details>
  );
}
