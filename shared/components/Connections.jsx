// In the 📱 panel, for when a game is laggy: is it somebody's connection, or can't this computer keep up?
import { useEffect, useState } from 'react';
import { checkLines, useBuzzHost } from '../phones/host.js';
import { lastPicture } from '../sharpness.js';

const light = (bad, slow, slower) => (bad < slow ? '🟢' : bad < slower ? '🟡' : '🔴');
const WAYS = { relay: 'through the relay', around: 'not straight over the Wi-Fi' };

export default function Connections() {
  const [open, setOpen] = useState(false);
  return (
    <details className="connections" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>📶 Is the game laggy?</summary>
      {open && <Lines />}
    </details>
  );
}

function Lines() {
  const { phones } = useBuzzHost();
  const [lines, setLines] = useState({});
  const [rate, setRate] = useState(null); // how often this page gets drawn, per second

  useEffect(() => {
    let on = true;
    const check = () => checkLines().then((l) => on && setLines(l), () => {});
    check();
    const timer = setInterval(check, 2000);
    let count = 0;
    let since = performance.now();
    let raf = requestAnimationFrame(function drawn(now) {
      raf = requestAnimationFrame(drawn);
      count += 1;
      if (now - since < 1000) return;
      setRate(Math.round((count * 1000) / (now - since)));
      count = 0;
      since = now;
    });
    return () => {
      on = false;
      clearInterval(timer);
      cancelAnimationFrame(raf);
    };
  }, []);

  const picture = lastPicture(); // only the 3D games
  return (
    <div className="phone-counts">
      <div className="phone-count">
        <span>This computer</span>
        <span>
          {rate == null ? 'Checking…' : `${light(60 - rate, 15, 35)} ${rate} pictures a second`}
          {picture && <small> {[`${picture.width} × ${picture.height}`, picture.card].filter(Boolean).join(', ')}</small>}
        </span>
      </div>
      {phones.map((p) => {
        const { ms, bumps, way } = lines[p.id] ?? {};
        return (
          <div key={p.id} className="phone-count">
            <span>{p.name || 'Still typing their name'}</span>
            <span>
              {ms == null ? 'Checking…' : `${light(ms + bumps, 120, 300)} ${ms} ms${bumps > 60 ? `, hiccups of ${bumps} ms` : ''}`}
              {way && <small> {WAYS[way]}</small>}
            </span>
          </div>
        );
      })}
      <p className="muted">
        Is this computer red? Plug in its charger and close other programs. Is only a phone red? Its moves get to the TV late: go closer to the
        router, or switch that phone between Wi-Fi and mobile data. All green, and the TV is still behind? If the picture goes to the TV over
        Wi-Fi, use a cable.
      </p>
    </div>
  );
}
