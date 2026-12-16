// Pieces shared by the TV, the players' phones and the host remote.
import { useEffect, useRef } from 'react';
import { DX, DY, isOpen } from './game.js';

export const STYLES = {
  switch: '🔀 A new world every round',
  hedge: '🌿 Green hedges',
  stone: '🪨 Mossy stone',
  ice: '❄️ Ice palace',
  desert: '🏜️ Desert temple',
  candy: '🍭 Candy land',
  lava: '🌋 Volcano',
};
export const WORLDS = Object.keys(STYLES).filter((k) => k !== 'switch');
export const MODES = { center: 'Race to the center', escape: 'Race to get out' };
export const EVENTS = {
  blackout: { icon: '🌑', name: 'Lights out', tv: 'Lights out!', phone: '🌑 Lights out!' },
  shift: { icon: '🧱', name: 'Move the walls', tv: 'The labyrinth is shifting…', phone: '🧱 The walls are moving…' },
  peek: { icon: '🗺️', name: 'Map on the TV', tv: 'Look quick!', phone: '🗺️ The map is on the TV. Look quick!' },
};
export const ordinal = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
export const medal = (place) => ['🥇', '🥈', '🥉'][place] ?? `${place + 1}.`;

const INK = {
  hedge: { floor: '#d9c99a', wall: '#2f6b2a', room: '#f3dc8a' },
  stone: { floor: '#3b4150', wall: '#a9ac97', room: '#8a7434' },
  ice: { floor: '#dcebf5', wall: '#3f7fae', room: '#ffe9a6' },
  desert: { floor: '#ecd09a', wall: '#8f5a26', room: '#ffe27a' },
  candy: { floor: '#fff1e2', wall: '#e8508c', room: '#ffe07a' },
  lava: { floor: '#2c2120', wall: '#e8602a', room: '#94701f' },
};

// The labyrinth from above. getLive(): [{ x, y, d, fin }] (drawn gliding from square to square).
// onPick(i): a player's dot was tapped. replay: [[[x, y, ms]…] per player] draws everyone's route.
export function MapView({ maze, style, mode, players, getLive, picked = null, onPick, replay = null, names = true, className = '' }) {
  const ref = useRef(null);
  const at = useRef([]);
  const props = useRef({});
  props.current = { maze, style, mode, players, getLive, picked, replay, names };
  const began = useRef(0);
  useEffect(() => {
    began.current = performance.now();
  }, [replay]);

  useEffect(() => {
    const canvas = ref.current;
    const g = canvas.getContext('2d');
    let raf = 0;
    let last = performance.now();
    const draw = (now) => {
      raf = requestAnimationFrame(draw);
      const { maze: m, style: st, mode: md, players: ps, getLive: live, picked: sel, replay: rep, names: showNames } = props.current;
      const size = canvas.clientWidth;
      if (!size || !m) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(size * dpr)) canvas.width = canvas.height = Math.round(size * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const ink = INK[st] ?? INK.hedge;
      const n = m.n;
      const pad = size * 0.03;
      const s = (size - pad * 2) / n;
      const X = (x) => pad + (x + 0.5) * s;
      g.fillStyle = ink.floor;
      g.fillRect(0, 0, size, size);
      g.fillStyle = ink.room;
      g.fillRect(X((n - 1) / 2 - 1.5), X((n - 1) / 2 - 1.5), s * 3, s * 3);
      m.gates.forEach((q) => {
        g.fillStyle = md === 'escape' ? '#35d07f' : '#6fb4ff';
        g.fillRect(X(q.x - 0.5), X(q.y - 0.5), s, s);
      });
      if (md === 'center') {
        g.font = `${s * 1.7}px serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('🏆', X((n - 1) / 2), X((n - 1) / 2) + s * 0.1);
      }
      g.strokeStyle = ink.wall;
      g.lineWidth = Math.max(2, s * 0.24);
      g.lineCap = 'round';
      g.beginPath();
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++)
          for (const d of [0, 3]) {
            if (isOpen(m, x, y, d)) continue;
            g.moveTo(X(x - 0.5), X(y - 0.5));
            g.lineTo(d ? X(x - 0.5) : X(x + 0.5), d ? X(y + 0.5) : X(y - 0.5));
          }
      g.moveTo(X(-0.5), X(n - 0.5));
      g.lineTo(X(n - 0.5), X(n - 0.5));
      g.lineTo(X(n - 0.5), X(-0.5));
      g.stroke();

      // Where everyone is: live, or along their recorded route.
      let spots;
      if (rep) {
        const longest = Math.max(1, ...rep.map((p) => p[p.length - 1]?.[2] ?? 0));
        const t = Math.min(1, (now - began.current) / 9000) * longest;
        g.lineJoin = 'round';
        spots = rep.map((path, i) => {
          const off = ((i % 5) - 2) * s * 0.11;
          g.strokeStyle = ps[i]?.color ?? '#fff';
          g.lineWidth = Math.max(1.5, s * 0.13);
          g.beginPath();
          let end = path[0] ?? [0, 0];
          path.forEach((p, k) => {
            if (p[2] > t) return;
            end = p;
            if (k) g.lineTo(X(p[0]) + off, X(p[1]) + off);
            else g.moveTo(X(p[0]) + off, X(p[1]) + off);
          });
          g.stroke();
          return { x: end[0], y: end[1], d: null };
        });
      } else spots = live?.() ?? [];
      const k = rep ? 1 : 1 - Math.exp(-dt * 9);
      spots.forEach((p, i) => {
        const a = (at.current[i] ??= { x: p.x, y: p.y });
        if (Math.abs(a.x - p.x) + Math.abs(a.y - p.y) > 3) Object.assign(a, { x: p.x, y: p.y });
        a.x += (p.x - a.x) * k;
        a.y += (p.y - a.y) * k;
      });
      at.current.length = spots.length;
      const r = Math.max(6, s * 0.36);
      spots.forEach((p, i) => {
        // Players on the same square fan out a little.
        const same = spots.map((o, j) => (o.x === p.x && o.y === p.y ? j : -1)).filter((j) => j >= 0);
        const ang = (same.indexOf(i) / same.length) * Math.PI * 2;
        const fan = same.length > 1 ? r * 0.85 : 0;
        const px = X(at.current[i].x) + Math.cos(ang) * fan;
        const py = X(at.current[i].y) + Math.sin(ang) * fan;
        Object.assign(at.current[i], { px, py });
        const color = ps[i]?.color ?? '#fff';
        if (sel === i) {
          g.strokeStyle = '#fff';
          g.lineWidth = 3;
          g.beginPath();
          g.arc(px, py, r + 5 + Math.sin(now / 160) * 1.5, 0, 7);
          g.stroke();
        }
        g.fillStyle = color;
        g.strokeStyle = '#111';
        g.lineWidth = 1.5;
        if (p.d != null) {
          g.beginPath();
          // An arrowhead poking out the way they're looking.
          g.lineJoin = 'round';
          g.moveTo(px + DX[p.d] * r * 2.1, py + DY[p.d] * r * 2.1);
          g.lineTo(px + DX[p.d] * r * 0.5 + DY[p.d] * r * 1.1, py + DY[p.d] * r * 0.5 - DX[p.d] * r * 1.1);
          g.lineTo(px + DX[p.d] * r * 0.5 - DY[p.d] * r * 1.1, py + DY[p.d] * r * 0.5 + DX[p.d] * r * 1.1);
          g.closePath();
          g.fill();
          g.stroke();
        }
        g.beginPath();
        g.arc(px, py, r, 0, 7);
        g.fill();
        g.stroke();
      });
      if (showNames) {
        g.font = `800 ${Math.max(11, Math.min(20, size / 34))}px system-ui, sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        spots.forEach((p, i) => {
          const { px, py } = at.current[i];
          const name = ps[i]?.name ?? '';
          const w = g.measureText(name).width / 2;
          const tx = Math.max(w + 4, Math.min(size - w - 4, px));
          const ty = py < 34 ? py + r + 12 : py - r - 10;
          g.strokeStyle = 'rgba(0,0,0,0.85)';
          g.lineWidth = 4;
          g.strokeText(name, tx, ty);
          g.fillStyle = '#fff';
          g.fillText(name, tx, ty);
        });
      }
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  const tap = (e) => {
    if (!onPick) return;
    const box = ref.current.getBoundingClientRect();
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    let best = null;
    at.current.forEach((p, i) => {
      const d = Math.hypot(p.px - x, p.py - y);
      if (d < 44 && (!best || d < best.d)) best = { i, d };
    });
    if (best) onPick(best.i);
  };
  return <canvas ref={ref} className={`lab-map ${onPick ? 'tappable' : ''} ${className}`} onPointerDown={tap} role="img" aria-label="Map of the labyrinth" />;
}
