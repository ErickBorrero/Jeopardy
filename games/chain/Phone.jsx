// What each player's phone shows during Chain Reaction. Race mode: the team's own chain,
// a box to type guesses, the team's clock and the hint button. Classic: the chain, and the
// top / bottom buttons when it's the team's turn (answers are said out loud).
import { useEffect, useMemo, useRef, useState } from 'react';
import { Countdown, Ladder, RunClock, otherEnd, points } from './parts.jsx';
import { secs, useNow } from '../../shared/time.js';
import './chain.css';

export default function ChainPhone({ game, send, head }) {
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
  const wrap = (body, cls = '') => (
    <div className={`phone cr-phone ${cls}`}>
      {head}
      {body}
    </div>
  );

  // Without a host, anyone can move the game along.
  const go = (label) =>
    x.noHost && (
      <button className="btn primary cr-phone-start" onClick={() => player('go', `${x.phase}:${x.round}`)}>
        {label}
      </button>
    );

  if (!x.phase || x.phase === 'intro') {
    return wrap(
      <>
        <div className="cr-phone-tag">Round {x.round ?? 1}</div>
        <p className="phone-msg">
          {x.mode === 'classic'
            ? `Watch the TV. When it’s your team’s turn, pick top or bottom here, then ${x.noHost ? 'type your answer' : 'say your answer out loud'}.`
            : 'Get ready! Your chain shows up here when the clock starts. Type each word as fast as you can.'}
        </p>
        {x.phase === 'intro' && go(x.mode === 'classic' ? '▶ Show the chain' : '▶ Start the clock')}
      </>
    );
  }

  if (x.phase === 'classic' && x.classic) {
    const c = x.classic;
    const mine = c.turn === me;
    const mark = mine && c.stage === 'pick' ? (c.top === c.bottom ? { [c.top]: 'top' } : { [c.top]: 'top', [c.bottom]: 'bottom' }) : {};
    return wrap(
      <>
        <div className={`cr-phone-turn ${mine ? 'mine' : ''}`}>
          {mine ? (c.stage === 'pick' ? 'Your turn! Top or bottom?' : x.noHost ? 'What’s the word?' : 'Say your answer out loud!') : `${teamName(c.turn)}'s turn`}
        </div>
        {mine && c.stage === 'pick' && (
          <div className="cr-phone-picks">
            <button className="btn primary" onClick={() => player('pick', 'top')}>
              ▲ {c.top === c.bottom ? 'Last word' : 'Top'}
            </button>
            {c.top !== c.bottom && (
              <button className="btn primary" onClick={() => player('pick', 'bottom')}>
                ▼ Bottom
              </button>
            )}
          </div>
        )}
        {mine && c.stage === 'guess' && x.noHost && <SayForm key={c.target} c={c} word={c.words[c.target]} player={player} />}
        <Ladder words={c.words} current={c.target ?? -1} mark={mark} byName={teamName} small onPick={(end) => player('pick', end)} />
      </>,
      'cr-phone-classic'
    );
  }

  if ((x.phase === 'race' || x.phase === 'bonus') && x.race) {
    const r = x.race;
    const bonus = r.bonus;
    const index = bonus ? 0 : me;
    const run = r.runs[index];
    const playing = !bonus || x.bonusTeam === me;
    if (!run) return wrap(<p className="phone-msg">Watch the TV!</p>);
    return wrap(
      <RacePhone x={x} race={r} run={run} playing={playing} who={bonus ? teamName(x.bonusTeam) : teamName(me)} clock={clock} player={player} />,
      'cr-phone-race'
    );
  }

  if (x.phase === 'roundOver') {
    return wrap(
      <>
        <div className="cr-phone-tag">Round {x.round} is over</div>
        <p className="phone-msg">Your team has {points(game.teams[me]?.score)} points. Look at the TV for the results!</p>
        {go('Next ▶')}
      </>
    );
  }

  if (x.phase === 'bonusPick') {
    return wrap(
      <>
        <div className="cr-phone-tag">⚡ {x.speedKind === 'round' ? 'Speed round' : 'Bonus round'}</div>
        <p className="phone-msg">
          {x.bonusTeam === me
            ? `${x.speedKind === 'round' ? 'You won the round! ' : ''}Your team is up! Get ready to type fast.`
            : `${teamName(x.bonusTeam) ?? 'The leader'} plays the ${x.speedKind === 'round' ? 'speed' : 'bonus'} chain.`}
        </p>
        {x.bonusTeam === me && go('▶ Start the clock')}
      </>
    );
  }

  return wrap(
    <>
      <p className="phone-msg">Look at the TV 📺</p>
      {x.phase === 'bonusOver' && go('Next ▶')}
    </>
  );
}

// Classic without a host: type the word, and the game says if it's right.
function SayForm({ c, word, player }) {
  const [text, setText] = useState('');
  const inputRef = useRef(null);
  useEffect(() => {
    if (c.misses) navigator.vibrate?.([60, 40, 60]);
  }, [c.misses]);
  const submit = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    player('say', text.trim());
    setText('');
    inputRef.current?.focus();
  };
  return (
    <form className="cr-phone-form" onSubmit={submit}>
      <div className="cr-phone-pattern">{word.text}</div>
      <input
        ref={inputRef}
        className="cr-phone-input"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Type the word"
        autoCapitalize="characters"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="go"
        maxLength={40}
        aria-label="Your guess"
      />
      <button className="btn primary cr-phone-go" type="submit" disabled={!text.trim()} onPointerDown={(e) => e.preventDefault()}>
        Guess
      </button>
      {c.last?.again && (
        <div className="cr-phone-last bad" role="status">
          ✗ {c.last.text}
          {c.triesLeft ? ` · ${c.triesLeft} ${c.triesLeft === 1 ? 'try' : 'tries'} left` : ''}
        </div>
      )}
      <button type="button" className="btn small" onClick={() => player('pass')}>
        Pass to the next team
      </button>
    </form>
  );
}

function RacePhone({ x, race, run, playing, who, clock, player }) {
  const [text, setText] = useState('');
  const inputRef = useRef(null);
  const now = useNow(150, true, clock);
  const started = now >= race.startsAt;
  const paused = race.pausedAt != null;
  const done = run.doneAt != null;
  const locked = run.lockUntil > now;
  const word = run.words[run.at];
  const last = run.guesses[run.guesses.length - 1];
  const lastKey = last ? `${last.at}-${last.text}` : '';

  // Buzz the phone on a right or wrong answer.
  useEffect(() => {
    if (last) navigator.vibrate?.(last.ok ? 40 : [60, 40, 60]);
  }, [lastKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (e) => {
    e.preventDefault();
    if (!text.trim() || locked || done || !started || paused) return;
    player('guess', text.trim());
    setText('');
    inputRef.current?.focus();
  };

  if (done) {
    return (
      <>
        <div className={`cr-phone-done ${run.finished ? 'ok' : 'out'}`}>{run.finished ? `🏁 Done with ${secs(run.leftMs)} left!` : "⏰ Time's up"}</div>
        <p className="phone-msg">{run.solved} of {run.total} words. Watch the TV for the other teams!</p>
        <Ladder words={run.words} small />
      </>
    );
  }

  const left = Math.max(0, x.hintAfter - run.wrong);
  return (
    <>
      <Countdown startsAt={race.startsAt} pausedAt={race.pausedAt} clock={clock} />
      <div className="cr-phone-bar">
        <span className="cr-phone-who">
          {playing ? `${run.solved} of ${run.total} words` : who}
          {run.hints > 0 && <small> · {run.hints} hint{run.hints === 1 ? '' : 's'}</small>}
        </span>
        <RunClock race={race} run={run} clock={clock} />
      </div>
      {paused && <div className="cr-paused small">⏸ Paused</div>}
      <Ladder words={run.words} current={run.at} mark={playing ? otherEnd(run) : {}} small onPick={playing ? (end) => player('aim', end) : undefined} />
      {playing && run.top !== run.bottom && (
        <div className="cr-phone-ends" role="group" aria-label="Which word to guess">
          <button type="button" className={`btn small ${run.end !== 'bottom' ? 'primary' : ''}`} onClick={() => player('aim', 'top')}>
            ▲ Top
          </button>
          <button type="button" className={`btn small ${run.end === 'bottom' ? 'primary' : ''}`} onClick={() => player('aim', 'bottom')}>
            ▼ Bottom
          </button>
        </div>
      )}
      {playing ? (
        <form className="cr-phone-form" onSubmit={submit}>
          <div className="cr-phone-pattern" aria-label={`Word ${run.at} of ${run.words.length - 1}`}>
            {word.text}
          </div>
          <input
            ref={inputRef}
            className={`cr-phone-input ${last && !last.ok && locked ? 'shake' : ''}`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={locked ? 'Wrong! Wait a moment…' : 'Type the word'}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            disabled={!started || paused}
            aria-label="Your guess"
          />
          <button className="btn primary cr-phone-go" type="submit" disabled={locked || !text.trim() || !started || paused} onPointerDown={(e) => e.preventDefault()}>
            {locked ? '🔒' : 'Guess'}
          </button>
          {last && <div className={`cr-phone-last ${last.ok ? 'ok' : 'bad'}`}>{last.ok ? `✓ ${last.text}` : `✗ ${last.text}`}</div>}
          {run.hintReady ? (
            <button type="button" className="btn cr-phone-hint" onClick={() => player('hint')}>
              💡 Buy a letter ({x.hintPenalty ? `−${x.hintPenalty} seconds` : 'free'})
            </button>
          ) : (
            <p className="muted cr-phone-hintnote">
              {left > 0 ? `💡 A hint unlocks after ${left} more wrong guess${left === 1 ? '' : 'es'}` : '💡 No more letters to buy for this word'}
            </p>
          )}
        </form>
      ) : (
        <p className="phone-msg">
          {who} is playing the {x.speedKind === 'round' ? 'speed' : 'bonus'} chain. Cheer them on!
        </p>
      )}
    </>
  );
}
