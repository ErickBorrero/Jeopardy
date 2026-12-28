// What each player's phone shows during Word Ladder. When it's your turn: tap a letter, tap the new
// one, play it. In a race or solo: your own ladder (no other phone gets it).
// Phones only play. The host remote and the TV start each ladder, go on to the next one, and give the
// hints in Take turns.
import { useEffect, useMemo } from 'react';
import { Clock, Countdown, Earned, LetterPicker, Said, Stars, Trail, Word, colorOf, points, resultNote, resultTitle, steps, tiedNote, whyNot } from './parts.jsx';
import { useNow } from '../../shared/time.js';
import './ladder.css';

export default function LadderPhone({ game, send, head }) {
  const x = game.extra ?? {};
  const me = game.you;
  const teamName = (i) => game.teams[i]?.name;
  // The TV's clock: the phone's clock is corrected by how far apart they were when this update arrived.
  const skew = (game.got ?? Date.now()) - (game.now ?? Date.now());
  const clock = useMemo(() => () => Date.now() - skew, [skew]);
  const player = (action, arg) => {
    send({ type: 'player', action, arg });
    navigator.vibrate?.(30);
  };

  const last = x.turns ? (x.turns.last?.team === me ? x.turns.last : null) : game.secret?.last;
  const mine = x.phase === 'turns' && x.turns?.turn === me;
  // Buzz the phone when a word doesn't count, and when your turn comes around.
  useEffect(() => {
    if (last?.why) navigator.vibrate?.([60, 40, 60]);
  }, [last?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (mine) navigator.vibrate?.(120);
  }, [mine]);

  const wrap = (body, cls = '') => (
    <div className={`phone ld-phone ${cls}`}>
      {head}
      {body}
    </div>
  );
  const wait = (text) => <p className="ld-phone-wait">{text}</p>;

  if (x.phase === 'intro') {
    return wrap(
      <>
        <div className="ld-phone-tag">Word Ladder</div>
        <p className="phone-msg">
          {x.mode === 'turns'
            ? `Take turns changing one letter of the word. Every word that gets closer to the last one earns ${points(x.closer)} points, and landing on it earns ${points(x.finish)} more!`
            : x.mode === 'race'
              ? 'Everybody gets the same two words. Change one letter at a time and get there first!'
              : 'Change one letter at a time to reach the last word, in as few steps as you can.'}
        </p>
        {wait('The host starts the first ladder.')}
      </>
    );
  }

  if (x.phase === 'turns' && x.turns) {
    const t = x.turns;
    const cur = t.words[t.words.length - 1].w;
    const before = t.words[t.words.length - 2]?.w;
    return wrap(
      <>
        <Countdown startsAt={x.startsAt} pausedAt={x.pausedAt} clock={clock} />
        <div className="ld-phone-bar" style={{ '--who': colorOf(t.turn) }}>
          <b>{mine ? 'Your turn!' : `${teamName(t.turn)}’s turn`}</b>
          <Clock endsAt={x.endsAt} startsAt={x.startsAt} pausedAt={x.pausedAt} clock={clock} />
        </div>
        {/* Why your own word didn't count is under the letters. */}
        {!(mine && last?.why) && <Said last={t.last} name={teamName} me={me} />}
        <Goal to={x.to} />
        {mine && t.steps > 1 && <div className="ld-steps-left">{steps(t.steps)} this turn!</div>}
        {x.pausedAt != null && <div className="ld-paused">⏸ Paused</div>}
        {mine ? (
          <PickerNow x={x} clock={clock} word={cur} last={last} hint={t.hint} onPlay={(w) => player('play', w)} />
        ) : (
          <Word word={cur} to={x.to} was={before} hint={t.hint} size="big" />
        )}
        {mine && (
          <button className="btn small" onClick={() => player('pass')} disabled={x.pausedAt != null}>
            Pass (the next player gets an extra step)
          </button>
        )}
        <Trail words={t.words} to={x.to} name={teamName} size="tiny" />
      </>
    );
  }

  if ((x.phase === 'race' || x.phase === 'solo') && game.secret?.words) {
    return wrap(<RunPhone x={x} run={game.secret} clock={clock} player={player} />);
  }

  if (x.phase === 'roundOver' && x.result) {
    const r = x.result;
    const won = r.reason === 'win' && r.team === me;
    return wrap(
      <>
        <div className={`ld-phone-result ${won ? 'won' : ''}`}>{won && x.mode !== 'solo' ? 'You did it! 🎉' : resultTitle(r, x.mode, teamName)}</div>
        {r.stars > 0 && <Stars n={r.stars} />}
        <p className="phone-msg">{resultNote(r, x.mode)}</p>
        <Earned r={r} name={teamName} />
        {x.tied && <p className="phone-msg ld-tied">{tiedNote(x.tied, teamName)}</p>}
        {x.path && (
          <>
            <p className="muted ld-phone-note">It can be done in {steps(x.path.length - 1)}:</p>
            <Trail words={x.path.map((w) => ({ w }))} to={x.to} size="tiny" />
          </>
        )}
        {wait(x.done ? (x.mode === 'solo' ? 'The host shows your stars.' : 'The host shows the winner.') : 'The host brings up the next two words.')}
      </>
    );
  }

  return wrap(<p className="phone-msg">Look at the TV 📺</p>);
}

const Goal = ({ to }) => (
  <div className="ld-phone-goal">
    <span>Get to</span> <Word word={to} size="small" className="goal" />
  </div>
);

// The letter picker, off during the countdown, a pause or a lock.
function PickerNow({ x, clock, word, last, onPlay, lockUntil = 0, hint = null }) {
  const now = useNow(150, true, clock);
  const off = now < x.startsAt || x.pausedAt != null || now < lockUntil;
  return (
    <>
      <LetterPicker word={word} to={x.to} onPlay={onPlay} disabled={off} hint={hint} nudge={last?.why ? last.id : null} />
      <div className="ld-why" role="status">
        {last?.why ? `✗ ${whyNot(last)}` : now < lockUntil ? `🔒 Wait ${Math.ceil((lockUntil - now) / 1000)}` : ''}
      </div>
    </>
  );
}

function RunPhone({ x, run, clock, player }) {
  const word = run.words[run.words.length - 1];
  const taken = run.words.length - 1;
  return (
    <>
      <Countdown startsAt={x.startsAt} pausedAt={x.pausedAt} clock={clock} />
      <div className="ld-phone-bar">
        <b>{x.mode === 'solo' ? `${steps(taken)} · shortest is ${x.par}` : steps(taken)}</b>
        <Clock endsAt={x.endsAt} startsAt={x.startsAt} pausedAt={x.pausedAt} clock={clock} />
      </div>
      <Goal to={x.to} />
      {x.pausedAt != null && <div className="ld-paused">⏸ Paused</div>}
      <PickerNow x={x} clock={clock} word={word} last={run.last} lockUntil={run.lockUntil} hint={run.hint} onPlay={(w) => player('play', w)} />
      <div className="row">
        <button className="btn small" onClick={() => player('back')} disabled={taken < 1 || x.pausedAt != null}>
          ↩ Step back
        </button>
        <button className="btn small" onClick={() => player('hint')} disabled={run.hint != null || x.pausedAt != null}>
          💡 Which letter? ({x.mode === 'solo' ? 'costs a star' : `${x.hintSecs}s wait`})
        </button>
      </div>
      <Trail words={run.words.map((w) => ({ w }))} to={x.to} size="tiny" />
    </>
  );
}
