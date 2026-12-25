// Fast Money on the TV: two players, five questions each against the clock. While the clock runs the host only
// reads and presses Next. What was said can be heard by a microphone (ears.js), typed along on this computer, or
// filled in on the host's phone (FastRemote.jsx) before anything is revealed.
import { useEffect, useRef, useState } from 'react';
import { config } from './content.js';
import { FAST_COUNT, fastSeconds, fastTotal, lineup } from './game.js';
import { surveyMatch } from './heard.js';
import { celebrate, playFeud } from './sounds.js';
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

// remote: a host's phone is connected, so the answers can be checked there, out of sight.
export default function FastMoney({ game, dispatch, ears, remote }) {
  const f = game.fast;
  const team = game.teams[f.team];
  const target = config.fastMoneyTarget ?? 200;
  const won = fastTotal(f) >= target;
  const who = playerName(f.players, f.player);

  // A Fast Money win: the intro song starts with the confetti and fireworks and
  // keeps going onto the winner screen.
  useEffect(() => {
    if (f.step !== 'done' || !won) return;
    return celebrate();
  }, [f.step, won]);

  return (
    <main className="feud-fast">
      <h2 className="feud-logo fm-title">FAST MONEY</h2>
      <div className="fm-sub">
        {team.name}
        {f.step === 'ready' ? '' : ` · ${who}`} · {target} points to win
      </div>

      {f.step === 'ready' && <Ready f={f} team={team} dispatch={dispatch} ears={ears} remote={remote} />}
      {f.step === 'answering' && <Answering f={f} dispatch={dispatch} ears={ears} />}
      {f.step === 'check' && <Check key={f.player} f={f} who={who} dispatch={dispatch} remote={remote} />}
      {(f.step === 'reveal' || f.step === 'done' || (f.step === 'ready' && f.player === 1)) && <Board f={f} dispatch={dispatch} />}

      {f.step === 'done' && (
        <div className="fm-result">
          {won && <Celebration sound />}
          <div className="final-title">{won ? `${team.name} WIN FAST MONEY!` : `So close! ${target - fastTotal(f)} points short`}</div>
          <button className="btn primary" onClick={() => dispatch({ type: 'endGame' })}>
            Final scores
          </button>
        </div>
      )}
    </main>
  );
}

function Ready({ f, team, dispatch, ears, remote }) {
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
        {fastSeconds(f.player)} seconds for {FAST_COUNT} questions. Read each one out loud and press Next as soon as they answer. Nobody
        has to type: you can fill in or fix the answers before they’re revealed.
      </p>
      <Ears ears={ears} remote={remote} />
      <button className="btn primary splash-btn" onClick={() => dispatch({ type: 'fastStart' })} autoFocus>
        Start the clock <kbd>Space</kbd>
      </button>
    </div>
  );
}

// Listening for the answers: whether it's on, and what it hears.
function Ears({ ears, remote }) {
  if (!ears.able) return <p className="muted fm-ears">🎤 To have the answers written down as they’re said, open the game in Chrome on this computer.</p>;
  if (!ears.source)
    return (
      <div className="fm-ears">
        <span>🎤 Have the answers written down as they’re said:</span>
        <span>{remote ? 'turn on the microphone on the host’s phone, or' : ''}</span>
        <button className="btn small" onClick={() => ears.listenHere(true)}>
          Use this computer’s microphone
        </button>
        {ears.problem && <span className="fm-ears-problem">{ears.problem}</span>}
      </div>
    );
  return (
    <div className="fm-ears on">
      <span>🎤 {ears.source === 'phone' ? 'Listening through the host’s phone' : 'Listening through this computer'}</span>
      <span className={ears.problem ? 'fm-ears-problem' : 'fm-ears-heard'}>{ears.problem ?? (ears.heard ? `I hear: “${ears.heard}”` : 'Say something to test it…')}</span>
      {ears.source === 'here' && (
        <button className="btn small" onClick={() => ears.listenHere(false)}>
          Turn off
        </button>
      )}
    </div>
  );
}

function Answering({ f, dispatch, ears }) {
  const left = useCountdown(f.endsAt, () => dispatch({ type: 'fastTimeUp' }));
  const mine = f.answers[f.player];
  const box = useRef(null);
  useEffect(() => box.current?.focus(), [f.idx, mine[f.idx].tries]);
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
        placeholder={ears.source ? '🎤 Listening…' : 'Type it, or just press Next'}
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
          <button className="btn bad" type="button" onClick={() => dispatch({ type: 'fastDuplicate', i: f.idx })}>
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

function Board({ f, dispatch }) {
  const [picking, setPicking] = useState(null); // row being matched to a survey answer
  useEffect(() => setPicking(null), [f.player, f.step]);
  const mine = f.answers[f.player];
  const reveal = f.step === 'reveal';
  const scored = mine.every((a) => a.points != null);
  const row = reveal && picking != null && mine[picking].points == null ? f.questions[picking] : null;
  const match = row && surveyMatch(mine[picking].text, row.answers);

  const cell = (p, i) => {
    const a = f.answers[p][i];
    // Player 1's answers stay covered until player 2 is done.
    if (p === 0 && f.player === 1 && !reveal && f.step !== 'done') return <div className="fm-cell covered" key={p} />;
    return (
      <button
        key={p}
        className={`fm-cell ${a.shown ? 'shown' : ''} ${row && picking === i && p === f.player ? 'picking' : ''}`}
        disabled={!(p === f.player && reveal && a.points == null)}
        onClick={() => {
          dispatch({ type: 'fastShow', i });
          setPicking(i);
        }}
      >
        <span className="fm-text">{a.shown ? a.text || '—' : ''}</span>
        <span className="fm-pts">{a.shown && a.points != null ? a.points : ''}</span>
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

      {row && (
        <div className="fm-picker">
          <div className="muted">
            {row.question}: they said <b>“{mine[picking].text || 'nothing'}”</b>. Survey says…
          </div>
          <div className="row">
            {row.answers.map((a, k) => (
              <button key={k} className={`btn ${k === match ? 'match' : ''}`} onClick={() => dispatch({ type: 'fastScore', i: picking, points: a.points })}>
                {a.text} <b>{a.points}</b>
              </button>
            ))}
            <button className={`btn bad ${match < 0 ? 'match' : ''}`} onClick={() => dispatch({ type: 'fastScore', i: picking, points: 0 })}>
              Not on the board (0)
            </button>
          </div>
        </div>
      )}

      {reveal && (
        <div className="row">
          {!scored && !row && <span className="muted">Click each answer to reveal it.</span>}
          {scored && f.player === 0 && (
            <button className="btn primary" onClick={() => dispatch({ type: 'fastNextPlayer' })}>
              {playerName(f.players, 1)}’s turn ▶
            </button>
          )}
          {scored && f.player === 1 && (
            <button className="btn primary" onClick={() => dispatch({ type: 'fastDone' })}>
              Did they make it?
            </button>
          )}
        </div>
      )}
    </>
  );
}
