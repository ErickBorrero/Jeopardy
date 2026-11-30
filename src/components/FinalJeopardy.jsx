import { useEffect, useRef, useState } from 'react';
import { config, finalClue } from '../content.js';
import { playSound, playThink, speakText, stopSpeaking } from '../sounds.js';
import { fmt } from './Scoreboard.jsx';

export default function FinalJeopardy({ teams, onFinish }) {
  const seconds = config.finalSeconds ?? 30;
  const [stage, setStage] = useState('intro'); // intro -> clue -> reveal
  const [wagers, setWagers] = useState(teams.map(() => 0));
  const [results, setResults] = useState(teams.map(() => null)); // true / false / null
  const [timeLeft, setTimeLeft] = useState(seconds);
  const stopMusic = useRef(() => {});

  const maxWager = (i) => Math.max(0, teams[i].score);
  const clampWager = (i, v) => Math.max(0, Math.min(maxWager(i), Number(v) || 0));

  useEffect(
    () => () => {
      stopMusic.current();
      stopSpeaking();
    },
    []
  );

  useEffect(() => {
    if (stage !== 'clue') return undefined;
    const id = setInterval(() => setTimeLeft((t) => Math.max(0, t - 1)), 1000);
    return () => clearInterval(id);
  }, [stage]);

  useEffect(() => {
    if (stage === 'clue' && timeLeft === 0) playSound('timeUp');
  }, [stage, timeLeft]);

  const showClue = () => {
    playSound('select');
    setWagers(wagers.map((w, i) => clampWager(i, w)));
    setTimeLeft(seconds);
    setStage('clue');
    speakText(finalClue.clue);
    stopMusic.current = playThink(seconds);
  };

  const reveal = () => {
    stopMusic.current();
    stopSpeaking();
    setStage('reveal');
  };

  const judge = (i, ok) => {
    playSound(ok ? 'correct' : 'wrong');
    setResults(results.map((r, idx) => (idx === i ? ok : r)));
  };

  const finish = () =>
    onFinish(
      teams.map((t, i) => ({ ...t, score: t.score + (results[i] ? wagers[i] : -wagers[i]) }))
    );

  return (
    <div className="final">
      <h2 className="final-title">FINAL JEOPARDY!</h2>
      <div className="final-category">{finalClue.category}</div>

      {stage === 'intro' && (
        <>
          <p className="muted">Teams with $0 or less cannot wager. Enter each wager, then reveal the clue.</p>
          <div className="wagers">
            {teams.map((t, i) => (
              <label key={i} className="wager-row">
                <span>
                  {t.name} <span className="muted">({fmt(t.score)})</span>
                </span>
                <input
                  type="number"
                  min={0}
                  max={maxWager(i)}
                  value={wagers[i]}
                  disabled={maxWager(i) === 0}
                  onChange={(e) => setWagers(wagers.map((w, idx) => (idx === i ? e.target.value : w)))}
                  onBlur={() => setWagers(wagers.map((w, idx) => (idx === i ? clampWager(i, w) : w)))}
                />
              </label>
            ))}
          </div>
          <button className="btn primary" onClick={showClue}>
            Reveal clue &amp; start music
          </button>
        </>
      )}

      {stage !== 'intro' && (
        <>
          <div className="clue-text">{finalClue.clue}</div>
          {stage === 'clue' && (
            <>
              <div className={`timer ${timeLeft <= 5 ? 'low' : ''}`}>
                <div className="timer-bar" style={{ width: `${(timeLeft / seconds) * 100}%` }} />
                <span>{timeLeft === 0 ? "TIME'S UP!" : timeLeft}</span>
              </div>
              <button className="btn primary" onClick={reveal}>
                Reveal answer
              </button>
            </>
          )}
        </>
      )}

      {stage === 'reveal' && (
        <>
          <div className="answer">{finalClue.answer}</div>
          <div className="judge">
            {teams.map((t, i) => (
              <div className="judge-team" key={i}>
                <span>
                  {t.name} (wagered {fmt(wagers[i])})
                </span>
                <button className={`btn good ${results[i] === true ? 'chosen' : ''}`} onClick={() => judge(i, true)}>
                  ✓
                </button>
                <button className={`btn bad ${results[i] === false ? 'chosen' : ''}`} onClick={() => judge(i, false)}>
                  ✗
                </button>
              </div>
            ))}
          </div>
          <button className="btn primary" disabled={results.some((r) => r === null)} onClick={finish}>
            Show final results
          </button>
        </>
      )}
    </div>
  );
}
