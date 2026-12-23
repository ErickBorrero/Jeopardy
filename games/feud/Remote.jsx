// The host's phone: sees every answer and runs the Family Feud board.
// Opened from the "Host remote" QR code (/?room=CODE&host=1).
import useHostRemote from '../../shared/phones/useHostRemote.js';
import RemoteWaiting from '../../shared/components/RemoteWaiting.jsx';
import './feud.css';

export default function HostRemote({ code }) {
  const { status, info, buzz, press, reclaim } = useHostRemote(code);

  if (status !== 'connected' || !info) return <RemoteWaiting className="phone remote" code={code} status={status} reclaim={reclaim} />;

  const teams = info.teams ?? [];
  const head = (
    <div className="remote-head">
      <span>🎤 Host remote</span>
      <span>{teams.map((t) => `${t.name} ${t.score}`).join(' · ')}</span>
    </div>
  );

  if (info.phase === 'setup' || !info.phase) {
    return (
      <div className="phone remote">
        {head}
        <p className="phone-msg">Connected! Start the game on the TV. The answers will show up here.</p>
      </div>
    );
  }

  if (info.phase === 'fast' && info.review) {
    return (
      <div className="phone remote">
        {head}
        <div className="feud-logo remote-title">FAST MONEY</div>
        <p className="muted">
          Player {info.player + 1}'s answers. Tap "Show" to reveal it on the TV, then tap the matching survey answer.
        </p>
        {info.review.map((r, i) => (
          <div key={i} className="remote-review">
            <div className="remote-q">
              {i + 1}. {r.question}
            </div>
            <div className="remote-said">
              They said: <b>{r.said || '(nothing)'}</b>
              {r.points != null ? (
                <span className="remote-scored"> · {r.points} pts</span>
              ) : (
                !r.shown && (
                  <button className="btn small" onClick={() => press('fastShow', i)}>
                    Show on TV
                  </button>
                )
              )}
            </div>
            <ol className="remote-answers">
              {r.answers.map((a, k) => (
                <li key={k}>
                  <button
                    className={`remote-answer ${r.points != null ? (r.points > 0 && a.points === r.points ? 'matched' : 'revealed') : ''}`}
                    disabled={r.points != null || info.step !== 'reveal'}
                    onClick={() => press('fastScore', { i, points: a.points })}
                  >
                    <span>
                      {a.text}
                      {a.es && <small className="remote-es">{a.es}</small>}
                    </span>
                    <b>{a.points}</b>
                  </button>
                </li>
              ))}
              {r.points == null && info.step === 'reveal' && (
                <li>
                  <button className="btn bad remote-answer" onClick={() => press('fastScore', { i, points: 0 })}>
                    <span>Not on the board</span>
                    <b>0</b>
                  </button>
                </li>
              )}
            </ol>
          </div>
        ))}
        <button className="btn small" onClick={() => press('undo')}>
          ↩ Undo
        </button>
      </div>
    );
  }

  if (info.phase === 'fast') {
    return (
      <div className="phone remote">
        {head}
        <div className="feud-logo remote-title">FAST MONEY</div>
        <p className="muted">Player {info.player + 1} · type the answers on the TV</p>
        {info.question && (
          <>
            <div className="remote-q">{info.question}</div>
            <ol className="remote-answers">
              {info.answers.map((a, i) => (
                <li key={i} className="remote-answer static">
                  <span>
                      {a.text}
                      {a.es && <small className="remote-es">{a.es}</small>}
                    </span>
                  <b>{a.points}</b>
                </li>
              ))}
            </ol>
          </>
        )}
        <button className="btn small" onClick={() => press('undo')}>
          ↩ Undo
        </button>
      </div>
    );
  }

  if (info.phase === 'over') {
    return (
      <div className="phone remote">
        {head}
        <p className="phone-msg">Game over! 🎉</p>
      </div>
    );
  }

  const { stage, control } = info;
  const buzzed = buzz?.winner != null ? (buzz.winnerName ? `${buzz.winnerName} (${teams[buzz.winner]?.name})` : teams[buzz.winner]?.name) : null;
  const ups = (info.facing ?? []).map((f, i) => f?.up ?? teams[i]?.name);
  const status2 =
    stage === 'ready'
      ? `Face-off: ${ups[0]} vs ${ups[1]} · question hidden on the TV`
      : stage === 'faceoff'
      ? buzzed
        ? `🔔 ${buzzed} buzzed in`
        : buzz?.open
          ? 'Buzzing is open…'
          : buzz?.opening
            ? 'Get ready…'
            : 'Face-off'
      : stage === 'play'
        ? `${teams[control]?.name} playing · ${'✗'.repeat(info.strikes) || 'no strikes'}`
        : stage === 'steal'
          ? `${teams[1 - control]?.name} can steal!`
          : `${teams[info.roundWinner]?.name} won ${info.awarded} pts`;

  return (
    <div className="phone remote">
      {head}
      <div className="remote-status">
        Round {info.roundNum}
        {info.mult > 1 ? ` (×${info.mult})` : ''} · bank {info.bank * info.mult} · {status2}
      </div>
      <div className="remote-q">{info.question}</div>
      <ol className="remote-answers">
        {info.answers.map((a, i) => (
          <li key={i}>
            <button className={`remote-answer ${a.revealed ? 'revealed' : ''}`} disabled={a.revealed} onClick={() => press('reveal', i)}>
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
            <button className="btn primary remote-big" onClick={() => press('startFaceoff')}>
              ▶ Reveal question &amp; open buzzing
            </button>
            {(info.facing ?? []).map(
              (f, i) =>
                f?.options?.length > 0 && (
                  <label key={i} className="remote-facer">
                    🎤 {teams[i]?.name}
                    <select value={f.pick ?? ''} onChange={(e) => press('facer', { team: i, name: e.target.value || null })}>
                      <option value="">Take turns ({f.options[(info.roundNum - 1) % f.options.length]})</option>
                      {f.options.map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                      <option value="*">Anyone on the team</option>
                    </select>
                  </label>
                )
            )}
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
        {stage === 'faceoff' && (
          <button className="btn remote-big" onClick={() => press('buzz')}>
            🔔 {buzzed ? 'Reopen' : 'Open'} buzzing
          </button>
        )}
        {(stage === 'faceoff' || stage === 'play') && (
          <div className="row">
            {teams.map((t, i) => (
              <button key={i} className={`btn ${control === i ? 'chosen' : ''}`} onClick={() => press('play', i)}>
                {t.name} plays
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
      </div>
    </div>
  );
}
