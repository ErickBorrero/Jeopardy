// Pieces shared by the TV, the players' phones and the host remote. (Nothing here may import
// words.js: the word list is big, and the phones don't need it.)
import { useEffect, useRef, useState } from 'react';
import { secs, useNow } from '../../shared/time.js';

export const points = (n) => Math.round(n ?? 0).toLocaleString('en-US').replace('-', '−');
export const signed = (n) => `${n > 0 ? '+' : ''}${points(n)}`;
export const steps = (n) => `${n} step${n === 1 ? '' : 's'}`;
export const nth = (i) => ['1st', '2nd', '3rd', '4th', '5th'][i];
export const COLORS = ['#ff9f5a', '#5cc8ff', '#c79bff', '#ffd84d', '#ff8fb8', '#7fe0b0', '#ff5f57', '#6d8bff', '#b9e04a', '#f2f2f2', '#cf8f52', '#22c3c3'];
export const colorOf = (i) => COLORS[(i ?? 0) % COLORS.length];

const listed = (names) => (names.length > 2 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names.join(' and '));

// Why a word didn't count.
export function whyNot(last) {
  const w = last?.word;
  return {
    unknown: `${w} isn’t in the word list`,
    used: `${w} was already used`,
    letters: 'Change exactly one letter',
    same: 'That’s the same word',
  }[last?.why];
}

// What just happened in Take turns, for the TV and the phones, with the points it brought or cost. me: whose phone this is.
export function Said({ last, name, me = null }) {
  if (!last) return <div className="ld-said" role="status" />;
  const mine = me != null && last.team === me;
  const who = mine ? 'You' : name(last.team);
  const [cls, text] = last.why
    ? ['bad', `✗ ${whyNot(last)}`]
    : last.hint
      ? ['hint', `💡 ${mine ? 'Change' : `${who}: change`} the ${nth(last.at)} letter`]
      : last.pass
        ? ['', `${who} passed`]
        : last.time
          ? ['bad', `⏰ ${who} ran out of time`]
          : last.pts === 0
            ? ['', `${who} played ${last.word}. It’s no closer, so no points.`]
            : ['ok', `${who} played ${last.word}`];
  return (
    <div className={`ld-said ${cls}`} role="status" key={last.id}>
      {text}
      {last.pts ? <Plus n={last.pts} /> : null}
    </div>
  );
}
// Points as they're earned (+50), or paid for a hint (−20).
export const Plus = ({ n }) => <b className={`ld-plus ${n < 0 ? 'off' : ''}`}>{signed(n)}</b>;

// What everybody got on a ladder in Take turns, the most first. (Not for a game saved before every word scored.)
export function Earned({ r, name }) {
  const list = (r.earned ?? []).map((n, i) => ({ n, i })).filter((x) => x.n);
  if (!list.length) return null;
  return (
    <ul className="ld-earned" aria-label="Points on this ladder">
      {list
        .sort((a, b) => b.n - a.n)
        .map(({ n, i }) => (
          <li key={i} style={{ '--who': colorOf(i) }}>
            {name(i)} <Plus n={n} />
          </li>
        ))}
    </ul>
  );
}

// A word as letter tiles. to: the last word, to show which letters are already right. was: the word
// before it, so the letter that changed flips over. hint: the letter to change next.
export function Word({ word, to, was, hint = null, size = '', className = '' }) {
  return (
    <span className={`ld-word ${size} ${className}`} aria-label={word}>
      {[...word].map((ch, i) => (
        <span key={`${i}-${was && was[i] !== ch ? word : ''}`} aria-hidden="true" className={`ld-tile ${to && to[i] === ch ? 'right' : ''} ${was && was[i] !== ch ? 'new' : ''} ${i === hint ? 'hint' : ''}`}>
          {ch}
        </span>
      ))}
    </span>
  );
}

// A word nobody else may see yet: which letters are right, without the letters.
export function Masked({ marks, size = '' }) {
  return (
    <span className={`ld-word ${size}`} aria-label={`${marks.filter(Boolean).length} of ${marks.length} letters right`}>
      {marks.map((ok, i) => (
        <span key={i} aria-hidden="true" className={`ld-tile hidden ${ok ? 'right' : ''}`}>
          {ok ? '✓' : ''}
        </span>
      ))}
    </span>
  );
}

// The stars of a finished solo ladder. They pop up one by one; the TV plays a ding with each (LadderApp.jsx, STARS_AT).
export function Stars({ n }) {
  return (
    <p className="ld-stars" role="img" aria-label={`${n} star${n === 1 ? '' : 's'}`}>
      {Array.from({ length: n }, (_, i) => (
        <span key={i} style={{ '--n': i }}>
          ⭐
        </span>
      ))}
    </p>
  );
}

// The words played so far, in order. words: [{ w, by, pts }]. The small one also says what each word earned.
export function Trail({ words, to, name, size = 'small' }) {
  return (
    <ol className={`ld-trail ${size}`}>
      {words.map((x, i) => (
        <li key={`${i}-${x.w}`} style={x.by != null ? { '--who': colorOf(x.by) } : undefined} className={x.by != null ? 'by' : ''} title={x.by != null ? name?.(x.by) : undefined}>
          <Word word={x.w} to={to} size={size} />
          {size === 'small' && x.pts > 0 && <small className="ld-pts">+{x.pts}</small>}
        </li>
      ))}
    </ol>
  );
}

export function Clock({ endsAt, startsAt = 0, pausedAt, clock = Date.now, className = '' }) {
  const now = useNow(200, endsAt != null && pausedAt == null, clock);
  if (endsAt == null) return null;
  const ms = Math.max(0, endsAt - Math.max(pausedAt ?? now, startsAt));
  return <span className={`ld-clock ${ms <= 10000 ? 'low' : ''} ${className}`}>{secs(ms)}</span>;
}

// 3, 2, 1 before a ladder starts.
export function Countdown({ startsAt, pausedAt, clock = Date.now }) {
  const now = useNow(100, true, clock);
  const left = startsAt - (pausedAt ?? now);
  if (left <= 0) return null;
  const n = Math.ceil(left / 1000);
  return (
    <div className="ld-countdown" aria-live="assertive">
      <span key={n}>{n}</span>
    </div>
  );
}

const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

// Change one letter: tap the tile, tap the new letter, play it. It can only ever change one, so
// that rule looks after itself.
// keys: also listen to a real keyboard (the TV's). hint: the tile to change, or 'back'.
export function LetterPicker({ word, to, onPlay, disabled = false, hint = null, keys = false, nudge = null }) {
  const [at, setAt] = useState(null);
  const [ch, setCh] = useState(null);
  const [ask, setAsk] = useState(0); // a letter was tapped before a tile
  useEffect(() => {
    setAt(null);
    setCh(null);
  }, [word]);
  useEffect(() => {
    if (Number.isInteger(hint)) {
      setAt(hint);
      setCh(null);
    }
  }, [hint]);

  const next = at != null && ch ? word.slice(0, at) + ch + word.slice(at + 1) : null;
  const pick = (i) => {
    if (i !== at) setCh(null);
    setAt(i);
    setAsk(0);
  };
  const letter = (c) => {
    if (at == null) return setAsk((n) => n + 1);
    setCh(c === word[at] ? null : c);
  };
  const play = () => next && !disabled && onPlay(next);

  const live = useRef({});
  live.current = { at, letter, pick, play, disabled };
  useEffect(() => {
    if (!keys) return undefined;
    const onKey = (e) => {
      const l = live.current;
      if (l.disabled || e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input, textarea, select') || document.querySelector('.overlay')) return;
      if (/^[a-z]$/i.test(e.key)) l.letter(e.key.toUpperCase());
      else if (e.key === 'ArrowRight') l.pick(l.at == null ? 0 : (l.at + 1) % word.length);
      else if (e.key === 'ArrowLeft') l.pick(l.at == null ? word.length - 1 : (l.at + word.length - 1) % word.length);
      else if (e.key === 'Backspace' || e.key === 'Escape') setCh(null);
      else if (e.key === 'Enter') l.play();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [keys, word]);

  return (
    <div className={`ld-picker ${disabled ? 'off' : ''}`}>
      <div className={`ld-word big ld-pick ${nudge != null ? 'shake' : ''}`} key={nudge ?? 'word'} role="group" aria-label={`Change one letter of ${word}`}>
        {[...word].map((c, i) => (
          <button
            type="button"
            key={i}
            className={`ld-tile ${i === hint ? 'hint' : ''} ${i === at ? 'at' : ''} ${i === at && ch ? 'changed' : ''} ${to[i] === (i === at && ch ? ch : c) ? 'right' : ''} ${ask && at == null ? 'ask' : ''}`}
            onClick={() => pick(i)}
            disabled={disabled}
            aria-pressed={i === at}
            aria-label={`Letter ${i + 1}: ${c}`}
          >
            {i === at && ch ? ch : c}
          </button>
        ))}
      </div>
      <p className="ld-picker-tip" role="status">
        {hint === 'back' ? 'No way on from here. Take a step back.' : at == null ? (ask ? 'First tap the letter you want to change' : 'Tap the letter to change') : ch ? `${word} → ${next}` : `Pick a new letter for ${word[at]}`}
      </p>
      <div className="ld-keys">
        {ROWS.map((row) => (
          <div className="ld-keyrow" key={row}>
            {[...row].map((c) => (
              <button type="button" key={c} className={`ld-key ${c === ch ? 'on' : ''}`} onClick={() => letter(c)} disabled={disabled || (at != null && word[at] === c)}>
                {c}
              </button>
            ))}
          </div>
        ))}
      </div>
      <button type="button" className="btn primary ld-play" onClick={play} disabled={disabled || !next}>
        {next ? `Play ${next}` : 'Play'}
      </button>
    </div>
  );
}

// How a ladder ended, in a sentence. r: game.result
export function resultTitle(r, mode, name) {
  if (r.reason === 'win') {
    if (mode === 'solo') return r.stars === 3 ? 'The shortest way!' : 'You made it!';
    return `${name(r.team)} ${mode === 'race' ? 'got there first' : 'finished it'}!`;
  }
  return { stuck: 'Dead end!', limit: 'That ladder never ends!', passes: 'Everybody passed', time: 'Time’s up!', stopped: 'On to the next one' }[r.reason];
}
export function resultNote(r, mode) {
  if (r.reason === 'win') return mode === 'solo' ? `${steps(r.steps)} · ${secs(r.ms)}` : `${signed(r.points)} points${mode === 'turns' ? ' for the last word' : ''} · ${steps(r.steps)}`;
  // In Take turns the words that got closer have scored already.
  const kept = r.earned?.some((n) => n > 0);
  if (r.reason === 'stuck') return `There’s no way left to the last word${kept ? '. The points so far stay' : ', so nobody scores'}.`;
  return kept ? 'Nobody finished it, but the points so far stay.' : 'Nobody scores this one.';
}
// Level at the top after somebody reached the goal. tied: which players.
export const tiedNote = (tied, name) => `${listed(tied.map(name))} are level at the top, so one more ladder decides it!`;
