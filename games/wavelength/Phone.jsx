// What each player's phone shows during Wavelength.
// The hinter: the target on the dial (nobody else's phone gets it) and "I gave my clue".
// Everyone else: their own marker (drag the dial or the slider), the family dial, and "I'm happy".
// Players on the Spanish cards get the phone in Spanish.
import { useEffect, useMemo, useRef, useState } from 'react';
import Dial, { Ends } from './Dial.jsx';
import { useNow } from '../../shared/time.js';
import Celebration from '../../shared/components/Celebration.jsx';
import './wavelength.css';

const TEXT = {
  en: {
    score: 'Family score',
    card: (n, t) => `Card ${n} of ${t}`,
    getReady: 'Get ready! When it’s your turn to be the hinter, the target shows up here.',
    youHint: 'You’re the hinter!',
    hintHow: 'Think of a clue that fits the target. Say it out loud, then tap the button.',
    gaveClue: 'I gave my clue ▶',
    newCard: '🔄 New card',
    thinking: (n) => `${n} is thinking of a clue…`,
    early: 'You can start moving your marker.',
    shh: 'Shh! No helping with your face 😶',
    watch: 'Watch the family dial move…',
    move: 'Move your marker: drag the dial or the slider',
    happy: '✓ I’m happy with this',
    notHappy: '✓ Happy! (tap to change your mind)',
    placeFirst: 'Put your marker down first',
    locked: '🔒 Locked in! Look at the TV for the reveal…',
    points: { 4: 'BULLSEYE!', 3: 'So close!', 2: 'Not bad!', 0: 'Missed it!' },
    bonus: '🎁 Bonus card!',
    watchTv: 'Look at the TV 📺',
    over: 'Game over!',
    you: 'you',
    familyDial: 'Family dial',
  },
  es: {
    score: 'Puntos de la familia',
    card: (n, t) => `Carta ${n} de ${t}`,
    getReady: '¡Prepárate! Cuando te toque dar la pista, verás el objetivo aquí.',
    youHint: '¡Te toca dar la pista!',
    hintHow: 'Piensa en una pista que encaje con el objetivo. Dila en voz alta y toca el botón.',
    gaveClue: 'Ya di mi pista ▶',
    newCard: '🔄 Otra carta',
    thinking: (n) => `${n} está pensando una pista…`,
    early: 'Ya puedes mover tu marcador.',
    shh: '¡Shh! No ayudes con la cara 😶',
    watch: 'Mira cómo se mueve el dial de la familia…',
    move: 'Mueve tu marcador: arrastra el dial o la barra',
    happy: '✓ Estoy de acuerdo',
    notHappy: '✓ ¡Listo! (toca para cambiar)',
    placeFirst: 'Primero pon tu marcador',
    locked: '🔒 ¡Fijado! Mira la tele para ver el resultado…',
    points: { 4: '¡EN EL BLANCO!', 3: '¡Casi!', 2: '¡Nada mal!', 0: '¡Fallamos!' },
    bonus: '🎁 ¡Carta extra!',
    watchTv: 'Mira la tele 📺',
    over: '¡Fin del juego!',
    you: 'tú',
    familyDial: 'Dial de la familia',
  },
};

export default function WavelengthPhone({ game, send, onChangePlayer }) {
  const x = game.extra ?? {};
  const me = game.you;
  const t = TEXT[x.sets?.[me] === 'spanish' ? 'es' : 'en'];
  const r = x.round;
  const hinter = x.hinter === me;
  const name = (i) => game.teams[i]?.name;
  const skew = (game.got ?? Date.now()) - (game.now ?? Date.now());
  const clock = useMemo(() => () => Date.now() - skew, [skew]);
  const player = (action, arg) => send({ type: 'player', action, arg });
  const tap = (action, arg) => {
    player(action, arg);
    navigator.vibrate?.(30);
  };

  const head = (
    <div className="phone-head wl-phone-head">
      <span>
        {name(me)} · {t.score} <strong>{x.score ?? 0}</strong>
      </span>
      <button className="btn small" onClick={onChangePlayer} aria-label="Change player">
        👤
      </button>
    </div>
  );
  const wrap = (body, cls = '') => (
    <div className={`phone wl-phone ${cls}`}>
      {head}
      {x.card > 0 && x.phase !== 'over' && <div className="wl-phone-card">{t.card(x.card, x.total)}</div>}
      {body}
    </div>
  );

  if (!x.phase || x.phase === 'intro' || !r) return wrap(<p className="phone-msg">{t.getReady}</p>);

  if (x.phase === 'over') {
    return wrap(
      <>
        <Celebration duration={8000} fireworks={false} />
        <div className="wl-phone-title">{t.over}</div>
        <div className="wl-final small">{x.score}</div>
        <p className="phone-msg">{t.watchTv}</p>
      </>
    );
  }

  const markers = Object.entries(r.markers ?? {}).map(([i, v]) => ({
    value: v,
    name: Number(i) === me ? t.you : '', // the TV shows everyone's names; the phone keeps it simple
    mine: Number(i) === me,
    ready: Boolean(r.ready?.[i]),
  }));

  // The hinter: the target (until the reveal) and the family dial.
  if (hinter && ['think', 'guess', 'locked'].includes(x.phase)) {
    const target = game.secret?.target ?? null;
    return wrap(
      <>
        <div className="wl-phone-title">{t.youHint}</div>
        <Dial target={target} band={x.band} points={x.points} open={target != null} needle={x.phase === 'think' ? null : r.dial} locked={x.phase === 'locked'} markers={x.phase === 'guess' ? markers : []} />
        <Ends spectrum={r.spectrum} className="small" />
        {x.phase === 'think' ? (
          <>
            <p className="phone-msg">{t.hintHow}</p>
            <button className="btn primary wl-phone-big" onClick={() => tap('clue')}>
              {t.gaveClue}
            </button>
            <button className="btn small" onClick={() => tap('skipCard')}>
              {t.newCard}
            </button>
          </>
        ) : x.phase === 'guess' ? (
          <>
            <PhoneClock endsAt={r.endsAt} clock={clock} />
            <p className="phone-msg">{t.shh}</p>
            <p className="muted">{t.watch}</p>
          </>
        ) : (
          <p className="phone-msg">{t.locked}</p>
        )}
      </>,
      'hinter'
    );
  }

  if (x.phase === 'reveal') {
    return wrap(
      <>
        <div className={`wl-phone-points p${r.points}`}>
          +{r.points} {t.points[r.points] ?? ''}
        </div>
        {r.bonusCard && <div className="wl-phone-bonus">{t.bonus}</div>}
        <Dial target={r.target} band={x.band} points={x.points} open needle={r.dial} locked />
        <Ends spectrum={r.spectrum} className="small" />
      </>
    );
  }

  if (x.phase === 'locked') {
    return wrap(
      <>
        <Dial needle={r.dial} locked markers={markers.filter((m) => m.mine)} />
        <Ends spectrum={r.spectrum} className="small" />
        <p className="phone-msg">{t.locked}</p>
      </>
    );
  }

  // Guessers (think and guess).
  return wrap(<Guesser key={`${x.card}-${r.spectrum.left}-${r.spectrum.right}`} x={x} r={r} me={me} t={t} markers={markers} hinterName={name(x.hinter)} player={player} clock={clock} />);
}

function Guesser({ x, r, me, t, markers, hinterName, player, clock }) {
  const theirs = r.markers?.[me];
  const [value, setValue] = useState(Number.isFinite(theirs) ? theirs : null);
  const ready = Boolean(r.ready?.[me]);
  // Send the marker as it moves, a few times a second at most.
  const pending = useRef(null);
  const timer = useRef(null);
  const move = (v) => {
    setValue(v);
    pending.current = v;
    if (timer.current) return;
    player('mark', v);
    pending.current = null;
    timer.current = setTimeout(function flush() {
      if (pending.current != null) {
        player('mark', pending.current);
        pending.current = null;
        timer.current = setTimeout(flush, 120);
      } else timer.current = null;
    }, 120);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  // Markers cleared from the TV: clear ours too.
  const clears = useRef(r.clears);
  useEffect(() => {
    if (r.clears === clears.current) return;
    clears.current = r.clears;
    clearTimeout(timer.current);
    timer.current = null;
    pending.current = null;
    setValue(null);
  }, [r.clears]);

  const shown = markers.map((m) => (m.mine && value != null ? { ...m, value } : m));
  if (value != null && !shown.some((m) => m.mine)) shown.push({ value, name: t.you, mine: true });
  const guessing = x.phase === 'guess';

  return (
    <>
      <div className="wl-phone-title small">{guessing ? `🎙️ ${hinterName}` : t.thinking(hinterName)}</div>
      {guessing && <PhoneClock endsAt={r.endsAt} clock={clock} />}
      <Dial needle={Object.keys(r.markers ?? {}).length ? r.dial : null} markers={shown} onPick={move} />
      <Ends spectrum={r.spectrum} className="small" />
      <input
        className="wl-slider"
        type="range"
        min="0"
        max="100"
        step="0.5"
        value={value ?? 50}
        onChange={(e) => move(Number(e.target.value))}
        aria-label={t.move}
      />
      <p className="muted">{guessing ? t.move : t.early}</p>
      {guessing && (
        <button
          className={`btn wl-phone-big ${ready ? 'good' : 'primary'}`}
          disabled={value == null}
          onClick={() => {
            if (pending.current != null) player('mark', pending.current);
            player('ready', !ready);
            navigator.vibrate?.(30);
          }}
        >
          {value == null ? t.placeFirst : ready ? t.notHappy : t.happy}
        </button>
      )}
    </>
  );
}

function PhoneClock({ endsAt, clock }) {
  const now = useNow(250, endsAt != null, clock);
  if (endsAt == null) return null;
  const s = Math.max(0, Math.ceil((endsAt - now) / 1000));
  return <div className={`wl-phone-clock ${s <= 10 ? 'low' : ''}`}>⏱ {s}</div>;
}
