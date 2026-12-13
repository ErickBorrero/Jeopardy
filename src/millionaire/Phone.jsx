// What each player's phone shows during Millionaire: Fastest Finger First (tap the
// answers in order), Ask the Audience (vote), and who's in the hot seat.
import { useEffect, useRef, useState } from 'react';
import './millionaire.css';

const LETTERS = ['A', 'B', 'C', 'D'];
const money = (n) => `$${Math.round(n ?? 0).toLocaleString('en-US')}`;

export default function MillionairePhone({ game, send, head }) {
  const p = game.poll;
  const x = game.extra ?? {};
  const [order, setOrder] = useState([]);
  const shownAt = useRef(performance.now());
  useEffect(() => {
    setOrder([]);
    shownAt.current = performance.now();
  }, [p?.id]);

  const answer = (value) => {
    send({ type: 'poll', id: p.id, value, ms: Math.round(performance.now() - shownAt.current) });
    navigator.vibrate?.(40);
  };
  const wrap = (body, cls = '') => (
    <div className={`phone mil-phone ${cls}`}>
      {head}
      {body}
    </div>
  );

  // ---- Fastest Finger First
  if (p?.kind === 'order') {
    if (p.mine) {
      return wrap(
        <>
          <div className="mil-phone-title">⚡ Locked in!</div>
          <ol className="mil-phone-order">
            {p.mine.map((i) => (
              <li key={i}>
                <b>{LETTERS[i]}</b> {p.options[i]}
              </li>
            ))}
          </ol>
          <p className="phone-msg">Watch the TV for the right order</p>
        </>
      );
    }
    if (!p.open) return wrap(<p className="phone-msg">Time's up! Watch the TV</p>);
    const tap = (i) => {
      if (order.includes(i)) return;
      const next = [...order, i];
      setOrder(next);
      if (next.length === p.options.length) answer(next);
    };
    return wrap(
      <>
        <div className="mil-phone-title">⚡ Fastest Finger</div>
        <p className="mil-phone-q">{x.prompt}</p>
        <p className="muted">Tap them in order. It locks in on the last tap.</p>
        <div className="mil-phone-answers">
          {p.options.map((opt, i) => {
            const at = order.indexOf(i);
            return (
              <button key={i} className={`mil-phone-answer ${at >= 0 ? 'chosen' : ''}`} onPointerDown={() => tap(i)}>
                <b>{at >= 0 ? at + 1 : LETTERS[i]}</b> {opt}
              </button>
            );
          })}
        </div>
        <button className="btn small" disabled={!order.length} onClick={() => setOrder(order.slice(0, -1))}>
          ↩ Undo last tap
        </button>
      </>
    );
  }

  // ---- Ask the Audience
  if (p?.kind === 'vote') {
    if (p.excluded) {
      return wrap(
        <>
          <div className="mil-phone-title">💺 You're in the hot seat</div>
          <p className="phone-msg">The audience is voting for you…</p>
        </>
      );
    }
    if (p.mine != null) {
      return wrap(
        <>
          <div className="mil-phone-title">👥 Vote sent</div>
          <p className="phone-msg">
            You picked <b>{LETTERS[p.mine]}: {x.answers?.[p.mine]}</b>
          </p>
        </>
      );
    }
    if (!p.open) return wrap(<p className="phone-msg">Voting closed</p>);
    return wrap(
      <>
        <div className="mil-phone-title">👥 Ask the Audience</div>
        <p className="muted">Help {x.seatName}! What's the right answer?</p>
        <p className="mil-phone-q">{x.question}</p>
        <div className="mil-phone-answers">
          {LETTERS.map((l, i) =>
            p.hidden.includes(i) ? (
              <div key={i} className="mil-phone-answer gone" />
            ) : (
              <button key={i} className="mil-phone-answer" onClick={() => answer(i)}>
                <b>{l}</b> {x.answers?.[i]}
              </button>
            )
          )}
        </div>
      </>
    );
  }

  // ---- watching
  if (game.phase === 'hot' && x.question) {
    const mine = x.seat === game.you;
    const result =
      x.stage === 'right'
        ? '✓ Correct!'
        : x.stage === 'wrong'
          ? `✗ Wrong. ${mine ? 'You leave' : `${x.seatName} leaves`} with ${money(x.winnings)}`
          : x.stage === 'walked'
            ? `🚶 Walked away with ${money(x.winnings)}`
            : x.stage === 'won'
              ? '🏆 MILLIONAIRE!'
              : x.stage === 'final'
                ? 'Final answer…'
                : null;
    return wrap(
      <>
        <div className="mil-phone-title">{mine ? "💺 You're in the hot seat!" : `💺 ${x.seatName}`}</div>
        <p className="phone-msg">Playing for {money(x.playingFor)}</p>
        <p className="mil-phone-q">{x.question}</p>
        <div className="mil-phone-answers">
          {x.answers.map((a, i) =>
            x.hidden.includes(i) ? (
              <div key={i} className="mil-phone-answer gone" />
            ) : (
              <div key={i} className={`mil-phone-answer static ${x.correct === i ? 'right' : ''}`}>
                <b>{LETTERS[i]}</b> {a}
              </div>
            )
          )}
        </div>
        {result && <p className="phone-msg mil-phone-result">{result}</p>}
        {mine && !result && <p className="muted">Tell the host your answer. Lifelines are on the TV.</p>}
      </>,
      mine ? 'mine' : ''
    );
  }

  if (game.phase === 'ff') return wrap(<div className="mil-phone-title">⚡ Fastest Finger First… get ready!</div>);

  const last = x.last;
  return wrap(
    <>
      <div className="mil-phone-title">Who's next in the hot seat?</div>
      {last && (
        <p className="phone-msg">
          {last.name} {last.how === 'walked' ? 'walked away with' : last.how === 'won' ? 'won' : 'left with'} {money(last.amount)}
        </p>
      )}
      <p className="muted">Fastest Finger First happens on your phone. Keep it handy!</p>
    </>
  );
}
