// The host's phone for Millionaire: shows the right answer (without revealing it on
// the TV) and runs the game from the couch. Opened from the "Host remote" QR code in
// the 📱 Phones panel (/?room=CODE&host=millionaire).
import useHostRemote from '../../shared/phones/useHostRemote.js';
import RemoteWaiting from '../../shared/components/RemoteWaiting.jsx';
import './millionaire.css';

const LETTERS = ['A', 'B', 'C', 'D'];
const money = (n) => `$${Math.round(n ?? 0).toLocaleString('en-US')}`;

export default function MillionaireRemote({ code }) {
  const { status, info, press, reclaim } = useHostRemote(code);

  if (status !== 'connected' || !info) return <RemoteWaiting className="phone mil-phone mil-remote" code={code} status={status} reclaim={reclaim} />;
  if (info.kind !== 'millionaire') {
    return (
      <div className="phone mil-phone mil-remote">
        <div className="phone-code">Host remote · game {code}</div>
        <p className="phone-msg">The TV isn't playing Millionaire right now. Scan the host remote code from the game that's on.</p>
      </div>
    );
  }

  const players = info.players ?? [];
  const head = (
    <div className="remote-head">
      <span>🎤 Host remote</span>
      <button className="btn small" onClick={() => press('undo')}>
        ↩ Undo
      </button>
    </div>
  );
  const wrap = (body) => (
    <div className="phone mil-phone mil-remote">
      {head}
      {body}
    </div>
  );

  if (info.phase === 'setup') return wrap(<p className="phone-msg">Connected! Start the game on the TV. The answers will show up here.</p>);

  if (info.phase === 'over') {
    return wrap(
      <>
        <p className="phone-msg">Game over! 🎉</p>
        <Totals players={players} />
        <button className="btn" onClick={() => press('resume')}>
          Keep playing
        </button>
      </>
    );
  }

  if (info.phase === 'pick') {
    return wrap(
      <>
        {info.last && (
          <p className="phone-msg">
            {players[info.last.player]?.name} {info.last.how === 'walked' ? 'walked away with' : info.last.how === 'won' ? 'won' : 'left with'}{' '}
            {money(info.last.amount)}
          </p>
        )}
        <div className="mil-remote-title">Who's next?</div>
        <button className="btn primary remote-big" onClick={() => press('ff')}>
          ⚡ Fastest Finger First
        </button>
        <p className="muted">or put someone in the hot seat:</p>
        <div className="mil-remote-grid">
          {players.map((p, i) => (
            <button key={i} className="btn" onClick={() => press('seat', i)}>
              💺 {p.name}
              <small> {money(p.total)}</small>
            </button>
          ))}
        </div>
        <button className="btn small" onClick={() => window.confirm('End the night and show the winner?') && press('end')}>
          🏁 End the game
        </button>
      </>
    );
  }

  if (info.phase === 'ff') {
    const f = info.ff;
    const winner = f.stage === 'results' ? f.results.find((r) => r.correct) : null;
    return wrap(
      <>
        <div className="mil-remote-title">⚡ Fastest Finger</div>
        {(f.rounds ?? []).map((r) => (
          <div key={r.set}>
            {f.rounds.length > 1 && <p className="mil-remote-set">{r.label}</p>}
            <div className="remote-q">{r.prompt}</div>
            <p className="muted">The right order:</p>
            <ol className="mil-remote-order">
              {r.order.map((idx, k) => (
                <li key={k} className={k < f.revealed ? 'done' : ''}>
                  <b>{LETTERS[idx]}</b> {r.items[idx]}
                </li>
              ))}
            </ol>
          </div>
        ))}
        {f.stage === 'open' && (
          <>
            <p className="phone-msg">{f.answered} answered</p>
            <button className="btn primary remote-big" onClick={() => press('ffStop')}>
              Stop answers
            </button>
          </>
        )}
        {f.stage === 'reveal' && (
          <button className="btn primary remote-big" onClick={() => press('ffReveal')}>
            Reveal #{f.revealed + 1}
          </button>
        )}
        {f.stage === 'results' && (
          <>
            <ol className="mil-remote-order">
              {f.results.map((r) => (
                <li key={r.player} className={r.correct ? 'done' : 'wrong'}>
                  {r.correct ? '✓' : '✗'} {players[r.player]?.name} {r.correct && <b>{(r.ms / 1000).toFixed(2)}s</b>}
                </li>
              ))}
            </ol>
            {winner && (
              <button className="btn primary remote-big" onClick={() => press('ffSeat')}>
                💺 {players[winner.player]?.name} takes the hot seat
              </button>
            )}
          </>
        )}
        <button className="btn small" onClick={() => press('ffCancel')}>
          Cancel
        </button>
      </>
    );
  }

  // The hot seat.
  const h = info.hot;
  const asking = h.stage === 'ask';
  const over = ['wrong', 'walked', 'won'].includes(h.stage);
  return wrap(
    <>
      <div className="remote-status">
        💺 {players[h.player]?.name} · Q{h.step + 1} for {money(h.playingFor)}
      </div>
      <div className="muted">
        Banked {money(h.banked)} · safe {money(h.guaranteed)}
      </div>
      <div className="remote-q">{h.question}</div>
      <div className="mil-remote-answers">
        {h.answers.map((a, i) => (
          <button
            key={i}
            className={[
              'mil-remote-answer',
              i === h.correct ? 'is-right' : '',
              i === h.selected ? 'picked' : '',
              h.hidden.includes(i) ? 'gone' : '',
            ].join(' ')}
            disabled={!asking || h.hidden.includes(i)}
            onClick={() => press('select', i)}
          >
            <b>{LETTERS[i]}</b> {a}
            {i === h.correct && <span className="mil-tick">✓</span>}
          </button>
        ))}
      </div>

      <div className="remote-buttons">
        {asking && (
          <button className="btn primary remote-big" disabled={h.selected == null} onClick={() => press('final')}>
            {h.selected == null ? 'Waiting for their answer (or tap it above)' : `Final answer: ${LETTERS[h.selected]}`}
          </button>
        )}
        {h.stage === 'final' && (
          <button className="btn primary remote-big" onClick={() => press('reveal')}>
            Reveal {h.selected === h.correct ? '(right ✓)' : '(wrong ✗)'}
          </button>
        )}
        {h.stage === 'right' && (
          <button className="btn primary remote-big" onClick={() => press('next')}>
            Next question ▶
          </button>
        )}
        {h.stage === 'wrong' && (
          <button
            className="btn remote-big mil-admin"
            onClick={() => window.confirm('Let them keep playing as if they got it right?') && press('forgive')}
          >
            🛟 Admin: let them keep going
          </button>
        )}
        {over && (
          <>
            <p className="phone-msg">
              {h.stage === 'won' ? '🏆 Millionaire!' : `Leaves with ${money(h.winnings)}`}
            </p>
            <button className="btn primary remote-big" onClick={() => press('bank')}>
              Next contestant ▶
            </button>
          </>
        )}

        {asking && (
          <div className="mil-remote-grid three">
            <button className="btn" disabled={h.used.fifty} onClick={() => press('fifty')}>
              50:50
            </button>
            <button className="btn" disabled={h.used.audience} onClick={() => press('audience')}>
              👥 Audience
            </button>
            <button className="btn" disabled={h.used.phone} onClick={() => press('phone')}>
              📞 Phone
            </button>
          </div>
        )}
        {asking && !h.friend && (h.phoneEnds || !h.used.phone) && (
          <button className="btn remote-big" onClick={() => press('aiFriend')}>
            🤖 {h.phoneEnds ? 'No one to ask? AI friend' : 'Phone the AI friend'}
          </button>
        )}
        {h.friend && (
          <p className="phone-msg">
            🤖 AI friend says <b>{LETTERS[h.friend.pick]}</b> ({h.friend.pct}% sure)
          </p>
        )}
        {h.audience?.stage === 'voting' && (
          <button className="btn good remote-big" onClick={() => press('audienceShow')}>
            Show votes ({h.votes ?? 0} in)
          </button>
        )}
        {asking && h.step > 0 && (
          <button className="btn" onClick={() => window.confirm(`Walk away with ${money(h.banked)}?`) && press('walk')}>
            🚶 Walk away with {money(h.banked)}
          </button>
        )}
        {!over && Object.values(h.used).some(Boolean) && (
          <details className="mil-remote-restore">
            <summary>🛟 Admin: give a lifeline back</summary>
            <div className="mil-remote-grid three">
              {[
                ['fifty', '50:50'],
                ['audience', '👥 Audience'],
                ['phone', '📞 Phone'],
              ].map(([key, label]) => (
                <button key={key} className="btn mil-admin" disabled={!h.used[key]} onClick={() => press('restore', key)}>
                  ↩ {label}
                </button>
              ))}
            </div>
          </details>
        )}
      </div>
    </>
  );
}

function Totals({ players }) {
  return (
    <ol className="mil-remote-order">
      {[...players]
        .sort((a, b) => b.total - a.total)
        .map((p, i) => (
          <li key={i}>
            {p.name} <b>{money(p.total)}</b>
          </li>
        ))}
    </ol>
  );
}
