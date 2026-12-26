// The game closet: a box for every game. On the TV one game is always out, on the shelf on the wall. On a phone, the game
// you tap comes up on a card.
import { useEffect, useRef, useState } from 'react';
import { GAMES, getReady, onTv, picture, smallPicture } from './games.js';
import { wide } from './letters.js';
import Picked from './Picked.jsx';
import { WHEEL_PICTURES, slices } from './wheel.js';

// The TV's closet has six shelves, three on the left and three on the right. On a phone they're all under each other, four
// boxes on a shelf at most, so with more games the closet gets taller.
export const shelvesFor = (n, upright) => (upright ? Math.max(4, Math.ceil(n / 4)) : 6);
// The games over that many shelves, as evenly as it goes: 13 games on 4 shelves is 4, 3, 3 and 3.
export const fill = (games, n) => Array.from({ length: n }, (_, i) => games.slice(Math.ceil((games.length * i) / n), Math.ceil((games.length * (i + 1)) / n)));

// The box next to this one, for the arrow keys on the TV: up and down the same side of the closet, or across.
export function nextTo(rows, id, key) {
  const row = rows.findIndex((games) => games.some((g) => g.id === id));
  const k = rows[row].findIndex((g) => g.id === id);
  if (key === 'ArrowLeft' || key === 'ArrowRight') {
    const across = rows[key === 'ArrowLeft' ? row - 1 : row + 1];
    const canGo = row % 2 === (key === 'ArrowLeft' ? 1 : 0) && across?.length;
    return canGo ? across[Math.min(k, across.length - 1)].id : id;
  }
  const side = rows.filter((_, i) => i % 2 === row % 2).flat();
  const to = side.findIndex((g) => g.id === id) + (key === 'ArrowUp' ? -1 : 1);
  return (side[to] ?? { id }).id;
}

export default function Closet({ upright, out, open, swap, back }) {
  // On the TV another game stands on the wall every time you come home.
  const [first] = useState(() => GAMES[Math.floor(Math.random() * GAMES.length)].id);
  const find = (id) => GAMES.find((g) => g.id === id);
  const game = find(out) ?? (upright ? null : find(first));
  const rows = fill(GAMES, shelvesFor(GAMES.length, upright));
  const card = useRef(null);

  useEffect(() => {
    // On the TV the rest of the pictures come next, once the first screen is there.
    if (upright) return undefined;
    const timer = setTimeout(() => getReady(...GAMES.map(picture), ...WHEEL_PICTURES), 1500);
    return () => clearTimeout(timer);
  }, [upright]);

  useEffect(() => {
    if (upright && game) card.current.focus({ preventScroll: true });
  }, [upright, game]);

  useEffect(() => {
    const onKey = (e) => {
      if (upright) return e.key === 'Escape' && game ? back() : undefined;
      if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) || e.altKey || e.ctrlKey || e.metaKey) return undefined;
      e.preventDefault();
      const id = nextTo(rows, game.id, e.key);
      swap(id);
      return document.getElementById(`box-${id}`)?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const take = (e, g) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return; // opens in a new tab
    if (!upright && g === game) return; // it's out already, so this opens it
    e.preventDefault();
    if (upright) open(g.id);
    else swap(g.id);
  };

  return (
    <div className="hm-closet">
      <div className="hm-stage">
        <h1 className="hm-sign">Family Game Night</h1>
        {rows.map((games, k) => (
          <ul key={k} className="hm-shelf" style={{ '--n': games.length, '--side': k % 2, '--row': Math.floor(k / 2), '--k': Math.min(k, 3) }}>
            {games.map((g) => (
              <li key={g.id}>
                <a
                  id={`box-${g.id}`} className="hm-box" href={onTv(g)} aria-label={g.name} aria-current={(!upright && g === game) || undefined}
                  onClick={(e) => take(e, g)} onPointerEnter={() => getReady(picture(g))}
                  style={{ '--print': g.print, '--color': g.color, '--ink': g.ink, '--wide': wide(g.name) }}
                >
                  <span className="hm-box-lid">
                    <b>{g.name}</b>
                    <img src={smallPicture(g)} alt="" />
                  </span>
                </a>
              </li>
            ))}
          </ul>
        ))}
        <div className="hm-foot">
          <a
            className="hm-drawer" href="#wheel" onPointerEnter={() => getReady(...WHEEL_PICTURES)}
            onClick={(e) => {
              e.preventDefault();
              open('wheel');
            }}
          >
            <span className="hm-drawer-wheel" style={{ '--slices': slices(GAMES) }} />
            <span>
              Can’t decide? <em>Spin the wheel</em>
            </span>
          </a>
        </div>
        {upright && (
          <a className="hm-join-tv" href="/?room=">
            Join a game on the TV
          </a>
        )}
        {upright && game && <div className="hm-shade" onClick={back} />}
        {game && (
          <section
            ref={card} className="hm-picked" style={{ '--color': game.color, '--ink': game.ink, '--wide': wide(game.name) }}
            {...(upright ? { role: 'dialog', 'aria-modal': true, 'aria-label': game.name, tabIndex: -1 } : { 'aria-live': 'polite' })}
          >
            <Picked game={game} upright={upright} />
            {upright && (
              <button type="button" className="hm-put-back" aria-label="Put it back" onClick={back}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
                  <path d="M5 5l14 14M19 5 5 19" />
                </svg>
              </button>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
