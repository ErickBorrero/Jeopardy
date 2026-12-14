// Pieces shared by the TV, the players' phones and the host remote.
import { useEffect, useState } from 'react';

// Re-render every `ms` while `on`, and return the current time.
export function useNow(ms = 200, on = true, clock = Date.now) {
  const [now, setNow] = useState(clock);
  useEffect(() => {
    if (!on) return undefined;
    const id = setInterval(() => setNow(clock()), ms);
    return () => clearInterval(id);
  }, [ms, on, clock]);
  return on ? now : clock();
}

export const secs = (ms) => {
  const s = Math.ceil(Math.max(0, ms) / 1000);
  return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}`;
};
export const points = (n) => `${Math.round(n ?? 0).toLocaleString('en-US')}`;

// One word of the ladder as letter tiles. word: { text ('HO___'), solved, len }.
// answer: the whole word in faint letters (host remote only). by: who solved it (a team name).
export function Word({ word, state = '', answer, by, onClick, small }) {
  const chars = [...word.text];
  const full = answer ? [...answer] : null;
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag className={`cr-word ${state} ${word.solved ? 'solved' : ''} ${small ? 'small' : ''}`} onClick={onClick} type={onClick ? 'button' : undefined}>
      <span className="cr-tiles">
        {chars.map((ch, i) =>
          ch === ' ' ? (
            <span key={i} className="cr-gap" />
          ) : ch === '·' ? (
            <span key={i} className="cr-tile pad" />
          ) : (
            <span key={i} className={`cr-tile ${ch === '_' ? 'hidden' : ''}`}>
              {ch === '_' ? (full ? <i>{full[i]}</i> : '') : ch}
            </span>
          )
        )}
      </span>
      {by && <span className="cr-by">{by}</span>}
    </Tag>
  );
}

// The whole chain, top to bottom. current: the word being worked on (highlighted).
// mark: { index: 'top' | 'bottom' } arrows on the words a team can pick (classic).
// The word at the end a team isn't working from (tap it to switch): { index: 'top' | 'bottom' }.
export function otherEnd(run) {
  if (run.top == null || run.top < 0 || run.top === run.bottom) return {};
  return run.end === 'bottom' ? { [run.top]: 'top' } : { [run.bottom]: 'bottom' };
}

export function Ladder({ words, current = -1, mark = {}, answers, byName, small, onPick }) {
  return (
    <div className={`cr-ladder ${small ? 'small' : ''}`}>
      {words.map((w, i) => (
        <div className="cr-rung" key={i}>
          {i > 0 && <span className="cr-link" aria-hidden="true" />}
          <Word
            word={w}
            small={small}
            state={`${i === current ? 'current' : ''} ${mark[i] ? `mark ${mark[i]}` : ''}`}
            answer={answers && !w.solved ? answers[i] : null}
            by={byName && w.by != null && w.by >= 0 ? byName(w.by) : null}
            onClick={onPick && mark[i] ? () => onPick(mark[i]) : undefined}
          />
        </div>
      ))}
    </div>
  );
}

// A team's clock in race mode. clock(): the TV's time (phones correct for their own clock).
export function RunClock({ race, run, clock = Date.now, className = '' }) {
  const live = run.doneAt == null && race.pausedAt == null;
  const now = useNow(200, live, clock);
  const t = race.pausedAt ?? now;
  const ms = run.doneAt != null ? run.leftMs ?? 0 : Math.max(0, run.endsAt - Math.max(t, race.startsAt));
  const low = run.doneAt == null && ms <= 10000;
  return <span className={`cr-clock ${low ? 'low' : ''} ${className}`}>{secs(ms)}</span>;
}

// 3, 2, 1 before a race starts.
export function Countdown({ startsAt, pausedAt, clock = Date.now }) {
  const now = useNow(100, true, clock);
  const left = startsAt - (pausedAt ?? now);
  if (left <= 0) return null;
  return (
    <div className="cr-countdown" aria-live="assertive">
      <span key={Math.ceil(left / 1000)}>{Math.ceil(left / 1000)}</span>
    </div>
  );
}
