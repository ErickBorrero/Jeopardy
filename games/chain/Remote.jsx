// The host's phone for Chain Reaction: shows every answer (without showing them on the TV)
// and runs the game from the couch. Opened from the "Host remote" QR code in the 📱 Phones
// panel (/?room=CODE&host=chain).
import { useMemo, useRef } from 'react';
import useHostRemote from '../../shared/phones/useHostRemote.js';
import RemoteWaiting from '../../shared/components/RemoteWaiting.jsx';
import { Ladder, RunClock, points } from './parts.jsx';
import { secs } from '../../shared/time.js';
import './chain.css';

export default function ChainRemote({ code }) {
  const { status, info, press, reclaim } = useHostRemote(code);
  // The TV's clock, corrected for this phone's (measured when each update arrives).
  const got = useRef({ now: 0, at: 0 });
  if (info?.now && info.now !== got.current.now) got.current = { now: info.now, at: Date.now() };
  const skew = got.current.at - got.current.now;
  const clock = useMemo(() => () => Date.now() - skew, [skew]);

  if (status !== 'connected' || !info) return <RemoteWaiting className="phone cr-phone cr-remote" code={code} status={status} reclaim={reclaim} />;
  if (info.kind !== 'chain') {
    return (
      <div className="phone cr-phone cr-remote">
        <div className="phone-code">Host remote · game {code}</div>
        <p className="phone-msg">The TV isn't playing Chain Reaction right now. Scan the host remote code from the game that's on.</p>
      </div>
    );
  }

  const teams = info.teams ?? [];
  const name = (i) => teams[i]?.name;
  const head = (
    <div className="remote-head">
      <span>🎤 Host remote</span>
      <button className="btn small" onClick={() => press('undo')}>
        ↩ Undo
      </button>
    </div>
  );
  const scores = (
    <div className="cr-remote-scores">
      {teams.map((t, i) => (
        <span key={i}>
          {t.name} <b>{points(t.score)}</b>
        </span>
      ))}
    </div>
  );
  const wrap = (body) => (
    <div className="phone cr-phone cr-remote">
      {head}
      {info.phase !== 'setup' && scores}
      {body}
    </div>
  );
  const v = info.view ?? {};

  if (info.phase === 'setup') return wrap(<p className="phone-msg">Connected! Start the game on the TV. The answers will show up here.</p>);

  if (info.phase === 'intro') {
    return wrap(
      <>
        <div className="cr-remote-title">Round {info.round} of {info.rounds}</div>
        <p className="muted">{points(info.value)} points a word</p>
        <button className="btn primary remote-big" onClick={() => press('startRound')}>
          {info.mode === 'classic' ? 'Show the chain' : '▶ Start the clock'}
        </button>
        <EndButton press={press} />
      </>
    );
  }

  if (info.phase === 'classic' && v.classic) {
    const c = v.classic;
    const target = c.target;
    return wrap(
      <>
        <div className="remote-status">
          {name(c.turn)}: {c.stage === 'pick' ? 'top or bottom?' : 'guessing'}
        </div>
        {c.stage === 'guess' && <div className="cr-remote-answer">{info.answers[target]}</div>}
        {c.stage === 'pick' ? (
          <div className="remote-buttons">
            <button className="btn remote-big" onClick={() => press('pick', 'top')}>
              ▲ {c.top === c.bottom ? 'Last word' : 'Top'}: {info.answers[c.top]}
            </button>
            {c.top !== c.bottom && (
              <button className="btn remote-big" onClick={() => press('pick', 'bottom')}>
                ▼ Bottom: {info.answers[c.bottom]}
              </button>
            )}
            <button className="btn small" onClick={() => press('pass')}>
              Skip {name(c.turn)}
            </button>
          </div>
        ) : (
          <div className="remote-buttons">
            <button className="btn good remote-big" onClick={() => press('right')}>
              ✓ Right
            </button>
            <button className="btn bad remote-big" onClick={() => press('wrong')}>
              ✗ Wrong
            </button>
            <button className="btn small" onClick={() => press('reveal')}>
              + One more letter
            </button>
          </div>
        )}
        <Ladder words={c.words} current={target ?? -1} answers={info.answers} byName={name} small />
      </>
    );
  }

  if ((info.phase === 'race' || info.phase === 'bonus') && v.race) {
    const r = v.race;
    const paused = r.pausedAt != null;
    return wrap(
      <>
        {r.bonus && (
          <div className="remote-status">
            ⚡ {v.speedKind === 'round' ? 'Speed' : 'Bonus'} round: {name(info.bonusTeam)}
          </div>
        )}
        <button className="btn remote-big" onClick={() => press('pause')}>
          {paused ? '▶ Resume the clocks' : '⏸ Pause the clocks'}
        </button>
        {r.runs.map((run, i) => {
          const team = r.bonus ? info.bonusTeam : i;
          const answers = info.raceAnswers?.[i] ?? [];
          const done = run.doneAt != null;
          return (
            <section key={i} className="cr-remote-run">
              <div className="cr-phone-bar">
                <b>{name(team)}</b>
                <span>
                  {run.solved}/{run.total} · <RunClock race={r} run={run} clock={clock} />
                </span>
              </div>
              {done ? (
                <p className="muted">{run.finished ? `Finished with ${secs(run.leftMs)} left` : "Time's up"}</p>
              ) : (
                <>
                  <div className="cr-remote-answer small">
                    Now: {answers[run.at]}
                    {run.guesses.length > 0 && <small> · last guess: {run.guesses[run.guesses.length - 1].text}</small>}
                  </div>
                  <div className="row">
                    <button className="btn good" onClick={() => press('accept', i)}>
                      ✓ Accept “{answers[run.at]}”
                    </button>
                    <button className="btn small" onClick={() => window.confirm(`End ${name(team)}'s chain now?`) && press('giveUp', i)}>
                      Stop their clock
                    </button>
                  </div>
                </>
              )}
              <Ladder words={run.words} current={done ? -1 : run.at} answers={answers} small />
            </section>
          );
        })}
      </>
    );
  }

  if (info.phase === 'roundOver') {
    const rows = info.results?.rows ?? [];
    return wrap(
      <>
        <div className="cr-remote-title">Round {info.round} results</div>
        <ul className="cr-remote-rows">
          {rows.map((x) => (
            <li key={x.team}>
              {x.won && '🏆 '}
              {name(x.team)}: {x.solved}/{x.total} words, +{points(x.points)}
            </li>
          ))}
        </ul>
        <button className="btn primary remote-big" onClick={() => press('nextRound')}>
          Next
        </button>
      </>
    );
  }

  if (info.phase === 'bonusPick') {
    return wrap(
      <>
        <div className="cr-remote-title">⚡ {v.speedKind === 'round' ? `Speed round: ${name(info.bonusTeam)}` : 'Bonus round'}</div>
        {v.speedKind !== 'round' && <p className="muted">Who plays it?</p>}
        <div className="remote-buttons">
          {v.speedKind !== 'round' &&
            teams.map((t, i) => (
              <button key={i} className={`btn ${info.bonusTeam === i ? 'primary' : ''}`} onClick={() => press('bonusTeam', i)}>
                {t.name} · {points(t.score)}
              </button>
            ))}
          <button className="btn primary remote-big" onClick={() => press('startBonus')}>
            ▶ Start the {v.speedKind === 'round' ? 'speed' : 'bonus'} round
          </button>
          <button className="btn small" onClick={() => press('skipBonus')}>
            Skip it
          </button>
        </div>
      </>
    );
  }

  if (info.phase === 'bonusOver') {
    const b = info.bonusResult;
    return wrap(
      <>
        <p className="phone-msg">
          {name(b?.team)}: {b?.finished ? 'solved it!' : `${b?.solved} of ${b?.total} words`} +{points(b?.points)}
        </p>
        <button className="btn primary remote-big" onClick={() => press('finishBonus')}>
          {v.speedKind === 'round' && info.round < info.rounds ? `On to round ${info.round + 1}` : 'See the winner'}
        </button>
      </>
    );
  }

  if (info.phase === 'over') {
    return wrap(
      <>
        <p className="phone-msg">Game over! 🎉</p>
        <button className="btn" onClick={() => press('moreRounds')}>
          Play another round
        </button>
      </>
    );
  }

  return wrap(<p className="phone-msg">Look at the TV.</p>);
}

function EndButton({ press }) {
  return (
    <button className="btn small" onClick={() => window.confirm('End the game now and show the winner?') && press('end')}>
      🏁 End the game
    </button>
  );
}
