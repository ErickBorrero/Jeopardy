// What each player's phone shows during Millionaire: Fastest Finger First (tap the
// answers in order), Ask the Audience (vote), and who's in the hot seat.
import { useEffect, useRef, useState } from 'react';
import './millionaire.css';

const LETTERS = ['A', 'B', 'C', 'D'];
export const TEXT = {
  en: {
    locked: '⚡ Locked in!',
    watch: 'Watch the TV for the right order',
    timeUp: "Time's up! Watch the TV",
    how: 'Tap them in order. It locks in on the last tap.',
    undo: '↩ Undo last tap',
    fastest: '⚡ Fastest Finger',
    fastestReady: '⚡ Fastest Finger First… get ready!',
    audience: '👥 Ask the Audience',
    help: (n) => `Help ${n}! What's the right answer?`,
    voting: 'The audience is voting for you…',
    voteSent: '👥 Vote sent',
    picked: 'You picked',
    closed: 'Voting closed',
    seat: "💺 You're in the hot seat",
    teamSeat: '💺 Your team is in the hot seat',
    talk: 'Talk it over. Anyone on your team can lock it in.',
    playingFor: (m) => `Playing for ${m}`,
    correct: '✓ Correct!',
    youLeave: (m) => `✗ Wrong. You leave with ${m}`,
    teamLeaves: (m) => `✗ Wrong. Your team leaves with ${m}`,
    leaves: (n, m) => `✗ Wrong. ${n} leaves with ${m}`,
    walked: (m) => `🚶 Walked away with ${m}`,
    won: '🏆 MILLIONAIRE!',
    lockedIn: (l) => `Locked in: ${l}. Waiting for the host…`,
    finalWait: 'Final answer…',
    tap: 'Tap your answer',
    final: (l) => `Final answer: ${l}`,
    lifeline: 'Want a lifeline or to walk away? Ask the host.',
    next: "Who's next in the hot seat?",
    last: { walked: 'walked away with', won: 'won', left: 'left with' },
    ffTeams: "Fastest Finger First happens on your phone. Your team's fastest correct answer counts!",
    ff: 'Fastest Finger First happens on your phone. Keep it handy!',
  },
  es: {
    locked: '⚡ ¡Listo!',
    watch: 'Mira la tele para ver el orden correcto',
    timeUp: '¡Se acabó el tiempo! Mira la tele',
    how: 'Tócalos en orden. Se guarda con el último toque.',
    undo: '↩ Deshacer el último toque',
    fastest: '⚡ El dedo más rápido',
    fastestReady: '⚡ El dedo más rápido… ¡prepárate!',
    audience: '👥 Pregunta al público',
    help: (n) => `¡Ayuda a ${n}! ¿Cuál es la respuesta correcta?`,
    voting: 'El público está votando por ti…',
    voteSent: '👥 Voto enviado',
    picked: 'Elegiste',
    closed: 'Se cerró la votación',
    seat: '💺 ¡Estás en la silla caliente!',
    teamSeat: '💺 ¡Tu equipo está en la silla caliente!',
    talk: 'Platíquenlo. Cualquiera de tu equipo puede confirmarla.',
    playingFor: (m) => `Jugando por ${m}`,
    correct: '✓ ¡Correcto!',
    youLeave: (m) => `✗ Incorrecto. Te vas con ${m}`,
    teamLeaves: (m) => `✗ Incorrecto. Tu equipo se va con ${m}`,
    leaves: (n, m) => `✗ Incorrecto. ${n} se va con ${m}`,
    walked: (m) => `🚶 Se retiró con ${m}`,
    won: '🏆 ¡MILLONARIO!',
    lockedIn: (l) => `Respuesta ${l} confirmada. Esperando al presentador…`,
    finalWait: 'Respuesta final…',
    tap: 'Toca tu respuesta',
    final: (l) => `Respuesta final: ${l}`,
    lifeline: '¿Quieres un comodín o retirarte? Díselo al presentador.',
    next: '¿Quién sigue en la silla caliente?',
    last: { walked: 'se retiró con', won: 'ganó', left: 'se fue con' },
    ffTeams: 'El dedo más rápido se juega en tu teléfono. ¡Cuenta la respuesta correcta más rápida de tu equipo!',
    ff: 'El dedo más rápido se juega en tu teléfono. ¡Tenlo a la mano!',
  },
};
const money = (n) => `$${Math.round(n ?? 0).toLocaleString('en-US')}`;

// es: this phone is in Spanish. The questions come along in both languages, answers in the same order.
export default function MillionairePhone({ game, send, head, es = false }) {
  const p = game.poll;
  const raw = game.extra ?? {};
  const x = es && raw.es ? { ...raw, question: raw.es.question, answers: raw.es.answers } : raw;
  const t = TEXT[es ? 'es' : 'en'];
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

  // ---- Fastest Finger First
  if (p?.kind === 'order') {
    const options = (es && p.es?.options) || p.options;
    const prompt = (es && p.es?.prompt) || (p.prompt ?? x.prompt);
    if (p.mine) {
      return wrap(
        <>
          <div className="mil-phone-title">{t.locked}</div>
          <ol className="mil-phone-order">
            {p.mine.map((i) => (
              <li key={i}>
                <b>{LETTERS[i]}</b> {options[i]}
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
        <div className="mil-phone-title">{t.fastest}</div>
        <p className="mil-phone-q">{prompt}</p>
        <p className="muted">{t.how}</p>
        <div className="mil-phone-answers">
          {options.map((opt, i) => {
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
          <div className="mil-phone-title">{x.teams ? t.teamSeat : t.seat}</div>
          <p className="phone-msg">{t.voting}</p>
        </>
      );
    }
    if (p.mine != null) {
      return wrap(
        <>
          <div className="mil-phone-title">{t.voteSent}</div>
          <p className="phone-msg">
            {t.picked} <b>{LETTERS[p.mine]}: {x.answers?.[p.mine]}</b>
          </p>
        </>
      );
    }
    if (!p.open) return wrap(<p className="phone-msg">{t.closed}</p>);
    return wrap(
      <>
        <div className="mil-phone-title">{t.audience}</div>
        <p className="muted">{t.help(x.seatName)}</p>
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
    const m = money(x.winnings);
    const result = {
      right: t.correct,
      wrong: mine ? (x.teams ? t.teamLeaves(m) : t.youLeave(m)) : t.leaves(x.seatName, m),
      walked: t.walked(m),
      won: t.won,
      final: mine ? t.lockedIn(LETTERS[x.selected]) : t.finalWait,
    }[x.stage];
    return wrap(
      <>
        <div className="mil-phone-title">
          {mine ? (x.teams ? t.teamSeat : t.seat) : `💺 ${x.seatName}`}
        </div>
        {mine && x.teams && x.stage === 'ask' && <p className="muted">{t.talk}</p>}
        <p className="phone-msg">{t.playingFor(money(x.playingFor))}</p>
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
            {x.selected == null ? t.tap : t.final(LETTERS[x.selected])}
          </button>
        )}
        {mine && x.stage === 'ask' && <p className="muted">{t.lifeline}</p>}
      </>,
      mine ? 'mine' : ''
    );
  }

  if (game.phase === 'ff') return wrap(<div className="mil-phone-title">{t.fastestReady}</div>);

  const last = x.last;
  return wrap(
    <>
      <div className="mil-phone-title">{t.next}</div>
      {last && (
        <p className="phone-msg">
          {last.name} {t.last[last.how] ?? t.last.left} {money(last.amount)}
        </p>
      )}
      <p className="muted">
        {x.teams ? t.ffTeams : t.ff}
      </p>
    </>
  );
}
