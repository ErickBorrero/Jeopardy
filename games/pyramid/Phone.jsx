// What each player's phone shows during Pyramid. Each phone is one player.
// The team that's up: who gives the clues, and which category. While the clock runs, the clue-giver sees the
// word (nobody else's phone gets it). After that the talking happens out loud, and the host marks the words.
// Without a host remote, the clue-giver's phone gets the host's buttons too.
// A team playing the Spanish words has its phones in Spanish.
import { useMemo } from 'react';
import { Clock, Pips, dollars, teamColor } from './parts.jsx';
import Celebration from '../../shared/components/Celebration.jsx';
import './pyramid.css';

const TEXT = {
  en: {
    getReady: 'Get ready! The rules are on the TV.',
    partner: (n) => `You’re playing with ${n}`,
    yourTurn: 'Your team is up!',
    whoGives: 'Who gives the clues?',
    me: 'Me',
    pick: 'Pick a category',
    youGive: 'You give the clues 🗣️',
    youGuess: 'You guess 🤔',
    gives: (n) => `${n} gives the clues`,
    readyGive: 'Your words show up here when the clock starts. Don’t let your partner peek!',
    readyGuess: (n) => `Look at ${n} and say everything you think of.`,
    circleGive: 'You’ll see a category. List things that fit until your partner names it. No describing!',
    circleGuess: (n) => `${n} will list things. Say what they have in common.`,
    waitHost: 'The host starts the clock.',
    start: '▶ Start the clock',
    describe: 'Describe it!',
    list: 'List things until your partner says:',
    listen: (n) => `Listen to ${n} and guess out loud!`,
    right: '✓ Got it',
    pass: 'Pass',
    paused: 'Paused',
    theyPick: (t) => `${t}: picking a category`,
    theyPlay: (t) => `${t}: playing`,
    listenIn: 'Listen for clues that aren’t allowed!',
    points: (n) => `${n} point${n === 1 ? '' : 's'}`,
    words: (n, of) => `${n} of ${of}`,
    perfect: 'Perfect!',
    next: 'Next ▶',
    watchTv: 'Look at the TV 📺',
    win: 'You win! 🎉',
    theyWin: (t) => `${t} won`,
    change: 'Change player',
    circle: "Winner's Circle",
  },
  es: {
    getReady: '¡Prepárate! Las reglas están en la tele.',
    partner: (n) => `Juegas con ${n}`,
    yourTurn: '¡Les toca!',
    whoGives: '¿Quién da las pistas?',
    me: 'Yo',
    pick: 'Elijan una categoría',
    youGive: 'Tú das las pistas 🗣️',
    youGuess: 'Tú adivinas 🤔',
    gives: (n) => `${n} da las pistas`,
    readyGive: 'Tus palabras salen aquí cuando empiece el reloj. ¡Que tu pareja no las vea!',
    readyGuess: (n) => `Mira a ${n} y di todo lo que se te ocurra.`,
    circleGive: 'Verás una categoría. Di cosas que van con ella hasta que tu pareja la adivine. ¡Sin describirla!',
    circleGuess: (n) => `${n} va a decir varias cosas. Di qué tienen en común.`,
    waitHost: 'El anfitrión pone en marcha el reloj.',
    start: '▶ Empezar',
    describe: '¡Descríbela!',
    list: 'Di ejemplos hasta que tu pareja diga:',
    listen: (n) => `¡Escucha a ${n} y adivina en voz alta!`,
    right: '✓ ¡Sí!',
    pass: 'Paso',
    paused: 'En pausa',
    theyPick: (t) => `${t}: eligiendo categoría`,
    theyPlay: (t) => `${t}: jugando`,
    listenIn: '¡Escucha si dan pistas que no se valen!',
    points: (n) => `${n} punto${n === 1 ? '' : 's'}`,
    words: (n, of) => `${n} de ${of}`,
    perfect: '¡Perfecto!',
    next: 'Seguir ▶',
    watchTv: 'Mira la tele 📺',
    win: '¡Ganaron! 🎉',
    theyWin: (t) => `Ganó ${t}`,
    change: 'Cambiar jugador',
    circle: 'Círculo de ganadores',
  },
};

export default function PyramidPhone({ game, send, onChangePlayer }) {
  const x = game.extra ?? {};
  const me = game.you;
  const teams = x.duos ?? [];
  const myTeam = teams.findIndex((t) => t.members.includes(me));
  const team = teams[myTeam];
  const es = team?.set === 'spanish';
  const t = TEXT[es ? 'es' : 'en'];
  const name = (p) => x.players?.[p]?.name ?? '';
  const skew = (game.got ?? Date.now()) - (game.now ?? Date.now());
  const clock = useMemo(() => () => Date.now() - skew, [skew]);
  const act = (action, arg) => {
    send({ type: 'player', action, arg });
    navigator.vibrate?.(30);
  };

  const wrap = (body, cls = '') => (
    <div className={`phone py-phone ${cls}`} lang={es ? 'es' : 'en'} style={{ '--py-team': teamColor(Math.max(0, myTeam)) }}>
      <div className="phone-head">
        <span>
          {name(me)} · <b>{t.points(team?.score ?? 0)}</b>
        </span>
        <button className="btn small" onClick={onChangePlayer} aria-label={t.change}>
          👤
        </button>
      </div>
      {body}
    </div>
  );

  const partners = (team?.members ?? []).filter((p) => p !== me).map(name).join(' & ');
  if (!x.phase || x.phase === 'intro' || !team) {
    return wrap(
      <>
        <div className="py-phone-title">{team ? t.partner(partners) : ''}</div>
        <p className="phone-msg">{t.getReady}</p>
      </>
    );
  }

  if (x.phase === 'over') {
    const won = x.winners?.includes(myTeam);
    return wrap(
      <>
        {won && <Celebration duration={8000} fireworks={false} />}
        <div className="py-phone-title big">{won ? t.win : t.theyWin((x.winners ?? []).map((i) => teams[i].name).join(' & '))}</div>
        <p className="phone-msg">
          {t.points(team.score)}
          {won && x.circle ? ` · ${dollars(x.circle.prize)}` : ''}
        </p>
      </>
    );
  }

  const { run } = x;
  const up = x.team === myTeam;
  const giving = up && x.giver === me;
  const circle = run?.kind === 'circle';
  const title = circle ? t.circle : run?.title;

  // Everybody else follows along.
  if (!up) {
    const who = teams[x.team]?.name ?? '';
    return wrap(
      <>
        <div className="py-phone-title">{x.phase === 'pick' ? t.theyPick(who) : t.theyPlay(who)}</div>
        {run && <p className="py-phone-cat">{title}</p>}
        {x.phase === 'play' && <Clock run={run} clock={clock} className="small" />}
        {x.phase === 'result' && <p className="py-phone-count">{t.words(run.right, run.total)}</p>}
        <p className="phone-msg">{x.phase === 'play' ? t.listenIn : t.watchTv}</p>
      </>
    );
  }

  const roles = (
    <fieldset className="py-roles">
      <legend>{t.whoGives}</legend>
      <div>
        {team.members.map((p) => (
          <button key={p} type="button" className={`btn ${x.giver === p ? 'on' : ''}`} aria-pressed={x.giver === p} onClick={() => act('giver', p)}>
            🗣️ {p === me ? t.me : name(p)}
          </button>
        ))}
      </div>
    </fieldset>
  );

  if (x.phase === 'pick') {
    return wrap(
      <>
        <div className="py-phone-title">{t.yourTurn}</div>
        {roles}
        <div className="py-phone-pick">
          <b>{t.pick}</b>
          {x.tiles.map((tile, i) =>
            tile.by == null ? (
              <button key={i} className="btn py-phone-tile" onClick={() => act('choose', i)}>
                {tile.title}
              </button>
            ) : null
          )}
        </div>
      </>,
      'top'
    );
  }

  if (x.phase === 'ready') {
    return wrap(
      <>
        <p className="py-phone-cat">{title}</p>
        {run.hint && <p className="py-phone-hint">{run.hint}</p>}
        <div className="py-phone-title">{giving ? t.youGive : t.youGuess}</div>
        <p className="phone-msg">{giving ? (circle ? t.circleGive : t.readyGive) : circle ? t.circleGuess(name(x.giver)) : t.readyGuess(name(x.giver))}</p>
        {roles}
        {x.hostless && giving ? (
          <button className="btn primary py-phone-big" onClick={() => act('start')}>
            {t.start}
          </button>
        ) : (
          <p className="muted">{x.hostless ? '' : t.waitHost}</p>
        )}
      </>
    );
  }

  if (x.phase === 'play') {
    const word = game.secret?.word;
    return wrap(
      <>
        <Clock run={run} clock={clock} className={giving ? 'small' : ''} />
        {giving ? (
          <>
            <p className="py-phone-hint">{circle ? t.list : run.hint || run.title}</p>
            <div className={`py-word ${circle ? 'long' : ''}`} key={game.secret?.index} aria-live="polite">
              {run.paused ? t.paused : word}
            </div>
            <Pips total={run.total} marks={run.marks} />
            {x.hostless && !run.paused && (
              <div className="py-phone-marks">
                <button className="btn good" onClick={() => act('right', game.secret?.index)}>
                  {t.right}
                </button>
                <button className="btn" onClick={() => act('pass', game.secret?.index)}>
                  {t.pass}
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            <p className="py-phone-cat">{circle ? title : run.hint || title}</p>
            <div className="py-phone-title">{run.paused ? t.paused : t.listen(name(x.giver))}</div>
            <Pips total={run.total} marks={run.marks} />
          </>
        )}
      </>,
      giving ? 'giving' : ''
    );
  }

  // The result.
  return wrap(
    <>
      <p className="py-phone-cat">{title}</p>
      <div className="py-phone-count">{t.words(run.right, run.total)}</div>
      {run.right === run.total && <div className="py-phone-title">{t.perfect}</div>}
      <ul className="py-phone-words">
        {run.shown.map((w, i) => (
          <li key={i} className={run.marks[i] ?? 'missed'}>
            {run.marks[i] === 'right' ? '✓' : '✗'} {w}
          </li>
        ))}
      </ul>
      {x.hostless && (
        <button className="btn primary py-phone-big" onClick={() => act('next')}>
          {t.next}
        </button>
      )}
    </>
  );
}
