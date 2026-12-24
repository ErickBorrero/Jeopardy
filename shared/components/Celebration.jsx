// Confetti and fireworks over the whole screen for the winners.
import { useEffect, useRef } from 'react';
import { playSound } from '../sounds.js';

const COLORS = ['#ffcc33', '#ff5e5e', '#4cd964', '#5ac8fa', '#ffffff', '#c86bff', '#ff9f1c'];
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// Confetti starts right away. The fireworks start when `fireworks` is true (right away
// by default) and keep going for `duration`; their bangs only play for the first `soundFor` ms, at `volume` (0 to 1).
export default function Celebration({ duration = 14000, sound = false, soundFor = duration / 2, volume = 1, fireworks = true }) {
  const ref = useRef(null);
  const fireworksOn = useRef(fireworks);
  fireworksOn.current = fireworks;

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let w = 0;
    let h = 0;
    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const confetti = [];
    const rockets = [];
    const sparks = [];
    const addConfetti = (n, top = -20) => {
      for (let i = 0; i < n; i++) {
        confetti.push({
          x: rand(0, w),
          y: rand(top - h * 0.6, top),
          vx: rand(-40, 40),
          vy: rand(70, 170),
          rot: rand(0, Math.PI * 2),
          spin: rand(-6, 6),
          flip: rand(0, Math.PI * 2),
          size: rand(7, 13),
          color: pick(COLORS),
        });
      }
    };
    const launch = () => {
      const targetY = h * rand(0.12, 0.42);
      rockets.push({ x: w * rand(0.12, 0.88), y: h, vy: -Math.sqrt(2 * 420 * (h - targetY)), color: pick(COLORS) });
    };
    const explode = (x, y, color) => {
      const n = 80;
      for (let i = 0; i < n; i++) {
        const angle = (i / n) * Math.PI * 2 + rand(-0.05, 0.05);
        const speed = rand(110, 330);
        sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1, color: i % 5 ? color : '#fff' });
      }
      if (sound && fwStart != null && performance.now() - fwStart < soundFor) playSound('pop', volume);
    };

    addConfetti(calm ? 50 : 200);
    const start = performance.now();
    let fwStart = null; // when the fireworks began
    let last = start;
    let nextRocket = 0;
    let raf = 0;

    const frame = (t) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      if (fwStart == null && fireworksOn.current) {
        fwStart = t;
        nextRocket = t + 300;
      }
      // Confetti keeps falling while waiting for the fireworks, then for `duration` after they start.
      const running = fwStart == null || t - fwStart < duration;
      ctx.clearRect(0, 0, w, h);

      if (running && fwStart != null && !calm && t >= nextRocket) {
        launch();
        if (Math.random() < 0.35) launch();
        nextRocket = t + rand(450, 1000);
      }
      if (running && !calm && confetti.length < 260) addConfetti(2, -10);

      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.vy += 420 * dt;
        r.y += r.vy * dt;
        ctx.fillStyle = r.color;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 3, 0, Math.PI * 2);
        ctx.fill();
        if (r.vy >= 0) {
          explode(r.x, r.y, r.color);
          rockets.splice(i, 1);
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.vx *= 0.985;
        s.vy = s.vy * 0.985 + 160 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= dt * 0.8;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = s.life;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      for (let i = confetti.length - 1; i >= 0; i--) {
        const c = confetti[i];
        c.flip += dt * 5;
        c.rot += c.spin * dt;
        c.x += (c.vx + Math.sin(c.flip) * 30) * dt;
        c.y += c.vy * dt;
        if (c.y > h + 20) {
          confetti.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.fillStyle = c.color;
        ctx.fillRect((-c.size / 2) * Math.abs(Math.cos(c.flip)), -c.size / 4, c.size * Math.abs(Math.cos(c.flip)), c.size / 2);
        ctx.restore();
      }

      if (running || confetti.length || sparks.length || rockets.length) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [duration, sound, soundFor, volume]);

  return <canvas ref={ref} className="celebration" aria-hidden="true" />;
}
