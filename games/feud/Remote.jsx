// The host's phone: sees every answer and runs the Family Feud board.
// Opened from the "Host remote" QR code (/?room=CODE&host=1).
import { useEffect } from 'react';
import useHostRemote from '../../shared/phones/useHostRemote.js';
import RemoteWaiting from '../../shared/components/RemoteWaiting.jsx';
import { useAwake } from '../../shared/awake.js';
import FastRemote from './FastRemote.jsx';
import './feud.css';

export default function HostRemote({ code }) {
  const { status, info, buzz, press, send, mic, setMic, reclaim } = useHostRemote(code);
  useAwake();
  // The microphone is only for Fast Money.
  const listening = mic !== 'off' && info != null && (info.phase !== 'fast' || info.step === 'done');
  useEffect(() => {
    if (listening) setMic(false);
  }, [listening]); // eslint-disable-line react-hooks/exhaustive-deps

  if (status !== 'connected' || !info) return <RemoteWaiting className="phone remote" code={code} status={status} reclaim={reclaim} />;

  const teams = info.teams ?? [];
  const head = (
    <div className="remote-head">
      <span>🎤 Host remote</span>
      <span>{teams.map((t) => `${t.name} ${t.score}`).join(' · ')}</span>
    </div>
  );

  if (info.phase === 'setup' || !info.phase || info.phase === 'over') {
    return (
      <div className="phone remote">
        {head}
        <p className="phone-msg">{info.phase === 'over' ? 'Game over! 🎉' : 'Connected! Start the game on the TV. The answers will show up here.'}</p>
      </div>
    );
  }
  if (info.phase === 'fast') return <FastRemote info={info} press={press} send={send} mic={mic} setMic={setMic} head={head} />;

  const { stage, control, up, facing } = info;
  return (
    <div className="phone remote">
      {head}
      <div className="remote-status">
        Round {info.roundNum}
        {info.mult > 1 ? ` (×${info.mult})` : ''} · bank {info.bank * info.mult}
        {info.strikes > 0 && ` · ${'✗'.repeat(info.strikes)}`}
      </div>
      <div className="remote-up">
        <b>{up.main}</b>
        <span>{up.sub}</span>
        {info.next && (
          <button className="btn small" onClick={() => press('skip', { name: info.turn })}>
            ⏭ Skip {info.turn}
          </button>
        )}
      </div>
      <div className="remote-q">{info.question}</div>
      <ol className="remote-answers">
        {info.answers.map((a, i) => (
          <li key={i}>
            <button className={`remote-answer ${a.revealed ? 'revealed' : ''}`} disabled={a.revealed || stage === 'ready'} onClick={() => press('reveal', { i })}>
              <span>
                {i + 1}. {a.text}
                {a.es && <small className="remote-es">{a.es}</small>}
              </span>
              <b>{a.points}</b>
            </button>
          </li>
        ))}
      </ol>

      <div className="remote-buttons">
        {stage === 'ready' && (
          <>
            {facing.map((f, i) => (
              <div key={i} className="remote-facer">
                <span>
                  {teams[i].name}
                  <small>{{ here: '✓ ready', on: '📱 not tapped yet', team: '📱 teammates can buzz' }[f.phone] ?? 'no phone'}</small>
                </span>
                {f.options.length > 0 && (
                  <select aria-label={`Who faces off for ${teams[i].name}`} value={f.up ?? '*'} onChange={(e) => press('facer', { team: i, name: e.target.value })}>
                    {f.options.map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                    <option value="*">Anyone on the team</option>
                  </select>
                )}
              </div>
            ))}
            <button className="btn primary remote-big" onClick={() => press('startFaceoff')}>
              ▶ Reveal question &amp; open buzzing
            </button>
            <button className="btn" onClick={() => press('swapQuestion')}>
              🔀 Different question
            </button>
          </>
        )}
        {stage !== 'done' && stage !== 'ready' && (
          <button className="btn bad remote-big" onClick={() => press('strike')}>
            ✗ {stage === 'faceoff' ? 'Not on the board' : stage === 'steal' ? 'Steal fails' : 'Strike'}
          </button>
        )}
        {stage === 'faceoff' && buzz?.winner != null && (
          <button className="btn" onClick={() => press('reopen')}>
            🔔 That buzz didn’t count: buzz again
          </button>
        )}
        {(stage === 'faceoff' || stage === 'play') && (
          <div className="remote-two">
            {teams.map((t, i) => (
              <button key={i} className={`btn ${control === i ? 'chosen' : ''} ${info.won === i ? 'primary' : ''}`} onClick={() => press('play', { team: i })}>
                {t.name} {control === i ? 'is playing' : 'plays'}
              </button>
            ))}
          </div>
        )}
        {stage === 'done' && (
          <>
            {info.answers.some((a) => !a.revealed) && (
              <button className="btn remote-big" onClick={() => press('revealRest')}>
                Show the rest
              </button>
            )}
            <button className="btn primary remote-big" onClick={() => press('next')}>
              Next ▶
            </button>
          </>
        )}
        <button className="btn small" onClick={() => press('undo')}>
          ↩ Undo
        </button>
        <Players teams={teams} press={press} />
      </div>
    </div>
  );
}

// Somebody has to leave the room for a while: their turns are skipped until they're back.
function Players({ teams, press }) {
  if (!teams.some((t) => t.members?.length)) return null;
  return (
    <details className="remote-players">
      <summary>Players: who sits out?</summary>
      {teams.map((t, i) => (
        <div key={i}>
          <span>{t.name}</span>
          <div className="row">
            {(t.members ?? []).map((m) => {
              const out = (t.out ?? []).includes(m);
              return (
                <button key={m} className={`btn small ${out ? 'out' : ''}`} aria-pressed={!out} onClick={() => press('sit', { team: i, name: m, out: !out })}>
                  {out ? '💤' : '✓'} {m}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </details>
  );
}
