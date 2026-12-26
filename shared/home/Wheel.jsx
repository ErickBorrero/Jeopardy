// The prize wheel, for when nobody can decide: a slice for every game. Spin it, and it picks one.
import { useEffect, useRef, useState } from 'react';
import { playSound } from '../sounds.js';
import { GAMES, getReady, picture, smallPicture } from './games.js';
import { wide } from './letters.js';
import Picked from './Picked.jsx';
import { SPIN_MS, WHEEL_PICTURES, ease, nameOn, pick, pictureOn, slicePath, stopAt } from './wheel.js';

const N = GAMES.length;
const STEP = 360 / N;
const [RIM, SPIN, POINTER, MYSTERY] = WHEEL_PICTURES;
const TICK_MS = 45; // any faster, and the ticks run together

function Face({ upright }) {
  const size = pictureOn(N);
  return (
    <svg viewBox="-440 -440 880 880" aria-hidden="true">
      {GAMES.map((g, k) => {
        const { lines, size: high } = nameOn(g.name, N);
        return (
          <g key={g.id} transform={`rotate(${k * STEP})`} data-game={g.id}>
            <path d={slicePath(N)} fill={g.color} stroke="#ffd45c" strokeWidth="5" />
            {lines.map((line, i) => (
              <text key={line} x="300" y={lines.length > 1 ? (i - 0.5) * 1.1 * high : 0} fill={g.ink} fontSize={high} textAnchor="end" dominantBaseline="central">
                {line}
              </text>
            ))}
            {/* The pointer is on the right on the TV and at the top on a phone. The picture stands upright there. */}
            <image href={smallPicture(g)} x={368 - size / 2} y={-size / 2} width={size} height={size} transform={upright ? 'rotate(90 368 0)' : undefined} />
          </g>
        );
      })}
    </svg>
  );
}

export default function Wheel({ upright, back }) {
  const [won, setWon] = useState(null); // the slice it stopped on
  const [spinning, setSpinning] = useState(false);
  const face = useRef(null);
  const pointer = useRef(null);
  const angle = useRef(0);
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && back();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const turnTo = (deg) => {
    angle.current = deg;
    face.current.style.transform = `rotate(${deg}deg)`;
  };

  function spin() {
    if (spinning) return;
    const k = pick(N, won);
    const from = angle.current;
    const to = stopAt(from, k, N, Math.random() * 0.7 - 0.35);
    getReady(picture(GAMES[k])); // so it's there when the wheel stops
    const stop = () => {
      turnTo(to % 360);
      setWon(k);
      setSpinning(false);
      playSound('wheelStop');
    };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return stop();

    setSpinning(true);
    const start = performance.now();
    const slicesPast = (deg) => Math.floor(deg / STEP + 0.5);
    let past = slicesPast(from);
    let ticked = 0;
    const turn = () => {
      const now = performance.now();
      const t = Math.min(1, (now - start) / SPIN_MS);
      turnTo(from + (to - from) * ease(t));
      if (slicesPast(angle.current) !== past && now - ticked >= TICK_MS) {
        past = slicesPast(angle.current);
        ticked = now;
        playSound('wheelTick');
        pointer.current.animate?.([{ rotate: '7deg' }, { rotate: '0deg' }], 110);
      }
      if (t < 1) frame.current = requestAnimationFrame(turn);
      else stop();
    };
    frame.current = requestAnimationFrame(turn);
  }

  const game = won === null || spinning ? null : GAMES[won];
  return (
    <div className="hm-prize">
      <div className="hm-stage">
        <div className="hm-wheel" onClick={spin}>
          <div className="hm-wheel-turned">
            <div ref={face} className="hm-wheel-face">
              <Face upright={upright} />
            </div>
          </div>
          <img className="hm-wheel-rim" src={RIM} alt="" />
          <div className="hm-wheel-pointer">
            <img ref={pointer} src={POINTER} alt="" />
          </div>
          <button type="button" className="hm-wheel-spin" aria-label="Spin the wheel" aria-disabled={spinning} autoFocus>
            <img src={SPIN} alt="" />
          </button>
        </div>
        <section className="hm-picked" aria-live="polite" style={game && { '--ink': game.ink, '--wide': wide(game.name) }}>
          {game ? (
            <Picked game={game} upright={upright} />
          ) : (
            <>
              <img className="hm-toy" src={MYSTERY} alt="" />
              <div className="hm-about">
                <h2>{spinning ? 'And tonight it’s…' : 'Can’t decide?'}</h2>
                <p>{spinning ? 'Round and round it goes' : 'Press SPIN, and the wheel picks tonight’s game'}</p>
                <div className="hm-play" />
              </div>
            </>
          )}
        </section>
        <a
          className="hm-to-closet" href="/"
          onClick={(e) => {
            if (e.ctrlKey || e.metaKey || e.shiftKey) return;
            e.preventDefault();
            back();
          }}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 4.5 7.5 12l7.5 7.5" />
          </svg>
          Back to the closet
        </a>
      </div>
    </div>
  );
}
