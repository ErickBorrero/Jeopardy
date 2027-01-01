// Fast Money on the TV: two players, five questions each against the clock. While the clock runs the host only reads
// and presses Next. What was said can be typed along on this computer, or filled in once the clock has stopped, here or
// on the host's phone (FastRemote.jsx). Then it's revealed answer by answer: what they said, and then the points.
import { useEffect, useRef, useState } from 'react';
import { FAST_COUNT, fastSeconds, fastTarget, fastTotal, fastWon, lineup, revealNext } from './game.js';
import { enterGoesOn, revealAt, surveyMatch } from './fast.js';
import { playFeud } from './sounds.js';
import Celebration from '../../shared/components/Celebration.jsx';
import { useTooSoon } from '../../shared/time.js';

function useCountdown(endsAt, onDone) {
  const [left, setLeft] = useState(() => (endsAt ? Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)) : null));
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!endsAt) return setLeft(null);
    let last = null;
    const tick = () => {
      const s = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      if (s !== last) {
        last = s;
        setLeft(s);
        if (s > 0 && s <= 5) playFeud('tick');
        if (s === 0) done.current();
      }
    };
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [endsAt]);
  return left;
}

export const playerName = (players, p) => players?.[p] ?? `Player ${p + 1}`;

// remote: a host's phone is connected, so the answers can be checked and revealed there. result: it's over, and the last
// points have been up for a moment.
export default function FastMoney({ game, dispatch, remote, result }) {
  const f = game.fast;
  const team = game.teams[f.team];
  const target = fastTarget();
  const who = playerName(f.players, f.player);

  return (
    <main className="feud-fast">
      <h2 className="feud-logo fm-title">FAST MONEY</h2>
      <div className="fm-sub">
        {team.name}
        {f.step === 'ready' ? '' : ` · ${who}`} · {target} points to win
      </div>

      {f.step === 'ready' && <Ready f={f} team={team} seconds={fastSeconds(f.player, game.set)} dispatch={dispatch} />}
      {f.step === 'answering' && <Answering f={f} dispatch={dispatch} />}
      {f.step === 'check' && <Check key={f.player} f={f} who={who} dispatch={dispatch} remote={remote} />}
      {(f.step === 'reveal' || f.step === 'done' || (f.step === 'ready' && f.player === 1)) && <Board f={f} who={who} dispatch={dispatch} remote={remote} />}

      {result && (
        <div className="fm-result">
          {fastWon(f) && <Celebration sound />}
          <div className="final-title">{fastWon(f) ? `${team.name} WIN FAST MONEY!` : `So close! ${target - fastTotal(f)} points short`}</div>
          <button className="btn primary" onClick={() => dispatch({ type: 'endGame' })}>
            Final scores
          </button>
        </div>
      )}
    </main>
  );
}

function Ready({ f, team, seconds, dispatch }) {
  const [one, two] = [0, 1].map((p) => playerName(f.players, p));
  const options = lineup(team);
  return (
    <div className="fm-ready">
      <div className="fm-players">
        {[one, two].map((name, p) => (
          <label key={p} className={`fm-player ${p === f.player ? 'now' : ''}`}>
            Player {p + 1}
            {options.length && p >= f.player ? (
              <select value={f.players?.[p] ?? ''} onChange={(e) => dispatch({ type: 'fastPlayer', player: p, name: e.target.value })}>
                {options.map((n) => (
                  <option key={n}>{n}</option>
                ))}
                <option value="">Somebody else</option>
              </select>
            ) : (
              <b>{f.players?.[p] ?? team.name}</b>
            )}
          </label>
        ))}
      </div>
      <p className="fm-big">{f.player === 0 ? `${one} goes first. ${two}, leave the room!` : `Bring ${two} back in. ${one}’s answers are hidden.`}</p>
      <p className="muted">
        {seconds} seconds for {FAST_COUNT} questions. Read each one out loud and press Next as soon as they answer. Nobody
        has to type: you fill in the answers afterwards, before they’re revealed.
      </p>
      <button className="btn primary splash-btn" onClick={() => dispatch({ type: 'fastStart' })} autoFocus>
        Start the clock <kbd>Space</kbd>
      </button>
    </div>
  );
}

function Answering({ f, dispatch }) {
  const left = useCountdown(f.endsAt, () => dispatch({ type: 'fastTimeUp' }));
  const mine = f.answers[f.player];
  const box = useRef(null);
  useEffect(() => box.current?.focus(), [f.idx]);
  const tooSoon = useTooSoon(f.idx);
  return (
    <form
      className="fm-answering"
      onSubmit={(e) => {
        e.preventDefault();
        if (!tooSoon()) dispatch({ type: 'fastAnswer', i: f.idx });
      }}
    >
      <div className={`fm-clock ${left <= 5 ? 'low' : ''}`}>{left}</div>
      <div className="fm-q-num">
        Question {f.idx + 1} of {FAST_COUNT}
      </div>
      <div className="feud-question">{f.questions[f.idx].question}</div>
      <input
        ref={box}
        className="fm-input"
        value={mine[f.idx].text}
        onChange={(e) => dispatch({ type: 'fastType', i: f.idx, text: e.target.value })}
        placeholder="Type it, or just press Next"
        aria-label="Their answer"
      />
      <div className="row">
        <button className="btn primary" type="submit">
          Next ⏎
        </button>
        <button className="btn" type="button" onClick={() => dispatch({ type: 'fastPass', i: f.idx })}>
          Pass (come back later)
        </button>
        {f.player === 1 && (
          <button
            className="btn bad"
            type="button"
            onClick={() => {
              dispatch({ type: 'fastDuplicate', i: f.idx });
              box.current.focus();
            }}
          >
            ✗ Duplicate! Try again
          </button>
        )}
      </div>
      <div className="fm-dots">
        {mine.map((a, i) => (
          <span key={i} className={a.done ? 'done' : i === f.idx ? 'now' : ''} />
        ))}
      </div>
    </form>
  );
}

// The clock has stopped: get the answers right before they're revealed. On the host's phone if there is one.
function Check({ f, who, dispatch, remote }) {
  const [here, setHere] = useState(false);
  const tooSoon = useTooSoon('check'); // Enter for the last answer, just as the time ran out
  if (remote && !here)
    return (
      <div className="fm-ready">
        <p className="fm-big">The answers are in!</p>
        <p className="muted">Checking what {who} said on the host’s phone…</p>
        <button className="btn small" onClick={() => setHere(true)}>
          Type them here instead
        </button>
      </div>
    );
  return (
    <form
      className="fm-check"
      onKeyDown={enterGoesOn}
      onSubmit={(e) => {
        e.preventDefault();
        if (!tooSoon()) dispatch({ type: 'fastReveal' });
      }}
    >
      <p className="fm-big">What did {who} say?</p>
      {f.questions.map((q, i) => (
        <label key={i} className="fm-check-row">
          <span>{q.question}</span>
          <input className="fm-input" value={f.answers[f.player][i].text} onChange={(e) => dispatch({ type: 'fastType', i, text: e.target.value })} placeholder="Nothing" autoFocus={i === 0} />
        </label>
      ))}
      <button className="btn primary" type="submit">
        Reveal the answers ▶
      </button>
    </form>
  );
}

// The answers, one at a time and in two steps like on the show: what they said, then what the survey says. Without a
// host's phone the button for that is here (or the space bar, or a click on the answer itself, in any order).
function Board({ f, who, dispatch, remote }) {
  const reveal = f.step === 'reveal';
  const at = reveal ? revealAt(f.answers[f.player]) : -1;
  const now = f.answers[f.player][at];
  const up = Boolean(now?.shown); // it's on the board, and the points are next
  const tooSoon = useTooSoon(`${at}${up}`); // a double click isn't both steps
  const next = (i) => !tooSoon() && dispatch(revealNext(f, i));

  const cell = (p, i) => {
    const a = f.answers[p][i];
    // Player 1's answers stay covered until player 2 is done.
    if (p === 0 && f.player === 1 && !reveal && f.step !== 'done') return <div className="fm-cell covered" key={p} />;
    const mine = reveal && p === f.player;
    return (
      <button
        key={p}
        className={`fm-cell ${a.shown ? 'shown' : ''} ${mine && i === at ? 'now' : ''}`}
        disabled={!mine || (up ? i !== at : a.points != null)}
        onClick={() => next(i)}
      >
        <span className="fm-text">{a.shown ? a.text || '—' : ''}</span>
        <span className="fm-pts">{a.points != null && <b>{a.points}</b>}</span>
      </button>
    );
  };

  return (
    <>
      <div className="fm-board">
        {f.players?.some(Boolean) && (
          <div className="fm-row fm-names">
            <span>{playerName(f.players, 0)}</span>
            <span>{playerName(f.players, 1)}</span>
          </div>
        )}
        {f.questions.map((q, i) => (
          <div className="fm-row" key={i}>
            {cell(0, i)}
            {cell(1, i)}
          </div>
        ))}
      </div>
      <div className="fm-total">
        TOTAL <span>{fastTotal(f)}</span>
      </div>

      {now && (
        <div className="fm-now">
          <div className="fm-now-q">{f.questions[at].question}</div>
          {remote ? (
            <div className="fm-now-says">{up ? 'Survey says…' : `${who} said…`}</div>
          ) : (
            <button className="btn primary" onClick={() => next(at)}>
              {up ? 'Survey says…' : `${who} said…`} <kbd>Space</kbd>
            </button>
          )}
          {up && !remote && <ByHand said={now.text} answers={f.questions[at].answers} score={(points) => dispatch({ type: 'fastScore', i: at, points })} />}
        </div>
      )}
      {reveal && !now && (
        <button className="btn primary" onClick={() => dispatch({ type: 'fastNextPlayer' })}>
          {playerName(f.players, 1)}’s turn ▶
        </button>
      )}
    </>
  );
}

// The game finds the survey answer by itself. When it can't, or it has the wrong one, the host picks it. That puts the
// survey on the TV, so it's only there when they ask for it. (On the host's phone it's always there.)
function ByHand({ said, answers, score }) {
  const [open, setOpen] = useState(false);
  const match = surveyMatch(said, answers);
  if (!open)
    return (
      <button className="btn small" onClick={() => setOpen(true)}>
        Pick it from the survey myself
      </button>
    );
  return (
    <div className="row fm-picker">
      {answers.map((a, k) => (
        <button key={k} className={`btn ${k === match ? 'match' : ''}`} onClick={() => score(a.points)}>
          {a.text} <b>{a.points}</b>
        </button>
      ))}
      <button className={`btn bad ${match < 0 ? 'match' : ''}`} onClick={() => score(0)}>
        Not on the board (0)
      </button>
    </div>
  );
}
