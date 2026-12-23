// The 5×5 board, shared by the TV, the phones and the host remote.
//   board:   [{ word, emoji?, sub? }]   sub: a small second line (the English word on a phone in Spanish)
//   shown:   the key for turned-over cards (null for face-down ones; everything at the end)
//   secret:  the whole key, for a spymaster (tints the face-down cards)
//   points:  [{ index, name, mine }] who is pointing where
//   selected: a card picked but not turned over yet (outlined)
//   onTap(i): tap a face-down card
//   revealedBy: the game's revealed map (which cards are turned over)
//   roomy:   bigger words (a phone that's the whole game)
//   over:    the game is over: face-down cards show their key, faded
import { Fragment } from 'react';

export const KEY_ICONS = { r: '🕵️', b: '🕵️', f: '🕵️', n: '🙂', a: '💀' };

// Size the word to the card (cqi = % of the card's width), so long words never break mid-word.
// Wide uppercase letters are about 0.8em, so a word of n letters fits at ~110/n.
const fit = (word, cap) => {
  const n = Math.max(3, ...String(word).split(/\s+/).map((w) => w.length));
  return { fontSize: `${Math.min(cap, 112 / n).toFixed(1)}cqi` };
};

export default function Grid({ board, shown, secret, points = [], selected = null, onTap, revealedBy, over = false, roomy = false, className = '' }) {
  if (!board) return null;
  return (
    <div className={`cn-grid ${className}`}>
      {board.map((c, i) => {
        const up = revealedBy?.[i] ? shown?.[i] ?? null : null; // turned over during play
        const ghost = !up && (over ? shown?.[i] : secret?.[i]);
        const here = points.filter((p) => p.index === i);
        const tappable = Boolean(onTap) && !up && !over;
        return (
          <button
            key={i}
            type="button"
            className={[
              'cn-card',
              up ? `up k-${up}` : '',
              ghost ? `${over ? 'ghost' : 'spy'} k-${ghost}` : '',
              c.emoji ? 'pic' : '',
              selected === i ? 'selected' : '',
              here.some((p) => p.mine) ? 'mine' : '',
              tappable ? 'tappable' : '',
            ].join(' ')}
            onClick={tappable ? () => onTap(i) : undefined}
            disabled={!tappable}
            aria-label={c.word}
          >
            {c.emoji && <span className="cn-emoji">{c.emoji}</span>}
            <span className="cn-word" style={fit(c.word, c.emoji ? 11 : up ? (roomy ? 15 : 9) : roomy ? 21 : 15)}>
              {c.word}
            </span>
            {c.sub && !up && <span className="cn-sub">{c.sub}</span>}
            {up && <span className="cn-cover-icon">{KEY_ICONS[up]}</span>}
            {ghost === 'a' && !up && <span className="cn-spy-icon">💀</span>}
            {here.length > 0 && (
              <span className="cn-points">
                {here.map((p, j) => (
                  <Fragment key={j}>
                    <span className={`cn-point ${p.mine ? 'mine' : ''}`}>{p.name}</span>
                  </Fragment>
                ))}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
