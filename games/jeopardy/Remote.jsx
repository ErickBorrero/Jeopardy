// The host's phone for Jeopardy: shows the answer to the clue on the TV (so the
// host knows it without revealing it) and can run the clue from the couch.
// Opened from the "Host remote" QR code in the 📱 Buzzers panel (/?room=CODE&host=jeopardy).
import { useState } from 'react';
import useHostRemote from '../../shared/phones/useHostRemote.js';
import RemoteWaiting from '../../shared/components/RemoteWaiting.jsx';
import { samePlayer } from '../../shared/match.js';
import './jeopardy.css';

const money = (n) => `${n < 0 ? '-' : ''}$${Math.abs(n).toLocaleString()}`;

export default function JeopardyRemote({ code }) {
  const { status, info, buzz, press, reclaim } = useHostRemote(code);

  if (status !== 'connected' || !info) return <RemoteWaiting className="phone remote-j" code={code} status={status} reclaim={reclaim} />;

  if (info.kind !== 'jeopardy') {
    return (
      <div className="phone remote-j">
        <div className="phone-code">Host remote · game {code}</div>
        <p className="phone-msg">The TV isn't playing Jeopardy right now. Scan the host remote code from the game that's on.</p>
      </div>
    );
  }

  const teams = info.teams ?? [];
  const head = (
    <div className="rj-head">
      <span className="rj-title">🎤 Host</span>
      <div className="rj-scores">
        {teams.map((t, i) => (
          <span key={i} className={i === info.active ? 'rj-active' : ''}>
            {t.name} <b>{money(t.score)}</b>
          </span>
        ))}
      </div>
    </div>
  );

  let body;
  if (info.phase === 'setup' || !info.phase) {
    body = <p className="phone-msg">Connected! Start the game on the TV. Answers will show up here.</p>;
  } else if (info.phase === 'over') {
    body = <p className="phone-msg">Game over! 🎉</p>;
  } else if (info.phase === 'final' && info.final) {
    body = <FinalView final={info.final} teams={teams} />;
  } else if (info.clue) {
    body = <ClueView clue={info.clue} teams={teams} buzz={buzz} press={press} />;
  } else {
    body = <BoardView info={info} teams={teams} press={press} />;
  }

  return (
    <div className="phone remote-j">
      {head}
      {body}
    </div>
  );
}

function BoardView({ info, teams, press }) {
  const board = info.board ?? [];
  const rows = Math.max(0, ...board.map((c) => c.clues.length));
  return (
    <>
      <p className="muted rj-hint">
        {teams[info.active]?.name ? `${teams[info.active].name} picks. ` : ''}Tap a clue to open it on the TV.
      </p>
      <div className="rj-board" style={{ gridTemplateColumns: `repeat(${board.length}, minmax(0, 1fr))` }}>
        {board.map((cat, c) => (
          <div key={`h${c}`} className="rj-cat">
            {cat.name}
          </div>
        ))}
        {Array.from({ length: rows }).map((_, r) =>
          board.map((cat, c) => {
            const clue = cat.clues[r];
            if (!clue) return <div key={`${c}-${r}`} />;
            return (
              <button key={`${c}-${r}`} className="rj-cell" disabled={clue.used} onClick={() => press('pick', { c, r })}>
                {clue.used ? '' : clue.value}
              </button>
            );
          })
        )}
      </div>
    </>
  );
}

function ClueView({ clue, teams, buzz, press }) {
  const [wager, setWager] = useState('');
  const buzzed = clue.buzzOn && buzz?.winner != null;
  const buzzer = buzzed ? teams[buzz.winner]?.name : null;
  const buzzLine = !clue.buzzOn
    ? null
    : buzzed
      ? `🔔 ${buzz.winnerName && !samePlayer(buzz.winnerName, buzzer) ? `${buzz.winnerName} (${buzzer})` : buzzer} buzzed in`
      : buzz?.open
        ? 'Buzzing is open…'
        : buzz?.opening
          ? 'Opening…'
          : null;

  return (
    <>
      <div className="rj-status">
        {clue.category} · {clue.isDouble && clue.stage === 'clue' ? `wager ${money(clue.wager)}` : money(clue.value)}
      </div>

      {clue.stage === 'wager' && (
        <div className="rj-box">
          <div className="phone-dd">DAILY DOUBLE</div>
          <p className="muted">
            {teams[clue.team]?.name} is wagering ($5 – {money(clue.maxWager)}). Enter it here, on the TV, or on their phone.
          </p>
          <div className="row">
            <input
              className="wager-input"
              type="number"
              inputMode="numeric"
              min={5}
              max={clue.maxWager}
              value={wager}
              placeholder="Wager"
              onChange={(e) => setWager(e.target.value)}
            />
            <button className="btn primary" disabled={wager === ''} onClick={() => press('wager', Number(wager))}>
              Lock in
            </button>
          </div>
          <button className="btn small" onClick={() => press('wager', clue.maxWager)}>
            True Daily Double ({money(clue.maxWager)})
          </button>
        </div>
      )}

      <div className="rj-clue">{clue.text}</div>
      <div className="rj-answer-label">Answer {clue.revealed ? '(showing on TV)' : '(only on your phone)'}</div>
      <div className="answer rj-answer">{clue.answer}</div>
      {clue.es?.answer && <div className="rj-es">🌐 {clue.es.answer}</div>}

      {clue.stage === 'clue' && (
        <div className="rj-buttons">
          {buzzLine && <div className="rj-buzz">{buzzLine}</div>}
          {clue.buzzOn && !clue.locked && !clue.revealed && !buzz?.open && !buzz?.opening && !buzzed && (
            <button className="btn primary rj-big" onClick={() => press('buzz')}>
              🔔 Open buzzing
            </button>
          )}

          {!clue.locked &&
            clue.eligible.map((i) => (
              <div key={i} className={`judge-team rj-judge ${buzzed && buzz.winner === i ? 'buzzed' : ''}`}>
                <span>{teams[i]?.name}</span>
                <button className="btn good" disabled={clue.attempted.includes(i)} onClick={() => press('correct', i)}>
                  ✓
                </button>
                <button className="btn bad" disabled={clue.attempted.includes(i)} onClick={() => press('wrong', i)}>
                  ✗
                </button>
              </div>
            ))}

          {!clue.revealed && (
            <button className="btn" onClick={() => press('reveal')}>
              Show answer on TV
            </button>
          )}
          <button className="btn primary rj-big" onClick={() => press('close')}>
            {clue.locked || clue.revealed ? 'Back to board ▶' : 'Skip clue'}
          </button>
        </div>
      )}
    </>
  );
}

function FinalView({ final, teams }) {
  const answers = final.answers ?? {};
  return (
    <>
      <div className="rj-status">Final Jeopardy · {final.category}</div>
      <div className="rj-clue">{final.clue}</div>
      <div className="rj-answer-label">Correct answer (only on your phone)</div>
      <div className="answer rj-answer">{final.answer}</div>
      {final.answerEs && <div className="rj-es">🌐 {final.answerEs}</div>}
      {Object.keys(answers).length > 0 && (
        <div className="rj-box">
          <div className="muted">Answers from the phones</div>
          {teams.map((t, i) =>
            answers[i] != null ? (
              <div key={i} className="rj-final-row">
                <b>{t.name}:</b> {answers[i] || '(blank)'}
              </div>
            ) : null
          )}
        </div>
      )}
      <p className="muted">Wagers and judging are on the TV.</p>
    </>
  );
}
