// Pieces shared by the Bingo TV, phones, host remote and printed cards.
import { HERE } from '../../shared/play.js';
import { itemOf, setOf } from './content.js';
import { PATTERNS } from './game.js';

const LETTERS = ['B', 'I', 'N', 'G', 'O'];

// The picture of a word. Two or three emojis are drawn smaller, so they fit where one does.
export function Picture({ item }) {
  if (item.parts.length === 1) return <span className="bg-emoji">{item.emoji}</span>;
  return (
    <span className={`bg-emoji of-${item.parts.length}`}>
      {item.parts.map((e, i) => (
        <span key={i}>{e}</span>
      ))}
    </span>
  );
}

// One bingo card. cells: 25 item ids (null = free). marks / line: square indexes.
// hint: ids to point out (players with help). onTap(index): makes the squares tappable.
export function Card({ set, cells, marks = [], line = null, hint = null, wrong = null, onTap, number, className = '' }) {
  const s = setOf(set);
  const on = new Set(marks);
  const won = new Set(line ?? []);
  return (
    <div className={`bg-card-wrap ${className}`} data-set={set}>
      <div className={`bg-card ${s.columns ? 'numbers' : 'pictures'}`}>
        <div className="bg-card-head" aria-hidden="true">
          {LETTERS.map((l, i) => (
            <span key={l} className={`bg-col-${i}`}>
              {l}
            </span>
          ))}
        </div>
        <div className="bg-cells">
          {cells.map((id, i) => {
            const item = id && itemOf(set, id);
            const marked = !id || on.has(i);
            const Tag = onTap ? 'button' : 'div';
            const cls = ['bg-cell', marked && 'marked', won.has(i) && 'won', !id && 'free', hint?.has(id) && !marked && 'hint', wrong === i && 'wrong'].filter(Boolean).join(' ');
            return (
              <Tag key={i} className={cls} type={onTap ? 'button' : undefined} onClick={onTap ? () => onTap(i) : undefined} aria-pressed={onTap ? marked : undefined}>
                {!id ? (
                  <>
                    <span className="bg-emoji">{s.free}</span>
                    <small>FREE</small>
                  </>
                ) : item?.emoji ? (
                  <>
                    <Picture item={item} />
                    <small>{item.name}</small>
                  </>
                ) : (
                  <b>{item?.name}</b>
                )}
              </Tag>
            );
          })}
        </div>
        {number != null && <div className="bg-card-no">Card {number}</div>}
      </div>
    </div>
  );
}

// The ball (or picture) that was just called.
export function Ball({ set, id, className = '' }) {
  const item = itemOf(set, id);
  if (!item) return null;
  return item.emoji ? (
    <div className={`bg-call picture ${className}`}>
      <Picture item={item} />
      <b>{item.name}</b>
    </div>
  ) : (
    <div className={`bg-call ball bg-col-${item.col} ${className}`}>
      <span>
        <small>{item.letter}</small>
        <b>{item.name}</b>
      </span>
    </div>
  );
}

// A call in a few letters, for lists: "B 7" or "🦆 Duck".
export function callText(set, id) {
  const item = itemOf(set, id);
  if (!item) return '';
  return item.emoji ? `${item.emoji} ${item.name}` : `${item.letter} ${item.name}`;
}

// A little picture of what you need to win.
export function PatternIcon({ pattern }) {
  const show = new Set(PATTERNS[pattern]?.show);
  return (
    <span className="bg-pattern" aria-hidden="true">
      {Array.from({ length: 25 }, (_, i) => (
        <i key={i} className={show.has(i) ? 'on' : ''} />
      ))}
    </span>
  );
}

export const medal = (place) => ['🥇', '🥈', '🥉'][place] ?? '🏅';

export function howTo({ set, pattern, places, everyone, paper, help }) {
  const p = PATTERNS[pattern];
  const thing = set === 'classic' ? 'number' : 'picture';
  return {
    title: 'How to play Bingo',
    tagline: `Tonight: ${p.name}. ${p.text}.`,
    steps: [
      { icon: '📱', title: 'Your card', text: HERE ? 'You and the computer players each have a different card. The middle square is free.' : `Everyone has a different card${paper ? ', on their phone or on paper' : ' on their phone'}. The middle square is free.` },
      { icon: '📣', title: 'Listen for the call', text: HERE ? `One ${thing} is called at a time. The last few stay at the top.` : `The TV calls one ${thing} at a time, and they stay lit up on the TV.` },
      { icon: '👆', title: 'Got it? Mark it!', text: `If the ${thing} is on your card, tap it. Keep up: you have to spot it yourself!` },
      { icon: '🎉', title: 'Shout BINGO!', text: `${p.text}? Hit the BINGO button${paper ? ', or shout if you have a paper card' : ''}. The first one to call it gets the win.` },
    ],
    tips: [
      ...(everyone ? ['We keep playing until everyone has a BINGO.'] : places > 1 ? [`We keep playing until there's a ${places === 2 ? '2nd' : '2nd and a 3rd'} place.`] : []),
      `Tapping a square that hasn't been called freezes your card for a few seconds.`,
      'Missed one? ' + (HERE ? 'You can still mark it later.' : 'Check the TV and mark it late. It still counts.'),
      ...(help ? ["Players with help see their called squares glow, and they don't get frozen."] : []),
    ],
  };
}

// Automatic calls: on or off, and how long between them.
export function AutoPicker({ auto, choices, onChange }) {
  return (
    <div className="bg-auto">
      <button type="button" className={`btn small ${auto.on ? 'primary' : ''}`} aria-pressed={auto.on} onClick={() => onChange({ on: !auto.on })}>
        {auto.on ? '⏱ Automatic calls on' : '⏱ Automatic calls off'}
      </button>
      <label>
        every{' '}
        <select value={auto.secs} onChange={(e) => onChange({ secs: Number(e.target.value) })} aria-label="Seconds between calls">
          {choices.map((n) => (
            <option key={n} value={n}>
              {n} seconds
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
