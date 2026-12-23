// What each player's phone shows during Codenames.
// Spymasters: the secret key (nobody else's phone gets it) and, on their turn, the clue form.
// Guessers on the team whose turn it is: tap a card to point at it (everyone sees), then turn it over.
// Everyone else: the board and what's happening.
// With the Spanish words, the phones are in Spanish. With any others, a player can put just their own phone
// in Spanish: the same cards in the same places, with the English word small underneath.
import { useMemo } from 'react';
import Grid from './Grid.jsx';
import { CLUE_TEXT, ClueForm, TEAM_CLASS, clueText } from './parts.jsx';
import { spanishWords } from './game.js';
import { useNow } from '../../shared/time.js';
import Celebration from '../../shared/components/Celebration.jsx';
import './codenames.css';

export const TEXT = {
  en: {
    teams: ['Red', 'Blue'],
    family: 'Family',
    getReady: 'Get ready! The rules are on the TV.',
    youSpy: (team) => `You're the ${team} spymaster 🕵️`,
    youSpyCoop: "You're the spymaster this turn 🕵️",
    youOn: (team) => `You're on ${team}`,
    youCoop: 'You play with the whole family',
    yourClue: 'Your turn to give a clue!',
    sayIt: 'Say your clue out loud, then send it here so it stays on the TV.',
    thinking: (n) => `${n} is thinking of a clue…`,
    otherThinking: (team) => `${team}'s spymaster is thinking…`,
    shh: "Shh! No hints with your face 😶",
    guessing: (team) => `${team} is guessing…`,
    tapToPoint: 'Tap a card to point at it. Talk it over!',
    turnOver: (w) => `Turn over ${w}`,
    endTurn: '✋ We’re done: end our turn',
    left: (n) => (n == null ? 'Guess as many as you like' : `${n} guess${n === 1 ? '' : 'es'} left`),
    agentsLeft: (n) => `${n} left`,
    turn: (n, of) => `Turn ${n}${of ? ` of ${of}` : ''}`,
    timeUp: "⏱ Time's up!",
    keyLegend: 'Your key: tinted cards are whose they are. 💀 = assassin.',
    win: (team) => `${team} wins! 🎉`,
    familyWins: 'The family wins! 🎉',
    boardWins: 'The board wins this time…',
    over: 'Game over',
    watchTv: 'Look at the TV 📺',
  },
  es: {
    teams: ['Rojo', 'Azul'],
    family: 'Familia',
    getReady: '¡Prepárate! Las reglas están en la tele.',
    youSpy: (team) => `Eres el jefe de espías del equipo ${team} 🕵️`,
    youSpyCoop: 'Este turno eres el jefe de espías 🕵️',
    youOn: (team) => `Estás en el equipo ${team}`,
    youCoop: 'Juegas con toda la familia',
    yourClue: '¡Te toca dar una pista!',
    sayIt: 'Di tu pista en voz alta y luego envíala aquí para que se vea en la tele.',
    thinking: (n) => `${n} está pensando una pista…`,
    otherThinking: (team) => `El jefe de espías del equipo ${team} está pensando…`,
    shh: '¡Shh! No ayudes con la cara 😶',
    guessing: (team) => `El equipo ${team} está adivinando…`,
    tapToPoint: 'Toca una carta para señalarla. ¡Platíquenlo!',
    turnOver: (w) => `Voltear ${w}`,
    endTurn: '✋ Ya está: terminar el turno',
    left: (n) => (n == null ? 'Adivinen todas las que quieran' : `Quedan ${n} intento${n === 1 ? '' : 's'}`),
    agentsLeft: (n) => `Quedan ${n}`,
    turn: (n, of) => `Turno ${n}${of ? ` de ${of}` : ''}`,
    timeUp: '⏱ ¡Se acabó el tiempo!',
    keyLegend: 'Tu clave: el color de cada carta dice de quién es. 💀 = asesino.',
    win: (team) => `¡Gana el equipo ${team}! 🎉`,
    familyWins: '¡Gana la familia! 🎉',
    boardWins: 'Esta vez gana el tablero…',
    over: 'Fin del juego',
    watchTv: 'Mira la tele 📺',
  },
};

export default function CodenamesPhone({ game, send, onChangePlayer, es = false, langButton = null }) {
  const raw = game.extra ?? {};
  const x = es && raw.board ? { ...raw, board: raw.board.map((c) => (c.es ? { ...c, word: c.es, sub: c.word } : c)) } : raw;
  const me = game.you;
  const lang = x.set === 'spanish' || es ? 'es' : 'en';
  const t = TEXT[lang];
  const ct = CLUE_TEXT[lang];
  const coop = x.mode === 'coop';
  const players = x.players ?? [];
  const mine = players[me];
  const myTeam = coop ? 0 : mine?.team ?? 0;
  const teamLabel = (i) => (coop ? t.family : t.teams[i]);
  const skew = (game.got ?? Date.now()) - (game.now ?? Date.now());
  const clock = useMemo(() => () => Date.now() - skew, [skew]);
  const player = (action, arg) => {
    send({ type: 'player', action, arg });
    navigator.vibrate?.(30);
  };

  const key = game.secret?.key ?? null;
  const spyNow = x.spymaster;
  const amSpy = key != null && x.phase !== 'over';
  const myTurn = coop || x.turn === myTeam;
  const left = x.left ?? {};

  const head = (
    <div className={`phone-head cn-phone-head ${coop ? 'family' : TEAM_CLASS[myTeam]}`}>
      <span>
        {mine?.name ?? game.teams[me]?.name} · <b>{teamLabel(myTeam)}</b>
      </span>
      <span className="phone-head-buttons">
        {x.set !== 'spanish' && langButton}
        <button className="btn small" onClick={onChangePlayer} aria-label={lang === "es" ? "Cambiar jugador" : "Change player"}>
          👤
        </button>
      </span>
    </div>
  );
  const score = x.left ? (
    <div className="cn-phone-score">
      {coop ? (
        <>
          <span className="family">🕵️ {t.agentsLeft(left.f)}</span>
          <span>{t.turn(x.turnNo, x.turns)}</span>
        </>
      ) : (
        <>
          <span className={`red ${x.turn === 0 ? 'now' : ''}`}>
            {t.teams[0]} {left.r}
          </span>
          <span className={`blue ${x.turn === 1 ? 'now' : ''}`}>
            {t.teams[1]} {left.b}
          </span>
        </>
      )}
    </div>
  ) : null;
  const wrap = (body, cls = '') => (
    <div className={`phone cn-phone ${cls}`}>
      {head}
      {x.phase !== 'over' && score}
      {body}
    </div>
  );

  if (!x.phase || x.phase === 'intro' || !x.board) {
    const role = coop ? t.youCoop : x.spymasters?.[myTeam] === me ? t.youSpy(teamLabel(myTeam)) : t.youOn(teamLabel(myTeam));
    return wrap(
      <>
        <div className={`cn-phone-title ${coop ? 'family' : TEAM_CLASS[myTeam]}`}>{role}</div>
        <p className="phone-msg">{t.getReady}</p>
      </>
    );
  }

  if (x.phase === 'over') {
    const won = coop ? x.winner === 'family' : x.winner === myTeam;
    const title = coop ? (x.winner === 'family' ? t.familyWins : x.why === 'ended' ? t.over : t.boardWins) : x.winner == null ? t.over : t.win(t.teams[x.winner]);
    return wrap(
      <>
        {won && <Celebration duration={7000} fireworks={false} />}
        <div className={`cn-phone-title big ${coop ? (won ? 'family' : '') : TEAM_CLASS[x.winner] ?? ''}`}>{title}</div>
        <Grid board={x.board} shown={x.shown} revealedBy={x.revealed} over className="handheld" />
        <p className="phone-msg">{t.watchTv}</p>
      </>
    );
  }

  const points = Object.entries(x.points ?? {}).map(([p, index]) => ({ index, name: Number(p) === me ? '👆' : players[p]?.name ?? '', mine: Number(p) === me }));
  const spyName = players[spyNow]?.name ?? '';
  const problem = (w) => {
    const n = String(w).trim().toLowerCase();
    const hit = (x.board ?? []).some((c, i) => !x.revealed?.[i] && (c.word.toLowerCase() === n || c.label?.toLowerCase() === n || c.sub?.toLowerCase() === n || (es && spanishWords(c).includes(n))));
    return hit ? ct.onBoard : null;
  };
  const clueBar = x.phase === 'guess' && (
    <div className={`cn-phone-clue ${coop ? 'family' : TEAM_CLASS[x.turn]}`}>
      <span className="cn-clue">{clueText(x.clue)}</span>
      <small>{t.left(x.guessesLeft)}</small>
      <PhoneClock endsAt={x.endsAt} clock={clock} />
    </div>
  );

  // Spymasters: the key.
  if (amSpy) {
    const giving = x.phase === 'clue' && spyNow === me;
    return wrap(
      <>
        {giving ? (
          <div className={`cn-phone-title ${coop ? 'family' : TEAM_CLASS[myTeam]}`}>{t.yourClue}</div>
        ) : x.phase === 'clue' ? (
          <p className="phone-msg">{coop ? t.thinking(spyName) : t.otherThinking(t.teams[x.turn])}</p>
        ) : (
          clueBar
        )}
        {x.phase === 'clue' && <PhoneClock endsAt={x.endsAt} clock={clock} timeUp={x.timeUp} t={t} />}
        <Grid board={x.board} shown={x.shown} secret={key} revealedBy={x.revealed} points={points} className="handheld" />
        {giving ? (
          <>
            <p className="muted cn-small">{t.sayIt}</p>
            <ClueForm t={ct} problem={problem} onSend={(c) => player('clue', c)} />
          </>
        ) : (
          <p className="muted cn-small">{x.phase === 'guess' && myTurn ? t.shh : t.keyLegend}</p>
        )}
      </>,
      'spy'
    );
  }

  // Guessers on the team that's up: point, turn over, stop.
  if (x.phase === 'guess' && myTurn) {
    const sel = x.points?.[me];
    const pointed = sel != null && !x.revealed?.[sel] ? sel : null;
    return wrap(
      <>
        {clueBar}
        <Grid board={x.board} shown={x.shown} revealedBy={x.revealed} points={points} selected={pointed} onTap={(i) => player('point', i)} className="handheld" />
        {pointed != null ? (
          <button className={`btn primary cn-phone-big ${coop ? '' : TEAM_CLASS[myTeam]}`} onClick={() => player('pick', pointed)}>
            {t.turnOver(x.board[pointed].word.toUpperCase())}
          </button>
        ) : (
          <p className="muted cn-small">{t.tapToPoint}</p>
        )}
        <button className="btn cn-end" onClick={() => player('endTurn')}>
          {t.endTurn}
        </button>
      </>
    );
  }

  // Waiting: the other team's turn, or the spymaster is thinking.
  return wrap(
    <>
      {x.phase === 'clue' ? (
        <>
          <p className="phone-msg">{coop || myTurn ? t.thinking(spyName) : t.otherThinking(t.teams[x.turn])}</p>
          <PhoneClock endsAt={x.endsAt} clock={clock} timeUp={x.timeUp} t={t} />
        </>
      ) : (
        <>
          {clueBar}
          <p className="phone-msg">{t.guessing(t.teams[x.turn])}</p>
        </>
      )}
      <Grid board={x.board} shown={x.shown} revealedBy={x.revealed} points={points} className="handheld" />
    </>
  );
}

function PhoneClock({ endsAt, clock, timeUp = false, t }) {
  const now = useNow(250, endsAt != null, clock);
  if (timeUp && t) return <div className="cn-phone-clock low">{t.timeUp}</div>;
  if (endsAt == null) return null;
  const s = Math.max(0, Math.ceil((endsAt - now) / 1000));
  return <div className={`cn-phone-clock ${s <= 10 ? 'low' : ''}`}>⏱ {s}</div>;
}
