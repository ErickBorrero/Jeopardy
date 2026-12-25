// In the 📱 panel, for when a game is laggy (is it somebody's connection, or can't this computer keep up?) or a phone
// can't connect.
import { useEffect, useState } from 'react';
import { checkLines, useBuzzHost } from '../phones/host.js';
import { tryRelay, wantsRelay } from '../phones/peer.js';
import { lastPicture } from '../sharpness.js';
import { graphicsChip } from '../start3d.js';

const light = (bad, slow, slower) => (bad < slow ? '🟢' : bad < slower ? '🟡' : '🔴');
const WAYS = { relay: 'through the relay', around: 'not straight over the Wi-Fi' };

export default function Connections() {
  const [open, setOpen] = useState(false);
  return (
    <details className="connections" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>📶 Laggy, or a phone can't get in?</summary>
      {open && <Lines />}
    </details>
  );
}

function Lines() {
  const { phones } = useBuzzHost();
  const [lines, setLines] = useState({});
  const [rate, setRate] = useState(null); // how often this page gets drawn, per second
  const [relay, setRelay] = useState(null); // does it work?
  const [chip] = useState(graphicsChip);

  useEffect(() => {
    let on = true;
    const check = () => checkLines().then((l) => on && setLines(l), () => {});
    check();
    const timer = setInterval(check, 2000);
    if (wantsRelay) tryRelay().then((works) => on && setRelay(works));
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
          {rate == null ? 'Checking…' : `${chip == null ? '🔴' : light(60 - rate, 15, 35)} ${rate} pictures a second`}
          <small> {[picture && `${picture.width} × ${picture.height}`, chip ?? 'no graphics chip'].filter(Boolean).join(', ')}</small>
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
      {wantsRelay && (
        <div className="phone-count">
          <span>The relay</span>
          <span>
            {relay == null ? 'Checking…' : relay ? '🟢 works' : "🔴 doesn't answer"}
            <small> for phones that can't get here by themselves</small>
          </span>
        </div>
      )}
      {chip == null && (
        <p>
          The browser draws without this computer's graphics chip, and that's slow. Restart it: in Chrome, type chrome://restart in the address
          bar. Still no graphics chip? Search its settings for “graphics acceleration” and turn that on.
        </p>
      )}
      <ul className="muted">
        <li>A phone can't get in? After a few seconds it says what to do.</li>
        <li>This computer is red? Plug in its charger and close other programs.</li>
        <li>One phone is red? Its moves get here late. Go closer to the router, or switch it between Wi-Fi and mobile data.</li>
        <li>All green, and the TV is still behind? If the picture goes to the TV over Wi-Fi, use a cable.</li>
      </ul>
    </div>
  );
}
