import { useEffect, useRef, useState } from 'react';
import { finalClue, setting } from './content.js';
import { playSound, playThink, speakText, stopSpeaking } from './sounds.js';
import { fmt } from '../../shared/format.js';
import { endFinal, setFinalStage, startFinal, useBuzzHost } from '../../shared/phones/host.js';

export default function FinalJeopardy({ teams, onFinish }) {
  const seconds = setting('finalSeconds') ?? 30;
  const [stage, setStage] = useState('intro'); // intro -> clue -> reveal
  const [wagers, setWagers] = useState(teams.map(() => 0));
  const [wagersShown, setWagersShown] = useState(false);
  const [results, setResults] = useState(teams.map(() => null)); // true / false / null
  const [timeLeft, setTimeLeft] = useState(seconds);
  const stopMusic = useRef(() => {});

  const maxWager = (i) => Math.max(0, teams[i].score);
  const clampWager = (i, v) => Math.max(0, Math.min(maxWager(i), Number(v) || 0));

  // Phones: teams with at least one phone enter their wager and answer there.
  const host = useBuzzHost();
  const ready = host.status === 'ready';
  const final = host.final;
  const onPhone = teams.map((_, i) => ready && host.phones.some((p) => p.team === i));
  const anyPhones = onPhone.some(Boolean);
  const phoneWager = (i) => final?.wagers[i];
  const phoneAnswer = (i) => final?.answers[i];
  const wagerIn = (i) => !onPhone[i] || maxWager(i) === 0 || phoneWager(i) != null;
  const answerIn = (i) => !onPhone[i] || phoneAnswer(i) != null;
  const allWagersIn = teams.every((_, i) => wagerIn(i));
  const allAnswersIn = teams.every((_, i) => answerIn(i));

  useEffect(() => {
    if (ready) startFinal(finalClue.category, teams.map((_, i) => maxWager(i)), {
        category: finalClue.es?.category || finalClue.category,
        clue: finalClue.es?.clue || finalClue.clue,
        answer: finalClue.es?.answer || finalClue.answer,
      });
    return endFinal;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  useEffect(
    () => () => {
      stopMusic.current();
      stopSpeaking();
    },
    []
  );

  // Copy wagers in from the phones as they arrive.
  useEffect(() => {
    if (!final) return;
    setWagers((ws) => ws.map((w, i) => (onPhone[i] && final.wagers[i] != null ? final.wagers[i] : w)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [final?.wagers]);

  // Show the wagers on screen as soon as every phone team has locked one in.
  useEffect(() => {
    if (stage === 'intro' && anyPhones && allWagersIn && !wagersShown) {
      playSound('select');
      setWagersShown(true);
    }
  }, [stage, anyPhones, allWagersIn, wagersShown]);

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
    setWagersShown(true);
    setTimeLeft(seconds);
    setStage('clue');
    setFinalStage('answer');
    speakText(finalClue.clue);
    stopMusic.current = playThink(seconds);
  };

  const reveal = () => {
    stopMusic.current();
    stopSpeaking();
    setFinalStage('done');
    setStage('reveal');
  };

  // Every phone team has answered: go straight to the answers.
  useEffect(() => {
    if (stage === 'clue' && anyPhones && allAnswersIn) reveal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, anyPhones, allAnswersIn]);

  const judge = (i, ok) => {
    playSound(ok ? 'correct' : 'wrong');
    setResults(results.map((r, idx) => (idx === i ? ok : r)));
  };

  const finish = () =>
    onFinish(
      teams.map((t, i) => ({ ...t, score: t.score + (results[i] ? wagers[i] : -wagers[i]) }))
    );

  const status = (done, yes, no) => <span className={`final-status ${done ? 'in' : ''}`}>{done ? yes : no}</span>;

  return (
    <div className="final">
      <h2 className="final-title">FINAL JEOPARDY!</h2>
      <div className="final-category">{finalClue.category}</div>

      {stage === 'intro' && (
        <>
          <p className="muted">
            Teams with $0 or less cannot wager.{' '}
            {anyPhones ? 'Teams with phones enter their wager there.' : 'Enter each wager, then reveal the clue.'}
          </p>
          <div className="wagers">
            {teams.map((t, i) => (
              <label key={i} className="wager-row">
                <span>
                  {t.name} <span className="muted">({fmt(t.score)})</span>
                </span>
                {onPhone[i] && !wagersShown ? (
                  maxWager(i) === 0 ? (
                    <span className="muted">Can't wager</span>
                  ) : (
                    status(phoneWager(i) != null, '📱 ✓ Locked in', '📱 Waiting…')
                  )
                ) : (
                  <input
                    type="number"
                    min={0}
                    max={maxWager(i)}
                    value={wagers[i]}
                    disabled={maxWager(i) === 0}
                    onChange={(e) => setWagers(wagers.map((w, idx) => (idx === i ? e.target.value : w)))}
                    onBlur={() => setWagers(wagers.map((w, idx) => (idx === i ? clampWager(i, w) : w)))}
                  />
                )}
              </label>
            ))}
          </div>
          <div className="row">
            {anyPhones && !wagersShown && (
              <button className="btn" onClick={() => setWagersShown(true)}>
                Show wagers now
              </button>
            )}
            <button className="btn primary" onClick={showClue}>
              Reveal clue &amp; start music
            </button>
          </div>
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
              {anyPhones && (
                <div className="answer-status">
                  {teams.map((t, i) =>
                    onPhone[i] ? (
                      <span key={i}>
                        {t.name}: {status(phoneAnswer(i) != null, '✓ Answered', '✍️ Writing…')}
                      </span>
                    ) : null
                  )}
                </div>
              )}
              <button className="btn primary" onClick={reveal}>
                {anyPhones ? 'Show answers now' : 'Reveal answer'}
              </button>
            </>
          )}
        </>
      )}

      {stage === 'reveal' && (
        <>
          <div className="answer">{finalClue.answer}</div>
          <div className="final-answers">
            {teams.map((t, i) => (
              <div className="final-answer-row" key={i}>
                <div className="final-answer-who">
                  {t.name} <span className="muted">wagered {fmt(wagers[i])}</span>
                </div>
                <div className="final-answer-text">
                  {onPhone[i] ? phoneAnswer(i) || <span className="muted">(no answer)</span> : <span className="muted">—</span>}
                </div>
                <div className="final-answer-judge">
                  <button
                    className={`btn good ${results[i] === true ? 'chosen' : ''}`}
                    onClick={() => judge(i, true)}
                    aria-label={`${t.name} correct`}
                  >
                    ✓
                  </button>
                  <button
                    className={`btn bad ${results[i] === false ? 'chosen' : ''}`}
                    onClick={() => judge(i, false)}
                    aria-label={`${t.name} incorrect`}
                  >
                    ✗
                  </button>
                </div>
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
