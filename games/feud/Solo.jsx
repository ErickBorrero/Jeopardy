// Family Feud on your own phone (?game=feud&play=phone): type guesses until three strikes, a few rounds,
// then Fast Money against the clock. The game matches guesses to the survey ("phone" takes "Check phone");
// after a round you can still claim an answer it didn't recognize.
import { useEffect, useRef, useState } from 'react';
import { markUsed, pickQuestions, questions } from './content.js';
import { feudMusic, playFeud } from './sounds.js';
import PhoneStart from '../../shared/components/PhoneStart.jsx';
import Celebration from '../../shared/components/Celebration.jsx';
import { SoloPage, useBest, useSaved } from '../../shared/components/SoloGame.jsx';
import { findAnswer } from '../../shared/match.js';
import { secs, useNow } from '../../shared/time.js';
import './feud.css';

const FAST = 5;
const secondsFor = (set) => (set === 'kids' ? 90 : 60); // for all of Fast Money
const STRIKES = 3;
const rulesFor = (set) => ({
  steps: [
    { icon: '📋', title: 'We asked 100 people', text: 'Type what you think they said. The most popular answers are worth the most.' },
    { icon: '❌', title: 'Three strikes', text: 'A guess that isn’t on the board is a strike. After three, the round is over.' },
    { icon: '⚡', title: 'Fast Money', text: `At the end: ${FAST} questions in ${secondsFor(set)} seconds, one answer each.` },
    { icon: '🏆', title: 'Beat your best', text: 'In a longer game the last round counts double. Your best score is saved on this phone.' },
  ],
  tips: ['Short answers work best: “phone” is enough for “Check phone”.', 'If the board had your answer in other words, you can claim it after the round.'],
});
const multiplier = (i, count) => (i === count - 1 && count > 2 ? 2 : 1);
const sum = (list) => list.reduce((a, b) => a + b, 0);

export default function FeudSolo() {
  const [game, setGame] = useSaved('feud-solo-v1');
  const patch = (p) => setGame((g) => ({ ...g, ...p }));
  const start = (c) => {
    const { rounds, fastMoney } = questions[c.set];
    const qs = pickQuestions(rounds, c.rounds);
    const fast = pickQuestions(fastMoney, FAST);
    markUsed([...qs, ...fast].map((q) => q.id));
    setGame({ v: 1, set: c.set, phase: 'round', qs, fast, at: 0, found: [], misses: [], done: false, score: 0, answers: [], endsAt: null });
  };
  return (
    <SoloPage
      name="feud" title="Family Feud" className="feud-app fs-app" game={game} onNew={() => setGame(null)} over={game?.phase === 'over'} rules={rulesFor(game?.set)}
      musicKey={game ? 'off' : 'intro'}
      music={() => {
        feudMusic(game ? null : 'intro');
        return () => feudMusic(null);
      }}
      start={
        <PhoneStart
          game="feud" title="FAMILY FEUD" blurb="Survey says! Guess the most popular answers, then play Fast Money." defaults={{ set: 'standard', rounds: 3 }}
          options={() => [
            { key: 'set', label: 'Questions', choices: [['standard', 'Regular'], ['kids', 'Kids']] },
            { key: 'rounds', label: 'Rounds before Fast Money', choices: [1, 3, 5].map((n) => [n, n]) },
          ]}
          onStart={start}
        />
      }
    >
      {game?.phase === 'round' && <Round key={game.at} game={game} patch={patch} />}
      {game?.phase === 'fast' && <Fast game={game} patch={patch} />}
      {game?.phase === 'fastBoard' && <FastBoard game={game} patch={patch} />}
      {game?.phase === 'over' && <Over game={game} onNew={() => setGame(null)} />}
    </SoloPage>
  );
}

const Points = ({ n }) => <div className="solo-score">{n}</div>;

function Round({ game, patch }) {
  const q = game.qs[game.at];
  const x = multiplier(game.at, game.qs.length);
  const [text, setText] = useState('');
  const [flash, setFlash] = useState(null); // { ok, text, id }
  const input = useRef(null);
  const { found, misses, done } = game;
  const bank = sum(found.map((i) => q.answers[i].points));
  const claims = game.claims ?? 0;

  const finish = (all, extra = {}) => {
    const points = sum(all.map((i) => q.answers[i].points)) * x;
    if (points) setTimeout(() => playFeud('roundWin'), 700);
    patch({ found: all, done: true, score: game.score + points, ...extra });
  };
  const guess = (e) => {
    e.preventDefault();
    const said = text.trim();
    if (!said) return;
    setText('');
    input.current?.focus();
    const names = q.answers.map((a) => a.text);
    const i = findAnswer(said, names, found);
    if (i >= 0) {
      playFeud('ding');
      navigator.vibrate?.(40);
      setFlash({ ok: true, text: names[i], id: Date.now() });
      const all = [...found, i];
      if (all.length === q.answers.length) finish(all);
      else patch({ found: all });
      return;
    }
    if (findAnswer(said, names) >= 0 || misses.some((m) => m.toLowerCase() === said.toLowerCase())) {
      playFeud('duplicate');
      setFlash({ ok: null, text: `You already said ${said}`, id: Date.now() });
      return;
    }
    playFeud('strike');
    navigator.vibrate?.([80, 50, 80]);
    setFlash({ ok: false, text: said, id: Date.now() });
    const all = [...misses, said];
    if (all.length >= STRIKES) finish(found, { misses: all });
    else patch({ misses: all });
  };
  // "They did have mine": count a hidden answer after all, once for each strike.
  const claim = (i) => {
    playFeud('ding');
    patch({ found: [...found, i], claims: claims + 1, score: game.score + q.answers[i].points * x });
  };
  const next = () => {
    const more = game.at + 1 < game.qs.length;
    patch({ found: [], misses: [], done: false, claims: 0, ...(more ? { at: game.at + 1 } : { phase: 'fast' }) });
    window.scrollTo(0, 0);
  };
  const canClaim = done && claims < misses.length && found.length < q.answers.length;
  return (
    <main className="solo-stage top">
      <div className="fs-head">
        <span>
          Round {game.at + 1} of {game.qs.length}
          {x > 1 && <b> · Double points</b>}
        </span>
        <span>Score {game.score}</span>
      </div>
      <h1 className="fs-question">{q.question}</h1>
      <ol className="fs-board">
        {q.answers.map((a, i) => {
          const on = found.includes(i);
          return (
            <li key={i} className={on ? 'on' : done ? 'late' : ''}>
              {on || done ? (
                <>
                  <span>{a.text}</span>
                  {canClaim && !on ? (
                    <button type="button" className="btn small" onClick={() => claim(i)}>
                      That’s mine
                    </button>
                  ) : (
                    <b>{a.points}</b>
                  )}
                </>
              ) : (
                <i>{i + 1}</i>
              )}
            </li>
          );
        })}
      </ol>
      <div className="fs-strikes" aria-label={`${misses.length} strikes`}>
        {Array.from({ length: STRIKES }, (_, i) => (
          <span key={i} className={i < misses.length ? 'on' : ''}>
            ✗
          </span>
        ))}
      </div>
      {done ? (
        <div className="solo-form">
          <div className="solo-verdict right">+{bank * x}</div>
          {canClaim && <p className="muted">You said: {misses.join(', ')}. Did the board have one of those in other words? Claim it above.</p>}
          <button className="btn primary" onClick={next}>
            {game.at + 1 < game.qs.length ? 'Next round' : 'On to Fast Money'}
          </button>
        </div>
      ) : (
        <form className="solo-form" onSubmit={guess}>
          <input ref={input} value={text} onChange={(e) => setText(e.target.value)} placeholder="Your guess" aria-label="Your guess" autoComplete="off" enterKeyHint="go" maxLength={40} autoFocus />
          <div className="solo-pair">
            <button className="btn primary" type="submit" disabled={!text.trim()} onPointerDown={(e) => e.preventDefault()}>
              Guess
            </button>
            <button className="btn" type="button" onClick={() => finish(found)}>
              I’m out of ideas
            </button>
          </div>
          <p className={`fs-flash ${flash?.ok ? 'ok' : flash?.ok === false ? 'bad' : ''}`} key={flash?.id} role="status">
            {flash && (flash.ok ? `✓ ${flash.text}!` : flash.ok === false ? `✗ ${flash.text}` : flash.text)}
          </p>
        </form>
      )}
    </main>
  );
}

function Fast({ game, patch }) {
  const [text, setText] = useState('');
  const input = useRef(null);
  const now = useNow(200, game.endsAt != null);
  const seconds = secondsFor(game.set);
  const left = game.endsAt == null ? seconds * 1000 : game.endsAt - now;
  const at = game.answers.length;
  const finish = (answers) => {
    playFeud(answers.length < FAST ? 'timeUp' : 'youSaid');
    // Each answer is scored against the survey, best match first.
    const points = answers.map((a, i) => {
      const list = game.fast[i].answers;
      const k = findAnswer(a, list.map((o) => o.text));
      return k < 0 ? 0 : list[k].points;
    });
    patch({ phase: 'fastBoard', answers, points, endsAt: null });
  };
  useEffect(() => {
    if (game.endsAt != null && left <= 0) finish(game.answers);
  }, [left <= 0]); // eslint-disable-line react-hooks/exhaustive-deps

  if (game.endsAt == null) {
    return (
      <main className="solo-stage">
        <h1 className="feud-logo fs-title">FAST MONEY</h1>
        <p className="solo-sub">
          {FAST} questions, {seconds} seconds. Say the first thing that comes to mind!
        </p>
        <button className="btn primary solo-big" onClick={() => patch({ endsAt: Date.now() + seconds * 1000 })}>
          Start the clock
        </button>
      </main>
    );
  }
  const say = (word) => {
    const answers = [...game.answers, word];
    setText('');
    input.current?.focus();
    if (answers.length >= FAST) finish(answers);
    else patch({ answers });
  };
  return (
    <main className="solo-stage top">
      <div className="fs-head">
        <span>
          Question {at + 1} of {FAST}
        </span>
        <span className={`fs-clock ${left < 10000 ? 'low' : ''}`}>{secs(left)}</span>
      </div>
      <h1 className="fs-question">{game.fast[at].question}</h1>
      <form
        className="solo-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) say(text.trim());
        }}
      >
        <input ref={input} value={text} onChange={(e) => setText(e.target.value)} placeholder="Quick!" aria-label="Your answer" autoComplete="off" enterKeyHint="next" maxLength={40} autoFocus />
        <div className="solo-pair">
          <button className="btn primary" type="submit" disabled={!text.trim()} onPointerDown={(e) => e.preventDefault()}>
            Next
          </button>
          <button className="btn" type="button" onClick={() => say('')}>
            Skip
          </button>
        </div>
      </form>
    </main>
  );
}

function FastBoard({ game, patch }) {
  const total = sum(game.points);
  return (
    <main className="solo-stage top">
      <h1 className="feud-logo fs-title">FAST MONEY</h1>
      <ol className="fs-fast">
        {game.fast.map((q, i) => {
          const said = game.answers[i];
          const top = q.answers[0];
          return (
            <li key={i}>
              <small>{q.question}</small>
              <div>
                <span>{said || 'No answer'}</span>
                <b>{game.points[i] ?? 0}</b>
              </div>
              {(game.points[i] ?? 0) < top.points && (
                <small>
                  Top answer: {top.text} ({top.points})
                </small>
              )}
            </li>
          );
        })}
      </ol>
      <div className="solo-verdict right">+{total}</div>
      <button className="btn primary solo-big" onClick={() => patch({ phase: 'over', score: game.score + total })}>
        See your score
      </button>
    </main>
  );
}

function Over({ game, onNew }) {
  // Longer games score more, so each length has its own best. So does the kids' version.
  const { best, isNew } = useBest(`feud-solo-best-${game.set === 'kids' ? 'kids-' : ''}${game.qs.length}`, game.score);
  useEffect(() => {
    if (game.score > 0) playFeud('fanfare');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <main className="solo-stage">
      {game.score > 0 && <Celebration duration={9000} />}
      <p className="solo-sub">You scored</p>
      <Points n={game.score} />
      {isNew ? <p className="solo-sub">🏆 Your best game yet!</p> : best != null && <p className="muted">Your best {game.qs.length}-round game: {best}</p>}
      <button className="btn primary solo-big" onClick={onNew}>
        Play again
      </button>
    </main>
  );
}
