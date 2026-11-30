import { useEffect, useState } from 'react';
import { config } from '../content.js';
import { playSound, playThink, speakText, stopSpeaking } from '../sounds.js';
import { fmt } from './Scoreboard.jsx';

export default function ClueModal({ category, clue, isDouble, teams, active, maxBoardValue, onScore, onClose }) {
  const seconds = config.clueSeconds ?? 0;
  const [stage, setStage] = useState(isDouble ? 'wager' : 'clue');
  const [wager, setWager] = useState(Math.min(clue.value, Math.max(5, teams[active].score)));
  const [revealed, setRevealed] = useState(false);
  const [attempted, setAttempted] = useState([]);
  const [winner, setWinner] = useState(null);
  const [locked, setLocked] = useState(false);
  const [timeLeft, setTimeLeft] = useState(seconds);

  const maxWager = Math.max(teams[active].score, maxBoardValue);
  const value = isDouble ? wager : clue.value;
  const running = stage === 'clue' && !revealed && !locked && seconds > 0;

  useEffect(() => {
    if (stage === 'clue') speakText(clue.clue);
    return stopSpeaking;
  }, [stage, clue.clue]);

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => setTimeLeft((t) => Math.max(0, t - 1)), 1000);
    return () => clearInterval(id);
  }, [running]);

  // Think music plays while the teams are deciding on an answer.
  useEffect(() => {
    if (!running) return undefined;
    return playThink(seconds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  useEffect(() => {
    if (running && timeLeft === 0) playSound('timeUp');
  }, [timeLeft, running]);

  const correct = (i) => {
    onScore(i, value);
    playSound('correct');
    setWinner(i);
    setRevealed(true);
    setLocked(true);
  };

  const wrong = (i) => {
    onScore(i, -value);
    playSound('wrong');
    const next = [...attempted, i];
    setAttempted(next);
    if (isDouble || next.length === teams.length) {
      setRevealed(true);
      setLocked(true);
    }
  };

  const lockWager = () => {
    const w = Math.max(5, Math.min(maxWager, Number(wager) || 5));
    setWager(w);
    playSound('select');
    setStage('clue');
  };

  const eligible = isDouble ? [active] : teams.map((_, i) => i);

  return (
    <div className="overlay">
      <div className="modal">
        <div className="modal-head">
          <span>{category.name}</span>
          <span>{isDouble && stage === 'clue' ? `Wager ${fmt(wager)}` : fmt(clue.value)}</span>
        </div>

        {stage === 'wager' ? (
          <div className="modal-body">
            <div className="daily-double">DAILY DOUBLE!</div>
            <p>
              <strong>{teams[active].name}</strong>, how much will you wager?
              <br />
              <span className="muted">
                (5 – {fmt(maxWager)}, current score {fmt(teams[active].score)})
              </span>
            </p>
            <input
              className="wager-input"
              type="number"
              min={5}
              max={maxWager}
              value={wager}
              onChange={(e) => setWager(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && lockWager()}
              autoFocus
            />
            <div className="row">
              <button className="btn primary" onClick={lockWager}>
                Lock in wager
              </button>
              <button className="btn" onClick={() => setWager(maxWager)}>
                True Daily Double
              </button>
            </div>
          </div>
        ) : (
          <div className="modal-body">
            {clue.image && <img className="clue-image" src={clue.image} alt="" />}
            <div className="clue-text">{clue.clue}</div>

            {seconds > 0 && !revealed && (
              <div className={`timer ${timeLeft <= 5 ? 'low' : ''}`}>
                <div className="timer-bar" style={{ width: `${(timeLeft / seconds) * 100}%` }} />
                <span>{timeLeft === 0 ? "TIME'S UP!" : timeLeft}</span>
              </div>
            )}

            {revealed && <div className="answer">{clue.answer}</div>}

            {!locked && (
              <div className="judge">
                {eligible.map((i) => (
                  <div className="judge-team" key={i}>
                    <span>{teams[i].name}</span>
                    <button
                      className="btn good"
                      onClick={() => correct(i)}
                      disabled={attempted.includes(i)}
                      aria-label={`${teams[i].name} correct`}
                    >
                      ✓
                    </button>
                    <button
                      className="btn bad"
                      onClick={() => wrong(i)}
                      disabled={attempted.includes(i)}
                      aria-label={`${teams[i].name} incorrect`}
                    >
                      ✗
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="row">
              {!revealed && (
                <button className="btn" onClick={() => setRevealed(true)}>
                  Reveal answer
                </button>
              )}
              <button className="btn primary" onClick={() => onClose(winner)}>
                {locked || revealed ? 'Back to board' : 'Skip'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
