import { useEffect, useRef, useState } from 'react';
import { setting } from './content.js';
import { playSound, playThink, speakText, stopSpeaking } from './sounds.js';
import { fmt } from '../../shared/format.js';
import {
  clearWager,
  closeBuzzing,
  lockOut,
  onRemote,
  openBuzzing,
  requestWager,
  resetBuzz,
  useBuzzHost,
} from '../../shared/phones/host.js';

export default function ClueModal({ category, clue, isDouble, teams, active, maxBoardValue, onScore, onClose, onRemoteState }) {
  const seconds = setting('clueSeconds') ?? 0;
  const [stage, setStage] = useState(isDouble ? 'wager' : 'clue');
  const [wager, setWager] = useState(Math.min(clue.value, Math.max(5, teams[active].score)));
  const [revealed, setRevealed] = useState(false);
  const [attempted, setAttempted] = useState([]);
  const [winner, setWinner] = useState(null);
  const [locked, setLocked] = useState(false);
  const [timeLeft, setTimeLeft] = useState(seconds);

  const maxWager = Math.max(teams[active].score, maxBoardValue);
  const value = isDouble ? wager : clue.value;

  // Phone buzzers: used for regular clues once at least one phone has joined a team.
  const host = useBuzzHost();
  const buzz = host.buzz;
  const buzzOn = host.status === 'ready' && !isDouble && host.phones.some((p) => p.team != null);
  const showBuzz = buzzOn && stage === 'clue' && !revealed && !locked;

  // With phone buzzers, the clock (and think music) waits until buzzing actually opens,
  // so reading the clue out loud doesn't eat into the time. Once started it keeps going.
  // Without phones (or on a Daily Double) it starts as soon as the clue shows, as before.
  const [clockStarted, setClockStarted] = useState(false);
  const sawClosed = useRef(false); // ignore a leftover "open" from before this clue reset it
  useEffect(() => {
    if (!buzz.open) sawClosed.current = true;
    else if (sawClosed.current && stage === 'clue') setClockStarted(true);
  }, [buzz.open, stage]);
  const waitingForBuzz = buzzOn && !clockStarted;
  const running = stage === 'clue' && !revealed && !locked && seconds > 0 && !waitingForBuzz;

  const phonesOnActive = host.status === 'ready' ? host.phones.filter((p) => p.team === active) : [];

  // Daily Double: the team can also type their wager on a phone.
  useEffect(() => {
    if (stage !== 'wager' || host.status !== 'ready') return undefined;
    requestWager(active, 5, maxWager);
    return clearWager;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, host.status]);

  useEffect(() => {
    if (stage === 'wager' && host.wager?.amount != null) lockWager(host.wager.amount);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host.wager?.amount]);

  // Every clue starts with buzzing closed, and closes it again when it's done.
  useEffect(() => {
    resetBuzz();
    return resetBuzz;
  }, []);

  // Space bar opens buzzing, so the host doesn't need the mouse after reading the clue.
  useEffect(() => {
    if (!showBuzz || buzz.open || buzz.opening || buzz.winner != null) return undefined;
    const onKey = (e) => {
      if (e.code !== 'Space' || e.target.tagName === 'INPUT') return;
      e.preventDefault();
      openBuzzing();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showBuzz, buzz.open, buzz.opening, buzz.winner]);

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
    closeBuzzing();
  };

  const wrong = (i) => {
    onScore(i, -value);
    playSound('wrong');
    const next = [...attempted, i];
    setAttempted(next);
    if (buzzOn) lockOut(i);
    if (isDouble || next.length === teams.length) {
      setRevealed(true);
      setLocked(true);
    }
  };

  const lockWager = (amount = wager) => {
    const w = Math.max(5, Math.min(maxWager, Number(amount) || 5));
    setWager(w);
    playSound('select');
    setStage('clue');
    clearWager();
  };

  const eligible = isDouble ? [active] : teams.map((_, i) => i);

  const reveal = () => {
    setRevealed(true);
    closeBuzzing();
  };

  // Host remote: tell the host's phone about this clue (with the answer)...
  useEffect(() => {
    onRemoteState?.({
      category: category.name,
      value: clue.value,
      text: clue.clue,
      answer: clue.answer,
      es: { category: category.es, text: clue.es?.clue, answer: clue.es?.answer },
      isDouble,
      team: active,
      stage,
      wager: Number(wager) || 0,
      maxWager,
      revealed,
      locked,
      attempted,
      eligible,
      buzzOn,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, wager, revealed, locked, attempted, buzzOn]);
  useEffect(() => () => onRemoteState?.(null), []); // eslint-disable-line react-hooks/exhaustive-deps

  // ...and act on its buttons. A ref keeps the handler current without re-subscribing.
  const remote = useRef();
  remote.current = (action, arg) => {
    const i = Number(arg);
    if (action === 'wager' && stage === 'wager') lockWager(arg);
    if (stage !== 'clue') return;
    if (action === 'buzz' && showBuzz && !buzz.open && !buzz.opening && buzz.winner == null) openBuzzing();
    else if ((action === 'correct' || action === 'wrong') && !locked && eligible.includes(i) && !attempted.includes(i)) {
      if (action === 'correct') correct(i);
      else wrong(i);
    } else if (action === 'reveal' && !revealed) reveal();
    else if (action === 'close') onClose(winner);
  };
  useEffect(() => onRemote((action, arg) => remote.current(action, arg)), []);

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
              <button className="btn primary" onClick={() => lockWager()}>
                Lock in wager
              </button>
              <button className="btn" onClick={() => setWager(maxWager)}>
                True Daily Double
              </button>
            </div>
            {phonesOnActive.length > 0 && (
              <p className="muted">📱 Or {teams[active].name} can enter it on their phone</p>
            )}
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

            {showBuzz &&
              (buzz.winner != null ? (
                <div>
                  <div className="buzzed-in">🔔 {teams[buzz.winner]?.name}!</div>
                  {buzz.winnerName &&
                    buzz.winnerName.toLowerCase() !== teams[buzz.winner]?.name.trim().toLowerCase() && (
                      <div className="buzzed-name">{buzz.winnerName}</div>
                    )}
                </div>
              ) : buzz.open ? (
                <div className="buzz-open">Buzzing is open…</div>
              ) : buzz.opening ? (
                <div className="buzz-opening">Opening…</div>
              ) : (
                <button className="btn primary" onClick={openBuzzing}>
                  🔔 Open buzzing <span className="muted">(space)</span>
                </button>
              ))}

            {revealed && <div className="answer">{clue.answer}</div>}

            {!locked && (
              <div className="judge">
                {eligible.map((i) => (
                  <div className={`judge-team ${showBuzz && buzz.winner === i ? 'buzzed' : ''}`} key={i}>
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
                <button
                  className="btn"
                  onClick={reveal}
                >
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
