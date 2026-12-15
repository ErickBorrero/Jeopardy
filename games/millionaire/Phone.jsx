// What each player's phone shows during Millionaire: Fastest Finger First (tap the
// answers in order), Ask the Audience (vote), and who's in the hot seat.
import { useEffect, useRef, useState } from 'react';
import './millionaire.css';

const LETTERS = ['A', 'B', 'C', 'D'];
const FF_EN = {
  locked: '⚡ Locked in!',
  watch: 'Watch the TV for the right order',
  timeUp: "Time's up! Watch the TV",
  how: 'Tap them in order. It locks in on the last tap.',
  undo: '↩ Undo last tap',
};
const FF_ES = {
  locked: '⚡ ¡Listo!',
  watch: 'Mira la tele para ver el orden correcto',
  timeUp: '¡Se acabó el tiempo! Mira la tele',
  how: 'Tócalos en orden. Se guarda con el último toque.',
  undo: '↩ Deshacer el último toque',
};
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
  const player = (action, arg) => {
    send({ type: 'player', action, arg });
    navigator.vibrate?.(30);
  };
  const wrap = (body, cls = '') => (
    <div className={`phone mil-phone ${cls}`}>
      {head}
      {body}
    </div>
  );

  // ---- Fastest Finger First (in Spanish for players on the Spanish questions)
  if (p?.kind === 'order') {
    const t = p.lang === 'es' ? FF_ES : FF_EN;
    if (p.mine) {
      return wrap(
        <>
          <div className="mil-phone-title">{t.locked}</div>
          <ol className="mil-phone-order">
            {p.mine.map((i) => (
              <li key={i}>
                <b>{LETTERS[i]}</b> {p.options[i]}
              </li>
            ))}
          </ol>
          <p className="phone-msg">{t.watch}</p>
        </>
      );
    }
    if (!p.open) return wrap(<p className="phone-msg">{t.timeUp}</p>);
    const tap = (i) => {
      if (order.includes(i)) return;
      const next = [...order, i];
      setOrder(next);
      if (next.length === p.options.length) answer(next);
    };
    return wrap(
      <>
        <div className="mil-phone-title">⚡ Fastest Finger</div>
        <p className="mil-phone-q">{p.prompt ?? x.prompt}</p>
        <p className="muted">{t.how}</p>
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
          {t.undo}
        </button>
      </>
    );
  }

  // ---- Ask the Audience
  if (p?.kind === 'vote') {
    if (p.excluded) {
      return wrap(
        <>
          <div className="mil-phone-title">💺 {x.teams ? 'Your team is' : "You're"} in the hot seat</div>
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
          ? `✗ Wrong. ${mine ? (x.teams ? 'Your team leaves' : 'You leave') : `${x.seatName} leaves`} with ${money(x.winnings)}`
          : x.stage === 'walked'
            ? `🚶 Walked away with ${money(x.winnings)}`
            : x.stage === 'won'
              ? '🏆 MILLIONAIRE!'
              : x.stage === 'final'
                ? mine
                  ? `Locked in: ${LETTERS[x.selected]}. Waiting for the host…`
                  : 'Final answer…'
                : null;
    return wrap(
      <>
        <div className="mil-phone-title">
          {mine ? (x.teams ? `💺 Your team is in the hot seat!` : "💺 You're in the hot seat!") : `💺 ${x.seatName}`}
        </div>
        {mine && x.teams && x.stage === 'ask' && <p className="muted">Talk it over. Anyone on your team can lock it in.</p>}
        <p className="phone-msg">Playing for {money(x.playingFor)}</p>
        <p className="mil-phone-q">{x.question}</p>
        <div className="mil-phone-answers">
          {x.answers.map((a, i) =>
            x.hidden.includes(i) ? (
              <div key={i} className="mil-phone-answer gone" />
            ) : mine && x.stage === 'ask' ? (
              <button
                key={i}
                className={`mil-phone-answer ${x.selected === i ? 'chosen' : ''}`}
                onClick={() => player('select', i)}
              >
                <b>{LETTERS[i]}</b> {a}
              </button>
            ) : (
              <div
                key={i}
                className={`mil-phone-answer static ${x.correct === i ? 'right' : x.selected === i ? (x.stage === 'final' ? 'chosen locked' : 'chosen') : ''}`}
              >
                <b>{LETTERS[i]}</b> {a}
              </div>
            )
          )}
        </div>
        {result && <p className="phone-msg mil-phone-result">{result}</p>}
        {mine && x.stage === 'ask' && (
          <button
            className="btn primary mil-phone-final"
            disabled={x.selected == null}
            onClick={() => player('final', x.selected)}
          >
            {x.selected == null ? 'Tap your answer' : `Final answer: ${LETTERS[x.selected]}`}
          </button>
        )}
        {mine && x.stage === 'ask' && <p className="muted">Want a lifeline or to walk away? Ask the host.</p>}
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
      <p className="muted">
        {x.teams
          ? "Fastest Finger First happens on your phone. Your team's fastest correct answer counts!"
          : 'Fastest Finger First happens on your phone. Keep it handy!'}
      </p>
    </>
  );
}
