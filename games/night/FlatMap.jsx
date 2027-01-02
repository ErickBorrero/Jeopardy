// The forest from above, flat: the small map in a corner of a phone, and all there is to see where 3D doesn't work.
import { useEffect, useRef } from 'react';
import { H, W, hides, stones } from './board.js';
import { areaBox } from './game.js';
import { edgesOf } from './edge.js';
import { POND, RING, UNITS, toBoard } from './place.js';

// It's drawn a few times a second, and the light only changes when the lantern moves.
const known = new WeakMap();
const linesOf = (grid) => {
  if (!known.has(grid)) known.set(grid, edgesOf(grid));
  return known.get(grid);
};
const dot = (g, x, y, r, fill, line, wide = 5) => {
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fillStyle = fill;
  g.fill();
  if (!line) return;
  g.lineWidth = wide;
  g.strokeStyle = line;
  g.stroke();
};
// what: { at (the lantern's stone), grid, flies, turn, meet, kids: [{ x, z, yaw, color, frozen, me }], ways, pick,
// heard: the areas where the Seeker hears somebody, areas: how many to tap on, for the raven, decoy: the ones it tapped }
export function drawForest(g, w, h, { at, grid, flies = [], turn = 0, meet, kids = [], ways = [], pick, heard, areas = 0, decoy = [] }) {
  g.setTransform(w / W, 0, 0, h / H, 0, 0);
  g.fillStyle = '#12251d';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#4a4230';
  g.lineWidth = 15;
  g.beginPath();
  stones.forEach((s) => s.nb.forEach((n) => n > s.id && (g.moveTo(s.x, s.y), g.lineTo(stones[n].x, stones[n].y))));
  g.stroke();
  dot(g, POND.x * UNITS, POND.z * UNITS, POND.r * UNITS, '#2f6f9a');
  if (grid) {
    // The lantern's light: round, and brightest in the middle
    g.beginPath();
    linesOf(grid).forEach((line) => line.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)));
    const [x, y] = at == null ? [W / 2, H / 2] : [stones[at].x, stones[at].y];
    const shine = g.createRadialGradient(x, y, 0, x, y, 190);
    shine.addColorStop(0, 'rgba(255,214,130,.95)');
    shine.addColorStop(1, 'rgba(255,170,72,.72)');
    g.fillStyle = shine;
    g.fill('evenodd');
  }
  if (meet != null) dot(g, hides[meet].x, hides[meet].y, hides[meet].r + RING, 'rgba(120,220,255,.35)', '#8fe9ff', 6);
  hides.forEach((o) => dot(g, o.x, o.y, o.r, /oak|pine/.test(o.t) ? '#3f8a55' : o.t === 'mushrooms' ? '#b8573f' : '#7d8590'));
  const area = (a, fill, line, wide = 8) => {
    const o = areaBox(a);
    g.fillStyle = fill;
    g.fillRect(o.x, o.y, o.w, o.h);
    g.lineWidth = wide;
    g.strokeStyle = line;
    g.strokeRect(o.x + wide / 2, o.y + wide / 2, o.w - wide, o.h - wide);
  };
  heard?.forEach((a) => area(a, 'rgba(255,92,120,.32)', '#ff7f96'));
  for (let a = 0; a < areas; a++) {
    const on = decoy.includes(a);
    area(a, on ? 'rgba(170,120,255,.45)' : 'rgba(255,255,255,.05)', on ? '#d3b8ff' : 'rgba(255,255,255,.55)', on ? 12 : 5);
    if (!on) continue;
    const o = areaBox(a);
    g.font = '90px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('🐦‍⬛', o.x + o.w / 2, o.y + o.h / 2);
  }
  flies.forEach((f) => {
    const [x, y] = toBoard(f.x, f.z);
    if (f.gone == null) dot(g, x, y, 12, '#d4ff6a');
    else if (f.gone >= turn - 1) {
      g.beginPath();
      g.arc(x, y, 19, 0, 7);
      g.lineWidth = 5;
      g.strokeStyle = 'rgba(212,255,106,.7)';
      g.stroke();
    }
  });
  if (at != null) dot(g, stones[at].x, stones[at].y, 16, '#fff3d6', '#8a5a18');
  ways.forEach((o) => {
    const [a, b] = [stones[at], stones[o.id]];
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const [x, y] = [a.x + ((b.x - a.x) / d) * 58, a.y + ((b.y - a.y) / d) * 58];
    dot(g, x, y, 24, '#0a111e', o.id === pick ? '#7dff9a' : '#ffc46b');
    g.fillStyle = '#fff';
    g.font = '800 32px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(o.n, x, y + 2);
  });
  [...kids].sort((a, b) => (a.me ? 1 : 0) - (b.me ? 1 : 0)).forEach((k) => {
    const [x, y] = toBoard(k.x, k.z);
    if (k.me) {
      // Which way I'm looking
      g.fillStyle = '#fff';
      g.beginPath();
      [0, 2.5, -2.5].forEach((a, i) => g[i ? 'lineTo' : 'moveTo'](x - Math.sin(k.yaw + a) * (i ? 22 : 44), y - Math.cos(k.yaw + a) * (i ? 22 : 44)));
      g.fill();
    }
    dot(g, x, y, k.me ? 21 : 17, k.frozen ? '#cfe2ff' : k.color, k.frozen ? k.color : '#fff', k.me ? 7 : 4);
  });
}

// get(): what to draw, asked for a few times a second.
export default function FlatMap({ get, className, onClick, label = 'Map' }) {
  const ref = useRef(null);
  const asked = useRef(get);
  asked.current = get;
  useEffect(() => {
    const show = () => {
      const c = ref.current;
      const g = c?.getContext('2d');
      const what = g && asked.current();
      if (!what) return;
      const w = Math.min(1350, Math.max(180, Math.round((c.clientWidth || 300) * Math.min(2, window.devicePixelRatio || 1))));
      if (c.width !== w) Object.assign(c, { width: w, height: Math.round((w * H) / W) });
      drawForest(g, c.width, c.height, what);
    };
    show();
    const id = setInterval(show, 120);
    return () => clearInterval(id);
  }, []);
  return <canvas ref={ref} className={`nt-map ${className ?? ''}`} onClick={onClick} aria-label={label} role="img" />;
}
