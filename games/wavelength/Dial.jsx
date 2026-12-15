// The Wavelength dial: a half circle from the left end of the spectrum (0) to the right end (100),
// shared by the TV, the phones and the host remote.
//
// target + open: the scoring zones (open: the shutter is swung away so they show).
// needle: the family dial. markers: [{ value, name, mine, ready }] each player's guess.
// onPick(value): makes the dial draggable (a phone moving its marker, the host moving the dial).
import { useRef } from 'react';
import { zonesFor } from './game.js';

const W = 1000;
const H = 530;
const CX = 500;
const CY = 505;
const R = 470;

const angle = (v) => Math.PI * (1 - v / 100);
const pt = (r, v) => [CX + r * Math.cos(angle(v)), CY - r * Math.sin(angle(v))];
const f = (n) => n.toFixed(1);

function wedge(from, to, r = R) {
  const [x1, y1] = pt(r, from);
  const [x2, y2] = pt(r, to);
  const large = to - from > 100 ? 1 : 0;
  return `M${CX},${CY} L${f(x1)},${f(y1)} A${r},${r} 0 ${large} 1 ${f(x2)},${f(y2)} Z`;
}

const ZONE_COLORS = { 4: '#ef476f', 3: '#f78c6b', 2: '#ffd166' };

export default function Dial({ target = null, band = 4, points = [4, 3, 2], open = false, needle = null, locked = false, markers = [], onPick, className = '', ghost = null }) {
  const svg = useRef(null);
  const dragging = useRef(false);

  const pick = (e) => {
    const el = svg.current;
    if (!el || !onPick) return;
    const box = el.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * W - CX;
    const y = CY - ((e.clientY - box.top) / box.height) * H;
    let a = Math.atan2(Math.max(y, 0), x); // 0 (right) .. π (left)
    if (y < 0 && x < 0) a = Math.PI;
    onPick(Math.round(Math.max(0, Math.min(100, (1 - a / Math.PI) * 100)) * 2) / 2);
  };
  const handlers = onPick
    ? {
        onPointerDown: (e) => {
          dragging.current = true;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          pick(e);
        },
        onPointerMove: (e) => dragging.current && pick(e),
        onPointerUp: () => (dragging.current = false),
        onPointerCancel: () => (dragging.current = false),
      }
    : {};

  const zones = target != null ? zonesFor(target, band, points) : [];
  // Name tags stagger inward so they don't sit on top of each other.
  const sorted = [...markers].filter((m) => Number.isFinite(m.value)).sort((a, b) => a.value - b.value);
  let lastValue = -100;
  let level = 0;
  const tags = sorted.map((m) => {
    level = m.value - lastValue < 12 ? (level + 1) % 3 : 0;
    lastValue = m.value;
    return { ...m, level };
  });

  return (
    <svg
      ref={svg}
      className={`wl-dial ${onPick ? 'pickable' : ''} ${className}`}
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label="Dial"
      {...handlers}
    >
      <defs>
        <clipPath id="wl-top">
          <rect x="0" y="0" width={W} height={CY + 1} />
        </clipPath>
        <radialGradient id="wl-face" cx="50%" cy="100%" r="100%">
          <stop offset="0%" stopColor="#fffaf0" />
          <stop offset="100%" stopColor="#ecdcb8" />
        </radialGradient>
        <linearGradient id="wl-shutter" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1d6f86" />
          <stop offset="100%" stopColor="#0b3442" />
        </linearGradient>
      </defs>

      <g clipPath="url(#wl-top)">
        <path d={wedge(0, 100, R + 14)} fill="#2b1846" />
        <path d={wedge(0, 100)} fill="url(#wl-face)" />
        {zones.map((z, i) => (
          <path key={i} d={wedge(z.from, z.to, R - 4)} fill={ZONE_COLORS[z.points] ?? '#ccc'} stroke="#fffaf0" strokeWidth="3" />
        ))}
        {zones.map((z, i) => {
          const [x, y] = pt(R * 0.84, (z.from + z.to) / 2);
          return z.to - z.from > 1.5 ? (
            <text key={`n${i}`} x={x} y={y} className="wl-zone-num" textAnchor="middle" dominantBaseline="middle">
              {z.points}
            </text>
          ) : null;
        })}
        {/* The shutter: swings down out of sight to show the target. */}
        <g className={`wl-shutter ${open ? 'open' : ''}`}>
          <path d={wedge(0, 100, R + 2)} fill="url(#wl-shutter)" />
          {Array.from({ length: 9 }, (_, i) => {
            const [x, y] = pt(R + 2, (i + 1) * 10);
            return <line key={i} x1={CX} y1={CY} x2={x} y2={y} stroke="rgba(255,255,255,0.07)" strokeWidth="6" />;
          })}
          <path d={wedge(0, 100, R * 0.22)} fill="#0a2a35" />
        </g>
        {/* Tick marks around the rim. */}
        {Array.from({ length: 21 }, (_, i) => {
          const [x1, y1] = pt(R + 2, i * 5);
          const [x2, y2] = pt(R + (i % 2 ? 10 : 14), i * 5);
          return <line key={`t${i}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#c9b3ff" strokeWidth={i % 2 ? 2 : 4} />;
        })}
      </g>

      {ghost != null && <Needle value={ghost} className="ghost" />}
      {needle != null && <Needle value={needle} className={locked ? 'locked' : ''} />}

      {tags.map((m, i) => {
        const [x, y] = pt(R * 0.93, m.value);
        const [tx, ty] = pt(R * (0.76 - m.level * 0.2), m.value);
        return (
          <g key={`m${i}`} className={`wl-marker ${m.mine ? 'mine' : ''} ${m.ready ? 'ready' : ''}`}>
            <line x1={tx} y1={ty} x2={x} y2={y} />
            <circle cx={x} cy={y} r={m.mine ? 20 : 15} />
            {m.name && (
              <text x={tx} y={ty} textAnchor="middle" dominantBaseline="middle">
                {m.ready ? '✓ ' : ''}
                {m.name}
              </text>
            )}
          </g>
        );
      })}

      <circle cx={CX} cy={CY} r="34" className="wl-hub" />
    </svg>
  );
}

function Needle({ value, className = '' }) {
  const [x, y] = pt(R * 0.97, value);
  return (
    <g className={`wl-needle ${className}`}>
      <line x1={CX} y1={CY} x2={x} y2={y} />
      <circle cx={x} cy={y} r="10" />
    </g>
  );
}

// The two ends of the card, under the dial.
export function Ends({ spectrum, className = '' }) {
  if (!spectrum) return null;
  return (
    <div className={`wl-ends ${className}`}>
      <span className="wl-end left">◀ {spectrum.left}</span>
      <span className="wl-end right">{spectrum.right} ▶</span>
    </div>
  );
}
