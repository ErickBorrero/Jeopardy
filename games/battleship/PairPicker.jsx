// Setup for teams of two: who's with who. Phones sit down in pairs as they join. Tap two people to swap them, or shuffle.
import { useEffect, useState } from 'react';
import { MAX_SIDES, PAIR, shuffleSeats, swapSeats, takeSeats } from './game.js';
import { removePhone } from '../../shared/phones/host.js';

// The seats, kept up to date with the phones that are here.
export function useSeats(phones) {
  const [kept, setSeats] = useState([]);
  const seats = takeSeats(kept, phones);
  const now = seats.join('|');
  useEffect(() => {
    if (kept.join('|') !== now) setSeats(seats);
  }, [now]); // eslint-disable-line react-hooks/exhaustive-deps
  return [seats, setSeats];
}

// captains: the computer's fleets. onCaptains(how many)
export default function PairPicker({ seats, onSeats, phones, colors, captains, canRemove, canAdd, onCaptains }) {
  const [picked, setPicked] = useState(null); // the seat of whoever is about to move
  const at = (k) => phones.find((n) => n.trim().toLowerCase() === seats[k]);
  const pairs = Array.from({ length: MAX_SIDES }, (_, i) => [i * PAIR, i * PAIR + 1]);
  const used = pairs.filter((p) => p.some(at));
  // While somebody is moving there's an empty pair too, for whoever wants to play alone.
  const empty = picked != null && at(picked) ? pairs.find((p) => !p.some((k) => seats[k])) : null;
  const watching = phones.filter((n) => !seats.includes(n.trim().toLowerCase()));
  const tap = (k) => {
    if (picked == null || !at(picked)) return at(k) && setPicked(k);
    if (k !== picked) onSeats(swapSeats(seats, picked, k));
    setPicked(null);
  };
  if (!phones.length) return null;
  const moving = picked != null && at(picked);
  return (
    <div className="bs-pairs">
      {(empty ? [...used, empty] : used).map((p, i) => (
        <div className="bs-pair" key={p[0]} style={{ '--me': used[i] ? colors[i] : undefined }}>
          <i className="bs-dot" />
          {p.map((k) => {
            const name = at(k);
            return name ? (
              <span className="bs-seat" key={k}>
                <button type="button" className={`team-chip ${picked === k ? 'on' : ''}`} aria-pressed={picked === k} onClick={() => tap(k)}>
                  📱 {name}
                </button>
                <button type="button" className="btn small" onClick={() => { removePhone(name); onSeats(seats.map((x, j) => (j === k ? null : x))); }} aria-label={`Remove ${name}`}>
                  ✕
                </button>
              </span>
            ) : (
              <button type="button" className="bs-seat free" key={k} disabled={!moving} onClick={() => tap(k)}>
                {moving ? `Move ${at(picked)} here` : 'no partner yet'}
              </button>
            );
          })}
        </div>
      ))}
      {captains.map((x, i) => (
        <div className="bs-pair" key={x.name} style={{ '--me': colors[used.length + i] }}>
          <i className="bs-dot" />
          <span className="bs-seat">{x.name}</span>
          {canRemove && (
            <button type="button" className="btn small" onClick={() => onCaptains(captains.length - 1)} aria-label={`Remove ${x.name}`}>
              ✕
            </button>
          )}
        </div>
      ))}
      <div className="row">
        {phones.length > 2 && (
          <button type="button" className="btn small" onClick={() => { setPicked(null); onSeats(shuffleSeats(phones)); }}>
            🔀 Shuffle the pairs
          </button>
        )}
        {canAdd && (
          <button type="button" className="btn small" onClick={() => onCaptains(captains.length + 1)}>
            + Add a computer captain
          </button>
        )}
      </div>
      <p className="muted">
        {moving ? `Now tap who ${at(picked)} should trade places with.` : phones.length > 2 ? 'Tap two people to swap them.' : ''}
        {watching.length > 0 && ` ${watching.join(', ')} ${watching.length > 1 ? 'are' : 'is'} watching: there’s room for ${MAX_SIDES * PAIR}.`}
      </p>
    </div>
  );
}
