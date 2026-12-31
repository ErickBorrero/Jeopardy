// What happens on the winning screens, on the TV and the phones: ice fogs up the screen and cracks it when the Seeker wins,
// and fireflies fly around when the children win. Both are only drawn on top, so every button still works.
import { useEffect, useRef } from 'react';

const rand = (a, b) => a + Math.random() * (b - a);
const calm = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

// A canvas over the whole screen. begin(ctx, w, h) is called at the start and when the screen changes size, and gives back
// what to draw every frame: (seconds since the last one, seconds since the start) => false when there's nothing left to draw.
function useCanvas(begin) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    let frame = 0;
    const setUp = () => {
      cancelAnimationFrame(frame);
      const w = window.innerWidth;
      const h = window.innerHeight;
      const sharp = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = w * sharp;
      canvas.height = h * sharp;
      ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
      const draw = begin(ctx, w, h);
      const start = performance.now();
      let last = start;
      const next = (now) => {
        const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
        last = now;
        if (draw(dt, Math.max(0, now - start) / 1000) !== false) frame = requestAnimationFrame(next);
      };
      frame = requestAnimationFrame(next);
    };
    setUp();
    window.addEventListener('resize', setUp);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', setUp);
    };
  }, [begin]);
  return ref;
}

// ---------------------------------------------------------------- ice

const GROW = 4.5; // seconds until the last crystal is there

// A spot on the edge of the screen, d along it, and which way is in.
function onEdge(d, w, h) {
  if (d < w) return [d, 0, Math.PI / 2];
  if ((d -= w) < h) return [w, d, Math.PI];
  if ((d -= h) < w) return [d, h, -Math.PI / 2];
  return [0, d - w, 0];
}

// Every needle of the frost: where it is and when it starts to grow. Short feathers, close together along the edges.
function needles(w, h) {
  const size = Math.min(w, h);
  const list = [];
  const grow = (x, y, angle, long, at, wide, depth) => {
    const steps = Math.max(2, Math.round(long / 5));
    const step = long / steps;
    for (let i = 0; i < steps; i++) {
      const to = [x + Math.cos(angle) * step, y + Math.sin(angle) * step];
      const t = at + (i / steps) * (long / size) * 9;
      list.push({ x, y, to, t, wide: wide * (1 - (i / steps) * 0.75), depth });
      [x, y] = to;
      angle += rand(-0.09, 0.09);
      // Ice grows its side needles at 60 degrees.
      if (depth && i > 0) for (const side of [-1, 1]) grow(x, y, angle + (side * Math.PI) / 3, long * (1 - i / steps) * rand(0.16, 0.34), t, wide * 0.55, depth - 1);
    }
  };
  const around = 2 * (w + h);
  const count = Math.round(around / (size * 0.055));
  for (let i = 0; i < count; i++) {
    const [x, y, angle] = onEdge(((i + rand(0, 0.9)) / count) * around, w, h);
    grow(x, y, angle + rand(-0.7, 0.7), size * rand(0.03, 0.13), rand(0, 1.8), rand(0.9, 1.7), 1);
  }
  list.sort((a, b) => a.t - b.t);
  const last = list.at(-1).t;
  return list.map((n) => ({ ...n, t: (n.t / last) * GROW }));
}

// Cracks that shoot in from the edges, as if the screen itself breaks. Wherever it got hit, straight breaks go out like the
// spokes of a wheel, in a few jumps with a rest in between, and shorter ones run across from spoke to spoke.
function cracks(w, h) {
  const size = Math.min(w, h);
  const around = 2 * (w + h);
  const list = [];
  const add = (a, b, t, wide) => list.push({ x: a[0], y: a[1], to: b, t, wide, side: Math.random() < 0.5 ? 1 : -1 });
  const run = (x, y, angle, long, at, wide, split) => {
    const spots = [[x, y, at]];
    let t = at;
    const n = Math.max(2, Math.round(long / (size * 0.075)));
    for (let i = 0; i < n; i++) {
      const step = (long / n) * rand(0.6, 1.4);
      angle += rand(-0.2, 0.2);
      const to = [x + Math.cos(angle) * step, y + Math.sin(angle) * step];
      add([x, y], to, t, wide * (1 - (0.75 * i) / n));
      [x, y] = to;
      t += Math.random() < 0.3 ? rand(0.25, 0.8) : 0.025;
      spots.push([x, y, t]);
      if (split && i > 0 && Math.random() < 0.4) run(x, y, angle + rand(0.35, 0.8) * (Math.random() < 0.5 ? 1 : -1), (long / n) * (n - i) * rand(0.35, 0.7), t, wide * 0.55, false);
    }
    return spots;
  };
  const count = Math.round(Math.max(5, Math.min(7, around / (size * 0.75))));
  const first = rand(0, 1);
  const wide = 2.4 * Math.max(0.75, size / 800);
  for (let i = 0; i < count; i++) {
    const [x, y, angle] = onEdge((((i + first + rand(-0.25, 0.25)) / count + 1) % 1) * around, w, h);
    const at = 0.5 + ((i * 3) % count) * (3.2 / count);
    const spokes = [-1.25, -0.75, -0.25, 0.25, 0.75, 1.25].map((a, k) => run(x, y, angle + a + rand(-0.2, 0.2), size * (k === 2 || k === 3 ? rand(0.28, 0.5) : rand(0.12, 0.32)), at + rand(0, 0.08), wide * rand(0.6, 1), true));
    spokes.slice(1).forEach((b, k) => {
      const a = spokes[k];
      for (let r = 1; r < Math.min(a.length, b.length, 4); r++) if (Math.random() < 0.7) add(a[r], [b[r][0], b[r][1]], Math.max(a[r][2], b[r][2]) + 0.05, wide * 0.45);
    });
  }
  return list.sort((a, b) => a.t - b.t);
}

function ice(ctx, w, h) {
  const frost = needles(w, h);
  const breaks = cracks(w, h);
  const still = calm();
  let [i, j] = [0, 0];
  const line = (from, to, color, wide, dx = 0, dy = 0) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = wide;
    ctx.beginPath();
    ctx.moveTo(from.x + dx, from.y + dy);
    ctx.lineTo(to[0] + dx, to[1] + dy);
    ctx.stroke();
  };
  ctx.lineCap = 'round';
  // What's there stays, so only what's new is drawn.
  return (dt, t) => {
    for (; i < frost.length && (still || frost[i].t <= t); i++) {
      const n = frost[i];
      line(n, n.to, `rgba(222, 242, 255, ${n.depth ? 0.55 : 0.3})`, n.wide);
    }
    for (; j < breaks.length && (still || breaks[j].t <= t); j++) {
      const n = breaks[j];
      // Broken ice: a wide shimmer, a dark gap, and light on one of its sides
      line(n, n.to, 'rgba(190, 228, 255, 0.13)', n.wide * 6);
      line(n, n.to, 'rgba(6, 18, 34, 0.75)', n.wide * 1.3);
      line(n, n.to, 'rgba(245, 252, 255, 0.95)', Math.max(0.7, n.wide * 0.6), n.side * n.wide * 0.6, -n.wide * 0.5);
    }
    return i < frost.length || j < breaks.length;
  };
}

export function Frost() {
  const ref = useCanvas(ice);
  return (
    <div className="nt-frost" aria-hidden="true">
      <i className="fog" />
      <i className="rim" />
      <canvas ref={ref} />
    </div>
  );
}

// ---------------------------------------------------------------- fireflies

const GLOW = ['255, 226, 96', '214, 255, 92', '140, 240, 96']; // yellow to green

function glow(rgb) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const light = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  light.addColorStop(0, 'rgba(255, 255, 235, 1)');
  light.addColorStop(0.14, `rgba(${rgb}, 1)`);
  light.addColorStop(0.38, `rgba(${rgb}, 0.4)`);
  light.addColorStop(1, `rgba(${rgb}, 0)`);
  g.fillStyle = light;
  g.fillRect(0, 0, 64, 64);
  return c;
}

function swarm(ctx, w, h) {
  const lights = GLOW.map(glow);
  const still = calm();
  const big = Math.min(w, h) / 900;
  const flies = Array.from({ length: Math.round(Math.max(22, Math.min(60, (w * h) / 17000))) }, (_, i) => ({
    x: rand(0, w),
    y: rand(0, h),
    way: rand(0, Math.PI * 2),
    turn: 0,
    speed: rand(22, 60) * Math.max(0.7, big),
    size: rand(26, 70) * Math.max(0.75, big),
    blink: rand(0.5, 1.3),
    at: rand(0, 10),
    late: rand(0, 2.5),
    light: lights[i % lights.length],
  }));
  return (dt, t) => {
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    for (const f of flies) {
      if (!still) {
        // They wander, and come back in on the other side.
        f.turn = Math.max(-1.6, Math.min(1.6, f.turn + rand(-5, 5) * dt));
        f.way += f.turn * dt;
        f.x = ((f.x + Math.cos(f.way) * f.speed * dt + w + 100) % (w + 50)) - 50;
        f.y = ((f.y + Math.sin(f.way) * f.speed * 0.8 * dt + h + 100) % (h + 50)) - 50;
      }
      const on = still ? 0.8 : 0.3 + 0.7 * Math.max(0, Math.sin((t + f.at) * f.blink * 2)) ** 0.7;
      ctx.globalAlpha = on * Math.max(0, Math.min(1, still ? 1 : t - f.late));
      ctx.drawImage(f.light, f.x - f.size / 2, f.y - f.size / 2, f.size, f.size);
    }
    return !still;
  };
}

export function Fireflies() {
  return <canvas className="nt-flies" aria-hidden="true" ref={useCanvas(swarm)} />;
}
export default function Ending({ winner }) {
  return winner === 'seeker' ? <Frost /> : <Fireflies />;
}
